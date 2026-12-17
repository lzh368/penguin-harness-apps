// A prologue is readable with no model. Its only request is a message that the
// reader reviewed and explicitly sent. The standard chat keeps its own draft.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium } from "playwright-core";

const ui = new URL("../workbenches/characters/ui/", import.meta.url);
const root = "https://host.test/projects/test/agents/one/workbenches/characters/";
async function open(t, lang, mobile, motion = false) {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: mobile ? { width: 360, height: 740 } : { width: 1280, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
    locale: lang,
    reducedMotion: motion ? "no-preference" : "reduce",
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  t.after(() => assert.deepEqual(errors, []));
  const sunny = {
    id: "sunny",
    starter: true,
    scene: "rooftop",
    meta: {
      id: "sunny",
      portrait: "sunny",
      name: "Sunny",
      nameZh: "晴晴",
      hello: "Welcome to my station.",
      helloZh: "你找到屋顶啦！",
    },
    mood: "happy",
    lines: [],
    choices: [],
    memory: [],
    bond: { points: 0, days: 0, level: 1 },
    running: false,
  };
  const writes = [];
  await page.route("https://host.test/**", (route) => {
    const url = route.request().url();
    if (url.endsWith("/workbench-ui.css"))
      return route.fulfill({ contentType: "text/css", body: "" });
    const path = url.slice(root.length);
    if (path.startsWith("ui/"))
      return route.fulfill({ path: fileURLToPath(new URL(path.slice(3), ui)) });
    if (route.request().method() !== "GET") writes.push(route.request().postDataJSON());
    if (path === "api/info")
      return route.fulfill({ json: { supported: true, settings: { lang } } });
    if (path === "api/characters") return route.fulfill({ json: { characters: [sunny] } });
    if (path === "api/characters/sunny") return route.fulfill({ json: sunny });
    if (path === "api/events")
      return route.fulfill({ contentType: "text/event-stream", body: ": open\n\n" });
    if (path === "api/characters/sunny/say")
      return route.fulfill({ status: 503, json: { error: "No model connected" } });
    return route.fulfill({ status: 404 });
  });
  await page.goto(root + "ui/index.html");
  await page.locator("#prologue").waitFor();
  return { page, writes };
}

for (const mobile of [true, false]) {
  const lang = mobile ? "zh" : "en";
  test("a local branch can be replayed, revisited and handed to chat · " + lang, async (t) => {
    const { page, writes } = await open(t, lang, mobile);
    const click = (selector) =>
      mobile ? page.locator(selector).tap() : page.locator(selector).click();
    const draft = page.locator("#say-text");
    await draft.fill("Untouched");
    await click("#prologue");
    const initial = page.locator("#actor image");
    await page.locator("#actor svg").waitFor({ state: "visible" });
    const artwork = await initial.getAttribute("id");
    await click("#advance");
    await click("#advance");
    assert.equal(await page.locator("#branches button").count(), 2);
    assert.equal(
      await page.locator("#playhouse").evaluate((e) => e.scrollWidth <= e.clientWidth),
      true,
    );
    assert.equal(
      await page.locator(".script").evaluate((e) => e.scrollHeight <= e.clientHeight),
      true,
    );
    if (mobile) await click("#branches button:first-child");
    else await page.keyboard.press("1");
    const first = await page.locator("#line").textContent();
    assert.equal(await page.locator("#actor").getAttribute("data-mood"), "surprised");
    assert.equal(await initial.getAttribute("id"), artwork);
    await click("#advance");
    await click("#branches button:last-child");
    const ending = lang === "zh" ? "第七级台阶" : "The seventh step";
    assert.equal(await page.locator("#ending").textContent(), ending);
    await click("#review-story");
    assert.equal(await page.locator("#past-lines li").count(), 6);
    await click("#past-lines li:nth-child(3) button");
    await click("#branches button:last-child");
    assert.notEqual(await page.locator("#line").textContent(), first);
    assert.equal(await page.locator("#actor").getAttribute("data-mood"), "thinking");
    await click("#advance");
    await click("#branches button:first-child");
    assert.notEqual(await page.locator("#ending").textContent(), ending);
    await click("#again");
    assert.equal(await page.locator("#folio").textContent(), "01 / 06");
    await click("#review-story");
    assert.equal(await page.locator("#endings button:enabled").count(), 2);
    await click("#endings button:nth-child(2)");
    assert.equal(await page.locator("#ending").textContent(), ending);
    await click("#advance");
    const message = page.locator("#handoff-text");
    assert.match(await message.inputValue(), /包子铺|bun shop/);
    await click("#back-story");
    await click("#advance");
    assert.deepEqual(writes, []);
    await message.fill("My own follow-up");
    await click("#to-chat");
    await page.locator("#stage-note").filter({ hasText: "No model connected" }).waitFor();
    assert.equal(writes.length, 1);
    assert.equal(writes[0].text, "My own follow-up");
    assert.equal(await draft.inputValue(), "Untouched");
    await page.reload();
    await click("#prologue");
    await click("#review-story");
    assert.equal(await page.locator("#endings button:enabled").count(), 2);
  });
}

test("the animated text can be revealed and exiting stops its clock", async (t) => {
  const { page, writes } = await open(t, "en", false, true);
  await page.locator("#prologue").click();
  await page.keyboard.press("ArrowRight");
  assert.match(await page.locator("#line").textContent(), /wing\?$/);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#playhouse").isVisible(), false);
  assert.equal(await page.locator("#actor").getAttribute("data-talk"), "0");
  assert.deepEqual(writes, []);
});
