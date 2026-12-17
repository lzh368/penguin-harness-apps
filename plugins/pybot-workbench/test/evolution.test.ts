import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type {
  WorkbenchHost,
  WorkbenchRequest,
} from "@prismshadow/penguin-server/plugin";
import pkg from "../workbenches/pybot-workbench/index.js";

function createScriptedHost(
  rootDir: string,
  responder: (prompt: string, callIndex: number) => string,
): WorkbenchHost {
  let stored: unknown = null;
  let seq = 0;
  const outputs = new Map<string, string>();
  return {
    listAgents: () => [{ agentId: "rsi-agent" }],
    createSession: async () => {
      seq++;
      return { sessionId: `sess-${seq}` };
    },
    run: async (sessionId, input) => {
      const prompt = input.map((i) => i.text).join("\n");
      outputs.set(sessionId, responder(prompt, seq));
      return { sessionId, queued: false };
    },
    sessionStatus: () => "completed",
    sessionTitle: () => null,
    sessionResult: async (sessionId) => ({
      status: "completed",
      text: outputs.get(sessionId) ?? "",
      error: null,
    }),
    subscribe: () => () => {},
    dataPaths: () => ({
      dataDir: path.join(rootDir, "data"),
      cacheDir: path.join(rootDir, "cache"),
      stateDir: path.join(rootDir, "state"),
    }),
    socketPath: (name) => path.join(rootDir, `${name}.sock`),
    getState: () => stored,
    setState: async (next) => {
      stored = next;
    },
    log: () => {},
  };
}

function req(
  method: string,
  route: string,
  opts: { body?: unknown; query?: Record<string, string> } = {},
): WorkbenchRequest {
  return {
    method,
    path: route,
    query: opts.query ?? {},
    headers: {},
    body: opts.body ?? null,
  };
}

async function waitForJob(
  handle: (r: WorkbenchRequest) => Promise<{ status?: number; body?: unknown }>,
  jobId: string,
): Promise<Record<string, unknown>> {
  for (let i = 0; i < 400; i++) {
    const res = await handle(req("GET", `/jobs/${jobId}`));
    const job = res.body as Record<string, unknown>;
    if (job.status !== "running") return job;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`Job ${jobId} did not settle`);
}

const TEMP_CONVERT_MODULE = `"""Pure-Python temperature conversion rule module."""

from __future__ import annotations

import re
from typing import Any
from compose import bilingual, make_candidate

C_TO_F_RE = re.compile(r"(-?\\d+(?:\\.\\d+)?)\\s*(?:°?c|摄氏度|celsius).*(?:华氏|fahrenheit|°?f)", re.IGNORECASE)
F_TO_C_RE = re.compile(r"(-?\\d+(?:\\.\\d+)?)\\s*(?:°?f|华氏度?|fahrenheit).*(?:摄氏|celsius|°?c)", re.IGNORECASE)


def respond(text: str, memory: dict[str, Any], ctx: dict[str, Any]) -> list[dict[str, Any]]:
    lang = (ctx.get("analysis") or {}).get("lang", memory.get("lang", "zh"))
    m_cf = C_TO_F_RE.search(text)
    if m_cf:
        c = float(m_cf.group(1))
        f = c * 9.0 / 5.0 + 32.0
        zh = f"{c:g} 摄氏度等于 {f:.1f} 华氏度。"
        en = f"{c:g}°C equals {f:.1f}°F."
        return [make_candidate("unit_convert", "celsius_to_fahrenheit", bilingual(lang, zh, en), priority=89, confidence=0.95)]
    m_fc = F_TO_C_RE.search(text)
    if m_fc:
        f = float(m_fc.group(1))
        c = (f - 32.0) * 5.0 / 9.0
        zh = f"{f:g} 华氏度约等于 {c:.2f} 摄氏度。"
        en = f"{f:g}°F equals {c:.2f}°C."
        return [make_candidate("unit_convert", "fahrenheit_to_celsius", bilingual(lang, zh, en), priority=89, confidence=0.95)]
    return []
`;

const TEMP_CONVERT_TEST = `import unittest
from modules import unit_convert

class TempConvertTests(unittest.TestCase):
    def test_c_to_f(self):
        cands = unit_convert.respond("把 37 摄氏度换算成华氏度", {}, {"analysis": {"lang": "zh"}})
        self.assertTrue(cands and "98.6" in cands[0]["reply"])

    def test_f_to_c(self):
        cands = unit_convert.respond("Convert 100 fahrenheit to celsius", {}, {"analysis": {"lang": "en"}})
        self.assertTrue(cands and "37.78" in cands[0]["reply"])
`;

function extractSubmittedJudgeIds(prompt: string): string[] {
  const ids: string[] = [];
  for (const m of prompt.matchAll(/^\[([^\]]+)\]/gm)) {
    ids.push(m[1]);
  }
  return ids;
}

