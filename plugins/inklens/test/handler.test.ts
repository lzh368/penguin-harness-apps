/**
 * - A save from an out-of-date revision gets 409, and two saves from the same revision cannot
 *   both succeed.
 * - A failed write answers 500 and does not block the saves after it.
 * - AI arrange sends column structure, not sample values unless the user opts in, and runs in a
 *   Session that denies every tool call.
 * - An unknown route answers 404.
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  WorkbenchHost,
  WorkbenchMain,
  WorkbenchRequest,
} from "@prismshadow/penguin-server/plugin";
import pkg from "../workbenches/inklens/index.js";

type Fake = {
  host: WorkbenchHost;
  stored: () => unknown;
  /** Make the next write reject. */
  failNextWrite: () => void;
  /** Hold every write until `release` is called. */
  holdWrites: () => { release: () => void };
  sessions: { opts: unknown; prompt: string }[];
};

function fakeHost(rootDir: string): Fake {
  let stored: unknown = null;
  let fail = false;
  let gate: Promise<void> | null = null;
  const sessions: { opts: unknown; prompt: string }[] = [];
  const host: WorkbenchHost = {
    listAgents: () => [{ agentId: "agent-1" }],
    createSession: async (opts) => {
      sessions.push({ opts, prompt: "" });
      return { sessionId: `s${sessions.length}` };
    },
    run: async (sessionId, input) => {
      sessions[Number(sessionId.slice(1)) - 1].prompt = input
        .map((i) => i.text)
        .join("\n");
      return { sessionId, queued: false };
    },
    sessionStatus: () => "completed",
    sessionTitle: () => null,
    sessionResult: async () => ({
      status: "completed",
      text: '{"chart":"bar","x":"group","y":"__count__"}',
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
      if (gate) await gate;
      if (fail) {
        fail = false;
        throw new Error("disk full");
      }
      stored = next;
    },
    log: () => {},
  };
  return {
    host,
    stored: () => stored,
    failNextWrite: () => {
      fail = true;
    },
    holdWrites: () => {
      let release = () => {};
      gate = new Promise<void>((resolve) => {
        release = () => {
          gate = null;
          resolve();
        };
      });
      return { release };
    },
    sessions,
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

const save = (main: WorkbenchMain, revision: number, title: string) =>
  main.handle(req("POST", "/state", { body: { doc: { title }, revision } }));

describe("InkLens workbench handler", () => {
  const dirs: string[] = [];
  afterEach(async () => {
    for (const d of dirs.splice(0))
      await rm(d, { recursive: true, force: true });
  });

  async function open() {
    const dir = await mkdtemp(path.join(tmpdir(), "inklens-handler-"));
    dirs.push(dir);
    const fake = fakeHost(dir);
    const { api } = pkg.modules.Workbench.create({
      use: { host: fake.host },
      effect: () => {},
    });
    return { fake, main: api.main };
  }

  it("refuses a save from an out-of-date revision with 409", async () => {
    const { fake, main } = await open();
    expect((await save(main, 0, "first")).status ?? 200).toBe(200);
    expect((await save(main, 1, "second")).status ?? 200).toBe(200);

    const stale = await save(main, 1, "stale");

    expect(stale.status).toBe(409);
    expect(fake.stored()).toMatchObject({
      doc: { title: "second" },
      revision: 2,
    });
  });

  it("lets only one of two concurrent saves from the same revision succeed", async () => {
    const { fake, main } = await open();
    await save(main, 0, "base");
    const held = fake.holdWrites();

    const a = save(main, 1, "from tab A");
    const b = save(main, 1, "from tab B");
    held.release();
    const statuses = (await Promise.all([a, b])).map((r) => r.status ?? 200);

    expect(statuses.sort()).toEqual([200, 409]);
    expect(fake.stored()).toMatchObject({
      doc: { title: "from tab A" },
      revision: 2,
    });
  });

  it("saves again after one write failed", async () => {
    const { fake, main } = await open();
    await save(main, 0, "base");
    fake.failNextWrite();

    const failed = await save(main, 1, "lost");
    const retried = await save(main, 1, "kept");

    expect(failed.status).toBe(500);
    expect(retried.status ?? 200).toBe(200);
    expect(retried.body).toMatchObject({ ok: true, revision: 2 });
    expect(fake.stored()).toMatchObject({
      doc: { title: "kept" },
      revision: 2,
    });
  });

  it("sends column structure without sample values unless asked, in a deny-all Session", async () => {
    const { fake, main } = await open();
    const dataset = {
      name: "Survey",
      rows: 18,
      columns: [
        {
          key: "group",
          type: "text",
          cardinality: 3,
          sample: ["SECRET-A", "SECRET-B"],
        },
        { key: "score", type: "number", cardinality: 12, range: "10–80" },
      ],
    };
    const run = async (samples?: boolean) => {
      const started = await main.handle(
        req("POST", "/ai/plan", {
          body: {
            prompt: "compare scores by group",
            dataset,
            chart: { type: "bar", name: "Scores", mapping: { x: "group" } },
            ...(samples === undefined ? {} : { samples }),
          },
        }),
      );
      const { jobId } = started.body as { jobId: string };
      await vi.waitFor(async () => {
        const job = await main.handle(
          req("GET", "/ai/plan", { query: { id: jobId } }),
        );
        expect((job.body as { status: string }).status).toBe("done");
      });
      return fake.sessions[fake.sessions.length - 1];
    };

    const plain = await run();
    expect(plain.opts).toEqual({ approvalMode: "deny-all" });
    expect(plain.prompt).toContain("group");
    expect(plain.prompt).toContain("score");
    expect(plain.prompt).toContain("compare scores by group");
    expect(plain.prompt).not.toContain("SECRET-A");

    const withSamples = await run(true);
    expect(withSamples.opts).toEqual({ approvalMode: "deny-all" });
    expect(withSamples.prompt).toContain("SECRET-A");
  });

  it("ignores a model chosen in the request body", async () => {
    const { fake, main } = await open();
    await main.handle(
      req("POST", "/ai/plan", {
        body: {
          prompt: "anything",
          model: { provider: "other", modelId: "other-model" },
        },
      }),
    );
    await vi.waitFor(() => expect(fake.sessions).toHaveLength(1));

    expect(fake.sessions[0].opts).toEqual({ approvalMode: "deny-all" });
  });

  it("answers 404 for an unknown route", async () => {
    const { main } = await open();

    const res = await main.handle(req("GET", "/nope"));

    expect(res.status).toBe(404);
  });
});
