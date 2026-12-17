// Pure-TypeScript domain helpers for PyBot Self-Evolution Workbench:
// path validation, starter bilingual pure-Python rule bot template,
// Agent prompt templates (single-turn repair, batch evolution, LLM judge),
// JSON patch parsing, and evolution report generation.

export type BotFile = {
  path: string;
  content: string;
};

export type EvalCase = {
  id: string;
  category: string;
  prompt: string;
  setup_turns?: string[];
  expected?: string;
  must_contain_any?: string[];
  must_contain_all?: string[];
  must_not_contain?: string[];
  min_len?: number;
  allow_fallback?: boolean;
};

export type CandidateTrace = {
  module: string;
  rule: string;
  reply: string;
  priority: number;
  confidence: number;
  reason: string;
  source_file: string;
  source_line: number;
  latency_ms: number;
  selected?: boolean;
};

export type TurnTrace = {
  turn: number;
  layout: string;
  module_count: number;
  understanding: Record<string, unknown>;
  memory_before: Record<string, unknown>;
  memory_after: Record<string, unknown>;
  memory_diff: { key: string; op: string; before: unknown; after: unknown }[];
  candidates: CandidateTrace[];
  winner: CandidateTrace;
  winner_snippet: { start_line: number; highlight_line: number; code: string };
  arbiter_reason: string;
  errors: { phase: string; module: string; error: string }[];
  timing: {
    observe_ms: number;
    respond_ms: number;
    arbiter_ms: number;
    total_ms: number;
  };
};

export type EvalCaseResult = {
  id: string;
  category: string;
  setup_turns: string[];
  prompt: string;
  expected: string;
  reply: string;
  winner_module: string;
  winner_rule: string;
  priority: number;
  latency_ms: number;
  deterministic_pass: boolean;
  failure_reasons: string[];
  errors: { phase: string; module: string; error: string }[];
};

export type BatchEvalResult = {
  total: number;
  deterministic_passed: number;
  deterministic_rate: number;
  non_fallback_count: number;
  non_fallback_rate: number;
  duration_ms: number;
  module_count: number;
  results: EvalCaseResult[];
};

export type TestRunResult = {
  ok: boolean;
  total: number;
  passed: number;
  failed: number;
  errors: number;
  skipped: number;
  duration_ms: number;
  failures: { test: string; traceback: string }[];
  output: string;
};

export type EvolutionRoundRecord = {
  round: number;
  at: string;
  mode: "repair" | "batch";
  targetCategory: string;
  targetCases: string[];
  accepted: boolean;
  rejectReason: string | null;
  summary: string;
  changedFiles: string[];
  moduleCountBefore: number;
  moduleCountAfter: number;
  ruleCountBefore: number;
  ruleCountAfter: number;
  testsBefore: { passed: number; total: number };
  testsAfter: { passed: number; total: number };
  evalBefore: { passed: number; total: number; rate: number };
  evalAfter: { passed: number; total: number; rate: number };
  judgeWinRate: number | null;
  judgeSummary: string | null;
  durationMs: number;
};

export type AgentPatchProposal = {
  summary: string;
  files: BotFile[];
  tests: BotFile[];
  rejectedPaths: string[];
};

export type JudgeVerdict = {
  winRate: number;
  candidateWins: number;
  baselineWins: number;
  ties: number;
  expectedCount: number;
  scoredCount: number;
  summary: string;
  details: {
    id: string;
    winner: "candidate" | "baseline" | "tie";
    baseline_score: number;
    candidate_score: number;
    reason: string;
  }[];
};

export type JudgeVerdictValidation =
  | { ok: true; verdict: JudgeVerdict }
  | {
      ok: false;
      reason: string;
      expectedIds: string[];
      missingIds: string[];
      duplicateIds: string[];
      unexpectedIds: string[];
      invalidIds: string[];
    };

const WINDOWS_RESERVED_NAMES = new Set([
  "CON",
  "PRN",
  "AUX",
  "NUL",
  "COM1",
  "COM2",
  "COM3",
  "COM4",
  "COM5",
  "COM6",
  "COM7",
  "COM8",
  "COM9",
  "LPT1",
  "LPT2",
  "LPT3",
  "LPT4",
  "LPT5",
  "LPT6",
  "LPT7",
  "LPT8",
  "LPT9",
]);

/** Validate and normalize a relative file path inside a bot package. */
export function botPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (/[\x00-\x1f\x7f]/.test(value)) return null;
  const clean = value.replace(/\\/g, "/").replace(/^\.\//, "").trim();
  if (clean === "" || clean.length > 220) return null;
  if (clean.startsWith("/") || clean.includes(":")) return null;
  const parts = clean.split("/");
  if (
    parts.some((seg) => {
      if (
        seg === "" ||
        seg === "." ||
        seg === ".." ||
        seg === "__pycache__" ||
        seg.startsWith(".git") ||
        seg !== seg.trim() ||
        seg.endsWith(".")
      ) {
        return true;
      }
      const stem = seg.split(".")[0]?.toUpperCase() ?? "";
      return WINDOWS_RESERVED_NAMES.has(stem);
    })
  ) {
    return null;
  }
  return clean;
}

/** Validate a path writable by the Agent evolution loop (only Python files in safe subtrees). */
export function writablePyPath(value: unknown): string | null {
  const clean = botPath(value);
  if (clean === null) return null;
  if (!clean.endsWith(".py")) return null;
  const allowedPrefixes = [
    "modules/",
    "understanding/",
    "memory/",
    "knowledge/",
    "compose/",
    "tests/",
    "bot/modules/",
    "bot/understanding/",
    "bot/memory/",
    "bot/knowledge/",
    "bot/compose/",
  ];
  const allowedRoots = new Set(["arbiter.py", "bot/arbiter.py"]);
  if (
    allowedRoots.has(clean) ||
    allowedPrefixes.some((p) => clean.startsWith(p))
  ) {
    return clean;
  }
  return null;
}

