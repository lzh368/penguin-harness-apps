// - Given a sample lesson, miss a question, reload and finish the correction queue without extra XP.
// - Given a local text file and no model, read a source-backed practice problem without losing the file.
// - Given a topic and a completed host session, learn from its explanation and answer its question.
import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { sampleCourse } from "../workbenches/penguin-classroom/ui/tides.js";

let browser;
before(async () => {
  browser = await chromium.launch({ channel: "chromium" });
});
after(async () => {
  await browser?.close();
});
const root = "https://host.test/agents/a/workbenches/penguin-classroom/";
const ui = new URL("../workbenches/penguin-classroom/ui/", import.meta.url);
async function open(t, options = {}) {
  const page = await browser.newPage({ locale: "en-US", ...options });
  t.after(() => page.close());
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.route("https://host.test/workbench-ui.css", (r) =>
    r.fulfill({ contentType: "text/css", body: "" }),
  );
  await page.route(root + "ui/**", (route) => {
    const name = route
      .request()
      .url()
      .slice((root + "ui/").length);
    return route.fulfill({ path: fileURLToPath(new URL(name, ui)) });
  });
  await page.goto(root + "ui/index.html");
  return page;
}

async function finishPuzzle(page, parts, all = parts) {
  for (const piece of parts) {
    const tile = page
      .locator(".pieces")
      .getByText(piece.trim(), { exact: true });
    await tile.click();
  }
  await page.locator(".advance").click();
  await page.locator(".puzzle.solved").waitFor();
  assert.equal(await page.locator(".line p").innerText(), all.join(""));
  await page.locator(".advance").click();
}

test("an interrupted quiz restores feedback and awards each question once, including corrections", async (t) => {
  const page = await open(t);
  const next = page.locator(".advance");
  await page.locator("#sample").click();
  await page.locator(".example summary").click();
  assert.match(await page.locator(".example p").innerText(), /buoys/);
  await next.click();
  assert.ok(await next.isDisabled());
  await page.keyboard.press("1");
  await page.keyboard.press("Enter");
  await page.locator(".retry").waitFor();
  await page.reload();
  await page.locator("#library .resume").click();
  assert.match(
    await page.locator(".retry").innerText(),
    /Unequal gravitational pull/,
  );
  await next.click();
  async function answer(n) {
    await page.keyboard.press(String(n));
    await page.keyboard.press("Enter");
    await page.locator(".success").waitFor();
    await next.click();
  }
  await answer(1);
  const lessons = sampleCourse("en").lessons;
  await finishPuzzle(page, lessons[0].puzzle);
  await page.getByText("Try it · Adjust the water level").click();
  assert.match(await page.locator(".lab output").innerText(), /2\.5 m$/);
  await page.getByRole("slider", { name: "Low tide" }).press("ArrowRight");
  assert.match(await page.locator(".lab output").innerText(), /2\.4 m$/);
  await next.click();
  await answer(3);
  await answer(1);
  await finishPuzzle(page, lessons[1].puzzle);
  await next.click();
  await answer(2);
  await answer(3);
  await finishPuzzle(page, lessons[2].puzzle);
  assert.match(await page.locator(".quiz-top").innerText(), /Practice/);
  await answer(2);
  assert.match(await page.locator(".stats").innerText(), /5 \/ 6/);
  assert.equal(await page.locator("#xp").innerText(), "55 XP");
  await next.click();
  await page.locator("#library .resume").click();
  assert.equal(await page.locator("#xp").innerText(), "55 XP");
  await page.getByRole("button", { name: "Focus practice" }).click();
  await page
    .locator(".options button")
    .filter({ hasText: "Unequal gravitational pull" })
    .click();
  await next.click();
  await page.getByText(/Two correct in a row/).waitFor();
  await page.reload();
  await page.locator("#library .resume").click();
  await next.click();
  await page.getByText("All caught up!").waitFor();
  assert.equal(await page.locator(".focus-practice").count(), 0);
  assert.equal(await page.locator("#xp").innerText(), "55 XP");
  await page.locator("#exit").click();
  await page.locator(".delete").click();
  await page.locator("#remove").click();
  await page.reload();
  assert.equal(await page.locator("#library li").count(), 0);
});

test("a phone can start a text lesson and complete an exercise when the model is unavailable", async (t) => {
  const page = await open(t, {
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
    locale: "zh-CN",
    reducedMotion: "reduce",
  });
  const excerpt = "潮汐会随着月球位置而变化。太阳引力也会改变潮差。";
  await page.route(root + "api/courses", (r) =>
    r.fulfill({ status: 503, body: "" }),
  );
  await page.locator("#file").setInputFiles({
    name: "tides.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(excerpt),
  });
  await page.locator("#start").tap();
  await page.locator(".notice").waitFor();
  await page.locator(".evidence summary").tap();
  assert.match(await page.locator(".evidence p").innerText(), /潮汐/);
  await page.locator(".advance").tap();
  await page.locator(".options button").first().tap();
  await page.locator(".advance").tap();
  await page.locator(".feedback").waitFor();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
});

