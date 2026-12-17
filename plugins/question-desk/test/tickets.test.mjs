import { expect, it } from "vitest";
import { desk } from "./desk-fixture.mjs";

it("keeps pins while answers arrive and reuses the thread for follow-ups", async () => {
  const { handle, turns, sessions } = desk();
  const ticket = (
    await handle("/tickets", { text: "How do I install an app?" })
  ).body;
  const id = "/tickets/" + ticket.id;
  expect(sessions).toEqual([{ approvalMode: "deny-all" }]);
  expect(ticket.title).toBe("How do I install an app?");
  expect((await handle(id, { action: "pin" })).body.pinned).toBe(true);
  expect((await handle(id, { text: "Next" })).status).toBe(409);
  const first = (await handle()).body.tickets[0];
  expect(first.pinned).toBe(true);
  expect(first.status).toBe("answered");
  await handle(id, { text: "Next" });
  expect(turns.map((t) => t.id)).toEqual(["session-1", "session-1"]);
  expect(turns[0].input[0].text).toContain("skills.en.md#L46");
  expect(turns[1].input[0].text).toMatch(/\nNext$/);
  const updated = (await handle()).body.tickets[0];
  expect(updated.messages).toHaveLength(4);
  expect((await handle(id, { action: "resolve" })).body.status).toBe(
    "resolved",
  );
  expect((await handle(id, { action: "unpin" })).body.pinned).toBe(false);
  expect((await handle()).body.tickets[0].status).toBe("resolved");
});
it("validates before starting a session and never runs with an unconfirmed mode", async () => {
  const { handle, turns, sessions } = desk(null);
  for (const text of [" ", "a".repeat(20001)])
    expect((await handle("/tickets", { text })).status).toBe(400);
  expect(sessions).toHaveLength(0);
  expect((await handle("/tickets", { text: "Hello" })).status).toBe(409);
  expect(turns).toHaveLength(0);
  expect((await handle()).body.tickets).toEqual([]);
});
