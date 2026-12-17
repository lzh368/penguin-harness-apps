/// <reference path="./node-builtins.d.ts" />
// PyBot Self-Evolution Workbench — PenguinHarness Workbench HTTP handler.
//
// Manages a pure-Python standard-library modular rule chatbot (observe -> modules.respond ->
// arbiter.choose), serves live millisecond local chat with full white-box decision traces,
// and orchestrates PenguinHarness Agent-driven single-turn repair and multi-round batch
// self-evolution gated by AST stdlib checks, unittest regression checks, and LLM Judge scoring.

import { randomUUID } from "node:crypto";
import {
  lstat,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  WorkbenchHost,
  WorkbenchPackage,
  WorkbenchRequest,
  WorkbenchResponse,
} from "@prismshadow/penguin-server/plugin";
import { Buffer } from "./bytes.js";
import {
  botPath,
  buildBatchEvolutionPrompt,
  buildJudgePrompt,
  buildRepairPrompt,
  createStarterBotFiles,
  formatEvolutionReportMd,
  parsePatchProposal,
  stripCommonArchivePrefix,
  validateJudgeVerdict,
  writablePyPath,
} from "./pybot.js";
import type {
  BatchEvalResult,
  BotFile,
  EvalCase,
  EvalCaseResult,
  EvolutionRoundRecord,
  JudgeVerdict,
  JudgeVerdictValidation,
  TestRunResult,
  TurnTrace,
} from "./pybot.js";
import {
  findPython,
  inspectBotDir,
  killActiveChildren,
  runBotBatchEval,
  runBotTurn,
  runBotUnitTests,
  verifyBotAst,
  withStagedBot,
} from "./runner.js";
import type { AstCheckResult, BotInspectResult } from "./runner.js";
import { buildZip, extractZip } from "./zip.js";

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const BUNDLED_EVAL_CANDIDATES = [
  path.join(MODULE_DIR, "assets", "bilingual_eval.json"),
  // When PenguinHarness compiles a workbench, JS is emitted under `.build/<revision>/`.
  path.join(MODULE_DIR, "..", "..", "assets", "bilingual_eval.json"),
  path.join(MODULE_DIR, "..", "assets", "bilingual_eval.json"),
];

const MAX_CHAT_TURNS = 80;
const MAX_JOBS = 20;
const MAX_EVAL_CASES = 200;
const MAX_BOT_FILES = 300;
const MAX_FILE_CHARS = 250_000;
const MAX_IMPORT_BYTES = 12 * 1024 * 1024;
const AGENT_TIMEOUT_MS = 10 * 60 * 1000;
const AGENT_POLL_MS = 300;

type ChatTurnEntry = {
  id: string;
  turn: number;
  at: string;
  user: string;
  reply: string;
  trace: TurnTrace;
};

type JobLog = { at: string; message: string };

type EvolutionJob = {
  id: string;
  mode: "repair" | "batch";
  status: "running" | "done" | "failed";
  startedAt: string;
  finishedAt: string | null;
  totalRounds: number;
  completedRounds: number;
  acceptedRounds: number;
  error: string | null;
  logs: JobLog[];
  rounds: EvolutionRoundRecord[];
};

type PersistedState = {
  botName: string;
  botLang: "bilingual" | "zh" | "en";
  initialized: boolean;
  activeBotId: string;
  stamp: string;
  chat: ChatTurnEntry[];
  memory: Record<string, unknown>;
  evalSuiteName: string;
  evalCases: EvalCase[] | null;
  lastEval: BatchEvalResult | null;
  lastTests: TestRunResult | null;
  evolutionHistory: EvolutionRoundRecord[];
  jobs: EvolutionJob[];
};

const nowIso = () => new Date().toISOString();
const errMsg = (err: unknown) =>
  err instanceof Error ? err.message : String(err);

function json(body: unknown, status = 200): WorkbenchResponse {
  return { status, body };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function defaultState(): PersistedState {
  return {
    botName: "PyBot Starter",
    botLang: "bilingual",
    initialized: false,
    activeBotId: "",
    stamp: nowIso(),
    chat: [],
    memory: {},
    evalSuiteName: "bilingual_eval_60",
    evalCases: null,
    lastEval: null,
    lastTests: null,
    evolutionHistory: [],
    jobs: [],
  };
}

function normalizeState(raw: unknown): PersistedState {
  const base = defaultState();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const obj = raw as Record<string, unknown>;
  return {
    botName: typeof obj.botName === "string" ? obj.botName : base.botName,
    botLang:
      obj.botLang === "zh" ||
      obj.botLang === "en" ||
      obj.botLang === "bilingual"
        ? obj.botLang
        : base.botLang,
    initialized: Boolean(obj.initialized),
    activeBotId:
      typeof obj.activeBotId === "string" &&
      /^[0-9a-f-]{36}$/.test(obj.activeBotId)
        ? obj.activeBotId
        : "",
    stamp: typeof obj.stamp === "string" ? obj.stamp : base.stamp,
    chat: Array.isArray(obj.chat) ? (obj.chat as ChatTurnEntry[]) : [],
    memory:
      obj.memory && typeof obj.memory === "object" && !Array.isArray(obj.memory)
        ? (obj.memory as Record<string, unknown>)
        : {},
    evalSuiteName:
      typeof obj.evalSuiteName === "string"
        ? obj.evalSuiteName
        : base.evalSuiteName,
    evalCases: Array.isArray(obj.evalCases)
      ? (obj.evalCases as EvalCase[])
      : null,
    lastEval:
      obj.lastEval && typeof obj.lastEval === "object"
        ? (obj.lastEval as BatchEvalResult)
        : null,
    lastTests:
      obj.lastTests && typeof obj.lastTests === "object"
        ? (obj.lastTests as TestRunResult)
        : null,
    evolutionHistory: Array.isArray(obj.evolutionHistory)
      ? (obj.evolutionHistory as EvolutionRoundRecord[])
      : [],
    jobs: Array.isArray(obj.jobs) ? (obj.jobs as EvolutionJob[]) : [],
  };
}

let cachedBundledEval: { name: string; cases: EvalCase[] } | null = null;

async function loadBundledEval(): Promise<{ name: string; cases: EvalCase[] }> {
  if (cachedBundledEval !== null) return cachedBundledEval;
  let raw: string | null = null;
  let lastErr: unknown = null;
  for (const cand of BUNDLED_EVAL_CANDIDATES) {
    try {
      raw = await readFile(cand, "utf8");
      break;
    } catch (err) {
      lastErr = err;
    }
  }
  if (raw === null) {
    throw lastErr instanceof Error
      ? lastErr
      : new Error("Bundled bilingual_eval.json not found");
  }
  const parsed = JSON.parse(raw) as { name?: string; cases?: EvalCase[] };
  cachedBundledEval = {
    name: parsed.name || "bilingual_eval_60",
    cases: Array.isArray(parsed.cases) ? parsed.cases : [],
  };
  return cachedBundledEval;
}

async function readBotFiles(botDir: string): Promise<BotFile[]> {
  const out: BotFile[] = [];
  async function walk(dir: string, prefix: string): Promise<void> {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (
        entry.name.startsWith(".") ||
        entry.name === "__pycache__" ||
        entry.isSymbolicLink()
      ) {
        continue;
      }
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(abs, rel);
      } else if (entry.isFile()) {
        if (out.length >= MAX_BOT_FILES) continue;
        const content = await readFile(abs, "utf8");
        if (content.length <= MAX_FILE_CHARS) {
          out.push({ path: rel, content });
        }
      }
    }
  }
  await walk(botDir, "");
  return out;
}