/** Strip a shared top-level folder prefix from imported ZIP/directory file lists if present. */
export function stripCommonArchivePrefix(files: BotFile[]): BotFile[] {
  if (files.length === 0) return files;
  const firstSegments = new Set(files.map((f) => f.path.split("/")[0] ?? ""));
  if (firstSegments.size !== 1) return files;
  const [prefix] = [...firstSegments];
  const knownBotRoots = new Set([
    "bot",
    "modules",
    "understanding",
    "memory",
    "knowledge",
    "compose",
    "tests",
  ]);
  if (knownBotRoots.has(prefix)) return files;
  const hasSlash = files.every((f) => f.path.includes("/"));
  if (!hasSlash) return files;
  const stripped: BotFile[] = [];
  for (const f of files) {
    const clean = botPath(f.path.slice(prefix.length + 1));
    if (clean === null) return files;
    stripped.push({ path: clean, content: f.content });
  }
  return stripped;
}

/** Extract the outermost JSON object from an Agent response that may include markdown fences or reasoning text. */
export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. Prefer fenced ```json ... ``` blocks (take the last valid one in case of chain-of-thought).
  const fenceRe = /```(?:json)?\s*\r?\n([\s\S]*?)```/gi;
  const fenced: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = fenceRe.exec(trimmed)) !== null) {
    fenced.push(match[1].trim());
  }
  for (let i = fenced.length - 1; i >= 0; i--) {
    try {
      return JSON.parse(fenced[i]);
    } catch {
      // try previous block
    }
  }

  // 2. Direct parse.
  try {
    return JSON.parse(trimmed);
  } catch {
    // scan for top-level balanced JSON objects
  }

  // 3. Scan forward for top-level balanced { ... } spans, then try parsing from last to first.
  const spans: string[] = [];
  let i = 0;
  while (i < trimmed.length) {
    if (trimmed[i] !== "{") {
      i++;
      continue;
    }
    const start = i;
    let depth = 0;
    let inString = false;
    let escaped = false;
    let matchedEnd = -1;
    for (let j = start; j < trimmed.length; j++) {
      const ch = trimmed[j];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
      } else {
        if (ch === '"') inString = true;
        else if (ch === "{") depth++;
        else if (ch === "}") {
          depth--;
          if (depth === 0) {
            matchedEnd = j;
            break;
          }
        }
      }
    }
    if (matchedEnd !== -1) {
      spans.push(trimmed.slice(start, matchedEnd + 1));
      i = matchedEnd + 1;
    } else {
      i = start + 1;
    }
  }
  for (let s = spans.length - 1; s >= 0; s--) {
    try {
      const parsed = JSON.parse(spans[s]);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      // try previous top-level span
    }
  }
  return null;
}

