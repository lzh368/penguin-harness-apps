// A stalled local recording times out without leaving a second audio source on retry.
// The normal routes cover timing, grading, holds, pause, restart and touch controls.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { chromium, devices } from "playwright-core";

const entry = new URL(
  "../workbenches/midnight-rhythm/ui/index.html",
  import.meta.url,
).href;

// Follow the decoder clock. No test writes score, advances the chart cursor,
// or simulates a note by calling the game's judgement functions.
const keyFor = (lane) => (lane ? "j" : "f");
const padFor = (lane) => (lane ? "#low" : "#high");
const atTime = (page, seconds) =>
  page.waitForFunction(
    (target) => phase === "playing" && chartTime() >= target,
    seconds,
  );
async function strikeNote(page, note, hold = true) {
  await atTime(page, note.time - 0.012);
  const key = keyFor(note.lane);
  await page.keyboard.down(key);
  if (hold && note.length) await atTime(page, note.time + note.length + 0.012);
  await page.keyboard.up(key);
}
async function finish(page) {
  const remaining = await page.evaluate(
    () => Math.max(0, trackEnd() - music.currentTime) / music.playbackRate,
  );
  await page
    .locator("#results")
    .waitFor({ timeout: Math.ceil(remaining * 1000) + 5000 });
}

test("play the track, pause without losing a note, miss, finish and retry", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1040, height: 710 },
    locale: "en-US",
    offline: true,
  });
  await page.goto(entry);
  await page.getByRole("button", { name: "Play track" }).click();
  await page.waitForFunction(
    () => phase === "playing" && music?.readyState >= 2 && !music.paused,
  );
  const [first, second, third] = await page.evaluate(() => notes.slice(0, 3));
  await strikeNote(page, first, false);
  const firstScore = await page.evaluate(() => points);
  assert.ok(firstScore > 0);
  assert.equal(
    await page.locator("#score").textContent(),
    firstScore.toLocaleString("en-US"),
  );
  const source = await page.evaluate(
    () => !music.paused && !music.muted && music.volume > 0 && music.currentSrc,
  );
  assert.match(source, /^file:.*\.mp3$/i);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  const paused = await page.evaluate(() => music.currentTime);
  // A file: page cannot captureStream() another file. Decode the bytes of the
  // actual playing source, independently of any Web Audio strike effects.
  const audio = await readFile(new URL(source));
  const audible = await page.evaluate(async (encoded) => {
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const decoder = new OfflineAudioContext(1, 1, 22050);
    const clip = await decoder.decodeAudioData(bytes.buffer);
    return (
      Math.abs(clip.duration - music.duration) < 0.2 &&
      clip.getChannelData(0).some((v) => Math.abs(v) > 0.01)
    );
  }, audio.toString("base64"));
  assert.ok(audible, "the selected recording contains audible music");
  await page.waitForTimeout(320);
  assert.equal(await page.evaluate(() => music.currentTime), paused);
  await page.getByRole("button", { name: "Resume" }).click();
  // A deliberate Great, on the side with more room between neighbouring notes.
  const early =
    second.time - first.time > 0.31 || third.time - second.time < 0.35;
  await atTime(page, second.time + (early ? -0.176 : 0.145));
  await page.keyboard.press(keyFor(second.lane));
  assert.equal(await page.locator("#combo").textContent(), "2×");
  await atTime(page, third.time + 0.23);
  assert.equal(await page.locator("#combo").textContent(), "0×");
  // The rest of this performance consists entirely of misses. Let the real
  // recording reach its end at a faster rate while keeping judgement live.
  await page.evaluate(() => {
    music.playbackRate = 4;
  });
  await finish(page);
  assert.equal(
    await page.getByRole("heading", { name: "Track complete" }).count(),
    1,
  );
  assert.match(await page.locator("#details").innerText(), /Practice D/);
  const results = await page.locator("#results span").allTextContents();
  assert.match(results[0], /Perfect · 1$/);
  assert.match(results[1], /Great · 1$/);
  assert.equal(
    results[2],
    "Miss · " + (await page.evaluate(() => notes.length - 2)),
  );
  assert.match(results[3], /Best combo · 2$/);
  await page.getByRole("button", { name: "Play again" }).click();
  assert.equal(await page.locator("#score").textContent(), "0");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await atTime(page, first.time - 0.012);
  assert.equal(await page.evaluate(() => music.playbackRate), 1);
  await page.keyboard.press(first.lane ? "ArrowDown" : "ArrowUp");
  assert.equal(await page.evaluate(() => points), firstScore);
});