function safeResolveInside(baseDir: string, rel: string): string | null {
  const clean = botPath(rel);
  if (clean === null) return null;
  const root = path.resolve(baseDir);
  const prefix = root.endsWith(path.sep) ? root : root + path.sep;
  const resolved = path.resolve(root, ...clean.split("/"));
  return resolved.startsWith(prefix) ? resolved : null;
}

async function writeBotFilesStrict(
  botDir: string,
  files: readonly BotFile[],
): Promise<void> {
  await mkdir(botDir, { recursive: true });
  for (const file of files) {
    const target = safeResolveInside(botDir, file.path);
    if (target === null) {
      throw new Error(`Unsafe bot file path: ${file.path}`);
    }
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, file.content);
  }
}

function mergePatchFiles(
  baseFiles: readonly BotFile[],
  patchFiles: readonly BotFile[],
): BotFile[] {
  const map = new Map<string, string>();
  for (const f of baseFiles) map.set(f.path, f.content);
  for (const f of patchFiles) map.set(f.path, f.content);
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([p, content]) => ({ path: p, content }));
}

async function askAgentOnce(
  host: WorkbenchHost,
  prompt: string,
  isDisposed: () => boolean,
  timeoutMs = AGENT_TIMEOUT_MS,
): Promise<string> {
  if (isDisposed()) throw new Error("Workbench disposed");
  const { sessionId } = await host.createSession({ approvalMode: "deny-all" });
  await host.run(sessionId, [{ text: prompt }]);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (isDisposed()) throw new Error("Workbench disposed");
    const res = await host.sessionResult(sessionId);
    if (res.status === "completed") return res.text || "";
    if (res.status === "failed") {
      throw new Error(res.error || "Agent turn failed");
    }
    await new Promise((r) => setTimeout(r, AGENT_POLL_MS));
  }
  throw new Error(`Agent turn timed out after ${timeoutMs}ms`);
}

function pickFailingCluster(
  evalRes: BatchEvalResult,
  preferredCategory: string | undefined,
  batchSize: number,
  rejectCounts?: ReadonlyMap<string, number>,
): { category: string; cases: EvalCaseResult[] } | null {
  const failing = evalRes.results.filter((r) => !r.deterministic_pass);
  if (failing.length === 0) return null;

  if (preferredCategory) {
    const matching = failing.filter((r) => r.category === preferredCategory);
    if (matching.length > 0) {
      return {
        category: preferredCategory,
        cases: matching.slice(0, batchSize),
      };
    }
  }

  // Group failures by category; prefer categories with fewer rejections, then more failing cases.
  const groups = new Map<string, EvalCaseResult[]>();
  for (const item of failing) {
    const arr = groups.get(item.category) ?? [];
    arr.push(item);
    groups.set(item.category, arr);
  }
  const ranked = [...groups.entries()].sort((a, b) => {
    const ra = rejectCounts?.get(a[0]) ?? 0;
    const rb = rejectCounts?.get(b[0]) ?? 0;
    return ra - rb || b[1].length - a[1].length || a[0].localeCompare(b[0]);
  });
  const [category, list] = ranked[0];
  return { category, cases: list.slice(0, batchSize) };
}

function sanitizeEvalCases(raw: unknown): EvalCase[] | null {
  if (!Array.isArray(raw)) return null;
  const out: EvalCase[] = [];
  for (let i = 0; i < Math.min(raw.length, MAX_EVAL_CASES); i++) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const prompt = typeof rec.prompt === "string" ? rec.prompt.trim() : "";
    if (!prompt) continue;
    const entry: EvalCase = {
      id:
        typeof rec.id === "string" && rec.id.trim()
          ? rec.id.trim().slice(0, 64)
          : `custom-${String(i + 1).padStart(3, "0")}`,
      category:
        typeof rec.category === "string" && rec.category.trim()
          ? rec.category.trim().slice(0, 64)
          : "general",
      prompt,
      expected: typeof rec.expected === "string" ? rec.expected : "",
    };
    if (Array.isArray(rec.setup_turns)) {
      entry.setup_turns = rec.setup_turns
        .filter((s): s is string => typeof s === "string" && s.trim() !== "")
        .slice(0, 8);
    }
    if (Array.isArray(rec.must_contain_any)) {
      entry.must_contain_any = rec.must_contain_any.map(String).slice(0, 12);
    }
    if (Array.isArray(rec.must_contain_all)) {
      entry.must_contain_all = rec.must_contain_all.map(String).slice(0, 12);
    }
    if (Array.isArray(rec.must_not_contain)) {
      entry.must_not_contain = rec.must_not_contain.map(String).slice(0, 12);
    }
    if (typeof rec.min_len === "number" && Number.isFinite(rec.min_len)) {
      entry.min_len = Math.max(1, Math.floor(rec.min_len));
    }
    if (typeof rec.allow_fallback === "boolean") {
      entry.allow_fallback = rec.allow_fallback;
    }
    out.push(entry);
  }
  return out.length > 0 ? out : null;
}