test("a submitted topic opens the lesson returned by the Agent", async (t) => {
  const page = await open(t);
  const course = {
    title: "At sea",
    lessons: [
      {
        title: "Navigation",
        explanation: "Use a compass.",
        example: "The needle moves.",
        questions: [
          {
            prompt: "Which tool?",
            options: ["Compass", "Glass"],
            answer: 0,
            feedback: "The needle shows direction.",
          },
        ],
      },
    ],
  };
  let request;
  await page.route(root + "api/courses", (r) => {
    request = r.request().postDataJSON();
    return r.fulfill({ json: { status: "running" } });
  });
  await page.route(root + "api/courses/*", (r) =>
    r.fulfill({ json: { status: "completed", text: JSON.stringify(course) } }),
  );
  await page.locator('[data-kind="topic"]').click();
  await page.locator("#topic").fill("How do sailors navigate?");
  await page.locator("#start").click();
  await page.getByText("Use a compass.", { exact: true }).waitFor();
  assert.equal(request.topic, "How do sailors navigate?");
  assert.equal(request.lang, "en");
  await page.locator(".advance").click();
  await page.getByText("Compass", { exact: true }).click();
  await page.locator(".advance").click();
  await page.getByText("The needle shows direction.").waitFor();
  await page.locator(".advance").click();
  await finishPuzzle(page, ["Use ", "a ", "compass."]);
  await page.getByText("Course complete!").waitFor();
});

// Given a tutor who fails or stalls, the learner can retry or stop waiting without abandoning the lesson.
test("tutor questions disclose only the current lesson and keep drafts across cancellation and retry", async (t) => {
  const page = await open(t);
  const requests = [];
  await page.route(root + "api/courses", (r) => {
    requests.push(r.request().postDataJSON());
    return r.fulfill({
      status: requests.length === 2 ? 503 : 202,
      json: { status: "running" },
    });
  });
  await page.route(root + "api/courses/*", (r) =>
    r.fulfill({
      json:
        requests.length === 1
          ? { status: "running" }
          : { status: "completed", text: "The Moon is closer to Earth." },
    }),
  );
  await page.locator("#sample").click();
  await page.locator(".ask summary").click();
  const input = page.locator(".ask textarea");
  const question = "Why does distance matter?";
  await input.fill(question);
  const arrived = page.waitForRequest(root + "api/courses/*");
  await page.locator(".send").click();
  await arrived;
  await page.getByRole("button", { name: "Stop waiting" }).click();
  assert.equal(await input.inputValue(), question);
  await page.locator(".send").click();
  await page.getByRole("button", { name: "Retry" }).click();
  await page
    .getByText("The Moon is closer to Earth.", { exact: true })
    .waitFor();
  assert.equal(requests.length, 3);
  for (const payload of requests) {
    assert.equal(payload.question, question);
    assert.equal(payload.lesson.title, "The Moon’s uneven pull");
    assert.deepEqual(Object.keys(payload.lesson).sort(), [
      "evidence",
      "example",
      "explanation",
      "title",
    ]);
    assert.equal(payload.lessons, undefined);
  }
  await page.locator(".advance").click();
  await page.locator(".options").waitFor();
});

// Public links keep their source address and expose only article text to the model.
test("a linked article keeps its citation even when AI generation fails", async (t) => {
  const page = await open(t, {
    viewport: { width: 320, height: 720 },
    isMobile: true,
    hasTouch: true,
  });
  const address = "https://paper.example.org/navigation";
  const article = "A compass helps sailors navigate in cloudy weather.";
  await page.route(address, (r) =>
    r.fulfill({
      contentType: "text/html",
      headers: { "access-control-allow-origin": "*" },
      body:
        "<nav>Profile</nav><article><p>" +
        article +
        "</p><script>throw Error()</script></article>",
    }),
  );
  let request;
  await page.route(root + "api/courses", (route) => {
    request = route.request().postDataJSON();
    return route.fulfill({ status: 503 });
  });
  await page.locator('[data-kind="url"]').tap();
  await page.locator("#url").fill(address);
  await page.locator("#start").tap();
  await page.locator(".evidence summary").tap();
  assert.deepEqual(request.passages, [article]);
  assert.ok((await page.locator(".evidence p").innerText()).includes(article));
  assert.equal(await page.locator(".evidence a").getAttribute("href"), address);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
});

