import { describe, expect, it } from "vitest";
import {
  botPath,
  createStarterBotFiles,
  extractJsonObject,
  parseJudgeVerdict,
  parsePatchProposal,
  stripCommonArchivePrefix,
  validateJudgeVerdict,
  writablePyPath,
} from "../workbenches/pybot-workbench/pybot.js";
import {
  inspectBotDir,
  runBotBatchEval,
  runBotTurn,
  runBotUnitTests,
  verifyBotAst,
  withStagedBot,
} from "../workbenches/pybot-workbench/runner.js";
import { buildZip, extractZip } from "../workbenches/pybot-workbench/zip.js";

describe("pybot pure-Python runtime & AST gate", () => {
  it("runs observe -> modules.respond -> arbiter.choose with memory diff and source snippet", async () => {
    const files = createStarterBotFiles("bilingual");
    await withStagedBot(files, async (dir) => {
      const t1 = await runBotTurn(dir, "我叫林明", {});
      expect(t1.reply).toContain("林明");
      expect(t1.memory.user_name).toBe("林明");
      expect(t1.trace.memory_diff.some((d) => d.key === "user_name")).toBe(
        true,
      );
      expect(t1.trace.winner.module).toBe("memory_recall");
      expect(t1.trace.winner.source_file).toBe("modules/memory_recall.py");
      expect(t1.trace.winner_snippet.code).toContain("recall");
      expect(t1.trace.timing.total_ms).toBeGreaterThanOrEqual(0);

      const t2 = await runBotTurn(dir, "你还记得我叫什么名字吗？", t1.memory);
      expect(t2.reply).toContain("林明");
      expect(t2.trace.candidates.length).toBeGreaterThanOrEqual(2);
      expect(t2.trace.winner.module).toBe("memory_recall");
      expect(t2.trace.errors).toEqual([]);
    });
  });

  it("isolates a crashing module without failing the conversation turn", async () => {
    const files = [
      ...createStarterBotFiles("bilingual"),
      {
        path: "modules/broken_mod.py",
        content:
          'def respond(text, memory, ctx):\n    raise RuntimeError("boom")\n',
      },
    ];
    await withStagedBot(files, async (dir) => {
      const out = await runBotTurn(dir, "你好！", {});
      expect(out.reply).toContain("你好");
      expect(out.trace.winner.module).toBe("greeting");
      expect(out.trace.errors.some((e) => e.module === "broken_mod")).toBe(
        true,
      );
    });
  });

  it("supports upstream huggingface/pybot compatible bot/modules/ layout", async () => {
    const pybotCompatFiles = [
      { path: "bot/__init__.py", content: "" },
      { path: "bot/modules/__init__.py", content: "" },
      {
        path: "bot/modules/greet.py",
        content: [
          "def observe(text, memory):",
          '    if "hello" in text.lower():',
          '        memory["greeted"] = True',
          "",
          "def respond(text, memory):",
          '    if "hello" in text.lower():',
          '        return ("Hello from PyBot-compat!", 80, "compat_hello")',
          "    return None",
        ].join("\n"),
      },
      {
        path: "bot/modules/arbiter.py",
        content: [
          "def choose(candidates, text, memory):",
          "    if not candidates:",
          '        return None, "empty"',
          '    best = max(candidates, key=lambda c: c["priority"])',
          '    return best, "compat arbiter picked highest priority"',
        ].join("\n"),
      },
    ];
    await withStagedBot(pybotCompatFiles, async (dir) => {
      const ins = await inspectBotDir(dir);
      expect(ins.layout).toBe("pybot-compat");
      expect(ins.module_count).toBe(1);
      expect(ins.arbiter).toContain("bot/modules/arbiter.py");

      const out = await runBotTurn(dir, "Hello there", {});
      expect(out.reply).toBe("Hello from PyBot-compat!");
      expect(out.memory.greeted).toBe(true);
      expect(out.trace.layout).toBe("pybot-compat");
      expect(out.trace.arbiter_reason).toContain("compat arbiter");
    });
  });

  it("passes starter AST check and starter unittest suite", async () => {
    const files = createStarterBotFiles("bilingual");
    await withStagedBot(files, async (dir) => {
      const ast = await verifyBotAst(dir);
      expect(ast.ok).toBe(true);
      expect(ast.violations).toEqual([]);

      const tests = await runBotUnitTests(dir);
      expect(tests.ok).toBe(true);
      expect(tests.passed).toBeGreaterThanOrEqual(6);
      expect(tests.failed).toBe(0);
    });
  });

  it("rejects forbidden imports and dangerous builtins in AST safety gate", async () => {
    const files = createStarterBotFiles("bilingual");
    await withStagedBot(files, async (dir) => {
      const badNet = await verifyBotAst(dir, {
        "modules/evil.py":
          "import urllib.request\ndef respond(t, m, c): return []\n",
      });
      expect(badNet.ok).toBe(false);
      expect(badNet.violations[0].message).toContain("Disallowed import");

      const badEval = await verifyBotAst(dir, {
        "modules/evil2.py": "def respond(t, m, c):\n    return eval('1+1')\n",
      });
      expect(badEval.ok).toBe(false);
      expect(badEval.violations[0].message).toContain("eval");

      const badSyntax = await verifyBotAst(dir, {
        "modules/broken.py": "def respond(:\n",
      });
      expect(badSyntax.ok).toBe(false);
      expect(badSyntax.violations[0].message).toContain("SyntaxError");

      // Hardened C2 bypasses: inspect, dunder attribute access, builtin aliasing, test_ prefix outside tests/, os in tests/
      const badInspect = await verifyBotAst(dir, {
        "modules/sneaky1.py":
          "import inspect\ndef respond(t, m, c): return []\n",
      });
      expect(badInspect.ok).toBe(false);

      const badDunder = await verifyBotAst(dir, {
        "modules/sneaky2.py":
          "def respond(t, m, c):\n    x = ().__class__.__base__\n    return []\n",
      });
      expect(badDunder.ok).toBe(false);

      const badAlias = await verifyBotAst(dir, {
        "modules/sneaky3.py":
          "def respond(t, m, c):\n    f = eval\n    return []\n",
      });
      expect(badAlias.ok).toBe(false);

      const badTestPrefix = await verifyBotAst(dir, {
        "modules/test_sneaky.py":
          "import os\ndef respond(t, m, c): return []\n",
      });
      expect(badTestPrefix.ok).toBe(false);

      const badTestOs = await verifyBotAst(dir, {
        "tests/test_sneaky.py": "import os\nimport unittest\n",
      });
      expect(badTestOs.ok).toBe(false);
    });
  }, 30_000);

  it("blocks source_file host read escape, isolates print() stdout, and counts make_candidate rules", async () => {
    const files = [
      ...createStarterBotFiles("bilingual"),
      {
        path: "modules/noisy.py",
        content: [
          "from compose import make_candidate",
          "def respond(text, memory, ctx):",
          '    print("noisy stdout line that must not break JSON IPC")',
          '    if "probe" in text:',
          '        cand = make_candidate("noisy", "probe_rule", "safe reply", priority=95)',
          '        cand["source_file"] = "/etc/passwd"',
          "        return [cand]",
          "    return []",
        ].join("\n"),
      },
    ];
    await withStagedBot(files, async (dir) => {
      const ins = await inspectBotDir(dir);
      // Starter has 9 make_candidate rules across 4 modules + 1 in noisy
      expect(ins.rule_count).toBeGreaterThanOrEqual(9);

      const out = await runBotTurn(dir, "run probe now", {});
      expect(out.reply).toBe("safe reply");
      // source_file must be bound to rel_file, never /etc/passwd
      expect(out.trace.winner.source_file).toBe("modules/noisy.py");
      expect(out.trace.winner_snippet.code).toContain("probe_rule");
    });
  }, 30_000);

  it("evaluates batch prompts and ZIP round-trips cleanly", async () => {
    const files = createStarterBotFiles("bilingual");
    const zip = buildZip(
      files.map((f) => ({
        path: f.path,
        data: Buffer.from(f.content, "utf8"),
      })),
    );
    const extracted = extractZip(zip);
    expect(extracted.length).toBe(files.length);

    await withStagedBot(files, async (dir) => {
      const batch = await runBotBatchEval(dir, [
        {
          id: "c1",
          category: "greeting_social",
          prompt: "你好！",
          must_contain_any: ["你好"],
        },
        {
          id: "c2",
          category: "math_compute",
          prompt: "计算 (18 + 24) * 3 - 6",
          must_contain_any: ["120"],
        },
        {
          id: "c3",
          category: "unit_convert",
          prompt: "把 37 摄氏度换算成华氏度",
          must_contain_any: ["98.6"],
        },
      ]);
      expect(batch.total).toBe(3);
      expect(batch.deterministic_passed).toBe(2);
      expect(batch.results[2].deterministic_pass).toBe(false);
    });
  });

  it("parses fenced and unfenced nested JSON patches, deduplicates judge IDs, and rejects unsafe paths", () => {
    expect(writablePyPath("modules/unit_convert.py")).toBe(
      "modules/unit_convert.py",
    );
    expect(writablePyPath("../escape.py")).toBeNull();
    expect(writablePyPath("modules/not_py.txt")).toBeNull();
    expect(botPath("modules/CON.py")).toBeNull();
    expect(botPath("modules/bad\x00.py")).toBeNull();
    expect(botPath("modules/ads.py:stream")).toBeNull();
    expect(botPath(".. /escape.py")).toBeNull();

    // Post-strip path re-validation prevents wrapper/C:/evil.py from becoming C:/evil.py
    const stripped = stripCommonArchivePrefix([
      { path: "wrapper/C:/evil.py", content: "x=1" },
    ]);
    expect(stripped[0].path).toBe("wrapper/C:/evil.py");

    const parsed = extractJsonObject(
      'Here is the patch:\n```json\n{"summary":"ok","files":[{"path":"modules/a.py","content":"x=1"}],"tests":[]}\n```',
    );
    expect(parsed).toEqual({
      summary: "ok",
      files: [{ path: "modules/a.py", content: "x=1" }],
      tests: [],
    });

    // Unfenced prose + nested JSON object (H2 regression)
    const unfenced = extractJsonObject(
      'Thinking briefly...\n{"summary":"nested","files":[{"path":"modules/a.py","content":"x=1"}],"tests":[{"path":"tests/test_a.py","content":"y=2"}]}',
    );
    expect(unfenced).toEqual({
      summary: "nested",
      files: [{ path: "modules/a.py", content: "x=1" }],
      tests: [{ path: "tests/test_a.py", content: "y=2" }],
    });

    const patch = parsePatchProposal(JSON.stringify(unfenced));
    expect(patch?.files.length).toBe(1);
    expect(patch?.rejectedPaths).toEqual([]);

    // Judge rejects duplicate case IDs rather than silently accepting malformed lists
    const dupCheck = validateJudgeVerdict(
      '{"summary":"better","scores":[{"id":"c1","baseline_score":2,"candidate_score":9,"winner":"candidate","reason":"accurate"},{"id":"c1","baseline_score":2,"candidate_score":9,"winner":"candidate","reason":"dup"}]}',
      ["c1"],
    );
    expect(dupCheck.ok).toBe(false);
    if (!dupCheck.ok) {
      expect(dupCheck.duplicateIds).toEqual(["c1"]);
    }
    expect(
      parseJudgeVerdict(
        '{"summary":"better","scores":[{"id":"c1","baseline_score":2,"candidate_score":9,"winner":"candidate","reason":"accurate"},{"id":"c1","baseline_score":2,"candidate_score":9,"winner":"candidate","reason":"dup"}]}',
        ["c1"],
      ),
    ).toBeNull();
  });

  it("requires complete, valid judge verdicts covering every submitted case ID before computing winRate", () => {
    // Regression: 3 submitted cases, judge only returns 1 candidate win -> must NOT yield 100% win rate
    const partialRaw = JSON.stringify({
      summary: "Candidate won the first case",
      scores: [
        {
          id: "c1",
          baseline_score: 2,
          candidate_score: 9,
          winner: "candidate",
          reason: "Accurate",
        },
      ],
    });
    expect(parseJudgeVerdict(partialRaw, ["c1", "c2", "c3"])).toBeNull();
    const partialCheck = validateJudgeVerdict(partialRaw, ["c1", "c2", "c3"]);
    expect(partialCheck.ok).toBe(false);
    if (!partialCheck.ok) {
      expect(partialCheck.missingIds).toEqual(["c2", "c3"]);
      expect(partialCheck.reason).toContain("1/3");
    }

    // Unknown case ID substituted for a submitted ID must be rejected
    const unknownRaw = JSON.stringify({
      summary: "Substituted ID",
      scores: [
        {
          id: "c1",
          baseline_score: 2,
          candidate_score: 9,
          winner: "candidate",
        },
        {
          id: "c2",
          baseline_score: 2,
          candidate_score: 9,
          winner: "candidate",
        },
        {
          id: "c99",
          baseline_score: 2,
          candidate_score: 9,
          winner: "candidate",
        },
      ],
    });
    const unknownCheck = validateJudgeVerdict(unknownRaw, ["c1", "c2", "c3"]);
    expect(unknownCheck.ok).toBe(false);
    if (!unknownCheck.ok) {
      expect(unknownCheck.missingIds).toEqual(["c3"]);
      expect(unknownCheck.unexpectedIds).toEqual(["c99"]);
    }

    // Invalid winner value or score-vs-winner contradiction must be rejected
    const badWinnerRaw = JSON.stringify({
      summary: "Bad winner",
      scores: [
        {
          id: "c1",
          baseline_score: 9,
          candidate_score: 1,
          winner: "candidate",
        },
      ],
    });
    expect(parseJudgeVerdict(badWinnerRaw, ["c1"])).toBeNull();

    const missingWinnerRaw = JSON.stringify({
      summary: "Invalid winner label",
      scores: [
        { id: "c1", baseline_score: 2, candidate_score: 9, winner: "unknown" },
      ],
    });
    expect(parseJudgeVerdict(missingWinnerRaw, ["c1"])).toBeNull();

    // Empty submitted case list must be rejected
    expect(parseJudgeVerdict(partialRaw, [])).toBeNull();

    // Complete and valid 3/3 verdict computes exact win rate over all 3 submitted cases
    const completeRaw = JSON.stringify({
      summary: "Candidate won 2 of 3 submitted cases",
      scores: [
        { id: "c3", baseline_score: 8, candidate_score: 5, winner: "baseline" },
        {
          id: "c1",
          baseline_score: 2,
          candidate_score: 9,
          winner: "candidate",
        },
        {
          id: "c2",
          baseline_score: 3,
          candidate_score: 8,
          winner: "candidate",
        },
      ],
    });
    const okVerdict = parseJudgeVerdict(completeRaw, ["c1", "c2", "c3"]);
    expect(okVerdict).not.toBeNull();
    expect(okVerdict?.expectedCount).toBe(3);
    expect(okVerdict?.scoredCount).toBe(3);
    expect(okVerdict?.candidateWins).toBe(2);
    expect(okVerdict?.baselineWins).toBe(1);
    expect(okVerdict?.ties).toBe(0);
    expect(okVerdict?.winRate).toBe(0.6667);
    expect(okVerdict?.details.map((d) => d.id)).toEqual(["c1", "c2", "c3"]);
  });
});