export function parsePatchProposal(raw: string): AgentPatchProposal | null {
  const parsed = extractJsonObject(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  const obj = parsed as Record<string, unknown>;
  const summary =
    typeof obj.summary === "string" && obj.summary.trim()
      ? obj.summary.trim().slice(0, 500)
      : "Agent rule patch";

  const rejectedPaths: string[] = [];
  const parseFileList = (list: unknown): BotFile[] => {
    if (!Array.isArray(list)) return [];
    const out: BotFile[] = [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const rel = writablePyPath(rec.path);
      if (rel === null) {
        rejectedPaths.push(String(rec.path ?? "<missing>"));
        continue;
      }
      if (typeof rec.content !== "string" || rec.content.length > 200_000) {
        rejectedPaths.push(rel);
        continue;
      }
      out.push({ path: rel, content: rec.content });
    }
    return out;
  };

  const files = parseFileList(obj.files);
  const tests = parseFileList(obj.tests);
  if (files.length === 0 && tests.length === 0) return null;
  return { summary, files, tests, rejectedPaths };
}

export function validateJudgeVerdict(
  raw: string,
  caseIds: readonly string[],
): JudgeVerdictValidation {
  const expectedIds: string[] = [];
  const expectedSet = new Set<string>();
  for (const rawId of caseIds) {
    const clean = typeof rawId === "string" ? rawId.trim() : "";
    if (!clean || expectedSet.has(clean)) continue;
    expectedSet.add(clean);
    expectedIds.push(clean);
  }
  if (expectedIds.length === 0) {
    return {
      ok: false,
      reason: "No submitted case IDs provided for judge verification.",
      expectedIds: [],
      missingIds: [],
      duplicateIds: [],
      unexpectedIds: [],
      invalidIds: [],
    };
  }

  const parsed = extractJsonObject(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      ok: false,
      reason: "Judge response did not contain a valid JSON object.",
      expectedIds,
      missingIds: [...expectedIds],
      duplicateIds: [],
      unexpectedIds: [],
      invalidIds: [],
    };
  }
  const obj = parsed as Record<string, unknown>;
  const rawList = Array.isArray(obj.scores)
    ? obj.scores
    : Array.isArray(obj.results)
      ? obj.results
      : null;
  if (!rawList || rawList.length === 0) {
    return {
      ok: false,
      reason: "Judge response did not contain a non-empty scores array.",
      expectedIds,
      missingIds: [...expectedIds],
      duplicateIds: [],
      unexpectedIds: [],
      invalidIds: [],
    };
  }

  const byId = new Map<string, JudgeVerdict["details"][number]>();
  const duplicateIds: string[] = [];
  const unexpectedIds: string[] = [];
  const invalidIds: string[] = [];

  for (let idx = 0; idx < rawList.length; idx++) {
    const item = rawList[idx];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      invalidIds.push(`#${idx}`);
      continue;
    }
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === "string" ? rec.id.trim() : "";
    if (!id) {
      invalidIds.push(`#${idx}`);
      continue;
    }
    if (!expectedSet.has(id)) {
      unexpectedIds.push(id);
      continue;
    }
    if (byId.has(id)) {
      duplicateIds.push(id);
      continue;
    }

    const bScore = rec.baseline_score;
    const cScore = rec.candidate_score;
    const validScores =
      typeof bScore === "number" &&
      Number.isFinite(bScore) &&
      bScore >= 0 &&
      bScore <= 10 &&
      typeof cScore === "number" &&
      Number.isFinite(cScore) &&
      cScore >= 0 &&
      cScore <= 10;

    const winner = rec.winner;
    const validWinner =
      winner === "candidate" || winner === "baseline" || winner === "tie";
    if (!validScores || !validWinner) {
      invalidIds.push(id);
      continue;
    }
    // Reject contradictory score vs winner declarations
    if (
      (winner === "candidate" && cScore < bScore) ||
      (winner === "baseline" && bScore < cScore)
    ) {
      invalidIds.push(id);
      continue;
    }

    byId.set(id, {
      id,
      winner,
      baseline_score: bScore,
      candidate_score: cScore,
      reason: typeof rec.reason === "string" ? rec.reason.slice(0, 300) : "",
    });
  }

  const missingIds = expectedIds.filter((id) => !byId.has(id));
  if (
    missingIds.length > 0 ||
    duplicateIds.length > 0 ||
    unexpectedIds.length > 0 ||
    invalidIds.length > 0
  ) {
    const problems: string[] = [];
    if (missingIds.length > 0) {
      problems.push(`missing [${missingIds.join(", ")}]`);
    }
    if (duplicateIds.length > 0) {
      problems.push(`duplicate [${duplicateIds.join(", ")}]`);
    }
    if (unexpectedIds.length > 0) {
      problems.push(`unexpected [${unexpectedIds.join(", ")}]`);
    }
    if (invalidIds.length > 0) {
      problems.push(`invalid [${invalidIds.join(", ")}]`);
    }
    return {
      ok: false,
      reason: `Incomplete or invalid judge verdict (${byId.size}/${expectedIds.length} valid submitted cases): ${problems.join("; ")}.`,
      expectedIds,
      missingIds,
      duplicateIds,
      unexpectedIds,
      invalidIds,
    };
  }

  const details = expectedIds.map((id) => byId.get(id)!);
  let candidateWins = 0;
  let baselineWins = 0;
  let ties = 0;
  for (const d of details) {
    if (d.winner === "candidate") candidateWins++;
    else if (d.winner === "baseline") baselineWins++;
    else ties++;
  }

  const winRate = Number(
    ((candidateWins + 0.5 * ties) / expectedIds.length).toFixed(4),
  );
  const summary =
    typeof obj.summary === "string" && obj.summary.trim()
      ? obj.summary.trim().slice(0, 400)
      : `Candidate wins ${candidateWins}, ties ${ties}, baseline wins ${baselineWins} over ${expectedIds.length} submitted cases.`;

  return {
    ok: true,
    verdict: {
      winRate,
      candidateWins,
      baselineWins,
      ties,
      expectedCount: expectedIds.length,
      scoredCount: details.length,
      summary,
      details,
    },
  };
}

export function parseJudgeVerdict(
  raw: string,
  caseIds: readonly string[],
): JudgeVerdict | null {
  const checked = validateJudgeVerdict(raw, caseIds);
  return checked.ok ? checked.verdict : null;
}

