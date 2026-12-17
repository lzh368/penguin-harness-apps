import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { before, after, test } from "node:test";
import { chromium } from "playwright-core";

const ui = new URL("../workbenches/worlds-anthems/ui/", import.meta.url);
let browser, server, url;
before(async () => {
  server = createServer(async (req, res) => {
    const name =
      new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
    if (!/^[\w.-]+$/.test(name)) return res.writeHead(404).end();
    try {
      const types = {
        html: "text/html",
        js: "text/javascript",
        css: "text/css",
        webp: "image/webp",
        mp3: "audio/mpeg",
      };
      const bytes = await readFile(new URL(name, ui));
      res
        .writeHead(200, {
          "content-type": types[name.split(".").pop()],
          "content-length": bytes.length,
        })
        .end(bytes);
    } catch {
      res.writeHead(404).end();
    }
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  url = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({ channel: "chromium" });
});
after(async () => {
  await browser?.close();
  server?.close();
});

for (const touch of [false, true]) {
  test(
    "play, scrub and repeat actual offline audio using " +
      (touch ? "touch" : "the keyboard"),
    async () => {
      const context = await browser.newContext({
        viewport: { width: touch ? 375 : 1024, height: 780 },
        hasTouch: touch,
      });
      try {
        await context.addInitScript(() =>
          Object.defineProperty(navigator, "onLine", { get: () => false }),
        );
        const page = await context.newPage(),
          outside = [];
        page.on("request", (r) => {
          if (r.url().startsWith("https:")) outside.push(r.url());
        });
        await page.goto(url);
        const press = async (locator) =>
          touch ? locator.tap() : locator.press("Enter");
        assert.equal(
          await page.locator("#track-title").innerText(),
          "Northbound",
        );
        assert.equal(await page.locator("#tracks .track").count(), 8);
        await page.waitForFunction(
          () => !document.querySelector("#play").disabled,
        );
        await press(page.locator("#play"));
        await page.waitForFunction(
          () => document.querySelector("#position").textContent !== "0:00",
        );
        await press(page.locator("#play"));
        await page.waitForFunction(
          () => document.querySelector("#status").textContent === "Paused",
        );
        const seek = page.locator("#seek");
        if (touch) {
          const b = await seek.boundingBox();
          await page.touchscreen.tap(b.x + b.width * 0.7, b.y + b.height / 2);
        } else await seek.press("ArrowRight");
        assert(Number(await seek.inputValue()) > 1000);
        await seek.press("End");
        await seek.press("ArrowLeft");
        await press(page.locator("#play"));
        await page.waitForFunction(
          () =>
            document.querySelector("#status").textContent === "Playing" &&
            Number(document.querySelector("#seek").value) < 2500,
        );
        assert.equal(
          await page.locator("#track-title").innerText(),
          "Afterglow",
        );
        await seek.press("End");
        await page.waitForFunction(
          () =>
            document.querySelector("#track-title").textContent ===
              "Virtual Rush" &&
            document.querySelector("#status").textContent === "Playing",
        );
        await press(page.locator("#repeat"));
        await seek.press("End");
        await page.waitForFunction(
          () =>
            document.querySelector("#track-title").textContent ===
              "Northbound" &&
            document.querySelector("#status").textContent === "Playing",
        );
        await press(page.locator("#repeat"));
        await page.locator("#offline-tracks .track").last().click();
        await page.waitForFunction(
          () => document.querySelector("#status").textContent === "Playing",
        );
        await seek.press("End");
        await page.waitForFunction(
          () => document.querySelector("#status").textContent === "Finished",
        );
        assert.deepEqual(outside, []);
      } finally {
        await context.close();
      }
    },
  );
}

async function stubPublisher(context) {
  // The official event bridge runs unchanged. Only the publisher's iframe and SDK are
  // fixtures, so finish and late events can be exercised without network timing.
  await context.route("https://w.soundcloud.com/player/?**", (route) =>
    route.fulfill({ body: "" }),
  );
  await context.route("https://w.soundcloud.com/player/api.js", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `const callbacks = {};
      const Widget = () => ({
        bind(key, callback) { callbacks[key] = callback; if (key === "READY") setTimeout(callback, 5); },
        getDuration(fn) { fn(200000); }, setVolume() {}, seekTo() {},
        play() { callbacks.PLAY(); }, pause() { callbacks.PAUSE(); }
      });
      Widget.Events = Object.fromEntries(["READY","PLAY","PAUSE","FINISH","ERROR","PLAY_PROGRESS","SEEK"].map(k => [k,k]));
      window.SC = { Widget };
      window.completeTrack = () => callbacks.FINISH();`,
    }),
  );
}

