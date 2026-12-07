import type {
  WorkbenchHost,
  WorkbenchRequest,
  WorkbenchResponse,
} from "@prismshadow/penguin-server/plugin";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import type { AuditLogEntry, DramaProjectState, ShotItem } from "./preset.js";
import {
  computeFileSha256,
  renderImageMotionPreview,
  renderRemoteShotVideo,
  resolveFfmpegBinary,
  importHostVideo,
} from "./video-engine.js";

type Revision = { updatedAt: string; projectUpdatedAt: string };

interface HostVideoJob {
  token: string;
  episodeGeneration?: string;
  shotRevision: string;
  expiresAt: number;
  modelId: string;
}

const hostVideos = new Map<string, HostVideoJob>();
const maxHostVideoBytes = 50 * 1024 * 1024;

function failure(status: number, error: string): WorkbenchResponse {
  return { status, body: { error } };
}

function isCurrent(
  revision: Partial<Revision>,
  shot: ShotItem,
  state: DramaProjectState,
) {
  return (
    revision.updatedAt === shot.updatedAt &&
    revision.projectUpdatedAt === state.updatedAt
  );
}

// An anchor edit can change the compiled prompt without bumping the video version.
function videoRevision(shot: ShotItem) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        shot.updatedAt,
        shot.version,
        shot.compiledPrompt,
        shot.videoPrompt,
        shot.startFrameDesc,
        shot.actionBeats,
        shot.subtitleText,
        shot.durationSec,
        shot.keyframeFileName,
      ]),
    )
    .digest("hex");
}

function frameFile(dataDir: string, shot: ShotItem) {
  if (!shot.keyframeFileName) return;
  if (!/^[a-f0-9]{64}\.(png|jpg|webp)$/.test(shot.keyframeFileName)) {
    throw new Error("分镜图文件名无效。");
  }
  return path.join(dataDir, "keyframes", shot.keyframeFileName);
}

async function referenceDataUrl(file: string) {
  const bytes = await readFile(file).catch(() => {
    throw new Error("无法读取分镜图。");
  });
  const [hash, extension] = path.basename(file).split(".");
  if (hash !== createHash("sha256").update(bytes).digest("hex")) {
    throw new Error("分镜图文件已改变，请重新上传或生成。");
  }
  return `data:image/${extension === "jpg" ? "jpeg" : extension};base64,${Buffer.from(bytes).toString("base64")}`;
}

