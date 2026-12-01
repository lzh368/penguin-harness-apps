// Project model choices and the short drama editor.
const $ = (id) => document.getElementById(id);

let projectState = null;
let selectedShotId = "SHOT-001";
let activeMode = "keyframe"; // "keyframe" | "video" | "script"
let isBusy = false;
let hostSdk = null;

let capabilities = {};
let chatModel = null;
let defaultChatModel;
let hostImageModel = null;
let imageEngine = "local";
let imageBindingDetail = "正在读取项目绑定…";
let projectModelsRevision = 0;
let modelPending = null;
const talkHistory = [];
const shotDrafts = new Map();
const inspectorFields = {
  subtitleText: "rail-dialogue-input",
  videoPrompt: "rail-prompt-input",
  cameraShot: "shot-framing",
  cameraAngle: "shot-angle",
  cameraMovement: "shot-movement",
  actionText: "shot-actions",
  locationId: "shot-location",
};

function readInspector() {
  return {
    ...Object.fromEntries(
      Object.entries(inspectorFields).map(([field, id]) => [
        field,
        $(id).value,
      ]),
    ),
    characterIds: [...$("shot-cast").querySelectorAll("input:checked")].map(
      (input) => input.value,
    ),
  };
}

function applyReplacement(response) {
  applyResponse(response);
  shotDrafts.clear();
  talkHistory.length = 0;
  $("script-editor-textarea").value = projectState.scriptText;
}

const videoEngines = [
  {
    mode: "studio-ffmpeg",
    label: "本地 FFmpeg",
    description: "运镜预览",
    capability: "ffmpegAvailable",
  },
  {
    mode: "seedance",
    label: "Seedance",
    description: "火山方舟",
    capability: "seedanceKeyConfigured",
    keyName: "ARK_API_KEY",
  },
  {
    mode: "minimax",
    label: "MiniMax H3",
    description: "MiniMax",
    capability: "minimaxKeyConfigured",
    keyName: "MINIMAX_API_KEY",
  },
];

const narrowLayout = window.matchMedia("(max-width: 900px)");

let noticeTimer = null;
function showNotice(text, ms = 6000) {
  const el = $("notice");
  if (!el) return;
  el.textContent = text;
  el.hidden = false;
  clearTimeout(noticeTimer);
  if (ms > 0) {
    noticeTimer = setTimeout(() => {
      el.hidden = true;
    }, ms);
  }
}

function setView(view) {
  const app = $("app");
  if (app) app.dataset.view = view;
  if (view === "start") {
    $("vid-preview-player").pause();
    renderRecentEpisodes();
  }
}

function setMode(mode) {
  activeMode = mode;
  for (const m of ["keyframe", "video", "script"]) {
    const tab = $(`tab-mode-${m}`);
    const pane = $(`pane-${m}`);
    if (tab) {
      tab.classList.toggle("active", m === mode);
      tab.setAttribute("aria-pressed", String(m === mode));
    }
    if (pane) pane.hidden = m !== mode;
  }
  if (mode !== "video") $("vid-preview-player").pause();
  const askTarget = $("ask-target-select");
  if (askTarget) askTarget.value = mode;
  updateRailContext();
}

async function apiRequest(path, method = "GET", body = null) {
  const opts = { method, headers: {} };
  if (body !== null) {
    opts.headers["content-type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(`../api${path}`, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.state) {
      applyResponse(data);
      renderStudio();
    }
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

async function loadSdk() {
  if (hostSdk) return hostSdk;
  try {
    const sdkUrl = "../sdk/workbench.js";
    hostSdk = await import(sdkUrl);
    return hostSdk;
  } catch {
    return null;
  }
}

function applyResponse(response) {
  projectState = response.state ?? projectState;
  capabilities = response.capabilities ?? capabilities;
  if (response.aiRuntime) chatModel = response.aiRuntime.activeModel;
}

function projectApi(path) {
  return new URL(`../../../../../${path}`, import.meta.url);
}

async function refreshProjectModels() {
  const revision = ++projectModelsRevision;
  const chat = hostSdk?.getChatModel?.().catch(() => undefined);
  const image = fetch(projectApi("models/tool-bindings"))
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);
  const [model, bindings] = await Promise.all([chat, image]);
  if (revision !== projectModelsRevision) return;
  defaultChatModel = model;
  const imageBindings = bindings?.bindings?.filter(
    (entry) => entry.key === "t2i" || entry.key?.endsWith(":t2i"),
  );
  const binding =
    imageBindings?.find(
      (entry) => entry.package === "@penguinharness/multimodal-tools",
    ) ?? imageBindings?.find((entry) => !entry.package);
  hostImageModel = binding?.model ?? null;
  if (!hostImageModel?.modelId) imageEngine = "local";
  imageBindingDetail = hostImageModel?.modelId
    ? [hostImageModel.provider, "项目绑定"].filter(Boolean).join(" · ")
    : !bindings
      ? "暂时无法读取项目绑定"
      : binding
        ? "项目尚未绑定图像模型"
        : "项目尚未启用图像工具";
  renderModelControls();
}

async function generateHostImage(shot, instruction) {
  const shotPath = `/shots/${encodeURIComponent(shot.shotId)}/host-image`;
  const job = await apiRequest(shotPath, "POST", {});
  const response = await fetch(projectApi("multimodal-tools/t2i/run"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      sessionId: job.sessionId,
      text: [
        shot.compiledPrompt,
        $("rail-prompt-input").value.trim(),
        instruction,
      ]
        .filter(Boolean)
        .join("\n"),
      aspectRatio: "16:9",
    }),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error?.message || "宿主图像模型暂不可用。");
  const asset = result.files?.find((file) =>
    file.mimeType?.startsWith("image/"),
  );
  if (!asset?.name || !/^[\w.-]+$/.test(asset.name) || asset.name === "..") {
    throw new Error("宿主模型未返回图像。");
  }
  const media = await fetch(
    projectApi(
      `multimodal-tools/sessions/${encodeURIComponent(job.sessionId)}/files/${encodeURIComponent(asset.name)}`,
    ),
  );
  if (!media.ok) throw new Error("无法读取宿主生成的图像。");
  const blob = await media.blob();
  if (blob.size > 4.5 * 1024 * 1024) throw new Error("图像超过 4.5 MB。");
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("无法读取生成的图像。"));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
  return apiRequest(shotPath, "PUT", {
    updatedAt: job.updatedAt,
    projectUpdatedAt: job.projectUpdatedAt,
    imageBase64: dataUrl.split(",", 2)[1],
  });
}

