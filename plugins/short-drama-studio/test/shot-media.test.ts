import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { WorkbenchRequest } from "@prismshadow/penguin-server/plugin";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleStudioRequest } from "../workbenches/short-drama-studio/index.ts";
import {
  createCardboardHousePreset,
  type DramaProjectState,
  type ShotItem,
} from "../workbenches/short-drama-studio/preset.ts";
import { resolveFfmpegBinary } from "../workbenches/short-drama-studio/video-engine.ts";

const ffmpeg = resolveFfmpegBinary();
const sha256 = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");

describe.skipIf(!ffmpeg)("per-shot video sources", { timeout: 30_000 }, () => {
  let dataDir: string;
  let initial: DramaProjectState;
  let portrait: Uint8Array;
  let frame: Buffer;
  const session = vi.fn(async () => ({ sessionId: "video-session" }));

  beforeEach(async () => {
    dataDir = await mkdtemp(path.join(os.tmpdir(), "shot-media-"));
    session.mockClear();
    const directory = path.join(dataDir, "videos");
    await mkdir(directory, { recursive: true });
    initial = createCardboardHousePreset();
    initial.shots = initial.shots.slice(0, 2);
    for (const [index, shot] of initial.shots.entries()) {
      const output = path.join(directory, shot.videoFileName);
      execFileSync(ffmpeg!, [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        `color=c=${index ? "blue:s=160x256" : "red:s=256x160"}:r=24:d=0.5`,
        "-an",
        "-c:v",
        "libx264",
        output,
      ]);
      const bytes = await readFile(output);
      shot.videoSha256 = sha256(bytes);
      shot.videoSizeBytes = bytes.length;
      shot.durationSec = 2;
    }
    portrait = await readFile(
      path.join(directory, initial.shots[1].videoFileName),
    );
    frame = execFileSync(ffmpeg!, [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=lime:s=640x360",
      "-frames:v",
      "1",
      "-threads",
      "1",
      "-c:v",
      "png",
      "-f",
      "image2pipe",
      "pipe:1",
    ]);
    await writeFile(path.join(dataDir, "state.json"), JSON.stringify(initial));
  });
  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    await rm(dataDir, { recursive: true, force: true });
  });

  const request = (
    method: string,
    pathname: string,
    body: unknown = {},
    extra?: Partial<WorkbenchRequest>,
  ) =>
    handleStudioRequest(
      { method, path: pathname, query: {}, headers: {}, body, ...extra },
      {
        dataPaths: () => ({ dataDir, stateDir: dataDir, cacheDir: dataDir }),
        createSession: session,
        log: () => {},
      },
    );
  const revision = (state: DramaProjectState) => ({
    updatedAt: state.shots[0].updatedAt,
    projectUpdatedAt: state.updatedAt,
  });
  const video = "/shots/SHOT-001/host-video";
  const start = (state: DramaProjectState) =>
    request("POST", video, { ...revision(state), modelId: "fixture-video" });
  const upload = (route: string, token: string, bytes: Uint8Array) =>
    request("PUT", route, null, {
      query: { token },
      headers: { "content-type": "video/mp4" },
      bytes,
    });
  async function attachFrame() {
    const response = await request("PUT", "/shots/SHOT-001/host-image", {
      ...revision(initial),
      imageBase64: frame.toString("base64"),
    });
    expect(response.status).toBe(200);
    return (response.body as { state: DramaProjectState }).state;
  }

  it("uses project media models without opening a chat session", async () => {
    const image = await request("POST", "/shots/SHOT-001/host-image", {
      needsSession: false,
    });
    expect(image.status).toBe(200);
    expect(image.body).toMatchObject(revision(initial));
    const ticket = await request("POST", video, {
      ...revision(initial),
      modelId: "video-only",
      needsSession: false,
    });
    expect(ticket.status).toBe(200);
    expect(ticket.body).toMatchObject({ token: expect.any(String) });
    expect(session).not.toHaveBeenCalled();
  });

  it("preserves the current shot when a stale editor tries to overwrite it", async () => {
    const edit = "/shots/SHOT-001";
    const first = await request("PUT", edit, {
      ...revision(initial),
      subtitleText: "新的台词",
    });
    expect(first.status).toBe(200);
    const stale = await request("PUT", edit, {
      ...revision(initial),
      subtitleText: "过期的台词",
    });
    expect(stale.status).toBe(409);
    expect(
      (stale.body as { state: DramaProjectState }).state.shots[0].subtitleText,
    ).toBe("新的台词");
  });

  it("imports a valid project MP4 once, into its original shot, retaining the previous output on failure", async () => {
    const oldPath = path.join(
      dataDir,
      "videos",
      initial.shots[0].videoFileName,
    );
    const begin = await start(initial);
    expect(begin.body).toMatchObject({ sessionId: "video-session" });
    expect(session).toHaveBeenCalledWith({ approvalMode: "deny-all" });
    const { token } = begin.body as { token: string };
    expect(
      (await upload("/shots/SHOT-002/host-video", token, portrait)).status,
    ).toBe(409);
    const before = await readdir(path.dirname(oldPath), {
      withFileTypes: true,
    }).then((files) => files.map((f) => f.name));
    expect(
      (await upload(video, token, Buffer.from("0000ftypinvalid mp4"))).status,
    ).toBe(422);
    expect(
      await readdir(path.dirname(oldPath), { withFileTypes: true }).then(
        (files) => files.map((f) => f.name),
      ),
    ).toEqual(before);
    const saved = await upload(video, token, portrait);
    expect(saved.status).toBe(200);
    const { state, shot } = saved.body as {
      state: DramaProjectState;
      shot: ShotItem;
    };
    expect(shot).toMatchObject({
      videoSha256: sha256(portrait),
      lastProvider: "project-t2v:fixture-video",
      version: 2,
    });
    expect(state.shots[1]).toEqual(initial.shots[1]);
    expect(shot.videoFileName).not.toBe(initial.shots[0].videoFileName);
    expect(sha256(await readFile(oldPath))).toBe(initial.shots[0].videoSha256);
    expect(
      await readFile(path.join(dataDir, "videos", shot.videoFileName)),
    ).toEqual(portrait);
    expect((await upload(video, token, portrait)).status).toBe(409);
    const result = await request("POST", "/episode/export");
    expect(result.status, JSON.stringify(result.body).slice(0, 400)).toBe(200);
    expect(result.body).toMatchObject({
      exportInfo: {
        shotOrder: ["SHOT-001", "SHOT-002"],
        shotHashes: { "SHOT-001": sha256(portrait) },
      },
    });
    const { exportInfo } = result.body as {
      exportInfo: { fileName: string; sha256: string };
    };
    await request("POST", "/shots/reorder", {
      shotOrder: ["SHOT-002", "SHOT-001"],
    });
    await writeFile(
      path.join(dataDir, "videos", shot.videoFileName),
      await readFile(oldPath),
    );
    const changed = await request("POST", "/episode/export");
    expect(changed.body).toMatchObject({
      error: expect.stringContaining("SHOT-001"),
    });
    expect(
      sha256(
        await readFile(path.join(dataDir, "exports", exportInfo.fileName)),
      ),
    ).toBe(exportInfo.sha256);
  });

  it("converts project WebM to a standalone MP4 before publishing the shot version", async () => {
    const webm = execFileSync(ffmpeg!, [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=red:s=160x90:r=8:d=0.5",
      "-c:v",
      "libvpx",
      "-threads",
      "1",
      "-f",
      "webm",
      "pipe:1",
    ]);
    const { token } = (await start(initial)).body as { token: string };
    const result = await request("PUT", video, null, {
      query: { token },
      headers: { "content-type": "video/webm" },
      bytes: webm,
    });
    expect(result.status).toBe(200);
    const { shot } = result.body as { shot: ShotItem };
    const movie = Buffer.from(
      await readFile(path.join(dataDir, "videos", shot.videoFileName)),
    );
    expect(movie.subarray(4, 8).toString("ascii")).toBe("ftyp");
    expect(sha256(movie)).toBe(shot.videoSha256);
    execFileSync(ffmpeg!, [
      "-v",
      "error",
      "-xerror",
      "-i",
      path.join(dataDir, "videos", shot.videoFileName),
      "-f",
      "null",
      "-",
    ]);
  });

  it("allows only one active ticket per shot revision and releases only its matching token", async () => {
    const [first, duplicate] = await Promise.all([
      start(initial),
      start(initial),
    ]);
    expect(first.status).toBe(200);
    expect(duplicate.status).toBe(409);
    expect(session).toHaveBeenCalledTimes(1);
    const { token } = first.body as { token: string };
    const release = (value: string) =>
      request("DELETE", video, null, { query: { token: value } });
    expect((await release("different-ticket")).status).toBe(409);
    expect((await start(initial)).status).toBe(409);
    expect((await upload(video, token, Buffer.from("bad output"))).status).toBe(
      422,
    );
    expect((await release(token)).body).toEqual({ released: true });
    const retry = await start(initial);
    expect(retry.status).toBe(200);
    expect(session).toHaveBeenCalledTimes(2);
    const nextToken = (retry.body as { token: string }).token;
    expect(nextToken).not.toBe(token);
    expect((await release(token)).status).toBe(409);
    expect((await upload(video, nextToken, portrait)).status).toBe(200);
  });

  it("accepts a new generation after the previous ticket expires", async () => {
    const realTime = Date.now();
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(realTime);
      const old = (await start(initial)).body as { token: string };
      vi.setSystemTime(realTime + 60 * 60 * 1000);
      expect((await start(initial)).status).toBe(200);
      expect(session).toHaveBeenCalledTimes(2);
      expect((await upload(video, old.token, portrait)).status).toBe(409);
    } finally {
      vi.useRealTimers();
    }
  });

  it("saves both pending shots across an export and the other shot’s completion", async () => {
    const secondRoute = "/shots/SHOT-002/host-video";
    const [first, second] = await Promise.all([
      start(initial),
      request("POST", secondRoute, {
        updatedAt: initial.shots[1].updatedAt,
        projectUpdatedAt: initial.updatedAt,
        modelId: "second-model",
      }),
    ]);
    expect([first.status, second.status]).toEqual([200, 200]);
    const exported = await request("POST", "/episode/export");
    expect(exported.status).toBe(200);
    const current = (exported.body as { state: DramaProjectState }).state;
    expect((await start(current)).status).toBe(409);
    const firstToken = (first.body as { token: string }).token;
    const secondToken = (second.body as { token: string }).token;
    const [one, two] = await Promise.all([
      upload(video, firstToken, portrait),
      upload(secondRoute, secondToken, portrait),
    ]);
    expect([one.status, two.status]).toEqual([200, 200]);
    const saved = (await request("GET", "/state")).body as {
      state: DramaProjectState;
    };
    expect(
      saved.state.shots.map((s) => [s.shotId, s.version, s.lastProvider]),
    ).toEqual([
      ["SHOT-001", 2, "project-t2v:fixture-video"],
      ["SHOT-002", 2, "project-t2v:second-model"],
    ]);
    expect(session).toHaveBeenCalledTimes(2);
  });

  it("rejects a ticket after reloading the same preset with matching shot timestamps and versions", async () => {
    const reset = async (current: DramaProjectState) => {
      const res = await request("POST", "/preset/reset", {
        projectUpdatedAt: current.updatedAt,
      });
      expect(res.status).toBe(200);
      return (res.body as { state: DramaProjectState }).state;
    };
    const first = await reset(initial);
    const { token } = (await start(first)).body as { token: string };
    const replaced = await reset(first);
    expect(replaced.projectId).toBe(first.projectId);
    expect(replaced.shots[0].updatedAt).toBe(first.shots[0].updatedAt);
    expect(replaced.shots[0].version).toBe(first.shots[0].version);
    expect(replaced.episodeGeneration).not.toBe(first.episodeGeneration);
    expect((await upload(video, token, portrait)).status).toBe(409);
    expect((await start(replaced)).status).toBe(200);
  });

  it("expires an in-flight host generation when its target frame changes", async () => {
    const { token } = (await start(initial)).body as { token: string };
    const edited = await attachFrame();
    expect((await upload(video, token, portrait)).status).toBe(409);
    expect((await start(initial)).status).toBe(409);
    expect(session).toHaveBeenCalledTimes(1);
    expect((await start(edited)).status).toBe(200);
    expect(session).toHaveBeenCalledTimes(2);
    expect((await request("GET", "/state")).body).toMatchObject({
      state: {
        shots: [
          {
            videoFileName: initial.shots[0].videoFileName,
            videoSha256: initial.shots[0].videoSha256,
          },
          initial.shots[1],
        ],
      },
    });
  });

  it.each(["seedance", "minimax"])(
    "sends the exact current raster as a %s first frame and preserves project settings",
    async (mode) => {
      const url = `https://media.example.test/${mode}.mp4`;
      vi.stubEnv("MINIMAX_API_KEY", "test-key");
      vi.stubEnv("ARK_API_KEY", "test-key");
      const fetchMock = vi.fn(
        async (input: URL | string, init?: RequestInit) => {
          if (String(input) === url)
            return new Response(new Uint8Array(portrait));
          if (init?.method === "POST") {
            expect(JSON.parse(String(init.body))).toMatchObject({
              ratio: "adaptive",
              content: [
                {
                  type: "text",
                  text: `${initial.shots[0].compiledPrompt}\n视角缓慢抬高`,
                },
                {
                  type: "image_url",
                  role: "first_frame",
                  image_url: {
                    url: `data:image/png;base64,${frame.toString("base64")}`,
                  },
                },
              ],
            });
            return Response.json(
              mode === "seedance"
                ? { content: { video_url: url } }
                : { task_id: "fixture" },
            );
          }
          return Response.json({
            task: { status: "succeeded", content: { url } },
          });
        },
      );
      vi.stubGlobal("fetch", fetchMock);
      const route = "/shots/SHOT-001/image-to-video";
      expect(
        (
          await request("POST", route, {
            ...revision(initial),
            confirmedProvider: mode,
          })
        ).status,
      ).toBe(400);
      const state = await attachFrame();
      expect((await request("POST", route, revision(state))).status).toBe(409);
      expect(fetchMock).not.toHaveBeenCalled();
      const result = await request("POST", route, {
        ...revision(state),
        confirmedProvider: mode,
        instruction: "视角缓慢抬高",
      });
      expect(result.status).toBe(200);
      expect(result.body).toMatchObject({
        state: { providerConfig: initial.providerConfig },
        shot: {
          keyframeFileName: state.shots[0].keyframeFileName,
          lastProvider: expect.stringMatching(`^${mode}:.*:image-to-video$`),
          videoSha256: sha256(portrait),
        },
      });
    },
  );

  it("renders the current local drawing as a motion preview without an uploaded image", async () => {
    const result = await request(
      "POST",
      "/shots/SHOT-001/image-preview",
      revision(initial),
    );
    expect(result.status, JSON.stringify(result.body).slice(0, 180)).toBe(200);
    expect(result.body).toMatchObject({
      shot: { lastProvider: "studio-ffmpeg:image-preview", version: 2 },
    });
    const files = await readdir(path.join(dataDir, "videos"), {
      withFileTypes: true,
    });
    expect(files.some((f) => f.name.endsWith(".svg"))).toBe(false);
  });

  it("animates the saved pixels locally with an external engine selected", async () => {
    await request("PUT", "/provider", { mode: "minimax" });
    const state = (await request("GET", "/state")).body as {
      state: DramaProjectState;
    };
    initial = state.state;
    const framed = await attachFrame();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await request(
      "POST",
      "/shots/SHOT-001/image-preview",
      revision(framed),
    );
    expect(result.status).toBe(200);
    const { shot, state: after } = result.body as {
      shot: ShotItem;
      state: DramaProjectState;
    };
    expect(shot.lastProvider).toBe("studio-ffmpeg:image-preview");
    expect(after.providerConfig.mode).toBe("minimax");
    const pixel = execFileSync(ffmpeg!, [
      "-v",
      "error",
      "-i",
      path.join(dataDir, "videos", shot.videoFileName),
      "-frames:v",
      "1",
      "-vf",
      "scale=1:1:flags=area",
      "-pix_fmt",
      "rgb24",
      "-f",
      "rawvideo",
      "-",
    ]);
    expect(pixel[1]).toBeGreaterThan(240);
    expect(pixel[0]).toBeLessThan(10);
    expect(pixel[2]).toBeLessThan(10);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
