// A first meeting offers topics. Choosing a topic leaves a typed draft untouched.
// The full log includes earlier lines, the scene keeps only the latest reply, and
// changing characters keeps each draft separate on desktop and on a phone.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium } from "playwright-core";

const ui = new URL("../workbenches/characters/ui/", import.meta.url);
const root = "https://host.test/projects/test/agents/one/workbenches/characters/";
function person(id) {
  const sunny = id === "sunny";
  return {
    id,
    starter: true,
    scene: sunny ? "rooftop" : "postroom",
    meta: {
      id,
      name: sunny ? "Sunny" : "Pip",
      nameZh: sunny ? "晴晴" : "啾啾",
      hello: "A first cloud.",
      helloZh: "一朵云。",
      portrait: id,
    },
    mood: "happy",
    bond: { points: 0, days: 0, level: 1 },
    choices: [],
    memory: [],
    running: false,
    sessionId: null,
    lines: [],
  };
}
for (const [lang, mobile] of [
  ["en", false],
  ["zh", true],
  ["en", true],
]) {
  const zh = lang === "zh";
  const label = lang + (mobile ? " phone" : " desktop");
  test("a topic opens the scene without losing drafts or the full log · " + label, async (t) => {
    const browser = await chromium.launch({ channel: "chromium" });
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: mobile ? { width: zh ? 360 : 320, height: 740 } : { width: 1100, height: 768 },
      isMobile: mobile,
      hasTouch: mobile,
      locale: lang,
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(6000);
    const sunny = person("sunny"),
      pip = person("pip");
    const requests = [];
    const response = zh ? "云朵像极了一艘船。" : "That cloud looks like a ship.";
    await page.route("https://host.test/**", (route) => {
      const path = route.request().url().slice(root.length);
      if (path.startsWith("ui/"))
        return route.fulfill({ path: fileURLToPath(new URL(path.slice(3), ui)) });
      if (path === "api/info")
        return route.fulfill({ json: { supported: true, settings: { lang } } });
      if (path === "api/characters") return route.fulfill({ json: { characters: [sunny, pip] } });
      if (path === "api/characters/sunny/say") {
        const data = route.request().postDataJSON();
        requests.push(data);
        const at = new Date().toISOString();
        sunny.lines = [
          { role: "user", text: data.text, at },
          { role: "character", text: response, at },
        ];
        sunny.sessionId = "clouds";
        return route.fulfill({ json: { sessionId: sunny.sessionId } });
      }
      if (path === "api/characters/sunny" || path === "api/characters/pip")
        return route.fulfill({ json: path.endsWith("sunny") ? sunny : pip });
      if (path === "api/events")
        return route.fulfill({ contentType: "text/event-stream", body: ": open\n\n" });
      return route.fulfill({ status: 404 });
    });
    await page.goto(root + "ui/index.html");
    const title = page.locator("#chat-title");
    const input = page.locator("#say-text");
    const draft = "A private draft";
    await input.fill(draft);
    const topic = page.locator("#topics button").last();
    const prompt = await topic.innerText();
    assert.ok(await page.locator("#topics").evaluate((e) => e.scrollHeight <= e.clientHeight));
    await topic.click();
    await page.locator("#history").getByText(response, { exact: true }).waitFor();
    const oldLine = page.locator("#history").getByText(prompt, { exact: true });
    assert.equal(requests.length, 1);
    assert.equal(requests[0].lang, lang);
    assert.equal(requests[0].text, prompt);
    assert.equal(await oldLine.isVisible(), false);
    assert.equal(await input.inputValue(), draft);
    assert.equal(await title.innerText(), zh ? "晴晴" : "Sunny");
    await page.locator("#view").click();
    await oldLine.waitFor();
    assert.equal(await title.innerText(), zh ? "和晴晴聊天" : "Chat with Sunny");
    if (mobile) await page.locator("#view").tap();
    else await page.keyboard.press("Escape");
    await oldLine.waitFor({ state: "hidden" });
    await page.locator("#view").hover();
    // On the dark scene toolbar, returning from the log keeps the hover label light.
    const channels = await page
      .locator("#view")
      .evaluate((e) => getComputedStyle(e).color.match(/\d+/g));
    assert.ok(channels.every((channel) => Number(channel) >= 200));
    const change = async (name) => {
      if (mobile) await page.locator("#open-roster").tap();
      await page
        .locator(mobile ? "#sheet" : "#roster")
        .getByRole("button", { name, exact: true })
        .click();
    };
    await change(zh ? "啾啾" : "Pip");
    await page.locator("#topics button").first().waitFor();
    assert.equal(await input.inputValue(), "");
    await input.fill("A different draft");
    await change(zh ? "晴晴" : "Sunny");
    await page.locator("#history").getByText(response, { exact: true }).waitFor();
    assert.equal(await input.inputValue(), draft);
    assert.equal(requests.length, 1);
    // An interrupted response leaves the user's message on stage, even across chapter notes.
    pip.lines = [
      { role: "user", text: "Did the letter arrive?", at: new Date().toISOString() },
      { role: "note", text: "chapter", at: new Date().toISOString() },
    ];
    await change(zh ? "啾啾" : "Pip");
    await page.locator("#history").getByText("Did the letter arrive?").waitFor();
    assert.equal(await title.innerText(), zh ? "你" : "You");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  });
}