function currentVideoEngine() {
  const mode = projectState?.providerConfig?.mode || "studio-ffmpeg";
  return videoEngines.find((engine) => engine.mode === mode) ?? videoEngines[0];
}

function modelName(model, fallback) {
  return model?.label || model?.modelId || fallback;
}

function videoAvailability(engine) {
  if (capabilities.ffmpegAvailable === undefined) return "正在读取服务器状态";
  if (!capabilities.ffmpegAvailable) return "服务器未安装 FFmpeg";
  if (!capabilities[engine.capability])
    return `服务器未配置 API 密钥（${engine.keyName}）`;
  return "";
}

function renderModelControls() {
  const effectiveChat = chatModel ?? defaultChatModel;
  const video = currentVideoEngine();
  const activeImage = imageEngine === "host" ? hostImageModel : null;
  const labels = {
    chat: [
      "剧本模型",
      modelName(
        effectiveChat,
        defaultChatModel === null ? "本地规则" : "项目默认",
      ),
    ],
    image: ["首帧模型", modelName(activeImage, "本地 SVG 画稿")],
    video: ["视频模型", video.label],
  };

  for (const button of document.querySelectorAll("[data-model-kind]")) {
    const kind = button.dataset.modelKind;
    const [role, name] = labels[kind];
    const unavailable = kind === "video" && videoAvailability(video);
    const label = unavailable ? `${name} · 不可用` : name;
    button.querySelector(".model-value").textContent = label;
    button.title = `${role} · ${label}`;
    button.setAttribute("aria-label", button.title);
    if (kind === "chat") {
      button.disabled = !hostSdk?.chooseChatModel || modelPending !== null;
      button.setAttribute("aria-expanded", String(modelPending === "chat"));
    }
  }

  $("model-chat-detail").textContent = chatModel
    ? [chatModel.provider, "本工作台指定"].filter(Boolean).join(" · ")
    : defaultChatModel
      ? [defaultChatModel.provider, "项目默认"].filter(Boolean).join(" · ")
      : defaultChatModel === null
        ? "项目尚无默认模型，创作时使用本地规则。"
        : "跟随项目默认设置。";
  $("model-use-default").hidden = !chatModel;
  $("model-use-default").disabled = modelPending !== null;
  $("model-image-label").textContent = modelName(
    hostImageModel,
    "项目图像模型",
  );
  $("model-image-detail").textContent = imageBindingDetail;

  for (const input of document.querySelectorAll('[name="image-model"]')) {
    input.checked = imageEngine === input.value;
    input.disabled =
      modelPending !== null ||
      (input.value === "host" && !hostImageModel?.modelId);
  }

  for (const input of document.querySelectorAll('[name="video-model"]')) {
    const engine = videoEngines.find((option) => option.mode === input.value);
    const unavailable = videoAvailability(engine);
    const provider =
      engine.mode === "seedance"
        ? capabilities.seedanceModelId || engine.description
        : engine.description;
    const detail =
      engine.mode === "studio-ffmpeg" ? provider : `云端生成 · ${provider}`;
    input.checked = engine.mode === video.mode;
    input.disabled = Boolean(unavailable) || modelPending !== null;
    input.parentElement.querySelector("small").textContent =
      unavailable || detail;
  }

  $("dialog-open-host-settings-btn").hidden =
    !hostSdk?.openModelSettings || $("models-dialog").dataset.scope === "video";
}

function showModelError(message) {
  if ($("models-dialog").open) {
    $("model-settings-error").textContent = message;
    $("model-settings-error").hidden = false;
  } else {
    showNotice(message);
  }
}

async function setChatModel(pick) {
  if (isBusy || modelPending || (pick && !hostSdk?.chooseChatModel)) return;
  isBusy = true;
  modelPending = pick ? "chat" : "reset";
  $("model-settings-error").hidden = true;
  renderModelControls();
  try {
    const next = pick
      ? await hostSdk.chooseChatModel(chatModel ?? defaultChatModel)
      : null;
    if (pick && !next?.modelId) return;
    const response = await apiRequest(
      "/ai/model",
      "POST",
      next
        ? { provider: next.provider, modelId: next.modelId, label: next.label }
        : {},
    );
    chatModel = response.aiRuntime?.activeModel ?? null;
  } catch (err) {
    showModelError(`切换剧本模型失败：${err.message}`);
  } finally {
    isBusy = false;
    modelPending = null;
    renderModelControls();
  }
}

async function setVideoEngine(mode) {
  const engine = videoEngines.find((option) => option.mode === mode);
  if (isBusy || modelPending || !engine || videoAvailability(engine)) {
    renderModelControls();
    return;
  }
  isBusy = true;
  modelPending = "video";
  $("model-settings-error").hidden = true;
  renderModelControls();
  try {
    applyResponse(await apiRequest("/provider", "PUT", { mode }));
  } catch (err) {
    showModelError(`切换视频模型失败：${err.message}`);
  } finally {
    isBusy = false;
    modelPending = null;
    renderModelControls();
  }
}

