import { afterEach, describe, expect, it, vi } from "vitest";
import workbenchPkg from "../workbenches/cloudy-planet/index.ts";

type MockRecord = {
  id: string;
  date?: string;
  timestamp?: number;
  mood: string;
  remarks?: string;
  tags?: string[];
  aiSessionId?: string;
  aiIncludeRemarks?: boolean;
  aiContextHasRemarks?: boolean;
  aiModelStartIndex?: number;
  aiChatMessages?: Array<{ sender: string; text: string; timestamp: number }>;
  aiAnalysis?: string;
  isDemo?: boolean;
};

type MockState = {
  customApi?: { apiKey?: string; baseUrl?: string; model?: string } | null;
  records?: MockRecord[];
};

function createMockHost(initialState: MockState) {
  let state = initialState;
  const createdSessions: string[] = [];
  const runCalls: Array<{ sessionId: string; prompt: string }> = [];
  let sessionCounter = 0;

  const host = {
    getState: () => state,
    setState: async (next: unknown) => {
      state = next as MockState;
    },
    createSession: async () => {
      sessionCounter += 1;
      const sessionId = `mock-session-${sessionCounter}`;
      createdSessions.push(sessionId);
      return { sessionId };
    },
    run: async (sessionId: string, parts: Array<{ text: string }>) => {
      runCalls.push({ sessionId, prompt: parts[0]?.text ?? "" });
    },
    sessionResult: async (sessionId: string) => {
      const lastRun = runCalls[runCalls.length - 1];
      return {
        status: "completed" as const,
        text: `host-reply(${sessionId}):${lastRun?.prompt.includes("REPEAT_REMARK") ? "REPEAT_REMARK" : "clean"}`,
      };
    },
  };

  const wb = workbenchPkg.modules.Workbench.create({
    use: { host } as never,
    effect: () => {},
  });

  return {
    handle: wb.api.main.handle,
    getState: () => state,
    createdSessions,
    runCalls,
  };
}