export default {
  modules: {
    Workbench: {
      create({ use: { host }, effect }) {
        const dataDir = host.dataPaths("agent").dataDir;
        const botsRoot = path.join(dataDir, "bots");
        const legacyBotDir = path.join(dataDir, "active-bot");

        let disposed = false;
        const isDisposed = () => disposed;
        effect(() => {
          disposed = true;
          killActiveChildren();
        });

        let queue: Promise<unknown> = Promise.resolve();
        const transact = <T>(
          fn: (
            cur: PersistedState,
          ) =>
            | Promise<{ next: PersistedState; value: T }>
            | { next: PersistedState; value: T },
        ): Promise<T> => {
          const run = queue.then(async () => {
            if (disposed) throw new Error("Workbench disposed");
            const cur = normalizeState(host.getState());
            const res = await fn(cur);
            if (!disposed) {
              await host.setState(res.next);
            }
            return res.value;
          });
          queue = run.catch(() => {});
          return run;
        };

        let opLock: Promise<unknown> = Promise.resolve();
        const withOpLock = <T>(fn: () => Promise<T>): Promise<T> => {
          const run = opLock.then(() => fn());
          opLock = run.catch(() => {});
          return run;
        };

        // Mark any jobs left "running" before a server restart as failed.
        let recoveredOrphanJobs = false;
        async function recoverOrphanJobsOnce(): Promise<void> {
          if (recoveredOrphanJobs) return;
          recoveredOrphanJobs = true;
          const cur = normalizeState(host.getState());
          if (!cur.jobs.some((j) => j.status === "running")) return;
          await transact((latest) => ({
            next: {
              ...latest,
              jobs: latest.jobs.map((j) =>
                j.status === "running"
                  ? {
                      ...j,
                      status: "failed" as const,
                      finishedAt: nowIso(),
                      error: "Workbench restarted while job was running",
                    }
                  : j,
              ),
            },
            value: null,
          }));
        }

        function botDirFor(state: PersistedState): string {
          return state.activeBotId
            ? path.join(botsRoot, state.activeBotId)
            : legacyBotDir;
        }

        async function materializeBotVersion(
          files: readonly BotFile[],
        ): Promise<{ id: string; dir: string }> {
          const id = randomUUID();
          const dir = path.join(botsRoot, id);
          await writeBotFilesStrict(dir, files);
          return { id, dir };
        }

        async function pruneOldBots(keepId: string): Promise<void> {
          try {
            const entries = await readdir(botsRoot, { withFileTypes: true });
            for (const entry of entries) {
              if (!entry.isDirectory() || entry.name === keepId) continue;
              await rm(path.join(botsRoot, entry.name), {
                recursive: true,
                force: true,
              }).catch(() => {});
            }
          } catch {
            // ignore cleanup errors
          }
        }

        async function getEvalCases(state: PersistedState): Promise<{
          name: string;
          cases: EvalCase[];
        }> {
          if (state.evalCases && state.evalCases.length > 0) {
            return { name: state.evalSuiteName, cases: state.evalCases };
          }
          return loadBundledEval();
        }

        async function ensureActiveBot(): Promise<{
          state: PersistedState;
          botDir: string;
        }> {
          await recoverOrphanJobsOnce();
          return withOpLock(async () => {
            const cur = normalizeState(host.getState());
            const existingDir = botDirFor(cur);
            const files = await readBotFiles(existingDir);
            if (cur.initialized && files.length > 0) {
              return { state: cur, botDir: existingDir };
            }
            const starter = createStarterBotFiles(cur.botLang);
            const ver = await materializeBotVersion(starter);
            const [tests, evalSuite] = await Promise.all([
              runBotUnitTests(ver.dir),
              getEvalCases(cur),
            ]);
            const evalRes = await runBotBatchEval(ver.dir, evalSuite.cases);
            const updated = await transact((latest) => {
              const next: PersistedState = {
                ...latest,
                initialized: true,
                activeBotId: ver.id,
                botName: latest.botName || "PyBot Starter",
                stamp: nowIso(),
                lastTests: tests,
                lastEval: evalRes,
              };
              return { next, value: next };
            });
            void pruneOldBots(ver.id);
            return { state: updated, botDir: ver.dir };
          });
        }

        async function updateJob(
          jobId: string,
          updater: (job: EvolutionJob) => EvolutionJob,
        ): Promise<void> {
          if (disposed) return;
          await transact((cur) => ({
            next: {
              ...cur,
              jobs: cur.jobs.map((j) => (j.id === jobId ? updater(j) : j)),
            },
            value: null,
          }));
        }

        async function appendJobLog(
          jobId: string,
          message: string,
        ): Promise<void> {
          if (disposed) return;
          host.log(`[pybot-workbench] ${message}`);
          await updateJob(jobId, (j) => ({
            ...j,
            logs: [...j.logs, { at: nowIso(), message }].slice(-120),
          }));
        }

        async function runJudgeOnPairs(
          pairs: {
            id: string;
            prompt: string;
            setup_turns: string[];
            expected: string;
            baseline_reply: string;
            candidate_reply: string;
          }[],
        ): Promise<JudgeVerdictValidation> {
          const sample = pairs.slice(0, 12);
          const submittedIds = sample.map((p) => p.id);
          if (submittedIds.length === 0) {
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
          const basePrompt = buildJudgePrompt(sample);
          let lastValidation: JudgeVerdictValidation | null = null;
          for (let attempt = 1; attempt <= 2; attempt++) {
            const prompt =
              attempt === 1
                ? basePrompt
                : `${basePrompt}\n\nPrevious attempt was rejected: ${lastValidation && !lastValidation.ok ? lastValidation.reason : "invalid response"}\nYou MUST return valid scores for EVERY submitted case ID exactly once: ${JSON.stringify(submittedIds)}.`;
            try {
              const raw = await askAgentOnce(host, prompt, isDisposed);
              const checked = validateJudgeVerdict(raw, submittedIds);
              if (checked.ok) return checked;
              lastValidation = checked;
              host.log(
                `[pybot-workbench] judge attempt ${attempt} rejected: ${checked.reason}`,
              );
            } catch (err) {
              const reason = `LLM Judge invocation failed: ${errMsg(err)}`;
              host.log(`[pybot-workbench] ${reason}`);
              return {
                ok: false,
                reason,
                expectedIds: submittedIds,
                missingIds: [...submittedIds],
                duplicateIds: [],
                unexpectedIds: [],
                invalidIds: [],
              };
            }
          }
          return (
            lastValidation ?? {
              ok: false,
              reason:
                "LLM Judge did not return a complete, valid verdict for all submitted cases.",
              expectedIds: submittedIds,
              missingIds: [...submittedIds],
              duplicateIds: [],
              unexpectedIds: [],
              invalidIds: [],
            }
          );
        }

        /** Execute one gated evolution iteration (Agent proposal -> AST gate -> unittest gate -> eval/judge -> atomic promote). */
        async function executeSingleEvolutionRound(opts: {
          jobId: string;
          roundNumber: number;
          mode: "repair" | "batch";
          targetCategory: string;
          targetCaseIds: string[];
          buildPrompt: (
            prevError?: string,
            prevPatchFiles?: BotFile[],
          ) => string;
          useJudge: boolean;
          precomputedEval?: BatchEvalResult;
          repairCheck?: {
            userText: string;
            setupTurns?: string[];
            memoryBefore?: Record<string, unknown>;
          };
        }): Promise<EvolutionRoundRecord> {
          const t0 = Date.now();
          const curState = normalizeState(host.getState());
          const startStamp = curState.stamp;
          const baseDir = botDirFor(curState);
          const baseFiles = await readBotFiles(baseDir);
          const evalSuite = await getEvalCases(curState);
          const [beforeInspect, beforeTests, beforeEval] = await Promise.all([
            inspectBotDir(baseDir),
            runBotUnitTests(baseDir),
            opts.precomputedEval
              ? Promise.resolve(opts.precomputedEval)
              : runBotBatchEval(baseDir, evalSuite.cases),
          ]);

          let proposal = null as ReturnType<typeof parsePatchProposal>;
          let lastError = "";
          let lastPatchFiles: BotFile[] = [];
          let stagedAst: AstCheckResult | null = null;
          let stagedTests: TestRunResult | null = null;
          let stagedEval: BatchEvalResult | null = null;
          let stagedInspect: BotInspectResult | null = null;
          let candidateFiles: BotFile[] | null = null;
          let changedPaths: string[] = [];

          // Up to 3 attempts: initial proposal + up to 2 self-fix retries with previous code & tracebacks.
          for (let attempt = 1; attempt <= 3; attempt++) {
            if (disposed) throw new Error("Workbench disposed");
            await appendJobLog(
              opts.jobId,
              `Round ${opts.roundNumber} attempt ${attempt}: invoking PenguinHarness Agent for '${opts.targetCategory}'`,
            );
            const rawReply = await askAgentOnce(
              host,
              opts.buildPrompt(
                lastError || undefined,
                lastPatchFiles.length > 0 ? lastPatchFiles : undefined,
              ),
              isDisposed,
            );
            proposal = parsePatchProposal(rawReply);
            if (!proposal) {
              lastError =
                "Response did not contain a valid JSON patch object with writable Python files under modules/, understanding/, memory/, knowledge/, compose/, arbiter.py, or tests/.";
              continue;
            }
            if (proposal.rejectedPaths.length > 0) {
              lastError =
                "Patch included unwritable or oversized paths: " +
                proposal.rejectedPaths.slice(0, 5).join(", ") +
                ". Only write .py files inside modules/, understanding/, memory/, knowledge/, compose/, tests/, or arbiter.py.";
              await appendJobLog(
                opts.jobId,
                `Path gate rejected: ${lastError}`,
              );
              proposal = null;
              continue;
            }

            const allPatches = [...proposal.files, ...proposal.tests];
            lastPatchFiles = allPatches;
            changedPaths = allPatches.map((f) => f.path);
            candidateFiles = mergePatchFiles(baseFiles, allPatches);

            const check = await withStagedBot(candidateFiles, async (dir) => {
              const ast = await verifyBotAst(dir);
              if (!ast.ok) {
                return { ast, tests: null, evalRes: null, inspect: null };
              }
              const tests = await runBotUnitTests(dir);
              if (!tests.ok || tests.passed < beforeTests.passed) {
                return { ast, tests, evalRes: null, inspect: null };
              }
              const [evalRes, inspect] = await Promise.all([
                runBotBatchEval(dir, evalSuite.cases),
                inspectBotDir(dir),
              ]);
              return { ast, tests, evalRes, inspect };
            });

            stagedAst = check.ast;
            stagedTests = check.tests;
            stagedEval = check.evalRes;
            stagedInspect = check.inspect;

            if (!check.ast.ok) {
              lastError =
                "AST pure-Python stdlib verification failed:\n" +
                check.ast.violations
                  .slice(0, 6)
                  .map((v) => `- ${v.file}:${v.line}: ${v.message}`)
                  .join("\n");
              await appendJobLog(opts.jobId, `AST gate rejected: ${lastError}`);
              continue;
            }
            if (!check.tests || !check.tests.ok) {
              lastError =
                `Unit test gate failed (${check.tests?.passed ?? 0}/${check.tests?.total ?? 0}):\n` +
                (check.tests?.failures ?? [])
                  .slice(0, 3)
                  .map((f) => `${f.test}: ${f.traceback.slice(-900)}`)
                  .join("\n");
              await appendJobLog(
                opts.jobId,
                `Unittest gate rejected attempt ${attempt}: ${lastError.slice(0, 500)}`,
              );
              continue;
            }
            if (check.tests.passed < beforeTests.passed) {
              lastError = `Unit test regression: passed dropped from ${beforeTests.passed} to ${check.tests.passed}.`;
              continue;
            }
            lastError = "";
            break;
          }

          const makeRejected = async (
            reason: string,
          ): Promise<EvolutionRoundRecord> => {
            const rec: EvolutionRoundRecord = {
              round: opts.roundNumber,
              at: nowIso(),
              mode: opts.mode,
              targetCategory: opts.targetCategory,
              targetCases: opts.targetCaseIds,
              accepted: false,
              rejectReason: reason,
              summary: proposal?.summary || "No valid patch produced",
              changedFiles: changedPaths,
              moduleCountBefore: beforeInspect.module_count,
              moduleCountAfter: beforeInspect.module_count,
              ruleCountBefore: beforeInspect.rule_count,
              ruleCountAfter: beforeInspect.rule_count,
              testsBefore: {
                passed: beforeTests.passed,
                total: beforeTests.total,
              },
              testsAfter: {
                passed: beforeTests.passed,
                total: beforeTests.total,
              },
              evalBefore: {
                passed: beforeEval.deterministic_passed,
                total: beforeEval.total,
                rate: beforeEval.deterministic_rate,
              },
              evalAfter: {
                passed: beforeEval.deterministic_passed,
                total: beforeEval.total,
                rate: beforeEval.deterministic_rate,
              },
              judgeWinRate: null,
              judgeSummary: null,
              durationMs: Date.now() - t0,
            };
            if (!disposed) {
              await transact((latest) => ({
                next: {
                  ...latest,
                  evolutionHistory: [...latest.evolutionHistory, rec].slice(
                    -100,
                  ),
                },
                value: null,
              }));
            }
            return rec;
          };

          if (
            !proposal ||
            !candidateFiles ||
            !stagedAst?.ok ||
            !stagedTests?.ok ||
            !stagedEval ||
            !stagedInspect
          ) {
            return makeRejected(
              lastError || "Candidate failed validation gates",
            );
          }

          // Anti-regression check on deterministic eval suite.
          if (
            stagedEval.deterministic_passed < beforeEval.deterministic_passed
          ) {
            return makeRejected(
              `Eval regression: deterministic passes dropped ${beforeEval.deterministic_passed} -> ${stagedEval.deterministic_passed}`,
            );
          }

          // Build pairs for LLM Judge comparison (target cases + any cases whose reply changed).
          const beforeById = new Map(beforeEval.results.map((r) => [r.id, r]));
          const targetSet = new Set(opts.targetCaseIds);
          const judgePairs: {
            id: string;
            prompt: string;
            setup_turns: string[];
            expected: string;
            baseline_reply: string;
            candidate_reply: string;
          }[] = [];

          if (opts.repairCheck && candidateFiles) {
            const repairMem = opts.repairCheck.memoryBefore ?? {};
            const repairRes = await withStagedBot(
              candidateFiles,
              async (dir) => {
                const b = await runBotTurn(
                  baseDir,
                  opts.repairCheck!.userText,
                  repairMem,
                );
                const c = await runBotTurn(
                  dir,
                  opts.repairCheck!.userText,
                  repairMem,
                );
                return { b, c };
              },
            );
            judgePairs.push({
              id: "repair-target",
              prompt: opts.repairCheck.userText,
              setup_turns: opts.repairCheck.setupTurns ?? [],
              expected:
                "Accurate, helpful pure-Python rule reply addressing user feedback",
              baseline_reply: repairRes.b.reply,
              candidate_reply: repairRes.c.reply,
            });
          }

          for (const afterItem of stagedEval.results) {
            const beforeItem = beforeById.get(afterItem.id);
            if (!beforeItem) continue;
            if (
              targetSet.has(afterItem.id) ||
              beforeItem.reply !== afterItem.reply
            ) {
              judgePairs.push({
                id: afterItem.id,
                prompt: afterItem.prompt,
                setup_turns: afterItem.setup_turns,
                expected: afterItem.expected,
                baseline_reply: beforeItem.reply,
                candidate_reply: afterItem.reply,
              });
            }
          }

          let judge: JudgeVerdict | null = null;
          let judgeError: string | null = null;
          if (opts.useJudge && judgePairs.length > 0) {
            const submittedSample = judgePairs.slice(0, 12);
            await appendJobLog(
              opts.jobId,
              `Round ${opts.roundNumber}: running LLM Judge on ${submittedSample.length} submitted case(s): ${submittedSample.map((p) => p.id).join(", ")}`,
            );
            const judgeCheck = await runJudgeOnPairs(submittedSample);
            if (judgeCheck.ok) {
              judge = judgeCheck.verdict;
            } else {
              judgeError = judgeCheck.reason;
              await appendJobLog(
                opts.jobId,
                `Round ${opts.roundNumber}: LLM Judge completeness/validity gate failed: ${judgeCheck.reason}`,
              );
            }
          }

          // Acceptance decision:
          // - Zero test regression AND zero eval regression (already verified above).
          // - Whenever LLM Judge is enabled and cases were submitted, fail closed unless a complete,
          //   valid verdict covering every submitted case ID was received.
          // - In batch mode: require deterministic eval gain OR judge win rate > 0.5.
          const evalGain =
            stagedEval.deterministic_passed - beforeEval.deterministic_passed;
          if (opts.useJudge && judgePairs.length > 0 && judge === null) {
            return makeRejected(
              judgeError ||
                "LLM Judge did not return a complete, valid verdict for all submitted cases",
            );
          }
          const judgePassed = judge === null ? true : judge.winRate >= 0.5;
          const hasEffectiveChange =
            evalGain > 0 ||
            stagedTests.passed > beforeTests.passed ||
            judgePairs.some((p) => p.baseline_reply !== p.candidate_reply);

          if (!judgePassed) {
            return makeRejected(
              `LLM Judge win rate too low (${((judge?.winRate ?? 0) * 100).toFixed(1)}%): ${judge?.summary ?? ""}`,
            );
          }
          if (
            opts.mode === "batch" &&
            evalGain <= 0 &&
            (judge === null || judge.winRate <= 0.5)
          ) {
            return makeRejected(
              `No measurable eval improvement (${beforeEval.deterministic_passed}/${beforeEval.total} unchanged)`,
            );
          }
          if (!hasEffectiveChange) {
            return makeRejected(
              "Patch produced no observable reply or test improvement",
            );
          }

          // Atomic promotion into an immutable versioned directory!
          if (disposed) throw new Error("Workbench disposed");
          const promoted = await withOpLock(async () => {
            const latestNow = normalizeState(host.getState());
            if (latestNow.stamp !== startStamp) {
              return null;
            }
            const ver = await materializeBotVersion(candidateFiles!);
            return ver;
          });
          if (!promoted) {
            return makeRejected(
              "Bot was modified concurrently while round was running; rolled back",
            );
          }

          await appendJobLog(
            opts.jobId,
            `Round ${opts.roundNumber} ACCEPTED & hot-reloaded: ${proposal.summary} (eval ${beforeEval.deterministic_passed}->${stagedEval.deterministic_passed}/${stagedEval.total}, tests ${beforeTests.passed}->${stagedTests.passed})`,
          );

          const record: EvolutionRoundRecord = {
            round: opts.roundNumber,
            at: nowIso(),
            mode: opts.mode,
            targetCategory: opts.targetCategory,
            targetCases: opts.targetCaseIds,
            accepted: true,
            rejectReason: null,
            summary: proposal.summary,
            changedFiles: changedPaths,
            moduleCountBefore: beforeInspect.module_count,
            moduleCountAfter: stagedInspect.module_count,
            ruleCountBefore: beforeInspect.rule_count,
            ruleCountAfter: stagedInspect.rule_count,
            testsBefore: {
              passed: beforeTests.passed,
              total: beforeTests.total,
            },
            testsAfter: {
              passed: stagedTests.passed,
              total: stagedTests.total,
            },
            evalBefore: {
              passed: beforeEval.deterministic_passed,
              total: beforeEval.total,
              rate: beforeEval.deterministic_rate,
            },
            evalAfter: {
              passed: stagedEval.deterministic_passed,
              total: stagedEval.total,
              rate: stagedEval.deterministic_rate,
            },
            judgeWinRate: judge ? judge.winRate : null,
            judgeSummary: judge ? judge.summary : null,
            durationMs: Date.now() - t0,
          };

          await transact((latest) => ({
            next: {
              ...latest,
              activeBotId: promoted.id,
              stamp: nowIso(),
              lastTests: stagedTests,
              lastEval: stagedEval,
              evolutionHistory: [...latest.evolutionHistory, record].slice(
                -100,
              ),
            },
            value: null,
          }));
          void pruneOldBots(promoted.id);

          return record;
        }

        const nextRoundNumber = (state: PersistedState): number =>
          (state.evolutionHistory[state.evolutionHistory.length - 1]?.round ??
            0) + 1;

        const hasRunningJob = (state: PersistedState): boolean =>
          state.jobs.some((j) => j.status === "running");

        return {
          api: {
            main: {
              async handle(req: WorkbenchRequest): Promise<WorkbenchResponse> {
                try {
                  return await routeRequest(req);
                } catch (err) {
                  const msg = errMsg(err);
                  if (msg.includes("Python 3 executable not found")) {
                    return json({ error: msg }, 503);
                  }
                  return json({ error: msg }, 500);
                }
              },
            },
          },
        };

        async function routeRequest(
          req: WorkbenchRequest,
        ): Promise<WorkbenchResponse> {
          const route = req.path.replace(/\/+$/, "") || "/";

          // GET /state
          if (req.method === "GET" && route === "/state") {
            await recoverOrphanJobsOnce();
            let pyOk = true;
            try {
              await findPython();
            } catch {
              pyOk = false;
            }
            const ensured = pyOk ? await ensureActiveBot() : null;
            const state = ensured
              ? ensured.state
              : normalizeState(host.getState());
            const inspect =
              pyOk && ensured ? await inspectBotDir(ensured.botDir) : null;
            const evalSuite = await getEvalCases(state);
            return json({
              pythonAvailable: pyOk,
              initialized: state.initialized,
              botName: state.botName,
              botLang: state.botLang,
              stamp: state.stamp,
              inspect,
              chat: state.chat,
              memory: state.memory,
              evalSuite: {
                name: evalSuite.name,
                count: evalSuite.cases.length,
                categories: [
                  ...new Set(evalSuite.cases.map((c) => c.category)),
                ],
              },
              lastEval: state.lastEval,
              lastTests: state.lastTests,
              evolutionHistory: state.evolutionHistory,
              jobs: state.jobs,
            });
          }

          // POST /bot/init
          if (req.method === "POST" && route === "/bot/init") {
            const body = asRecord(req.body);
            const lang =
              body.lang === "zh" || body.lang === "en"
                ? body.lang
                : "bilingual";
            const name =
              typeof body.name === "string" && body.name.trim()
                ? body.name.trim().slice(0, 80)
                : "PyBot Starter";
            return withOpLock(async () => {
              const starter = createStarterBotFiles(lang);
              const ver = await materializeBotVersion(starter);
              const cur = normalizeState(host.getState());
              const evalSuite = await getEvalCases(cur);
              const [inspect, tests, evalRes] = await Promise.all([
                inspectBotDir(ver.dir),
                runBotUnitTests(ver.dir),
                runBotBatchEval(ver.dir, evalSuite.cases),
              ]);
              await transact((latest) => ({
                next: {
                  ...latest,
                  botName: name,
                  botLang: lang,
                  initialized: true,
                  activeBotId: ver.id,
                  stamp: nowIso(),
                  chat: [],
                  memory: {},
                  lastTests: tests,
                  lastEval: evalRes,
                  evolutionHistory: [],
                },
                value: null,
              }));
              void pruneOldBots(ver.id);
              return json({
                ok: true,
                botName: name,
                inspect,
                tests,
                eval: evalRes,
              });
            });
          }

          // POST /bot/import (JSON file list OR ZIP binary — strict AST gate always enforced)
          if (req.method === "POST" && route === "/bot/import") {
            let rawFiles: BotFile[] = [];
            let name = "Imported PyBot";
            let totalBytes = 0;

            if (req.bytes && req.bytes.length > 0) {
              let extracted;
              try {
                extracted = extractZip(req.bytes, {
                  maxEntries: MAX_BOT_FILES,
                  maxTotalBytes: MAX_IMPORT_BYTES,
                });
              } catch (err) {
                return json({ error: `Invalid ZIP: ${errMsg(err)}` }, 400);
              }
              for (const entry of extracted) {
                const clean = botPath(entry.path);
                if (clean === null) continue;
                if (
                  !clean.endsWith(".py") &&
                  !clean.endsWith(".json") &&
                  !clean.endsWith(".md") &&
                  !clean.endsWith(".txt")
                ) {
                  continue;
                }
                if (rawFiles.length >= MAX_BOT_FILES) {
                  return json(
                    { error: `Too many files (max ${MAX_BOT_FILES})` },
                    413,
                  );
                }
                const text = Buffer.from(entry.data).toString("utf8");
                if (text.length > MAX_FILE_CHARS) {
                  return json({ error: `File too large: ${clean}` }, 413);
                }
                totalBytes += entry.data.length;
                if (totalBytes > MAX_IMPORT_BYTES) {
                  return json(
                    { error: "Import exceeds total size limit" },
                    413,
                  );
                }
                rawFiles.push({ path: clean, content: text });
              }
              if (req.query.name) name = req.query.name.slice(0, 80);
            } else {
              const body = asRecord(req.body);
              if (typeof body.name === "string" && body.name.trim()) {
                name = body.name.trim().slice(0, 80);
              }
              if (!Array.isArray(body.files)) {
                return json({ error: "Expected files[] or ZIP body" }, 400);
              }
              if (body.files.length > MAX_BOT_FILES) {
                return json(
                  { error: `Too many files (max ${MAX_BOT_FILES})` },
                  413,
                );
              }
              for (const item of body.files) {
                if (!item || typeof item !== "object") continue;
                const rec = item as Record<string, unknown>;
                const clean = botPath(rec.path);
                if (clean === null || typeof rec.content !== "string") {
                  return json(
                    { error: `Invalid file path: ${String(rec.path)}` },
                    400,
                  );
                }
                if (rec.content.length > MAX_FILE_CHARS) {
                  return json({ error: `File too large: ${clean}` }, 413);
                }
                totalBytes += Buffer.byteLength(rec.content);
                if (totalBytes > MAX_IMPORT_BYTES) {
                  return json(
                    { error: "Import exceeds total size limit" },
                    413,
                  );
                }
                rawFiles.push({ path: clean, content: rec.content });
              }
            }

            const normalized = stripCommonArchivePrefix(rawFiles);
            if (normalized.length === 0) {
              return json(
                { error: "No valid Python/text files found in import" },
                400,
              );
            }
            if (normalized.some((f) => botPath(f.path) === null)) {
              return json({ error: "Import contains unsafe file paths" }, 400);
            }
            const hasModule = normalized.some(
              (f) =>
                f.path.startsWith("modules/") ||
                f.path.startsWith("bot/modules/"),
            );
            if (!hasModule) {
              return json(
                {
                  error:
                    "Bot package must contain a modules/ or bot/modules/ directory",
                },
                400,
              );
            }

            const ast = await withStagedBot(normalized, (dir) =>
              verifyBotAst(dir),
            );
            if (!ast.ok) {
              return json(
                {
                  error: "Imported bot failed pure-Python stdlib AST check",
                  violations: ast.violations,
                },
                400,
              );
            }

            return withOpLock(async () => {
              const ver = await materializeBotVersion(normalized);
              const cur = normalizeState(host.getState());
              const evalSuite = await getEvalCases(cur);
              const [inspect, tests, evalRes] = await Promise.all([
                inspectBotDir(ver.dir),
                runBotUnitTests(ver.dir),
                runBotBatchEval(ver.dir, evalSuite.cases),
              ]);
              await transact((latest) => ({
                next: {
                  ...latest,
                  botName: name,
                  initialized: true,
                  activeBotId: ver.id,
                  stamp: nowIso(),
                  chat: [],
                  memory: {},
                  lastTests: tests,
                  lastEval: evalRes,
                },
                value: null,
              }));
              void pruneOldBots(ver.id);
              return json({
                ok: true,
                botName: name,
                ast,
                inspect,
                tests,
                eval: evalRes,
              });
            });
          }

          // GET /bot/export
          if (req.method === "GET" && route === "/bot/export") {
            const { botDir } = await ensureActiveBot();
            const files = await readBotFiles(botDir);
            const zipBytes = buildZip(
              files.map((f) => ({
                path: f.path,
                data: Buffer.from(f.content, "utf8"),
              })),
            );
            return {
              status: 200,
              headers: {
                "content-type": "application/zip",
                "content-disposition":
                  'attachment; filename="pybot-package.zip"',
              },
              bytes: zipBytes,
            };
          }

          // POST /chat
          if (req.method === "POST" && route === "/chat") {
            await ensureActiveBot();
            const body = asRecord(req.body);
            const text = typeof body.text === "string" ? body.text.trim() : "";
            if (!text) return json({ error: "Empty message" }, 400);
            if (text.length > 4000) {
              return json({ error: "Message too long" }, 413);
            }
            return withOpLock(async () => {
              if (text === "/reset") {
                await transact((latest) => ({
                  next: { ...latest, chat: [], memory: {} },
                  value: null,
                }));
                return json({ reset: true, chat: [], memory: {} });
              }
              const latest = normalizeState(host.getState());
              const botDir = botDirFor(latest);
              const turnOut = await runBotTurn(botDir, text, latest.memory);
              const entry: ChatTurnEntry = {
                id: randomUUID(),
                turn: turnOut.trace.turn,
                at: nowIso(),
                user: text,
                reply: turnOut.reply,
                trace: turnOut.trace,
              };
              await transact((cur) => ({
                next: {
                  ...cur,
                  memory: turnOut.memory,
                  chat: [...cur.chat, entry].slice(-MAX_CHAT_TURNS),
                },
                value: null,
              }));
              return json({ reset: false, entry, memory: turnOut.memory });
            });
          }

          // POST /chat/reset
          if (req.method === "POST" && route === "/chat/reset") {
            return withOpLock(async () => {
              await transact((latest) => ({
                next: { ...latest, chat: [], memory: {} },
                value: null,
              }));
              return json({ ok: true, chat: [], memory: {} });
            });
          }

          // GET /files
          if (req.method === "GET" && route === "/files") {
            const { botDir } = await ensureActiveBot();
            const [files, inspect] = await Promise.all([
              readBotFiles(botDir),
              inspectBotDir(botDir),
            ]);
            return json({
              inspect,
              files: files.map((f) => ({
                path: f.path,
                lines: f.content.split("\n").length,
                bytes: Buffer.byteLength(f.content),
              })),
            });
          }

          // GET /file?path=...
          if (req.method === "GET" && route === "/file") {
            const { botDir } = await ensureActiveBot();
            const rel = botPath(req.query.path);
            if (rel === null) return json({ error: "Invalid path" }, 400);
            const abs = safeResolveInside(botDir, rel);
            if (abs === null) return json({ error: "Invalid path" }, 400);
            try {
              const st = await lstat(abs);
              if (st.isSymbolicLink() || !st.isFile()) {
                return json({ error: "File not found" }, 404);
              }
              const content = await readFile(abs, "utf8");
              return json({ path: rel, content });
            } catch {
              return json({ error: "File not found" }, 404);
            }
          }

          // POST /file (edit or create a Python file with AST safety check + atomic hot-reload)
          if (req.method === "POST" && route === "/file") {
            await ensureActiveBot();
            const body = asRecord(req.body);
            const rel = writablePyPath(body.path);
            if (rel === null || typeof body.content !== "string") {
              return json(
                {
                  error:
                    "Path must be a .py file inside modules/, understanding/, memory/, knowledge/, compose/, tests/, or arbiter.py",
                },
                400,
              );
            }
            if (body.content.length > MAX_FILE_CHARS) {
              return json({ error: "File too large" }, 413);
            }
            return withOpLock(async () => {
              const latest = normalizeState(host.getState());
              const curDir = botDirFor(latest);
              const ast = await verifyBotAst(curDir, {
                [rel]: body.content as string,
              });
              if (!ast.ok) {
                return json(
                  {
                    error: "AST pure-Python stdlib check failed",
                    violations: ast.violations,
                  },
                  400,
                );
              }
              const baseFiles = await readBotFiles(curDir);
              const nextFiles = mergePatchFiles(baseFiles, [
                { path: rel, content: body.content as string },
              ]);
              const ver = await materializeBotVersion(nextFiles);
              const inspect = await inspectBotDir(ver.dir);
              await transact((cur) => ({
                next: { ...cur, activeBotId: ver.id, stamp: nowIso() },
                value: null,
              }));
              void pruneOldBots(ver.id);
              return json({ ok: true, path: rel, ast, inspect });
            });
          }

          // POST /tests
          if (req.method === "POST" && route === "/tests") {
            const { botDir } = await ensureActiveBot();
            const tests = await runBotUnitTests(botDir);
            await transact((latest) => ({
              next: { ...latest, lastTests: tests },
              value: null,
            }));
            return json(tests);
          }

          // GET /eval/cases
          if (req.method === "GET" && route === "/eval/cases") {
            const { state } = await ensureActiveBot();
            const suite = await getEvalCases(state);
            return json({ name: suite.name, cases: suite.cases });
          }

          // POST /eval/run
          if (req.method === "POST" && route === "/eval/run") {
            const { state, botDir } = await ensureActiveBot();
            const suite = await getEvalCases(state);
            const evalRes = await runBotBatchEval(botDir, suite.cases);
            await transact((latest) => ({
              next: { ...latest, lastEval: evalRes },
              value: null,
            }));
            return json({ suiteName: suite.name, ...evalRes });
          }

          // POST /eval/import
          if (req.method === "POST" && route === "/eval/import") {
            const { botDir } = await ensureActiveBot();
            const body = asRecord(req.body);
            const cases = sanitizeEvalCases(body.cases);
            if (cases === null) {
              return json(
                {
                  error:
                    "Provide a non-empty cases[] array with prompt strings",
                },
                400,
              );
            }
            const suiteName =
              typeof body.name === "string" && body.name.trim()
                ? body.name.trim().slice(0, 80)
                : `custom_eval_${cases.length}`;
            const evalRes = await runBotBatchEval(botDir, cases);
            await transact((latest) => ({
              next: {
                ...latest,
                evalSuiteName: suiteName,
                evalCases: cases,
                lastEval: evalRes,
              },
              value: null,
            }));
            return json({
              ok: true,
              suiteName,
              count: cases.length,
              eval: evalRes,
            });
          }

          // POST /eval/reset
          if (req.method === "POST" && route === "/eval/reset") {
            const { botDir } = await ensureActiveBot();
            const bundled = await loadBundledEval();
            const evalRes = await runBotBatchEval(botDir, bundled.cases);
            await transact((latest) => ({
              next: {
                ...latest,
                evalSuiteName: bundled.name,
                evalCases: null,
                lastEval: evalRes,
              },
              value: null,
            }));
            return json({
              ok: true,
              suiteName: bundled.name,
              count: bundled.cases.length,
              eval: evalRes,
            });
          }

          // POST /evolve/repair (single-turn bad-case repair via PenguinHarness Agent)
          if (req.method === "POST" && route === "/evolve/repair") {
            const { state, botDir } = await ensureActiveBot();
            if (hasRunningJob(state)) {
              return json(
                { error: "An evolution job is already running" },
                409,
              );
            }
            const body = asRecord(req.body);
            const turnId = typeof body.turnId === "string" ? body.turnId : "";
            const turnEntry = turnId
              ? state.chat.find((c) => c.id === turnId)
              : null;
            const userText =
              turnEntry?.user ??
              (typeof body.userText === "string" ? body.userText.trim() : "");
            if (!userText) {
              return json({ error: "Provide turnId or userText" }, 400);
            }
            const feedback =
              typeof body.feedback === "string" ? body.feedback.trim() : "";
            const useJudge = body.useJudge !== false;
            const trace =
              turnEntry?.trace ??
              (await runBotTurn(botDir, userText, {})).trace;
            const botReply = turnEntry?.reply ?? trace.winner.reply;

            const jobId = randomUUID();
            const nextRound = nextRoundNumber(state);
            const job: EvolutionJob = {
              id: jobId,
              mode: "repair",
              status: "running",
              startedAt: nowIso(),
              finishedAt: null,
              totalRounds: 1,
              completedRounds: 0,
              acceptedRounds: 0,
              error: null,
              logs: [
                {
                  at: nowIso(),
                  message: `Queued repair for: ${userText.slice(0, 80)}`,
                },
              ],
              rounds: [],
            };
            const acceptedSlot = await transact((latest) => {
              if (hasRunningJob(latest)) {
                return { next: latest, value: false };
              }
              return {
                next: {
                  ...latest,
                  jobs: [...latest.jobs, job].slice(-MAX_JOBS),
                },
                value: true,
              };
            });
            if (!acceptedSlot) {
              return json(
                { error: "An evolution job is already running" },
                409,
              );
            }

            void (async () => {
              try {
                const latest = normalizeState(host.getState());
                const files = await readBotFiles(botDirFor(latest));
                const record = await executeSingleEvolutionRound({
                  jobId,
                  roundNumber: nextRound,
                  mode: "repair",
                  targetCategory: "chat_repair",
                  targetCaseIds: ["repair-target"],
                  useJudge,
                  repairCheck: {
                    userText,
                    memoryBefore: turnEntry?.trace.memory_before ?? {},
                  },
                  buildPrompt: (prevError, prevPatchFiles) =>
                    buildRepairPrompt({
                      userText,
                      botReply,
                      feedback: prevError
                        ? `${feedback}\n\nFix validation errors from previous attempt:\n${prevError}`
                        : feedback,
                      trace,
                      files,
                      lang: state.botLang === "en" ? "en" : "zh",
                      previousPatchFiles: prevPatchFiles,
                    }),
                });
                await updateJob(jobId, (j) => ({
                  ...j,
                  status: "done",
                  finishedAt: nowIso(),
                  completedRounds: 1,
                  acceptedRounds: record.accepted ? 1 : 0,
                  rounds: [record],
                }));
              } catch (err) {
                await updateJob(jobId, (j) => ({
                  ...j,
                  status: "failed",
                  finishedAt: nowIso(),
                  error: errMsg(err),
                }));
              }
            })();

            return json({ jobId }, 202);
          }

          // POST /evolve/batch (multi-round Agent-driven self-evolution)
          if (req.method === "POST" && route === "/evolve/batch") {
            const { state } = await ensureActiveBot();
            if (hasRunningJob(state)) {
              return json(
                { error: "An evolution job is already running" },
                409,
              );
            }
            const body = asRecord(req.body);
            const rawRounds = Number(body.rounds ?? 3);
            const rounds = Number.isFinite(rawRounds)
              ? Math.max(1, Math.min(20, Math.floor(rawRounds)))
              : 3;
            const rawBatch = Number(body.batchSize ?? 6);
            const batchSize = Number.isFinite(rawBatch)
              ? Math.max(1, Math.min(10, Math.floor(rawBatch)))
              : 6;
            const useJudge = body.useJudge !== false;
            const targetCategory =
              typeof body.targetCategory === "string" &&
              body.targetCategory.trim()
                ? body.targetCategory.trim()
                : undefined;

            const jobId = randomUUID();
            const job: EvolutionJob = {
              id: jobId,
              mode: "batch",
              status: "running",
              startedAt: nowIso(),
              finishedAt: null,
              totalRounds: rounds,
              completedRounds: 0,
              acceptedRounds: 0,
              error: null,
              logs: [
                {
                  at: nowIso(),
                  message: `Started batch evolution (${rounds} round(s), batchSize=${batchSize}, judge=${useJudge})`,
                },
              ],
              rounds: [],
            };
            const acceptedSlot = await transact((latest) => {
              if (hasRunningJob(latest)) {
                return { next: latest, value: false };
              }
              return {
                next: {
                  ...latest,
                  jobs: [...latest.jobs, job].slice(-MAX_JOBS),
                },
                value: true,
              };
            });
            if (!acceptedSlot) {
              return json(
                { error: "An evolution job is already running" },
                409,
              );
            }

            void (async () => {
              try {
                let accepted = 0;
                const roundRecords: EvolutionRoundRecord[] = [];
                const rejectCounts = new Map<string, number>();
                for (let r = 0; r < rounds; r++) {
                  if (disposed) break;
                  const latest = normalizeState(host.getState());
                  const curDir = botDirFor(latest);
                  const suite = await getEvalCases(latest);
                  const curEval = await runBotBatchEval(curDir, suite.cases);
                  const cluster = pickFailingCluster(
                    curEval,
                    targetCategory,
                    batchSize,
                    rejectCounts,
                  );
                  if (!cluster) {
                    await appendJobLog(
                      jobId,
                      `All ${curEval.total} eval cases already pass! Stopping early.`,
                    );
                    break;
                  }
                  const files = await readBotFiles(curDir);
                  const roundNumber = nextRoundNumber(latest);
                  const record = await executeSingleEvolutionRound({
                    jobId,
                    roundNumber,
                    mode: "batch",
                    targetCategory: cluster.category,
                    targetCaseIds: cluster.cases.map((c) => c.id),
                    useJudge,
                    precomputedEval: curEval,
                    buildPrompt: (prevError, prevPatchFiles) =>
                      buildBatchEvolutionPrompt({
                        round: roundNumber,
                        targetCategory: cluster.category,
                        failingCases: cluster.cases,
                        files,
                        previousError: prevError,
                        previousPatchFiles: prevPatchFiles,
                      }),
                  });
                  if (record.accepted) {
                    accepted++;
                  } else {
                    rejectCounts.set(
                      cluster.category,
                      (rejectCounts.get(cluster.category) ?? 0) + 1,
                    );
                  }
                  roundRecords.push(record);
                  await updateJob(jobId, (j) => ({
                    ...j,
                    completedRounds: roundRecords.length,
                    acceptedRounds: accepted,
                    rounds: [...roundRecords],
                  }));
                }
                await updateJob(jobId, (j) => ({
                  ...j,
                  status: "done",
                  finishedAt: nowIso(),
                }));
              } catch (err) {
                await updateJob(jobId, (j) => ({
                  ...j,
                  status: "failed",
                  finishedAt: nowIso(),
                  error: errMsg(err),
                }));
              }
            })();

            return json({ jobId }, 202);
          }

          // GET /jobs/:id
          const jobMatch = /^\/jobs\/([0-9a-f-]{36})$/.exec(route);
          if (req.method === "GET" && jobMatch !== null) {
            const state = normalizeState(host.getState());
            const job = state.jobs.find((j) => j.id === jobMatch[1]);
            if (!job) return json({ error: "Job not found" }, 404);
            return json(job);
          }

          // GET /evolution/export?format=json|md
          if (req.method === "GET" && route === "/evolution/export") {
            const { state } = await ensureActiveBot();
            if (req.query.format === "md") {
              const md = formatEvolutionReportMd(
                state.botName,
                state.evolutionHistory,
              );
              return {
                status: 200,
                headers: {
                  "content-type": "text/markdown; charset=utf-8",
                  "content-disposition":
                    'attachment; filename="pybot-evolution-report.md"',
                },
                body: md,
              };
            }
            return json({
              botName: state.botName,
              exportedAt: nowIso(),
              evalSuiteName: state.evalSuiteName,
              lastTests: state.lastTests,
              lastEval: state.lastEval,
              evolutionHistory: state.evolutionHistory,
            });
          }

          return json({ error: `Not found: ${req.method} ${route}` }, 404);
        }
      },
    },
  },
} satisfies WorkbenchPackage;
