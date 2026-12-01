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
  genre: "悬疑",
  targetDurationSec: 6,
  scriptText: "测试剧本",
  characters: [],
  locations: [],
  shots: [
    {
      shotId: "SHOT-001",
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
          return { provider: "example", modelId: "project-default", label: "项目默认模型示例" };
        }
        export async function chooseChatModel(current) {
          window.lastPickerModel = current;
          return window.nextModelChoice ?? null;
        }
        export async function openModelSettings() {}
      `,
    }),
  );
  let currentState = state;
  let chatModel = null;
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
        return route.fulfill({
          json: {
            state: {
              ...state,
              shots: [
                { ...state.shots[0], keyframeFileName: "test.png" },
                state.shots[1],
              ],
            },
          },
        });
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
  return { page, errors, requests };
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

test("keeps the editor reachable on touch and offers retry after a failed render", async (t) => {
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

  await page.getByRole("button", { name: "2. 视频生成" }).tap();
  await page.locator("#vid-rerender-btn").tap();
  await page.getByRole("button", { name: "重试本镜视频" }).waitFor();
  await page.getByText(/渲染未完成.*可播放上一版/).waitFor();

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
  await page.getByRole("button", { name: "首帧模型 · 本地 SVG 画稿" }).click();
  const models = page.getByRole("dialog", { name: "模型设置" });
  await models.getByRole("radio", { name: /studio-fixture-image/ }).check();
  await models.getByRole("button", { name: "完成" }).click();
  await page
    .getByRole("button", { name: "首帧模型 · studio-fixture-image" })
    .waitFor();
  await page.locator("#kf-regen-btn").click();
  await page
    .getByText(/已使用 studio-fixture-image 生成 SHOT-001 首帧/)
    .waitFor();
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
    name: "剧本模型 · 项目默认模型示例",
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
  await start
    .getByRole("button", { name: "剧本模型 · 创作模型示例" })
    .waitFor();

  await page.getByRole("button", { name: "继续编辑" }).click();
  await page.getByRole("button", { name: "3. 剧本与角色锁" }).click();
  await page.getByRole("button", { name: "剧本模型 · 创作模型示例" }).waitFor();

  await page.getByRole("button", { name: "模型设置", exact: true }).click();
  const models = page.getByRole("dialog", { name: "模型设置" });
  await models.getByRole("button", { name: "使用项目默认" }).click();
  await models
    .getByRole("button", { name: "剧本模型 · 项目默认模型示例" })
    .waitFor();
  await models.getByRole("button", { name: "完成" }).click();

  await page.getByRole("button", { name: "2. 视频生成" }).click();
  await page.getByRole("button", { name: /视频模型 · 本地 FFmpeg/ }).click();
  assert.equal(
    await models.getByRole("heading", { name: "剧本模型" }).isVisible(),
    false,
  );
  const miniMax = models.getByRole("radio", {
    name: /MiniMax H3.*未配置 API 密钥/,
  });
  assert.equal(await miniMax.isDisabled(), true);
  await models
    .getByRole("radio", { name: /Seedance.*studio-fixture-video/ })
    .check();
  await models.getByRole("button", { name: "完成" }).click();
  await page.getByRole("button", { name: "视频模型 · Seedance" }).waitFor();
  assert.deepEqual(errors, []);
});