describe("pybot Agent-driven self-evolution loop", () => {
  const dirs: string[] = [];

  afterEach(async () => {
    for (const d of dirs.splice(0)) {
      await rm(d, { recursive: true, force: true });
    }
  });

  it("repairs a bad case via Agent, passes AST + unittest + Judge gates, and hot-reloads", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "pybot-evo-repair-"));
    dirs.push(dir);

    const host = createScriptedHost(dir, (prompt) => {
      if (prompt.includes("You are an objective evaluator")) {
        const ids = extractSubmittedJudgeIds(prompt);
        return JSON.stringify({
          summary: "Candidate accurately converts Celsius to Fahrenheit.",
          scores: ids.map((id) => ({
            id,
            baseline_score: 1,
            candidate_score: 10,
            winner: "candidate",
            reason: "Exact temperature conversion",
          })),
        });
      }
      return JSON.stringify({
        summary: "Added pure-Python temperature conversion rules and tests",
        files: [
          { path: "modules/unit_convert.py", content: TEMP_CONVERT_MODULE },
        ],
        tests: [
          { path: "tests/test_unit_convert.py", content: TEMP_CONVERT_TEST },
        ],
      });
    });

    const { api } = pkg.modules.Workbench.create({
      use: { host },
      effect: () => {},
    });

    await api.main.handle(req("GET", "/state"));
    const badChat = await api.main.handle(
      req("POST", "/chat", { body: { text: "把 37 摄氏度换算成华氏度" } }),
    );
    const badEntry = (
      badChat.body as {
        entry: { id: string; trace: { winner: { module: string } } };
      }
    ).entry;
    expect(badEntry.trace.winner.module).toBe("fallback");

    const launch = await api.main.handle(
      req("POST", "/evolve/repair", {
        body: {
          turnId: badEntry.id,
          feedback: "应该准确算出 37 摄氏度 = 98.6 华氏度",
        },
      }),
    );
    expect(launch.status).toBe(202);
    const jobId = (launch.body as { jobId: string }).jobId;
    const job = await waitForJob((r) => api.main.handle(r), jobId);
    expect(job.status).toBe("done");
    expect(job.acceptedRounds).toBe(1);

    // Hot-reloaded bot now answers immediately without restart
    const afterChat = await api.main.handle(
      req("POST", "/chat", { body: { text: "把 37 摄氏度换算成华氏度" } }),
    );
    const afterEntry = (
      afterChat.body as {
        entry: { reply: string; trace: { winner: { module: string } } };
      }
    ).entry;
    expect(afterEntry.trace.winner.module).toBe("unit_convert");
    expect(afterEntry.reply).toContain("98.6");

    // Exported Markdown report contains the accepted round
    const report = await api.main.handle(
      req("GET", "/evolution/export", { query: { format: "md" } }),
    );
    expect(String(report.body)).toContain("YES");
    expect(String(report.body)).toContain("unit_convert");
  }, 30_000);

  it("retries once on AST violation and rejects/rolls back when candidate breaks unit tests", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "pybot-evo-gate-"));
    dirs.push(dir);
    let authorCalls = 0;

    const host = createScriptedHost(dir, (prompt) => {
      if (prompt.includes("You are an objective evaluator")) {
        const ids = extractSubmittedJudgeIds(prompt);
        return JSON.stringify({
          summary: "Candidate improves unit conversion",
          scores: ids.map((id) => ({
            id,
            baseline_score: 1,
            candidate_score: 10,
            winner: "candidate",
            reason: "Correct conversion",
          })),
        });
      }
      authorCalls++;
      // Round 1 Attempt 1: illegal import -> must be rejected by AST gate and retried!
      if (authorCalls === 1) {
        return JSON.stringify({
          summary: "Bad attempt using requests",
          files: [
            {
              path: "modules/unit_convert.py",
              content: "import requests\ndef respond(t,m,c): return []\n",
            },
          ],
          tests: [],
        });
      }
      // Round 1 Attempt 2: clean pure-Python module -> accepted!
      if (authorCalls === 2) {
        return JSON.stringify({
          summary: "Fixed pure-Python temperature converter",
          files: [
            { path: "modules/unit_convert.py", content: TEMP_CONVERT_MODULE },
          ],
          tests: [
            { path: "tests/test_unit_convert.py", content: TEMP_CONVERT_TEST },
          ],
        });
      }
      // Round 2 (both attempts): breaks greeting tests -> must be rejected & rolled back!
      return JSON.stringify({
        summary: "Broken greeting overwrite",
        files: [
          {
            path: "modules/greeting.py",
            content: "def respond(text, memory, ctx):\n    return []\n",
          },
        ],
        tests: [],
      });
    });

    const { api } = pkg.modules.Workbench.create({
      use: { host },
      effect: () => {},
    });
    await api.main.handle(req("GET", "/state"));

    const launch = await api.main.handle(
      req("POST", "/evolve/batch", {
        body: {
          rounds: 2,
          batchSize: 4,
          targetCategory: "unit_convert",
          useJudge: true,
        },
      }),
    );
    expect(launch.status).toBe(202);
    const job = await waitForJob(
      (r) => api.main.handle(r),
      (launch.body as { jobId: string }).jobId,
    );
    expect(job.status).toBe("done");
    expect(job.completedRounds).toBe(2);
    expect(job.acceptedRounds).toBe(1);

    // Greeting still works because Round 2 was cleanly rolled back!
    const greet = await api.main.handle(
      req("POST", "/chat", { body: { text: "你好！" } }),
    );
    expect((greet.body as { entry: { reply: string } }).entry.reply).toContain(
      "你好",
    );
  }, 30_000);

  it("refuses to adopt candidate rules when LLM Judge omits submitted cases (partial verdict fail-closed)", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "pybot-evo-partial-judge-"));
    dirs.push(dir);
    let lastSubmittedCount = 0;

    const host = createScriptedHost(dir, (prompt) => {
      if (prompt.includes("You are an objective evaluator")) {
        const ids = extractSubmittedJudgeIds(prompt);
        lastSubmittedCount = ids.length;
        // Simulate partial judge response: 3+ cases submitted, only 1 winning case returned
        return JSON.stringify({
          summary: "Only judged one case",
          scores: [
            {
              id: ids[0],
              baseline_score: 1,
              candidate_score: 10,
              winner: "candidate",
              reason: "Only scored the first item",
            },
          ],
        });
      }
      return JSON.stringify({
        summary: "Added pure-Python temperature conversion rules",
        files: [
          { path: "modules/unit_convert.py", content: TEMP_CONVERT_MODULE },
        ],
        tests: [
          { path: "tests/test_unit_convert.py", content: TEMP_CONVERT_TEST },
        ],
      });
    });

    const { api } = pkg.modules.Workbench.create({
      use: { host },
      effect: () => {},
    });
    await api.main.handle(req("GET", "/state"));

    // Batch mode: 3 unit_convert cases sent, judge returns only 1 -> MUST reject and NOT promote
    const batchLaunch = await api.main.handle(
      req("POST", "/evolve/batch", {
        body: {
          rounds: 1,
          batchSize: 3,
          targetCategory: "unit_convert",
          useJudge: true,
        },
      }),
    );
    expect(batchLaunch.status).toBe(202);
    const batchJob = await waitForJob(
      (r) => api.main.handle(r),
      (batchLaunch.body as { jobId: string }).jobId,
    );
    expect(lastSubmittedCount).toBe(3);
    expect(batchJob.status).toBe("done");
    expect(batchJob.acceptedRounds).toBe(0);
    const batchRounds = batchJob.rounds as {
      accepted: boolean;
      rejectReason: string | null;
      judgeWinRate: number | null;
    }[];
    expect(batchRounds[0].accepted).toBe(false);
    expect(batchRounds[0].judgeWinRate).toBeNull();
    expect(batchRounds[0].rejectReason).toContain("missing");

    // Candidate rule must NOT have been promoted into the active bot
    const chatAfter = await api.main.handle(
      req("POST", "/chat", { body: { text: "把 37 摄氏度换算成华氏度" } }),
    );
    const entryAfter = (
      chatAfter.body as {
        entry: { id: string; trace: { winner: { module: string } } };
      }
    ).entry;
    expect(entryAfter.trace.winner.module).toBe("fallback");

    // Repair mode: repair-target + changed eval cases (3 total) sent, judge returns only 1 -> MUST reject
    const repairLaunch = await api.main.handle(
      req("POST", "/evolve/repair", {
        body: {
          turnId: entryAfter.id,
          feedback: "应该准确算出 37 摄氏度 = 98.6 华氏度",
        },
      }),
    );
    expect(repairLaunch.status).toBe(202);
    const repairJob = await waitForJob(
      (r) => api.main.handle(r),
      (repairLaunch.body as { jobId: string }).jobId,
    );
    expect(lastSubmittedCount).toBe(3);
    expect(repairJob.status).toBe("done");
    expect(repairJob.acceptedRounds).toBe(0);
    const repairRounds = repairJob.rounds as {
      accepted: boolean;
      rejectReason: string | null;
      judgeWinRate: number | null;
    }[];
    expect(repairRounds[0].accepted).toBe(false);
    expect(repairRounds[0].judgeWinRate).toBeNull();
    expect(repairRounds[0].rejectReason).toContain("missing");
  }, 30_000);
});
