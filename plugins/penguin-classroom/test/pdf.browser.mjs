/**
 * Generate real two-page and text-free PDFs locally. Both upload and arXiv must use
 * the packaged worker. A failed model still yields a cited reading exercise, and
 * a successful model cannot replace the PDF's actual page link.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const origin = "https://classroom.test/";
const root = origin + "workbenches/penguin-classroom/";
const ui = new URL("../workbenches/penguin-classroom/ui/", import.meta.url);
const first = "Polar ice reflects sunlight.";
const second = "Ocean currents carry heat across the planet.";
const pdfUrl = "https://arxiv.org/pdf/1706.03762";

test("the bundled PDF reader extracts both pages, rejects an empty scan and preserves page citations", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const printer = await browser.newPage();
  await printer.setContent(
    '<svg width="64" height="64"><rect width="64" height="64" fill="blue"/></svg>',
  );
  const scan = await printer.pdf();
  await printer.setContent(
    "<p>" + first + '</p><p style="break-before:page">' + second + "</p>",
  );
  const file = await printer.pdf();
  await printer.close();
  const page = await browser.newPage({ locale: "en-US" });
  page.setDefaultTimeout(8000);
  const submissions = [];
  const errors = [];
  let workers = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("worker", (w) => {
    if (w.url() === root + "ui/vendor/pdf.worker.min.mjs") workers++;
  });
  await page.route("**/*", async (route) => {
    const req = route.request();
    const url = req.url();
    if (url === origin + "workbench-ui.css")
      return route.fulfill({ contentType: "text/css", body: "" });
    if (url.startsWith(root + "ui/"))
      return route.fulfill({
        path: fileURLToPath(new URL(url.slice((root + "ui/").length), ui)),
      });
    if (url === pdfUrl)
      return route.fulfill({
        headers: { "Access-Control-Allow-Origin": "*" },
        contentType: "application/pdf",
        body: file,
      });
    if (url === root + "api/courses") {
      submissions.push(req.postDataJSON());
      return route.fulfill({
        status: submissions.length === 1 ? 503 : 202,
        json: { status: "running" },
      });
    }
    if (url.startsWith(root + "api/courses/")) {
      const result = {
        title: "Planet",
        lessons: [
          {
            title: "Currents",
            explanation: "Water can move heat.",
            example: "Warm currents affect the coast.",
            passage: 2,
            quote: second,
            sourceUrl: "https://example.org/wrong",
            questions: [
              {
                prompt: "What moves heat?",
                options: ["Ocean currents", "Ice"],
                answer: 0,
                feedback: second,
              },
            ],
          },
        ],
      };
      return route.fulfill({
        json: { status: "completed", text: JSON.stringify(result) },
      });
    }
    errors.push(url);
    return route.abort();
  });
  await page.goto(root + "ui/index.html");
  async function upload(buffer) {
    await page.locator("#file").setInputFiles({
      name: "climate.pdf",
      mimeType: "application/pdf",
      buffer,
    });
    await page.locator("#start").click();
  }
  await upload(scan);
  await page.locator("#error").waitFor();
  assert.match(await page.locator("#error").innerText(), /extract the text/);
  assert.equal(submissions.length, 0);
  await upload(file);
  await page.locator(".notice").waitFor();
  await page.locator(".evidence summary").click();
  assert.equal(
    await page.locator(".evidence p").innerText(),
    "Page 1 · " + first,
  );
  assert.deepEqual(submissions[0].passages, [first, second]);
  assert.ok(workers > 0);
  await page.locator("#exit").click();
  await page.locator('[data-kind="url"]').click();
  await page.locator("#url").fill("https://arxiv.org/abs/1706.03762");
  await page.locator("#start").click();
  await page.locator(".evidence summary").click();
  assert.deepEqual(submissions[1].passages, [first, second]);
  assert.equal(
    await page.locator(".evidence p").innerText(),
    "Page 2 · " + second,
  );
  assert.equal(
    await page.locator(".evidence a").getAttribute("href"),
    pdfUrl + "#page=2",
  );
  assert.deepEqual(errors, []);
});