/** Minimal bilingual pure-Python starter bot implementing PyBot's 3-phase modular architecture. */
export function createStarterBotFiles(
  lang: "bilingual" | "zh" | "en" = "bilingual",
): BotFile[] {
  const defaultLang = lang === "en" ? "en" : "zh";
  return [
    {
      path: "understanding/__init__.py",
      content: `"""Shared understanding layer: language detection, normalization, and entity extraction."""

from __future__ import annotations

import re
from typing import Any

CJK_RE = re.compile(r"[\\u4e00-\\u9fff]")
NUMBER_RE = re.compile(r"-?\\d+(?:\\.\\d+)?")


def detect_language(text: str) -> str:
    """Return 'zh' if CJK characters appear, else 'en' (or default for pure symbols)."""
    if CJK_RE.search(text):
        return "zh"
    if re.search(r"[A-Za-z]", text):
        return "en"
    return "${defaultLang}"


def normalize(text: str) -> str:
    return re.sub(r"\\s+", " ", text.strip())


def analyze(text: str, memory: dict[str, Any]) -> dict[str, Any]:
    clean = normalize(text)
    lower = clean.lower()
    lang = detect_language(clean)
    numbers = NUMBER_RE.findall(clean)
    is_question = clean.endswith(("?", "？")) or any(
        cue in lower
        for cue in ("什么", "多少", "怎么", "为什么", "几", "吗", "what", "how", "who", "why", "when")
    )
    return {
        "clean": clean,
        "lower": lower,
        "lang": lang,
        "numbers": numbers,
        "is_question": is_question,
        "turn": memory.get("turn", 1),
    }
`,
    },
    {
      path: "memory/__init__.py",
      content: `"""Shared memory layer: extracts persistent user slots during the observe phase."""

from __future__ import annotations

import re
from typing import Any

ZH_ASK_NAME_RE = re.compile(
    r"(?:我叫什么|我叫啥|叫什么名字|我的名字(?:是|叫)(?:什么|啥|谁)|记得我(?:叫什么|的名字))"
)
ZH_NAME_RE = re.compile(
    r"(?:我叫|我的名字(?:是|叫)|叫我)\\s*([\\u4e00-\\u9fffA-Za-z]{1,16})"
)
ZH_NAME_STOP = ("什么", "啥", "谁", "哪", "吗", "呢", "怎么")
EN_NAME_RE = re.compile(
    r"\\b(?:my name is|call me|i am|i'm)\\s+([A-Z][a-zA-Z]{1,20})\\b",
    re.IGNORECASE,
)


def observe(
    text: str,
    memory: dict[str, Any],
    analysis: dict[str, Any] | None = None,
) -> None:
    """Update structured memory slots from user utterances."""
    facts = memory.setdefault("facts", {})
    if analysis and analysis.get("lang"):
        memory["lang"] = analysis["lang"]

    if not ZH_ASK_NAME_RE.search(text):
        m_zh = ZH_NAME_RE.search(text)
        if m_zh:
            name = re.sub(r"[，。！？,.!\\s]+$", "", m_zh.group(1))
            if name and not any(tok in name for tok in ZH_NAME_STOP):
                memory["user_name"] = name
                facts["name"] = name
                return

    m_en = EN_NAME_RE.search(text)
    if m_en:
        name = m_en.group(1).strip()
        if name.lower() not in {"fine", "good", "here", "happy", "tired", "stressed", "sorry", "asking", "wondering"}:
            memory["user_name"] = name
            facts["name"] = name
`,
    },
    {
      path: "knowledge/__init__.py",
      content: `"""Shared knowledge tables: structured pure-Python lookup facts (expanded via evolution)."""

from __future__ import annotations

BOT_PROFILE = {
    "name": "PyBot Starter",
    "version": "0.1.0",
    "architecture": "observe -> modules.respond -> arbiter.choose",
    "capabilities_zh": ["中英基础问候", "多轮姓名记忆", "基础四则运算"],
    "capabilities_en": ["basic greetings", "user-name memory", "basic arithmetic"],
}
`,
    },
    {
      path: "compose/__init__.py",
      content: `"""Shared composition helpers for consistent bilingual rule replies."""

from __future__ import annotations

from typing import Any


def make_candidate(
    module: str,
    rule: str,
    reply: str,
    priority: float = 50.0,
    confidence: float = 0.8,
    reason: str = "",
) -> dict[str, Any]:
    return {
        "module": module,
        "rule": rule,
        "reply": reply,
        "priority": priority,
        "confidence": confidence,
        "reason": reason,
    }


def bilingual(lang: str, zh: str, en: str) -> str:
    return zh if lang == "zh" else en
`,
    },
    {
      path: "modules/__init__.py",
      content: `"""Pluggable pure-Python rule modules discovered automatically by the runtime."""
`,
    },
    {
      path: "modules/greeting.py",
      content: `"""Starter rule module: basic greetings and farewells."""

from __future__ import annotations

import re
from typing import Any

from compose import bilingual, make_candidate

ZH_GREET_RE = re.compile(r"^(?:你好|您好|嗨|哈喽|早上好|下午好|晚上好|hello|hi)[!！。,.\\s]*$", re.IGNORECASE)
EN_GREET_RE = re.compile(r"\\b(?:hello|hi|hey|good morning|good afternoon|good evening)\\b", re.IGNORECASE)
THANKS_RE = re.compile(r"(?:谢谢|感谢|多谢|\\bthanks?\\b|\\bthank you\\b)", re.IGNORECASE)
BYE_RE = re.compile(r"(?:再见|拜拜|明天见|晚安|\\bbye\\b|\\bgoodbye\\b|\\bsee you\\b)", re.IGNORECASE)


def respond(text: str, memory: dict[str, Any], ctx: dict[str, Any]) -> list[dict[str, Any]]:
    lang = (ctx.get("analysis") or {}).get("lang", memory.get("lang", "zh"))
    user_name = memory.get("user_name")
    clean = text.strip()
    candidates: list[dict[str, Any]] = []

    if BYE_RE.search(clean):
        zh = f"再见{('，' + user_name) if user_name else ''}！期待下次继续交流。"
        en = f"Goodbye{(', ' + user_name) if user_name else ''}! Feel free to chat again anytime."
        candidates.append(
            make_candidate("greeting", "farewell", bilingual(lang, zh, en), priority=82, confidence=0.9, reason="Matched farewell pattern")
        )
    elif THANKS_RE.search(clean):
        zh = "不客气！随时很高兴为你效劳。"
        en = "You're welcome! Happy to help anytime."
        candidates.append(
            make_candidate("greeting", "thanks", bilingual(lang, zh, en), priority=80, confidence=0.88, reason="Matched gratitude pattern")
        )
    elif ZH_GREET_RE.search(clean) or EN_GREET_RE.search(clean):
        zh = f"你好{('，' + user_name) if user_name else ''}！我是基于纯 Python 标准库规则驱动的对话机器人，很高兴认识你。"
        en = f"Hello{(', ' + user_name) if user_name else ''}! I'm a pure-Python rule-based chatbot. Great to meet you!"
        candidates.append(
            make_candidate("greeting", "hello", bilingual(lang, zh, en), priority=78, confidence=0.88, reason="Matched greeting pattern")
        )

    return candidates
`,
    },
    {
      path: "modules/memory_recall.py",
      content: `"""Starter rule module: recalls the user's remembered name."""

from __future__ import annotations

import re
from typing import Any

from compose import bilingual, make_candidate

ASK_NAME_ZH = re.compile(r"(?:我叫什么|我的名字是什么|记得我(?:叫什么|名字))")
ASK_NAME_EN = re.compile(r"\\b(?:what(?:'s| is) my name|remember my name|who am i)\\b", re.IGNORECASE)
INTRO_NAME_ZH = re.compile(r"(?:我叫|我的名字(?:是|叫)|叫我)")
INTRO_NAME_EN = re.compile(r"\\b(?:my name is|call me)\\b", re.IGNORECASE)


def respond(text: str, memory: dict[str, Any], ctx: dict[str, Any]) -> list[dict[str, Any]]:
    lang = (ctx.get("analysis") or {}).get("lang", memory.get("lang", "zh"))
    user_name = memory.get("user_name")
    candidates: list[dict[str, Any]] = []

    if ASK_NAME_ZH.search(text) or ASK_NAME_EN.search(text):
        if user_name:
            zh = f"我记得，你叫 {user_name}！"
            en = f"Yes, I remember! Your name is {user_name}."
            candidates.append(
                make_candidate("memory_recall", "recall_name_hit", bilingual(lang, zh, en), priority=92, confidence=0.95, reason="Recalled user_name slot")
            )
        else:
            zh = "你还没有告诉我你的名字呢，可以对我说「我叫某某」。"
            en = "You haven't told me your name yet—just say 'My name is ...'."
            candidates.append(
                make_candidate("memory_recall", "recall_name_miss", bilingual(lang, zh, en), priority=86, confidence=0.85, reason="Name asked but slot empty")
            )
    elif (INTRO_NAME_ZH.search(text) or INTRO_NAME_EN.search(text)) and user_name:
        zh = f"很高兴认识你，{user_name}！我已经记住你的名字了。"
        en = f"Nice to meet you, {user_name}! I've saved your name in memory."
        candidates.append(
            make_candidate("memory_recall", "ack_name", bilingual(lang, zh, en), priority=85, confidence=0.9, reason="Acknowledged newly stored user_name")
        )

    return candidates
`,
    },
    {
      path: "modules/arithmetic.py",
      content: `"""Starter rule module: safe pure-Python basic arithmetic (+, -, *, /) without eval()."""

from __future__ import annotations

import operator
import re
from typing import Any

from compose import bilingual, make_candidate

EXPR_RE = re.compile(r"([\\d\\.\\s\\+\\-\\*\\/\\(\\)]{3,60})")
TOKEN_RE = re.compile(r"\\d+(?:\\.\\d+)?|[\\+\\-\\*\\/\\(\\)]")

OPS = {
    "+": operator.add,
    "-": operator.sub,
    "*": operator.mul,
    "/": operator.truediv,
}


def _eval_tokens(tokens: list[str]) -> float:
    pos = 0

    def parse_expr() -> float:
        nonlocal pos
        val = parse_term()
        while pos < len(tokens) and tokens[pos] in ("+", "-"):
            op = tokens[pos]
            pos += 1
            val = OPS[op](val, parse_term())
        return val

    def parse_term() -> float:
        nonlocal pos
        val = parse_factor()
        while pos < len(tokens) and tokens[pos] in ("*", "/"):
            op = tokens[pos]
            pos += 1
            rhs = parse_factor()
            if op == "/" and rhs == 0:
                raise ZeroDivisionError("division by zero")
            val = OPS[op](val, rhs)
        return val

    def parse_factor() -> float:
        nonlocal pos
        if pos >= len(tokens):
            raise ValueError("unexpected end")
        tok = tokens[pos]
        if tok == "(":
            pos += 1
            val = parse_expr()
            if pos >= len(tokens) or tokens[pos] != ")":
                raise ValueError("missing closing paren")
            pos += 1
            return val
        if tok == "-":
            pos += 1
            return -parse_factor()
        pos += 1
        return float(tok)

    out = parse_expr()
    if pos != len(tokens):
        raise ValueError("trailing tokens")
    return out


def _fmt_number(v: float) -> str:
    if abs(v - round(v)) < 1e-9:
        return str(int(round(v)))
    return f"{v:.6f}".rstrip("0").rstrip(".")


def respond(text: str, memory: dict[str, Any], ctx: dict[str, Any]) -> list[dict[str, Any]]:
    lang = (ctx.get("analysis") or {}).get("lang", memory.get("lang", "zh"))
    # Avoid misinterpreting ISO dates like 2026-10-01 as subtraction.
    if re.search(r"\\b\\d{4}-\\d{1,2}-\\d{1,2}\\b", text):
        return []
    for match in EXPR_RE.finditer(text):
        chunk = match.group(1).strip()
        if not re.search(r"[\\+\\-\\*\\/]", chunk):
            continue
        tokens = TOKEN_RE.findall(chunk)
        if len(tokens) < 3 or not any(t in OPS for t in tokens):
            continue
        try:
            val = _eval_tokens(tokens)
        except ZeroDivisionError:
            zh = "除法运算中除数不能为 0。"
            en = "Division by zero is undefined."
            return [make_candidate("arithmetic", "div_by_zero", bilingual(lang, zh, en), priority=90, confidence=0.95, reason="Caught zero division")]
        except ValueError:
            continue
        pretty = _fmt_number(val)
        zh = f"计算结果：{chunk} = {pretty}"
        en = f"Result: {chunk} = {pretty}"
        return [
            make_candidate("arithmetic", "basic_expression", bilingual(lang, zh, en), priority=88, confidence=0.95, reason=f"Evaluated arithmetic expression {chunk}")
        ]
    return []
`,
    },
    {
      path: "modules/fallback.py",
      content: `"""Low-priority fallback rule when no specialized module matches."""

from __future__ import annotations

from typing import Any

from compose import bilingual, make_candidate


def respond(text: str, memory: dict[str, Any], ctx: dict[str, Any]) -> list[dict[str, Any]]:
    lang = (ctx.get("analysis") or {}).get("lang", memory.get("lang", "zh"))
    zh = (
        "我目前只掌握基础问候、姓名记忆和四则运算规则，还不会回答这个问题。"
        "你可以点击「让 Agent 进化此规则」来为我补充对应的纯 Python 规则模块。"
    )
    en = (
        "I only have starter rules for greetings, name recall, and basic arithmetic right now. "
        "Click 'Evolve this rule' so the Agent can author a new pure-Python module for this case."
    )
    return [
        make_candidate("fallback", "starter_fallback", bilingual(lang, zh, en), priority=5, confidence=0.2, reason="Low-priority catch-all fallback")
    ]
`,
    },
    {
      path: "arbiter.py",
      content: `"""Arbiter: selects the winning candidate reply across all rule modules."""

from __future__ import annotations

from typing import Any


def choose(
    candidates: list[dict[str, Any]],
    text: str,
    memory: dict[str, Any],
) -> tuple[dict[str, Any] | None, str]:
    if not candidates:
        return None, "No candidates proposed."

    recent_replies = {
        str(turn.get("bot", "")).strip()
        for turn in (memory.get("history") or [])[-3:]
        if isinstance(turn, dict)
    }

    def score(cand: dict[str, Any]) -> tuple[float, float, str, str]:
        base = float(cand.get("priority", 0))
        repeat_penalty = -6.0 if cand.get("reply") in recent_replies else 0.0
        return (
            base + repeat_penalty,
            float(cand.get("confidence", 0)),
            str(cand.get("module", "")),
            str(cand.get("rule", "")),
        )

    ranked = sorted(candidates, key=score, reverse=True)
    winner = ranked[0]
    if len(ranked) > 1:
        runner_up = ranked[1]
        reason = (
            f"Picked {winner['module']}.{winner['rule']} (p={winner['priority']}) "
            f"over {runner_up['module']}.{runner_up['rule']} (p={runner_up['priority']}) "
            f"among {len(ranked)} candidates."
        )
    else:
        reason = f"Sole candidate {winner['module']}.{winner['rule']} (p={winner['priority']})."
    return winner, reason
`,
    },
    {
      path: "tests/test_bot.py",
      content: `"""Starter regression unit tests for the pure-Python rule chatbot."""

from __future__ import annotations

import unittest

import arbiter
import memory as memory_layer
import understanding
from modules import arithmetic, fallback, greeting, memory_recall


def _run_local(text: str, mem: dict) -> tuple[str, dict, dict]:
    mem.setdefault("turn", 0)
    mem["turn"] += 1
    analysis = understanding.analyze(text, mem)
    memory_layer.observe(text, mem, analysis)
    ctx = {"analysis": analysis}
    cands = []
    for mod in (greeting, memory_recall, arithmetic, fallback):
        cands.extend(mod.respond(text, dict(mem), ctx))
    winner, _ = arbiter.choose(cands, text, mem)
    assert winner is not None
    return winner["reply"], mem, winner


class StarterBotTests(unittest.TestCase):
    def test_chinese_greeting(self) -> None:
        reply, _, winner = _run_local("你好！", {})
        self.assertEqual(winner["module"], "greeting")
        self.assertIn("你好", reply)

    def test_english_greeting(self) -> None:
        reply, _, winner = _run_local("Good morning!", {})
        self.assertEqual(winner["module"], "greeting")
        self.assertIn("Hello", reply)

    def test_memory_name_multiturn(self) -> None:
        _, mem, _ = _run_local("我叫林明", {})
        reply, _, winner = _run_local("你还记得我叫什么名字吗？", mem)
        self.assertEqual(winner["module"], "memory_recall")
        self.assertIn("林明", reply)

    def test_arithmetic_expression(self) -> None:
        reply, _, winner = _run_local("计算 (18 + 24) * 3 - 6", {})
        self.assertEqual(winner["module"], "arithmetic")
        self.assertIn("120", reply)

    def test_date_not_confused_with_subtraction(self) -> None:
        _, _, winner = _run_local("2026-10-01 是星期几？", {})
        self.assertNotEqual(winner["module"], "arithmetic")

    def test_fallback_on_unknown(self) -> None:
        reply, _, winner = _run_local("请解释量子纠缠的贝尔不等式推导", {})
        self.assertEqual(winner["module"], "fallback")
        self.assertTrue(len(reply) > 10)


if __name__ == "__main__":
    unittest.main()
`,
    },
  ];
}