describe("cloudy-planet workbench regressions", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("isolates remark authorization per record across A (false) -> B (true) -> A follow-up", async () => {
    const capturedRequests: Array<{
      messages: Array<{ role: string; content: string }>;
    }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        capturedRequests.push(JSON.parse(String(init?.body)));
        return new Response(
          JSON.stringify({ choices: [{ message: { content: "ok-reply" } }] }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    const { handle, getState } = createMockHost({
      customApi: {
        apiKey: "test-key",
        baseUrl: "https://mock-llm.local/v1",
        model: "mock-model",
      },
      records: [
        {
          id: "rec-A",
          mood: "tired",
          remarks: "REMARK_A_PRIVATE",
          tags: ["工作"],
        },
        {
          id: "rec-B",
          mood: "happy",
          remarks: "REMARK_B_PUBLIC",
          tags: ["社交"],
        },
      ],
    });

    await handle({
      method: "POST",
      path: "/ai-chat",
      body: { recordId: "rec-A", includeRemarks: false },
    } as never);

    await handle({
      method: "POST",
      path: "/ai-chat",
      body: { recordId: "rec-B", includeRemarks: true },
    } as never);

    const recA = getState().records?.find((r) => r.id === "rec-A");
    const recB = getState().records?.find((r) => r.id === "rec-B");
    expect(recA?.aiIncludeRemarks).toBe(false);
    expect(recB?.aiIncludeRemarks).toBe(true);

    await handle({
      method: "POST",
      path: "/ai-chat",
      body: {
        recordId: "rec-A",
        message: "回A追问",
        includeRemarks: recA?.aiIncludeRemarks,
      },
    } as never);

    expect(JSON.stringify(capturedRequests[0])).not.toContain(
      "REMARK_A_PRIVATE",
    );
    expect(JSON.stringify(capturedRequests[1])).toContain("REMARK_B_PUBLIC");
    expect(JSON.stringify(capturedRequests[2])).not.toContain(
      "REMARK_A_PRIVATE",
    );
  });

  it("isolates model context when unchecking remarks after model repeats them (custom API & built-in host)", async () => {
    // Custom API
    const capturedRequests: Array<{
      messages: Array<{ role: string; content: string }>;
    }> = [];
    let turn = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        turn += 1;
        capturedRequests.push(JSON.parse(String(init?.body)));
        const reply =
          turn === 1
            ? "我看到你写了 SECRET_REMARK_CTX ，抱抱你。"
            : `干净回复-${turn}`;
        return new Response(
          JSON.stringify({ choices: [{ message: { content: reply } }] }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    const custom = createMockHost({
      customApi: {
        apiKey: "test-key",
        baseUrl: "https://mock-llm.local/v1",
        model: "mock-model",
      },
      records: [
        {
          id: "rec-C",
          mood: "depressed",
          remarks: "SECRET_REMARK_CTX",
          tags: ["独处"],
        },
      ],
    });

    await custom.handle({
      method: "POST",
      path: "/ai-chat",
      body: { recordId: "rec-C", includeRemarks: true },
    } as never);

    await custom.handle({
      method: "POST",
      path: "/ai-chat",
      body: {
        recordId: "rec-C",
        message: "取消勾选追问1",
        includeRemarks: false,
      },
    } as never);

    const res3 = await custom.handle({
      method: "POST",
      path: "/ai-chat",
      body: {
        recordId: "rec-C",
        message: "取消勾选追问2",
        includeRemarks: false,
      },
    } as never);

    expect(JSON.stringify(capturedRequests[0])).toContain("SECRET_REMARK_CTX");
    expect(JSON.stringify(capturedRequests[1])).not.toContain(
      "SECRET_REMARK_CTX",
    );
    expect(capturedRequests[1].messages).toHaveLength(2);
    expect(JSON.stringify(capturedRequests[2])).not.toContain(
      "SECRET_REMARK_CTX",
    );
    expect(capturedRequests[2].messages).toHaveLength(4);
    const customBody = res3.body as { chatMessages: Array<{ text: string }> };
    expect(
      customBody.chatMessages.some((m) => m.text.includes("SECRET_REMARK_CTX")),
    ).toBe(true);
    expect(customBody.chatMessages).toHaveLength(5);

    // Built-in host session
    const builtIn = createMockHost({
      customApi: null,
      records: [
        {
          id: "rec-H",
          mood: "tired",
          remarks: "REPEAT_REMARK_HOST",
          tags: ["工作"],
        },
      ],
    });

    await builtIn.handle({
      method: "POST",
      path: "/ai-chat",
      body: { recordId: "rec-H", includeRemarks: true },
    } as never);

    await builtIn.handle({
      method: "POST",
      path: "/ai-chat",
      body: { recordId: "rec-H", message: "内置追问1", includeRemarks: false },
    } as never);

    const builtInRes3 = await builtIn.handle({
      method: "POST",
      path: "/ai-chat",
      body: { recordId: "rec-H", message: "内置追问2", includeRemarks: false },
    } as never);

    expect(builtIn.createdSessions).toEqual([
      "mock-session-1",
      "mock-session-2",
    ]);
    expect(builtIn.runCalls[0].sessionId).toBe("mock-session-1");
    expect(builtIn.runCalls[0].prompt).toContain("REPEAT_REMARK_HOST");
    expect(builtIn.runCalls[1].sessionId).toBe("mock-session-2");
    expect(builtIn.runCalls[1].prompt).not.toContain("REPEAT_REMARK_HOST");
    expect(builtIn.runCalls[2].sessionId).toBe("mock-session-2");
    expect(builtIn.runCalls[2].prompt).not.toContain("REPEAT_REMARK_HOST");
    const builtInBody = builtInRes3.body as {
      chatMessages: Array<{ text: string }>;
    };
    expect(builtInBody.chatMessages).toHaveLength(5);
  });

  it("handles legacy records missing aiContextHasRemarks for includeRemarks=false and omitted", async () => {
    const capturedRequests: Array<{
      messages: Array<{ role: string; content: string }>;
    }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        capturedRequests.push(JSON.parse(String(init?.body)));
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: "legacy-clean-reply" } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    const legacyCustom = createMockHost({
      customApi: {
        apiKey: "test-key",
        baseUrl: "https://mock-llm.local/v1",
        model: "mock-model",
      },
      records: [
        {
          id: "leg-1",
          mood: "tired",
          remarks: "LEGACY_REMARK_SECRET",
          aiSessionId: "old-custom-1",
          aiChatMessages: [
            {
              sender: "assistant",
              text: "旧回复：LEGACY_REMARK_SECRET",
              timestamp: 100,
            },
          ],
        },
        {
          id: "leg-2",
          mood: "tired",
          remarks: "LEGACY_REMARK_SECRET",
          aiSessionId: "old-custom-2",
          aiChatMessages: [
            {
              sender: "assistant",
              text: "旧回复：LEGACY_REMARK_SECRET",
              timestamp: 200,
            },
          ],
        },
      ],
    });

    const resFalse = await legacyCustom.handle({
      method: "POST",
      path: "/ai-chat",
      body: {
        recordId: "leg-1",
        message: "旧手账追问false",
        includeRemarks: false,
      },
    } as never);
    const resOmit = await legacyCustom.handle({
      method: "POST",
      path: "/ai-chat",
      body: { recordId: "leg-2", message: "旧手账追问缺省" },
    } as never);

    expect(JSON.stringify(capturedRequests[0])).not.toContain(
      "LEGACY_REMARK_SECRET",
    );
    expect(JSON.stringify(capturedRequests[1])).not.toContain(
      "LEGACY_REMARK_SECRET",
    );
    const rec1 = (resFalse.body as { records: MockRecord[] }).records[0];
    const rec2 = (resOmit.body as { records: MockRecord[] }).records[1];
    expect(rec1.remarks).toBe("LEGACY_REMARK_SECRET");
    expect(rec1.aiContextHasRemarks).toBe(false);
    expect(
      rec1.aiChatMessages?.some((m) => m.text.includes("LEGACY_REMARK_SECRET")),
    ).toBe(true);
    expect(rec2.remarks).toBe("LEGACY_REMARK_SECRET");
    expect(rec2.aiContextHasRemarks).toBe(false);
    expect(
      rec2.aiChatMessages?.some((m) => m.text.includes("LEGACY_REMARK_SECRET")),
    ).toBe(true);

    // Built-in host legacy compatibility
    const legacyHost = createMockHost({
      customApi: null,
      records: [
        {
          id: "leg-h1",
          mood: "calm",
          remarks: "LEGACY_HOST_SECRET",
          aiSessionId: "old-host-sess-1",
          aiChatMessages: [
            {
              sender: "assistant",
              text: "旧宿主回复：LEGACY_HOST_SECRET",
              timestamp: 100,
            },
          ],
        },
        {
          id: "leg-h2",
          mood: "calm",
          remarks: "LEGACY_HOST_SECRET",
          aiSessionId: "old-host-sess-2",
          aiChatMessages: [
            {
              sender: "assistant",
              text: "旧宿主回复：LEGACY_HOST_SECRET",
              timestamp: 200,
            },
          ],
        },
      ],
    });

    await legacyHost.handle({
      method: "POST",
      path: "/ai-chat",
      body: { recordId: "leg-h1", message: "宿主false", includeRemarks: false },
    } as never);
    const hostRes2 = await legacyHost.handle({
      method: "POST",
      path: "/ai-chat",
      body: { recordId: "leg-h2", message: "宿主缺省" },
    } as never);

    expect(legacyHost.createdSessions).toEqual([
      "mock-session-1",
      "mock-session-2",
    ]);
    expect(
      legacyHost.runCalls.some((c) => c.sessionId.startsWith("old-host-sess")),
    ).toBe(false);
    expect(
      legacyHost.runCalls.some((c) => c.prompt.includes("LEGACY_HOST_SECRET")),
    ).toBe(false);
    const hRec2 = (hostRes2.body as { records: MockRecord[] }).records[1];
    expect(hRec2.remarks).toBe("LEGACY_HOST_SECRET");
    expect(
      hRec2.aiChatMessages?.some((m) => m.text.includes("LEGACY_HOST_SECRET")),
    ).toBe(true);
  });

  it("imports demo data idempotently across repeated calls while preserving user records", async () => {
    const { handle } = createMockHost({
      records: [
        {
          id: "user-record-keep",
          date: "2026-12-16",
          timestamp: 1700000000000,
          mood: "calm",
          remarks: "USER_KEEP_REMARK",
          tags: ["测试"],
        },
      ],
    });

    const d1 = (await handle({ method: "POST", path: "/demo" } as never))
      .body as {
      records: MockRecord[];
      addedCount: number;
    };
    const d2 = (await handle({ method: "POST", path: "/demo" } as never))
      .body as {
      records: MockRecord[];
      addedCount: number;
    };
    const d3 = (await handle({ method: "POST", path: "/demo" } as never))
      .body as {
      records: MockRecord[];
      addedCount: number;
    };

    expect(d1.records.find((r) => r.id === "user-record-keep")?.remarks).toBe(
      "USER_KEEP_REMARK",
    );
    expect(d2.records).toHaveLength(d1.records.length);
    expect(d3.records).toHaveLength(d1.records.length);
    expect(d2.addedCount).toBe(0);
    expect(d3.addedCount).toBe(0);

    const ids1 = d1.records.map((r) => r.id);
    const ids2 = d2.records.map((r) => r.id);
    const ids3 = d3.records.map((r) => r.id);
    expect(ids2).toEqual(ids1);
    expect(ids3).toEqual(ids1);
  });
});