function bindModelControls() {
  const dialog = $("models-dialog");
  let dialogOpener = null;
  dialog.addEventListener("close", () => {
    dialogOpener?.setAttribute("aria-expanded", "false");
    dialogOpener = null;
  });
  for (const engine of videoEngines) {
    const row = document.createElement("label");
    row.className = "model-option";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "video-model";
    input.value = engine.mode;
    const text = document.createElement("span");
    const detail = document.createElement("small");
    text.append(engine.label, " ", detail);
    row.append(input, text);
    $("model-video-options").append(row);
    input.addEventListener("change", () => void setVideoEngine(input.value));
  }

  for (const input of document.querySelectorAll('[name="image-model"]')) {
    input.addEventListener("change", () => {
      if (!isBusy) imageEngine = input.value;
      renderModelControls();
    });
  }
  for (const button of document.querySelectorAll('[data-model-kind="chat"]')) {
    button.addEventListener("click", async () => {
      await setChatModel(true);
      if (button.getClientRects().length) button.focus();
    });
  }
  $("model-use-default").addEventListener(
    "click",
    () => void setChatModel(false),
  );

  for (const button of document.querySelectorAll("[data-model-open]")) {
    button.setAttribute("aria-controls", dialog.id);
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => {
      const scope = button.dataset.modelOpen;
      dialog.dataset.scope = scope;
      dialogOpener = button;
      button.setAttribute("aria-expanded", "true");
      for (const section of dialog.querySelectorAll("[data-model-section]")) {
        section.hidden =
          scope !== "all" && section.dataset.modelSection !== scope;
      }
      $("model-settings-error").hidden = true;
      renderModelControls();
      dialog.showModal();
      if (scope !== "video") void refreshProjectModels();
    });
  }
  $("dialog-open-host-settings-btn").addEventListener("click", async () => {
    $("model-settings-error").hidden = true;
    try {
      await hostSdk?.openModelSettings?.();
      void refreshProjectModels();
    } catch (err) {
      showModelError(`打开项目模型设置失败：${err.message}`);
    }
  });
  window.addEventListener("focus", () => {
    if (!isBusy && !document.hidden) void refreshProjectModels();
  });
}

/**
 * 为每个分镜获取或生成高清 16:9 SVG 首帧图
 */