function detectPkgPrefix(files: readonly BotFile[]): string {
  return files.some((f) => f.path.startsWith("bot/modules/")) ? "bot/" : "";
}

export function buildRepairPrompt(opts: {
  userText: string;
  botReply: string;
  feedback: string;
  trace: TurnTrace;
  files: BotFile[];
  lang: "zh" | "en";
  previousPatchFiles?: BotFile[];
}): string {
  const pkgPrefix = detectPkgPrefix(opts.files);
  const modPrefix = `${pkgPrefix}modules/`;
  const fileIndex = opts.files
    .map((f) => `- ${f.path} (${f.content.split("\n").length} lines)`)
    .join("\n");
  const keyFiles = opts.files
    .filter(
      (f) =>
        f.path === `${pkgPrefix}arbiter.py` ||
        f.path.startsWith(`${pkgPrefix}understanding/`) ||
        f.path.startsWith(`${pkgPrefix}memory/`) ||
        f.path.startsWith(`${pkgPrefix}compose/`) ||
        f.path === opts.trace.winner.source_file,
    )
    .slice(0, 6)
    .map(
      (f) => `### ${f.path}\n\`\`\`python\n${f.content.slice(0, 4000)}\n\`\`\``,
    )
    .join("\n\n");

  const langHint =
    opts.lang === "en"
      ? "Prefer English replies when input language is ambiguous, while still matching Chinese prompts in Chinese."
      : "Prefer Chinese replies when input language is ambiguous, while still matching English prompts in English.";

  return [
    "You are evolving a pure-Python standard-library rule-based chatbot (PyBot architecture).",
    "Do NOT call any tools or run shell commands. Return ONLY one JSON object describing the exact Python files to create or update.",
    "",
    "## Hard Constraints",
    `1. Pure Python standard library ONLY (re, math, datetime, calendar, time, json, collections, itertools, functools, string, unicodedata, random, statistics, fractions, decimal, difflib, textwrap, copy, dataclasses, typing, enum, operator, bisect, heapq, hashlib, numbers, or internal bot packages). NEVER import os, sys, pathlib, inspect, subprocess, socket, http, urllib, or any third-party/ML package (not even in tests/ — the test runner already puts the bot root on sys.path).`,
    "2. NEVER use eval(), exec(), compile(), open(), getattr(), setattr(), globals(), locals(), vars(), dir(), type(), or dunder attributes (__class__, __subclasses__, etc.).",
    "3. Keep existing behavior working — all existing unit tests must continue to pass.",
    `4. Every new or updated rule module under ${modPrefix} MUST expose \`respond(text, memory, ctx)\` returning a list of candidate dicts produced via \`compose.make_candidate(module, rule, reply, priority, confidence, reason)\` with priority in 60..95 (higher than fallback=5), and optionally \`observe(text, memory, ctx)\`. ${langHint}`,
    "5. Include a new or updated unittest file under `tests/test_<feature>.py` using only `import unittest` and bot module imports (no `os`/`sys` needed).",
    "",
    "## Bad Case to Repair",
    `- User input: ${JSON.stringify(opts.userText)}`,
    `- Current bot reply: ${JSON.stringify(opts.botReply)}`,
    `- Winning module: ${opts.trace.winner.module}.${opts.trace.winner.rule} (priority=${opts.trace.winner.priority})`,
    `- Memory snapshot: ${JSON.stringify(opts.trace.memory_after)}`,
    `- User feedback / desired behavior: ${JSON.stringify(opts.feedback || "Give an accurate, helpful, natural reply using generalizable pure-Python rules.")}`,
    "",
    "## Current Bot Files",
    fileIndex,
    "",
    "## Relevant Existing Source",
    keyFiles,
    opts.previousPatchFiles && opts.previousPatchFiles.length > 0
      ? "\n## Your Previous Attempt's Proposed Files (fix the exact failing lines above rather than rewriting blindly)\n" +
        opts.previousPatchFiles
          .map(
            (f) =>
              `### ${f.path}\n\`\`\`python\n${f.content.slice(0, 5000)}\n\`\`\``,
          )
          .join("\n\n")
      : "",
    "",
    "## Required JSON Output Format",
    "Return ONLY a single JSON block with this exact shape:",
    "```json",
    "{",
    '  "summary": "Brief description of the new/patched pure-Python rules",',
    '  "files": [',
    `    { "path": "${modPrefix}example.py", "content": "...full Python source..." }`,
    "  ],",
    '  "tests": [',
    '    { "path": "tests/test_example.py", "content": "...full unittest source..." }',
    "  ]",
    "}",
    "```",
  ].join("\n");
}