test("both touch lanes fit in portrait and landscape", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({
    ...devices["Pixel 7"],
    locale: "en-US",
    offline: true,
  });
  await page.goto(entry);
  await page.getByRole("button", { name: "Play track" }).tap();
  await page.waitForFunction(() => phase === "playing");
  const [one, two] = await page.evaluate(() => {
    const i = notes.findIndex(
      (n, j) => notes[j + 1] && notes[j + 1].lane !== n.lane,
    );
    return notes.slice(i, i + 2);
  });
  assert.notEqual(one.lane, two.lane);
  for (const [index, note] of [one, two].entries()) {
    if (index) await page.setViewportSize({ width: 780, height: 360 });
    const pad = page.locator(padFor(note.lane));
    const box = await pad.boundingBox();
    assert.ok(box && box.width > 0 && box.height > 0);
    await atTime(page, note.time - 0.022);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    assert.equal(
      await page.locator("#rider").getAttribute("data-strike"),
      note.lane ? "lower" : "upper",
    );
  }
  assert.equal(await page.locator("#combo").textContent(), "2×");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
});

async function watchRider(page) {
  await page.evaluate(() => {
    window.moves = [];
    const rider = document.getElementById("rider");
    function sample() {
      const box = rider.getBoundingClientRect();
      return {
        pose: rider.dataset.pose,
        strike: rider.dataset.strike,
        height: box.height,
        y: box.y + box.height / 2,
        score: document.getElementById("score").textContent,
      };
    }
    window.riderNow = sample;
    for (const type of ["keydown", "pointerdown"]) {
      document.addEventListener(type, (event) => {
        if (type === "pointerdown" && !event.target.closest(".pad")) return;
        const move = { type, first: sample(), next: null };
        window.moves.push(move);
        requestAnimationFrame(() => {
          move.next = sample();
        });
      });
    }
  });
}

test("the first paint follows off-beat keys and touch, including reduced motion", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  for (const mobile of [false, true]) {
    const page = await browser.newPage(
      mobile
        ? {
            ...devices["Pixel 7"],
            locale: "zh-CN",
            reducedMotion: "reduce",
            colorScheme: "light",
          }
        : {
            viewport: { width: 970, height: 710 },
            locale: "en-US",
            colorScheme: "dark",
          },
    );
    await page.goto(entry);
    // This recording leaves enough lead-in for three off-beat inputs.
    await page.locator("#rush").click();
    const lead = await page.evaluate(() => chart[0]);
    await watchRider(page);
    await page.locator("#start").click();
    await page.waitForFunction(
      () => phase === "playing" && music?.readyState >= 2,
    );
    const start = await page.evaluate(() => window.riderNow());
    const cdp = await page.context().newCDPSession(page);
    for (const [i, key] of ["ArrowUp", "ArrowDown", "ArrowUp"].entries()) {
      const lane = i % 2;
      if (mobile) {
        const box = await page.locator(lane ? "#low" : "#high").boundingBox();
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [
            { x: box.x + box.width / 2, y: box.y + box.height / 2 },
          ],
        });
        await cdp.send("Input.dispatchTouchEvent", {
          type: i === 0 ? "touchCancel" : "touchEnd",
          touchPoints: [],
        });
      } else {
        await page.keyboard.down(key);
        await page.keyboard.up(key);
      }
      await page.waitForFunction((index) => window.moves[index]?.next, i);
      const { first, next } = await page.evaluate(
        (index) => window.moves[index],
        i,
      );
      for (const painted of [first, next]) {
        assert.equal(painted.pose, lane ? "carve" : "flight");
        assert.equal(painted.strike, lane ? "lower" : "upper");
        // The lower strike crouches on keydown, then extends at rail height.
        assert.ok(
          lane
            ? Math.abs(painted.y - start.y) < start.height * 0.25
            : painted.y < start.y - 35,
        );
        assert.equal(painted.score, "0");
      }
    }
    // Hold across the first note. Neither key autorepeat nor the touch release can strike it.
    const leadKey = lead.lane ? "ArrowDown" : "ArrowUp";
    if (mobile) {
      const box = await page.locator(padFor(lead.lane)).boundingBox();
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
      });
    } else {
      await page.keyboard.down(leadKey);
    }
    await atTime(page, lead.time);
    if (mobile) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    } else {
      await page.keyboard.down(leadKey);
      await page.keyboard.up(leadKey);
    }
    assert.equal(await page.locator("#score").textContent(), "0");
    assert.equal((await page.evaluate(() => window.riderNow())).pose, "coast");
    await page.locator("#pause").click();
    const paused = await page.evaluate(() => window.riderNow());
    await page.keyboard.press("ArrowDown");
    assert.deepEqual(await page.evaluate(() => window.riderNow()), paused);
    await page.locator("#retry").click();
    assert.equal((await page.evaluate(() => window.riderNow())).pose, "coast");
    await page.close();
  }
});

