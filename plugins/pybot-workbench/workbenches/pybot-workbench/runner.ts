/// <reference path="./node-builtins.d.ts" />
// Isolated Python subprocess runner for PyBot Workbench:
// runs pybot_runtime.py via stdin/stdout JSON with strict timeout and zero shell interpolation.

import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Buffer } from "./bytes.js";
import {
  botPath,
  type BatchEvalResult,
  type BotFile,
  type EvalCase,
  type TestRunResult,
  type TurnTrace,
} from "./pybot.js";

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const RUNTIME_SCRIPT_CANDIDATES = [
  path.join(MODULE_DIR, "assets", "pybot_runtime.py"),
  // When PenguinHarness compiles a workbench, JS is emitted under `.build/<revision>/`.
  path.join(MODULE_DIR, "..", "..", "assets", "pybot_runtime.py"),
  path.join(MODULE_DIR, "..", "assets", "pybot_runtime.py"),
];

let cachedRuntimeScript: string | null = null;
async function resolveRuntimeScript(): Promise<string> {
  if (cachedRuntimeScript !== null) return cachedRuntimeScript;
  for (const cand of RUNTIME_SCRIPT_CANDIDATES) {
    try {
      const st = await stat(cand);
      if (st.isFile()) {
        cachedRuntimeScript = cand;
        return cand;
      }
    } catch {
      // try next candidate
    }
  }
  throw new Error("Bundled assets/pybot_runtime.py not found");
}

const MAX_STDOUT_BYTES = 8 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 15_000;

export type AstCheckResult = {
  ok: boolean;
  checked_files: number;
  violations: { file: string; line: number; message: string }[];
};

export type BotInspectResult = {
  layout: string;
  pkg_root: string;
  module_count: number;
  rule_count: number;
  module_lines: number;
  total_python_lines: number;
  modules: {
    name: string;
    path: string;
    has_observe: boolean;
    has_respond: boolean;
    rule_count: number;
    line_count: number;
    docstring: string;
  }[];
  layers: Record<string, string[]>;
  arbiter: string[];
  test_files: string[];
};

export type TurnResult = {
  reply: string;
  memory: Record<string, unknown>;
  trace: TurnTrace;
};

type SpawnedChild = ReturnType<typeof spawn>;

let cachedPythonCmd: { bin: string; prefix: string[] } | null = null;
const activeChildren = new Set<SpawnedChild>();

export function killActiveChildren(): void {
  for (const child of activeChildren) {
    try {
      child.kill("SIGTERM");
    } catch {
      // ignore
    }
  }
  activeChildren.clear();
}

function terminateChild(child: SpawnedChild): void {
  try {
    child.kill("SIGTERM");
  } catch {
    // ignore
  }
  setTimeout(() => {
    try {
      child.kill("SIGKILL");
    } catch {
      // ignore
    }
  }, 500);
}

function probeOne(
  bin: string,
  prefix: string[],
): Promise<{ bin: string; prefix: string[] } | null> {
  return new Promise((resolve) => {
    const child = spawn(bin, [...prefix, "--version"], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    const chunks: Uint8Array[] = [];
    let done = false;
    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        terminateChild(child);
        resolve(null);
      }
    }, 3000);
    child.stdout?.on("data", (chunk) => {
      if (chunks.length < 4) chunks.push(chunk);
    });
    child.stderr?.on("data", (chunk) => {
      if (chunks.length < 4) chunks.push(chunk);
    });
    child.on("error", () => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        resolve(null);
      }
    });
    child.on("close", (code) => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        const versionText = Buffer.concat(chunks).toString("utf8");
        const isPy38Plus = /Python 3\.(?:8|9|[1-9]\d)\b/.test(versionText);
        resolve(code === 0 && isPy38Plus ? { bin, prefix } : null);
      }
    });
  });
}

export async function findPython(): Promise<{ bin: string; prefix: string[] }> {
  if (cachedPythonCmd !== null) return cachedPythonCmd;
  const candidates: [string, string[]][] = [
    ["python3", []],
    ["python", []],
    ["py", ["-3"]],
  ];
  for (const [bin, prefix] of candidates) {
    const found = await probeOne(bin, prefix);
    if (found) {
      cachedPythonCmd = found;
      return found;
    }
  }
  throw new Error(
    "Python 3 executable not found on PATH (tried python3, python, py -3).",
  );
}

function safePythonEnv(): Record<string, string | undefined> {
  const procEnv =
    (
      globalThis as unknown as {
        process?: { env?: Record<string, string | undefined> };
      }
    ).process?.env ?? {};
  const keep = [
    "PATH",
    "Path",
    "SYSTEMROOT",
    "SystemRoot",
    "COMSPEC",
    "TEMP",
    "TMP",
    "HOME",
    "USERPROFILE",
    "LANG",
    "LC_ALL",
  ];
  const env: Record<string, string | undefined> = {
    PYTHONIOENCODING: "utf-8",
    PYTHONUTF8: "1",
    PYTHONDONTWRITEBYTECODE: "1",
  };
  for (const key of keep) {
    if (procEnv[key] !== undefined) env[key] = procEnv[key];
  }
  return env;
}