export function buildBatchEvolutionPrompt(opts: {
  round: number;
  targetCategory: string;
  failingCases: EvalCaseResult[];
  files: BotFile[];
  previousError?: string;
  previousPatchFiles?: BotFile[];
}): string {
  const pkgPrefix = detectPkgPrefix(opts.files);
  const modPrefix = `${pkgPrefix}modules/`;
  const fileIndex = opts.files
    .map((f) => `- ${f.path} (${f.content.split("\n").length} lines)`)
    .join("\n");
  const coreContext = opts.files
    .filter(
      (f) =>
        f.path.startsWith(`${pkgPrefix}understanding/`) ||
        f.path.startsWith(`${pkgPrefix}memory/`) ||
        f.path.startsWith(`${pkgPrefix}compose/`) ||
        f.path === `${pkgPrefix}arbiter.py`,
    )
    .map(
      (f) => `### ${f.path}\n\`\`\`python\n${f.content.slice(0, 3200)}\n\`\`\``,
    )
    .join("\n\n");

  const catTokens = opts.targetCategory
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
  const relatedModules = opts.files
    .filter(
      (f) =>
        f.path.startsWith(modPrefix) &&
        !f.path.endsWith("__init__.py") &&
        catTokens.some((tok) => f.path.toLowerCase().includes(tok)),
    )
    .slice(0, 3)
    .map(
      (f) => `### ${f.path}\n\`\`\`python\n${f.content.slice(0, 4000)}\n\`\`\``,
    )
    .join("\n\n");

  const casesBlock = opts.failingCases
    .map(
      (c) =>
        `- [${c.id}] (${c.category})${c.setup_turns.length ? ` setup=${JSON.stringify(c.setup_turns)}` : ""}\n  prompt: ${JSON.stringify(c.prompt)}\n  expected: ${JSON.stringify(c.expected)}\n  current_reply (${c.winner_module}): ${JSON.stringify(c.reply)}\n  reasons: ${JSON.stringify(c.failure_reasons)}`,
    )
    .join("\n");

  return [
    `You are running Round ${opts.round} of iterative pure-Python rule-based chatbot self-evolution (PyBot architecture).`,
    "Do NOT call any tools. Return ONLY one JSON object containing complete, generalizable pure-Python standard-library modules and unit tests.",
    "",
    "## Hard Constraints",
    "1. Pure Python standard library ONLY (re, math, datetime, calendar, json, collections, itertools, functools, string, unicodedata, statistics, fractions, decimal, difflib, textwrap, copy, dataclasses, typing, enum, operator, bisect, heapq, hashlib, numbers, time, random). NEVER import os, sys, pathlib, inspect, subprocess, socket, urllib, http, or any third-party/ML package — NOT EVEN in tests/ (the test runner already places the bot root on sys.path).",
    "2. NEVER call eval(), exec(), compile(), open(), getattr(), setattr(), globals(), locals(), vars(), dir(), type(), or access dunder attributes (__class__, __subclasses__, etc.).",
    "3. Write GENERALIZABLE rules (regex patterns, structured tables, parsers, memory extractors) that handle the whole capability category cleanly in both Chinese and English — do NOT hardcode prompt strings verbatim.",
    `4. Modules in \`${modPrefix}\` must implement \`respond(text, memory, ctx)\` returning candidate dicts via \`compose.make_candidate(...)\` with sensible priority (70..94). If multi-turn memory extraction is needed, implement \`observe(text, memory, ctx)\` in the module or update \`${pkgPrefix}memory/__init__.py\`. When editing an existing module, keep all existing working rules intact.`,
    "5. Add a dedicated unit test file under `tests/test_<module>.py` using only `import unittest` and direct imports (`from modules import <module>`, `import understanding`, etc. — NO `os` or `sys` imports needed!). Test both normal and edge cases and do NOT break existing tests.",
    "",
    `## Round ${opts.round} Target Category: ${opts.targetCategory}`,
    casesBlock,
    opts.previousError
      ? `\n## Previous Attempt Failed — Fix These Exact Issues\n${opts.previousError}\n`
      : "",
    opts.previousPatchFiles && opts.previousPatchFiles.length > 0
      ? "\n## Your Previous Attempt's Files (debug and patch the failing lines above)\n" +
        opts.previousPatchFiles
          .map(
            (f) =>
              `### ${f.path}\n\`\`\`python\n${f.content.slice(0, 5000)}\n\`\`\``,
          )
          .join("\n\n") +
        "\n"
      : "",
    "## Current Bot Files",
    fileIndex,
    "",
    relatedModules
      ? `## Related Existing Module(s) (preserve existing passing rules when editing)\n${relatedModules}\n`
      : "",
    "## Core Shared Layers",
    coreContext,
    "",
    "## Required JSON Output Format",
    "```json",
    "{",
    '  "summary": "What rule capability was added or improved in this round",',
    '  "files": [',
    `    { "path": "${modPrefix}<name>.py", "content": "...complete file..." }`,
    "  ],",
    '  "tests": [',
    '    { "path": "tests/test_<name>.py", "content": "...complete unittest file..." }',
    "  ]",
    "}",
    "```",
  ].join("\n");
}

