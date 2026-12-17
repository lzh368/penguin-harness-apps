import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright-core";

test("calibrate, reload, then play the first Virtual Rush chord offline", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, locale: "en-US" });
  page.setDefaultTimeout(15000);
  await page.goto(
    new URL("../workbenches/midnight-rhythm/ui/index.html", import.meta.url)
      .href,
  );
  await page.locator("#adjust").click();
  await page.locator("#offset").press("ArrowRight");
  await page.locator("#apply").click();
  await page.reload();
  assert.match(await page.locator("#adjust").innerText(), /\+5 ms/);
  await page.locator("#rush").click();
  await page.locator("#duet").click();
  await page.locator("#start").click();
  const chord = await page.evaluate(() => {
    const time = notes.find((n) => n.pair).time;
    return notes.filter((n) => n.pair && n.time === time);
  });
  assert.deepEqual(chord.map((n) => n.lane).sort(), [0, 1]);
  await page.waitForFunction(
    (t) => !music.paused && music.duration > t && chartTime() >= t - 0.012,
    chord[0].time,
  );
  const key = (n) => (n.lane ? "j" : "f");
  await page.keyboard.press(key(chord[0]));
  const first = await page.evaluate(() => ({
    points,
    strike: $("rider").dataset.strike,
  }));
  assert.ok(first.points > 0);
  assert.equal(first.strike, chord[0].lane ? "lower" : "upper");
  await page.keyboard.press(key(chord[1]));
  const second = await page.evaluate(() => ({
    pairs,
    points,
    combo,
    strike: $("rider").dataset.strike,
    perfect: counts[0],
    impact: impacts.at(-1),
  }));
  assert.equal(second.pairs, 1);
  assert.equal(second.combo, 2);
  assert.equal(second.perfect, 2);
  assert.equal(second.strike, "both");
  assert.equal(second.impact.kind, "chord");
  assert.ok(second.impact.pair);
  // A chord adds the advertised 100 points on top of two perfect taps.
  assert.ok(second.points >= 2 * first.points + 100);
  assert.equal(
    await page.locator("#score").innerText(),
    second.points.toLocaleString("en-US"),
  );
  await page.locator("#pause").click();
  assert.ok(await page.evaluate(() => music.paused));
});
