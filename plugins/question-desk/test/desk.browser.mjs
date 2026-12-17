import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { desk } from "./desk-fixture.mjs";

async function openDesk(
  t,
  { mobile = false, fixture = desk(), failFirstGuide = false } = {},
) {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({
    locale: "zh-CN",
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1360, height: 900 },
    hasTouch: mobile,
    isMobile: mobile,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(8500);
  const writes = [];
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== "http://desk.test") return route.abort();
    if (url.pathname.startsWith("/api/")) {
      if (req.method() !== "GET") writes.push(url.pathname);
      if (url.pathname === "/api/handbook" && failFirstGuide) {
        failFirstGuide = false;
        return route.fulfill({ status: 503, json: { error: "Unavailable" } });
      }
      const { body, status } = await fixture.handle(
        url.pathname.slice(4),
        req.postDataJSON(),
      );
      return route.fulfill({ status: status || 200, json: body });
    }
    if (url.pathname === "/workbench-ui.css")
      return route.fulfill({
        contentType: "text/css",
        body: process.env.WORKBENCH_UI_CSS
          ? await readFile(process.env.WORKBENCH_UI_CSS, "utf8")
          : "[hidden]{display:none!important}",
      });
    if (!url.pathname.startsWith("/ui/")) return route.fulfill({ status: 404 });
    return route.fulfill({
      path: new URL(
        "../workbenches/question-desk" + url.pathname,
        import.meta.url,
      ).pathname,
    });
  });
  await page.goto("http://desk.test/ui/index.html");

  t.after(() => assert.deepEqual(errors, []));
  return {
    page,
    fixture,
    writes,
    use: (locator) => (mobile ? locator.tap() : locator.click()),
  };
}

test("search, pin, inspect a source and export the selected conversation", async (t) => {
  const fixture = desk();
  const { handle } = fixture;
  await handle("/tickets", { text: "Install an app" });
  await handle("/tickets", { text: "Switch models" });
  const { page } = await openDesk(t, { mobile: true, fixture });
  await page.locator("#search").fill("install");
  await page.locator("#list button").click();
  await page.locator("#pin").click();
  await page.locator("#pin[aria-pressed=true]").waitFor();
  assert.equal(await page.locator("#messages img").count(), 0);
  await page.locator("summary").click();
  assert.equal(
    await page.locator(".answer-tools a").first().getAttribute("href"),
    "https://penguin.ooo/docs/",
  );
  const dl = page.waitForEvent("download");
  await page.locator("#download").click();
  const saved = await readFile(await (await dl).path(), "utf8");
  assert.match(saved, /Install an app/);
  assert.match(saved, /penguin.ooo/);
  assert.doesNotMatch(saved, /session-1|Switch models/);
  await page.reload();
  assert.match(
    await page.locator("#list button").first().innerText(),
    /Install an app/,
  );
});

for (const mobile of [false, true])
  test(
    "search a guide, change language and resume a protected draft on " +
      (mobile ? "touch" : "desktop"),
    async (t) => {
      const { page, fixture, writes, use } = await openDesk(t, { mobile });
      const articles = (await fixture.handle("/handbook")).body.articles;
      const item = articles.find(
        (a) => a.page === "models" && a.terms.includes("默认模型"),
      );
      await page
        .locator("#manual-total")
        .getByText(String(articles.length))
        .waitFor();
      const threads = page.locator("#search");
      await threads.fill("unfinished history query");
      await use(page.locator("#manual"));
      const lookup = page.locator("#lookup");
      assert.equal(await lookup.inputValue(), "");
      await lookup.fill("不存在的词语 [*");
      await page.locator("#entries p").waitFor();
      await use(page.locator("#reset-lookup"));
      await page.locator("#shelf").selectOption("models");
      await lookup.fill("默认 模型");
      const first = page.locator("#entries summary").first();
      assert.match(await first.innerText(), /默认对话模型/);
      await use(first);
      const opened = page.locator("#entries details[open]");
      assert.equal(await opened.locator("a").getAttribute("href"), item.zh.url);
      assert.deepEqual(
        await opened.locator("li").allTextContents(),
        item.zh.steps,
      );
      await use(page.locator("#reset-lookup"));
      await page.locator(".concierge").evaluate((img) => img.decode());
      await page.evaluate(() => window.scrollTo(0, 0));
      if (process.env.QA_PROOF)
        await page.screenshot({
          animations: "disabled",
          path:
            process.env.QA_PROOF +
            "/qa-" +
            (mobile ? "phone" : "desktop") +
            ".png",
        });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await use(page.locator("#history"));
      assert.equal(await threads.inputValue(), "unfinished history query");
      await use(page.locator("#examples button").first());
      assert.equal(await opened.locator("a").getAttribute("href"), item.zh.url);
      await use(opened.locator("button"));
      const input = page.locator("#create textarea");
      assert.equal(await input.inputValue(), item.zh.title);
      const draft = "我已设置默认模型，如何切换模型？";
      await input.fill(draft);
      await use(page.locator("#quick-answer summary"));
      await page.locator("#quick-answer li").first().waitFor();
      await use(page.locator("#cancel"));
      await page.locator("#locale").selectOption("en");
      assert.equal(await page.locator("html").getAttribute("lang"), "en");
      assert.equal(await opened.locator("a").getAttribute("href"), item.en.url);
      assert.deepEqual(
        await opened.locator("li").allTextContents(),
        item.en.steps,
      );
      await lookup.fill("upload");
      await use(first);
      await use(opened.getByRole("button", { name: "Continue draft" }));
      assert.equal(await input.inputValue(), draft);
      await use(page.locator("#close"));
      await use(page.locator("#resume"));
      assert.equal(await input.inputValue(), draft);
      assert.deepEqual(writes, []);
      assert.deepEqual(fixture.sessions, []);
      assert.deepEqual(fixture.turns, []);
      await use(page.locator("#submit"));
      await page.locator("#ticket").waitFor();
      assert.deepEqual(writes, ["/api/tickets"]);
      assert.deepEqual(fixture.sessions, [{ approvalMode: "deny-all" }]);
      assert.equal(fixture.turns.length, 1);
      assert.ok(fixture.turns[0].input[0].text.endsWith(draft));
      await page.reload();
      assert.equal(await page.locator("html").getAttribute("lang"), "en");
    },
  );