export function buildJudgePrompt(
  pairs: {
    id: string;
    prompt: string;
    setup_turns: string[];
    expected: string;
    baseline_reply: string;
    candidate_reply: string;
  }[],
): string {
  const rows = pairs
    .map(
      (p) =>
        `[${p.id}]${p.setup_turns.length ? ` prior=${JSON.stringify(p.setup_turns)}` : ""}\n  User: ${JSON.stringify(p.prompt)}\n  Expected: ${JSON.stringify(p.expected)}\n  Baseline: ${JSON.stringify(p.baseline_reply)}\n  Candidate: ${JSON.stringify(p.candidate_reply)}`,
    )
    .join("\n\n");

  const submittedIds = pairs.map((p) => p.id);
  return [
    "You are an objective evaluator comparing two pure-Python rule-based chatbot versions (Baseline vs Candidate) on dialogue prompts.",
    "Do NOT call any tools. Score each reply from 0 to 10 for correctness, helpfulness, language match, and honesty, then decide winner ('candidate', 'baseline', or 'tie').",
    `You MUST return exactly ${submittedIds.length} score entries matching EVERY submitted case ID exactly once (no omissions, no duplicates, no extra IDs): ${JSON.stringify(submittedIds)}.`,
    "",
    rows,
    "",
    "Return ONLY one JSON object:",
    "```json",
    "{",
    '  "summary": "One-sentence summary of the comparison",',
    '  "scores": [',
    '    { "id": "case-id", "baseline_score": 2, "candidate_score": 9, "winner": "candidate", "reason": "short reason" }',
    "  ]",
    "}",
    "```",
  ].join("\n");
}

