/**
 * AI 短剧分镜与视频工作台 — 前端交互逻辑
 * 视觉与交互范式对齐 Penguin 官方「AI PPT (slides)」与「图像工作室 (images)」：
 *   1. 启动页 (data-view="start")：新建模板卡片 + 使用 AI 创建（直观三大模型胶囊下拉 + 让 AI 生成）+ 最近编辑剧集列表
 *   2. 编辑器页 (data-view="editor")：顶部单行工具栏 + 左侧 16:9 分镜缩略图轨 + 中央 16:9 唯一视觉焦点画布 + 右侧 AI 对话精修栏
 */

const $ = (id) => document.getElementById(id);

let projectState = null;
let selectedShotId = "SHOT-001";
let activeMode = "keyframe"; // "keyframe" | "video" | "script"
let isBusy = false;
let hostSdk = null;

// 当前选中的三大模型与候选列表
const modelState = {
  chat: { provider: "penguin-go", modelId: "gemini-4-hydrogen", label: "gemini-4-hydrogen (penguin-go)" },
  t2i: { provider: "penguin-go", modelId: "gemini-3.1-flash-image", label: "gemini-3.1-flash-image (penguin-go)" },
  t2v: { provider: "penguin-go", modelId: "gemini-omni-1.2-flash", label: "gemini-omni-1.2-flash (penguin-go)" },
  chatCandidates: [
    { provider: "penguin-go", modelId: "gemini-4-hydrogen" },
    { provider: "penguin-go", modelId: "gemini-4-argon" },
    { provider: "deepseek", modelId: "deepseek-v4-pro" },
    { provider: "deepseek", modelId: "deepseek-flash" },
  ],
  t2iCandidates: [
    { provider: "penguin-go", modelId: "gemini-3.1-flash-image" },
    { provider: "google", modelId: "gemini-3.1-flash-image" },
    { provider: "google", modelId: "gemini-nano-banana-2.1" },
    { provider: "openrouter", modelId: "google/gemini-nano-banana-2.1" },
  ],
  t2vCandidates: [
    { provider: "penguin-go", modelId: "gemini-omni-1.2-flash" },
    { provider: "google", modelId: "gemini-omni-1.2-flash" },
  ],
};

// AI 修改历史对话记录
const talkHistory = [];

// 预设剧集元数据（用于在「最近编辑」中展示，presetId 对齐后端 index.ts）
const PRESET_CATALOG = [
  {
    key: "cardboard-house",
    title: "《纸箱小屋》· EP001《雨夜来客》",
    genre: "治愈萌宠 / 毛毡微缩暖调",
    shotsCount: 8,
    durationSec: 40,
  },
  {
    key: "rainy-rooftop",
    title: "《暴雨天台》· EP001《密钥对峙》",
    genre: "都市悬疑 / 冷蓝雨夜与霓虹反差",
    shotsCount: 6,
    durationSec: 36,
  },
  {
    key: "mountain-temple",
    title: "《山寺夜灯》· EP001《古刹听剑》",
    genre: "古风武侠 / 水墨竹林与暖金灯火",
    shotsCount: 6,
    durationSec: 36,
  },
];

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
    renderRecentEpisodes();
  }
}