async function execRuntime<T>(
  payload: Record<string, unknown>,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<T> {
  const [py, runtimeScript] = await Promise.all([
    findPython(),
    resolveRuntimeScript(),
  ]);
  const inputJson = JSON.stringify(payload);
  return new Promise<T>((resolve, reject) => {
    const child = spawn(
      py.bin,
      [...py.prefix, "-I", "-B", "-X", "utf8", runtimeScript],
      {
        env: safePythonEnv(),
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    activeChildren.add(child);

    const outChunks: Uint8Array[] = [];
    const errChunks: Uint8Array[] = [];
    let outLen = 0;
    let settled = false;

    const finish = () => {
      activeChildren.delete(child);
      clearTimeout(timer);
    };

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        finish();
        terminateChild(child);
        reject(new Error(`Python runtime timed out after ${timeoutMs}ms`));
      }
    }, timeoutMs);

    child.stdin?.on("error", () => {
      // Ignore EPIPE when child exits early; close handler reports the error.
    });
    child.stdout?.on("data", (chunk) => {
      outLen += chunk.length;
      if (outLen > MAX_STDOUT_BYTES) {
        if (!settled) {
          settled = true;
          finish();
          terminateChild(child);
          reject(
            new Error(
              `Python runtime output exceeded limit (${MAX_STDOUT_BYTES} bytes)`,
            ),
          );
        }
        return;
      }
      outChunks.push(chunk);
    });
    child.stderr?.on("data", (chunk) => {
      if (errChunks.length < 32) errChunks.push(chunk);
    });
    child.on("error", (err) => {
      if (!settled) {
        settled = true;
        finish();
        reject(err);
      }
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      finish();
      const stdout = Buffer.concat(outChunks).toString("utf8").trim();
      const stderr = Buffer.concat(errChunks).toString("utf8").trim();
      if (!stdout) {
        reject(
          new Error(
            `Python runtime exited with code ${code}: ${stderr || "empty output"}`,
          ),
        );
        return;
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(stdout);
      } catch {
        reject(
          new Error(
            `Invalid JSON from Python runtime (code ${code}): ${stdout.slice(0, 300)}`,
          ),
        );
        return;
      }
      if (
        code !== 0 &&
        parsed &&
        typeof parsed === "object" &&
        "error" in parsed
      ) {
        reject(new Error(String((parsed as { error: unknown }).error)));
        return;
      }
      resolve(parsed as T);
    });

    child.stdin?.end(inputJson);
  });
}

/** Materialize bot files into a clean temporary workspace directory and run a callback. */
export async function withStagedBot<T>(
  files: readonly BotFile[],
  fn: (dir: string) => Promise<T>,
): Promise<T> {
  const dir = await mkdtemp(path.join(tmpdir(), "pybot-wb-"));
  const resolvedRoot = path.resolve(dir);
  const rootPrefix = resolvedRoot.endsWith(path.sep)
    ? resolvedRoot
    : resolvedRoot + path.sep;
  try {
    for (const file of files) {
      const clean = botPath(file.path);
      if (clean === null) {
        throw new Error(`Unsafe bot file path: ${file.path}`);
      }
      const target = path.resolve(resolvedRoot, ...clean.split("/"));
      if (!target.startsWith(rootPrefix)) {
        throw new Error(`Path escapes staging root: ${file.path}`);
      }
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, file.content);
    }
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function runBotTurn(
  botDir: string,
  text: string,
  memory: Record<string, unknown>,
): Promise<TurnResult> {
  return execRuntime<TurnResult>({
    cmd: "turn",
    bot_dir: botDir,
    text,
    memory,
  });
}

export async function inspectBotDir(botDir: string): Promise<BotInspectResult> {
  return execRuntime<BotInspectResult>({
    cmd: "inspect",
    bot_dir: botDir,
  });
}

export async function verifyBotAst(
  botDir: string,
  extraFiles?: Record<string, string>,
): Promise<AstCheckResult> {
  return execRuntime<AstCheckResult>({
    cmd: "verify_ast",
    bot_dir: botDir,
    extra_files: extraFiles ?? null,
  });
}

export async function runBotUnitTests(botDir: string): Promise<TestRunResult> {
  return execRuntime<TestRunResult>(
    {
      cmd: "run_tests",
      bot_dir: botDir,
    },
    30_000,
  );
}

export async function runBotBatchEval(
  botDir: string,
  cases: readonly EvalCase[],
): Promise<BatchEvalResult> {
  return execRuntime<BatchEvalResult>(
    {
      cmd: "batch_eval",
      bot_dir: botDir,
      cases,
    },
    30_000,
  );
}
