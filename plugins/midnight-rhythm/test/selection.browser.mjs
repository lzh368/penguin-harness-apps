import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright-core";

async function selection(t, options) {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, ...options });
  const issues = [];
  page.on("pageerror", (e) => issues.push(e.message));
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) issues.push(r.url());
  });
  t.after(() => assert.deepEqual(issues, []));
  page.setDefaultTimeout(5500);
  await page.goto(
    new URL("../workbenches/midnight-rhythm/ui/index.html", import.meta.url)
      .href,
  );
  return page;
}

test("preview changes recordings with the sleeve, keeps the beat on difficulty changes and stops before play", async (t) => {
  const page = await selection(t, { locale: "zh-CN" });
  await page.locator("#listen").click();
  await page.waitForFunction(
    () =>
      audition &&
      music?.readyState >= 2 &&
      !music.paused &&
      music.currentTime > 0,
  );
  const first = await page.evaluateHandle(() => music);
  const startsAt = await first.evaluate((track) => track.currentTime);
  await page.waitForFunction((s) => music.currentTime > s + 0.05, startsAt);
  const source = await first.evaluate((track) => track.currentSrc);
  assert.match(source, /\.mp3$/i);
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(
    (previous) =>
      music?.readyState >= 2 &&
      music.currentTime > 0 &&
      !music.paused &&
      music.currentSrc !== previous,
    source,
  );
  assert.equal(await first.evaluate((track) => track.paused), true);
  assert.equal(
    await page.locator("#rush").getAttribute("aria-pressed"),
    "true",
  );
  const recording = await page.evaluateHandle(() => music);
  await page.keyboard.press("ArrowDown");
  assert.ok(
    await page.evaluate(
      (old) =>
        old === music &&
        !old.paused &&
        phase === "ready" &&
        points === 0 &&
        mode === "duet",
      recording,
    ),
  );
  await page.locator("#start").click();
  await page.waitForFunction(() => phase === "playing");
  assert.ok(
    await page.evaluate(
      (old) =>
        old.paused &&
        music !== old &&
        !audition &&
        music.currentTime < 1 &&
        points === 0,
      recording,
    ),
  );
  await page.keyboard.press("Escape");
  await page.locator("#select-song").click();
  await page.locator("#listen").click();
  await page.locator("#sound").click();
  assert.ok(await page.locator("#listen").isDisabled());
  assert.ok(await page.evaluate(() => muted && !audition && !audio && !music));
  await page.locator("#sound").click();
  assert.ok(await page.locator("#listen").isEnabled());
  assert.equal(
    await page.locator("#listen").getAttribute("aria-pressed"),
    "false",
  );
});

test("swipe, help, keyboard selection and small touch controls stay usable with reduced motion", async (t) => {
  const page = await selection(t, {
    locale: "en-US",
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  assert.ok(
    await page.evaluate(() => {
      const panel = document.querySelector("#panel");
      const action = document.querySelector("#start").getBoundingClientRect();
      return (
        panel.scrollHeight <= innerHeight &&
        action.bottom <
          document.querySelector("#routes").getBoundingClientRect().top
      );
    }),
  );
  const { x, y, width, height } = await page.locator("#gallery").boundingBox();
  const touch = await page.context().newCDPSession(page);
  for (const [type, ratio] of [
    ["touchStart", 0.8],
    ["touchMove", 0.2],
    ["touchEnd", null],
  ]) {
    await touch.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: ratio ? [{ x: x + ratio * width, y: y + height / 2 }] : [],
    });
  }
  assert.equal(await page.locator("#cover").getAttribute("data-art"), "1");
  await page.locator("#how").tap();
  await page.keyboard.press("ArrowRight");
  assert.equal(
    await page.locator("#encore").getAttribute("aria-pressed"),
    "true",
  );
  await page.keyboard.press("Escape");
  await page.locator("#encore").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => phase === "playing");
  assert.ok(
    await page.evaluate(() => route === 2 && mode === "easy" && !motion),
  );
  assert.ok(
    await page.evaluate(
      () =>
        document.querySelector(".board").getBoundingClientRect().right <
        document.querySelector("#sound").getBoundingClientRect().left,
    ),
  );
  await page.locator("#pause").tap();
  await page.locator("#select-song").tap();
  assert.ok(await page.locator("#start").isVisible());
});
