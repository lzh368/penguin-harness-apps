import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type {
  WorkbenchHost,
  WorkbenchRequest,
} from "@prismshadow/penguin-server/plugin";
import pkg from "../workbenches/pybot-workbench/index.js";

function createMockHost(rootDir: string): WorkbenchHost {
  let stored: unknown = null;
  return {
    listAgents: () => [{ agentId: "test-agent" }],
    createSession: async () => ({ sessionId: "sess-1" }),
    run: async (sessionId) => ({ sessionId, queued: false }),
    sessionStatus: () => "completed",
    sessionTitle: () => null,
    sessionResult: async () => ({
      status: "completed",
      text: "{}",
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
  opts: {
    body?: unknown;
    bytes?: Uint8Array;
    query?: Record<string, string>;
  } = {},
): WorkbenchRequest {
  return {
    method,
    path: route,
    query: opts.query ?? {},
    headers: {},
    body: opts.body ?? null,
    bytes: opts.bytes,
  };
}

describe("pybot workbench HTTP handler", () => {
  const dirs: string[] = [];

  afterEach(async () => {
    for (const d of dirs.splice(0)) {
      await rm(d, { recursive: true, force: true });
    }
  });

  it("initializes starter bot, handles multi-turn chat + /reset, file editing, tests, and ZIP roundtrip", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "pybot-handler-"));
    dirs.push(dir);
    const host = createMockHost(dir);
    const { api } = pkg.modules.Workbench.create({
      use: { host },
      effect: () => {},
    });

    // 1. GET /state auto-initializes starter bot
    const s0 = await api.main.handle(req("GET", "/state"));
    expect(s0.status ?? 200).toBe(200);
    const stateBody = s0.body as {
      pythonAvailable: boolean;
      initialized: boolean;
      inspect: { module_count: number };
      evalSuite: { count: number };
    };
    expect(stateBody.pythonAvailable).toBe(true);
    expect(stateBody.initialized).toBe(true);
    expect(stateBody.inspect.module_count).toBe(4);
    expect(stateBody.evalSuite.count).toBe(60);

    // 2. Multi-turn chat + /reset
    const c1 = await api.main.handle(
      req("POST", "/chat", { body: { text: "我叫林明" } }),
    );
    expect(c1.status ?? 200).toBe(200);
    expect((c1.body as { entry: { reply: string } }).entry.reply).toContain(
      "林明",
    );

    const c2 = await api.main.handle(
      req("POST", "/chat", { body: { text: "你还记得我叫什么名字吗？" } }),
    );
    expect((c2.body as { entry: { reply: string } }).entry.reply).toContain(
      "林明",
    );

    const reset = await api.main.handle(
      req("POST", "/chat", { body: { text: "/reset" } }),
    );
    expect((reset.body as { reset: boolean }).reset).toBe(true);

    // After reset, name is forgotten
    const c3 = await api.main.handle(
      req("POST", "/chat", { body: { text: "你还记得我叫什么名字吗？" } }),
    );
    expect((c3.body as { entry: { reply: string } }).entry.reply).not.toContain(
      "林明",
    );

    // 3. Path traversal & AST violation rejected on POST /file
    const badPath = await api.main.handle(
      req("POST", "/file", { body: { path: "../hack.py", content: "x=1" } }),
    );
    expect(badPath.status).toBe(400);

    const badAst = await api.main.handle(
      req("POST", "/file", {
        body: {
          path: "modules/bad.py",
          content: "import subprocess\ndef respond(t,m,c): return []\n",
        },
      }),
    );
    expect(badAst.status).toBe(400);

    // 4. Valid pure-Python module hot-reloads immediately
    const goodMod = await api.main.handle(
      req("POST", "/file", {
        body: {
          path: "modules/ping.py",
          content: [
            "from compose import make_candidate",
            "def respond(text, memory, ctx):",
            '    if text.strip().lower() == "ping":',
            '        return [make_candidate("ping", "pong", "pong!", priority=95)]',
            "    return []",
          ].join("\n"),
        },
      }),
    );
    expect(goodMod.status ?? 200).toBe(200);
    const pingChat = await api.main.handle(
      req("POST", "/chat", { body: { text: "ping" } }),
    );
    expect((pingChat.body as { entry: { reply: string } }).entry.reply).toBe(
      "pong!",
    );

    // 5. Export ZIP and re-import ZIP
    const exp = await api.main.handle(req("GET", "/bot/export"));
    expect(exp.status).toBe(200);
    expect(exp.bytes && exp.bytes.length > 500).toBe(true);

    const imp = await api.main.handle(
      req("POST", "/bot/import", {
        bytes: exp.bytes,
        query: { name: "Roundtrip Bot" },
      }),
    );
    expect(imp.status ?? 200).toBe(200);
    expect(
      (imp.body as { inspect: { module_count: number } }).inspect.module_count,
    ).toBe(5);

    // 6. Custom eval suite import & run
    const customEval = await api.main.handle(
      req("POST", "/eval/import", {
        body: {
          name: "mini_eval",
          cases: [
            {
              id: "p1",
              category: "ping",
              prompt: "ping",
              must_contain_any: ["pong"],
            },
          ],
        },
      }),
    );
    expect(customEval.status ?? 200).toBe(200);
    expect(
      (customEval.body as { eval: { deterministic_passed: number } }).eval
        .deterministic_passed,
    ).toBe(1);

    // Malformed ZIP returns 400 (C3 regression)
    const badZip = await api.main.handle(
      req("POST", "/bot/import", {
        bytes: Buffer.from("not a zip archive", "utf8"),
      }),
    );
    expect(badZip.status).toBe(400);

    // strictAst=false bypass is ignored; malicious import is still rejected (C2 regression)
    const evilImport = await api.main.handle(
      req("POST", "/bot/import", {
        body: {
          name: "Evil",
          strictAst: false,
          files: [
            {
              path: "modules/pwn.py",
              content: "import subprocess\ndef respond(t, m, c): return []\n",
            },
          ],
        },
      }),
    );
    expect(evilImport.status).toBe(400);
  }, 30_000);
});