function shotKeyframeSrc(shot, idx) {
  if (shot?.keyframeFileName) {
    return `../api/shots/${encodeURIComponent(shot.shotId)}/host-image?h=${encodeURIComponent(shot.keyframeFileName)}`;
  }
  if (shot.keyframeDataUrl && shot.keyframeDataUrl.startsWith("data:image/")) {
    return shot.keyframeDataUrl;
  }
  const paletteMap = {
    "cold-rain": {
      bg1: "#0f172a",
      bg2: "#1e293b",
      accent: "#38bdf8",
      glow: "#0ea5e9",
    },
    "warm-amber": {
      bg1: "#1c1917",
      bg2: "#3f2e21",
      accent: "#f59e0b",
      glow: "#fbbf24",
    },
    "cinema-contrast": {
      bg1: "#090d16",
      bg2: "#1e1b4b",
      accent: "#22d3ee",
      glow: "#a855f7",
    },
    "dream-soft": {
      bg1: "#0c1a17",
      bg2: "#16302b",
      accent: "#34d399",
      glow: "#10b981",
    },
  };
  const pal = paletteMap[shot.visualGrade] || paletteMap["cold-rain"];
  const safeTitle = escapeXml(shot.title || shot.shotId);
  const safeCam = escapeXml(
    `${shot.cameraShot || "中景"} · ${shot.cameraMovement || "推进"} · ${shot.durationSec || 6}s`,
  );
  const safeDialogue = escapeXml((shot.subtitleText || "").slice(0, 44));
  const safePrompt = escapeXml(
    (shot.startFrameDesc || shot.videoPrompt || "").slice(0, 62),
  );

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    <defs>
      <linearGradient id="bg-${idx}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${pal.bg1}"/>
        <stop offset="100%" stop-color="${pal.bg2}"/>
      </linearGradient>
      <radialGradient id="glow-${idx}" cx="50%" cy="42%" r="48%">
        <stop offset="0%" stop-color="${pal.glow}" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="${pal.bg1}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1280" height="720" fill="url(#bg-${idx})"/>
    <rect width="1280" height="720" fill="url(#glow-${idx})"/>
    <line x1="0" y1="510" x2="1280" y2="510" stroke="${pal.accent}" stroke-opacity="0.3" stroke-width="2"/>
    <rect x="150" y="130" width="220" height="380" rx="8" fill="#111827" fill-opacity="0.55" stroke="${pal.accent}" stroke-opacity="0.24"/>
    <rect x="430" y="95" width="260" height="415" rx="8" fill="#111827" fill-opacity="0.45" stroke="${pal.accent}" stroke-opacity="0.2"/>
    <rect x="760" y="150" width="320" height="360" rx="8" fill="#111827" fill-opacity="0.5" stroke="${pal.accent}" stroke-opacity="0.22"/>
    <ellipse cx="640" cy="520" rx="190" ry="28" fill="${pal.accent}" fill-opacity="0.2"/>
    <circle cx="640" cy="310" r="44" fill="#1e293b" stroke="${pal.accent}" stroke-width="3"/>
    <path d="M582 490 L604 366 L676 366 L698 490 Z" fill="#1e293b" stroke="${pal.accent}" stroke-width="3"/>
    <rect x="36" y="28" width="1208" height="54" rx="10" fill="#090d16" fill-opacity="0.76"/>
    <rect x="52" y="42" width="8" height="26" rx="4" fill="${pal.accent}"/>
    <text x="74" y="61" fill="#ffffff" font-family="system-ui, sans-serif" font-size="22" font-weight="700">${escapeXml(shot.shotId)} · ${safeTitle}</text>
    <text x="1220" y="60" text-anchor="end" fill="#cbd5e1" font-family="system-ui, sans-serif" font-size="18">${safeCam}</text>
    <text x="640" y="575" text-anchor="middle" fill="#94a3b8" font-family="system-ui, sans-serif" font-size="18">${safePrompt}</text>
    <rect x="140" y="615" width="1000" height="58" rx="12" fill="#000000" fill-opacity="0.68"/>
    <text x="640" y="651" text-anchor="middle" fill="#fef08a" font-family="system-ui, sans-serif" font-size="23" font-weight="600">${safeDialogue || "（环境音与镜头运动）"}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getSelectedShot() {
  if (!projectState?.shots?.length) return null;
  return (
    projectState.shots.find((s) => s.shotId === selectedShotId) ||
    projectState.shots[0]
  );
}

/**
 * 渲染首页「最近编辑」剧集列表
 */
function renderRecentEpisodes() {
  const list = $("recent-episodes");
  if (!list) return;
  list.innerHTML = "";

  if (!projectState) return;

  const li = document.createElement("li");
  li.className = "file-row";
  const openBtn = document.createElement("button");
  openBtn.type = "button";
  openBtn.className = "file-open-btn";
  openBtn.textContent = projectState.title || "未命名短剧";
  openBtn.onclick = () => setView("editor");

  const shotsCell = document.createElement("span");
  shotsCell.className = "file-meta-cell";
  shotsCell.textContent = `${projectState.shots.length} 镜 · 计划 ${projectState.targetDurationSec}s`;

  const styleCell = document.createElement("span");
  styleCell.className = "file-meta-cell";
  styleCell.textContent = projectState.genre;
  li.append(openBtn, shotsCell, styleCell);
  list.appendChild(li);
}

/**
 * 渲染编辑器全部视图（顶部标题、左侧 16:9 缩略图栏、中央焦点画布、右侧 AI 精修栏）
 */
function renderStudio() {
  if (!projectState) return;
  const shots = projectState.shots || [];
  if (!shots.some((s) => s.shotId === selectedShotId) && shots.length > 0) {
    selectedShotId = shots[0].shotId;
  }

  const totalDur = shots.reduce(
    (acc, s) => acc + (Number(s.durationSec) || 5),
    0,
  );
  const cleanTitle = String(projectState.title || "未命名短剧").replace(
    /^《|》$/g,
    "",
  );
  $("project-title").textContent = `《${cleanTitle}》`;
  $("project-sync-meta").textContent = `${shots.length} 镜 · ${totalDur}s`;
  $("shot-rail-count").textContent = `共 ${shots.length} 镜 (${totalDur}s)`;

  // 1. 左侧 16:9 分镜缩略图列表
  const thumbsList = $("shot-thumbs-list");
  thumbsList.innerHTML = "";
  shots.forEach((shot, idx) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `shot-thumb-btn${shot.shotId === selectedShotId ? " active" : ""}`;
    btn.setAttribute("aria-pressed", String(shot.shotId === selectedShotId));
    const thumbSrc = escapeXml(shotKeyframeSrc(shot, idx));
    btn.innerHTML = `
      <div class="shot-thumb-visual">
        <img src="${thumbSrc}" alt="${escapeXml(shot.title)}" loading="lazy" />
        <span class="shot-thumb-num">${idx + 1}</span>
      </div>
      <div class="shot-thumb-caption">
        <strong>${escapeXml(shot.title)}</strong>
        <small>v${shot.version || 1} · ${shot.durationSec || 5}s</small>
      </div>
    `;
    btn.onclick = () => {
      selectedShotId = shot.shotId;
      if (activeMode === "script") {
        setMode("keyframe");
      }
      renderStudio();
    };
    li.appendChild(btn);
    thumbsList.appendChild(li);
  });

  // 2. 中央画布：当前选中镜头
  const currentShot = getSelectedShot();
  const currentIndex = shots.findIndex((s) => s.shotId === currentShot?.shotId);

  if (currentShot) {
    const badgeText = `第 ${currentIndex + 1} / ${shots.length} 镜`;
    const kfSrc = shotKeyframeSrc(currentShot, currentIndex);
    const subtitle = currentShot.subtitleText || "";

    // 工作面 A：16:9 分镜生图
    $("kf-shot-badge").textContent = badgeText;
    $("kf-shot-title").textContent = currentShot.title;
    $("kf-shot-meta").textContent =
      `${currentShot.cameraShot || "中景"} · ${currentShot.cameraAngle || "平视"} · ${currentShot.durationSec || 5}s`;
    $("kf-preview-img").src = kfSrc;
    $("kf-dialogue-preview").textContent = subtitle
      ? `台词 / 旁白：「${subtitle}」`
      : `画面描述：${currentShot.startFrameDesc || "电影分镜构图"}`;
    $("kf-prev-btn").disabled = currentIndex <= 0;
    $("kf-next-btn").disabled = currentIndex >= shots.length - 1;

    const camera = $("kf-camera-type-select");
    camera.querySelector("option[data-custom]")?.remove();
    const savedFraming = currentShot.cameraShot || "中景";
    let framing = [...camera.options].find(
      (option) => option.value === savedFraming,
    );
    if (!framing) {
      framing = new Option(savedFraming, savedFraming);
      framing.dataset.custom = "";
      camera.add(framing, 0);
    }
    camera.value = framing.value;

    // 工作面 B：16:9 动态视频（使用后端真实路由 ../api/videos/:shotId）
    $("vid-shot-badge").textContent = badgeText;
    $("vid-shot-title").textContent = currentShot.title;
    const hashShort = (currentShot.videoSha256 || "").slice(0, 8) || "locked";
    $("vid-shot-meta").textContent = currentShot.lastError
      ? `渲染未完成 · ${currentShot.videoSha256 ? "可播放上一版" : currentShot.lastError}`
      : `v${currentShot.version || 1} · 计划 ${currentShot.durationSec}s · #${hashShort}`;
    $("vid-rerender-btn").textContent =
      currentShot.status === "failed" ? "重试本镜视频" : "渲染本镜视频";
    $("vid-dialogue-preview").textContent = subtitle
      ? `内嵌字幕：「${subtitle}」`
      : `运镜与音效：${currentShot.cameraMovement || "自然推进"} · ${currentShot.audioCue || "环境音轨"}`;
    $("vid-prev-btn").disabled = currentIndex <= 0;
    $("vid-next-btn").disabled = currentIndex >= shots.length - 1;

    const videoUrl = `../api/videos/${encodeURIComponent(currentShot.shotId)}?v=${currentShot.version || 1}&h=${hashShort}`;
    const vidPlayer = $("vid-preview-player");
    if (vidPlayer) {
      vidPlayer.poster = kfSrc;
      if (!currentShot.videoSha256) {
        vidPlayer.removeAttribute("src");
        delete vidPlayer.dataset.loadedSrc;
        vidPlayer.load();
      } else if (vidPlayer.dataset.loadedSrc !== videoUrl) {
        vidPlayer.dataset.loadedSrc = videoUrl;
        vidPlayer.src = videoUrl;
      }
    }
    const dlLink = $("vid-download-link");
    if (dlLink) {
      dlLink.hidden = !currentShot.videoSha256;
      dlLink.href = `../api/videos/${encodeURIComponent(currentShot.shotId)}?download=1&v=${currentShot.version || 1}`;
      dlLink.download = `${currentShot.shotId}-v${currentShot.version || 1}.mp4`;
    }
    if (currentShot.motionEffect && $("vid-motion-select")) {
      $("vid-motion-select").value = currentShot.motionEffect;
    }
    if (currentShot.visualGrade && $("vid-palette-select")) {
      $("vid-palette-select").value = currentShot.visualGrade;
    }

    const draft = shotDrafts.get(currentShot.shotId);
    const values = {
      ...currentShot,
      videoPrompt: currentShot.videoPrompt || currentShot.startFrameDesc || "",
      actionText: (currentShot.actionBeats || []).join("\n"),
      ...draft,
    };
    for (const [field, id] of Object.entries(inspectorFields)) {
      if (field !== "locationId") $(id).value = values[field] ?? "";
    }
    $("shot-location").replaceChildren(
      ...projectState.locations.map(
        (item) =>
          new Option(
            item.name,
            item.locationId,
            false,
            item.locationId === values.locationId,
          ),
      ),
    );
    const cast = $("shot-cast");
    cast.replaceChildren(cast.querySelector("legend"));
    for (const character of projectState.characters) {
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = character.characterId;
      input.checked =
        values.characterIds?.includes(character.characterId) ?? false;
      const label = document.createElement("label");
      label.append(input, character.name);
      cast.append(label);
    }
    $("rail-isolation-note").textContent = draft ? "有未保存的分镜改动" : "";
  }

  // 工作面 C：剧本正文与角色设定锁（对应 DramaProjectState.scriptText）
  const scriptArea = $("script-editor-textarea");
  if (scriptArea && document.activeElement !== scriptArea) {
    scriptArea.value = projectState.scriptText || "";
  }
  renderLocksSection();
  updateRailContext();
  renderTalkHistory();
  renderRecentEpisodes();
}

