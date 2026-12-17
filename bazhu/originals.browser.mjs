// Opens every work's workbench page in headless Chromium with the network cut off, and checks the
// work starts: no request leaves the local server, no uncaught error, and the author's file runs
// at an opaque origin. Then it frames each page the way PenguinHarness does, in a same-origin
// frame of an app page that has the focus, and checks the keyboard reaches the work: when it
// opens, and after the app took the focus back and the reader clicked the work. Needs a Chromium
// for playwright-core, so it is not part of `npm test`; the 粑猪游戏厅 workflow
// (.github/workflows/bazhu.yml) runs it on every change to the works:
//
//   npx playwright-core install --only-shell chromium
//   node --test bazhu/originals.browser.mjs
//
// Set BAZHU_SHOTS=<dir> to also save a screenshot of each page. Set BAZHU_SHARD=<n>/<total> to
// check only the works whose place in the catalog is n modulo total; CI spreads the works over
// parallel jobs this way, since each work takes a minute or two in Chromium without a GPU.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";
import { root } from "./build.mjs";
import { works } from "./works.mjs";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
};
const plugins = path.join(root, "plugins");
const shots = process.env.BAZHU_SHOTS;
const [shard, shards] = (process.env.BAZHU_SHARD ?? "1/1")
  .split("/")
  .map(Number);
if (![shard, shards].every(Number.isInteger) || shard < 1 || shard > shards)
  throw new Error(
    `BAZHU_SHARD=${process.env.BAZHU_SHARD}: expected <n>/<total>`,
  );
const picked = works.filter((_, i) => i % shards === shard - 1);

let server, base, browser;
before(async () => {
  server = createServer(async (request, response) => {
    const rel = decodeURIComponent(new URL(request.url, "http://x").pathname);
    const app = /^\/app\/(bazhu-[a-z-]+)$/.exec(rel);
    if (app) {
      response.writeHead(200, { "content-type": TYPES[".html"] });
      return response.end(appPage(app[1]));
    }
    const file = path.join(plugins, rel);
    if (!file.startsWith(plugins + path.sep))
      return response.writeHead(403).end();
    try {
      const body = await readFile(file);
      response.writeHead(200, {
        "content-type": TYPES[path.extname(file)] ?? "application/octet-stream",
      });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  if (shots) await mkdir(shots, { recursive: true });
});
after(async () => {
  await browser?.close();
  server?.close();
});

// The sandbox PenguinHarness gives a workbench page's frame (packages/web/src/lib/workbench-theme.ts).
const APP_FRAME_SANDBOX =
  "allow-scripts allow-same-origin allow-forms allow-popups allow-downloads";

/** An app page in the shape of PenguinHarness's: a text box of its own, and the work's page framed. */
function appPage(slug) {
  const work = works.find((w) => w.slug === slug);
  const sandbox =
    APP_FRAME_SANDBOX + (work?.pointerLock ? " allow-pointer-lock" : "");
  return `<!doctype html><meta charset="utf-8"><style>body{margin:0;display:flex;flex-direction:column;height:100vh}iframe{flex:auto;border:0}</style>
<input id="composer" aria-label="composer">
<iframe id="page" sandbox="${sandbox}" src="/${slug}/workbenches/${slug}/ui/index.html"></iframe>`;
}

/** Counts, in every frame, the keys that reach its window. */
function countKeys() {
  let keys = 0;
  Object.defineProperty(window, "__keys", { get: () => keys });
  addEventListener("keydown", () => keys++, true);
}

for (const work of picked) {
  test(`${work.slug} takes the keyboard inside an app's frame`, async () => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 760 },
    });
    await context.route("**/*", (route) =>
      route.request().url().startsWith(base) ||
      /^(data|blob|about):/.test(route.request().url())
        ? route.continue()
        : route.abort(),
    );
    await context.addInitScript(countKeys);
    const page = await context.newPage();
    try {
      await page.goto(`${base}/app/${work.slug}`, { waitUntil: "load" });
      await page.waitForTimeout(4000);
      const original = page
        .frames()
        .find((f) => f.url().endsWith("/original/source.html"));
      assert.ok(original, "the original is framed");
      const keysInWork = () => original.evaluate(() => window.__keys);

      // Opened: the work has the keys, with no click.
      await page.keyboard.press("KeyX");
      assert.equal(
        await keysInWork(),
        1,
        "a key reaches the work when it opens",
      );

      // The reader types in the app, then clicks the middle of the work.
      await page.locator("#composer").click();
      await page.keyboard.press("KeyX");
      assert.equal(await keysInWork(), 1, "the app keeps the keys it took");
      await page.waitForTimeout(600);
      const box = await page.locator("#page").boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.6);
      await page.keyboard.press("KeyX");
      assert.equal(
        await keysInWork(),
        2,
        "a click on the work gives it the keys back",
      );
    } finally {
      await context.close();
    }
  });

  test(`${work.slug} starts offline in its workbench page`, async () => {
    // No `serviceWorkers: "block"`: Playwright implements it with a script that reads
    // navigator.serviceWorker in every frame, which throws in the opaque-origin frame.
    const context = await browser.newContext({
      viewport: { width: 1280, height: 760 },
    });
    const outside = [];
    const errors = [];
    await context.route("**/*", (route) => {
      const url = route.request().url();
      if (url.startsWith(base) || /^(data|blob|about):/.test(url))
        return route.continue();
      outside.push(url);
      return route.abort();
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(String(error)));
    try {
      await page.goto(
        `${base}/${work.slug}/workbenches/${work.slug}/ui/index.html`,
        { waitUntil: "load" },
      );
      await page.waitForTimeout(6000);
      const frame = page
        .frames()
        .find((f) => f.url().endsWith("/original/source.html"));
      assert.ok(frame, "the original is framed");
      assert.equal(await frame.evaluate(() => self.origin), "null");
      await page.mouse.click(640, 420);
      await page.waitForTimeout(2000);
      if (shots)
        await page.screenshot({
          path: path.join(shots, `${work.slug}.png`),
          timeout: 60000,
        });
      assert.deepEqual(outside, []);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });
}