function setMode(mode) {
  activeMode = mode;
  for (const m of ["keyframe", "video", "script"]) {
    const tab = $(`tab-mode-${m}`);
    const pane = $(`pane-${m}`);
    if (tab) tab.classList.toggle("active", m === mode);
    if (pane) pane.hidden = m !== mode;
  }
  const askTarget = $("ask-target-select");
  if (askTarget) askTarget.value = mode;
  updateBarModelSummary();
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
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

function resolveHostProject() {
  const q = new URLSearchParams(location.search).get("project");
  if (q) return q;
  const m = location.pathname.match(/\/projects\/([^/]+)\//);
  return m ? decodeURIComponent(m[1]) : "default_project";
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

function modelKey(ref) {
  return ref ? `${ref.provider}::${ref.modelId}` : "";
}

function formatModelOptionText(ref) {
  if (!ref) return "未配置";
  return `${ref.modelId} (${ref.provider})`;
}

function dedupeCandidates(list, current) {
  const map = new Map();
  if (current?.provider && current?.modelId) {
    map.set(modelKey(current), {
      provider: current.provider,
      modelId: current.modelId,
      label: formatModelOptionText(current),
    });
  }
  for (const item of list || []) {
    if (!item?.provider || !item?.modelId) continue;
    const k = modelKey(item);
    if (!map.has(k)) {
      map.set(k, {
        provider: item.provider,
        modelId: item.modelId,
        label: formatModelOptionText(item),
      });
    }
  }
  return Array.from(map.values());
}

/**
 * 同步宿主真实配置的对话模型、图像模型 (t2i)、视频模型 (t2v) 及其候选列表
 */
async function syncHostModels() {
  const sdk = await loadSdk();
  const project = resolveHostProject();

  if (sdk?.getChatModel) {
    try {
      const chat = await sdk.getChatModel();
      if (chat?.provider && chat?.modelId) {
        modelState.chat = {
          provider: chat.provider,
          modelId: chat.modelId,
          label: formatModelOptionText(chat),
        };
      }
    } catch {
      // ignore
    }
  }

  const fetchHostJson = async (subpath) => {
    if (sdk?.transport?.get) {
      const r = await sdk.transport.get(`/projects/${encodeURIComponent(project)}${subpath}`);
      return r?.body ?? r;
    }
    const r = await fetch(`/api/projects/${encodeURIComponent(project)}${subpath}`, {
      credentials: "same-origin",
    });
    return r.ok ? r.json() : null;
  };

  try {
    const [mData, bData] = await Promise.all([
      fetchHostJson("/models").catch(() => null),
      fetchHostJson("/models/tool-bindings").catch(() => null),
    ]);

    if (mData && typeof mData === "object") {
      const models = Array.isArray(mData.models) ? mData.models : [];
      const def =
        mData.defaultModel ||
        models.find((m) => m.isDefault || m.default) ||
        models.find((m) => m.provider === "penguin-go") ||
        models[0];
      if (def?.provider && (def.modelId || def.id)) {
        const id = def.modelId || def.id;
        modelState.chat = {
          provider: def.provider,
          modelId: id,
          label: formatModelOptionText({ provider: def.provider, modelId: id }),
        };
      }
      if (mData.toolModels?.t2i?.provider && mData.toolModels?.t2i?.modelId) {
        modelState.t2i = {
          provider: mData.toolModels.t2i.provider,
          modelId: mData.toolModels.t2i.modelId,
          label: formatModelOptionText(mData.toolModels.t2i),
        };
      }
      if (mData.toolModels?.t2v?.provider && mData.toolModels?.t2v?.modelId) {
        modelState.t2v = {
          provider: mData.toolModels.t2v.provider,
          modelId: mData.toolModels.t2v.modelId,
          label: formatModelOptionText(mData.toolModels.t2v),
        };
      }
    }

    if (bData && Array.isArray(bData.bindings)) {
      const bChat = bData.bindings.find((b) => b.key === "t2t");
      if (Array.isArray(bChat?.candidates) && bChat.candidates.length > 0) {
        const prioritized = [
          ...bChat.candidates.filter((c) => c.provider === "penguin-go" || c.provider === "deepseek"),
          ...bChat.candidates.slice(0, 20),
        ];
        modelState.chatCandidates = dedupeCandidates(prioritized, modelState.chat);
      }

      const bImg = bData.bindings.find((b) => b.key === "t2i");
      if (bImg?.model?.provider && bImg.model?.modelId) {
        modelState.t2i = {
          provider: bImg.model.provider,
          modelId: bImg.model.modelId,
          label: formatModelOptionText(bImg.model),
        };
      }
      if (Array.isArray(bImg?.candidates) && bImg.candidates.length > 0) {
        modelState.t2iCandidates = dedupeCandidates(bImg.candidates, modelState.t2i);
      }

      const bVid = bData.bindings.find((b) => b.key === "t2v");
      if (bVid?.model?.provider && bVid.model?.modelId) {
        modelState.t2v = {
          provider: bVid.model.provider,
          modelId: bVid.model.modelId,
          label: formatModelOptionText(bVid.model),
        };
      }
      if (Array.isArray(bVid?.candidates) && bVid.candidates.length > 0) {
        modelState.t2vCandidates = dedupeCandidates(bVid.candidates, modelState.t2v);
      }
    }
  } catch {
    // 保持默认候选列表
  }

  modelState.chatCandidates = dedupeCandidates(modelState.chatCandidates, modelState.chat);
  modelState.t2iCandidates = dedupeCandidates(modelState.t2iCandidates, modelState.t2i);
  modelState.t2vCandidates = dedupeCandidates(modelState.t2vCandidates, modelState.t2v);

  renderModelSelectors();
  renderRecentEpisodes();
}

function populateSelect(selectId, candidates, currentRef, includeHostPicker = false) {
  const sel = $(selectId);
  if (!sel) return;
  sel.innerHTML = "";
  const activeKey = modelKey(currentRef);
  for (const c of candidates) {
    const opt = document.createElement("option");
    opt.value = modelKey(c);
    opt.textContent = formatModelOptionText(c);
    if (opt.value === activeKey) opt.selected = true;
    sel.appendChild(opt);
  }
  if (includeHostPicker) {
    const pickerOpt = document.createElement("option");
    pickerOpt.value = "__host_picker__";
    pickerOpt.textContent = "更多对话模型…";
    sel.appendChild(pickerOpt);
  }
}

function updateBarModelSummary() {
  const summaryEl = $("bar-model-summary");
  if (!summaryEl) return;
  if (activeMode === "video") {
    summaryEl.textContent = `视频: ${modelState.t2v.modelId} · 模型配置`;
  } else if (activeMode === "script") {
    summaryEl.textContent = `剧本: ${modelState.chat.modelId} · 模型配置`;
  } else {
    summaryEl.textContent = `生图: ${modelState.t2i.modelId} · 模型配置`;
  }
}

function renderModelSelectors() {
  populateSelect("start-chat-model-select", modelState.chatCandidates, modelState.chat, true);
  populateSelect("script-chat-model-select", modelState.chatCandidates, modelState.chat, true);
  populateSelect("dialog-chat-model-select", modelState.chatCandidates, modelState.chat, true);

  populateSelect("start-t2i-model-select", modelState.t2iCandidates, modelState.t2i, false);
  populateSelect("kf-t2i-model-select", modelState.t2iCandidates, modelState.t2i, false);
  populateSelect("dialog-t2i-model-select", modelState.t2iCandidates, modelState.t2i, false);

  populateSelect("start-t2v-model-select", modelState.t2vCandidates, modelState.t2v, false);
  populateSelect("vid-t2v-model-select", modelState.t2vCandidates, modelState.t2v, false);
  populateSelect("dialog-t2v-model-select", modelState.t2vCandidates, modelState.t2v, false);

  updateBarModelSummary();
}

async function handleModelSelectChange(kind, rawValue) {
  const sdk = await loadSdk();
  const project = resolveHostProject();

  if (kind === "chat" && rawValue === "__host_picker__") {
    if (sdk?.chooseChatModel) {
      try {
        const picked = await sdk.chooseChatModel(modelState.chat);
        if (picked?.provider && picked?.modelId) {
          modelState.chat = {
            provider: picked.provider,
            modelId: picked.modelId,
            label: formatModelOptionText(picked),
          };
          modelState.chatCandidates = dedupeCandidates(modelState.chatCandidates, modelState.chat);
        }
      } catch {
        // ignore
      }
    } else {
      $("models-dialog")?.showModal();
    }
    renderModelSelectors();
    return;
  }

  const [provider, modelId] = String(rawValue || "").split("::");
  if (!provider || !modelId) return;

  const nextRef = { provider, modelId, label: formatModelOptionText({ provider, modelId }) };
  if (kind === "chat") {
    modelState.chat = nextRef;
  } else if (kind === "t2i") {
    modelState.t2i = nextRef;
  } else if (kind === "t2v") {
    modelState.t2v = nextRef;
  }

  renderModelSelectors();
  renderRecentEpisodes();
  updateRailContext();

  // 若切换了 t2i 或 t2v，同步更新宿主的 tool-bindings
  if (kind === "t2i" || kind === "t2v") {
    try {
      await fetch(`/api/projects/${encodeURIComponent(project)}/models/tool-bindings`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key: kind, model: { provider, modelId } }),
      });
    } catch {
      // ignore
    }
  }

  // 若切换了 chat，同步到工作台 /ai/model
  if (kind === "chat") {
    try {
      await apiRequest("/ai/model", "POST", {
        provider,
        modelId,
        label: `${provider} / ${modelId}`,
      });
    } catch {
      // ignore
    }
  }

  const kindLabel = kind === "chat" ? "剧本模型" : kind === "t2i" ? "分镜生图模型" : "分镜视频模型";
  showNotice(`已切换${kindLabel}为：${modelId} (${provider})`);
}