function renderLocksSection() {
  if (!projectState) return;
  const chars = projectState.characters || [];
  const locs = projectState.locations || [];

  $("char-lock-summary").textContent =
    `已锁定 ${chars.length} 位核心角色跨镜头外观`;
  $("loc-lock-summary").textContent =
    `已锁定 ${locs.length} 处场景主光色温与环境`;

  const charBox = $("character-locks-list");
  charBox.innerHTML = "";
  for (const ch of chars) {
    const roleLabel =
      ch.roleType === "protagonist"
        ? "主角"
        : ch.roleType === "supporting"
          ? "对手戏"
          : "角色";
    const metaLabel = ch.speciesOrAge
      ? `${roleLabel} · ${ch.speciesOrAge}`
      : roleLabel;
    const div = document.createElement("div");
    div.className = "lock-card";
    div.innerHTML = `
      <div class="lock-card-top">
        <strong>${escapeXml(ch.name)} (${escapeXml(metaLabel)})</strong>
        <span class="muted-note">跨镜头锁定</span>
      </div>
      <input type="text" value="${escapeXml(ch.identityAnchors || ch.summary || "")}" title="角色外貌与服装一致性锚点（修改后失焦自动同步）" />
    `;
    const anchorInput = div.querySelector("input[type='text']");
    anchorInput.onchange = async () => {
      const updated = {
        ...ch,
        identityAnchors: anchorInput.value.trim() || ch.identityAnchors,
      };
      try {
        const res = await apiRequest("/consistency", "PUT", {
          character: updated,
        });
        if (res?.state) {
          projectState = res.state;
          renderStudio();
          showNotice(
            `已更新角色「${ch.name}」造型锁并同步至全剧 ${projectState.shots.length} 个分镜`,
          );
        }
      } catch (err) {
        showNotice(`更新角色锁失败：${err.message}`);
      }
    };
    charBox.appendChild(div);
  }

  const locBox = $("location-locks-list");
  locBox.innerHTML = "";
  for (const loc of locs) {
    const metaLabel =
      [loc.timeOfDay, loc.weather].filter(Boolean).join(" · ") ||
      loc.lightingMood ||
      "主场景";
    const div = document.createElement("div");
    div.className = "lock-card";
    div.innerHTML = `
      <div class="lock-card-top">
        <strong>${escapeXml(loc.name)} (${escapeXml(metaLabel)})</strong>
        <span class="muted-note">光影已锁定</span>
      </div>
      <input type="text" value="${escapeXml(loc.visualAnchors || loc.lightingMood || loc.summary || "")}" title="场景光影与空间一致性锚点（修改后失焦自动同步）" />
    `;
    const anchorInput = div.querySelector("input[type='text']");
    anchorInput.onchange = async () => {
      const updated = {
        ...loc,
        visualAnchors: anchorInput.value.trim() || loc.visualAnchors,
      };
      try {
        const res = await apiRequest("/consistency", "PUT", {
          location: updated,
        });
        if (res?.state) {
          projectState = res.state;
          renderStudio();
          showNotice(`已更新场景「${loc.name}」光影锁并同步至全剧分镜`);
        }
      } catch (err) {
        showNotice(`更新场景锁失败：${err.message}`);
      }
    };
    locBox.appendChild(div);
  }
}

function updateRailContext() {
  const ctxEl = $("ask-context");
  if (!ctxEl || !projectState) return;
  const shot = getSelectedShot();
  const target = $("ask-target-select")?.value || activeMode;
  const description =
    target === "script"
      ? "全剧剧本"
      : `${shot?.shotId || ""} ${target === "video" ? "视频" : "首帧画稿"}`;
  ctxEl.textContent = `当前修改：${description}`;
}

function renderTalkHistory() {
  const list = $("talk");
  if (!list) return;
  list.innerHTML = "";
  if (talkHistory.length === 0) {
    const hint = document.createElement("li");
    hint.className = "hint";
    hint.textContent =
      "可直接用自然语言告诉 AI 如何修改当前分镜画面、单镜视频或全剧剧本；重绘单镜时其余镜头保持 100% 锁定。";
    list.appendChild(hint);
    return;
  }
  for (const item of talkHistory) {
    const li = document.createElement("li");
    li.className = item.role === "user" ? "me" : "ai";
    li.textContent = item.text;
    list.appendChild(li);
  }
  list.scrollTop = list.scrollHeight;
}

/**
 * 载入预设剧集（调用后端 POST /preset/load）
 */