test("official track completion advances once and repeat returns to the first anthem", async () => {
  const context = await browser.newContext({ locale: "en-US" });
  try {
    await stubPublisher(context);
    const page = await context.newPage();
    await page.goto(url);
    const tracks = page.locator("#tracks .track");
    const title = async (i) => tracks.nth(i).locator(".name").innerText();
    const ready = () =>
      page.waitForFunction(() => !document.querySelector("#play").disabled);
    async function complete() {
      await ready();
      const bridge = page
        .frames()
        .find((frame) => frame.url().startsWith("data:text/html"));
      assert(bridge);
      await bridge.evaluate(() => window.completeTrack());
    }
    await complete();
    await page.waitForFunction(
      (t) => document.querySelector("#track-title").textContent === t,
      await title(1),
    );
    await tracks.last().click();
    await complete();
    await page.waitForFunction(
      () => document.querySelector("#status").textContent === "Finished",
    );
    await page.locator("#repeat").click();
    await page.locator("#play").click();
    await complete();
    await page.waitForFunction(
      (t) => document.querySelector("#track-title").textContent === t,
      await title(0),
    );
    await ready();
    assert.match(
      await page.locator("#origin").getAttribute("href"),
      /^https:\/\/soundcloud\.com\//,
    );
  } finally {
    await context.close();
  }
});

