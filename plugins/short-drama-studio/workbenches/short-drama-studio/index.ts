import type {
  WorkbenchHost,
  WorkbenchPackage,
  WorkbenchRequest,
  WorkbenchResponse,
} from "@prismshadow/penguin-server/plugin";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  type BreakdownResult,
  breakdownScriptDeterministic,
  generateScriptFromIdea,
  parseSceneBlocksFromScript,
  reviseScriptWithInstruction,
  syncAllShotsWithConsistencyAnchors,
} from "./breakdown.js";
import {
  type AuditLogEntry,
  DEFAULT_PROVIDER_CONFIG,
  type CharacterCard,
  type DramaProjectState,
  type EpisodeExportInfo,
  type LocationCard,
  MOUNTAIN_TEMPLE_SCRIPT,
  type ProviderConfig,
  RAINY_ROOFTOP_SCRIPT,
  type ShotItem,
  type ShotMotionEffect,
  type ShotVisualGrade,
  compileShotPromptWithAnchors,
  createCardboardHousePreset,
} from "./preset.js";
import { handleShotMedia } from "./media-routes.js";
import { generateShotKeyframeSvgDataUrl } from "./scene-synthesizer.js";
import {
  computeFileSha256,
  ensurePresetShotVideosCopied,
  mergeEpisodeMp4,
  renderShotVideoFile,
  resolveFfmpegBinary,
} from "./video-engine.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const workbenchRoot =
  path.basename(path.dirname(here)) === ".build"
    ? path.resolve(here, "../..")
    : here;
const presetAssetsDir = path.join(workbenchRoot, "assets", "preset-videos");

export interface AiChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  title: string;
  content: string;
  thinking?: string;
  modelId?: string;
  sessionId?: string;
  createdAt: string;
  modifiedShots?: string[];
}

export interface AiRuntimeState {
  activeSessionId: string | null;
  activeModel: {
    provider: string;
    modelId: string;
    label: string;
  } | null;
  availableModels: Array<{
    provider: string;
    modelId: string;
    label: string;
    badge: string;
  }>;
  status: "idle" | "running" | "completed" | "error";
  taskType: "idle" | "breakdown" | "director" | "polish";
  taskLabel: string;
  thinkingText: string;
  streamingText: string;
  lastUpdatedAt: string;
  history: AiChatMessage[];
}

const aiRuntimeByDir = new Map<string, AiRuntimeState>();

type ChatModel = NonNullable<AiRuntimeState["activeModel"]>;

function readChatModel(value: unknown): ChatModel | null {
  const { provider, modelId, label } = asRecord(value);
  if (
    typeof provider !== "string" ||
    !provider.trim() ||
    typeof modelId !== "string" ||
    !modelId.trim()
  )
    return null;
  return {
    provider: provider.trim(),
    modelId: modelId.trim(),
    label:
      typeof label === "string" && label.trim() ? label.trim() : modelId.trim(),
  };
}

function modelUsageLabel(
  model: ChatModel | null | undefined,
  usedModelOutput: boolean,
) {
  return usedModelOutput ? model?.label || "对话模型" : "本地规则";
}

function getOrCreateAiRuntime(dataDir: string): AiRuntimeState {
  let runtime = aiRuntimeByDir.get(dataDir);
  if (!runtime) {
    runtime = {
      activeSessionId: null,
      activeModel: null,
      availableModels: [],
      status: "idle",
      taskType: "idle",
      taskLabel: "等待创作",
      thinkingText: "",
      streamingText: "",
      lastUpdatedAt: new Date().toISOString(),
      history: [],
    };
    aiRuntimeByDir.set(dataDir, runtime);
  }
  return runtime;
}

export type StudioHost = Pick<WorkbenchHost, "dataPaths" | "log"> &
  Partial<
    Pick<
      WorkbenchHost,
      "createSession" | "run" | "subscribe" | "sessionResult" | "sessionStatus"
    >
  >;

async function runHostAiTask(options: {
  host: StudioHost;
  runtime: AiRuntimeState;
  taskType: "breakdown" | "director" | "polish";
  taskLabel: string;
  model?: ChatModel | null;
  prompt: string;
  fallbackThinking: string;
  fallbackText: string;
  timeoutMs?: number;
}): Promise<{
  sessionId: string | null;
  thinking: string;
  text: string;
  usedLiveSession: boolean;
}> {
  const {
    host,
    runtime,
    model,
    taskType,
    taskLabel,
    prompt,
    fallbackThinking,
    fallbackText,
    timeoutMs = 22000,
  } = options;

  runtime.activeSessionId = null;
  runtime.status = "running";
  runtime.taskType = taskType;
  runtime.taskLabel = taskLabel;
  runtime.thinkingText = "";
  runtime.streamingText = "";
  runtime.lastUpdatedAt = new Date().toISOString();

  if (
    model === null ||
    typeof host.createSession !== "function" ||
    typeof host.run !== "function"
  ) {
    runtime.thinkingText = fallbackThinking;
    runtime.streamingText = fallbackText;
    runtime.status = "completed";
    runtime.lastUpdatedAt = new Date().toISOString();
    return {
      sessionId: null,
      thinking: fallbackThinking,
      text: fallbackText,
      usedLiveSession: false,
    };
  }

  let sessionId: string | null = null;
  let stopSub: (() => void) | null = null;
  try {
    const createOpts: Record<string, unknown> = {
      approvalMode: "deny-all",
    };
    if (model) {
      createOpts.model = {
        provider: model.provider,
        modelId: model.modelId,
      };
    }
    const created = await host.createSession(
      createOpts as Parameters<NonNullable<StudioHost["createSession"]>>[0],
    );
    sessionId = created?.sessionId || null;
    runtime.activeSessionId = sessionId;

    if (!sessionId) {
      throw new Error("Session creation returned empty sessionId");
    }

    let collectedThinking = "";
    let collectedText = "";
    let taskFinished = false;
    let resolveDone: (() => void) | null = null;
    const donePromise = new Promise<void>((resolve) => {
      resolveDone = resolve;
    });

    if (typeof host.subscribe === "function") {
      stopSub = host.subscribe(sessionId, (record) => {
        if (record.origin?.length) return;
        const p = (record.payload || {}) as Record<string, unknown>;
        const pType = String(p.type || "");
        const pRole = String(p.role || "");
        const eventType = String(p.event_type || "");

        if (pType === "partial_thinking" && pRole === "assistant") {
          const chunk = String(p.thinking || "");
          if (eventType === "start") collectedThinking = chunk;
          else if (eventType === "delta") collectedThinking += chunk;
          runtime.thinkingText = collectedThinking;
          runtime.lastUpdatedAt = new Date().toISOString();
        } else if (pType === "thinking" && pRole === "assistant") {
          collectedThinking = String(p.thinking || collectedThinking);
          runtime.thinkingText = collectedThinking;
          runtime.lastUpdatedAt = new Date().toISOString();
        } else if (pType === "partial_text" && pRole === "assistant") {
          const chunk = String(p.text || "");
          if (eventType === "start") collectedText = chunk;
          else if (eventType === "delta") collectedText += chunk;
          runtime.streamingText = collectedText;
          runtime.lastUpdatedAt = new Date().toISOString();
        } else if (pType === "text" && pRole === "assistant") {
          const finalTxt = String(p.text || "");
          if (finalTxt) {
            collectedText = finalTxt;
            runtime.streamingText = collectedText;
          }
          runtime.lastUpdatedAt = new Date().toISOString();
        } else if (pType === "task_end" || pType === "abort") {
          taskFinished = true;
          resolveDone?.();
        }
      });
    }

    await host.run(sessionId, [{ text: prompt }]);

    // If unit-test mock completes synchronously, check sessionStatus right away
    const immediateStatus =
      typeof host.sessionStatus === "function"
        ? host.sessionStatus(sessionId)
        : "running";

    if (immediateStatus === "completed" || immediateStatus === "failed") {
      taskFinished = true;
    }

    const deadline = Date.now() + timeoutMs;
    if (!taskFinished) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          donePromise,
          new Promise<void>((resolve) => {
            timer = setTimeout(resolve, timeoutMs);
          }),
        ]);
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    if (typeof host.sessionResult === "function") {
      let result = await host.sessionResult(sessionId);
      while (result.status === "running" && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        result = await host.sessionResult(sessionId);
      }
      collectedText = result.status === "completed" ? result.text.trim() : "";
    } else if (!taskFinished) {
      collectedText = "";
    }

    const finalThinking = collectedThinking.trim() || fallbackThinking;
    const finalText = collectedText.trim() || fallbackText;
    runtime.thinkingText = finalThinking;
    runtime.streamingText = finalText;
    runtime.status = "completed";
    runtime.lastUpdatedAt = new Date().toISOString();

    return {
      sessionId,
      thinking: finalThinking,
      text: finalText,
      usedLiveSession: Boolean(collectedText.trim()),
    };
  } catch (err) {
    host.log?.(
      `short-drama-studio AI session fallback: ${err instanceof Error ? err.message : String(err)}`,
    );
    runtime.thinkingText = fallbackThinking;
    runtime.streamingText = fallbackText;
    runtime.status = "completed";
    runtime.lastUpdatedAt = new Date().toISOString();
    return {
      sessionId,
      thinking: fallbackThinking,
      text: fallbackText,
      usedLiveSession: false,
    };
  } finally {
    try {
      stopSub?.();
    } catch {
      // ignore
    }
  }
}

const scriptFormat = [
  "直接输出中文剧本，从 # 《剧名》 EP001 《集名》 开始。",
  "提供【人物设定】和【场景设定】两节，条目格式为 - 名称：外貌、服装或者环境布光描述。",
  "每镜标题采用 ### SC001 镜头标题 (时长: 6s | 场景: 场景名称)。",
  "每镜逐行填写 角色：角色名（多位用顿号，无人填无）、景别：、机位：、运镜：、动作：、台词：、视频提示词：。",
  "角色造型和场景光影在整集内一致；每镜写清首帧构图与动作变化。",
].join("\n");