test("retry loading guides independently of a failed question and retry only the original turn", async (t) => {
  const fixture = desk();
  const success = fixture.host.sessionResult;
  fixture.host.sessionResult = async () => ({
    status: "failed",
    text: "",
    error: "Model unavailable",
  });
  const q = "How do I upload a file?";
  const { body: ticket } = await fixture.handle("/tickets", { text: q });
  await fixture.handle();
  fixture.host.sessionResult = success;
  const { page, writes } = await openDesk(t, { fixture, failFirstGuide: true });
  await page.locator("#manual").click();
  await page.locator("#retry-docs").click();
  await page.locator("#entries summary").first().waitFor();
  assert.ok(await page.locator("#retry-docs").isHidden());
  assert.deepEqual(writes, []);
  await page.locator("#history").click();
  await page.locator("#list button[data-status=failed]").click();
  await page.locator("#retry").click();
  await page
    .locator("#messages strong")
    .filter({ hasText: "Settings" })
    .waitFor();
  assert.deepEqual(writes, ["/api/tickets/" + ticket.id]);
  assert.equal(fixture.sessions.length, 1);
  assert.deepEqual(
    fixture.turns.map((t) => t.id),
    ["session-1", "session-1"],
  );
  const saved = (await fixture.handle()).body.tickets;
  assert.equal(saved.length, 1);
  assert.equal(saved[0].status, "answered");
  assert.equal(saved[0].messages.filter((m) => m.role === "user").length, 1);
  assert.equal(saved[0].messages[0].text, q);
});

test("an unavailable question endpoint leaves the phone guide and unsent text usable", async (t) => {
  const { page, fixture } = await openDesk(t, { mobile: true });
  let sends = 0;
  await page.route("http://desk.test/api/tickets", (route) => {
    if (route.request().method() === "POST" && ++sends === 1)
      return route.fulfill({
        status: 503,
        json: { error: "Service unavailable" },
      });
    return route.fallback();
  });
  await page.locator("#manual").tap();
  await page.locator("#lookup").fill("定时任务");
  await page.locator("#entries summary").first().tap();
  await page.locator("#entries details[open] button").tap();
  const field = page.locator("#create textarea");
  const text = await field.inputValue();
  assert.match(text, /定时任务/);
  await page.locator("#submit").tap();
  await page.locator("#dialog-error").waitFor();
  assert.equal(await field.inputValue(), text);
  assert.equal(fixture.sessions.length, 0);
  await page.locator("#close").tap();
  await page.locator("#lookup").fill("upload");
  await page.locator("#entries summary").first().tap();
  await page.locator("#entries details[open] li").first().waitFor();
  await page.locator("#resume").tap();
  assert.equal(await field.inputValue(), text);
  assert.equal(sends, 1);
  await page.locator("#submit").tap();
  await page.locator("#ticket").waitFor();
  assert.equal(sends, 2);
  assert.equal(fixture.sessions.length, 1);
  assert.equal(fixture.turns.length, 1);
});
