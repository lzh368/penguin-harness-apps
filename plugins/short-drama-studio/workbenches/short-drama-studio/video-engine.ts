import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import {
  appendFile,
  rename,
  mkdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import {
  DEFAULT_PROVIDER_CONFIG,
  type ProviderConfig,
  type ShotItem,
} from "./preset.js";
import {
  buildProceduralScenePpmBuffer,
  detectSceneTheme,
  generateShotKeyframeSvgDataUrl,
} from "./scene-synthesizer.js";

export { generateShotKeyframeSvgDataUrl, detectSceneTheme };

const execFileAsync = promisify(execFile);

export function resolveFfmpegBinary(): string | null {
  const executable = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
  const candidates = [
    process.env.FFMPEG_PATH,
    ...(process.env.PATH || "")
      .split(path.delimiter)
      .filter(Boolean)
      .map((dir) => path.join(dir, executable)),
  ];
  return (
    candidates.find((candidate) => candidate && existsSync(candidate)) ?? null
  );
}

export async function computeFileSha256(
  filePath: string,
): Promise<{ sha256: string; sizeBytes: number }> {
  const bytes = await readFile(filePath);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  return { sha256, sizeBytes: bytes.byteLength };
}

export function createIsoBmffFreeBox(
  tagPayload: Record<string, unknown>,
): Buffer {
  const jsonBytes = Buffer.from(JSON.stringify(tagPayload), "utf8");
  const totalLength = 8 + jsonBytes.byteLength;
  const header = Buffer.alloc(8);
  header.writeUInt32BE(totalLength, 0);
  header.write("free", 4, 4, "ascii");
  return Buffer.concat([header, jsonBytes]);
}

function videoContent(prompt: string, firstFrame?: string) {
  const text = { type: "text", text: prompt };
  return firstFrame
    ? [
        text,
        {
          type: "image_url",
          image_url: { url: firstFrame },
          role: "first_frame",
        },
      ]
    : [text];
}

export function compileSeedancePayload(
  shot: ShotItem,
  config: ProviderConfig,
  firstFrame?: string,
): Record<string, unknown> {
  return {
    model: process.env.SEEDANCE_MODEL || config.seedanceModel,
    content: videoContent(shot.compiledPrompt, firstFrame),
    resolution: config.resolution,
    ratio: firstFrame ? "adaptive" : config.aspectRatio,
    duration: Math.max(2, Math.min(12, Math.round(shot.durationSec))),
  };
}

export function compileMinimaxPayload(
  shot: ShotItem,
  config: ProviderConfig,
  firstFrame?: string,
): Record<string, unknown> {
  return {
    model: "MiniMax-H3",
    content: videoContent(shot.compiledPrompt, firstFrame),
    duration: Math.max(4, Math.min(15, Math.round(shot.durationSec))),
    resolution: config.resolution === "1080p" ? "2K" : "768P",
    ratio: firstFrame ? "adaptive" : config.aspectRatio,
  };
}

async function providerJson<T>(
  url: URL,
  apiKey: string,
  signal: AbortSignal,
  payload?: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(url, {
    method: payload ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: payload ? JSON.stringify(payload) : undefined,
    signal,
    redirect: "error",
  });
  if (!response.ok) {
    throw Object.assign(new Error(`视频服务返回 HTTP ${response.status}。`), {
      status: response.status,
    });
  }
  return (await response.json()) as T;
}

async function waitForVideo<T>(
  signal: AbortSignal,
  check: () => Promise<T | undefined>,
): Promise<T> {
  while (!signal.aborted) {
    try {
      const outcome = await check();
      if (outcome !== undefined) return outcome;
    } catch (error) {
      const status = (error as { status?: number })?.status;
      if (
        !(error instanceof TypeError) &&
        status !== 429 &&
        (status === undefined || status < 500)
      )
        throw error;
    }
    if (!signal.aborted)
      await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error("视频服务未在规定时间内完成。");
}

async function seedanceVideo(
  shot: ShotItem,
  config: ProviderConfig,
  signal: AbortSignal,
  firstFrame?: string,
) {
  const key = process.env.ARK_API_KEY;
  if (!key) throw new Error("请在服务器上配置 ARK_API_KEY。");
  const endpoint = new URL(DEFAULT_PROVIDER_CONFIG.seedanceEndpoint);
  type SeedanceJob = {
    id?: string;
    status?: string;
    content?: { video_url?: string };
    error?: { message?: string };
  };
  const payload = compileSeedancePayload(shot, config, firstFrame);
  const job = await providerJson<SeedanceJob>(endpoint, key, signal, payload);
  if (!job.id && !job.content?.video_url)
    throw new Error("Seedance 未返回任务编号。");
  const url =
    job.content?.video_url ||
    (await waitForVideo(signal, async () => {
      const task = new URL(endpoint);
      task.pathname += "/" + encodeURIComponent(job.id!);
      const result = await providerJson<SeedanceJob>(task, key, signal);
      if (["failed", "cancelled", "expired"].includes(result.status ?? "")) {
        throw new Error(
          `Seedance 任务失败：${result.error?.message || result.status}`,
        );
      }
      if (result.status === "succeeded") {
        if (!result.content?.video_url)
          throw new Error("Seedance 已完成但未返回视频。");
        return result.content.video_url;
      }
    }));
  return { url, providerUsed: `seedance:${payload.model}` };
}

async function minimaxVideo(
  shot: ShotItem,
  config: ProviderConfig,
  signal: AbortSignal,
  firstFrame?: string,
) {
  const key = process.env.MINIMAX_API_KEY;
  if (!key) throw new Error("请在服务器上配置 MINIMAX_API_KEY。");
  const endpoint = new URL(DEFAULT_PROVIDER_CONFIG.minimaxEndpoint);
  interface MiniMaxStatus {
    base_resp?: { status_code?: number; status_msg?: string };
  }
  const ensureAccepted = (result: MiniMaxStatus) => {
    if (result.base_resp?.status_code) {
      throw new Error(
        `MiniMax：${result.base_resp.status_msg || result.base_resp.status_code}`,
      );
    }
  };
  const payload = compileMinimaxPayload(shot, config, firstFrame);
  const job = await providerJson<MiniMaxStatus & { task_id?: string }>(
    endpoint,
    key,
    signal,
    payload,
  );
  ensureAccepted(job);
  if (!job.task_id) throw new Error("MiniMax 未返回任务编号。");
  const query = new URL(
    `/v2/query/video_generation/${encodeURIComponent(job.task_id)}`,
    endpoint,
  );
  const url = await waitForVideo(signal, async () => {
    const result = await providerJson<
      MiniMaxStatus & {
        task?: { status?: string; content?: { url?: string } };
      }
    >(query, key, signal);
    ensureAccepted(result);
    const task = result.task;
    if (task?.status === "failed" || task?.status === "cancelled") {
      throw new Error(`MiniMax 任务未完成（${task.status}）。`);
    }
    if (task?.status === "succeeded") {
      if (!task.content?.url)
        throw new Error("MiniMax 已完成但未返回视频文件。");
      return task.content.url;
    }
  });
  return { url, providerUsed: `minimax:${payload.model}` };
}

async function downloadRemoteVideo(
  url: string,
  outputPath: string,
  signal: AbortSignal,
) {
  if (new URL(url).protocol !== "https:")
    throw new Error("视频下载需要 HTTPS 地址。");
  const response = await fetch(url, { signal, redirect: "error" });
  if (!response.ok || !response.body)
    throw new Error(`视频下载失败（HTTP ${response.status}）。`);
  const maxBytes = 160 * 1024 * 1024;
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new Error("视频文件超过 160 MB。");
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  await writeVerifiedMp4(Buffer.concat(chunks), outputPath, signal);
}

export async function writeVerifiedMp4(
  bytes: Uint8Array,
  outputPath: string,
  signal?: AbortSignal,
) {
  if (Buffer.from(bytes.subarray(4, 8)).toString("ascii") !== "ftyp") {
    throw new Error("视频服务返回的文件不是 MP4。");
  }
  const ffmpeg = resolveFfmpegBinary();
  if (!ffmpeg) throw new Error("请安装 FFmpeg，以校验生成的视频。");
  await writeFile(outputPath, bytes);
  // Import only a self-contained movie with a decodable video track. An empty
  // track can exit successfully even under -xerror, hence the frame count.
  const { stdout } = await execFileAsync(
    ffmpeg,
    [
      "-hide_banner",
      "-v",
      "error",
      "-xerror",
      "-nostdin",
      "-progress",
      "pipe:1",
      "-protocol_whitelist",
      "file",
      "-f",
      "mov",
      "-i",
      outputPath,
      "-map",
      "0:v:0",
      "-an",
      "-f",
      "null",
      "-",
    ],
    { signal, timeout: 60_000 },
  ).catch(() => {
    throw new Error("视频服务返回的文件无法解码。");
  });
  if (!/^frame=[1-9]\d*$/m.test(stdout))
    throw new Error("视频没有可解码的画面。");
}

export async function importHostVideo(
  bytes: Uint8Array,
  mimeType: string,
  output: string,
) {
  if (mimeType === "video/mp4") {
    await writeVerifiedMp4(bytes, output);
    return;
  }
  const input = `${output}.input`;
  const ffmpeg = resolveFfmpegBinary();
  if (!ffmpeg) throw new Error("保存项目视频需要 FFmpeg。");
  try {
    await writeFile(input, bytes);
    const { stdout } = await execFileAsync(
      ffmpeg,
      [
        "-hide_banner",
        "-v",
        "error",
        "-xerror",
        "-nostdin",
        "-progress",
        "pipe:1",
        "-protocol_whitelist",
        "file",
        "-f",
        mimeType === "video/webm" ? "matroska" : "mov",
        "-i",
        input,
        "-map",
        "0:v:0",
        "-map",
        "0:a:0?",
        "-vf",
        "pad=ceil(iw/2)*2:ceil(ih/2)*2",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-movflags",
        "+faststart",
        output,
      ],
      { timeout: 120_000 },
    ).catch(() => {
      throw new Error("项目视频无法转为 MP4，请检查模型输出。");
    });
    if (!/^frame=[1-9]\d*$/m.test(stdout))
      throw new Error("项目视频没有可解码的画面。");
  } finally {
    await rm(input, { recursive: true, force: true });
  }
}

function buildFfmpegVisualFilter(shot: ShotItem): string {
  const promptLower =
    `${shot.videoPrompt} ${shot.compiledPrompt} ${shot.subtitleText}`.toLowerCase();
  const promptDigest = Buffer.from(
    createHash("sha256")
      .update(
        `${shot.shotId}:v${shot.version}:${shot.compiledPrompt}:${shot.visualGrade}:${shot.motionEffect}`,
      )
      .digest("hex"),
    "hex",
  );

  const filters: string[] = [];

  // 1. Dynamic framing / camera movement override
  const motion = shot.motionEffect;
  if (
    motion === "slow-push-in" ||
    promptLower.includes("zoom in") ||
    promptLower.includes("推进") ||
    promptLower.includes("特写")
  ) {
    filters.push("crop=iw*0.92:ih*0.92:iw*0.04:ih*0.04,scale=1280:720");
  } else if (
    motion === "gentle-pull-back" ||
    promptLower.includes("pull back") ||
    promptLower.includes("拉远")
  ) {
    filters.push("scale=1280:720");
  } else if (
    motion === "pan-right" ||
    promptLower.includes("pan") ||
    promptLower.includes("横摇")
  ) {
    filters.push("crop=iw*0.94:ih*0.94:iw*0.05:ih*0.03,scale=1280:720");
  } else if (motion === "micro-handheld") {
    filters.push("crop=iw*0.95:ih*0.95:iw*0.025:ih*0.025,scale=1280:720");
  } else {
    // Subtle deterministic framing modulation from prompt hash so every prompt revision yields distinct visual frames
    const cropRatio = 0.96 - (promptDigest[0] % 4) * 0.01;
    const offsetX = ((promptDigest[1] % 5) * 0.005).toFixed(4);
    const offsetY = ((promptDigest[2] % 5) * 0.005).toFixed(4);
    filters.push(
      `crop=iw*${cropRatio.toFixed(2)}:ih*${cropRatio.toFixed(2)}:iw*${offsetX}:ih*${offsetY},scale=1280:720`,
    );
  }

  // 2. Color grading based on shot.visualGrade or prompt keywords
  const grade = shot.visualGrade;
  if (
    grade === "warm-amber" ||
    promptLower.includes("golden") ||
    promptLower.includes("warm") ||
    promptLower.includes("暖光") ||
    promptLower.includes("琥珀") ||
    promptLower.includes("纸箱")
  ) {
    filters.push(
      "colorbalance=rs=0.08:gs=0.03:bs=-0.07:rm=0.06:gm=0.02:bm=-0.05",
    );
    filters.push("eq=contrast=1.05:brightness=0.02:saturation=1.14");
  } else if (
    grade === "cold-rain" ||
    promptLower.includes("rainstorm") ||
    promptLower.includes("cold") ||
    promptLower.includes("冷蓝")
  ) {
    filters.push("colorbalance=rs=-0.06:gs=0.01:bs=0.09:rm=-0.04:bm=0.06");
    filters.push("eq=contrast=1.08:brightness=-0.01:saturation=0.95");
  } else if (grade === "cinema-contrast") {
    filters.push("eq=contrast=1.14:brightness=-0.01:saturation=1.08");
    filters.push("vignette=PI/5");
  } else if (grade === "dream-soft") {
    filters.push("colorbalance=rs=0.05:gs=0.04:bs=0.02");
    filters.push("eq=contrast=0.97:brightness=0.04:saturation=1.10:gamma=1.06");
  } else {
    const satBoost = (1.03 + (promptDigest[3] % 10) * 0.01).toFixed(2);
    const contrastBoost = (1.02 + (promptDigest[4] % 6) * 0.01).toFixed(2);
    filters.push(`eq=contrast=${contrastBoost}:saturation=${satBoost}`);
  }

  // Keep first frame bright for thumbnails; subtle fade out at tail
  const fadeOutStart = Math.max(1, shot.durationSec - 0.35).toFixed(2);
  filters.push(`fade=t=out:st=${fadeOutStart}:d=0.30`);

  return filters.join(",");
}

export async function readPresetVideoBytes(
  presetPath: string,
): Promise<Buffer | null> {
  if (existsSync(presetPath)) {
    return Buffer.from(await readFile(presetPath));
  }
  const b64Path = `${presetPath}.b64`;
  if (existsSync(b64Path)) {
    const b64Text = new TextDecoder().decode(await readFile(b64Path));
    return Buffer.from(b64Text.trim(), "base64");
  }
  return null;
}

const MAC_CJK_FONT_CANDIDATES = [
  "/System/Library/Fonts/STHeiti Medium.ttc",
  "/System/Library/Fonts/Supplemental/Songti.ttc",
];

function resolveCjkFontPath(): string | null {
  for (const candidate of MAC_CJK_FONT_CANDIDATES) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function escapeDrawtext(text: string): string {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "")
    .replace(/%/g, "\\%")
    .replace(/\r?\n/g, " ")
    .trim();
}

export async function renderCustomSceneMp4(options: {
  shot: ShotItem;
  projectTitle?: string;
  targetVideoPath: string;
}): Promise<{
  sha256: string;
  sizeBytes: number;
  providerUsed: string;
}> {
  const { shot, projectTitle = "", targetVideoPath } = options;
  await mkdir(path.dirname(targetVideoPath), { recursive: true });

  const ffmpegBin = resolveFfmpegBinary();
  const ppmPath = `${targetVideoPath}.scene-${Date.now()}-${Math.random().toString(16).slice(2, 6)}.ppm`;
  const tempOutput = `${targetVideoPath}.tmp-${Date.now()}-${Math.random().toString(16).slice(2, 6)}.mp4`;

  if (!ffmpegBin) throw new Error("渲染本地视频需要 FFmpeg。");
  try {
    const ppmBuf = buildProceduralScenePpmBuffer(shot, projectTitle);
    await writeFile(ppmPath, ppmBuf);

    const dur = Math.max(2, Math.min(10, shot.durationSec || 5));
    const fontPath = resolveCjkFontPath();

    // Dynamic camera motion over the 1360x766 scaled canvas -> 1280x720 output
    const moveLower =
      `${shot.cameraMovement} ${shot.motionEffect}`.toLowerCase();
    let cropExpr = "crop=1280:720:40-t*8:23-t*4";
    if (moveLower.includes("拉远") || moveLower.includes("pull")) {
      cropExpr = "crop=1280:720:10+t*8:6+t*4";
    } else if (moveLower.includes("横摇") || moveLower.includes("pan")) {
      cropExpr = "crop=1280:720:10+t*12:22";
    }

    const vfParts: string[] = [
      "scale=1360:766",
      cropExpr,
      "drawbox=x=0:y=0:w=1280:h=56:color=black@0.68:t=fill",
      "drawbox=x=0:y=626:w=1280:h=94:color=black@0.74:t=fill",
    ];

    if (fontPath) {
      const escapedFont = fontPath.replace(/ /g, "\\ ");
      const hudText = escapeDrawtext(
        `${shot.shotId}  |  ${shot.title || shot.sceneId}  |  ${shot.cameraShot.split("(")[0].trim()}  |  ${shot.cameraMovement.split("(")[0].trim()}`,
      );
      const subText = escapeDrawtext(
        (shot.subtitleText || shot.title || "").slice(0, 42),
      );
      vfParts.push(
        `drawtext=fontfile=${escapedFont}:text='${hudText}':fontcolor=white:fontsize=21:x=32:y=18`,
      );
      if (subText) {
        vfParts.push(
          `drawtext=fontfile=${escapedFont}:text='${subText}':fontcolor=#fef08a:fontsize=28:x=(w-text_w)/2:y=658`,
        );
      }
    }

    const fadeOutStart = Math.max(0.8, dur - 0.35).toFixed(2);
    vfParts.push(`fade=t=in:st=0:d=0.25,fade=t=out:st=${fadeOutStart}:d=0.30`);

    await execFileAsync(ffmpegBin, [
      "-y",
      "-loglevel",
      "error",
      "-filter_threads",
      "1",
      "-loop",
      "1",
      "-r",
      "24",
      "-t",
      String(dur),
      "-i",
      ppmPath,
      "-f",
      "lavfi",
      "-t",
      String(dur),
      "-i",
      "anullsrc=r=32000:cl=stereo",
      "-vf",
      vfParts.join(","),
      "-c:v",
      "libx264",
      "-profile:v",
      "high",
      "-preset",
      "ultrafast",
      "-crf",
      "24",
      "-pix_fmt",
      "yuv420p",
      "-r",
      "24",
      "-c:a",
      "aac",
      "-b:a",
      "96k",
      "-ar",
      "32000",
      "-ac",
      "2",
      "-shortest",
      "-movflags",
      "+faststart",
      tempOutput,
    ]);

    const freeBox = createIsoBmffFreeBox({
      shotId: shot.shotId,
      version: shot.version,
      compiledPrompt: shot.compiledPrompt,
      visualGrade: shot.visualGrade,
      motionEffect: shot.motionEffect,
      sceneTheme: detectSceneTheme(shot, projectTitle),
      renderedAt: new Date().toISOString(),
    });
    await appendFile(tempOutput, freeBox);
    const { sha256, sizeBytes } = await computeFileSha256(tempOutput);
    await rename(tempOutput, targetVideoPath);
    return {
      sha256,
      sizeBytes,
      providerUsed: `studio-scene-synth:${detectSceneTheme(shot, projectTitle)}`,
    };
  } catch (cause) {
    throw new Error(`FFmpeg 无法渲染 ${shot.shotId} 的分镜预览。`, { cause });
  } finally {
    await rm(ppmPath, { recursive: true, force: true });
    await rm(tempOutput, { recursive: true, force: true });
  }
}

export async function renderRemoteShotVideo(options: {
  shot: ShotItem;
  providerConfig: ProviderConfig;
  targetVideoPath: string;
  firstFrame?: string;
}) {
  const { shot, providerConfig, targetVideoPath, firstFrame } = options;
  if (!resolveFfmpegBinary())
    throw new Error("请安装 FFmpeg，以校验生成的视频并导出成片。");
  const signal = AbortSignal.timeout(5 * 60 * 1000);
  const temporary = `${targetVideoPath}.${randomUUID()}.mp4`;
  try {
    const remote =
      providerConfig.mode === "seedance"
        ? await seedanceVideo(shot, providerConfig, signal, firstFrame)
        : await minimaxVideo(shot, providerConfig, signal, firstFrame);
    await downloadRemoteVideo(remote.url, temporary, signal);
    const { sha256, sizeBytes } = await computeFileSha256(temporary);
    await rename(temporary, targetVideoPath);
    return { sha256, sizeBytes, providerUsed: remote.providerUsed };
  } catch (error) {
    if (signal.aborted) throw new Error("视频服务请求已超时，请稍后重试。");
    throw error;
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

export async function renderImageMotionPreview(options: {
  shot: ShotItem;
  projectTitle: string;
  framePath?: string;
  targetVideoPath: string;
}) {
  const { shot, framePath, projectTitle, targetVideoPath } = options;
  const ffmpeg = resolveFfmpegBinary();
  if (!ffmpeg) throw new Error("制作图片运镜预览需要 FFmpeg。");
  const duration = Math.max(1, Math.min(30, Math.round(shot.durationSec)));
  const frames = duration * 24;
  const progress = `on/${frames - 1}`;
  let zoom = `1+0.1*${progress}`;
  let x = "iw/2-iw/zoom/2";
  if (
    shot.motionEffect === "pan-right" ||
    /横摇|pan/i.test(shot.cameraMovement)
  ) {
    zoom = "1.1";
    x = `(iw-iw/zoom)*${progress}`;
  } else if (
    shot.motionEffect === "gentle-pull-back" ||
    /拉远|pull/i.test(shot.cameraMovement)
  ) {
    zoom = `1.1-0.1*${progress}`;
  }
  const generatedSvgPath = `${targetVideoPath}.svg`;
  try {
    if (!framePath) {
      const svg =
        shot.keyframeDataUrl ??
        generateShotKeyframeSvgDataUrl(shot, projectTitle);
      const prefix = "data:image/svg+xml;base64,";
      if (!svg.startsWith(prefix)) throw new Error("分镜图格式无效。");
      await writeFile(
        generatedSvgPath,
        Buffer.from(svg.slice(prefix.length), "base64"),
      );
    }
    await execFileAsync(
      ffmpeg,
      [
        "-hide_banner",
        "-v",
        "error",
        "-xerror",
        "-nostdin",
        "-filter_threads",
        "1",
        "-protocol_whitelist",
        "file",
        "-f",
        "image2",
        "-pattern_type",
        "none",
        "-i",
        framePath ?? generatedSvgPath,
        "-vf",
        [
          "scale=1280:720:force_original_aspect_ratio=decrease",
          "pad=1280:720:(ow-iw)/2:(oh-ih)/2",
          "setsar=1",
          `zoompan=z='${zoom}':x='${x}':y='ih/2-ih/zoom/2':d=${frames}:s=1280x720:fps=24`,
        ].join(","),
        "-frames:v",
        String(frames),
        "-an",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-preset",
        "ultrafast",
        "-movflags",
        "+faststart",
        targetVideoPath,
      ],
      { timeout: 60_000 },
    ).catch(() => {
      throw new Error("无法读取分镜图片并制作运镜预览，请检查分镜图文件。");
    });
    return {
      ...(await computeFileSha256(targetVideoPath)),
      providerUsed: "studio-ffmpeg:image-preview",
    };
  } finally {
    if (!framePath)
      await rm(generatedSvgPath, { recursive: true, force: true });
  }
}

export async function renderShotVideoFile(options: {
  shot: ShotItem;
  providerConfig: ProviderConfig;
  sourcePresetPath: string;
  previousVideoPath?: string;
  targetVideoPath: string;
  projectTitle?: string;
  simulateFailure?: boolean;
}): Promise<{
  sha256: string;
  sizeBytes: number;
  providerUsed: string;
}> {
  const {
    shot,
    providerConfig,
    sourcePresetPath,
    previousVideoPath,
    targetVideoPath,
    projectTitle = "",
    simulateFailure,
  } = options;

  if (simulateFailure || shot.videoPrompt.includes("[FAIL_TEST]")) {
    throw new Error(
      `镜头 ${shot.shotId} 视频生成失败（模型响应超时或触发失败模拟测试）。可回到「生成视频」重试，其余分镜不受影响。`,
    );
  }

  await mkdir(path.dirname(targetVideoPath), { recursive: true });

  if (providerConfig.mode !== "studio-ffmpeg") {
    return renderRemoteShotVideo({ shot, providerConfig, targetVideoPath });
  }

  // Only use the orange-cat preset footage when the project/shot belongs to 《纸箱小屋》
  const theme = detectSceneTheme(shot, projectTitle);
  if (!shot.presetAssetFile || theme !== "cardboard-cat") {
    return renderCustomSceneMp4({
      shot,
      projectTitle,
      targetVideoPath,
    });
  }

  let resolvedInputPath = sourcePresetPath;
  if (!existsSync(resolvedInputPath)) {
    const presetBytes = await readPresetVideoBytes(sourcePresetPath);
    if (presetBytes) {
      const cacheDir = path.join(
        path.dirname(targetVideoPath),
        ".preset-cache",
      );
      await mkdir(cacheDir, { recursive: true });
      resolvedInputPath = path.join(cacheDir, path.basename(sourcePresetPath));
      if (!existsSync(resolvedInputPath)) {
        await writeFile(resolvedInputPath, presetBytes);
      }
    } else if (previousVideoPath && existsSync(previousVideoPath)) {
      resolvedInputPath = previousVideoPath;
    }
  }

  const ffmpegBin = resolveFfmpegBinary();
  const tempOutput = `${targetVideoPath}.tmp-${Date.now()}.mp4`;

  if (!ffmpegBin) throw new Error("渲染本地视频需要 FFmpeg。");
  if (!existsSync(resolvedInputPath))
    throw new Error(`找不到 ${shot.shotId} 的样片素材。`);
  try {
    const vfChain = buildFfmpegVisualFilter(shot);
    await execFileAsync(ffmpegBin, [
      "-y",
      "-loglevel",
      "error",
      "-filter_threads",
      "1",
      "-i",
      resolvedInputPath,
      "-vf",
      vfChain,
      "-c:v",
      "libx264",
      "-profile:v",
      "high",
      "-preset",
      "ultrafast",
      "-crf",
      "24",
      "-pix_fmt",
      "yuv420p",
      "-r",
      "24",
      "-c:a",
      "aac",
      "-b:a",
      "96k",
      "-ar",
      "32000",
      "-ac",
      "2",
      "-metadata",
      `title=${shot.shotId}-v${shot.version}`,
      "-metadata",
      `comment=${shot.compiledPrompt.slice(0, 180)}`,
      "-movflags",
      "+faststart",
      tempOutput,
    ]);

    // Also append a deterministic ISO-BMFF free atom with the exact shot version & compiledPrompt
    // so even identical filter parameters across rapid retries produce verifiable audit metadata.
    const freeBox = createIsoBmffFreeBox({
      shotId: shot.shotId,
      version: shot.version,
      compiledPrompt: shot.compiledPrompt,
      visualGrade: shot.visualGrade,
      motionEffect: shot.motionEffect,
      renderedAt: new Date().toISOString(),
    });
    await appendFile(tempOutput, freeBox);
    const { sha256, sizeBytes } = await computeFileSha256(tempOutput);
    await rename(tempOutput, targetVideoPath);
    return {
      sha256,
      sizeBytes,
      providerUsed: "studio-ffmpeg:h264-720p",
    };
  } catch (cause) {
    throw new Error(`FFmpeg 无法重新渲染 ${shot.shotId}。`, { cause });
  } finally {
    await rm(tempOutput, { recursive: true, force: true });
  }
}

async function normalizeClip(ffmpeg: string, input: string, output: string) {
  const quiet = ["-hide_banner", "-v", "error", "-xerror"];
  const hasAudio = await execFileAsync(ffmpeg, [
    ...quiet,
    "-i",
    input,
    "-map",
    "0:a:0",
    "-t",
    "0",
    "-f",
    "null",
    "-",
  ]).then(
    () => true,
    () => false,
  );
  const audioInput = hasAudio
    ? []
    : ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"];
  await execFileAsync(ffmpeg, [
    ...quiet,
    "-filter_threads",
    "1",
    "-i",
    input,
    ...audioInput,
    "-map",
    "0:v:0",
    "-map",
    hasAudio ? "0:a:0" : "1:a:0",
    "-vf",
    "scale=1280:720:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=24,format=yuv420p",
    "-c:v",
    "libx264",
    "-preset",
    "ultrafast",
    "-crf",
    "22",
    "-bf",
    "0",
    "-video_track_timescale",
    "12288",
    "-af",
    "aresample=async=1:first_pts=0,apad",
    // PCM keeps per-clip AAC encoder delay out of the joined timeline.
    "-c:a",
    "pcm_s16le",
    "-ar",
    "48000",
    "-ac",
    "2",
    "-shortest",
    output,
  ]);
}

export async function mergeEpisodeMp4(options: {
  orderedShots: ShotItem[];
  videosDir: string;
  outputFilePath: string;
}): Promise<{
  sha256: string;
  sizeBytes: number;
  durationSec: number;
  shotHashes: Record<string, string>;
}> {
  const { orderedShots, videosDir, outputFilePath } = options;
  if (orderedShots.length === 0) {
    throw new Error("当前没有可合成的分镜镜头。");
  }

  const ffmpegBin = resolveFfmpegBinary();
  if (!ffmpegBin) {
    throw new Error(
      "合成全集需要 FFmpeg，请将它添加到 PATH 或设置 FFMPEG_PATH。",
    );
  }

  await mkdir(path.dirname(outputFilePath), { recursive: true });
  const shotPaths: string[] = [];
  const shotHashes: Record<string, string> = {};
  for (const shot of orderedShots) {
    const filePath = path.join(videosDir, shot.videoFileName);
    if (!shot.videoSha256 || !existsSync(filePath)) {
      throw new Error(`分镜 ${shot.shotId} 缺少视频，请先渲染该镜头。`);
    }
    const { sha256 } = await computeFileSha256(filePath);
    if (sha256 !== shot.videoSha256) {
      throw new Error(
        `分镜 ${shot.shotId} 的视频文件已改变，请重新生成该镜头。`,
      );
    }
    shotPaths.push(filePath);
    shotHashes[shot.shotId] = sha256;
  }

  const temporaryBase = `${outputFilePath}.${randomUUID()}`;
  const listFilePath = `${temporaryBase}.txt`;
  const tempMergedPath = `${temporaryBase}.mp4`;
  const normalizedPaths = shotPaths.map(
    (_, index) => `${temporaryBase}-${index}.mov`,
  );
  try {
    for (const [index, input] of shotPaths.entries()) {
      try {
        await normalizeClip(ffmpegBin, input, normalizedPaths[index]);
      } catch (cause) {
        throw new Error(
          `无法合成分镜 ${orderedShots[index].shotId}，请检查该镜的视频。`,
          { cause },
        );
      }
    }
    const concatContent = normalizedPaths
      .map((filePath) => `file '${filePath.replace(/'/g, "'\\''")}'`)
      .join("\n");
    await writeFile(listFilePath, `${concatContent}\n`);
    const { stdout: progress } = await execFileAsync(ffmpegBin, [
      "-hide_banner",
      "-v",
      "error",
      "-xerror",
      "-progress",
      "pipe:1",
      "-nostats",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      listFilePath,
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-movflags",
      "+faststart",
      tempMergedPath,
    ]);
    const lastTimestamp = Array.from(
      progress.matchAll(/^out_time_us=(\d+)$/gm),
    ).at(-1);
    const durationSec = Number(lastTimestamp?.[1]) / 1_000_000;
    if (!(durationSec > 0)) throw new Error("FFmpeg 未生成可播放的成片。");

    await appendFile(
      tempMergedPath,
      createIsoBmffFreeBox({
        episodeExport: true,
        shotOrder: orderedShots.map((shot) => shot.shotId),
        shotHashes,
        exportedAt: new Date().toISOString(),
      }),
    );
    const { sha256, sizeBytes } = await computeFileSha256(tempMergedPath);
    await rename(tempMergedPath, outputFilePath);
    return { sha256, sizeBytes, durationSec, shotHashes };
  } finally {
    await Promise.all(
      [tempMergedPath, listFilePath, ...normalizedPaths].map((file) =>
        rm(file, { recursive: true, force: true }),
      ),
    );
  }
}

export async function ensurePresetShotVideosCopied(options: {
  shots: ShotItem[];
  presetAssetsDir: string;
  targetVideosDir: string;
  projectTitle?: string;
  overwrite?: boolean;
}): Promise<ShotItem[]> {
  const {
    shots,
    presetAssetsDir,
    targetVideosDir,
    projectTitle = "",
    overwrite,
  } = options;
  await mkdir(targetVideosDir, { recursive: true });

  const updated: ShotItem[] = [];
  for (const shot of shots) {
    const targetPath = path.join(targetVideosDir, shot.videoFileName);
    const fallbackPresetName =
      shot.presetAssetFile ||
      `SHOT-${String(((shot.order - 1) % 8) + 1).padStart(3, "0")}.mp4`;
    const sourcePath = path.join(presetAssetsDir, fallbackPresetName);
    const sceneTheme = detectSceneTheme(shot, projectTitle);
    const keyframeDataUrl =
      shot.keyframeDataUrl ??
      generateShotKeyframeSvgDataUrl(shot, projectTitle);

    if (overwrite || !existsSync(targetPath)) {
      if (!shot.presetAssetFile || sceneTheme !== "cardboard-cat") {
        if (!overwrite && shot.status === "pending") {
          updated.push({ ...shot, keyframeDataUrl });
          continue;
        }
        try {
          const render = await renderCustomSceneMp4({
            shot,
            projectTitle,
            targetVideoPath: targetPath,
          });
          updated.push({
            ...shot,
            keyframeDataUrl,
            status: "ready",
            lastProvider: render.providerUsed,
            videoSha256: render.sha256,
            videoSizeBytes: render.sizeBytes,
          });
        } catch (error) {
          updated.push({
            ...shot,
            keyframeDataUrl,
            status: "pending",
            lastError: error instanceof Error ? error.message : String(error),
            videoSha256: "",
            videoSizeBytes: 0,
            lastProvider: "",
          });
        }
        continue;
      } else {
        const presetBytes = await readPresetVideoBytes(sourcePath);
        if (presetBytes) {
          await writeFile(targetPath, presetBytes);
        }
      }
    }

    if (shot.status !== "pending" && existsSync(targetPath)) {
      const info = await computeFileSha256(targetPath);
      updated.push({
        ...shot,
        keyframeDataUrl,
        videoSha256: info.sha256,
        videoSizeBytes: info.sizeBytes,
      });
    } else {
      updated.push({
        ...shot,
        keyframeDataUrl,
      });
    }
  }
  return updated;
}

export async function getVideoFileStat(
  filePath: string,
): Promise<{ exists: boolean; sizeBytes: number }> {
  try {
    const s = await stat(filePath);
    return { exists: true, sizeBytes: s.size };
  } catch {
    return { exists: false, sizeBytes: 0 };
  }
}
