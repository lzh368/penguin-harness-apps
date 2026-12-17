import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";
import { chromium } from "playwright-core";

const ui = new URL("../workbenches/study-map/ui/", import.meta.url);
const entry = "http://localhost/study-map/ui/index.html";

async function openWorkbench(t, options = {}) {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage({ locale: "en-US", ...options });
  page.setDefaultTimeout(8000);
  const requests = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/") || r.url().includes("api.github.com"))
      requests.push(r.url());
  });
  await page.route("http://localhost/study-map/ui/**", (route) => {
    const path = new URL(route.request().url()).pathname.slice(
      "/study-map/ui/".length,
    );
    return route.fulfill({ path: fileURLToPath(new URL(path, ui)) });
  });
  await page.goto(entry);
  return { page, requests };
}

test("opens on input, saves a study and reopens at the selected node only when asked", async (t) => {
  const { page, requests } = await openWorkbench(t);
  const input = page.getByRole("textbox", {
    name: "What would you like to study?",
  });
  const button = page.getByRole("button", { name: "Create study map" });
  await input.waitFor();
  assert.equal(await button.isDisabled(), true);
  const examples = page.getByRole("heading", { name: "Examples" });
  assert.ok((await input.boundingBox()).y < (await examples.boundingBox()).y);
  assert.equal(await page.locator("iframe").count(), 0);
  assert.deepEqual(requests, []);
  await input.fill("  ");
  assert.equal(await button.isDisabled(), true);
  await input.fill(
    "# A reading journal\n\nNotes from our class.\n\n## Second reading\n\nCompare the two accounts.",
  );
  await button.press("Enter");
  await page.waitForFunction(
    () =>
      document.querySelector("#library option:checked")?.textContent ===
      "A reading journal",
  );
  const nodes = page.getByRole("combobox", { name: "Jump to a node" });
  const savedNode = await nodes
    .locator("option")
    .filter({ hasText: "Second reading" })
    .getAttribute("value");
  await nodes.selectOption(savedNode);
  await page.getByRole("button", { name: "Back to studies" }).click();
  await page.reload();
  await input.waitFor();
  assert.equal(await page.locator("iframe").count(), 0);
  await page
    .getByRole("button", { name: "A reading journal", exact: true })
    .click();
  assert.equal(await nodes.inputValue(), savedNode);
  const id = await page.locator("#library").inputValue();
  await page.goto(entry + "?study=" + encodeURIComponent(id));
  await nodes.waitFor();
  assert.equal(await nodes.inputValue(), savedNode);
  assert.deepEqual(requests, []);
});

test("opens a built-in reading on tap and keeps a failed repository available to correct", async (t) => {
  const { page, requests } = await openWorkbench(t, {
    locale: "zh-CN",
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
  });
  const input = page.getByRole("textbox", { name: "你想学什么？" });
  await input.waitFor();
  const sample = page.getByRole("button", { name: "潮池的一天", exact: true });
  assert.equal(await sample.isVisible(), true);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  assert.deepEqual(requests, []);
  await sample.tap();
  await page.getByRole("button", { name: "返回学习首页" }).waitFor();
  await page.getByRole("button", { name: "原文", exact: true }).tap();
  await page.getByRole("combobox", { name: "原文" }).waitFor();
  await page.getByRole("button", { name: "返回学习首页" }).tap();
  const url = "https://github.com/owner/missing-study";
  await page.route("https://api.github.com/repos/owner/missing-study", (r) =>
    r.fulfill({ status: 404, body: "{}" }),
  );
  await input.fill(url);
  await page.getByRole("button", { name: "生成学习框图" }).tap();
  await page.getByText(/无法读取这个仓库/).waitFor();
  assert.equal(await input.inputValue(), url);
  assert.equal(await input.evaluate((e) => document.activeElement === e), true);
  await input.fill("# 班级笔记\n\n## 海岸\n\n岩石围成了潮池。");
  await page.getByRole("button", { name: "生成学习框图" }).tap();
  await page.waitForFunction(
    () =>
      document.querySelector("#library option:checked")?.textContent ===
      "班级笔记",
  );
  assert.deepEqual(requests, [
    "https://api.github.com/repos/owner/missing-study",
  ]);
});

// Given a nested section absent from the overview, opening it in the outline
// must change the actual Archify lens, the source selection and the saved place.
// The same selection must work in the phone drawer and via the diagram's citation.
const fieldNotes = [
  "# Field notes",
  "",
  "Introduction",
  "",
  "## Reefs",
  "",
  "A coral passage",
  "",
  "### Polyps",
  "",
  "The colony grows",
  "",
  "## Shoals",
  "",
  "Shallow water",
].join("\n");

