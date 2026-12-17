// Practice a later phrase offline, repeat it, then return to ranked play.
// Both recordings must use the selected rate and preserve their own song clocks.
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright-core";

for (const [route, rate] of [
  ["rush", "0.7"],
  ["tour", "0.85"],
]) {
  test(
    "practise a later phrase of " + route + " at reduced speed",
    async (t) => {
      const browser = await chromium.launch({ channel: "chromium" });
      t.after(() => browser.close());
      const page = await browser.newPage({
        offline: true,
        locale: "en-US",
        viewport: { width: 390, height: 844 },
        hasTouch: true,
      });
      await page.goto(
        new URL("../workbenches/midnight-rhythm/ui/index.html", import.meta.url)
          .href,
      );
      await page.locator("#" + route).tap();
      await page.locator("#practice").tap();
      const segment = await page.evaluate(() => {
        const part = phrases().find(
          (p) => p.from > 0 && p.index > 0 && p.slice.length,
        );
        return {
          index: part.index,
          first: part.first,
          count: part.slice.length,
          from: part.from,
          to: part.to,
        };
      });
      await page.locator("#part").selectOption(String(segment.index));
      await page.locator("#speed").selectOption(rate);
      await page.locator("#run-practice").tap();
      await page.waitForFunction(
        () => phase === "playing" && chartTime() >= notes[0].time,
      );
      const pad = await page.evaluate(() => (notes[0].lane ? "low" : "high"));
      await page.locator("#" + pad).tap();
      assert.equal(await page.evaluate(() => combo), 1);
      assert.ok(
        await page.evaluate(
          ({ part, speed }) =>
            drill.from === part.from &&
            notes.length === part.count &&
            notes.length < chart.length &&
            notes[0].time === part.first &&
            music.currentTime >= part.first &&
            !music.paused &&
            Math.abs(music.playbackRate - speed) < 0.001 &&
            tempo() === speed,
          { part: segment, speed: Number(rate) },
        ),
      );
      await page.locator("#pause").tap();
      const paused = await page.evaluate(() => music.currentTime);
      await page.waitForTimeout(140);
      assert.equal(await page.evaluate(() => music.currentTime), paused);
      await page.locator("#start").tap();
      await page.getByRole("button", { name: "Repeat phrase" }).waitFor({
        timeout:
          Math.ceil(((segment.to - segment.from) * 1000) / Number(rate)) + 5000,
      });
      assert.equal(
        await page.evaluate(() => localStorage.getItem(recordKey())),
        null,
      );
      await page.locator("#start").tap();
      await page.waitForFunction(() => phase === "playing");
      assert.ok(
        await page.evaluate(
          (part) =>
            points === 0 &&
            music.currentTime >= part.from - 0.1 &&
            music.currentTime < part.first &&
            drill.index === part.index,
          segment,
        ),
      );
      await page.locator("#pause").tap();
      await page.locator("#select-song").tap();
      await page.locator("#start").tap();
      await page.waitForFunction(() => phase === "playing");
      assert.ok(
        await page.evaluate(
          () =>
            !drill &&
            music.playbackRate === 1 &&
            tempo() === 1 &&
            notes.length === chart.length &&
            elapsed() < 1,
        ),
      );
    },
  );
}
