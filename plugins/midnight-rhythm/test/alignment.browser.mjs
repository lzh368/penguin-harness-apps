// A chart can have the right BPM yet start off the beat or drift by the outro.
// Compare the actual decoded music to the chart and two displaced controls.
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

test("all five charts land on attacks in their packaged recordings", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  const base = new URL("../workbenches/midnight-rhythm/ui/", import.meta.url);
  await page.goto(new URL("index.html", base).href);
  const files = await page.evaluate(() =>
    clubTracks.map((track) => track.file),
  );
  assert.equal(new Set(files).size, 5);
  // file:// disallows fetch, so feed local bytes through a file input.
  await page.evaluate(() => {
    const picker = document.createElement("input");
    picker.type = "file";
    picker.id = "recording";
    document.body.append(picker);
  });
  for (const [index, file] of files.entries()) {
    await page
      .locator("#recording")
      .setInputFiles(fileURLToPath(new URL(file, base)));
    const { duration, expected, early, aligned, late } = await page.evaluate(
      async (index) => {
        const recording = await document
          .getElementById("recording")
          .files[0].arrayBuffer();
        const ctx = new OfflineAudioContext(1, 1, 24000);
        const decoded = await ctx.decodeAudioData(recording);
        const track = clubTracks[index];
        const times = clubChart(track).map((n) => n.time);
        const l = decoded.getChannelData(0),
          r = decoded.getChannelData(decoded.numberOfChannels - 1);
        const radius = Math.round(0.024 * decoded.sampleRate);
        function energyAt(start) {
          let sum = 1e-9;
          for (let i = start; i < start + radius; i++)
            sum += (l[i] + r[i]) ** 2;
          return sum;
        }
        // Median rise across the 24 ms before/after each key press, in dB.
        // Using a median keeps a few large downbeats from dominating the test.
        function rise(shift) {
          const db = times
            .map((t) => {
              const k = Math.round((t + shift) * decoded.sampleRate);
              return 10 * Math.log10(energyAt(k) / energyAt(k - radius));
            })
            .sort((a, b) => a - b);
          return db[Math.floor(db.length / 2)];
        }
        return {
          duration: decoded.duration,
          expected: (track.beats * 60) / track.bpm,
          early: rise(-0.1),
          aligned: rise(0),
          late: rise(0.1),
        };
      },
      index,
    );
    t.diagnostic(
      file +
        " median onset rise (early / chart / late) " +
        [early, aligned, late].map((n) => n.toFixed(2)).join(" / ") +
        " dB",
    );
    assert.ok(Math.abs(duration - expected) < 0.05, file + " recording length");
    assert.ok(
      aligned > Math.max(early, late) + 0.75,
      file + " should follow onsets more closely than a 100ms shift",
    );
  }
});