async function checkPlace(page, name, line) {
  const frame = page.frameLocator(".native-reader");
  await frame
    .locator('[data-node-label="' + name + '"][aria-pressed="true"]')
    .waitFor();
  const citation = frame.getByRole("button", {
    name: new RegExp("Field notes.md · L" + line + "–"),
  });
  await citation.waitFor();
  assert.equal(
    await page
      .locator('.outline-node[aria-current="location"]')
      .getAttribute("aria-label"),
    name,
  );
  assert.equal(
    await page.locator(".source .marked").first().getAttribute("data-line"),
    String(line),
  );
  assert.equal(await page.locator(".detail h2").textContent(), name);
  return citation;
}

test("the outline reveals a nested chapter, follows the diagram and restores the same focused passage", async (t) => {
  const { page, requests } = await openWorkbench(t, {
    viewport: { width: 1320, height: 860 },
  });
  await page.locator("#material").fill(fieldNotes);
  await page.locator("#make").click();
  const outline = page.locator(".outline-nav");
  const toggle = page.locator(".outline-toggle");
  const find = outline.getByRole("searchbox");
  await outline.getByRole("button", { name: "Toggle Reefs" }).click();
  const polyps = outline.getByRole("button", { name: "Polyps", exact: true });
  assert.equal(await polyps.isVisible(), false);
  await find.fill("polyp");
  await polyps.click();
  await checkPlace(page, "Polyps", 9);
  await find.clear();
  await toggle.click();
  assert.equal(await outline.isVisible(), false);
  await page.getByRole("button", { name: "Next node" }).click();
  await checkPlace(page, "Shoals", 13);
  await toggle.click();
  await page.getByRole("button", { name: "Previous node" }).click();
  await checkPlace(page, "Polyps", 9);
  const frame = page.frameLocator(".native-reader");
  await frame.locator('[data-node-label="Reefs"]').click();
  await checkPlace(page, "Reefs", 5);
  await polyps.click();
  await checkPlace(page, "Polyps", 9);
  await page.getByRole("button", { name: "Back to studies" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Field notes", exact: true }).click();
  await checkPlace(page, "Polyps", 9);
  assert.deepEqual(requests, []);
});

test("a phone outline closes on selection and its Archify citation opens the corresponding source", async (t) => {
  const { page, requests } = await openWorkbench(t, {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await page.locator("#material").fill(fieldNotes);
  await page.locator("#make").tap();
  await page.locator(".outline-toggle").tap();
  const drawer = page.locator(".outline-drawer");
  await drawer.getByRole("button", { name: "Polyps", exact: true }).tap();
  assert.equal(await drawer.isVisible(), false);
  const citation = await checkPlace(page, "Polyps", 9);
  await citation.tap();
  await page.locator('.source .marked[data-line="9"]').waitFor();
  assert.equal(
    await page.locator(".line.marked").last().locator("code").textContent(),
    "The colony grows",
  );
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  assert.deepEqual(requests, []);
});

// The download must reopen from disk in a fresh, offline browser context.
// Its own copy of Archify must follow the outline and the source in both directions.
test("a downloaded HTML reader restores a deep section and stays interactive offline", async (t) => {
  const viewport = { width: 1320, height: 860 };
  const { page } = await openWorkbench(t, { viewport });
  const browser = page.context().browser();
  await page.locator("#material").fill(fieldNotes);
  await page.locator("#make").click();
  await page
    .locator(".outline-nav")
    .getByRole("button", { name: "Polyps", exact: true })
    .click();
  await checkPlace(page, "Polyps", 9);
  await page.getByRole("button", { name: "Add bookmark" }).click();
  await page.locator(".split-source").press("Shift+ArrowRight");
  const savedWidth = await page
    .locator(".split-source")
    .getAttribute("aria-valuenow");
  await page.getByRole("button", { name: "Export HTML" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download HTML" }).click();
  const file = await download;
  assert.equal(file.suggestedFilename(), "Field notes.html");
  const dir = await mkdtemp(join(tmpdir(), "study-map-export-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, file.suggestedFilename());
  await file.saveAs(path);
  await page.close();

  const offline = await browser.newPage({ viewport, offline: true });
  offline.setDefaultTimeout(8000);
  const errors = [],
    requests = [];
  offline.on("pageerror", (err) => errors.push(err.message));
  offline.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  offline.on("request", (request) => {
    if (/^https?:/.test(request.url())) requests.push(request.url());
  });
  await offline.goto(pathToFileURL(path).href);
  assert.equal(await offline.evaluate(() => navigator.onLine), false);
  assert.deepEqual(errors, []);
  await checkPlace(offline, "Polyps", 9);
  assert.equal(
    await offline.locator(".split-source").getAttribute("aria-valuenow"),
    savedWidth,
  );
  assert.equal(
    await offline.locator(".bookmark-current").getAttribute("aria-pressed"),
    "true",
  );
  await offline.locator(".split-source").press("ArrowLeft");
  assert.equal(
    await offline.locator(".split-source").getAttribute("aria-valuenow"),
    String(+savedWidth - 16),
  );
  await offline
    .frameLocator(".native-reader")
    .locator('[data-node-label="Reefs"]')
    .click();
  await checkPlace(offline, "Reefs", 5);
  await offline.locator('.line[data-line="13"] button').click();
  await checkPlace(offline, "Shoals", 13);
  await offline
    .locator(".outline-nav")
    .getByRole("button", { name: "Polyps", exact: true })
    .click();
  await checkPlace(offline, "Polyps", 9);
  assert.equal(
    await offline.locator(".line.marked").last().locator("code").textContent(),
    "The colony grows",
  );
  await offline.getByRole("button", { name: "Full text", exact: true }).click();
  await offline.locator(".find-text").fill("water");
  await offline.locator(".find-hit").click();
  await checkPlace(offline, "Shoals", 13);
  assert.equal(await offline.locator(".find-line mark").textContent(), "water");
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
});

test("an outline in the editor locates an unsent heading and opens a sample at the chosen passage", async (t) => {
  const { page, requests } = await openWorkbench(t);
  const input = page.locator("#material");
  await input.fill("  \n\n" + fieldNotes);
  const tree = page.locator("#preview-tree");
  await tree
    .getByRole("button", { name: "Go to Polyps · L9", exact: true })
    .click();
  assert.equal(
    await input.evaluate((el) =>
      el.value.slice(el.selectionStart, el.selectionEnd),
    ),
    "### Polyps",
  );
  await input.fill("https://github.com/owner/repo");
  await tree.getByText(/Import this repository/).waitFor();
  assert.deepEqual(requests, []);
  await input.clear();
  await tree
    .getByRole("button", {
      name: "Preview example High tide · L9",
      exact: true,
    })
    .click();
  await page
    .frameLocator(".native-reader")
    .locator('[data-node-label="High tide"][aria-pressed="true"]')
    .waitFor();
  assert.equal(
    await page.locator(".line.marked").first().getAttribute("data-line"),
    "9",
  );
  assert.deepEqual(requests, []);
});

// A real drag should move the neighbouring panes, including across the iframe.
// The active Archify document and its selection must survive resizing.
test("pointer and keyboard splitters preserve the Archify lens and restore or reset saved proportions", async (t) => {
  const { page } = await openWorkbench(t, {
    viewport: { width: 1440, height: 900 },
  });
  await page.locator("#material").fill(fieldNotes);
  await page.locator("#make").click();
  await page.locator('.outline-node[aria-label="Polyps"]').click();
  await checkPlace(page, "Polyps", 9);
  const startFrame = page.frames().find((f) => f.url() === "about:srcdoc");
  const outline = page.getByRole("separator", { name: "Resize outline" });
  const source = page.getByRole("separator", { name: "Resize source" });
  const dimensions = () =>
    page
      .locator(".reader")
      .evaluate((el) =>
        [...el.querySelectorAll(".outline-nav,.source,.atlas")].map(
          (panel) => panel.offsetWidth,
        ),
      );
  const initial = await dimensions();
  const drag = async (grip, delta) => {
    const { x, y, width, height } = await grip.boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width / 2 + delta, y + height / 2, { steps: 8 });
    await page.mouse.up();
  };
  await drag(outline, 48);
  assert.deepEqual(await dimensions(), [
    initial[0] + 48,
    initial[1] - 48,
    initial[2],
  ]);
  await drag(source, 140);
  await source.press("ArrowLeft");
  const saved = await dimensions();
  assert.deepEqual(saved, [
    initial[0] + 48,
    initial[1] - 48 + 124,
    initial[2] - 124,
  ]);
  assert.ok(startFrame && !startFrame.isDetached());
  await checkPlace(page, "Polyps", 9);
  await page.getByRole("button", { name: "Back to studies" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Field notes", exact: true }).click();
  await checkPlace(page, "Polyps", 9);
  assert.deepEqual(await dimensions(), saved);
  await source.dblclick();
  assert.deepEqual(await dimensions(), initial);
  await source.press("End");
  assert.ok((await dimensions())[2] >= 359);
  await source.press("Enter");
  assert.deepEqual(await dimensions(), initial);
  await page.locator(".outline-toggle").click();
  assert.equal(await outline.isVisible(), false);
  assert.equal(await source.isVisible(), true);
  await page.getByRole("button", { name: "Expand diagram" }).click();
  assert.equal(await source.isVisible(), false);
  await page.getByRole("button", { name: "Split view" }).click();
  await page.locator(".outline-toggle").click();
  assert.deepEqual(await dimensions(), initial);
  await checkPlace(page, "Polyps", 9);
});

test("saved bookmarks filter the outline with ancestors, reopen on touch and can be removed", async (t) => {
  const { page } = await openWorkbench(t, {
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
  });
  await page.locator("#material").fill(fieldNotes);
  await page.locator("#make").tap();
  assert.equal(await page.getByRole("separator").count(), 0);
  const toggle = page.locator(".outline-toggle");
  const filter = page.locator(".bookmark-filter");
  await toggle.tap();
  await page.locator('.outline-node[aria-label="Polyps"]').tap();
  await checkPlace(page, "Polyps", 9);
  await page.getByRole("button", { name: "Add bookmark" }).tap();
  await page.getByRole("button", { name: "Back to studies" }).tap();
  await page.reload();
  await page.getByRole("button", { name: "Field notes", exact: true }).tap();
  await checkPlace(page, "Polyps", 9);
  await toggle.tap();
  await filter.tap();
  assert.equal(
    await page.locator('.outline-node[aria-label="Reefs"]').isVisible(),
    true,
  );
  assert.equal(
    await page.locator('.outline-node[aria-label="Shoals"]').isVisible(),
    false,
  );
  await page.locator(".outline-node[data-bookmarked]").tap();
  await page.getByRole("button", { name: "Remove bookmark" }).tap();
  await toggle.tap();
  await page.locator(".no-result").waitFor();
  await filter.tap();
  await page.locator('.outline-node[aria-label="Shoals"]').tap();
  await checkPlace(page, "Shoals", 13);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
});

for (const mobile of [false, true])
  test(
    "full-text results jump into a deep Archify section on " +
      (mobile ? "touch" : "desktop"),
    async (t) => {
      const { page, requests } = await openWorkbench(t, {
        viewport: mobile
          ? { width: 390, height: 844 }
          : { width: 1400, height: 920 },
        hasTouch: mobile,
        isMobile: mobile,
      });
      const use = (item) => (mobile ? item.tap() : item.click());
      const notes = fieldNotes
        .replace("A coral passage", "A coral passage supports a colony.")
        .replace(
          "The colony grows",
          "The colony grows as a network of individual polyps.",
        );
      await page.locator("#material").fill(notes);
      await use(page.locator("#make"));
      if (mobile) {
        await use(page.locator(".outline-toggle"));
        await use(page.getByRole("button", { name: "Full text" }));
      } else await page.keyboard.press("Control+Shift+f");
      const field = page.locator(".find-text");
      await field.fill("COLONY");
      const hits = page.locator(".find-hit");
      assert.equal(await hits.count(), 2);
      if (mobile) await use(hits.last());
      else {
        await field.press("Enter");
        assert.equal(
          await page.locator(".find-line").getAttribute("data-line"),
          "7",
        );
        await field.press("Enter");
      }
      const frame = page.frameLocator(".native-reader");
      await frame
        .locator('[data-node-label="Polyps"][aria-pressed="true"]')
        .waitFor({ state: "attached" });
      await page.locator('.find-line[data-line="11"] mark').waitFor();
      assert.equal(
        await page.locator(".find-line mark").textContent(),
        "colony",
      );
      assert.equal(await page.locator(".detail h2").textContent(), "Polyps");
      if (process.env.MAP_PROOF)
        await page.screenshot({
          animations: "disabled",
          path:
            process.env.MAP_PROOF +
            "/map-search-" +
            (mobile ? "phone" : "desktop") +
            ".png",
        });
      if (mobile) await use(page.locator(".outline-toggle"));
      assert.equal(
        await page.locator('.find-hit[aria-current="location"]').count(),
        1,
      );
      if (mobile && process.env.MAP_PROOF)
        await page.screenshot({
          animations: "disabled",
          path: process.env.MAP_PROOF + "/map-search-drawer.png",
        });
      await field.fill("missing literal [x]");
      assert.equal(await hits.count(), 0);
      await use(page.getByRole("button", { name: "Sections", exact: true }));
      assert.equal(
        await page
          .locator(".outline-node[aria-current]")
          .getAttribute("aria-label"),
        "Polyps",
      );
      assert.deepEqual(requests, []);
    },
  );