test("authored phrases, sustained notes and route grades reward two different performances", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 970, height: 720 },
    locale: "en-US",
  });
  await page.goto(entry);
  assert.equal(
    await page.locator("#tour").getAttribute("aria-pressed"),
    "true",
  );
  const initial = await page.locator("#heading").innerText();
  const initialChart = await page.evaluate(() => chart);
  await page.locator("#encore").click();
  assert.equal(
    await page.locator("#encore").getAttribute("aria-pressed"),
    "true",
  );
  assert.notEqual(await page.locator("#heading").innerText(), initial);
  assert.equal(
    await page.locator("#heading").innerText(),
    await page.locator("#track").textContent(),
  );
  assert.notDeepEqual(await page.evaluate(() => chart), initialChart);
  await page.locator("#tour").click();
  assert.deepEqual(await page.evaluate(() => chart), initialChart);
  const holds = initialChart.filter((n) => n.length > 0);
  assert.ok(holds.length > 0);
  assert.ok(initialChart.length > 15);
  await page.locator("#start").click();
  // The two performances use real elapsed time and input events throughout.
  const hot = async () =>
    page.evaluate(() => ({
      body: document.body.dataset.fever,
      rider: $("rider").dataset.fever,
      streak: combo,
    }));
  for (const [i, note] of initialChart.entries()) {
    await strikeNote(page, note);
    if (i === 13 || i === 14) {
      const expected = String(i === 14);
      assert.deepEqual(await hot(), {
        body: expected,
        rider: expected,
        streak: i + 1,
      });
    }
  }
  await finish(page);
  assert.match(await page.locator("#details").innerText(), /Cleared S · 100%/);
  assert.deepEqual(await page.evaluate(() => counts), [
    initialChart.length,
    0,
    0,
  ]);
  assert.equal(await page.evaluate(() => heldNotes), holds.length);
  assert.equal(await page.evaluate(() => best), initialChart.length);
  const bestText = () =>
    page.locator("#results span").filter({ hasText: "Route best" }).innerText();
  const personal = await bestText();
  const personalScore = await page.evaluate(() => points);
  assert.equal(personal, "Route best · " + personalScore);
  assert.ok(personalScore > 0);
  await page.reload();
  // Leave a complete later phrase untouched. Also drop one earlier tap, so
  // choosing the first mistake instead of the weakest phrase is detectable.
  const parts = await page.evaluate(() =>
    phrases().map(({ index, first, slice }) => ({ index, first, slice })),
  );
  const target = parts
    .filter(
      (p) =>
        p.index > 0 &&
        p.slice.length > 1 &&
        holds.some((note) => !p.slice.some((n) => n.time === note.time)),
    )
    .sort((a, b) => b.slice.length - a.slice.length)[0];
  assert.ok(
    target,
    "a full phrase can be missed while retaining a separate hold",
  );
  const skip = new Set(target.slice.map((n) => n.time));
  const earlier = initialChart.find(
    (n, i) => i > 0 && n.time < target.first && !n.length,
  );
  assert.ok(earlier);
  skip.add(earlier.time);
  const release = holds.find((n) => !skip.has(n.time));
  await page.locator("#start").click();
  let brokeStreak = false;
  for (const [i, note] of initialChart.entries()) {
    if (skip.has(note.time)) {
      if (note.time === target.first) {
        await atTime(page, note.time + 0.23);
        assert.deepEqual(await hot(), {
          body: "false",
          rider: "false",
          streak: 0,
        });
      }
      continue;
    }
    await strikeNote(page, note, note.time !== release.time);
    if (note.time === release.time) {
      assert.equal(await page.evaluate(() => lastHit.label), "Released early");
      assert.equal(await page.evaluate(() => activeHold), null);
    }
    // Press an empty lane immediately after the 15th hit, before the next
    // note. An off-beat penalty must also extinguish the high-energy state.
    if (!brokeStreak && (await page.evaluate(() => combo === 15))) {
      const before = await page.evaluate(() => points);
      const next = initialChart[i + 1];
      await page.keyboard.press(keyFor(next ? 1 - next.lane : note.lane));
      assert.equal(await page.evaluate(() => points), before - 25);
      assert.equal(await page.evaluate(() => missedPresses), 1);
      assert.deepEqual(await hot(), {
        body: "false",
        rider: "false",
        streak: 0,
      });
      brokeStreak = true;
    }
  }
  assert.ok(brokeStreak);
  await finish(page);
  assert.equal(await page.evaluate(() => counts[2]), skip.size);
  assert.equal(
    await page.evaluate(() => heldNotes),
    holds.filter((n) => !skip.has(n.time)).length - 1,
  );
  assert.notEqual(await page.locator("#panel").getAttribute("data-grade"), "S");
  assert.equal(await bestText(), personal);
  const saved = await page.evaluate(() => localStorage.getItem(recordKey()));
  assert.equal(JSON.parse(saved)[0], personalScore);
  assert.equal(
    await page.locator(".rr-clue strong").innerText(),
    "Phrase " + (target.index + 1) + " · " + target.slice.length + " misses",
  );
  const expectedRate = await page.evaluate(() => Number($("speed").value));
  await page.locator("#practice-weakest").click();
  await page.waitForFunction(() => phase === "playing");
  assert.deepEqual(
    await page.evaluate(() => ({
      index: drill.index,
      rate: music.playbackRate,
      first: notes[0].time,
      count: notes.length,
      points,
    })),
    {
      index: target.index,
      rate: expectedRate,
      first: target.first,
      count: target.slice.length,
      points: 0,
    },
  );
  await strikeNote(page, target.slice[0], false);
  assert.equal(await page.evaluate(() => combo), 1);
  await finish(page);
  assert.ok(
    await page.getByRole("button", { name: "Repeat phrase" }).isVisible(),
  );
  assert.equal(await page.locator("#practice-weakest").count(), 0);
  assert.doesNotMatch(await page.locator("#results").innerText(), /Route best/);
  assert.equal(
    await page.evaluate(() => localStorage.getItem(recordKey())),
    saved,
  );
  await page.locator("#full-song").click();
  await page.waitForFunction(() => phase === "playing");
  assert.ok(
    await page.evaluate(
      () =>
        !drill &&
        tempo() === 1 &&
        music.playbackRate === 1 &&
        notes.length === chart.length,
    ),
  );
});