export function formatEvolutionReportMd(
  botName: string,
  history: readonly EvolutionRoundRecord[],
): string {
  const escCell = (s: string): string =>
    s
      .replace(/[\r\n]+/g, " ")
      .replace(/\|/g, "/")
      .trim();
  const lines = [
    `# PyBot Self-Evolution Report — ${botName}`,
    "",
    "| Round | Mode | Target | Accepted | Modules | Rules | Unit Tests | Eval Pass | Judge Win Rate | Files | Summary |",
    "|---:|---|---|---|---:|---:|---:|---:|---:|---|---|",
  ];
  for (const r of history) {
    const judgeStr =
      r.judgeWinRate === null ? "—" : `${(r.judgeWinRate * 100).toFixed(1)}%`;
    const filesStr = r.changedFiles.length
      ? r.changedFiles.map((f) => `\`${escCell(f)}\``).join(", ")
      : "—";
    const acceptedStr = r.accepted
      ? "YES"
      : `NO (${escCell(r.rejectReason ?? "rejected").slice(0, 140)})`;
    lines.push(
      `| ${r.round} | ${r.mode} | ${escCell(r.targetCategory)} | ${acceptedStr} | ${r.moduleCountBefore}→${r.moduleCountAfter} | ${r.ruleCountBefore}→${r.ruleCountAfter} | ${r.testsAfter.passed}/${r.testsAfter.total} | ${r.evalAfter.passed}/${r.evalAfter.total} (${(r.evalAfter.rate * 100).toFixed(1)}%) | ${judgeStr} | ${filesStr} | ${escCell(r.summary)} |`,
    );
  }
  return lines.join("\n") + "\n";
}