export async function handleShotMedia(options: {
  action: string;
  req: WorkbenchRequest;
  state: DramaProjectState;
  shot: ShotItem;
  dataDir: string;
  host: Partial<Pick<WorkbenchHost, "createSession">>;
  saveState: (dataDir: string, state: DramaProjectState) => Promise<void>;
  appendAudit: (
    state: DramaProjectState,
    entry: Omit<AuditLogEntry, "auditId" | "timestamp">,
  ) => void;
}): Promise<WorkbenchResponse> {
  const { action, req, shot, state, dataDir, host, saveState, appendAudit } =
    options;
  const method = req.method.toUpperCase();
  const hostVideo = action === "host-video";
  if (
    method !== "POST" &&
    !(hostVideo && (method === "PUT" || method === "DELETE"))
  )
    return failure(405, "此请求方法不可用。");
  const body = (req.body ?? {}) as Partial<Revision> & {
    modelId?: unknown;
    needsSession?: boolean;
    confirmedProvider?: unknown;
    instruction?: unknown;
  };
  const key = JSON.stringify([dataDir, shot.shotId]);
  const job = hostVideos.get(key);
  if (method === "DELETE") {
    if (!job || job.token !== req.query?.token)
      return failure(409, "此视频任务已结束或已变更。");
    hostVideos.delete(key);
    return { status: 200, body: { released: true } };
  }
  if (method === "POST" && !isCurrent(body, shot, state))
    return failure(409, "剧集或分镜已更新，请刷新后重试。");
  const activeJob =
    job &&
    job.expiresAt > Date.now() &&
    job.episodeGeneration === state.episodeGeneration &&
    job.shotRevision === videoRevision(shot);
  if (method === "PUT" && (!activeJob || job.token !== req.query?.token)) {
    return failure(409, "视频任务已过期或分镜已更新，请刷新后重试。");
  }
  if (hostVideo && method === "POST" && activeJob)
    return failure(409, "这版分镜已有视频生成任务，请等待当前任务完成。");
  if (!resolveFfmpegBinary()) return failure(503, "服务器需要安装 FFmpeg。");
  if (hostVideo && method === "POST") {
    if (body.needsSession !== false && !host.createSession)
      return failure(503, "当前项目无法创建视频生成会话。");
    if (
      typeof body.modelId !== "string" ||
      !body.modelId.trim() ||
      body.modelId.length > 512
    ) {
      return failure(400, "请选择生视频模型。");
    }
    const sessionId =
      body.needsSession === false
        ? undefined
        : (await host.createSession!({ approvalMode: "deny-all" })).sessionId;
    const token = randomUUID();
    for (const [k, pending] of hostVideos)
      if (pending.expiresAt <= Date.now()) hostVideos.delete(k);
    hostVideos.set(key, {
      token,
      expiresAt: Date.now() + 60 * 60 * 1000,
      modelId: body.modelId.trim(),
      episodeGeneration: state.episodeGeneration,
      shotRevision: videoRevision(shot),
    });
    return { status: 200, body: { sessionId, token } };
  }
  const bytes = req.bytes;
  const mimeType =
    req.headers?.["content-type"]?.split(";", 1)[0].trim().toLowerCase() ?? "";
  if (hostVideo) {
    if (!bytes?.byteLength) return failure(400, "请传入生成的视频文件。");
    if (bytes.byteLength > maxHostVideoBytes)
      return failure(413, "工作台单次保存的视频上限为 50 MiB。");
    if (!["video/mp4", "video/webm", "video/quicktime"].includes(mimeType)) {
      return failure(415, "请传入 MP4、WebM 或 MOV 格式的视频。");
    }
  }
  if (action === "image-to-video") {
    if (
      body.confirmedProvider !== "seedance" &&
      body.confirmedProvider !== "minimax"
    )
      return failure(409, "请选择并确认用于图生视频的模型。");
    if (!shot.keyframeFileName) return failure(400, "请先生成或上传分镜图。");
  }

  const videoFileName = `${shot.shotId}-${randomUUID()}.mp4`;
  const output = path.join(dataDir, "videos", videoFileName);
  await mkdir(path.dirname(output), { recursive: true });
  try {
    let media: { sha256: string; sizeBytes: number; providerUsed: string };
    let summary: string;
    if (hostVideo) {
      await importHostVideo(bytes!, mimeType, output);
      media = {
        ...(await computeFileSha256(output)),
        providerUsed: `project-t2v:${job!.modelId}`,
      };
      summary = `${shot.shotId} 的视频已由项目模型生成并保存。`;
    } else if (action === "image-preview") {
      media = await renderImageMotionPreview({
        shot,
        projectTitle: state.title,
        framePath: frameFile(dataDir, shot),
        targetVideoPath: output,
      });
      summary = `${shot.shotId} 的图片运镜预览已保存。`;
    } else {
      const mode = body.confirmedProvider as "seedance" | "minimax";
      const instruction =
        typeof body.instruction === "string" ? body.instruction.trim() : "";
      const remote = await renderRemoteShotVideo({
        shot: instruction
          ? {
              ...shot,
              compiledPrompt: `${shot.compiledPrompt}\n${instruction}`,
            }
          : shot,
        providerConfig: { ...state.providerConfig, mode },
        targetVideoPath: output,
        firstFrame: await referenceDataUrl(frameFile(dataDir, shot)!),
      });
      media = {
        ...remote,
        providerUsed: `${remote.providerUsed}:image-to-video`,
      };
      summary = `${shot.shotId} 已使用当前分镜图生成视频。`;
    }
    const updatedAt = new Date().toISOString();
    const updated: ShotItem = {
      ...shot,
      videoFileName,
      videoSha256: media.sha256,
      videoSizeBytes: media.sizeBytes,
      status: "ready",
      lastError: undefined,
      lastProvider: media.providerUsed,
      version: shot.version + 1,
      updatedAt,
    };
    state.shots[state.shots.indexOf(shot)] = updated;
    state.updatedAt = updatedAt;
    appendAudit(state, {
      action: "rerender-shot",
      targetShotId: shot.shotId,
      previousVersion: shot.version,
      newVersion: updated.version,
      previousSha256: shot.videoSha256,
      newSha256: media.sha256,
      providerUsed: media.providerUsed,
      summary,
    });
    await saveState(dataDir, state);
    hostVideos.delete(key);
    return { status: 200, body: { state, shot: updated, summary } };
  } catch (error) {
    await rm(output, { recursive: true, force: true });
    return failure(
      422,
      error instanceof Error ? error.message : "分镜视频生成失败。",
    );
  }
}