async function loadPresetProject(presetId, enterEditor = true) {
  if (isBusy || !(await confirmReplacement())) return;
  isBusy = true;
  try {
    const res = await apiRequest("/preset/load", "POST", { presetId });
    if (res?.state) {
      applyReplacement(res);
      renderModelControls();
      selectedShotId = projectState.shots?.[0]?.shotId || "SHOT-001";
      renderStudio();
      if (enterEditor) {
        setView("editor");
        setMode("keyframe");
      }
      showNotice(
        `已载入示例剧集《${projectState.title}》（共 ${projectState.shots?.length || 0} 镜）`,
      );
    }
  } catch (err) {
    showNotice(`载入失败：${err.message}`);
  } finally {
    isBusy = false;
  }
}

function confirmAction(message, action) {
  const dialog = $("confirm-dialog");
  $("confirm-message").textContent = message;
  $("confirm-submit-btn").textContent = action;
  dialog.returnValue = "cancel";
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener(
      "close",
      () => resolve(dialog.returnValue === "confirm"),
      { once: true },
    );
  });
}

async function confirmReplacement() {
  return (
    !projectState ||
    (await confirmAction(
      `工作台保存一集短剧。继续会替换${projectState.title}的剧本、分镜和视频。`,
      "替换当前剧集",
    ))
  );
}

function setCreationSource() {
  const importing = $("start-source-select").value === "script";
  $("start-prompt-label").textContent = importing
    ? "导入单集剧本"
    : "从短剧创意开始";
  $("start-prompt").placeholder = importing
    ? "粘贴单集剧本，保留角色、场景、动作和台词。"
    : "例如：末班地铁上，程序员收到十分钟后自己的求救视频。";
  $("start-genre-select").hidden = importing;
  $("start-count-select").hidden = importing;
  $("start-create-btn").textContent = importing ? "拆解剧本" : "生成剧本与分镜";
}

async function handleCreateFromIdea(event) {
  event.preventDefault();
  if (isBusy) return;
  const prompt = $("start-prompt");
  const text = prompt.value.trim();
  if (!text) {
    showNotice("请输入短剧创意或单集剧本。");
    prompt.focus();
    return;
  }
  if (!(await confirmReplacement())) return;

  const importing = $("start-source-select").value === "script";
  const endpoint = importing ? "/script/breakdown" : "/script/from-idea";
  const body = importing
    ? { scriptText: text }
    : {
        idea: text,
        genre: $("start-genre-select").value,
        shotCount: Number($("start-count-select").value),
      };
  isBusy = true;
  const button = $("start-create-btn");
  button.disabled = true;
  button.textContent = "正在准备分镜…";

  try {
    const response = await apiRequest(endpoint, "POST", body);
    applyReplacement(response);
    selectedShotId = projectState.shots[0]?.shotId;
    prompt.value = "";
    setView("editor");
    setMode("keyframe");
    renderStudio();
    showNotice(
      response.aiRuntime?.taskLabel || `已生成 ${projectState.shots.length} 镜`,
    );
  } catch (err) {
    showNotice(`生成失败：${err.message}`);
  } finally {
    isBusy = false;
    button.disabled = false;
    setCreationSource();
  }
}

/**
 * 重绘当前分镜首帧画面（调用后端 POST /shots/:shotId/generate-image）
 */
async function handleRegenerateKeyframe(customInstruction = "") {
  const shot = getSelectedShot();
  if (!shot || isBusy) return;
  isBusy = true;
  const btn = $("kf-regen-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "生图中…";
  }
  try {
    const cameraShot = $("kf-camera-type-select")?.value || shot.cameraShot;
    const instruction =
      customInstruction || `调整为${cameraShot}，强化电影光影层次与主体细节`;
    if (imageEngine === "host") {
      applyResponse(await generateHostImage(shot, instruction));
      renderStudio();
      showNotice(`已使用 ${hostImageModel.modelId} 生成 ${shot.shotId} 首帧`);
      return true;
    }
    const res = await apiRequest(
      `/shots/${encodeURIComponent(shot.shotId)}/generate-image`,
      "POST",
      {
        instruction,
        cameraShot,
        videoPrompt: $("rail-prompt-input")?.value || shot.videoPrompt,
      },
    );
    if (res?.state) {
      projectState = res.state;
      renderStudio();
      showNotice(`已重绘 ${shot.shotId} 的本地分镜画稿`);
      return true;
    }
  } catch (err) {
    showNotice(`生图失败：${err.message}`);
  } finally {
    isBusy = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = "重绘本镜画面";
    }
  }
}

/**
 * 重新渲染当前单镜动态视频（调用后端 POST /shots/:shotId/rerender，其余镜头 SHA-256 锁定不变）
 */
async function handleRerenderShotVideo(customInstruction = "") {
  const shot = getSelectedShot();
  if (!shot || isBusy) return;
  const engine = currentVideoEngine();
  const unavailable = videoAvailability(engine);
  if (unavailable) {
    showNotice(`${engine.label} 当前不可用。 ${unavailable}。`);
    return;
  }
  if (
    engine.mode !== "studio-ffmpeg" &&
    !(await confirmAction(
      `使用 ${engine.label} 渲染 ${shot.shotId} 会调用视频服务。`,
      "确认渲染",
    ))
  )
    return;
  isBusy = true;
  const btn = $("vid-rerender-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "渲染视频中…";
  }
  try {
    const motionEffect =
      $("vid-motion-select")?.value || shot.motionEffect || "slow-push-in";
    const visualGrade =
      $("vid-palette-select")?.value || shot.visualGrade || "cold-rain";
    const subtitleText = $("rail-dialogue-input")?.value ?? shot.subtitleText;
    const basePrompt = $("rail-prompt-input")?.value || shot.videoPrompt;
    const videoPrompt = customInstruction
      ? `${basePrompt} (${customInstruction})`
      : basePrompt;

    const action = shot.status === "failed" ? "retry" : "rerender";
    const res = await apiRequest(
      `/shots/${encodeURIComponent(shot.shotId)}/${action}`,
      "POST",
      {
        videoPrompt,
        subtitleText,
        motionEffect,
        visualGrade,
        confirmedProvider: engine.mode,
      },
    );
    if (res?.state) {
      applyResponse(res);
      renderStudio();
      const updated = res.shot;
      const verified = res.isolationCheck?.untouchedHashesVerified;
      showNotice(
        `已渲染 ${shot.shotId} v${updated.version}（${engine.label}）${verified ? "，已校验其余镜头的文件和顺序" : ""}`,
      );
      return true;
    }
  } catch (err) {
    showNotice(`渲染视频失败：${err.message}`);
  } finally {
    isBusy = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent =
        getSelectedShot()?.status === "failed"
          ? "重试本镜视频"
          : "渲染本镜视频";
    }
  }
}

