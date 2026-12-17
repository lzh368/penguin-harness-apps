// An offline rider collects a star, flies a sail, crosses 560 m, pauses, returns to the mode
// selector and tries the original challenge without inheriting the previous run.
import assert from "node:assert/strict";
import test from "node:test";
import { chromium, devices } from "playwright-core";
import { crossing } from "../workbenches/penguin-snowboard/ui/ride.js";
const entry = new URL(
  "../workbenches/penguin-snowboard/ui/index.html",
  import.meta.url,
).href;
test("ride past the first ridge on touch, pause by keyboard and change course", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({
    ...devices["Pixel 7"],
    locale: "en-US",
    offline: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(entry);
  await page.locator("#primary").tap();
  const reach = (meters) =>
    page.waitForFunction(
      (min) => parseInt(document.getElementById("distance").textContent) >= min,
      meters,
      { timeout: 50000 },
    );
  await reach(36);
  await page.keyboard.press("Space");
  await reach(crossing(0).x + 2);
  assert.ok(Number(await page.locator("#score").innerText()) >= 80);
  await page.locator("#launch").tap();
  await reach(84);
  assert.match(await page.locator("#power").innerText(), /[0-9] s/);
  assert.equal(await page.locator("#launch").isDisabled(), true);
  await reach(412);
  assert.equal(await page.locator("#chase").isVisible(), true);
  await reach(566);
  assert.match(await page.locator("#stamps").innerText(), /Whale Bay/);
  assert.equal(await page.locator("#chase").isHidden(), true);
  assert.equal(await page.locator("#panel").isHidden(), true);
  await page.keyboard.press("p");
  const stopped = await page.locator("#distance").innerText();
  await page.locator("#menu").tap();
  await page.locator("#challenge").tap();
  await page.locator("#primary").tap();
  assert.equal(await page.locator("#launch").isHidden(), true);
  await page.locator("canvas").tap();
  assert.notEqual(await page.locator("#distance").innerText(), stopped);
  await page.waitForFunction(
    () => Number(document.getElementById("score").textContent) > 0,
  );
  assert.deepEqual(errors, []);
});

// React only to the visible cue, with a delay typical of a human player. Never
// inspect the ride object, teleport to a target or accelerate the game clock.
test("clear the opening sequence by following the HUD without memorising distances", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({
    offline: true,
    locale: "zh-CN",
    viewport: { width: 1024, height: 620 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(9000);
  await page.goto(entry);
  await page.keyboard.press("Space");
  for (let i = 0; i < 3; i++) {
    await page.locator("#slope.jump-now").waitFor();
    await page.waitForTimeout(230);
    if (i === 0) {
      await page.keyboard.down("Space");
      await page.waitForFunction(
        () => document.getElementById("right-label").textContent === "前翻",
        null,
        { timeout: 600 },
      );
      await page.keyboard.up("Space");
    } else if (i === 1) await page.locator("canvas").click();
    else await page.locator('[data-hold="jump"]').click();
    await page
      .locator("#message")
      .filter({ hasText: i === 2 ? "越障" : "摘星" })
      .waitFor();
  }
  await page.keyboard.press("Escape");
  assert.match(
    await page.locator("#instructions").innerText(),
    /摘星 2 颗 · 最长连击 3 · 摔倒 0 次/,
  );
  await page.locator("#assist").uncheck();
  await page.reload();
  assert.equal(await page.locator("#assist").isChecked(), false);
  assert.deepEqual(errors, []);
});

test("left-handed touch controls persist and a dialog cannot start a run", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    offline: true,
    hasTouch: true,
    locale: "en-US",
    reducedMotion: "reduce",
  });
  await page.goto(entry);
  await page.locator("#tips").tap();
  await page.locator("#mirror").check();
  await page.keyboard.press("Escape");
  assert.equal(
    await page.locator("#slope").getAttribute("data-screen"),
    "ready",
  );
  await page.reload();
  assert.ok(await page.locator("#mirror").isChecked());
  await page.locator("#primary").tap();
  const jump = await page.locator("[data-hold=jump]").boundingBox();
  const left = await page.locator("[data-hold=left]").boundingBox();
  const right = await page.locator("[data-hold=right]").boundingBox();
  assert.ok(jump.x < left.x && left.x < right.x);
  await page.locator("#slope.jump-now").waitFor();
  const a = await page.locator("#prompt").boundingBox();
  const b = await page.locator(".objective").boundingBox();
  assert.ok(a.y + a.height <= b.y);
  await page.locator("[data-hold=jump]").tap();
  await page.locator("#launch:enabled").waitFor();
  await page.locator("#pause").tap();
  await page.locator("#journal").tap();
  await page.keyboard.press("Escape");
  assert.equal(
    await page.locator("#slope").getAttribute("data-screen"),
    "paused",
  );
});

test("workbench colours and gutters leave the course and controls intact", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const viewport = { width: 1100, height: 720 };
  const page = await browser.newPage({ viewport, offline: true });
  await page.goto(entry);
  const colours = () =>
    page.evaluate(() =>
      [
        "#sound",
        "#distance",
        "#speed",
        ".controls button",
        ".modes button[aria-pressed=true]",
      ].map((selector) => {
        const style = getComputedStyle(document.querySelector(selector));
        return [style.color, style.backgroundColor];
      }),
    );
  const standalone = await colours();
  await page.evaluate(() => {
    const frame = document.createElement("style");
    frame.textContent = `
      body { color: var(--wb-fg); padding: 16px; }
      small { color: var(--wb-muted); }
      button:hover:not(:disabled) { background: var(--wb-hover); }
    `;
    document.head.prepend(frame);
  });
  for (const dark of [false, true]) {
    await page.evaluate((dark) => {
      const style = document.documentElement.style;
      style.setProperty("--wb-fg", dark ? "#f5f5f5" : "#111827");
      style.setProperty("--wb-muted", dark ? "#a1a1a1" : "#6b7280");
      style.setProperty("--wb-hover", dark ? "#262626" : "#f3f4f6");
    }, dark);
    assert.deepEqual(await page.locator("#slope").boundingBox(), {
      x: 0,
      y: 0,
      ...viewport,
    });
    await page.locator("#sound").hover();
    assert.deepEqual(await colours(), standalone);
    await page.locator(".modes button[aria-pressed=true]").hover();
    assert.deepEqual(await colours(), standalone);
  }
});