// Drag, tap, keyboard and assisted play must all lead to the same ordered sentence.
test("a puzzle retains the correct prefix and resumes after reload without a duplicate star", async (t) => {
  const page = await open(t);
  const next = page.locator(".advance");
  await page.locator("#sample").click();
  await next.click();
  for (const n of ["2", "1"]) {
    await page.keyboard.press(n);
    await next.click();
    await next.click();
  }
  const tiles = sampleCourse("en").lessons[0].puzzle;
  const pick = (i) =>
    page.locator(".pieces button").filter({ hasText: tiles[i].trim() });
  await pick(0).dragTo(page.locator(".line"));
  assert.equal(await page.locator(".line button").count(), 1);
  await page.keyboard.press("Backspace");
  assert.equal(await page.locator(".line button").count(), 0);
  for (const i of [0, 2, 1, 3]) await pick(i).click();
  await next.click();
  assert.equal(await page.locator(".line button").count(), 1);
  assert.ok(await next.isDisabled());
  await page.reload();
  await page.locator(".resume").click();
  assert.equal(await page.locator(".line button").innerText(), tiles[0].trim());
  await page.locator("button.hint").click();
  assert.equal(await page.locator(".line button").count(), 2);
  await page.locator("#path button").first().click();
  await next.click();
  await finishPuzzle(page, tiles.slice(2), tiles);
  assert.equal(await page.locator("#path .passed").count(), 1);
  assert.equal(await page.locator("#path .passed b").innerText(), "★");
  assert.equal(await page.locator("#xp").innerText(), "20 XP");
});

test("a local-only Chinese lesson can be solved by touch with no model contact", async (t) => {
  const page = await open(t, {
    locale: "zh-CN",
    viewport: { width: 320, height: 740 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  const api = [];
  await page.route(root + "api/**", (route) => {
    api.push(route.request().url());
    return route.fulfill({ status: 500 });
  });
  const text = "月球的引力会影响海洋潮汐。";
  await page.locator("#file").setInputFiles({
    name: "月球.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(text),
  });
  await page.locator("#local").check();
  await page.locator("#start").tap();
  assert.equal(await page.locator(".ask").count(), 0);
  const next = page.locator(".advance");
  await next.tap();
  await page.locator(".options button").nth(1).tap();
  await next.tap();
  await next.tap();
  const pieces = page.locator(".pieces button");
  await pieces.first().waitFor();
  const length = await pieces.count();
  assert.ok(length >= 2);
  await pieces.first().tap();
  await page.locator(".line button").tap();
  for (let i = 0; i < length; i++) await page.locator("button.hint").tap();
  await next.tap();
  assert.equal(await page.locator(".line p").innerText(), text);
  assert.equal(await page.locator(".confetti").count(), 0);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await next.tap();
  await page.locator(".stats").waitFor();
  await page.locator("#exit").tap();
  await page.locator(".rematch").tap();
  await page.locator(".options").waitFor();
  assert.deepEqual(api, []);
});

for (const mobile of [false, true])
  test(
    "evidence search survives a wrong choice, restart and quiz miss on " +
      (mobile ? "touch" : "desktop"),
    async (t) => {
      const page = await open(t, {
        locale: "zh-CN",
        viewport: mobile
          ? { width: 390, height: 844 }
          : { width: 1366, height: 930 },
        hasTouch: mobile,
        isMobile: mobile,
        colorScheme: mobile ? "dark" : "light",
        reducedMotion: "reduce",
      });
      const first = "高山积雪会反射大部分到达地面的阳光。";
      const second = "积雪融化后，深色的岩石会吸收更多热量。";
      const third = "地表升温又会加快剩余积雪的融化速度。";
      await page.locator("#file").setInputFiles({
        name: "冰雪与地表温度.txt",
        mimeType: "text/plain",
        buffer: Buffer.from(first + second + third),
      });
      await page.locator("#local").check();
      await page.locator("#start").click();
      const lines = page.locator(".source-lines button");
      await lines.first().waitFor();
      assert.equal(await lines.count(), 3);
      const screenshot = async (name) => {
        await page.locator(".lesson img.tutor").evaluate((img) => img.decode());
        if (process.env.CLASSROOM_PROOF)
          await page.screenshot({
            path:
              process.env.CLASSROOM_PROOF +
              "/evidence-" +
              (mobile ? "phone" : "desktop") +
              "-" +
              name +
              ".png",
          });
      };
      await screenshot("start");
      const use = async (item) => (mobile ? item.tap() : item.click());
      await use(lines.nth(1));
      assert.ok(await lines.nth(1).isDisabled());
      assert.match(await page.locator(".hunt-note").innerText(), /再找找/);
      await use(lines.first());
      assert.equal(await page.locator(".hunt mark").innerText(), first);
      assert.equal(
        await page.locator(".hunt blockquote").innerText(),
        first + second + third,
      );
      assert.equal(await page.locator("#xp").innerText(), "0 XP");
      await page.reload();
      await use(page.locator(".resume"));
      await page.locator(".hunt.found").waitFor();
      assert.equal(await page.locator(".hunt mark").innerText(), first);
      await screenshot("found");
      await use(page.locator(".advance"));
      await use(page.locator(".options button").first());
      await use(page.locator(".advance"));
      assert.ok(await page.locator(".evidence[open] mark").isVisible());
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    },
  );