/**
 * 为每个分镜获取或生成高清 16:9 SVG 首帧图
 */
function buildShotKeyframeSvgDataUrl(shot, idx) {
  if (shot.keyframeDataUrl && shot.keyframeDataUrl.startsWith("data:image/")) {
    return shot.keyframeDataUrl;
  }
  const paletteMap = {
    "cold-rain": { bg1: "#0f172a", bg2: "#1e293b", accent: "#38bdf8", glow: "#0ea5e9" },
    "warm-amber": { bg1: "#1c1917", bg2: "#3f2e21", accent: "#f59e0b", glow: "#fbbf24" },
    "cinema-contrast": { bg1: "#090d16", bg2: "#1e1b4b", accent: "#22d3ee", glow: "#a855f7" },
    "dream-soft": { bg1: "#0c1a17", bg2: "#16302b", accent: "#34d399", glow: "#10b981" },
  };
  const pal = paletteMap[shot.visualGrade] || paletteMap["cold-rain"];
  const safeTitle = escapeXml(shot.title || shot.shotId);
  const safeCam = escapeXml(`${shot.cameraShot || "中景"} · ${shot.cameraMovement || "推进"} · ${shot.durationSec || 6}s`);
  const safeDialogue = escapeXml((shot.subtitleText || "").slice(0, 44));
  const safePrompt = escapeXml((shot.startFrameDesc || shot.videoPrompt || "").slice(0, 62));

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

  const items = [];
  if (projectState) {
    const totalDur = (projectState.shots || []).reduce((acc, s) => acc + (Number(s.durationSec) || 5), 0);
    items.push({
      id: "current",
      presetKey: "current",
      title: `《${String(projectState.title || "未命名短剧").replace(/^《|》$/g, "")}》· ${projectState.subtitle || projectState.episodeId || "EP001"}`,
      subtitle: "当前正在编辑的短剧项目",
      shotsMeta: `${projectState.shots?.length || 0} 镜 · ${totalDur}s`,
      styleMeta: `${projectState.genre || "电影短剧"} · 已锁 ${projectState.characters?.length || 0} 角色`,
      isCurrent: true,
    });
  }

  for (const preset of PRESET_CATALOG) {
    items.push({
      id: preset.key,
      presetKey: preset.key,
      title: preset.title,
      subtitle: "官方预设剧集模板",
      shotsMeta: `${preset.shotsCount} 镜 · ${preset.durationSec}s`,
      styleMeta: `${preset.genre} · 角色与场景已锁`,
      isCurrent: false,
    });
  }

  for (const item of items) {
    const li = document.createElement("li");
    li.className = "file-row";

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "file-open-btn";
    openBtn.innerHTML = `
      <span class="film-icon">16:9</span>
      <span class="file-desc">
        <strong>${escapeXml(item.title)}</strong>
        <small>${escapeXml(item.subtitle)}</small>
      </span>
    `;
    openBtn.onclick = () => {
      if (item.isCurrent) {
        setView("editor");
      } else {
        void loadPresetProject(item.presetKey, true);
      }
    };

    const shotsCell = document.createElement("span");
    shotsCell.className = "file-meta-cell";
    shotsCell.textContent = item.shotsMeta;

    const styleCell = document.createElement("span");
    styleCell.className = "file-meta-cell";
    styleCell.textContent = item.styleMeta;

    const actions = document.createElement("div");
    actions.className = "file-row-actions";
    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.textContent = item.isCurrent ? "继续编辑" : "载入剧集";
    editBtn.onclick = openBtn.onclick;
    actions.appendChild(editBtn);

    if (item.isCurrent) {
      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "wb-primary";
      playBtn.textContent = "放映成片";
      playBtn.onclick = () => {
        setView("editor");
        openPlayerDialog();
      };
      actions.appendChild(playBtn);
    }

    li.append(openBtn, shotsCell, styleCell, actions);
    list.appendChild(li);
  }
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

  const totalDur = shots.reduce((acc, s) => acc + (Number(s.durationSec) || 5), 0);
  const cleanTitle = String(projectState.title || "未命名短剧").replace(/^《|》$/g, "");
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
    const thumbSrc = buildShotKeyframeSvgDataUrl(shot, idx);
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
    const kfSrc = buildShotKeyframeSvgDataUrl(currentShot, currentIndex);
    const subtitle = currentShot.subtitleText || "";

    // 工作面 A：16:9 分镜生图
    $("kf-shot-badge").textContent = badgeText;
    $("kf-shot-title").textContent = currentShot.title;
    $("kf-shot-meta").textContent = `${currentShot.cameraShot || "中景"} · ${currentShot.cameraAngle || "平视"} · ${currentShot.durationSec || 5}s`;
    $("kf-preview-img").src = kfSrc;
    $("kf-dialogue-preview").textContent = subtitle
      ? `台词 / 旁白：「${subtitle}」`
      : `画面描述：${currentShot.startFrameDesc || "电影分镜构图"}`;
    $("kf-prev-btn").disabled = currentIndex <= 0;
    $("kf-next-btn").disabled = currentIndex >= shots.length - 1;

    const camSel = $("kf-camera-type-select");
    if (camSel && currentShot.cameraShot) {
      const matchOpt = Array.from(camSel.options).find(
        (o) => o.value === currentShot.cameraShot || currentShot.cameraShot.includes(o.value.split(" ")[0])
      );
      if (matchOpt) camSel.value = matchOpt.value;
    }

    // 工作面 B：16:9 动态视频（使用后端真实路由 ../api/videos/:shotId）
    $("vid-shot-badge").textContent = badgeText;
    $("vid-shot-title").textContent = currentShot.title;
    const hashShort = (currentShot.videoSha256 || "").slice(0, 8) || "locked";
    $("vid-shot-meta").textContent = `v${currentShot.version || 1} · ${currentShot.durationSec || 5}s · SHA-256 #${hashShort}`;
    $("vid-dialogue-preview").textContent = subtitle
      ? `内嵌字幕：「${subtitle}」`
      : `运镜与音效：${currentShot.cameraMovement || "自然推进"} · ${currentShot.audioCue || "环境音轨"}`;
    $("vid-prev-btn").disabled = currentIndex <= 0;
    $("vid-next-btn").disabled = currentIndex >= shots.length - 1;

    const videoUrl = `../api/videos/${encodeURIComponent(currentShot.shotId)}?v=${currentShot.version || 1}&h=${hashShort}`;
    const vidPlayer = $("vid-preview-player");
    if (vidPlayer) {
      vidPlayer.poster = kfSrc;
      if (vidPlayer.dataset.loadedSrc !== videoUrl) {
        vidPlayer.dataset.loadedSrc = videoUrl;
        vidPlayer.src = videoUrl;
      }
    }
    const dlLink = $("vid-download-link");
    if (dlLink) {
      dlLink.href = `../api/videos/${encodeURIComponent(currentShot.shotId)}?download=1&v=${currentShot.version || 1}`;
      dlLink.download = `${currentShot.shotId}-v${currentShot.version || 1}.mp4`;
    }
    if (currentShot.motionEffect && $("vid-motion-select")) {
      $("vid-motion-select").value = currentShot.motionEffect;
    }
    if (currentShot.visualGrade && $("vid-palette-select")) {
      $("vid-palette-select").value = currentShot.visualGrade;
    }

    // 右侧精修面板
    $("rail-dialogue-input").value = subtitle;
    $("rail-prompt-input").value = currentShot.videoPrompt || currentShot.startFrameDesc || "";
    $("rail-isolation-note").textContent = `其余 ${Math.max(0, shots.length - 1)} 镜 SHA-256 锁定不变`;
  }

  // 工作面 C：剧本正文与角色设定锁（对应 DramaProjectState.scriptText）
  const scriptArea = $("script-editor-textarea");
  if (scriptArea && document.activeElement !== scriptArea) {
    scriptArea.value = projectState.scriptText || "";
  }
  renderLocksSection();
  updateBarModelSummary();
  updateRailContext();
  renderTalkHistory();
  renderRecentEpisodes();
}

