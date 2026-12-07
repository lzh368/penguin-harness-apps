import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium } from "playwright-core";

const project = "http://localhost/api/projects/demo";
const workbench = `${project}/agents/author/workbenches/short-drama-studio`;
const entry = `${workbench}/ui/index.html`;
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==",
  "base64",
);
const ui = new URL("../workbenches/short-drama-studio/ui/", import.meta.url);
const state = {
  title: "《试镜》",
  updatedAt: "project-revision",
  genre: "悬疑",
  targetDurationSec: 6,
  scriptText: "测试剧本",
  characters: [],
  locations: [],
  shots: [
    {
      shotId: "SHOT-001",
      updatedAt: "shot-revision",
      order: 1,
      title: "开门",
      version: 1,
      durationSec: 6,
      status: "ready",
      cameraShot: "特写",
      videoPrompt: "旧提示词",
      videoSha256: "1234567890",
    },
    {
      shotId: "SHOT-002",
      order: 2,
      title: "切镜",
      version: 0,
      durationSec: 6,
      status: "pending",
      cameraShot: "自定义摇臂",
      videoSha256: "",
    },
  ],
};

async function openStudio(t, options) {
  const browser = await chromium.launch({
    channel: "chromium",
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH,
  });
  t.after(() => browser.close());
  const page = await browser.newPage(options);
  page.setDefaultTimeout(8000);
  const errors = [];
  const requests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(`${workbench}/ui/**`, (route) =>
    route.fulfill({
      path: fileURLToPath(
        new URL(new URL(route.request().url()).pathname.split("/").at(-1), ui),
      ),
    }),
  );
  await page.route(`${workbench}/sdk/workbench.js`, (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `
        export async function getChatModel() {
          return { provider: "example", modelId: "project-default", label: "DeepSeek V4.1 Flash" };
        }
        export async function chooseChatModel(current) {
          window.lastPickerModel = current;
          return window.nextModelChoice ?? null;
        }
        export async function openModelSettings() {}
      `,
    }),
  );
  let currentState = structuredClone(state);
  let chatModel = null;
  const rows = [
    {
      provider: "example",
      modelId: "project-default",
      displayName: "DeepSeek V4.1 Flash",
    },
    { provider: "example", modelId: "alternate", displayName: "创作模型示例" },
    { provider: "example", modelId: "writer", displayName: "Writer" },
  ];
  let catalog = { defaultModel: rows[0], models: rows };
  await page.route(`${project}/models`, (route) =>
    route.fulfill({ json: catalog }),
  );
  await page.route(`${project}/short-drama-media/capabilities`, (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.route(`${project}/models/tool-bindings`, (route) =>
    route.fulfill({
      json: {
        bindings: [
          {
            key: "t2i",
            package: "another-tool",
            model: { modelId: "ignore-this-binding" },
          },
          {
            key: "t2i",
            package: "@penguinharness/multimodal-tools",
            model: { provider: "example", modelId: "studio-fixture-image" },
          },
        ],
      },
    }),
  );
  await page.route(`${project}/multimodal-tools/t2i/run`, (route) => {
    assert.equal(route.request().postDataJSON().sessionId, "image-session");
    return route.fulfill({
      json: { files: [{ mimeType: "image/png", name: "first.png" }] },
    });
  });
  await page.route(
    `${project}/multimodal-tools/sessions/image-session/files/first.png`,
    (route) => route.fulfill({ contentType: "image/png", body: png }),
  );
  await page.route(`${workbench}/api/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    const path = pathname.slice(
      new URL(workbench).pathname.length + "/api".length,
    );
    requests.push([route.request().method(), path]);
    if (path === "/state") {
      return route.fulfill({
        json: {
          state: currentState,
          aiRuntime: { activeModel: chatModel },
          capabilities: {
            ffmpegAvailable: true,
            seedanceKeyConfigured: true,
            seedanceModelId: "studio-fixture-video",
          },
        },
      });
    }
    if (path === "/shots/SHOT-001" && route.request().method() === "PUT") {
      Object.assign(currentState.shots[0], route.request().postDataJSON());
      return route.fulfill({ json: { state: currentState } });
    }
    if (path === "/script/from-idea") {
      currentState.scriptConfirmed = false;
      currentState.shots[0].videoSha256 = "";
      return route.fulfill({ json: { state: currentState } });
    }
    if (path === "/script/confirm") {
      assert.equal(
        route.request().postDataJSON().scriptText,
        currentState.scriptText,
      );
      currentState.scriptConfirmed = true;
      return route.fulfill({ json: { state: currentState } });
    }
    if (path === "/ai/model") {
      const body = route.request().postDataJSON();
      chatModel = body.modelId ? body : null;
      return route.fulfill({ json: { aiRuntime: { activeModel: chatModel } } });
    }
    if (path === "/provider") {
      currentState = {
        ...currentState,
        providerConfig: { mode: route.request().postDataJSON().mode },
      };
      return route.fulfill({ json: { state: currentState } });
    }
    if (path === "/shots/SHOT-001/host-image") {
      if (route.request().method() === "POST") {
        return route.fulfill({
          json: {
            sessionId: "image-session",
            updatedAt: "shot-revision",
            projectUpdatedAt: "project-revision",
          },
        });
      }
      if (route.request().method() === "PUT") {
        const body = route.request().postDataJSON();
        assert.equal(body.updatedAt, "shot-revision");
        assert.equal(body.imageBase64, png.toString("base64"));
        currentState.shots[0].keyframeFileName = "test.png";
        return route.fulfill({ json: { state: currentState } });
      }
      return route.fulfill({ contentType: "image/png", body: png });
    }
    if (path === "/script/breakdown") {
      return route.fulfill({
        status: 422,
        json: { error: "剧本拆解暂不可用" },
      });
    }
    if (path === "/shots/SHOT-001/rerender") {
      return route.fulfill({
        status: 422,
        json: {
          error: "渲染超时",
          state: {
            ...state,
            shots: [
              { ...state.shots[0], status: "failed", lastError: "渲染超时" },
            ],
          },
        },
      });
    }
    return route.fulfill({ status: 404 });
  });
  await page.goto(entry);
  await page.getByRole("button", { name: "继续编辑" }).waitFor();
  await page.getByRole("button", { name: "《试镜》", exact: true }).waitFor();
  return {
    page,
    errors,
    requests,
    setCatalog(next) {
      catalog = next;
    },
  };
}

test("validates empty input, confirms replacement and retains a failed imported script", async (t) => {
  const { page, errors, requests } = await openStudio(t);
  await page.getByRole("button", { name: "生成剧本与分镜" }).click();
  await page.getByText("请输入短剧创意或单集剧本。").waitFor();
  assert.equal(
    requests.some(([method]) => method === "POST"),
    false,
  );

  await page.getByRole("combobox", { name: "创作方式" }).selectOption("script");
  const source = page.getByRole("textbox", { name: "导入单集剧本" });
  await source.fill("雨中，林舟打开灯塔的大门。");
  const create = page.getByRole("button", { name: "拆解剧本", exact: true });
  await create.click();
  await page.getByRole("button", { name: "取消", exact: true }).click();
  assert.equal(
    requests.some(([method]) => method === "POST"),
    false,
  );

  await create.click();
  await page.getByRole("button", { name: "替换当前剧集", exact: true }).click();
  await page.getByText(/生成失败.*剧本拆解暂不可用/).waitFor();
  assert.equal(await source.inputValue(), "雨中，林舟打开灯塔的大门。");
  assert.deepEqual(errors, []);
});

test("keeps playback reachable on touch when the selected video model needs a picture", async (t) => {
  const { page, errors, requests } = await openStudio(t, {
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  await page.getByRole("button", { name: "继续编辑" }).tap();
  assert.equal(await page.locator("#rail").isVisible(), false);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );

  await page.getByRole("button", { name: "3. 生成视频" }).tap();
  await page.getByRole("button", { name: "选择生视频模型" }).tap();
  await page.locator("#video-model-choice").selectOption("seedance");
  await page.locator("#save-video-model").tap();
  await page.getByText(/先在「分镜配图」生成图片或上传参考图/).waitFor();
  assert.equal(await page.locator("#vid-rerender-btn").isDisabled(), true);
  assert.match(
    await page.locator("#vid-preview-player").getAttribute("src"),
    /videos\/SHOT-001/,
  );
  await page.getByRole("button", { name: "放映与导出", exact: true }).tap();
  await page.getByRole("button", { name: "按顺序放映" }).tap();
  assert.match(
    await page.locator("#master-video-player").getAttribute("src"),
    /\/videos\/SHOT-001/,
  );
  await page.getByRole("button", { name: "返回编辑" }).tap();
  await page.waitForFunction(
    () => !document.querySelector("#master-video-player").hasAttribute("src"),
  );
  assert.equal(
    requests.some(([, path]) => path.startsWith("/episode/")),
    false,
  );
  assert.deepEqual(errors, []);
});

test("preserves per-shot drafts and custom framing and saves an explicitly generated host image", async (t) => {
  const { page, errors } = await openStudio(t);
  await page.getByRole("button", { name: "继续编辑" }).click();
  const prompt = page.locator("#rail-prompt-input");
  await prompt.fill("尚未保存的分镜提示词");
  await page.locator(".shot-thumb-btn").nth(1).click();
  assert.equal(
    await page.locator("#kf-camera-type-select").inputValue(),
    "自定义摇臂",
  );
  await page.locator(".shot-thumb-btn").first().click();
  assert.equal(await prompt.inputValue(), "尚未保存的分镜提示词");
  assert.equal(await page.locator("#tab-mode-keyframe").isDisabled(), true);
  await page.locator("#rail-save-shot-btn").click();
  await page.locator("#tab-mode-keyframe").click();
  await page
    .getByRole("button", { name: "生图模型 · studio-fixture-image" })
    .waitFor();
  await page.locator("#kf-regen-btn").click();
  await page.getByText(/已用 studio-fixture-image 生成/).waitFor();
  assert.match(
    await page.locator("#kf-preview-img").getAttribute("src"),
    /host-image\?h=test\.png/,
  );
  assert.deepEqual(errors, []);
});

test("opens the host chat picker directly and keeps contextual model buttons in sync", async (t) => {
  const { page, errors, requests } = await openStudio(t);
  const start = page.locator("#start-ask");
  const current = start.getByRole("button", {
    name: "选择模型：DeepSeek V4.1 Flash",
  });
  await current.click();
  assert.equal(
    await page.evaluate(() => window.lastPickerModel.modelId),
    "project-default",
  );
  assert.equal(
    requests.some(
      ([method, path]) => method === "POST" && path === "/ai/model",
    ),
    false,
  );
  assert.equal(
    await start.getByRole("button", { name: /视频模型/ }).count(),
    0,
  );
  await page.evaluate(() => {
    window.nextModelChoice = {
      provider: "example",
      modelId: "alternate",
      label: "创作模型示例",
    };
  });
  await current.click();
  await start.getByRole("button", { name: "选择模型：创作模型示例" }).waitFor();

  await page.getByRole("button", { name: "继续编辑" }).click();
  await page.getByRole("button", { name: "1. 剧本与分镜" }).click();
  await page
    .locator("#pane-script")
    .getByRole("button", { name: "选择模型：创作模型示例" })
    .waitFor();

  await page.getByRole("button", { name: "模型设置", exact: true }).click();
  const models = page.getByRole("dialog", { name: "模型设置" });
  await models
    .getByRole("button", { name: "默认模型（DeepSeek V4.1 Flash）" })
    .click();
  await models
    .getByRole("button", { name: "选择模型：DeepSeek V4.1 Flash" })
    .waitFor();
  await models.getByRole("button", { name: "完成" }).click();

  await page.getByRole("button", { name: "3. 生成视频" }).click();
  await page.getByRole("button", { name: "选择生视频模型" }).click();
  assert.equal(
    await models.getByRole("heading", { name: "剧本模型" }).isVisible(),
    false,
  );
  assert.equal(
    await models.locator("option").filter({ hasText: "MiniMax" }).count(),
    0,
  );
  await models
    .getByRole("combobox", { name: "选择生视频模型" })
    .selectOption("seedance");
  await models.getByRole("button", { name: "使用此模型" }).click();
  await page.getByRole("button", { name: "生视频模型 · Seedance" }).waitFor();
  assert.deepEqual(errors, []);
});

test("points to project model settings when no image model is selected", async (t) => {
  const { page } = await openStudio(t);
  await page.route(`${project}/models/tool-bindings`, (route) =>
    route.fulfill({
      json: {
        bindings: [
          {
            key: "t2i",
            package: "@penguinharness/multimodal-tools",
            model: null,
          },
        ],
      },
    }),
  );
  await page.getByRole("button", { name: "模型设置", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "模型设置" });
  await settings.getByText("请在项目模型设置中配置生图模型。").waitFor();
  assert.equal(
    await settings.getByRole("combobox", { name: "选择生图模型" }).isDisabled(),
    true,
  );
  assert.equal(
    await settings
      .getByRole("button", { name: "打开项目模型设置" })
      .isEnabled(),
    true,
  );
});

test("an empty project offers the chat picker and the script composer preserves its draft", async (t) => {
  const { page, errors, setCatalog } = await openStudio(t);
  setCatalog({
    models: [{ provider: "example", modelId: "writer", displayName: "Writer" }],
  });
  await page.reload();
  const start = page.locator("#start-ask");
  await start.getByRole("button", { name: "选择模型", exact: true }).click();
  assert.equal(await page.evaluate(() => window.lastPickerModel), null);
  await page.getByRole("button", { name: "继续编辑" }).click();
  if (!(await page.locator("#ask-form").isVisible()))
    await page.getByRole("button", { name: "AI 改镜", exact: true }).click();
  const rail = page.locator("#ask-form");
  await rail.getByRole("combobox").selectOption("script");
  await rail.getByRole("textbox").fill("让两人道别时少说一句");
  await page.evaluate(() => {
    window.nextModelChoice = {
      provider: "example",
      modelId: "writer",
      label: "Writer",
    };
  });
  await rail.getByRole("button", { name: "选择模型", exact: true }).click();
  await rail.getByRole("button", { name: "选择模型：Writer" }).waitFor();
  assert.equal(
    await rail.getByRole("textbox").inputValue(),
    "让两人道别时少说一句",
  );
  await rail.getByRole("combobox").selectOption("video");
  assert.equal(await rail.getByRole("button", { name: /选择模型/ }).count(), 0);
  await page.reload();
  await start.getByRole("button", { name: "选择模型：Writer" }).waitFor();
  assert.deepEqual(errors, []);
});

test("refreshes the inherited display name and submits the model shown by the composer", async (t) => {
  const { page, setCatalog } = await openStudio(t);
  const start = page.locator("#start-ask");
  await start
    .getByRole("button", { name: "选择模型：DeepSeek V4.1 Flash" })
    .waitFor();
  const ref = { provider: "other", modelId: "writer" };
  setCatalog({
    defaultModel: ref,
    models: [{ ...ref, displayName: "Writer 2" }],
  });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await start.getByRole("button", { name: "选择模型：Writer 2" }).waitFor();
  await start
    .getByRole("combobox", { name: "创作方式" })
    .selectOption("script");
  await start.getByRole("textbox").fill("林舟推开灯塔的门。");
  await start.getByRole("button", { name: "拆解剧本" }).click();
  const request = page.waitForRequest((r) =>
    r.url().endsWith("/script/breakdown"),
  );
  await page.getByRole("button", { name: "替换当前剧集" }).click();
  assert.deepEqual((await request).postDataJSON().model, {
    ...ref,
    label: "Writer 2",
  });

  await page.getByText(/生成失败/).waitFor();
  setCatalog({ defaultModel: ref, models: [{ ...ref, chatEligible: false }] });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await start.getByRole("button", { name: "选择模型", exact: true }).waitFor();
});

test("holds a saved choice until the reopened project's catalog has validated it", async (t) => {
  const { page } = await openStudio(t);
  const start = page.locator("#start-ask");
  await page.evaluate(() => {
    window.nextModelChoice = {
      provider: "example",
      modelId: "writer",
      label: "Writer",
    };
  });
  await start
    .getByRole("button", { name: "选择模型：DeepSeek V4.1 Flash" })
    .click();
  await start.getByRole("button", { name: "选择模型：Writer" }).waitFor();

  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const ref = { provider: "other", modelId: "new" };
  await page.route(`${project}/models`, async (route) => {
    await gate;
    await route.fulfill({
      json: {
        defaultModel: ref,
        models: [{ ...ref, displayName: "New writer" }],
      },
    });
  });
  await page.reload();
  await page.getByRole("button", { name: "《试镜》", exact: true }).waitFor();
  assert.equal(
    await start.getByRole("button", { name: "生成剧本与分镜" }).isDisabled(),
    true,
  );
  assert.equal(await start.getByText("Writer", { exact: true }).count(), 0);
  release();
  const current = start.getByRole("button", { name: "选择模型：New writer" });
  await current.waitFor();
  await current.click();
  assert.equal(
    await page.evaluate(() => window.lastPickerModel.modelId),
    "new",
  );
});

test("creates a draft, uploads a reference and sends its exact bytes to the selected video model", async (t) => {
  const { page, requests, errors } = await openStudio(t);
  const ref = { provider: "Penguin Go", modelId: "omni-fixture" };
  await page.route(`${project}/short-drama-media/capabilities`, (route) =>
    route.fulfill({
      json: {
        version: 1,
        videoModels: [ref],
        referenceVideoModels: [ref],
        imageModels: [],
        referenceImageModels: [],
      },
    }),
  );
  let requestBody;
  await page.route(`${project}/short-drama-media/t2v`, (route) => {
    requestBody = route.request().postDataJSON();
    return route.fulfill({
      contentType: "video/mp4",
      body: Buffer.from("video-fixture"),
    });
  });
  let savedBytes;
  await page.route(`${workbench}/api/shots/SHOT-001/host-video**`, (route) => {
    if (route.request().method() === "POST")
      return route.fulfill({
        json: { sessionId: "clip-session", token: "one-job" },
      });
    assert.equal(
      new URL(route.request().url()).searchParams.get("token"),
      "one-job",
    );
    savedBytes = route.request().postDataBuffer();
    return route.fulfill({
      json: {
        state: {
          ...state,
          scriptConfirmed: true,
          shots: [
            { ...state.shots[0], keyframeFileName: "test.png" },
            state.shots[1],
          ],
        },
      },
    });
  });
  await page.locator("#start-prompt").fill("晚归的人收到一封信");
  await page.locator("#start-create-btn").click();
  await page.getByRole("button", { name: "替换当前剧集" }).click();
  await page.locator("#pane-script").waitFor();
  assert.equal(await page.locator("#tab-mode-video").isDisabled(), true);
  assert.equal(await page.locator("#storyboard-review-list li").count(), 2);
  assert.equal(
    requests.some(
      ([, path]) => path.includes("host-image") || path.includes("host-video"),
    ),
    false,
  );
  await page.locator("#confirm-script-btn").click();
  await page.locator("#kf-empty").waitFor();
  const chooser = page.waitForEvent("filechooser");
  await page.locator("#upload-picture-btn").click();
  await (
    await chooser
  ).setFiles({ name: "reference.png", mimeType: "image/png", buffer: png });
  await page.locator("#kf-preview-img").waitFor();
  await page.locator("#kf-to-video-btn").click();
  await page.locator('[data-model-open="video"]').click();
  await page
    .locator("#video-model-choice")
    .selectOption(JSON.stringify([ref.provider, ref.modelId]));
  if (await page.locator("#save-video-model").isEnabled())
    await page.locator("#save-video-model").click();
  else await page.getByRole("button", { name: "完成" }).click();
  assert.equal(await page.locator("#video-input").inputValue(), "image");
  await page.locator("#vid-rerender-btn").click();
  await page.getByRole("button", { name: "确认生成" }).click();
  await page.getByText(/已用 omni-fixture 生成/).waitFor();
  assert.deepEqual(requestBody.model, ref);
  assert.deepEqual(requestBody.image, {
    data: png.toString("base64"),
    mimeType: "image/png",
  });
  assert.deepEqual(savedBytes, Buffer.from("video-fixture"));
  assert.deepEqual(errors, []);
});

test("keeps a dirty shot through a script edit and shows the saved picture prompt in the review", async (t) => {
  const { page } = await openStudio(t);
  await page.locator("#start-enter-editor-btn").click();
  const prompt = page.locator("#rail-prompt-input");
  await prompt.fill("夜晚的蓝灯");
  await page.locator("#script-editor-textarea").fill("修改后的正文");
  assert.equal(await page.locator("#script-sync-shots-btn").isDisabled(), true);
  assert.equal(await page.locator("#confirm-script-btn").isDisabled(), true);
  await page.locator("#rail-save-shot-btn").click();
  await page
    .locator("#storyboard-review-list")
    .getByText(/夜晚的蓝灯/)
    .waitFor();
  assert.equal(
    await page.locator("#script-editor-textarea").inputValue(),
    "修改后的正文",
  );
  assert.equal(await page.locator("#script-sync-shots-btn").isEnabled(), true);
});

test("shows the bound project model after the per-request extension becomes unavailable", async (t) => {
  const { page } = await openStudio(t);
  const other = { provider: "example", modelId: "old-image" };
  await page.route(`${project}/models/tool-bindings`, (route) =>
    route.fulfill({
      json: {
        bindings: [
          {
            key: "t2i",
            package: "@penguinharness/multimodal-tools",
            model: { provider: "example", modelId: "new-image" },
            candidates: [other],
          },
        ],
      },
    }),
  );
  await page.evaluate(
    ([key, value]) =>
      localStorage.setItem(key, JSON.stringify({ image: value })),
    [
      "short-drama-models:" + new URL(workbench).pathname,
      JSON.stringify([other.provider, other.modelId]),
    ],
  );
  await page.reload();
  await page.locator("#start-enter-editor-btn").click();
  await page.locator("#tab-mode-keyframe").click();
  await page.getByRole("button", { name: "生图模型 · new-image" }).waitFor();
});