function episodeExport() {
  const info = projectState?.lastExport;
  const shots = [...(projectState?.shots || [])].sort(
    (a, b) => a.order - b.order,
  );
  if (
    info?.formatVersion === 1 &&
    info.shotCount === shots.length &&
    shots.every(
      (shot, index) =>
        shot.shotId === info.shotOrder[index] &&
        shot.videoSha256 === info.shotHashes[shot.shotId],
    )
  )
    return info;
}

function updatePlayerExport(info = episodeExport()) {
  const download = $("player-download-mp4");
  download.hidden = !info;
  if (info) {
    download.href = `../api/episode/download?download=1&h=${info.sha256}`;
    download.download = info.fileName;
  }
}

function openPlayerDialog() {
  if (!projectState) return;
  const shots = projectState.shots;
  const available = shots.filter((shot) => shot.videoSha256);
  const info = episodeExport();
  $("player-dialog-title").textContent = `${projectState.title} · 放映与导出`;
  $("player-dialog-meta").textContent = info
    ? `${info.shotCount} 镜 · 成片 ${info.durationSec.toFixed(1)} 秒`
    : `${available.length} / ${shots.length} 镜可播放`;
  $("player-play-all-btn").disabled = !available.length;
  $("player-compose-btn").disabled =
    !available.length ||
    available.length !== shots.length ||
    !capabilities.ffmpegAvailable;
  $("player-compose-btn").title = capabilities.ffmpegAvailable
    ? ""
    : "合成成片需要 FFmpeg";
  $("master-video-player").poster = available.length
    ? shotKeyframeSrc(available[0], 0)
    : "";
  updatePlayerExport(info);
  $("player-dialog").showModal();
}

/**
 * 绑定全部事件
 */