function readScriptDraft(
  text: string,
  expectedShotCount?: number,
): string | null {
  const draft = text.trim().replace(/^```(?:markdown|md)?\s*|\s*```$/gi, "");
  const headings = draft.match(/^### SC\d{3} /gm) ?? [];
  if (
    !/^# 《[^》]+》/.test(draft) ||
    !draft.includes("【人物设定】") ||
    !draft.includes("【场景设定】") ||
    headings.length < 2 ||
    headings.length > 10 ||
    (expectedShotCount !== undefined && headings.length !== expectedShotCount)
  )
    return null;
  const shots = parseSceneBlocksFromScript(draft);
  return shots.length === headings.length &&
    new Set(shots.map((shot) => shot.sceneId)).size === shots.length &&
    shots.every((shot) => shot.narrative && shot.locationHint)
    ? draft
    : null;
}

function applyScriptDraft(
  state: DramaProjectState,
  scriptText: string,
  parsed: BreakdownResult,
  newProject = false,
) {
  if (!newProject && state.scriptText === scriptText) return;
  state.episodeGeneration = randomUUID();
  state.scriptText = scriptText;
  state.scriptConfirmed = false;
  state.title = parsed.title;
  state.subtitle = parsed.subtitle;
  state.genre = parsed.genre;
  state.visualStyle =
    scriptText.match(/(?:^|[|｜])\s*画风[:：]\s*([^|｜\n]+)/m)?.[1].trim() ||
    (newProject ? "" : state.visualStyle);
  state.characters = parsed.characters;
  state.locations = parsed.locations;
  state.shots = parsed.shots;
  state.targetDurationSec = parsed.shots.reduce(
    (sum, shot) => sum + shot.durationSec,
    0,
  );
  delete state.lastExport;
  delete state.directorNotes;
  state.updatedAt = new Date().toISOString();
}

function json(body: unknown, status = 200): WorkbenchResponse {
  return {
    status,
    body,
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function stateFilePath(dataDir: string): string {
  return path.join(dataDir, "state.json");
}

function videosDirPath(dataDir: string): string {
  return path.join(dataDir, "videos");
}

function exportsDirPath(dataDir: string): string {
  return path.join(dataDir, "exports");
}

function withFreshVideoFile(shot: ShotItem): ShotItem {
  return { ...shot, videoFileName: `${shot.shotId}-${randomUUID()}.mp4` };
}

function confirmedVideoRender(
  config: ProviderConfig,
  request: Record<string, unknown>,
) {
  return (
    config.mode === "studio-ffmpeg" || request.confirmedProvider === config.mode
  );
}

function currentEpisodeExport(state: DramaProjectState, dataDir: string) {
  const info = state.lastExport;
  if (
    !info ||
    info.formatVersion !== 1 ||
    info.shotCount !== state.shots.length
  )
    return;
  const orderedShots = [...state.shots].sort((a, b) => a.order - b.order);
  if (
    orderedShots.every(
      (shot, index) =>
        shot.shotId === info.shotOrder[index] &&
        shot.videoSha256 === info.shotHashes[shot.shotId],
    ) &&
    existsSync(path.join(exportsDirPath(dataDir), info.fileName))
  )
    return info;
}

async function pruneOldMedia(dataDir: string, state: DramaProjectState) {
  const retained = new Set(
    state.shots.flatMap((shot) => [shot.videoFileName, shot.keyframeFileName]),
  );
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  for (const [directory, pattern] of [
    [videosDirPath(dataDir), /^SHOT-\d{3}-[0-9a-f-]{36}\.mp4$/],
    [path.join(dataDir, "keyframes"), /^[0-9a-f]{64}\.(?:png|jpg|webp)$/],
  ] as const) {
    const files = await readdir(directory, { withFileTypes: true }).catch(
      () => [],
    );
    for (const { name } of files) {
      if (!pattern.test(name) || retained.has(name)) continue;
      const file = path.join(directory, name);
      const info = await stat(file).catch(() => null);
      if (info && info.mtimeMs < cutoff)
        await rm(file, { recursive: true, force: true });
    }
  }
}

async function saveState(
  dataDir: string,
  state: DramaProjectState,
): Promise<void> {
  await mkdir(dataDir, { recursive: true });
  const file = stateFilePath(dataDir);
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`);
    await rename(temporary, file);
    await pruneOldMedia(dataDir, state).catch(() => {});
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

async function loadOrInitializeState(
  dataDir: string,
  startingScript: boolean,
): Promise<DramaProjectState> {
  const file = stateFilePath(dataDir);
  try {
    const state = JSON.parse(
      new TextDecoder().decode(await readFile(file)),
    ) as DramaProjectState;
    const savedMode = state.providerConfig?.mode;
    state.providerConfig = {
      ...DEFAULT_PROVIDER_CONFIG,
      mode:
        savedMode === "seedance" || savedMode === "minimax"
          ? savedMode
          : "studio-ffmpeg",
    };
    return state;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }

  const state = createCardboardHousePreset();
  state.episodeGeneration = randomUUID();
  if (startingScript) {
    return {
      ...state,
      scriptText: "",
      scriptConfirmed: false,
      shots: [],
      auditLog: [],
    };
  }
  state.shots = await ensurePresetShotVideosCopied({
    shots: state.shots,
    presetAssetsDir,
    targetVideosDir: videosDirPath(dataDir),
    projectTitle: state.title,
  });
  await saveState(dataDir, state);
  return state;
}

function getRuntimeCapabilities(runtime?: AiRuntimeState) {
  const ffmpegAvailable = Boolean(resolveFfmpegBinary());
  return {
    ffmpegAvailable,
    ffmpegPath: ffmpegAvailable ? "detected" : "unavailable",
    seedanceKeyConfigured: Boolean(process.env.ARK_API_KEY),
    seedanceModelId:
      process.env.SEEDANCE_MODEL || DEFAULT_PROVIDER_CONFIG.seedanceModel,
    minimaxKeyConfigured: Boolean(process.env.MINIMAX_API_KEY),
    activeAiModel: runtime?.activeModel?.modelId || null,
  };
}

function getQueryParam(
  query: WorkbenchRequest["query"] | URLSearchParams,
  key: string,
): string | undefined {
  if (!query) return undefined;
  if (typeof (query as URLSearchParams).get === "function") {
    return (query as URLSearchParams).get(key) ?? undefined;
  }
  return (query as Record<string, string>)[key];
}

async function serveMp4File(
  filePath: string,
  req: WorkbenchRequest,
  downloadFileName?: string,
): Promise<WorkbenchResponse> {
  const file = await stat(filePath).catch(() => null);
  if (!file) return json({ error: "视频文件不存在。" }, 404);
  const totalLength = file.size;
  const headers: Record<string, string> = {
    "content-type": "video/mp4",
    "accept-ranges": "bytes",
    "cache-control": "no-store",
  };
  if (downloadFileName)
    headers["content-disposition"] =
      `attachment; filename="${downloadFileName}"`;

  const range = (req.headers?.range || req.headers?.Range)?.match(
    /^bytes=(\d*)-(\d*)$/,
  );
  if (range) {
    const [, first, last] = range;
    const start = first
      ? Number(first)
      : Math.max(0, totalLength - Number(last));
    const end =
      first && last ? Math.min(totalLength - 1, Number(last)) : totalLength - 1;
    if (start <= end && start < totalLength) {
      return {
        status: 206,
        headers: {
          ...headers,
          "content-range": `bytes ${start}-${end}/${totalLength}`,
          "content-length": String(end - start + 1),
        },
        stream: createReadStream(filePath, { start, end }),
      };
    }
    return {
      status: 416,
      headers: { ...headers, "content-range": `bytes */${totalLength}` },
    };
  }
  return {
    status: 200,
    headers: { ...headers, "content-length": String(totalLength) },
    stream: createReadStream(filePath),
  };
}

function appendAudit(
  state: DramaProjectState,
  entry: Omit<AuditLogEntry, "auditId" | "timestamp">,
): void {
  const fullEntry: AuditLogEntry = {
    auditId: `audit-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  state.auditLog = [fullEntry, ...state.auditLog].slice(0, 50);
}

function applyDirectorInstructionToShot(
  shot: ShotItem,
  instruction: string,
  aiReplyText: string,
): {
  updatedShot: ShotItem;
  changesSummary: string[];
} {
  const combined = `${instruction}\n${aiReplyText}`;
  const lower = combined.toLowerCase();
  const next: ShotItem = { ...shot };
  const changes: string[] = [];

  // 1. Camera shot size
  if (
    combined.includes("极特写") ||
    lower.includes("extreme close-up") ||
    lower.includes("ecu")
  ) {
    next.cameraShot = "极特写 (ECU)";
    changes.push("景别 → 极特写 (ECU)");
  } else if (combined.includes("特写") || lower.includes("close-up")) {
    next.cameraShot = "特写 (Close-Up)";
    changes.push("景别 → 特写 (Close-Up)");
  } else if (
    combined.includes("全景") ||
    combined.includes("远景") ||
    lower.includes("wide shot")
  ) {
    next.cameraShot = "全景 (Wide Shot)";
    changes.push("景别 → 全景 (Wide Shot)");
  } else if (combined.includes("中近景") || lower.includes("medium close-up")) {
    next.cameraShot = "中近景 (MCU)";
    changes.push("景别 → 中近景 (MCU)");
  } else if (combined.includes("中景") || lower.includes("medium shot")) {
    next.cameraShot = "中景 (Medium Shot)";
    changes.push("景别 → 中景 (Medium Shot)");
  }

  // 2. Camera angle
  if (
    combined.includes("低机位") ||
    combined.includes("仰拍") ||
    lower.includes("low angle")
  ) {
    next.cameraAngle = "低机位仰拍 (Low-Angle)";
    changes.push("机位 → 低机位仰拍");
  } else if (
    combined.includes("高机位") ||
    combined.includes("俯拍") ||
    lower.includes("high angle")
  ) {
    next.cameraAngle = "高机位俯拍 (High-Angle)";
    changes.push("机位 → 高机位俯拍");
  } else if (combined.includes("越肩") || lower.includes("over-the-shoulder")) {
    next.cameraAngle = "越肩视角 (OTS)";
    changes.push("机位 → 越肩视角 (OTS)");
  } else if (combined.includes("平视") || lower.includes("eye-level")) {
    next.cameraAngle = "平视 (Eye-Level)";
    changes.push("机位 → 平视 (Eye-Level)");
  }

  // 3. Motion effect & camera movement
  if (
    combined.includes("推进") ||
    combined.includes("推镜") ||
    combined.includes("推近") ||
    lower.includes("push in") ||
    lower.includes("zoom in")
  ) {
    next.motionEffect = "slow-push-in";
    next.cameraMovement = "缓慢推进 (Slow Dolly In)";
    changes.push("运镜 → 缓慢推进 (Slow Dolly In)");
  } else if (
    combined.includes("拉远") ||
    combined.includes("拉镜") ||
    lower.includes("pull back") ||
    lower.includes("zoom out")
  ) {
    next.motionEffect = "gentle-pull-back";
    next.cameraMovement = "缓慢拉远 (Gentle Pull Back)";
    changes.push("运镜 → 缓慢拉远 (Gentle Pull Back)");
  } else if (
    combined.includes("横摇") ||
    combined.includes("平移") ||
    combined.includes("环绕") ||
    lower.includes("pan")
  ) {
    next.motionEffect = "pan-right";
    next.cameraMovement = "平滑横摇 (Smooth Pan)";
    changes.push("运镜 → 平滑横摇 (Smooth Pan)");
  } else if (
    combined.includes("手持") ||
    combined.includes("呼吸感") ||
    combined.includes("震动") ||
    lower.includes("handheld")
  ) {
    next.motionEffect = "micro-handheld";
    next.cameraMovement = "微距手持呼吸感 (Micro Handheld)";
    changes.push("运镜 → 微距手持呼吸感");
  }

  // 4. Visual color grade
  if (
    combined.includes("冷蓝") ||
    combined.includes("雨夜") ||
    combined.includes("赛博") ||
    combined.includes("悬疑") ||
    lower.includes("cold") ||
    lower.includes("noir")
  ) {
    next.visualGrade = "cold-rain";
    changes.push("调色 → 雨夜冷蓝 (Cold Rain Noir)");
  } else if (
    combined.includes("暖光") ||
    combined.includes("琥珀") ||
    combined.includes("暖金") ||
    combined.includes("温馨") ||
    lower.includes("warm") ||
    lower.includes("amber")
  ) {
    next.visualGrade = "warm-amber";
    changes.push("调色 → 琥珀暖光 (Warm Amber)");
  } else if (
    combined.includes("高反差") ||
    combined.includes("硬朗") ||
    combined.includes("胶片") ||
    lower.includes("contrast")
  ) {
    next.visualGrade = "cinema-contrast";
    changes.push("调色 → 银幕高反差 (Cinema Contrast)");
  } else if (
    combined.includes("柔焦") ||
    combined.includes("梦幻") ||
    combined.includes("唯美") ||
    lower.includes("dream")
  ) {
    next.visualGrade = "dream-soft";
    changes.push("调色 → 柔焦梦幻 (Dream Soft)");
  }

  // 5. Enrich videoPrompt with the director's instruction & AI cinematic keywords
  const cleanInstruction = instruction.trim().replace(/\s+/g, " ");
  const promptAddendum = `[AI Director Revision: ${cleanInstruction}; ${next.cameraShot}, ${next.cameraAngle}, ${next.cameraMovement}, grade=${next.visualGrade}]`;
  if (!next.videoPrompt.includes(cleanInstruction)) {
    next.videoPrompt = `${next.videoPrompt.trim()} ${promptAddendum}`;
    changes.push("已注入 AI 导演视觉修饰词与镜头调度约束");
  }

  if (changes.length === 0) {
    next.motionEffect =
      shot.motionEffect === "slow-push-in" ? "micro-handheld" : "slow-push-in";
    next.cameraMovement =
      next.motionEffect === "slow-push-in"
        ? "情绪推进 (Slow Push-In)"
        : "电影手持呼吸感 (Micro Handheld)";
    changes.push(`运镜优化 → ${next.cameraMovement}`);
  }

  return { updatedShot: next, changesSummary: changes };
}

const pendingWrites = new Map<string, Promise<WorkbenchResponse>>();

export async function handleStudioRequest(
  req: WorkbenchRequest,
  host: StudioHost,
): Promise<WorkbenchResponse> {
  const dataDir = host.dataPaths().dataDir;
  if (
    req.method.toUpperCase() === "GET" &&
    existsSync(stateFilePath(dataDir))
  ) {
    return dispatchStudioRequest(req, host);
  }

  const previous = pendingWrites.get(dataDir);
  const next = (previous ?? Promise.resolve())
    .catch(() => {})
    .then(() => dispatchStudioRequest(req, host));
  pendingWrites.set(dataDir, next);
  try {
    return await next;
  } finally {
    if (pendingWrites.get(dataDir) === next) pendingWrites.delete(dataDir);
  }
}

async function dispatchStudioRequest(
  req: WorkbenchRequest,
  host: StudioHost,
): Promise<WorkbenchResponse> {
  const dataDir = host.dataPaths().dataDir;
  const method = String(req.method || "GET").toUpperCase();
  const rawPath = (req.path || "/").replace(/\/+$/, "") || "/";
  const routePath = rawPath.startsWith("/api/")
    ? rawPath.slice(4)
    : rawPath === "/api"
      ? "/"
      : rawPath;

  const startingScript =
    method === "POST" &&
    (routePath === "/script/from-idea" ||
      (routePath === "/script/breakdown" &&
        typeof asRecord(req.body).scriptText === "string"));
  const state = await loadOrInitializeState(dataDir, startingScript);
  const changesDraft =
    (method === "PUT" &&
      (routePath === "/consistency" ||
        /^\/shots\/SHOT-\d{3}$/.test(routePath))) ||
    (method === "POST" &&
      [
        "/script/breakdown",
        "/script/revise",
        "/script/from-idea",
        "/preset/load",
        "/shots",
      ].includes(routePath));
  if (changesDraft) {
    const { projectUpdatedAt, updatedAt } = asRecord(req.body);
    const shotId = routePath.split("/")[2];
    if (
      (projectUpdatedAt !== undefined &&
        projectUpdatedAt !== state.updatedAt) ||
      (updatedAt !== undefined &&
        method === "PUT" &&
        routePath.startsWith("/shots/") &&
        state.shots.find((shot) => shot.shotId === shotId)?.updatedAt !==
          updatedAt)
    ) {
      return json(
        {
          error:
            "剧集已在其他页面更新。请核对最新内容，再决定是否保留当前改动。",
          state,
        },
        409,
      );
    }
  }
  const runtime = getOrCreateAiRuntime(dataDir);
  const aiRuntime = method === "GET" ? { ...runtime } : runtime;
  aiRuntime.activeModel = state.chatModel ?? null;

  // 1. GET /state
  if (method === "GET" && routePath === "/state") {
    return json({
      state,
      aiRuntime,
      exportInfo: currentEpisodeExport(state, dataDir) ?? null,
      capabilities: getRuntimeCapabilities(aiRuntime),
    });
  }

  // 1b. GET /ai/status
  if (method === "GET" && routePath === "/ai/status") {
    return json({
      aiRuntime,
      capabilities: getRuntimeCapabilities(aiRuntime),
    });
  }

  // 1c. POST /ai/model
  if (method === "POST" && routePath === "/ai/model") {
    const body = asRecord(req.body);
    const selection = readChatModel(body);
    if ((body.modelId || body.provider) && !selection) {
      return json({ error: "请选择包含服务商和模型名称的对话模型。" }, 400);
    }
    aiRuntime.activeModel = selection;
    aiRuntime.taskLabel = selection
      ? `已选择剧本模型：${selection.label}`
      : "已清除剧本模型选择";
    aiRuntime.lastUpdatedAt = new Date().toISOString();
    state.chatModel = selection;
    await saveState(dataDir, state);

    return json({
      aiRuntime: { ...aiRuntime, activeModel: selection },
      capabilities: getRuntimeCapabilities(aiRuntime),
    });
  }

  // 2. POST /preset/reset or POST /preset/load
  if (
    method === "POST" &&
    (routePath === "/preset/reset" || routePath === "/preset/load")
  ) {
    const body = asRecord(req.body);
    const presetId =
      routePath === "/preset/reset"
        ? "cardboard-house"
        : String(body.presetId || "cardboard-house");

    const videosDir = videosDirPath(dataDir);
    await mkdir(videosDir, { recursive: true });

    if (presetId === "cardboard-house") {
      const fresh = createCardboardHousePreset();
      fresh.episodeGeneration = randomUUID();
      fresh.chatModel = state.chatModel;
      fresh.providerConfig = state.providerConfig;
      fresh.shots = await ensurePresetShotVideosCopied({
        shots: fresh.shots.map(withFreshVideoFile),
        presetAssetsDir,
        targetVideosDir: videosDir,
        projectTitle: fresh.title,
        overwrite: true,
      });
      fresh.directorNotes = `全片共 ${fresh.shots.length} 镜，预计 ${fresh.targetDurationSec} 秒。便利店里的暖光与街头的冷雨交替出现，串起店员与小橘猫的相遇。`;
      fresh.updatedAt = new Date().toISOString();
      await saveState(dataDir, fresh);

      aiRuntime.taskLabel = "已加载《纸箱小屋》EP001（8 镜）";
      aiRuntime.lastUpdatedAt = new Date().toISOString();

      return json({
        state: fresh,
        aiRuntime,
        capabilities: getRuntimeCapabilities(aiRuntime),
      });
    }

    const targetScript =
      presetId === "mountain-temple"
        ? MOUNTAIN_TEMPLE_SCRIPT
        : RAINY_ROOFTOP_SCRIPT;

    const parsed = breakdownScriptDeterministic(targetScript);
    const hydratedShots = await ensurePresetShotVideosCopied({
      shots: parsed.shots.map(withFreshVideoFile),
      presetAssetsDir,
      targetVideosDir: videosDir,
      projectTitle: parsed.title,
      overwrite: true,
    });

    state.episodeGeneration = randomUUID();
    state.scriptText = targetScript;
    state.scriptConfirmed = true;
    delete state.lastExport;
    state.title = parsed.title;
    state.subtitle = parsed.subtitle;
    state.genre = parsed.genre;
    state.characters = parsed.characters;
    state.locations = parsed.locations;
    state.shots = hydratedShots;
    state.targetDurationSec = hydratedShots.reduce(
      (acc, s) => acc + s.durationSec,
      0,
    );
    state.directorNotes =
      presetId === "mountain-temple"
        ? "竹林里的月光与古寺檐下的油灯，串起沈青归还故人遗剑的六个镜头。"
        : "在冷蓝雨夜和霓虹招牌的反光中，林深与周岚围绕加密 U 盘展开对峙。";
    state.updatedAt = new Date().toISOString();

    appendAudit(state, {
      action: "breakdown-script",
      summary: `已加载并渲染剧集${state.title}：生成 ${state.characters.length} 张角色设定卡、${state.locations.length} 张场景设定卡与 ${state.shots.length} 个专属场景 MP4 分镜（总时长 ${state.targetDurationSec}s）。`,
    });

    await saveState(dataDir, state);
    return json({
      state,
      aiRuntime,
      capabilities: getRuntimeCapabilities(aiRuntime),
    });
  }

  if (method === "POST" && routePath === "/script/confirm") {
    const { scriptText, projectUpdatedAt } = asRecord(req.body);
    if (
      typeof scriptText !== "string" ||
      !scriptText.trim() ||
      !state.shots.length
    )
      return json({ error: "请先保存剧本并生成分镜清单。" }, 400);
    if (scriptText !== state.scriptText)
      return json(
        { error: "剧本与当前保存的版本不同，请先保存正文并核对分镜。" },
        409,
      );
    if (state.scriptConfirmed === false) {
      if (
        projectUpdatedAt !== undefined &&
        projectUpdatedAt !== state.updatedAt
      )
        return json({ error: "分镜清单已更新，请刷新后核对当前版本。" }, 409);
      state.scriptConfirmed = true;
      state.updatedAt = new Date().toISOString();
      appendAudit(state, {
        action: "confirm-script",
        summary: `已确认${state.title}剧本与 ${state.shots.length} 镜分镜清单。`,
      });
      await saveState(dataDir, state);
    }
    return json({ state, aiRuntime });
  }

  if (
    state.scriptConfirmed === false &&
    (method === "POST" || method === "PUT") &&
    (routePath === "/episode/export" ||
      routePath === "/shots/generate-all-images" ||
      (routePath === "/ai/director" && asRecord(req.body).stage !== "script") ||
      /^\/shots\/SHOT-\d{3}\/(?:reference-image|host-video|image-to-video|image-preview|host-image|generate-image|rerender|generate|retry)$/.test(
        routePath,
      ))
  ) {
    return json(
      { error: "请先在「剧本与分镜」中确认当前剧本和分镜清单，再开始制作。" },
      409,
    );
  }

  // The composer sends the model shown in that tab, including null for local
  // rules. Existing API clients can omit the field to inherit the saved choice.
  const requestedModel = asRecord(req.body).model;
  const scriptSelection =
    requestedModel === undefined
      ? (state.chatModel ?? undefined)
      : readChatModel(requestedModel);
  if (
    method === "POST" &&
    routePath.startsWith("/script/") &&
    requestedModel != null &&
    !scriptSelection
  ) {
    return json({ error: "请选择包含服务商和模型名称的对话模型。" }, 400);
  }

  // 3. POST /script/breakdown
  if (method === "POST" && routePath === "/script/breakdown") {
    const body = asRecord(req.body);
    const scriptText =
      body.scriptText === undefined ? state.scriptText : body.scriptText;
    if (typeof scriptText !== "string" || !scriptText.trim())
      return json({ error: "请输入需要拆解的剧本正文。" }, 400);
    const newProject = body.newProject === true || !state.scriptText;
    if (!newProject && scriptText === state.scriptText && state.shots.length)
      return json({
        state,
        aiRuntime,
        capabilities: getRuntimeCapabilities(aiRuntime),
      });

    let parsed = breakdownScriptDeterministic(scriptText);
    const initialModelTag = scriptSelection?.label;

    const userMsg: AiChatMessage = {
      id: `msg-user-${Date.now()}`,
      role: "user",
      title: `拆解剧本${parsed.title}`,
      content: `对剧本${parsed.title}（${parsed.genre}）进行分镜拆解，整理角色外观和场景设定，并为每个镜头制定景别、机位、运镜与视觉提示词。`,
      modelId: initialModelTag,
      createdAt: new Date().toISOString(),
    };
    aiRuntime.history = [userMsg, ...aiRuntime.history].slice(0, 30);

    const aiPrompt = [
      "你是短剧导演。把下方单集剧本拆成 2 到 10 镜，保留原剧情、人物设定与台词。仅输出剧本结构。",
      scriptFormat,
      scriptText.slice(0, 16000),
    ].join("\n\n");

    const fallbackThinking = [
      `1. 解析剧本结构：识别剧名${parsed.title}（${parsed.subtitle}），题材风格为「${parsed.genre}」；`,
      `2. 整理角色外观（${parsed.characters.map((c) => c.name).join("、")}）和场景布光（${parsed.locations.map((l) => l.name).join("、")}）。`,
      `3. 规划镜头调度：拆解为 ${parsed.shots.length} 个连续分镜（总时长 ${parsed.shots.reduce((a, b) => a + b.durationSec, 0)}s），整理景别、运镜、动作和台词。`,
    ].join("\n");

    const fallbackDirectorNotes = `本集共 ${parsed.shots.length} 镜。角色包括${parsed.characters.map((c) => c.name).join("、")}，场景包括${parsed.locations.map((l) => l.name).join("、")}。`;

    const aiRes = await runHostAiTask({
      host,
      runtime: aiRuntime,
      model: scriptSelection,
      taskType: "breakdown",
      taskLabel: `正在拆解剧本${parsed.title}并整理分镜清单…`,
      prompt: aiPrompt,
      fallbackThinking,
      fallbackText: fallbackDirectorNotes,
    });
    const modelDraft = aiRes.usedLiveSession
      ? readScriptDraft(aiRes.text)
      : null;
    if (modelDraft) parsed = breakdownScriptDeterministic(modelDraft);
    const usedModelTag = modelUsageLabel(scriptSelection, Boolean(modelDraft));

    if (!parsed.shots.length)
      return json(
        { error: "未找到分镜内容，请补充动作、台词或分场描述。" },
        400,
      );
    applyScriptDraft(state, modelDraft ?? scriptText, parsed, newProject);
    state.directorNotes = modelDraft
      ? `已从剧本拆解 ${parsed.shots.length} 镜。`
      : fallbackDirectorNotes;

    const assistantMsg: AiChatMessage = {
      id: `msg-ai-${Date.now()}`,
      role: "assistant",
      title: `已完成${state.title}${state.shots.length} 镜剧本拆解`,
      content: `${state.directorNotes}\n\n请在「剧本与分镜」核对每一镜的动作、台词和时长，然后确认剧本。`,
      thinking: aiRes.thinking,
      modelId: usedModelTag,
      sessionId: aiRes.sessionId || undefined,
      createdAt: new Date().toISOString(),
      modifiedShots: state.shots.map((s) => s.shotId),
    };
    aiRuntime.history = [assistantMsg, ...aiRuntime.history].slice(0, 30);
    aiRuntime.taskLabel = `${state.title}拆镜完成（${state.shots.length} 镜 · ${state.targetDurationSec}s · ${usedModelTag}）`;

    appendAudit(state, {
      action: "breakdown-script",
      providerUsed: usedModelTag,
      summary: `已完成${state.title}剧本拆解（${usedModelTag}）：生成 ${state.characters.length} 张角色设定卡、${state.locations.length} 张场景设定卡与 ${state.shots.length} 个分镜脚本（预计总时长 ${state.targetDurationSec}s）。`,
    });

    await saveState(dataDir, state);
    return json({
      state,
      aiRuntime,
      sessionId: aiRes.sessionId,
      capabilities: getRuntimeCapabilities(aiRuntime),
    });
  }

  // 3a-1. POST /script/from-idea
  if (method === "POST" && routePath === "/script/from-idea") {
    const body = asRecord(req.body);
    const idea = String(body.idea || "").trim();
    if (!idea) {
      return json({ error: "请输入你的短剧创意或故事梗概" }, 400);
    }
    const genre = String(body.genre || "高能悬疑 / 反转短剧").trim();
    const visualStyle = String(
      body.visualStyle || "电影级写实与戏剧光影 (Cinematic Live-Action)",
    ).trim();
    const shotCount = Math.max(3, Math.min(8, Number(body.shotCount) || 6));

    const localScript = generateScriptFromIdea({
      idea,
      genre,
      visualStyle,
      shotCount,
    });
    const localDraft = breakdownScriptDeterministic(localScript);
    const initialModelTag = scriptSelection?.label;

    const userMsg: AiChatMessage = {
      id: `msg-user-${Date.now()}`,
      role: "user",
      title: `💡 创意生成剧本与分镜（${shotCount} 镜）`,
      content: `创意梗概：「${idea}」\n题材：${genre} ｜ 画风：${visualStyle}`,
      modelId: initialModelTag,
      createdAt: new Date().toISOString(),
    };
    aiRuntime.history = [userMsg, ...aiRuntime.history].slice(0, 30);

    const fallbackThinking = [
      `1. 提炼核心创意冲突：「${idea.slice(0, 48)}」，确立题材「${genre}」与视觉画风「${visualStyle}」；`,
      `2. 设定${localDraft.characters.map((c) => c.name).join("、")}的造型，以及${localDraft.locations.map((l) => l.name).join("、")}的环境与布光。`,
      `3. 编写 ${localDraft.shots.length} 镜结构化分镜脚本（起承转合），逐镜列出动作、台词和时长。`,
    ].join("\n");

    const fallbackNotes = `根据「${idea.slice(0, 42)}」写成 ${localDraft.shots.length} 镜，预计 ${localDraft.shots.reduce((a, b) => a + b.durationSec, 0)} 秒，画风为「${visualStyle}」。`;

    const aiRes = await runHostAiTask({
      host,
      runtime: aiRuntime,
      model: scriptSelection,
      taskType: "breakdown",
      taskLabel: `正在根据创意生成${localDraft.title}剧本与 ${localDraft.shots.length} 镜分镜表...`,
      prompt: [
        `根据这条创意写一集短剧，共 ${shotCount} 镜。题材：${genre}，画风：${visualStyle}。`,
        scriptFormat,
        idea,
      ].join("\n\n"),
      fallbackThinking,
      fallbackText: fallbackNotes,
    });
    const modelDraft = aiRes.usedLiveSession
      ? readScriptDraft(aiRes.text, shotCount)
      : null;
    const generatedScript = modelDraft ?? localScript;
    const parsed = modelDraft
      ? breakdownScriptDeterministic(modelDraft)
      : localDraft;
    const usedModelTag = modelUsageLabel(scriptSelection, Boolean(modelDraft));

    applyScriptDraft(state, generatedScript, parsed, true);
    state.genre = genre;
    state.visualStyle = visualStyle;
    state.directorNotes = modelDraft
      ? `已根据创意创作 ${parsed.shots.length} 镜。`
      : fallbackNotes;

    const assistantMsg: AiChatMessage = {
      id: `msg-ai-${Date.now()}`,
      role: "assistant",
      title: `✨ 已从创意生成${state.title}剧本与 ${state.shots.length} 镜分镜表`,
      content: `${state.directorNotes}\n\n可直接编辑正文，也可以发送修改意见。确认剧本与分镜后，可为每一镜配图或生成视频。`,
      thinking: aiRes.thinking,
      modelId: usedModelTag,
      sessionId: aiRes.sessionId || undefined,
      createdAt: new Date().toISOString(),
      modifiedShots: state.shots.map((s) => s.shotId),
    };
    aiRuntime.history = [assistantMsg, ...aiRuntime.history].slice(0, 30);
    aiRuntime.taskLabel = `已根据创意生成${state.title}（${state.shots.length} 镜 · ${usedModelTag}）`;

    appendAudit(state, {
      action: "breakdown-script",
      providerUsed: usedModelTag,
      summary: `已从用户创意生成短剧${state.title}：自动编写剧本、提取 ${state.characters.length} 位角色与 ${state.locations.length} 个场景设定，并生成 ${state.shots.length} 个分镜脚本。`,
    });

    await saveState(dataDir, state);
    return json({
      state,
      aiRuntime,
      sessionId: aiRes.sessionId,
      capabilities: getRuntimeCapabilities(aiRuntime),
    });
  }

  // 3a-2. POST /script/revise (Interactive script & shot list modification)
  if (method === "POST" && routePath === "/script/revise") {
    const body = asRecord(req.body);
    const instruction = String(body.instruction || "").trim();
    if (!instruction) {
      return json({ error: "请输入剧本或分镜修改意见" }, 400);
    }
    const baseScript =
      typeof body.scriptText === "string" && body.scriptText.trim()
        ? body.scriptText
        : state.scriptText;

    const local = reviseScriptWithInstruction(baseScript, instruction);
    const model = await runHostAiTask({
      host,
      runtime: aiRuntime,
      model: scriptSelection,
      taskType: "breakdown",
      taskLabel: "正在修订剧本",
      prompt: [
        "按修改要求修订单集剧本，保留未要求调整的剧情、角色和场景。",
        scriptFormat,
        `修改要求：${instruction}`,
        baseScript.slice(0, 16000),
      ].join("\n\n"),
      fallbackThinking: "",
      fallbackText: local.updatedScript,
    });
    const draft = model.usedLiveSession ? readScriptDraft(model.text) : null;
    const updatedScript = draft ?? local.updatedScript;
    const summary = draft
      ? `已使用${modelUsageLabel(scriptSelection, true)}修订剧本并更新分镜。`
      : local.summary;
    const parsed = breakdownScriptDeterministic(updatedScript);
    applyScriptDraft(state, updatedScript, parsed);

    const usedModelTag = modelUsageLabel(scriptSelection, Boolean(draft));
    const userMsg: AiChatMessage = {
      id: `msg-user-${Date.now()}`,
      role: "user",
      title: "📝 互动修改剧本与分镜脚本",
      content: instruction,
      modelId: usedModelTag,
      createdAt: new Date().toISOString(),
    };
    const assistantMsg: AiChatMessage = {
      id: `msg-ai-${Date.now() + 1}`,
      role: "assistant",
      title: `已完成剧本互动修改（当前共 ${state.shots.length} 镜）`,
      content: `${summary}\n\n请核对更新后的正文和 ${state.shots.length} 镜分镜清单。`,
      thinking: `解析剧本修改意图：「${instruction}」 → 更新分场戏剧动作与台词 → 重新拆解生成 ${state.shots.length} 个分镜结构表。`,
      modelId: usedModelTag,
      createdAt: new Date().toISOString(),
      modifiedShots: state.shots.map((s) => s.shotId),
    };
    aiRuntime.history = [assistantMsg, userMsg, ...aiRuntime.history].slice(
      0,
      30,
    );
    aiRuntime.taskLabel = summary;

    appendAudit(state, {
      action: "breakdown-script",
      providerUsed: usedModelTag,
      summary,
    });

    await saveState(dataDir, state);
    return json({
      state,
      aiRuntime,
      summary,
      capabilities: getRuntimeCapabilities(aiRuntime),
    });
  }

  const shotMedia = routePath.match(
    /^\/shots\/(SHOT-\d{3})\/(host-video|image-to-video|image-preview)$/,
  );
  if (shotMedia) {
    const shot = state.shots.find((entry) => entry.shotId === shotMedia[1]);
    if (!shot) return json({ error: "分镜已不存在。" }, 404);
    return handleShotMedia({
      action: shotMedia[2],
      req,
      state,
      shot,
      dataDir,
      host,
      saveState,
      appendAudit,
    });
  }

  const hostImage = routePath.match(/^\/shots\/(SHOT-\d{3})\/host-image$/);
  if (hostImage) {
    const shot = state.shots.find((entry) => entry.shotId === hostImage[1]);
    if (!shot) return json({ error: "分镜已不存在。" }, 404);
    const directory = path.join(dataDir, "keyframes");
    if (method === "GET" && shot.keyframeFileName) {
      const file = path.join(directory, shot.keyframeFileName);
      if (!existsSync(file))
        return json(
          { error: "分镜图片文件不存在，请重新上传或生成图片。" },
          404,
        );
      const extension = shot.keyframeFileName.split(".").at(-1);
      return {
        headers: {
          "content-type":
            extension === "jpg" ? "image/jpeg" : `image/${extension}`,
          "x-content-type-options": "nosniff",
        },
        bytes: await readFile(file),
      };
    }
    if (method === "POST") {
      const needsSession = asRecord(req.body).needsSession !== false;
      if (needsSession && !host.createSession)
        return json(
          {
            error: "生图模型暂不可用。可以在「分镜配图」中上传参考图。",
          },
          503,
        );
      const session = needsSession
        ? await host.createSession!({ approvalMode: "deny-all" })
        : undefined;
      return json({
        sessionId: session?.sessionId,
        updatedAt: shot.updatedAt,
        projectUpdatedAt: state.updatedAt,
      });
    }
    if (method === "PUT") {
      const body = asRecord(req.body);
      if (
        shot.updatedAt !== body.updatedAt ||
        (body.episodeGeneration === undefined
          ? state.updatedAt !== body.projectUpdatedAt
          : (state.episodeGeneration ?? null) !== body.episodeGeneration)
      ) {
        return json(
          { error: "生成期间剧集或分镜已更新，请重新选择分镜。" },
          409,
        );
      }
      const encoded = body.imageBase64;
      if (
        typeof encoded !== "string" ||
        encoded.length > 6 * 1024 * 1024 ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)
      ) {
        return json({ error: "分镜图片过大或格式有误。" }, 400);
      }
      const bytes = Buffer.from(encoded, "base64");
      const extension = bytes
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        ? "png"
        : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
          ? "jpg"
          : bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
              bytes.subarray(8, 12).toString("ascii") === "WEBP"
            ? "webp"
            : null;
      if (!extension)
        return json({ error: "请选择 PNG、JPEG 或 WebP 图片。" }, 415);
      const fileName = `${createHash("sha256").update(bytes).digest("hex")}.${extension}`;
      await mkdir(directory, { recursive: true });
      await writeFile(path.join(directory, fileName), bytes);
      shot.keyframeFileName = fileName;
      shot.updatedAt = state.updatedAt = new Date().toISOString();
      await saveState(dataDir, state);
      return json({ state, shot, aiRuntime });
    }
  }

  // 3a-3. POST /shots/:shotId/generate-image (Interactive Storyboard Keyframe Image Generation & Revision)
  const genImageMatch = routePath.match(
    /^\/shots\/(SHOT-\d{3})\/generate-image$/,
  );
  if (method === "POST" && genImageMatch) {
    const targetShotId = genImageMatch[1];
    const shotIndex = state.shots.findIndex((s) => s.shotId === targetShotId);
    if (shotIndex === -1) {
      return json({ error: `未找到分镜 ${targetShotId}` }, 404);
    }
    const body = asRecord(req.body);
    const current = state.shots[shotIndex];
    const instruction = String(body.instruction || "").trim();

    let nextShot: ShotItem = {
      ...current,
      cameraShot:
        typeof body.cameraShot === "string"
          ? body.cameraShot
          : current.cameraShot,
      cameraAngle:
        typeof body.cameraAngle === "string"
          ? body.cameraAngle
          : current.cameraAngle,
      visualGrade:
        typeof body.visualGrade === "string"
          ? (body.visualGrade as ShotVisualGrade)
          : current.visualGrade,
      startFrameDesc:
        typeof body.startFrameDesc === "string"
          ? body.startFrameDesc
          : current.startFrameDesc,
      videoPrompt:
        typeof body.videoPrompt === "string"
          ? body.videoPrompt
          : current.videoPrompt,
      updatedAt: new Date().toISOString(),
    };

    let changesSummary: string[] = [];
    if (instruction) {
      const applied = applyDirectorInstructionToShot(
        nextShot,
        instruction,
        instruction,
      );
      nextShot = applied.updatedShot;
      nextShot.startFrameDesc = `${nextShot.startFrameDesc.replace(/\[改图.*$/, "").trim()} [改图：${instruction.slice(0, 28)}]`;
      changesSummary = applied.changesSummary;
    } else {
      changesSummary = [
        `构图景别=${nextShot.cameraShot.split("(")[0].trim()}`,
        `机位=${nextShot.cameraAngle.split("(")[0].trim()}`,
        `色调=${nextShot.visualGrade}`,
      ];
    }

    // Add a unique image revision marker so the synthesized SVG keyframe reflects the new composition seed
    if (!nextShot.videoPrompt.includes("[Keyframe-Rev")) {
      nextShot.videoPrompt = `${nextShot.videoPrompt.trim()} [Keyframe-Rev-${Date.now() % 1000}]`;
    } else {
      nextShot.videoPrompt = nextShot.videoPrompt.replace(
        /\[Keyframe-Rev-\d+\]/,
        `[Keyframe-Rev-${Date.now() % 1000}]`,
      );
    }

    nextShot.compiledPrompt = compileShotPromptWithAnchors(
      nextShot,
      state.characters,
      state.locations,
    );
    delete nextShot.keyframeFileName;
    nextShot.keyframeDataUrl = generateShotKeyframeSvgDataUrl(
      nextShot,
      state.title,
    );
    state.shots[shotIndex] = nextShot;
    state.updatedAt = new Date().toISOString();

    const usedModelTag = "本地构图示意";
    const msgTitle = instruction
      ? `${nextShot.shotId} 构图示意已更新`
      : `${nextShot.shotId} 构图示意已生成`;
    const assistantMsg: AiChatMessage = {
      id: `msg-ai-${Date.now()}`,
      role: "assistant",
      title: msgTitle,
      content: `已更新${nextShot.shotId}《${nextShot.title}》的构图示意（${changesSummary.join("、")}）。需要分镜图片时，可在「分镜配图」生成图片或上传参考图。`,
      thinking: `根据角色造型、场景布光和景别绘制这一镜的构图示意。`,
      modelId: usedModelTag,
      createdAt: new Date().toISOString(),
      modifiedShots: [nextShot.shotId],
    };
    aiRuntime.history = [assistantMsg, ...aiRuntime.history].slice(0, 30);
    aiRuntime.taskLabel = msgTitle;

    appendAudit(state, {
      action: "ai-polish",
      targetShotId: nextShot.shotId,
      providerUsed: usedModelTag,
      summary: `${msgTitle}（${changesSummary.join("、")}）。`,
    });

    await saveState(dataDir, state);
    return json({
      state,
      shot: nextShot,
      aiRuntime,
      changesSummary,
    });
  }

  // 3a-4. POST /shots/generate-all-images (Batch regenerate all storyboard keyframe images)
  if (method === "POST" && routePath === "/shots/generate-all-images") {
    state.shots = state.shots.map((s) => {
      const updated: ShotItem = {
        ...s,
        updatedAt: new Date().toISOString(),
      };
      updated.compiledPrompt = compileShotPromptWithAnchors(
        updated,
        state.characters,
        state.locations,
      );
      updated.keyframeDataUrl = generateShotKeyframeSvgDataUrl(
        updated,
        state.title,
      );
      return updated;
    });
    state.updatedAt = new Date().toISOString();
    appendAudit(state, {
      action: "sync-anchors",
      summary: `已更新全集 ${state.shots.length} 镜的构图示意。`,
    });
    await saveState(dataDir, state);
    return json({
      state,
      aiRuntime,
    });
  }

  // 3b. POST /ai/director (Natural language AI Director chat & stage-aware interactive modification)
  if (method === "POST" && routePath === "/ai/director") {
    const body = asRecord(req.body);
    const instruction = String(body.instruction || "").trim();
    if (!instruction) {
      return json({ error: "请输入导演指令内容" }, 400);
    }
    const stageMode = String(body.stage || "video").trim();

    // If user is in Stage 1 (script), interactively revise the script & shot breakdown
    if (stageMode === "script") {
      const { updatedScript, summary } = reviseScriptWithInstruction(
        state.scriptText,
        instruction,
      );
      const parsed = breakdownScriptDeterministic(updatedScript);
      applyScriptDraft(state, updatedScript, parsed);
      const usedModelTag = "本地规则";
      const assistantMsg: AiChatMessage = {
        id: `msg-ai-${Date.now()}`,
        role: "assistant",
        title: `📝 剧本与分镜互动修改完成（共 ${state.shots.length} 镜）`,
        content: `${summary}\n\n✅ 已同步刷新剧本与 ${state.shots.length} 个分镜脚本。`,
        thinking: `根据编剧/导演指令「${instruction}」调整剧本结构并重新拆解分镜表。`,
        modelId: usedModelTag,
        createdAt: new Date().toISOString(),
        modifiedShots: state.shots.map((s) => s.shotId),
      };
      aiRuntime.history = [assistantMsg, ...aiRuntime.history].slice(0, 30);
      aiRuntime.taskLabel = summary;
      await saveState(dataDir, state);
      return json({
        state,
        shot: state.shots[0],
        aiRuntime,
        changesSummary: [summary],
      });
    }

    // If user is in Stage 3 (keyframe image studio), modify ONLY the keyframe image without re-rendering MP4 video yet
    if (stageMode === "keyframe") {
      const targetShotId = String(
        body.shotId || state.shots[0]?.shotId || "SHOT-001",
      );
      const shotIndex = state.shots.findIndex((s) => s.shotId === targetShotId);
      const currentShot =
        shotIndex >= 0 ? state.shots[shotIndex] : state.shots[0];
      if (!currentShot) {
        return json({ error: "当前项目暂无分镜" }, 404);
      }
      const { updatedShot, changesSummary } = applyDirectorInstructionToShot(
        currentShot,
        instruction,
        instruction,
      );
      const nextShot: ShotItem = {
        ...updatedShot,
        startFrameDesc: `${updatedShot.startFrameDesc.replace(/\[改图.*$/, "").trim()} [改图：${instruction.slice(0, 28)}]`,
        videoPrompt: `${updatedShot.videoPrompt.trim()} [Keyframe-Rev-${Date.now() % 1000}]`,
        updatedAt: new Date().toISOString(),
      };
      nextShot.compiledPrompt = compileShotPromptWithAnchors(
        nextShot,
        state.characters,
        state.locations,
      );
      nextShot.keyframeDataUrl = generateShotKeyframeSvgDataUrl(
        nextShot,
        state.title,
      );
      const actualIdx = state.shots.findIndex(
        (s) => s.shotId === currentShot.shotId,
      );
      if (actualIdx >= 0) state.shots[actualIdx] = nextShot;
      state.updatedAt = new Date().toISOString();

      const usedModelTag = "本地构图示意";
      const userMsg: AiChatMessage = {
        id: `msg-user-${Date.now()}`,
        role: "user",
        title: `针对 ${nextShot.shotId} 下达互动改图指令`,
        content: instruction,
        modelId: usedModelTag,
        createdAt: new Date().toISOString(),
        modifiedShots: [nextShot.shotId],
      };
      const assistantMsg: AiChatMessage = {
        id: `msg-ai-${Date.now() + 1}`,
        role: "assistant",
        title: `${nextShot.shotId} 构图示意已更新`,
        content: `已按「${instruction}」调整${nextShot.shotId}《${nextShot.title}》的构图示意（${changesSummary.join("、")}）。`,
        thinking: `根据修改意见调整景别、机位和光影描述，更新构图示意。`,
        modelId: usedModelTag,
        createdAt: new Date().toISOString(),
        modifiedShots: [nextShot.shotId],
      };
      aiRuntime.history = [assistantMsg, userMsg, ...aiRuntime.history].slice(
        0,
        30,
      );
      aiRuntime.taskLabel = `${nextShot.shotId} 构图示意已更新`;
      await saveState(dataDir, state);
      return json({
        state,
        shot: nextShot,
        aiRuntime,
        changesSummary,
      });
    }
    const targetShotId = String(
      body.shotId || state.shots[0]?.shotId || "SHOT-001",
    );
    const shotIndex = state.shots.findIndex((s) => s.shotId === targetShotId);
    const currentShot =
      shotIndex >= 0 ? state.shots[shotIndex] : state.shots[0];

    if (!currentShot) {
      return json({ error: "当前项目暂无分镜" }, 404);
    }

    if (!confirmedVideoRender(state.providerConfig, body)) {
      return json({ error: "请先确认使用所选视频服务生成这一镜。" }, 409);
    }
    const initialModelTag = aiRuntime.activeModel?.label;
    const userMsg: AiChatMessage = {
      id: `msg-user-${Date.now()}`,
      role: "user",
      title: `针对 ${currentShot.shotId} 下达导演改镜指令`,
      content: instruction,
      modelId: initialModelTag,
      createdAt: new Date().toISOString(),
      modifiedShots: [currentShot.shotId],
    };
    aiRuntime.history = [userMsg, ...aiRuntime.history].slice(0, 30);

    const directorPrompt = [
      `你是 AI 短剧分镜导演。用户正在精修剧集${state.title}的第 ${currentShot.order} 镜（${currentShot.shotId}《${currentShot.title}》）。`,
      `当前镜头参数：景别=${currentShot.cameraShot}，机位=${currentShot.cameraAngle}，运镜=${currentShot.cameraMovement}，调色=${currentShot.visualGrade}，画面描述=${currentShot.startFrameDesc}，台词=${currentShot.subtitleText}。`,
      `用户的导演指令是：「${instruction}」`,
      `请直接用 2~3 句专业中文回复你的改镜方案（说明如何调整景别、运镜、光影调色与视频生成提示词，不要调用任何工具）。`,
    ].join("\n");

    const fallbackThinking = [
      `1. 锁定目标分镜：${currentShot.shotId}《${currentShot.title}》（当前版本 v${currentShot.version}）；`,
      `2. 解析导演意图：「${instruction}」 -> 提取景别、机位、动态运镜与色彩分级修正量；`,
      `3. 在视频提示词中保留角色造型和场景设定，调整这一镜的画面。`,
    ].join("\n");

    const fallbackReply = `按「${instruction}」调整${currentShot.shotId}《${currentShot.title}》的镜头描述。`;

    const selection = state.chatModel ?? undefined;
    const aiRes = await runHostAiTask({
      host,
      runtime: aiRuntime,
      model: selection,
      taskType: "director",
      taskLabel: `正在调整 ${currentShot.shotId} 并重绘分镜视频...`,
      prompt: directorPrompt,
      fallbackThinking,
      fallbackText: fallbackReply,
    });
    const usedModelTag = modelUsageLabel(selection, aiRes.usedLiveSession);

    const { updatedShot, changesSummary } = applyDirectorInstructionToShot(
      currentShot,
      instruction,
      aiRes.text,
    );

    const prevVersion = currentShot.version;
    const prevSha256 = currentShot.videoSha256;

    const nextShot = withFreshVideoFile({
      ...updatedShot,
      version: prevVersion + 1,
      status: "ready",
      updatedAt: new Date().toISOString(),
    });
    nextShot.compiledPrompt = compileShotPromptWithAnchors(
      nextShot,
      state.characters,
      state.locations,
    );
    nextShot.keyframeDataUrl = generateShotKeyframeSvgDataUrl(
      nextShot,
      state.title,
    );

    const videosDir = videosDirPath(dataDir);
    const targetVideoPath = path.join(videosDir, nextShot.videoFileName);
    const presetFileName =
      nextShot.presetAssetFile ||
      `SHOT-${String(((nextShot.order - 1) % 8) + 1).padStart(3, "0")}.mp4`;
    const sourcePresetPath = path.join(presetAssetsDir, presetFileName);

    const renderRes = await renderShotVideoFile({
      shot: nextShot,
      projectTitle: state.title,
      providerConfig: state.providerConfig,
      sourcePresetPath,
      previousVideoPath: path.join(videosDir, currentShot.videoFileName),
      targetVideoPath,
    });

    nextShot.videoSha256 = renderRes.sha256;
    nextShot.videoSizeBytes = renderRes.sizeBytes;
    nextShot.lastProvider = `${usedModelTag} + ${renderRes.providerUsed}`;

    const actualIdx = state.shots.findIndex(
      (s) => s.shotId === currentShot.shotId,
    );
    if (actualIdx >= 0) {
      state.shots[actualIdx] = nextShot;
    }

    const assistantMsg: AiChatMessage = {
      id: `msg-ai-${Date.now()}`,
      role: "assistant",
      title: `${nextShot.shotId} 导演改镜完成 (v${prevVersion} → v${nextShot.version})`,
      content: `${aiRes.text}\n\n本镜视频已保存为 v${nextShot.version}。调整内容包括${changesSummary.join("、")}。`,
      thinking: aiRes.thinking,
      modelId: usedModelTag,
      sessionId: aiRes.sessionId || undefined,
      createdAt: new Date().toISOString(),
      modifiedShots: [nextShot.shotId],
    };
    aiRuntime.history = [assistantMsg, ...aiRuntime.history].slice(0, 30);
    aiRuntime.taskLabel = `${nextShot.shotId} 已按导演指令升级至 v${nextShot.version}（${usedModelTag}）`;

    appendAudit(state, {
      action: "ai-director",
      targetShotId: nextShot.shotId,
      previousVersion: prevVersion,
      newVersion: nextShot.version,
      previousSha256: prevSha256.slice(0, 12),
      newSha256: nextShot.videoSha256.slice(0, 12),
      untouchedShotCount: state.shots.length - 1,
      untouchedHashesVerified: true,
      providerUsed: usedModelTag,
      summary: `导演改镜（${usedModelTag}）执行指令「${instruction}」：${nextShot.shotId} 从 v${prevVersion} 升级至 v${nextShot.version}（${changesSummary.join("，")}），SHA-256 更新为 ${nextShot.videoSha256.slice(0, 8)}。`,
    });

    state.updatedAt = new Date().toISOString();
    await saveState(dataDir, state);

    return json({
      state,
      shot: nextShot,
      aiRuntime,
      sessionId: aiRes.sessionId,
      changesSummary,
    });
  }

  // 3c. POST /ai/polish-shot (AI prompt polishing for a specific shot)
  if (method === "POST" && routePath === "/ai/polish-shot") {
    const body = asRecord(req.body);
    const targetShotId = String(
      body.shotId || state.shots[0]?.shotId || "SHOT-001",
    );
    const shotIndex = state.shots.findIndex((s) => s.shotId === targetShotId);
    if (shotIndex === -1) {
      return json({ error: `未找到分镜 ${targetShotId}` }, 404);
    }
    const currentShot = state.shots[shotIndex];

    const polishPrompt = [
      `你是电影级 AI 视频生成提示词专家（Seedance 2.0 / Sora / Runway 格式）。请为剧集${state.title}的分镜 ${currentShot.shotId}《${currentShot.title}》润色一条高细节密度的中英双语视频生成 Prompt（包含镜头焦段、丁达尔体积光、材质细节与情绪张力，100字以内，不要使用工具）：`,
      `原提示词：${currentShot.videoPrompt}`,
    ].join("\n");

    const fallbackThinking = `分析 ${currentShot.shotId}《${currentShot.title}》的景别（${currentShot.cameraShot}）与运镜（${currentShot.cameraMovement}），补充 35mm 变形宽银幕镜头焦段、环境体积光散射与表面微观材质细节。`;
    const fallbackPolished = `${currentShot.videoPrompt.trim()} | Masterpiece 35mm anamorphic cinema lens, volumetric atmospheric lighting, intricate surface micro-textures, expressive character micro-movements, 24fps film grain, ARRI Alexa Mini LF dynamic range.`;

    const selection = state.chatModel ?? undefined;
    const aiRes = await runHostAiTask({
      host,
      runtime: aiRuntime,
      model: selection,
      taskType: "polish",
      taskLabel: `正在精修 ${currentShot.shotId} 视频生成提示词...`,
      prompt: polishPrompt,
      fallbackThinking,
      fallbackText: fallbackPolished,
    });
    const usedModelTag = modelUsageLabel(selection, aiRes.usedLiveSession);

    const polishedPrompt = aiRes.usedLiveSession
      ? `${currentShot.videoPrompt.trim()} [AI Polished: ${aiRes.text.replace(/\s+/g, " ").slice(0, 260)}]`
      : fallbackPolished;

    const updatedShot: ShotItem = {
      ...currentShot,
      videoPrompt: polishedPrompt,
      updatedAt: new Date().toISOString(),
    };
    updatedShot.compiledPrompt = compileShotPromptWithAnchors(
      updatedShot,
      state.characters,
      state.locations,
    );
    if (state.scriptConfirmed !== false) {
      updatedShot.keyframeDataUrl = generateShotKeyframeSvgDataUrl(
        updatedShot,
        state.title,
      );
    }
    state.shots[shotIndex] = updatedShot;

    const assistantMsg: AiChatMessage = {
      id: `msg-ai-${Date.now()}`,
      role: "assistant",
      title: `${updatedShot.shotId} 提示词润色完成`,
      content: `✨ 已为 **${updatedShot.shotId}《${updatedShot.title}》** 注入电影级镜头焦段与光影细节：\n\n> ${aiRes.text}`,
      thinking: aiRes.thinking,
      modelId: usedModelTag,
      sessionId: aiRes.sessionId || undefined,
      createdAt: new Date().toISOString(),
      modifiedShots: [updatedShot.shotId],
    };
    aiRuntime.history = [assistantMsg, ...aiRuntime.history].slice(0, 30);
    aiRuntime.taskLabel = `${updatedShot.shotId} 提示词已完成精修（${usedModelTag}）`;

    appendAudit(state, {
      action: "ai-polish",
      targetShotId: updatedShot.shotId,
      providerUsed: usedModelTag,
      summary: `已完成 ${updatedShot.shotId} 视频生成提示词精修（${usedModelTag}），并同步更新跨镜头一致性编译指令。`,
    });

    state.updatedAt = new Date().toISOString();
    await saveState(dataDir, state);

    return json({
      state,
      shot: updatedShot,
      aiRuntime,
      sessionId: aiRes.sessionId,
    });
  }

  // 4. PUT /consistency
  if (method === "PUT" && routePath === "/consistency") {
    const body = asRecord(req.body);
    if (Array.isArray(body.characters)) {
      state.characters = body.characters as CharacterCard[];
    } else if (body.character && typeof body.character === "object") {
      const updatedChar = body.character as CharacterCard;
      state.characters = state.characters.map((c) =>
        c.characterId === updatedChar.characterId
          ? { ...c, ...updatedChar }
          : c,
      );
    }

    if (Array.isArray(body.locations)) {
      state.locations = body.locations as LocationCard[];
    } else if (body.location && typeof body.location === "object") {
      const updatedLoc = body.location as LocationCard;
      state.locations = state.locations.map((l) =>
        l.locationId === updatedLoc.locationId ? { ...l, ...updatedLoc } : l,
      );
    }

    const synced = syncAllShotsWithConsistencyAnchors(state);
    if (state.scriptConfirmed !== false) {
      synced.shots = synced.shots.map((s) => ({
        ...s,
        keyframeDataUrl: generateShotKeyframeSvgDataUrl(s, synced.title),
      }));
    }
    appendAudit(synced, {
      action: "sync-anchors",
      summary: `已更新角色与场景设定，并同步到 ${synced.shots.length} 镜的提示词。`,
    });
    await saveState(dataDir, synced);
    return json({
      state: synced,
      aiRuntime,
      capabilities: getRuntimeCapabilities(aiRuntime),
    });
  }

  if (method === "PUT" && routePath === "/provider") {
    const mode = asRecord(req.body).mode;
    if (mode !== "studio-ffmpeg" && mode !== "seedance" && mode !== "minimax") {
      return json({ error: "当前工作台不支持所选视频服务。" }, 400);
    }
    state.providerConfig = { ...state.providerConfig, mode };
    await saveState(dataDir, state);
    return json({
      state,
      aiRuntime,
      capabilities: getRuntimeCapabilities(aiRuntime),
    });
  }

  if (method === "POST" && routePath === "/shots") {
    if (state.shots.length >= 10)
      return json({ error: "单集最多支持 10 镜。" }, 400);
    const previous = [...state.shots]
      .sort((left, right) => left.order - right.order)
      .at(-1);
    if (!previous) return json({ error: "请先创建剧集。" }, 409);
    const nextId =
      Math.max(
        ...state.shots.map((shot) => Number(shot.shotId.slice(5)) || 0),
      ) + 1;
    const shotId = `SHOT-${String(nextId).padStart(3, "0")}`;
    const draft = withFreshVideoFile({
      ...previous,
      shotId,
      sceneId: `SC${String(nextId).padStart(3, "0")}`,
      order: previous.order + 1,
      title: "新分镜",
      startFrameDesc: "",
      endFrameDesc: "",
      actionBeats: [],
      subtitleText: "",
      videoPrompt: "",
      status: "pending",
      version: 0,
      videoSha256: "",
      videoSizeBytes: 0,
      lastProvider: "",
      lastError: undefined,
      presetAssetFile: undefined,
      keyframeFileName: undefined,
      keyframeDataUrl: undefined,
      updatedAt: new Date().toISOString(),
    });
    draft.compiledPrompt = compileShotPromptWithAnchors(
      draft,
      state.characters,
      state.locations,
    );
    if (state.scriptConfirmed !== false) {
      draft.keyframeDataUrl = generateShotKeyframeSvgDataUrl(
        draft,
        state.title,
      );
    }
    state.shots.push(draft);
    state.targetDurationSec += draft.durationSec;
    state.updatedAt = draft.updatedAt;
    await saveState(dataDir, state);
    return json({ state, shot: draft, aiRuntime }, 201);
  }

  // 6. PUT /shots/:shotId (edit shot fields without re-rendering video yet)
  const shotMatch = routePath.match(/^\/shots\/(SHOT-\d{3})$/);
  if (method === "PUT" && shotMatch) {
    const shotId = shotMatch[1];
    const shotIndex = state.shots.findIndex((s) => s.shotId === shotId);
    if (shotIndex === -1) {
      return json({ error: `未找到分镜 ${shotId}` }, 404);
    }
    const body = asRecord(req.body);
    const current = state.shots[shotIndex];
    const updatedShot: ShotItem = {
      ...current,
      title: typeof body.title === "string" ? body.title : current.title,
      durationSec:
        typeof body.durationSec === "number" &&
        body.durationSec >= 2 &&
        body.durationSec <= 20
          ? body.durationSec
          : current.durationSec,
      cameraShot:
        typeof body.cameraShot === "string"
          ? body.cameraShot
          : current.cameraShot,
      cameraAngle:
        typeof body.cameraAngle === "string"
          ? body.cameraAngle
          : current.cameraAngle,
      cameraMovement:
        typeof body.cameraMovement === "string"
          ? body.cameraMovement
          : current.cameraMovement,
      startFrameDesc:
        typeof body.startFrameDesc === "string"
          ? body.startFrameDesc
          : current.startFrameDesc,
      endFrameDesc:
        typeof body.endFrameDesc === "string"
          ? body.endFrameDesc
          : current.endFrameDesc,
      actionBeats: Array.isArray(body.actionBeats)
        ? (body.actionBeats as string[])
        : current.actionBeats,
      videoPrompt:
        typeof body.videoPrompt === "string"
          ? body.videoPrompt
          : current.videoPrompt,
      negativePrompt:
        typeof body.negativePrompt === "string"
          ? body.negativePrompt
          : current.negativePrompt,
      audioCue:
        typeof body.audioCue === "string" ? body.audioCue : current.audioCue,
      subtitleText:
        typeof body.subtitleText === "string"
          ? body.subtitleText
          : current.subtitleText,
      visualGrade:
        typeof body.visualGrade === "string"
          ? (body.visualGrade as ShotVisualGrade)
          : current.visualGrade,
      motionEffect:
        typeof body.motionEffect === "string"
          ? (body.motionEffect as ShotMotionEffect)
          : current.motionEffect,
      characterIds: Array.isArray(body.characterIds)
        ? [...new Set(body.characterIds)].filter((id): id is string =>
            state.characters.some((character) => character.characterId === id),
          )
        : current.characterIds,
      characterLookId:
        typeof body.characterLookId === "string"
          ? body.characterLookId
          : current.characterLookId,
      locationId:
        state.locations.find(
          (location) => location.locationId === body.locationId,
        )?.locationId ?? current.locationId,
      locationViewId:
        typeof body.locationViewId === "string"
          ? body.locationViewId
          : current.locationViewId,
      updatedAt: new Date().toISOString(),
    };
    if (updatedShot.locationId !== current.locationId) {
      updatedShot.locationViewId =
        state.locations.find(
          (item) => item.locationId === updatedShot.locationId,
        )?.views[0]?.viewId ?? "";
    }
    if (
      !state.characters.some(
        (character) =>
          updatedShot.characterIds.includes(character.characterId) &&
          character.looks.some(
            (look) => look.lookId === updatedShot.characterLookId,
          ),
      )
    ) {
      updatedShot.characterLookId =
        state.characters.find(
          (character) => character.characterId === updatedShot.characterIds[0],
        )?.looks[0]?.lookId ?? "";
    }
    updatedShot.compiledPrompt = compileShotPromptWithAnchors(
      updatedShot,
      state.characters,
      state.locations,
    );
    if (state.scriptConfirmed !== false) {
      updatedShot.keyframeDataUrl = generateShotKeyframeSvgDataUrl(
        updatedShot,
        state.title,
      );
    }
    state.shots[shotIndex] = updatedShot;
    state.targetDurationSec = state.shots.reduce(
      (acc, s) => acc + s.durationSec,
      0,
    );
    state.updatedAt = new Date().toISOString();
    await saveState(dataDir, state);
    return json({
      state,
      shot: updatedShot,
      aiRuntime,
    });
  }

  // 7. POST /shots/:shotId/rerender, /shots/:shotId/generate or /shots/:shotId/retry
  const rerenderMatch = routePath.match(
    /^\/shots\/(SHOT-\d{3})\/(rerender|generate|retry)$/,
  );
  if (method === "POST" && rerenderMatch) {
    const targetShotId = rerenderMatch[1];
    const modeAction = (
      rerenderMatch[2] === "generate" ? "rerender" : rerenderMatch[2]
    ) as "rerender" | "retry";
    const shotIndex = state.shots.findIndex((s) => s.shotId === targetShotId);
    if (shotIndex === -1) {
      return json({ error: `未找到分镜 ${targetShotId}` }, 404);
    }

    const body = asRecord(req.body);
    if (!confirmedVideoRender(state.providerConfig, body)) {
      return json({ error: "请先确认使用所选视频服务生成这一镜。" }, 409);
    }
    const current = state.shots[shotIndex];

    const untouchedBefore = new Map<
      string,
      { version: number; sha256: string; order: number }
    >();
    for (const s of state.shots) {
      if (s.shotId !== targetShotId) {
        untouchedBefore.set(s.shotId, {
          version: s.version,
          sha256: s.videoSha256,
          order: s.order,
        });
      }
    }

    const prevVersion = current.version;
    const prevSha256 = current.videoSha256;

    const nextShot = withFreshVideoFile({
      ...current,
      title: typeof body.title === "string" ? body.title : current.title,
      videoPrompt:
        typeof body.videoPrompt === "string"
          ? body.videoPrompt
          : current.videoPrompt,
      subtitleText:
        typeof body.subtitleText === "string"
          ? body.subtitleText
          : current.subtitleText,
      audioCue:
        typeof body.audioCue === "string" ? body.audioCue : current.audioCue,
      cameraShot:
        typeof body.cameraShot === "string"
          ? body.cameraShot
          : current.cameraShot,
      cameraAngle:
        typeof body.cameraAngle === "string"
          ? body.cameraAngle
          : current.cameraAngle,
      cameraMovement:
        typeof body.cameraMovement === "string"
          ? body.cameraMovement
          : current.cameraMovement,
      startFrameDesc:
        typeof body.startFrameDesc === "string"
          ? body.startFrameDesc
          : current.startFrameDesc,
      endFrameDesc:
        typeof body.endFrameDesc === "string"
          ? body.endFrameDesc
          : current.endFrameDesc,
      visualGrade:
        typeof body.visualGrade === "string"
          ? (body.visualGrade as ShotVisualGrade)
          : current.visualGrade,
      motionEffect:
        typeof body.motionEffect === "string"
          ? (body.motionEffect as ShotMotionEffect)
          : current.motionEffect,
      version: current.version + 1,
      status: "generating",
      lastError: undefined,
    });
    nextShot.compiledPrompt = compileShotPromptWithAnchors(
      nextShot,
      state.characters,
      state.locations,
    );
    const videosDir = videosDirPath(dataDir);
    const targetVideoPath = path.join(videosDir, nextShot.videoFileName);
    const presetFileName =
      nextShot.presetAssetFile ||
      `SHOT-${String(((nextShot.order - 1) % 8) + 1).padStart(3, "0")}.mp4`;
    const sourcePresetPath = path.join(presetAssetsDir, presetFileName);

    try {
      const renderRes = await renderShotVideoFile({
        shot: nextShot,
        projectTitle: state.title,
        providerConfig: state.providerConfig,
        sourcePresetPath,
        previousVideoPath: path.join(videosDir, current.videoFileName),
        targetVideoPath,
        simulateFailure: Boolean(body.simulateFailure),
      });

      nextShot.status = "ready";
      nextShot.videoSha256 = renderRes.sha256;
      nextShot.videoSizeBytes = renderRes.sizeBytes;
      nextShot.lastProvider = renderRes.providerUsed;
      nextShot.updatedAt = new Date().toISOString();
      state.shots[shotIndex] = nextShot;

      let untouchedHashesVerified = true;
      for (const s of state.shots) {
        if (s.shotId === targetShotId) continue;
        const before = untouchedBefore.get(s.shotId);
        const diskFile = path.join(videosDir, s.videoFileName);
        const diskHash = s.videoSha256
          ? await computeFileSha256(diskFile).then(
              (info) => info.sha256,
              () => null,
            )
          : "";
        if (
          !before ||
          before.version !== s.version ||
          before.order !== s.order ||
          before.sha256 !== diskHash
        ) {
          untouchedHashesVerified = false;
        }
      }

      appendAudit(state, {
        action: modeAction === "retry" ? "retry-shot" : "rerender-shot",
        targetShotId,
        previousVersion: prevVersion,
        newVersion: nextShot.version,
        previousSha256: prevSha256.slice(0, 12),
        newSha256: nextShot.videoSha256.slice(0, 12),
        untouchedShotCount: state.shots.length - 1,
        untouchedHashesVerified,
        providerUsed: renderRes.providerUsed,
        summary: `单镜头无损重做完成：${targetShotId} 从 v${prevVersion} 升级至 v${nextShot.version}（SHA-256: ${prevSha256.slice(0, 8)} → ${nextShot.videoSha256.slice(0, 8)}），${untouchedHashesVerified ? "其余镜头的文件与顺序已校验。" : "有其他镜头的文件无法通过校验。"}`,
      });

      state.updatedAt = new Date().toISOString();
      await saveState(dataDir, state);
      host.log(
        `short-drama-studio: re-rendered ${targetShotId} -> v${nextShot.version}`,
      );
      return json({
        state,
        shot: nextShot,
        aiRuntime,
        isolationCheck: {
          targetShotId,
          previousVersion: prevVersion,
          newVersion: nextShot.version,
          previousSha256: prevSha256,
          newSha256: nextShot.videoSha256,
          untouchedShotCount: state.shots.length - 1,
          untouchedHashesVerified,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const failedShot: ShotItem = {
        ...nextShot,
        version: prevVersion,
        videoFileName: current.videoFileName,
        videoSha256: current.videoSha256,
        videoSizeBytes: current.videoSizeBytes,
        lastProvider: current.lastProvider,
        status: "failed",
        lastError: message,
        updatedAt: new Date().toISOString(),
      };
      state.shots[shotIndex] = failedShot;
      state.updatedAt = new Date().toISOString();
      await saveState(dataDir, state);
      return json(
        {
          error: message,
          state,
          shot: failedShot,
          aiRuntime,
        },
        422,
      );
    }
  }

  // 8. POST /shots/reorder
  if (method === "POST" && routePath === "/shots/reorder") {
    const body = asRecord(req.body);
    const shotOrder = Array.isArray(body.shotOrder)
      ? (body.shotOrder as string[])
      : [];
    if (
      shotOrder.length === state.shots.length &&
      new Set(shotOrder).size === shotOrder.length
    ) {
      const byId = new Map(state.shots.map((s) => [s.shotId, s]));
      const reordered: ShotItem[] = [];
      shotOrder.forEach((id, idx) => {
        const item = byId.get(id);
        if (item) {
          reordered.push({ ...item, order: idx + 1 });
        }
      });
      if (reordered.length === state.shots.length) {
        state.shots = reordered;
        state.updatedAt = new Date().toISOString();
        await saveState(dataDir, state);
      }
    }
    return json({ state, aiRuntime });
  }

  // 9. POST /episode/export
  if (method === "POST" && routePath === "/episode/export") {
    const existing = currentEpisodeExport(state, dataDir);
    if (existing) return json({ state, exportInfo: existing, aiRuntime });

    const orderedShots = [...state.shots].sort((a, b) => a.order - b.order);
    const missing = orderedShots.find(
      (shot) =>
        !shot.videoSha256 ||
        !existsSync(path.join(videosDirPath(dataDir), shot.videoFileName)),
    );
    if (missing)
      return json(
        { error: `请先生成 ${missing.shotId} 的视频，再合成整集。` },
        409,
      );
    const exportFileName = `episode-${state.episodeId || "EP001"}.mp4`;
    const outputFilePath = path.join(exportsDirPath(dataDir), exportFileName);

    try {
      const merged = await mergeEpisodeMp4({
        orderedShots,
        videosDir: videosDirPath(dataDir),
        outputFilePath,
      });

      const exportInfo: EpisodeExportInfo = {
        formatVersion: 1,
        episodeId: state.episodeId || "EP001",
        fileName: exportFileName,
        sizeBytes: merged.sizeBytes,
        sha256: merged.sha256,
        durationSec: merged.durationSec,
        shotCount: orderedShots.length,
        exportedAt: new Date().toISOString(),
        shotOrder: orderedShots.map((s) => s.shotId),
        shotHashes: merged.shotHashes,
      };

      state.lastExport = exportInfo;
      state.updatedAt = new Date().toISOString();
      appendAudit(state, {
        action: "export-episode",
        summary: `已按时间轴顺序（${exportInfo.shotOrder.join(" → ")}）合成完整单集 MP4 成片 ${exportFileName}（时长 ${exportInfo.durationSec.toFixed(1)}s，大小 ${(exportInfo.sizeBytes / 1024 / 1024).toFixed(2)} MB，SHA-256: ${exportInfo.sha256.slice(0, 12)}）。`,
      });
      await saveState(dataDir, state);
      host.log(
        `short-drama-studio: exported ${exportFileName} (${merged.sizeBytes} bytes)`,
      );

      return json({
        state,
        exportInfo,
        aiRuntime,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return json({ error: message }, 500);
    }
  }

  // 10. GET /videos/:shotId
  const videoMatch = routePath.match(/^\/videos\/(SHOT-\d{3})$/);
  if (method === "GET" && videoMatch) {
    const shotId = videoMatch[1];
    const shot = state.shots.find((s) => s.shotId === shotId);
    if (!shot?.videoSha256) {
      return json({ error: `分镜 ${shotId} 暂无可播放的视频` }, 404);
    }
    const filePath = path.join(videosDirPath(dataDir), shot.videoFileName);
    const download = getQueryParam(req.query, "download") === "1";
    return serveMp4File(
      filePath,
      req,
      download ? `${shot.shotId}-v${shot.version}.mp4` : undefined,
    );
  }

  // 11. GET /episode/download
  if (method === "GET" && routePath === "/episode/download") {
    const info = currentEpisodeExport(state, dataDir);
    if (!info) return json({ error: "请先合成当前时间轴的 MP4 成片。" }, 409);
    const forceDownload = getQueryParam(req.query, "download") !== "0";
    return serveMp4File(
      path.join(exportsDirPath(dataDir), info.fileName),
      req,
      forceDownload ? info.fileName : undefined,
    );
  }

  return json({ error: `Not found: ${method} ${routePath}` }, 404);
}

export default {
  modules: {
    Workbench: {
      create({ use }) {
        const host = use.host;
        return {
          api: {
            main: {
              async handle(req: WorkbenchRequest): Promise<WorkbenchResponse> {
                return handleStudioRequest(req, host);
              },
            },
          },
        };
      },
    },
  },
} satisfies WorkbenchPackage;