function renderLocksSection() {
  if (!projectState) return;
  const chars = projectState.characters || [];
  const locs = projectState.locations || [];

  $("char-lock-summary").textContent = `已锁定 ${chars.length} 位核心角色跨镜头外观`;
  $("loc-lock-summary").textContent = `已锁定 ${locs.length} 处场景主光色温与环境`;

  const charBox = $("character-locks-list");
  charBox.innerHTML = "";
  for (const ch of chars) {
    const roleLabel = ch.roleType === "protagonist" ? "主角" : ch.roleType === "supporting" ? "对手戏" : "角色";
    const metaLabel = ch.speciesOrAge ? `${roleLabel} · ${ch.speciesOrAge}` : roleLabel;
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
        const res = await apiRequest("/consistency", "PUT", { character: updated });
        if (res?.state) {
          projectState = res.state;
          renderStudio();
          showNotice(`已更新角色「${ch.name}」造型锁并同步至全剧 ${projectState.shots.length} 个分镜`);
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
    const metaLabel = [loc.timeOfDay, loc.weather].filter(Boolean).join(" · ") || loc.lightingMood || "主场景";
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
        const res = await apiRequest("/consistency", "PUT", { location: updated });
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
  if (target === "script") {
    ctxEl.textContent = `当前修改：全剧剧本（模型：${modelState.chat.modelId}）`;
  } else if (target === "video") {
    ctxEl.textContent = `当前修改：${shot?.shotId || "SHOT-001"} 视频（模型：${modelState.t2v.modelId}）`;
  } else {
    ctxEl.textContent = `当前修改：${shot?.shotId || "SHOT-001"} 画面（模型：${modelState.t2i.modelId}）`;
  }
}

function renderTalkHistory() {
  const list = $("talk");
  if (!list) return;
  list.innerHTML = "";
  if (talkHistory.length === 0) {
    const hint = document.createElement("li");
    hint.className = "hint";
    hint.textContent = "可直接用自然语言告诉 AI 如何修改当前分镜画面、单镜视频或全剧剧本；重绘单镜时其余镜头保持 100% 锁定。";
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
  if (isBusy) return;
  isBusy = true;
  try {
    const res = await apiRequest("/preset/load", "POST", { presetId });
    if (res?.state) {
      projectState = res.state;
      selectedShotId = projectState.shots?.[0]?.shotId || "SHOT-001";
      renderStudio();
      if (enterEditor) {
        setView("editor");
        setMode("keyframe");
      }
      showNotice(`已载入示例剧集《${projectState.title}》（共 ${projectState.shots?.length || 0} 镜）`);
    }
  } catch (err) {
    showNotice(`载入失败：${err.message}`);
  } finally {
    isBusy = false;
  }
}

/**
 * 首页「使用 AI 创建」生成全新短剧剧本、角色设定与分镜
 */
async function handleCreateFromIdea(event) {
  event?.preventDefault();
  if (isBusy) return;
  const promptEl = $("start-prompt");
  const idea =
    (promptEl?.value || "").trim() ||
    "深夜末班地铁上，程序员收到一条来自10分钟后的自己的求救视频，警告他千万不要在下一站下车";
  const genre = $("start-genre-select")?.value || "高能悬疑 / 反转短剧";
  const shotCount = Number($("start-count-select")?.value || 6);

  isBusy = true;
  const btn = $("start-create-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "正在生成短剧…";
  }

  try {
    const res = await apiRequest("/script/from-idea", "POST", {
      idea,
      genre,
      visualStyle: "电影级高对比光影 (Cinematic)",
      shotCount,
    });
    if (res?.state) {
      projectState = res.state;
      selectedShotId = projectState.shots?.[0]?.shotId || "SHOT-001";
      talkHistory.push({
        role: "ai",
        text: `已使用 ${modelState.chat.modelId} 为你创作《${projectState.title}》，拆解为 ${projectState.shots.length} 个分镜，并使用 ${modelState.t2i.modelId} 生成首帧画面。`,
      });
      renderStudio();
      setView("editor");
      setMode("keyframe");
      showNotice(`AI 已完成《${projectState.title}》剧本与 ${projectState.shots.length} 个分镜创建！`);
    }
  } catch (err) {
    showNotice(`生成失败：${err.message}`);
  } finally {
    isBusy = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = "让 AI 生成";
    }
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
    const instruction = customInstruction || `调整为${cameraShot}，强化电影光影层次与主体细节`;
    const res = await apiRequest(`/shots/${encodeURIComponent(shot.shotId)}/generate-image`, "POST", {
      instruction,
      cameraShot,
      videoPrompt: $("rail-prompt-input")?.value || shot.videoPrompt,
    });
    if (res?.state) {
      projectState = res.state;
      renderStudio();
      showNotice(`已使用 ${modelState.t2i.modelId} 重绘 ${shot.shotId} 首帧画面`);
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
  isBusy = true;
  const btn = $("vid-rerender-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "渲染视频中…";
  }
  try {
    const motionEffect = $("vid-motion-select")?.value || shot.motionEffect || "slow-push-in";
    const visualGrade = $("vid-palette-select")?.value || shot.visualGrade || "cold-rain";
    const subtitleText = $("rail-dialogue-input")?.value ?? shot.subtitleText;
    const basePrompt = $("rail-prompt-input")?.value || shot.videoPrompt;
    const videoPrompt = customInstruction ? `${basePrompt} (${customInstruction})` : basePrompt;

    const res = await apiRequest(`/shots/${encodeURIComponent(shot.shotId)}/rerender`, "POST", {
      videoPrompt,
      subtitleText,
      motionEffect,
      visualGrade,
    });
    if (res?.state) {
      projectState = res.state;
      renderStudio();
      const updated = getSelectedShot();
      showNotice(
        `已使用 ${modelState.t2v.modelId} 渲染 ${shot.shotId} (v${updated?.version || 2})，其余 ${projectState.shots.length - 1} 个镜头 100% 锁定未受影响`
      );
    }
  } catch (err) {
    showNotice(`渲染视频失败：${err.message}`);
  } finally {
    isBusy = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = "重新渲染本镜视频";
    }
  }
}

/**
 * 打开全集母带放映弹窗（对应后端 GET /episode/download 与 POST /episode/export）
 */
function openPlayerDialog() {
  const dialog = $("player-dialog");
  if (!dialog || !projectState) return;
  const shots = projectState.shots || [];
  const totalDur = shots.reduce((acc, s) => acc + (Number(s.durationSec) || 5), 0);
  const cleanTitle = String(projectState.title || "未命名短剧").replace(/^《|》$/g, "");
  $("player-dialog-title").textContent = `《${cleanTitle}》· 全集母带预览`;
  $("player-dialog-meta").textContent = `${shots.length} 镜已就绪 · 总时长 ${totalDur}s`;
  const masterPlayer = $("master-video-player");
  if (masterPlayer) {
    if (shots[0]) {
      masterPlayer.poster = buildShotKeyframeSvgDataUrl(shots[0], 0);
    }
    masterPlayer.onended = null;
    masterPlayer.src = `../api/episode/download?t=${Date.now()}`;
  }
  dialog.showModal();
}

/**
 * 绑定全部事件
 */
function bindEvents() {
  // 首页与编辑器视图切换
  $("start-enter-editor-btn")?.addEventListener("click", () => setView("editor"));
  $("back-home-btn")?.addEventListener("click", () => setView("start"));
  $("start-sample-btn")?.addEventListener("click", () => void loadPresetProject("cardboard-house", true));

  // 首页模板卡片点击
  for (const btn of document.querySelectorAll("#start-templates button[data-preset]")) {
    btn.addEventListener("click", () => {
      const preset = btn.dataset.preset;
      if (preset === "cyber_subway") {
        $("start-prompt").value =
          "深夜末班地铁上，程序员收到一条来自10分钟后的自己的求救视频，视频里警告他千万不要在下一站下车";
        $("start-prompt").focus();
      } else {
        void loadPresetProject(preset, true);
      }
    });
  }

  // 首页 AI 创建提交
  $("start-ask")?.addEventListener("submit", (e) => void handleCreateFromIdea(e));

  // 三大模型下拉选择器联动
  for (const id of ["start-chat-model-select", "script-chat-model-select", "dialog-chat-model-select"]) {
    $(id)?.addEventListener("change", (e) => void handleModelSelectChange("chat", e.target.value));
  }
  for (const id of ["start-t2i-model-select", "kf-t2i-model-select", "dialog-t2i-model-select"]) {
    $(id)?.addEventListener("change", (e) => void handleModelSelectChange("t2i", e.target.value));
  }
  for (const id of ["start-t2v-model-select", "vid-t2v-model-select", "dialog-t2v-model-select"]) {
    $(id)?.addEventListener("change", (e) => void handleModelSelectChange("t2v", e.target.value));
  }

  // 模型配置弹窗
  const openModelsModal = () => $("models-dialog")?.showModal();
  $("start-model-settings-btn")?.addEventListener("click", openModelsModal);
  $("open-model-dialog-btn")?.addEventListener("click", openModelsModal);

  $("dialog-pick-host-chat-btn")?.addEventListener("click", async () => {
    const sdk = await loadSdk();
    if (sdk?.chooseChatModel) {
      try {
        const picked = await sdk.chooseChatModel(modelState.chat);
        if (picked?.provider && picked?.modelId) {
          await handleModelSelectChange("chat", `${picked.provider}::${picked.modelId}`);
        }
      } catch {
        // ignore
      }
    } else {
      showNotice("已在下拉列表中展示当前项目全部可用模型");
    }
  });

  $("dialog-open-host-settings-btn")?.addEventListener("click", async () => {
    const sdk = await loadSdk();
    if (sdk?.openModelSettings) {
      try {
        await sdk.openModelSettings();
        await syncHostModels();
        return;
      } catch {
        // ignore
      }
    }
    showNotice("你可直接在本窗口的下拉菜单中切换剧本、生图与视频模型");
  });

  // 顶部三模式切换
  for (const m of ["keyframe", "video", "script"]) {
    $(`tab-mode-${m}`)?.addEventListener("click", () => setMode(m));
  }
  $("rail-script-btn")?.addEventListener("click", () => setMode("script"));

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
  $("menu-load-cardboard")?.addEventListener("click", () => void loadPresetProject("cardboard-house", true));
  $("menu-load-rooftop")?.addEventListener("click", () => void loadPresetProject("rainy-rooftop", true));
  $("menu-load-temple")?.addEventListener("click", () => void loadPresetProject("mountain-temple", true));
  $("menu-export-json")?.addEventListener("click", () => {
    if (!projectState) return;
    const blob = new Blob([JSON.stringify(projectState, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${projectState.projectId || "short-drama"}-project.json`;
    a.click();
  });

  // 切镜按钮
  const stepShot = (delta) => {
    if (!projectState?.shots?.length) return;
    const idx = projectState.shots.findIndex((s) => s.shotId === selectedShotId);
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
  $("kf-regen-btn")?.addEventListener("click", () => void handleRegenerateKeyframe());
  $("kf-to-video-btn")?.addEventListener("click", () => setMode("video"));
  $("vid-rerender-btn")?.addEventListener("click", () => void handleRerenderShotVideo());

  // 新增分镜
  $("add-shot-btn")?.addEventListener("click", async () => {
    if (!projectState || isBusy) return;
    const nextNum = (projectState.shots?.length || 0) + 1;
    const scriptText = `${projectState.scriptText || ""}\n${nextNum}. 【特写·高潮反转】主角眼神骤然坚定，环境光影剧烈交错。（字幕：真正的底牌，现在才刚刚揭晓。）`;
    try {
      const res = await apiRequest("/script/breakdown", "POST", { scriptText });
      if (res?.state) {
        projectState = res.state;
        selectedShotId = projectState.shots[projectState.shots.length - 1]?.shotId || selectedShotId;
        renderStudio();
        showNotice(`已新增第 ${projectState.shots.length} 镜 (${selectedShotId})`);
      }
    } catch (err) {
      showNotice(`新增分镜失败：${err.message}`);
    }
  });

  // 剧本同步分镜
  $("script-sync-shots-btn")?.addEventListener("click", async () => {
    if (!projectState || isBusy) return;
    const scriptText = $("script-editor-textarea")?.value || projectState.scriptText;
    try {
      const res = await apiRequest("/script/breakdown", "POST", { scriptText });
      if (res?.state) {
        projectState = res.state;
        renderStudio();
        showNotice(`已按剧本正文同步拆解为 ${projectState.shots.length} 个分镜`);
      }
    } catch (err) {
      showNotice(`同步分镜失败：${err.message}`);
    }
  });

  // 右侧栏显隐切换
  $("rail-toggle-btn")?.addEventListener("click", () => {
    const app = $("app");
    const next = app.dataset.rail === "on" ? "off" : "on";
    app.dataset.rail = next;
    $("rail-toggle-btn").setAttribute("aria-pressed", String(next === "on"));
  });

  $("rail-reset-btn")?.addEventListener("click", () => {
    talkHistory.length = 0;
    renderTalkHistory();
  });

  $("ask-target-select")?.addEventListener("change", updateRailContext);

  // 保存本镜文本参数（调用后端 PUT /shots/:shotId）
  $("rail-save-shot-btn")?.addEventListener("click", async () => {
    const shot = getSelectedShot();
    if (!shot) return;
    try {
      const res = await apiRequest(`/shots/${encodeURIComponent(shot.shotId)}`, "PUT", {
        subtitleText: $("rail-dialogue-input")?.value || "",
        videoPrompt: $("rail-prompt-input")?.value || shot.videoPrompt,
      });
      if (res?.state) {
        projectState = res.state;
        renderStudio();
        showNotice(`已保存 ${shot.shotId} 的台词与画面描述`);
      }
    } catch (err) {
      showNotice(`保存失败：${err.message}`);
    }
  });

  // 右侧 AI 自然语言修改表单
  $("ask-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isBusy) return;
    const inputEl = $("ask-prompt");
    const instruction = (inputEl?.value || "").trim();
    if (!instruction) return;
    inputEl.value = "";

    const target = $("ask-target-select")?.value || activeMode;
    const shot = getSelectedShot();
    talkHistory.push({ role: "user", text: instruction });
    renderTalkHistory();

    try {
      if (target === "script") {
        const res = await apiRequest("/script/revise", "POST", {
          instruction,
          scriptText: $("script-editor-textarea")?.value || projectState?.scriptText,
        });
        if (res?.state) {
          projectState = res.state;
          talkHistory.push({
            role: "ai",
            text: `已按「${instruction}」修改剧本并同步更新分镜（模型：${modelState.chat.modelId}）。`,
          });
          setMode("script");
          renderStudio();
        }
      } else if (target === "video") {
        await handleRerenderShotVideo(instruction);
        talkHistory.push({
          role: "ai",
          text: `已按「${instruction}」重绘 ${shot?.shotId} 视频（模型：${modelState.t2v.modelId}），其余镜头保持锁定。`,
        });
        setMode("video");
        renderTalkHistory();
      } else {
        await handleRegenerateKeyframe(instruction);
        talkHistory.push({
          role: "ai",
          text: `已按「${instruction}」重绘 ${shot?.shotId} 分镜画面（模型：${modelState.t2i.modelId}）。`,
        });
        setMode("keyframe");
        renderTalkHistory();
      }
    } catch (err) {
      showNotice(`AI 修改失败：${err.message}`);
    }
  });

  // 放映与导出弹窗
  $("present-episode-btn")?.addEventListener("click", openPlayerDialog);
  $("player-close-btn")?.addEventListener("click", () => $("player-dialog")?.close());

  $("player-compose-btn")?.addEventListener("click", async () => {
    try {
      const res = await apiRequest("/episode/export", "POST", {});
      if (res?.state) {
        projectState = res.state;
        const masterPlayer = $("master-video-player");
        if (masterPlayer) {
          masterPlayer.onended = null;
          masterPlayer.src = `../api/episode/download?t=${Date.now()}`;
          masterPlayer.play().catch(() => {});
        }
        showNotice("全集 MP4 母带已重新合成就绪");
      }
    } catch (err) {
      showNotice(`合成失败：${err.message}`);
    }
  });

  $("player-play-all-btn")?.addEventListener("click", () => {
    if (!projectState?.shots?.length) return;
    const masterPlayer = $("master-video-player");
    let idx = 0;
    const playNext = () => {
      if (idx >= projectState.shots.length) return;
      const s = projectState.shots[idx++];
      masterPlayer.src = `../api/videos/${encodeURIComponent(s.shotId)}?v=${s.version || 1}`;
      masterPlayer.onended = playNext;
      masterPlayer.play().catch(() => {});
    };
    playNext();
  });

  // 点击 dialog 背景关闭弹窗
  for (const dialogId of ["models-dialog", "player-dialog"]) {
    const dlg = $(dialogId);
    dlg?.addEventListener("click", (e) => {
      if (e.target === dlg) dlg.close();
    });
  }
}

async function init() {
  bindEvents();
  renderModelSelectors();
  try {
    const data = await apiRequest("/state", "GET");
    if (data?.state) {
      projectState = data.state;
      selectedShotId = projectState.shots?.[0]?.shotId || "SHOT-001";
      renderStudio();
    }
  } catch (err) {
    showNotice(`初始化失败：${err.message}`);
  }
  await syncHostModels();
}

void init();