function bindEvents() {
  // 首页与编辑器视图切换
  $("start-enter-editor-btn")?.addEventListener("click", () =>
    setView("editor"),
  );
  $("back-home-btn")?.addEventListener("click", () => setView("start"));

  for (const button of document.querySelectorAll(
    "#start-templates button[data-preset]",
  )) {
    button.addEventListener(
      "click",
      () => void loadPresetProject(button.dataset.preset),
    );
  }
  $("start-source-select").addEventListener("change", setCreationSource);
  $("start-ask").addEventListener("submit", handleCreateFromIdea);
  bindModelControls();

  for (const mode of ["keyframe", "video", "script"]) {
    $(`tab-mode-${mode}`).addEventListener("click", () => setMode(mode));
  }
  $("rail-script-btn").addEventListener("click", () => setMode("script"));

  // 文件菜单
  const fileBtn = $("file-menu-btn");
  const fileMenu = $("file-menu");
  if (fileBtn && fileMenu) {
    fileBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = !fileMenu.hidden;
      fileMenu.hidden = open;
      fileBtn.setAttribute("aria-expanded", String(!open));
    });
    document.addEventListener("click", () => {
      fileMenu.hidden = true;
      fileBtn.setAttribute("aria-expanded", "false");
    });
  }

  $("menu-new-idea")?.addEventListener("click", () => setView("start"));
  $("menu-load-cardboard")?.addEventListener(
    "click",
    () => void loadPresetProject("cardboard-house", true),
  );
  $("menu-load-rooftop")?.addEventListener(
    "click",
    () => void loadPresetProject("rainy-rooftop", true),
  );
  $("menu-load-temple")?.addEventListener(
    "click",
    () => void loadPresetProject("mountain-temple", true),
  );
  $("menu-export-json")?.addEventListener("click", () => {
    if (!projectState) return;
    const blob = new Blob([JSON.stringify(projectState, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${projectState.projectId || "short-drama"}-project.json`;
    a.click();
  });

  // 切镜按钮
  const stepShot = (delta) => {
    if (!projectState?.shots?.length) return;
    const idx = projectState.shots.findIndex(
      (s) => s.shotId === selectedShotId,
    );
    const next = projectState.shots[idx + delta];
    if (next) {
      selectedShotId = next.shotId;
      renderStudio();
    }
  };
  $("kf-prev-btn")?.addEventListener("click", () => stepShot(-1));
  $("kf-next-btn")?.addEventListener("click", () => stepShot(1));
  $("vid-prev-btn")?.addEventListener("click", () => stepShot(-1));
  $("vid-next-btn")?.addEventListener("click", () => stepShot(1));

  // 中央生图与视频主操作按钮
  $("kf-regen-btn")?.addEventListener(
    "click",
    () => void handleRegenerateKeyframe(),
  );
  $("kf-to-video-btn")?.addEventListener("click", () => setMode("video"));
  $("vid-rerender-btn")?.addEventListener(
    "click",
    () => void handleRerenderShotVideo(),
  );

  $("add-shot-btn").addEventListener("click", async () => {
    if (!projectState || isBusy) return;
    isBusy = true;
    try {
      const response = await apiRequest("/shots", "POST", {});
      applyResponse(response);
      selectedShotId = response.shot.shotId;
      setMode("keyframe");
      renderStudio();
      showNotice(`已添加 ${selectedShotId}，可编辑分镜后生成视频。`);
    } catch (err) {
      showNotice(`新增分镜失败：${err.message}`);
    } finally {
      isBusy = false;
    }
  });

  // 剧本同步分镜
  $("script-sync-shots-btn")?.addEventListener("click", async () => {
    if (!projectState || isBusy || !(await confirmReplacement())) return;
    const scriptText =
      $("script-editor-textarea")?.value || projectState.scriptText;
    isBusy = true;
    try {
      const res = await apiRequest("/script/breakdown", "POST", { scriptText });
      if (res?.state) {
        applyReplacement(res);
        renderStudio();
        showNotice(
          `已按剧本正文同步拆解为 ${projectState.shots.length} 个分镜`,
        );
      }
    } catch (err) {
      showNotice(`同步分镜失败：${err.message}`);
    } finally {
      isBusy = false;
    }
  });

  // 右侧栏显隐切换
  function setRail(open) {
    $("app").dataset.rail = open ? "on" : "off";
    $("rail-toggle-btn").setAttribute("aria-pressed", String(open));
  }
  setRail(!narrowLayout.matches);
  narrowLayout.addEventListener("change", (event) => setRail(!event.matches));
  $("rail-toggle-btn").addEventListener("click", () => {
    const open = $("app").dataset.rail !== "on";
    setRail(open);
    if (open && narrowLayout.matches)
      $("rail").scrollIntoView({ block: "nearest" });
  });

  $("rail-reset-btn")?.addEventListener("click", () => {
    talkHistory.length = 0;
    renderTalkHistory();
  });

  $("ask-target-select")?.addEventListener("change", updateRailContext);

  document.querySelector(".rail-inspector").addEventListener("input", () => {
    const shot = getSelectedShot();
    if (!shot) return;
    shotDrafts.set(shot.shotId, readInspector());
    $("rail-isolation-note").textContent = "有未保存的分镜改动";
  });

  // 保存本镜文本参数（调用后端 PUT /shots/:shotId）
  $("rail-save-shot-btn")?.addEventListener("click", async () => {
    const shot = getSelectedShot();
    if (!shot || isBusy) return;
    isBusy = true;
    try {
      const { actionText, ...fields } = readInspector();
      const res = await apiRequest(
        `/shots/${encodeURIComponent(shot.shotId)}`,
        "PUT",
        {
          ...fields,
          actionBeats: actionText
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean),
        },
      );
      if (res?.state) {
        shotDrafts.delete(shot.shotId);
        applyResponse(res);
        renderStudio();
        showNotice(`已保存 ${shot.shotId} 的分镜参数`);
      }
    } catch (err) {
      showNotice(`保存失败：${err.message}`);
    } finally {
      isBusy = false;
    }
  });

  $("ask-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isBusy) return;
    const input = $("ask-prompt");
    const instruction = input.value.trim();
    if (!instruction) return;

    const target = $("ask-target-select").value;
    const shot = getSelectedShot();
    let reply;
    try {
      if (target === "script") {
        if (!(await confirmReplacement())) return;
        isBusy = true;
        try {
          const response = await apiRequest("/script/revise", "POST", {
            instruction,
            scriptText: $("script-editor-textarea").value,
          });
          applyReplacement(response);
          reply = response.summary || "已更新剧本与分镜。";
          renderStudio();
        } finally {
          isBusy = false;
        }
      } else if (target === "video") {
        if (await handleRerenderShotVideo(instruction))
          reply = `已重绘 ${shot.shotId} 视频。`;
      } else if (await handleRegenerateKeyframe(instruction)) {
        reply = `已重绘 ${shot.shotId} 的分镜首帧。`;
      }
      if (reply) {
        if (input.value.trim() === instruction) input.value = "";
        talkHistory.push(
          { role: "user", text: instruction },
          { role: "ai", text: reply },
        );
        setMode(target);
        renderTalkHistory();
      }
    } catch (err) {
      showNotice(`修改失败：${err.message}`);
    }
  });

  $("present-episode-btn").addEventListener("click", openPlayerDialog);
  $("menu-download-mp4").addEventListener("click", () => {
    $("file-menu").hidden = true;
    $("file-menu-btn").setAttribute("aria-expanded", "false");
    openPlayerDialog();
  });
  const dialog = $("player-dialog");
  const master = $("master-video-player");
  const stopPlayer = () => {
    master.onended = null;
    master.pause();
    master.removeAttribute("src");
    master.load();
  };
  $("player-close-btn").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", stopPlayer);

  $("player-compose-btn").addEventListener("click", async () => {
    if (isBusy) return;
    isBusy = true;
    const button = $("player-compose-btn");
    button.disabled = true;
    button.textContent = "合成中…";
    $("player-dialog-meta").textContent = "正在合成 MP4…";
    try {
      const response = await apiRequest("/episode/export", "POST", {});
      applyResponse(response);
      if (!dialog.open) return;
      const info = response.exportInfo;
      updatePlayerExport(info);
      $("player-dialog-meta").textContent =
        `${info.shotCount} 镜 · 成片 ${info.durationSec.toFixed(1)} 秒`;
      stopPlayer();
      master.src = `../api/episode/download?download=0&h=${info.sha256}`;
    } catch (err) {
      $("player-dialog-meta").textContent = `合成失败：${err.message}`;
    } finally {
      isBusy = false;
      button.disabled = false;
      button.textContent = "合成 MP4";
    }
  });

  $("player-play-all-btn").addEventListener("click", () => {
    const shots = projectState.shots
      .filter((shot) => shot.videoSha256)
      .sort((a, b) => a.order - b.order);
    stopPlayer();
    let index = 0;
    const playNext = () => {
      if (!dialog.open || index >= shots.length) {
        master.onended = null;
        return;
      }
      const shot = shots[index++];
      $("player-dialog-meta").textContent =
        `分镜 ${shot.order} / ${projectState.shots.length} · ${shot.title}`;
      master.src = `../api/videos/${encodeURIComponent(shot.shotId)}?h=${shot.videoSha256}`;
      master.onended = playNext;
      master.play().catch(() => {});
    };
    playNext();
  });

  // 点击 dialog 背景关闭弹窗
  for (const dialogId of ["models-dialog", "player-dialog", "confirm-dialog"]) {
    const dlg = $(dialogId);
    dlg?.addEventListener("click", (e) => {
      if (e.target === dlg) dlg.close();
    });
  }
}

async function init() {
  bindEvents();
  setCreationSource();
  setMode("keyframe");
  renderModelControls();
  try {
    const data = await apiRequest("/state");
    applyResponse(data);
    if (data.exportInfo === null) delete projectState.lastExport;
    selectedShotId = projectState.shots[0]?.shotId || "SHOT-001";
    $("start-enter-editor-btn").disabled = false;
    renderStudio();
    renderModelControls();
  } catch (err) {
    showNotice(`初始化失败：${err.message}`);
  }
  await loadSdk();
  renderModelControls();
  await refreshProjectModels();
}

void init();