// Lose the publisher, then fail a bundled MP3 request once. Retry from the
// keyboard and cross both channel boundaries with a live local audio element.
test("retry failed loads and switch between the publisher and the CC0 track on mobile", async () => {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 375, height: 780 },
    hasTouch: true,
  });
  try {
    await stubPublisher(context);
    await context.route(
      "https://w.soundcloud.com/player/api.js",
      (route) => route.abort(),
      { times: 1 },
    );
    await context.route(
      "**/virtual-rush.mp3",
      (route) => route.fulfill({ status: 503, body: "" }),
      { times: 1 },
    );
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(url);
    const offline = page.locator("#offline-tracks .track").last();
    const official = page.locator("#tracks .track").first();
    const play = page.locator("#play"),
      seek = page.locator("#seek");
    const playing = async (title) => {
      await page.waitForFunction(
        (name) =>
          document.querySelector("#track-title").textContent === name &&
          document.querySelector("#status").textContent === "Playing" &&
          !document.querySelector("#seek").disabled,
        title,
      );
      assert.equal(await page.locator(".track[aria-current=true]").count(), 1);
      assert.equal(await page.locator("#fallback").isHidden(), true);
    };
    await page.locator("#fallback").tap();
    await page
      .getByText("The local audio file could not be played.", { exact: true })
      .waitFor();
    assert.equal(await play.isDisabled(), true);
    assert.equal(await seek.isDisabled(), true);
    const retry = page.getByRole("button", { name: "Retry", exact: true });
    await retry.press("Enter");
    await playing("Virtual Rush");
    assert.equal(await retry.count(), 0);
    assert.equal(await page.locator("#credit").isVisible(), true);
    assert.equal(await page.locator("#up-next").isHidden(), true);
    await page.locator("#repeat").tap();
    assert.match(await page.locator("#up-next").innerText(), /Northbound/);
    await page.getByRole("button", { name: "Mute", exact: true }).tap();
    assert.equal(await page.locator("#volume").inputValue(), "0");
    await page
      .getByRole("button", { name: "Unmute", exact: true })
      .press("Enter");
    assert.equal(await page.locator("#volume").inputValue(), "70");
    const localDuration = Number(await seek.getAttribute("max"));
    assert(localDuration > 100000);
    await page.waitForFunction(
      () => Number(document.querySelector("#seek").value) > 0,
    );
    await official.tap();
    await playing(await official.locator(".name").innerText());
    assert.equal(await page.locator("#embed iframe").count(), 1);
    assert.equal(await page.locator("#origin").isVisible(), true);
    assert.equal(await page.locator("#credit").isHidden(), true);
    assert.equal(await seek.getAttribute("max"), "200000");
    await offline.tap();
    await playing("Virtual Rush");
    assert.equal(await page.locator("#embed iframe").count(), 0);
    assert.equal(await page.locator("#origin").isHidden(), true);
    assert.equal(Number(await seek.getAttribute("max")), localDuration);
    await page.locator("h1").tap();
    await page.keyboard.press("ArrowRight");
    await playing("Northbound");
    await page.keyboard.press("ArrowLeft");
    await playing("Virtual Rush");
    await page.keyboard.press("Space");
    await page.waitForFunction(
      () => document.querySelector("#status").textContent === "Paused",
    );
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

// An unsuccessful remote load leaves a retry action on the same track.
// Replacing its frame must keep a single active stream and remove the failure actions.
test("retry a failed stream in place and control it by touch", async () => {
  const context = await browser.newContext({
    locale: "zh-CN",
    viewport: { width: 320, height: 710 },
    hasTouch: true,
  });
  try {
    await stubPublisher(context);
    await context.route(
      "https://w.soundcloud.com/player/api.js",
      (route) => route.abort(),
      { times: 1 },
    );
    const page = await context.newPage();
    await page.goto(url);
    const retry = page.getByRole("button", { name: "重试" });
    await retry.waitFor();
    const title = await page.locator("#track-title").innerText();
    assert.equal(await page.locator("#embed").isHidden(), true);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await retry.tap();
    await page.getByRole("button", { name: "暂停", exact: true }).tap();
    await page.waitForFunction(
      () => document.querySelector("#status").textContent === "已暂停",
    );
    assert.equal(await page.locator("#track-title").innerText(), title);
    assert.equal(await page.locator("#embed iframe").count(), 1);
    assert.equal(await page.locator("#fallback").isHidden(), true);
    assert.equal(await retry.count(), 0);
    await page.getByRole("button", { name: "下一首" }).tap();
    assert.notEqual(await page.locator("#track-title").innerText(), title);
    await page.getByRole("button", { name: "上一首" }).tap();
    assert.equal(await page.locator("#track-title").innerText(), title);
  } finally {
    await context.close();
  }
});

// Search does not pause the playing song. A saved playlist survives a reload,
// excludes remote streams while offline and can repeat one song independently.
test("search and play saved offline songs with touch and keyboard", async () => {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 375, height: 780 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  try {
    await context.addInitScript(() =>
      Object.defineProperty(navigator, "onLine", { get: () => false }),
    );
    const page = await context.newPage(),
      outside = [];
    page.on("request", (r) => {
      if (r.url().startsWith("https:")) outside.push(r.url());
    });
    await page.goto(url);
    const search = page.locator("#search");
    const names = () => page.locator(".track:visible .name").allTextContents();
    await page.locator("#save").tap();
    await page.locator("#offline-tracks .favorite").last().press("Enter");
    await page.locator("#tracks .favorite").first().tap();
    await page.reload();
    await page.locator("#favorites").tap();
    assert.deepEqual(await names(), ["Warriors", "Northbound", "Virtual Rush"]);
    await page.locator("#play-saved").tap();
    const playing = (title) =>
      page.waitForFunction(
        (t) =>
          document.querySelector("#track-title").textContent === t &&
          document.querySelector("#status").textContent === "Playing" &&
          !document.querySelector("#seek").disabled,
        title,
      );
    await playing("Northbound");
    await page.locator("#all").tap();
    await search.fill(" s14  LINKIN ");
    assert.deepEqual(await names(), ["Heavy Is the Crown"]);
    await search.fill("Rush");
    assert.deepEqual(await names(), ["Virtual Rush"]);
    await search.fill("not a song");
    assert.equal(await page.locator("#empty").isVisible(), true);
    await playing("Northbound");
    await search.fill("");
    const seek = page.locator("#seek");
    await page.locator("#repeat").tap();
    await page.locator("#repeat-one").tap();
    assert.equal(
      await page.locator("#repeat").getAttribute("aria-pressed"),
      "false",
    );
    await seek.press("End");
    await page.waitForFunction(
      () => Number(document.querySelector("#seek").value) < 2000,
    );
    await playing("Northbound");
    await page.locator("#repeat-one").tap();
    await seek.press("End");
    await playing("Virtual Rush");
    assert.equal(await page.locator("#waveform").isVisible(), true);
    await page.locator("#favorites").tap();
    await page.locator("#save").tap();
    assert.deepEqual(await names(), ["Warriors", "Northbound"]);
    await page.locator("#next").tap();
    await playing("Northbound");
    assert.deepEqual(outside, []);
  } finally {
    await context.close();
  }
});

// A saved queue can cross from an official embed to a local recording and back
// without playing any intervening tracks, even when the user is browsing all songs.
test("automatic advance and repeat wrap a mixed favorites queue", async () => {
  const context = await browser.newContext({ locale: "en-US" });
  try {
    await stubPublisher(context);
    const page = await context.newPage();
    await page.goto(url);
    await page.locator("#tracks .favorite").nth(1).press("Enter");
    await page.locator("#offline-tracks .favorite").last().press("Enter");
    await page.locator("#favorites").click();
    await page.locator("#play-saved").click();
    const playing = (title) =>
      page.waitForFunction(
        (t) =>
          document.querySelector("#track-title").textContent === t &&
          document.querySelector("#status").textContent === "Playing",
        title,
      );
    await playing("Worlds Collide");
    await page.locator("#all").click();
    await page.locator("#repeat").press("Enter");
    const bridge = page
      .frames()
      .find((f) => f.url().startsWith("data:text/html"));
    assert(bridge);
    await bridge.evaluate(() => window.completeTrack());
    await playing("Virtual Rush");
    assert.equal(await page.locator("#embed iframe").count(), 0);
    await page.locator("#seek").press("End");
    await playing("Worlds Collide");
    assert.equal(await page.locator("#embed iframe").count(), 1);
    assert.equal(await page.locator("#waveform").isHidden(), true);
  } finally {
    await context.close();
  }
});

// A request can interrupt an official playlist without resetting its place.
// Search, reorder, and remove operate on independent UI state.
test("queue two requests, reorder and return to the original playlist", async () => {
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  try {
    await stubPublisher(context);
    const page = await context.newPage();
    page.setDefaultTimeout(9000);
    await page.goto(url);
    const playing = (title) =>
      page.waitForFunction(
        (t) =>
          document.querySelector("#track-title").textContent === t &&
          document.querySelector("#status").textContent === "Playing",
        title,
      );
    await page.locator("#play").tap();
    await playing("Warriors");
    const add = page.locator("#offline-tracks .enqueue");
    await add.first().tap();
    await add.last().tap();
    await add.nth(1).tap();
    await page
      .getByRole("button", { name: "Remove · Afterglow", exact: true })
      .tap();
    await page.locator("#search").fill("Warriors");
    await page
      .getByRole("button", { name: "Move up · Virtual Rush" })
      .press("Enter");
    assert.match(await page.locator("#up-next").textContent(), /Virtual Rush/);
    await page.locator("#next").tap();
    await playing("Virtual Rush");
    assert.equal(await page.locator("#requests li").count(), 1);
    await page.locator("#seek").press("End");
    await playing("Northbound");
    assert.ok(await page.locator("#queue").isHidden());
    await page.locator("#seek").press("End");
    await playing("Worlds Collide");
    await page.locator("#search").fill("");
    await add.first().tap();
    await page.locator("#clear-queue").tap();
    assert.ok(await page.locator("#queue").isHidden());
    assert.equal(await add.first().getAttribute("aria-pressed"), "false");
  } finally {
    await context.close();
  }
});

// Exercise real media seeking, with the real duration and a new decoder on reload.
test("drag the waveform, seek by keyboard and reopen a paused recording", async () => {
  const context = await browser.newContext({ locale: "en-US" });
  try {
    await context.addInitScript(() =>
      Object.defineProperty(navigator, "onLine", { get: () => false }),
    );
    const page = await context.newPage();
    page.setDefaultTimeout(9000);
    await page.goto(url);
    await page.locator("#offline-tracks .track").last().click();
    await page.waitForFunction(
      () => document.querySelector("#status").textContent === "Playing",
    );
    await page.locator("#play").click();
    await page.waitForFunction(
      () => document.querySelector("#status").textContent === "Paused",
    );
    const seek = page.locator("#seek");
    const b = await seek.boundingBox();
    await page.mouse.move(b.x + 6, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.4, b.y + b.height / 2, {
      steps: 6,
    });
    assert.ok(await page.locator("#seek-hint").isVisible());
    await page.mouse.up();
    assert.ok(await page.locator("#seek-hint").isHidden());
    const t = Number(await seek.inputValue());
    assert.ok(
      Math.abs(t - Number(await seek.getAttribute("max")) * 0.4) < 1500,
    );
    await seek.press("Shift+ArrowRight");
    assert.ok(Math.abs(Number(await seek.inputValue()) - t - 10000) < 300);
    await page.locator("h1").click();
    await page.keyboard.press("j");
    assert.ok(Math.abs(Number(await seek.inputValue()) - t) < 300);
    await page.reload();
    const resume = page.locator("#resume");
    assert.match(await resume.textContent(), /Virtual Rush/);
    await resume.click();
    await page.waitForFunction(
      () => document.querySelector("#status").textContent === "Playing",
    );
    assert.ok(Math.abs(Number(await seek.inputValue()) - t) < 1000);
    assert.ok(await resume.isHidden());
    await page.locator("#search").fill("jkl m");
    assert.equal(await page.locator("#volume").inputValue(), "70");
    assert.equal(await page.locator("#status").textContent(), "Playing");
  } finally {
    await context.close();
  }
});

// The requested song may already be next in the underlying playlist.
test("the normal playlist does not repeat a song just heard by request", async () => {
  const context = await browser.newContext();
  try {
    await context.addInitScript(() =>
      Object.defineProperty(navigator, "onLine", { get: () => false }),
    );
    const page = await context.newPage();
    page.setDefaultTimeout(9000);
    await page.goto(url);
    await page.locator("#play").click();
    await page.locator("#offline-tracks .enqueue").nth(1).click();
    await page.locator("#next").click();
    await page.waitForFunction(
      () =>
        document.querySelector("#track-title").textContent === "Afterglow" &&
        document.querySelector("#status").textContent === "Playing",
    );
    assert.match(await page.locator("#up-next").textContent(), /Virtual Rush/);
    await page.locator("#seek").press("End");
    await page.waitForFunction(
      () =>
        document.querySelector("#track-title").textContent === "Virtual Rush" &&
        document.querySelector("#status").textContent === "Playing",
    );
  } finally {
    await context.close();
  }
});
