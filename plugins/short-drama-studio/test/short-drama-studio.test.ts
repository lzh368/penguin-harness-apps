import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import workbench, {
  handleStudioRequest,
} from "../workbenches/short-drama-studio/index.ts";
import type { DramaProjectState } from "../workbenches/short-drama-studio/preset.ts";
import {
  compileMinimaxPayload,
  compileSeedancePayload,
  mergeEpisodeMp4,
  resolveFfmpegBinary,
} from "../workbenches/short-drama-studio/video-engine.ts";

describe("short-drama-studio workbench", { timeout: 90_000 }, () => {
  let tempDir = "";
  let logs: string[] = [];

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "short-drama-studio-test-"));
    logs = [];
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  const createSession = vi.fn(
    async (_options?: { model?: { provider: string; modelId: string } }) => ({
      sessionId: "sess-1",
    }),
  );

  function createMainHandler(modelOutput = "") {
    createSession.mockClear();
    const mod = workbench.modules.Workbench.create({
      use: {
        host: {
          listAgents: () => [{ agentId: "default_agent" }],
          createSession,
          run: async () => ({ sessionId: "sess-1", queued: false }),
          sessionStatus: () => "completed",
          sessionTitle: () => "short-drama",
          sessionResult: async () => ({
            status: "completed",
            text: modelOutput,
            error: null,
          }),
          subscribe: () => () => {},
          dataPaths: () => ({
            dataDir: tempDir,
            cacheDir: path.join(tempDir, "cache"),
            stateDir: path.join(tempDir, "state"),
          }),
          socketPath: (name: string) => path.join(tempDir, `${name}.sock`),
          getState: () => ({}),
          setState: async () => {},
          log: (msg: string) => logs.push(msg),
        },
      },
      effect: () => {},
    });
    return mod.api.main;
  }

  it("offers reference image upload when image generation is unavailable", async () => {
    const result = await handleStudioRequest(
      {
        method: "POST",
        path: "/shots/SHOT-001/host-image",
        query: {},
        headers: {},
        body: {},
      },
      {
        dataPaths: () => ({
          dataDir: tempDir,
          stateDir: tempDir,
          cacheDir: tempDir,
        }),
        log: () => {},
      },
    );
    expect(result.status).toBe(503);
    expect(result.body).toMatchObject({
      error: "生图模型暂不可用。可以在「分镜配图」中上传参考图。",
    });
  });

  it("initializes with the Cardboard House EP001 preset, consistency cards, and 8 playable MP4 shots", async () => {
    const main = createMainHandler();
    const res = await main.handle({
      method: "GET",
      path: "/state",
      query: {},
      headers: {},
      body: null,
    });

    expect(res.status ?? 200).toBe(200);
    const body = res.body as { state: DramaProjectState };
    expect(body.state.title).toContain("纸箱小屋");
    expect(body.state.characters).toHaveLength(2);
    expect(body.state.locations).toHaveLength(2);
    expect(body.state.shots).toHaveLength(8);

    for (const shot of body.state.shots) {
      expect(shot.version).toBe(1);
      expect(shot.status).toBe("ready");
      expect(shot.videoSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(shot.videoSizeBytes).toBeGreaterThan(50_000);
      expect(shot.compiledPrompt).toContain(shot.videoPrompt);
    }
  });

  it("injects updated character and scene consistency anchors into all shots", async () => {
    const main = createMainHandler();
    const initRes = await main.handle({
      method: "GET",
      path: "/state",
      query: {},
      headers: {},
      body: null,
    });
    const initialState = (initRes.body as { state: DramaProjectState }).state;

    const updatedCat = {
      ...initialState.characters[0],
      identityAnchors:
        "5-month-old ginger-and-white tabby kitten, wearing a tiny red knitted scarf, amber eyes",
    };

    const syncRes = await main.handle({
      method: "PUT",
      path: "/consistency",
      query: {},
      headers: {},
      body: { character: updatedCat },
    });

    const syncedState = (syncRes.body as { state: DramaProjectState }).state;
    const shot1 = syncedState.shots.find((s) => s.shotId === "SHOT-001")!;
    const shot7 = syncedState.shots.find((s) => s.shotId === "SHOT-007")!;
    expect(shot1.compiledPrompt).toContain("tiny red knitted scarf");
    expect(shot7.compiledPrompt).toContain("tiny red knitted scarf");
  });

  it("keeps the selected chat and video models when opening Cardboard House", async () => {
    const main = createMainHandler();
    const model = { provider: "fixture", modelId: "writer", label: "Writer" };
    const request = { method: "POST", query: {}, headers: {} };
    await main.handle({ ...request, path: "/ai/model", body: model });
    await main.handle({
      ...request,
      method: "PUT",
      path: "/provider",
      body: { mode: "seedance" },
    });

    const preset = await main.handle({
      ...request,
      path: "/preset/load",
      body: { presetId: "cardboard-house" },
    });
    expect(preset.status).toBe(200);
    expect(preset.body).toMatchObject({
      state: { chatModel: model, providerConfig: { mode: "seedance" } },
    });
  });

  it.skipIf(!resolveFfmpegBinary())(
    "re-renders a single shot (SHOT-007) non-destructively while keeping all other 7 shots 100% intact",
    async () => {
      const main = createMainHandler();
      const beforeRes = await main.handle({
        method: "GET",
        path: "/state",
        query: {},
        headers: {},
        body: null,
      });
      const beforeState = (beforeRes.body as { state: DramaProjectState })
        .state;
      const beforeMap = new Map(
        beforeState.shots.map((s) => [
          s.shotId,
          { version: s.version, sha256: s.videoSha256, order: s.order },
        ]),
      );

      const rerenderRes = await main.handle({
        method: "POST",
        path: "/shots/SHOT-007/rerender",
        query: {},
        headers: {},
        body: {
          videoPrompt:
            "Warm macro close-up inside the cardboard box. The dry fluffy ginger-and-white kitten curls into a glowing golden ball on the white towel, yawns softly, and falls asleep peacefully.",
          visualGrade: "warm-amber",
          motionEffect: "slow-push-in",
          subtitleText: "今夜的纸箱小屋里，只有温暖的金色梦境。",
        },
      });

      expect(rerenderRes.status ?? 200).toBe(200);
      const payload = rerenderRes.body as {
        state: DramaProjectState;
        isolationCheck: {
          targetShotId: string;
          previousVersion: number;
          newVersion: number;
          previousSha256: string;
          newSha256: string;
          untouchedShotCount: number;
          untouchedHashesVerified: boolean;
        };
      };

      expect(payload.isolationCheck.targetShotId).toBe("SHOT-007");
      expect(payload.isolationCheck.previousVersion).toBe(1);
      expect(payload.isolationCheck.newVersion).toBe(2);
      expect(payload.isolationCheck.newSha256).not.toBe(
        payload.isolationCheck.previousSha256,
      );
      expect(payload.isolationCheck.untouchedShotCount).toBe(7);
      expect(payload.isolationCheck.untouchedHashesVerified).toBe(true);

      expect(payload.state.shots[6].keyframeDataUrl).toBe(
        beforeState.shots[6].keyframeDataUrl,
      );
      for (const shot of payload.state.shots) {
        const prev = beforeMap.get(shot.shotId)!;
        if (shot.shotId === "SHOT-007") {
          expect(shot.version).toBe(2);
          expect(shot.videoSha256).not.toBe(prev.sha256);
          expect(shot.subtitleText).toBe(
            "今夜的纸箱小屋里，只有温暖的金色梦境。",
          );
        } else {
          expect(shot.version).toBe(prev.version);
          expect(shot.videoSha256).toBe(prev.sha256);
          expect(shot.order).toBe(prev.order);
        }
      }
    },
  );

  it.skipIf(!resolveFfmpegBinary())(
    "handles single-shot generation failure and recovers via retry without affecting other shots",
    async () => {
      const main = createMainHandler();
      const failRes = await main.handle({
        method: "POST",
        path: "/shots/SHOT-004/rerender",
        query: {},
        headers: {},
        body: { simulateFailure: true },
      });

      expect(failRes.status).toBe(422);
      const failBody = failRes.body as { state: DramaProjectState };
      const shot4Failed = failBody.state.shots.find(
        (s) => s.shotId === "SHOT-004",
      )!;
      expect(shot4Failed.status).toBe("failed");
      expect(shot4Failed.lastError).toBeTruthy();

      // Retry SHOT-004
      const retryRes = await main.handle({
        method: "POST",
        path: "/shots/SHOT-004/retry",
        query: {},
        headers: {},
        body: { simulateFailure: false },
      });
      expect(retryRes.status ?? 200).toBe(200);
      const retryBody = retryRes.body as { state: DramaProjectState };
      const shot4Recovered = retryBody.state.shots.find(
        (s) => s.shotId === "SHOT-004",
      )!;
      expect(shot4Recovered.status).toBe("ready");
      expect(shot4Recovered.version).toBe(2);
    },
  );

  it("merges all 8 shots in timeline order into a complete playable MP4 episode and streams with HTTP Range", async () => {
    const main = createMainHandler();
    const download = {
      method: "GET",
      path: "/episode/download",
      query: {},
      headers: {},
      body: null,
    };
    expect((await main.handle(download)).status).toBe(409);
    const compose = { ...download, method: "POST", path: "/episode/export" };
    const exportRes = await main.handle(compose);

    if (!resolveFfmpegBinary()) {
      expect(exportRes.status).toBe(500);
      expect(exportRes.body).toMatchObject({
        error: expect.stringContaining("FFmpeg"),
      });
      expect((await main.handle(download)).status).toBe(409);
      return;
    }

    expect(exportRes.status ?? 200).toBe(200);
    const exportBody = exportRes.body as {
      state: DramaProjectState;
      exportInfo: {
        fileName: string;
        sizeBytes: number;
        sha256: string;
        durationSec: number;
        shotCount: number;
        shotOrder: string[];
      };
    };

    expect(exportBody.exportInfo.fileName).toBe("episode-EP001.mp4");
    expect(exportBody.exportInfo.shotCount).toBe(8);
    expect(exportBody.exportInfo.durationSec).toBeGreaterThan(40);
    expect(exportBody.exportInfo.durationSec).toBeLessThan(42);
    const output = path.join(
      tempDir,
      "exports",
      exportBody.exportInfo.fileName,
    );
    const progress = execFileSync(
      resolveFfmpegBinary()!,
      [
        "-hide_banner",
        "-v",
        "error",
        "-xerror",
        "-progress",
        "pipe:1",
        "-i",
        output,
        "-f",
        "null",
        "-",
      ],
      { encoding: "utf8" },
    );
    expect(progress).toContain("progress=end");
    expect((await main.handle(compose)).body).toMatchObject({
      exportInfo: exportBody.exportInfo,
    });
    expect(exportBody.exportInfo.sizeBytes).toBeGreaterThan(200_000);
    expect(exportBody.exportInfo.shotOrder).toEqual([
      "SHOT-001",
      "SHOT-002",
      "SHOT-003",
      "SHOT-004",
      "SHOT-005",
      "SHOT-006",
      "SHOT-007",
      "SHOT-008",
    ]);

    // Verify HTTP Range request on exported episode MP4
    const downloadRes = await main.handle({
      method: "GET",
      path: "/episode/download",
      query: { download: "1" },
      headers: { range: "bytes=0-31" },
      body: null,
    });
    expect(downloadRes.status).toBe(206);
    expect(downloadRes.headers?.["content-type"]).toBe("video/mp4");
    const current = await main.handle({ ...download, path: "/state" });
    expect(current.body).toMatchObject({ exportInfo: exportBody.exportInfo });
    const chunks = [];
    for await (const chunk of downloadRes.stream!)
      chunks.push(Buffer.from(chunk));
    const header = Buffer.concat(chunks);
    expect(header.byteLength).toBe(32);
    expect(header.toString("ascii", 4, 8)).toBe("ftyp");

    const suffix = await main.handle({
      ...download,
      headers: { range: "bytes=-12" },
    });
    const size = exportBody.exportInfo.sizeBytes;
    expect(suffix.status).toBe(206);
    expect(suffix.headers?.["content-range"]).toBe(
      `bytes ${size - 12}-${size - 1}/${size}`,
    );
    const suffixChunks = [];
    for await (const chunk of suffix.stream!)
      suffixChunks.push(Buffer.from(chunk));
    expect(Buffer.concat(suffixChunks).byteLength).toBe(12);
  });

  it("compiles drama-skills compatible Seedance and MiniMax request payloads", async () => {
    const main = createMainHandler();
    const res = await main.handle({
      method: "GET",
      path: "/state",
      query: {},
      headers: {},
      body: null,
    });
    const state = (res.body as { state: DramaProjectState }).state;
    const shot1 = state.shots[0];

    const seedancePayload = compileSeedancePayload(shot1, state.providerConfig);
    expect(seedancePayload.model).toBe("doubao-seedance-1-0-pro-250528");
    const contentArr = seedancePayload.content as Array<{
      type: string;
      text: string;
    }>;
    expect(contentArr[0].text).toBe(shot1.compiledPrompt);
    expect(seedancePayload).toMatchObject({
      resolution: "720p",
      ratio: "16:9",
      duration: 6,
    });

    const minimaxPayload = compileMinimaxPayload(shot1, state.providerConfig);
    expect(minimaxPayload.model).toBe("MiniMax-H3");
    expect(minimaxPayload.duration).toBe(6);
  });

  it("opens the rooftop example with its own keyframes and MP4 videos", async () => {
    const main = createMainHandler();
    const initialRes = await main.handle({
      method: "GET",
      path: "/state",
      query: {},
      headers: {},
      body: null,
    });
    const catShot1Hash = (initialRes.body as { state: DramaProjectState }).state
      .shots[0].videoSha256;

    const breakdownRes = await main.handle({
      method: "POST",
      path: "/preset/load",
      query: {},
      headers: {},
      body: { presetId: "rainy-rooftop" },
    });
    expect(breakdownRes.status ?? 200).toBe(200);
    const rooftopState = (breakdownRes.body as { state: DramaProjectState })
      .state;
    expect(rooftopState.title).toContain("暴雨天台");
    expect(rooftopState.scriptConfirmed).toBe(true);
    expect(rooftopState.shots.length).toBe(6);
    expect(rooftopState.shots[0].keyframeDataUrl).toContain(
      "data:image/svg+xml;base64,",
    );
    expect(rooftopState.shots[0].videoSha256).not.toBe(catShot1Hash);
  });

  it.skipIf(!resolveFfmpegBinary())(
    "executes AI Director natural-language shot revision and re-renders only the targeted shot",
    async () => {
      const main = createMainHandler();
      const initialRes = await main.handle({
        method: "GET",
        path: "/state",
        query: {},
        headers: {},
        body: null,
      });
      const beforeState = (initialRes.body as { state: DramaProjectState })
        .state;
      const shot2Before = beforeState.shots[1];
      const shot1Before = beforeState.shots[0];

      const directorRes = await main.handle({
        method: "POST",
        path: "/ai/director",
        query: {},
        headers: {},
        body: {
          shotId: "SHOT-002",
          instruction: "把这个镜头改成特写缓慢推进，调成雨夜冷蓝电影感",
        },
      });
      expect(directorRes.status ?? 200).toBe(200);
      const afterBody = directorRes.body as {
        state: DramaProjectState;
        shot: DramaProjectState["shots"][number];
      };
      expect(afterBody.shot.shotId).toBe("SHOT-002");
      expect(afterBody.shot.version).toBe(shot2Before.version + 1);
      expect(afterBody.shot.cameraShot).toContain("特写");
      expect(afterBody.shot.visualGrade).toBe("cold-rain");
      expect(afterBody.shot.videoSha256).not.toBe(shot2Before.videoSha256);
      expect(afterBody.state.shots[0].videoSha256).toBe(
        shot1Before.videoSha256,
      );
    },
  );

  it("saves a text-only draft and blocks every media entry point until review", async () => {
    const main = createMainHandler();
    const req = { method: "POST", query: {}, headers: {} };
    const created = await main.handle({
      ...req,
      path: "/script/from-idea",
      body: { idea: "灯塔上的航行日志", shotCount: 3, model: null },
    });
    const { state } = created.body as { state: DramaProjectState };
    expect(state.scriptConfirmed).toBe(false);
    expect(state.shots).toHaveLength(3);
    expect(
      state.shots.every(
        (shot) =>
          shot.status === "pending" &&
          !shot.videoSha256 &&
          !shot.keyframeFileName &&
          !shot.keyframeDataUrl,
      ),
    ).toBe(true);
    expect(
      (await readdir(tempDir, { withFileTypes: true })).map(
        (entry) => entry.name,
      ),
    ).toEqual(["state.json"]);
    for (const [method, path] of [
      ["POST", "/shots/SHOT-001/host-image"],
      ["PUT", "/shots/SHOT-001/host-image"],
      ["POST", "/shots/SHOT-001/host-video"],
      ["PUT", "/shots/SHOT-001/host-video"],
      ["POST", "/shots/SHOT-001/reference-image"],
      ["POST", "/shots/SHOT-001/image-to-video"],
      ["POST", "/shots/SHOT-001/image-preview"],
      ["POST", "/shots/SHOT-001/generate-image"],
      ["POST", "/shots/generate-all-images"],
      ["POST", "/shots/SHOT-001/generate"],
      ["POST", "/shots/SHOT-001/retry"],
      ["POST", "/shots/SHOT-001/rerender"],
      ["POST", "/ai/director"],
      ["POST", "/episode/export"],
    ]) {
      expect(
        (
          await main.handle({
            ...req,
            method,
            path,
            body: { instruction: "调亮" },
          })
        ).status,
        path,
      ).toBe(409);
    }
    expect(createSession).not.toHaveBeenCalled();
    const shotEdit = await main.handle({
      ...req,
      method: "PUT",
      path: "/shots/SHOT-001",
      body: { cameraShot: "俯拍" },
    });
    expect(shotEdit.status).toBe(200);
    expect(
      (shotEdit.body as { shot: DramaProjectState["shots"][0] }).shot
        .keyframeDataUrl,
    ).toBeUndefined();
    const characters = await main.handle({
      ...req,
      method: "PUT",
      path: "/consistency",
      body: { characters: state.characters },
    });
    expect(
      (characters.body as { state: DramaProjectState }).state.shots[0]
        .keyframeDataUrl,
    ).toBeUndefined();
    expect(
      (await main.handle({ ...req, path: "/script/confirm", body: {} })).status,
    ).toBe(400);
    const director = await main.handle({
      ...req,
      path: "/ai/director",
      body: { stage: "script", instruction: "新增一个收尾镜头" },
    });
    expect(director.status).toBe(200);
    const draft = (director.body as { state: DramaProjectState }).state;
    expect(draft.shots).toHaveLength(4);
    expect(
      (
        await main.handle({
          ...req,
          path: "/script/confirm",
          body: { scriptText: state.scriptText },
        })
      ).status,
    ).toBe(409);
    const staleReview = await main.handle({
      ...req,
      path: "/script/confirm",
      body: { scriptText: draft.scriptText, projectUpdatedAt: state.updatedAt },
    });
    expect(staleReview.status).toBe(409);
    const confirm = await main.handle({
      ...req,
      path: "/script/confirm",
      body: { scriptText: draft.scriptText, projectUpdatedAt: draft.updatedAt },
    });
    expect(confirm.body).toMatchObject({
      state: { scriptConfirmed: true, shots: draft.shots },
    });
    const earlyExport = await main.handle({
      ...req,
      path: "/episode/export",
      body: {},
    });
    expect(earlyExport.status).toBe(409);
    expect(earlyExport.body).toMatchObject({
      error: expect.stringContaining("SHOT-001"),
    });
    expect(
      (await readdir(tempDir, { withFileTypes: true })).map(
        (entry) => entry.name,
      ),
    ).toEqual(["state.json"]);
  });

  it("preserves legacy clips when syncing an unchanged script and starts a clean draft when importing that same script", async () => {
    const main = createMainHandler();
    const req = { method: "GET", query: {}, headers: {}, body: null };
    const example = await main.handle({ ...req, path: "/state" });
    const { state } = example.body as { state: DramaProjectState };
    delete state.scriptConfirmed;
    await writeFile(path.join(tempDir, "state.json"), JSON.stringify(state));
    const sync = {
      ...req,
      method: "POST",
      path: "/script/breakdown",
      body: { scriptText: state.scriptText, model: null },
    };
    const unchanged = await main.handle(sync);
    expect(unchanged.body).toMatchObject({ state: { shots: state.shots } });
    expect(
      (
        await main.handle({
          ...req,
          method: "POST",
          path: "/shots/SHOT-001/host-image",
        })
      ).status,
    ).toBe(200);

    const imported = await main.handle({
      ...sync,
      body: { ...sync.body, newProject: true },
    });
    const draft = (imported.body as { state: DramaProjectState }).state;
    expect(draft.scriptConfirmed).toBe(false);
    expect(draft.shots).toHaveLength(state.shots.length);
    expect(
      draft.shots.every(
        (shot) =>
          shot.status === "pending" &&
          !shot.videoFileName &&
          !shot.presetAssetFile &&
          !shot.keyframeDataUrl,
      ),
    ).toBe(true);
    expect(
      (await main.handle({ ...req, path: "/videos/SHOT-001" })).status,
    ).toBe(404);
    expect(
      (
        await main.handle({
          ...req,
          method: "POST",
          path: "/script/confirm",
          body: { scriptText: draft.scriptText },
        })
      ).status,
    ).toBe(200);
    const changed = await main.handle({
      ...sync,
      body: {
        ...sync.body,
        scriptText: state.scriptText.replace(
          "它没有地方可以去",
          "它看见了一盏灯",
        ),
      },
    });
    expect(changed.body).toMatchObject({ state: { scriptConfirmed: false } });
  });

  it.skipIf(!resolveFfmpegBinary())(
    "supports the full progressive creator workflow: idea -> script revision -> keyframe generation -> video rendering",
    async () => {
      const main = createMainHandler();

      // Step 1: Generate script and storyboard from a user's creative idea
      const ideaRes = await main.handle({
        method: "POST",
        path: "/script/from-idea",
        query: {},
        headers: {},
        body: {
          idea: "深夜24小时便利店，店员小陈发现每到零点进来的女孩都在重复同一句话，直到今晚收银机吐出一张来自未来的小票",
          genre: "都市悬疑反转",
          visualStyle: "电影级 35mm 胶片质感，高对比度光影",
          shotCount: 4,
        },
      });
      expect(ideaRes.status ?? 200).toBe(200);
      const ideaState = (ideaRes.body as { state: DramaProjectState }).state;
      expect(ideaState.shots.length).toBe(4);
      expect(ideaState.scriptText).toContain("# 《");
      expect(ideaState.scriptConfirmed).toBe(false);
      expect(ideaState.shots[0].keyframeDataUrl).toBeUndefined();

      // Step 1b: Interactively revise the script to add a plot twist shot
      const reviseRes = await main.handle({
        method: "POST",
        path: "/script/revise",
        query: {},
        headers: {},
        body: {
          instruction: "在结尾增加一个意外反转镜头",
        },
      });
      expect(reviseRes.status ?? 200).toBe(200);
      const revisedState = (reviseRes.body as { state: DramaProjectState })
        .state;
      expect(revisedState.shots.length).toBe(5);
      expect(revisedState.scriptConfirmed).toBe(false);
      const confirmed = await main.handle({
        method: "POST",
        path: "/script/confirm",
        query: {},
        headers: {},
        body: { scriptText: revisedState.scriptText },
      });
      expect(confirmed.body).toMatchObject({
        state: { scriptConfirmed: true },
      });

      // Step 3: Interactively revise & regenerate the keyframe image of SHOT-001
      const kfRes = await main.handle({
        method: "POST",
        path: "/shots/SHOT-001/generate-image",
        query: {},
        headers: {},
        body: {
          cameraShot: "极特写 (ECU)",
          visualGrade: "warm-amber",
          firstFrameDesc: "极特写收银机吐出的未来小票，暖琥珀色灯光闪烁",
        },
      });
      expect(kfRes.status ?? 200).toBe(200);
      const kfBody = kfRes.body as {
        state: DramaProjectState;
        shot: DramaProjectState["shots"][number];
      };
      expect(kfBody.shot.cameraShot).toBe("极特写 (ECU)");
      expect(kfBody.shot.keyframeDataUrl).toContain(
        "data:image/svg+xml;base64,",
      );

      // Step 4: Render approved keyframe of SHOT-001 into dynamic MP4 video
      const beforeVideoSha = kfBody.shot.videoSha256;
      const renderRes = await main.handle({
        method: "POST",
        path: "/shots/SHOT-001/generate",
        query: {},
        headers: {},
        body: {
          motionEffect: "slow-push-in",
        },
      });
      expect(renderRes.status ?? 200).toBe(200);
      const renderBody = renderRes.body as { state: DramaProjectState };
      const renderedShot1 = renderBody.state.shots.find(
        (s) => s.shotId === "SHOT-001",
      )!;
      expect(renderedShot1.videoSha256).not.toBe(beforeVideoSha);
    },
  );
  it("uses local rules without opening a session when the composer has no model", async () => {
    const main = createMainHandler();
    await main.handle({
      method: "POST",
      path: "/ai/model",
      query: {},
      headers: {},
      body: { provider: "other", modelId: "other-tab" },
    });
    const invalid = await main.handle({
      method: "POST",
      path: "/script/from-idea",
      query: {},
      headers: {},
      body: { idea: "海上救援", model: { modelId: "unknown-provider" } },
    });
    expect(invalid.status).toBe(400);
    const result = await main.handle({
      method: "POST",
      path: "/script/from-idea",
      query: {},
      headers: {},
      body: { idea: "海上救援", shotCount: 3, model: null },
    });
    expect(result.status).toBe(200);
    expect(createSession).not.toHaveBeenCalled();
    expect(result.body).toMatchObject({
      aiRuntime: { taskLabel: expect.stringContaining("本地规则") },
    });
  });

  it("uses the host model's structured script to build the storyboard", async () => {
    const modelOutput = [
      "# 《海潮灯塔》 EP001 《归航》",
      "【人物设定】",
      "- 林舟：年轻领航员，蓝色防水外套，短卷发",
      "【场景设定】",
      "- 灯塔外廊：海风与暖色灯光",
      "### SC001 点灯 (时长: 3s | 场景: 灯塔外廊)",
      "角色：林舟",
      "景别：远景",
      "运镜：横移",
      "动作：林舟沿外廊走向塔顶。",
      "### SC002 归航 (时长: 3s | 场景: 灯塔外廊)",
      "特写，林舟转动红色铜柄。",
      "### SC003 搭救 (时长: 3s | 场景: 灯塔外廊)",
      "中景，林舟用灯光为小船指路。",
    ].join("\n");
    const main = createMainHandler(modelOutput);
    const model = {
      provider: "example",
      modelId: "writer",
      label: "Example Writer",
    };
    const otherTab = {
      provider: "example",
      modelId: "another",
      label: "Another",
    };
    await main.handle({
      method: "POST",
      path: "/ai/model",
      query: {},
      headers: {},
      body: otherTab,
    });
    const result = await main.handle({
      method: "POST",
      path: "/script/from-idea",
      query: {},
      headers: {},
      body: { idea: "海上救援", shotCount: 3, model },
    });

    expect(result.status).toBe(200);
    const { state } = result.body as { state: DramaProjectState };
    expect(createSession).toHaveBeenCalledWith({
      approvalMode: "deny-all",
      model: { provider: "example", modelId: "writer" },
    });
    expect(state.chatModel).toEqual(otherTab);
    expect(result.body).toMatchObject({
      aiRuntime: { taskLabel: expect.stringContaining("Example Writer") },
    });
    expect(state.title).toContain("海潮灯塔");
    expect(state.scriptText).toBe(modelOutput);
    expect(state.characters[0].identityAnchors).toContain("蓝色防水外套");
    expect(state.shots[1].videoPrompt).toContain("红色铜柄");
    expect(state.shots[0].cameraMovement).toBe("横移");
    expect(state.shots[0].characterIds).toEqual([
      state.characters[0].characterId,
    ]);
  });
  it("appends a draft and saves cast, location, camera and actions without changing existing clips", async () => {
    const main = createMainHandler();
    const req = {
      method: "GET",
      path: "/state",
      query: {},
      headers: {},
      body: null,
    };
    const { state: before } = (await main.handle(req)).body as {
      state: DramaProjectState;
    };
    const add = await main.handle({ ...req, method: "POST", path: "/shots" });
    expect(add.status).toBe(201);
    const { state, shot } = add.body as {
      state: DramaProjectState;
      shot: DramaProjectState["shots"][number];
    };
    expect(shot).toMatchObject({
      shotId: "SHOT-009",
      status: "pending",
      videoSha256: "",
    });
    expect(state.shots.slice(0, 8)).toEqual(before.shots);
    const character = state.characters[1];
    const location = state.locations[1];
    const edit = await main.handle({
      ...req,
      method: "PUT",
      path: "/shots/SHOT-009",
      body: {
        characterIds: [character.characterId],
        locationId: location.locationId,
        cameraShot: "特写",
        cameraAngle: "俯拍",
        cameraMovement: "环绕",
        actionBeats: ["拧开灯罩", "取出钥匙"],
        videoPrompt: "灯光掠过手上的钥匙",
      },
    });
    expect(edit.status).toBe(200);
    const updated = (edit.body as { shot: typeof shot }).shot;
    expect(updated).toMatchObject({
      characterLookId: character.looks[0].lookId,
      locationViewId: location.views[0].viewId,
      cameraMovement: "环绕",
      actionBeats: ["拧开灯罩", "取出钥匙"],
    });
    expect(
      (await main.handle({ ...req, path: "/videos/SHOT-009" })).status,
    ).toBe(404);
  });

  it.skipIf(!resolveFfmpegBinary())(
    "confirms MiniMax H3 calls, preserves failed renders and composes mixed media",
    async () => {
      const ffmpeg = resolveFfmpegBinary()!;
      const portrait = path.join(tempDir, "portrait.mp4");
      execFileSync(ffmpeg, [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=c=blue:s=160x256:r=30:d=1",
        "-c:v",
        "libx264",
        "-an",
        portrait,
      ]);
      const bytes = await readFile(portrait);
      vi.stubEnv("MINIMAX_API_KEY", "synthetic-provider-key");
      let invalidDownload = false;
      const mockFetch = vi.fn(
        async (request: URL | string, options?: RequestInit) => {
          const url = new URL(request);
          if (url.pathname === "/v2/video_generation") {
            expect(JSON.parse(String(options?.body))).toMatchObject({
              model: "MiniMax-H3",
              content: [{ type: "text" }],
            });
            return Response.json({
              task_id: "mock-job",
              base_resp: { status_code: 0 },
            });
          }
          if (url.pathname === "/v2/query/video_generation/mock-job") {
            return Response.json({
              task: {
                status: "succeeded",
                content: { url: "https://media.example.test/shot.mp4" },
              },
            });
          }
          if (url.hostname === "media.example.test") {
            return new Response(
              invalidDownload ? "upstream error" : new Uint8Array(bytes),
            );
          }
          throw new Error(`Unexpected fixture request: ${url}`);
        },
      );
      vi.stubGlobal("fetch", mockFetch);
      const main = createMainHandler();
      const req = {
        method: "PUT",
        path: "/provider",
        query: {},
        headers: {},
        body: {
          mode: "minimax",
          minimaxEndpoint: "https://invalid.example.test/",
        },
      };
      expect((await main.handle(req)).status).toBe(200);
      const render = {
        ...req,
        method: "POST",
        path: "/shots/SHOT-002/rerender",
        body: {},
      };
      expect((await main.handle(render)).status).toBe(409);
      expect(mockFetch).not.toHaveBeenCalled();
      render.body = { confirmedProvider: "minimax" };
      const res = await main.handle(render);
      expect(res.status).toBe(200);
      const { state, shot } = res.body as {
        state: DramaProjectState;
        shot: DramaProjectState["shots"][number];
      };
      expect(shot.lastProvider).toBe("minimax:MiniMax-H3");
      expect(mockFetch).toHaveBeenCalledTimes(3);
      invalidDownload = true;
      const failed = await main.handle(render);
      expect(failed.status).toBe(422);
      expect(failed.body).toMatchObject({
        shot: {
          videoFileName: shot.videoFileName,
          videoSha256: shot.videoSha256,
          status: "failed",
        },
      });

      const output = path.join(tempDir, "mixed.mp4");
      const result = await mergeEpisodeMp4({
        orderedShots: state.shots.slice(0, 2),
        videosDir: path.join(tempDir, "videos"),
        outputFilePath: output,
      });
      expect(result.durationSec).toBeGreaterThan(6);
      expect(result.durationSec).toBeLessThan(6.5);
      expect(result.shotHashes).toEqual({
        "SHOT-001": state.shots[0].videoSha256,
        "SHOT-002": shot.videoSha256,
      });
      const decode = execFileSync(
        ffmpeg,
        [
          "-hide_banner",
          "-v",
          "error",
          "-xerror",
          "-progress",
          "pipe:1",
          "-i",
          output,
          "-map",
          "0:v",
          "-map",
          "0:a",
          "-f",
          "null",
          "-",
        ],
        { encoding: "utf8" },
      );
      expect(decode).toContain("progress=end");
    },
  );
});
