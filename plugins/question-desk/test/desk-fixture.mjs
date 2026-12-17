import plugin from "../workbenches/question-desk/index.ts";

export function desk(approvalMode = "deny-all") {
  let state;
  const turns = [];
  const sessions = [];
  const host = {
    getState: () => state,
    setState: async (s) => {
      state = s;
    },
    createSession: async (options) => {
      sessions.push(options);
      return { sessionId: "session-" + sessions.length, approvalMode };
    },
    sessionTitle: () => null,
    run: async (id, input) => turns.push({ id, input }),
    sessionResult: async () => ({
      status: "completed",
      text: "Choose **Settings**. [1](https://penguin.ooo/docs/) <img src=x>",
      error: null,
    }),
  };
  const { api } = plugin.modules.Workbench.create({ use: { host } });
  const handle = (path = "/tickets", body) =>
    api.main.handle({ method: body ? "POST" : "GET", path, body });
  return { handle, turns, sessions, host };
}
