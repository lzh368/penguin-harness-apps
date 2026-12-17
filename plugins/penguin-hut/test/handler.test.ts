import { describe, expect, it } from "vitest";
import type {
  WorkbenchHost,
  WorkbenchRequest,
} from "@prismshadow/penguin-server/plugin";
import pkg from "../workbenches/penguin-hut/index.js";

type CreateOptions = Parameters<WorkbenchHost["createSession"]>[0];

function createHost() {
  let stored: unknown = null;
  const created: CreateOptions[] = [];
  const runs: { sessionId: string; text: string }[] = [];
  const host: WorkbenchHost = {
    listAgents: () => [{ agentId: "agent-1" }],
    createSession: async (options) => {
      created.push(options);
      return { sessionId: `session-${created.length}` };
    },
    run: async (sessionId, input) => {
      runs.push({
        sessionId,
        text: input.map((part) => part.text).join(""),
      });
      return { sessionId, queued: false };
    },
    sessionStatus: () => "running",
    sessionTitle: () => null,
    sessionResult: async () => ({ status: "running", text: "", error: null }),
    subscribe: () => () => {},
    dataPaths: () => ({
      dataDir: "/nonexistent/data",
      cacheDir: "/nonexistent/cache",
      stateDir: "/nonexistent/state",
    }),
    socketPath: (name) => `/nonexistent/${name}.sock`,
    getState: () => stored,
    setState: async (next) => {
      stored = next;
    },
    log: () => {},
  };
  const { api } = pkg.modules.Workbench.create({
    use: { host },
    effect: () => {},
  });
  const call = (method: string, path: string, body: unknown = null) =>
    api.main.handle({
      method,
      path,
      query: {},
      headers: {},
      body,
    } as WorkbenchRequest);
  return { call, created, runs };
}

describe("Penguin Hut workbench", () => {
  it("answers a chat message in a Session that may not run tools", async () => {
    const { call, created, runs } = createHost();
    const sent = await call("POST", "/chat", { text: "Good morning!" });

    expect(sent.status ?? 200).toBe(200);
    expect(created).toEqual([{ approvalMode: "deny-all" }]);
    expect(runs).toHaveLength(1);
    expect(runs[0].text).toContain("Good morning!");
    const reply = (
      sent.body as { reply: { status: string; sessionId: string } }
    ).reply;
    expect(reply).toMatchObject({ status: "pending", sessionId: "session-1" });
  });

  it("refuses an empty chat message without opening a Session", async () => {
    const { call, created } = createHost();
    const sent = await call("POST", "/chat", { text: "   " });

    expect(sent.status).toBe(400);
    expect(created).toEqual([]);
  });

  it("keeps saved notes when a page that does not send notes saves", async () => {
    const { call } = createHost();
    const at = new Date().toISOString();
    await call("POST", "/state", {
      doc: {
        notes: [{ id: "n1", text: "Water the plant", at, updatedAt: at }],
        notesUpdatedAt: at,
      },
    });

    await call("POST", "/state", { doc: { activity: "reading" } });

    const state = await call("GET", "/state");
    const doc = (state.body as { doc: { notes: { text: string }[] } }).doc;
    expect(doc.notes.map((note) => note.text)).toEqual(["Water the plant"]);
  });

  it("does not let an older save overwrite newer notes", async () => {
    const { call } = createHost();
    const newer = new Date().toISOString();
    const older = new Date(Date.now() - 60_000).toISOString();
    await call("POST", "/state", {
      doc: {
        notes: [{ id: "n1", text: "New note", at: newer, updatedAt: newer }],
        notesUpdatedAt: newer,
      },
    });

    await call("POST", "/state", {
      doc: {
        notes: [{ id: "n0", text: "Old note", at: older, updatedAt: older }],
        notesUpdatedAt: older,
      },
    });

    const state = await call("GET", "/state");
    const doc = (state.body as { doc: { notes: { text: string }[] } }).doc;
    expect(doc.notes.map((note) => note.text)).toEqual(["New note"]);
  });

  it("answers an unknown route with 404", async () => {
    const { call } = createHost();
    const response = await call("GET", "/nowhere");
    expect(response.status).toBe(404);
  });
});