// Given only the installed files, all five recordings advance on their own audio clock.
// A paused recording must stay put; switching songs must stop it and reset score.
test("five offline recordings keep time, pause and hand off without overlapping", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({
    ...devices["Pixel 7"],
    locale: "en-US",
    offline: true,
  });
  page.setDefaultTimeout(6500);
  const requests = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("file:")) requests.push(r.url());
  });
  await page.goto(entry);
  const sources = new Set();
  for (const route of ["tour", "encore", "plains", "summit", "rush"]) {
    await page.locator("#" + route).tap();
    const note = await page.evaluate(() => chart[0]);
    await page.locator("#start").tap();
    await atTime(page, note.time - 0.02);
    await page.locator(padFor(note.lane)).tap();
    assert.deepEqual(await page.evaluate(() => counts), [1, 0, 0]);
    assert.ok(
      await page.evaluate(
        () => points > 0 && !music.paused && music.duration > chart.at(-1).time,
      ),
    );
    const source = await page.evaluate(() => music.currentSrc);
    assert.match(source, /^file:.*\.mp3$/i);
    assert.ok(!sources.has(source));
    sources.add(source);
    await page.locator("#pause").tap();
    const paused = await page.evaluate(() => {
      window.lastRecording = music;
      return music.currentTime;
    });
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        ),
    );
    assert.equal(await page.evaluate(() => music.currentTime), paused);
    await page.locator("#start").tap();
    await page.waitForFunction((t) => music.currentTime > t + 0.05, paused);
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "Songs", exact: true }).tap();
    assert.equal(await page.evaluate(() => window.lastRecording.paused), true);
    assert.equal(await page.locator("#score").innerText(), "0");
  }
  assert.equal(sources.size, 5);
  assert.deepEqual(requests, []);
});

test("a stalled recording returns to song selection and retries the same track", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, locale: "en-US" });
  await page.clock.install();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let release;
  const stalled = new Promise((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/plains.mp3",
    async (route) => {
      await stalled;
      await route.abort().catch(() => {});
    },
    { times: 1 },
  );
  await page.goto(entry);
  await page.locator("#plains").click();
  const title = await page.locator("#track").textContent();
  const start = page.locator("#start");
  await start.click();
  assert.equal(await start.isDisabled(), true);
  await page.clock.fastForward(10500);
  assert.match(await page.locator("#details").textContent(), /Try again/);
  assert.equal(await start.isEnabled(), true);
  release();
  await start.click();
  await page.waitForFunction(() => !document.querySelector("#pause").disabled);
  assert.equal(await page.locator("#track").textContent(), title);
  assert.equal(
    await page.locator("#plains").getAttribute("aria-pressed"),
    "true",
  );
  await page.locator("#pause").click();
  assert.deepEqual(errors, []);
});
