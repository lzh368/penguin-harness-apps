// Project model choices and the short drama editor.
const $ = (id) => document.getElementById(id);

let projectState = null;
let selectedShotId = "SHOT-001";
let activeMode = "script"; // "keyframe" | "video" | "script"
let isBusy = false;
let hostSdk = null;

let capabilities = {};
let chatModel = null;
let defaultChatModel;
let chatChoiceLoaded = false;
let catalogChatModels;
let chatPickerUnavailable = false;
let chatRead;
const chatControls = new Map();
let mediaBindings = {};
let mediaExtension = null;
let mediaLookupFailed = false;
let mediaCatalog = [];
// Keep model choices local to this project and agent when the tab is reopened.
const mediaChoiceKey =
  "short-drama-models:" + location.pathname.split("/ui/")[0];
const choices = { image: null, video: null };
try {
  const saved = JSON.parse(localStorage.getItem(mediaChoiceKey) || "{}");
  for (const kind of Object.keys(choices))
    if (typeof saved?.[kind] === "string") choices[kind] = saved[kind];
} catch {}
const operations = { image: "t2i", video: "t2v" };
const kindNames = { image: "生图模型", video: "生视频模型" };
let videoInputShot = null;
let scriptDirty = false;
let projectModelsRevision = 0;
let pickingChatSlot = null;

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
  videoInputShot = null;
  scriptDirty = false;
  shotDrafts.clear();
  talkHistory.length = 0;
  $("script-editor-textarea").value = projectState.scriptText;
}

const referenceProviders = [
  { mode: "seedance", label: "Seedance", capability: "seedanceKeyConfigured" },
  { mode: "minimax", label: "MiniMax H3", capability: "minimaxKeyConfigured" },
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
  if (view === "editor") setMode("script");
  if (view === "start") {
    $("vid-preview-player").pause();
    renderRecentEpisodes();
  }
}

function setMode(mode) {
  if (mode !== "script" && !canUseMedia()) {
    showNotice("请先保存并确认剧本与分镜。");
    return;
  }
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
  updateStageControls();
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
    throw new Error(
      data.error?.message || data.error || `请求失败 (${res.status})`,
    );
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

function refreshProjectModels() {
  const revision = ++projectModelsRevision;
  chatRead = refreshChatModel(revision);
  return Promise.all([chatRead, refreshMediaModels(revision)]);
}

function catalogModel(ref) {
  const row =
    ref &&
    catalogChatModels?.find(
      (model) =>
        model.provider === ref.provider && model.modelId === ref.modelId,
    );
  return row
    ? {
        provider: row.provider,
        modelId: row.modelId,
        label: row.displayName?.trim() || row.modelId,
      }
    : null;
}

function effectiveChatModel() {
  if (!chatChoiceLoaded) return null;
  if (!chatModel) return defaultChatModel;
  if (!catalogChatModels) return chatModel;
  return catalogModel(chatModel) ?? defaultChatModel;
}

async function refreshChatModel(revision) {
  // The picker SDK caches its first catalog read. Revalidate the project
  // catalog so edits in the Models page reach an already-open composer.
  const [catalog, sdk] = await Promise.all([
    fetch(projectApi("models"), { cache: "no-cache" })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null),
    hostSdk
      ?.getChatModel?.()
      .then((model) => ({ model }))
      .catch((error) => ({
        unavailable: error.name === "WorkbenchHostUnavailable",
      })),
  ]);
  if (revision !== projectModelsRevision) return;
  chatChoiceLoaded = true;
  chatPickerUnavailable = !hostSdk?.chooseChatModel || sdk?.unavailable;
  if (Array.isArray(catalog?.models)) {
    mediaCatalog = catalog.models;
    catalogChatModels = catalog.models.filter(
      (model) => model.chatEligible !== false,
    );
    defaultChatModel = catalogModel(catalog.defaultModel);
  } else if (!catalogChatModels && sdk && "model" in sdk) {
    defaultChatModel = sdk.model;
  }
  renderModelControls();
}

async function refreshMediaModels(revision) {
  async function read(path) {
    try {
      const response = await fetch(projectApi(path), { cache: "no-cache" });
      if (response.status === 404) return null;
      if (!response.ok) return { unavailable: true };
      return await response.json();
    } catch {
      return { unavailable: true };
    }
  }
  const [bindings, extension] = await Promise.all([
    read("models/tool-bindings"),
    read("short-drama-media/capabilities"),
  ]);
  if (revision !== projectModelsRevision) return;
  mediaExtension = extension?.version === 1 ? extension : null;
  mediaLookupFailed =
    !mediaExtension && Boolean(extension?.unavailable || bindings?.unavailable);
  for (const [kind, op] of Object.entries(operations)) {
    const rows =
      bindings?.bindings?.filter(
        (row) => row.key === op || row.key?.endsWith(":" + op),
      ) ?? [];
    mediaBindings[kind] =
      rows.find((row) => row.package === "@penguinharness/multimodal-tools") ??
      rows.find((row) => !row.package);
  }
  renderModelControls();
}

function modelName(model, fallback) {
  return model?.label || model?.modelId || fallback;
}

function mediaKey(ref) {
  return JSON.stringify([ref.provider, ref.modelId]);
}

function modelOptions(kind) {
  const binding = mediaLookupFailed ? null : mediaBindings[kind];
  const extensionRows =
    mediaExtension?.[kind === "image" ? "imageModels" : "videoModels"] ?? [];
  const rows = mediaExtension
    ? extensionRows
    : [
        ...(binding?.candidates ?? []),
        ...(binding?.model ? [binding.model] : []),
      ];
  const options = new Map();
  for (const ref of rows) {
    if (!ref?.provider || !ref.modelId) continue;
    const key = mediaKey(ref);
    const name = mediaCatalog.find(
      (row) => row.provider === ref.provider && row.modelId === ref.modelId,
    )?.displayName;
    options.set(key, {
      key,
      ...ref,
      label: name || ref.displayName || ref.label || ref.modelId,
    });
  }
  if (kind === "video") {
    for (const item of referenceProviders.filter(
      (item) => capabilities[item.capability],
    )) {
      options.set(item.mode, {
        key: item.mode,
        label: item.label,
        direct: true,
      });
    }
  }
  return options;
}

function effectiveMedia(kind) {
  const options = modelOptions(kind);
  const selected = options.get(choices[kind]);
  if (selected && (mediaExtension || selected.direct)) return selected;
  const bound = mediaBindings[kind]?.model;
  const defaults = [...options.values()].filter((item) => !item.direct);
  return (
    (bound && options.get(mediaKey(bound))) ||
    (defaults.length === 1 && mediaExtension ? defaults[0] : null)
  );
}

function acceptsPicture(kind, model) {
  if (!model) return false;
  if (model.direct) return true;
  const rows =
    mediaExtension?.[
      kind === "image" ? "referenceImageModels" : "referenceVideoModels"
    ];
  return (
    Array.isArray(rows) &&
    rows.some(
      (ref) => ref.provider === model.provider && ref.modelId === model.modelId,
    )
  );
}

function renderMediaChoice(kind) {
  const options = modelOptions(kind);
  const selected = effectiveMedia(kind);
  const select = $(kind + "-model-choice");
  const signature = JSON.stringify(
    [...options.values()].map((item) => [item.key, item.label]),
  );
  const activeKey = selected?.key || "";
  if (
    select.dataset.options !== signature ||
    select.dataset.active !== activeKey
  ) {
    select.replaceChildren(
      new Option("选择模型", ""),
      ...[...options.values()].map(
        (item) =>
          new Option(
            item.provider
              ? `${item.label} · ${item.provider === "penguin-go" ? "Penguin Go" : item.provider}`
              : item.label,
            item.key,
          ),
      ),
    );
    select.value = activeKey;
    select.dataset.options = signature;
    select.dataset.active = activeKey;
  }
  const staged = options.get(select.value);
  select.disabled = isBusy || options.size === 0;
  const save = $("save-" + kind + "-model");
  save.disabled = isBusy || !staged || staged.key === activeKey;
  const projectChange = !mediaExtension && !staged?.direct;
  save.textContent = projectChange ? "设为项目默认模型" : "使用此模型";
  $("model-" + kind + "-detail").textContent = !options.size
    ? mediaLookupFailed
      ? "暂时无法读取项目模型，重新打开模型设置可重试。"
      : `请在项目模型设置中配置${kindNames[kind]}。`
    : projectChange
      ? "此选择会更新整个项目的默认模型。"
      : "用于当前工作台。";
  for (const button of document.querySelectorAll(
    `[data-model-kind="${kind}"]`,
  )) {
    const label = selected?.label || "选择" + kindNames[kind];
    button.querySelector(".model-value").textContent = label;
    button.setAttribute(
      "aria-label",
      selected ? kindNames[kind] + " · " + label : label,
    );
    button.title = button.getAttribute("aria-label");
  }
}

async function saveMediaChoice(kind) {
  const next = modelOptions(kind).get($(kind + "-model-choice").value);
  if (!next || isBusy) return;
  setBusy(true);
  try {
    if (!mediaExtension && !next.direct) {
      const response = await fetch(projectApi("models/tool-bindings"), {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          key: operations[kind],
          model: { provider: next.provider, modelId: next.modelId },
        }),
      });
      if (!response.ok)
        throw new Error(
          response.status === 403
            ? "需要项目管理员权限才能更改默认模型。"
            : "保存项目模型失败。",
        );
      await refreshProjectModels();
      // PATCH changes the project binding; other pages should continue to follow it.
      choices[kind] = null;
    } else choices[kind] = next.key;
    try {
      localStorage.setItem(mediaChoiceKey, JSON.stringify(choices));
    } catch {}
    if (kind === "video") {
      videoInputShot = null;
      if (next.direct) $("video-input").value = "image";
    }
    $("model-settings-error").hidden = true;
    if ($("models-dialog").dataset.scope === kind) $("models-dialog").close();
  } catch (err) {
    showModelError(err.message);
  } finally {
    setBusy(false);
    renderStudio();
  }
}

function renderModelControls() {
  const effectiveChat = effectiveChatModel();
  renderMediaChoice("image");
  renderMediaChoice("video");
  const name = modelName(
    effectiveChat,
    chatChoiceLoaded ? "选择模型" : "正在读取模型…",
  );
  const scriptDisabled = !projectState || !chatChoiceLoaded || isBusy;
  $("start-create-btn").disabled = scriptDisabled;
  $("ask-send-btn").disabled =
    isBusy || ($("ask-target-select").value === "script" && scriptDisabled);
  const unavailable =
    !projectState ||
    !chatChoiceLoaded ||
    !hostSdk?.chooseChatModel ||
    chatPickerUnavailable;
  for (const [slot, draw] of chatControls) {
    const expanded = slot === pickingChatSlot;
    draw(effectiveChat, name, unavailable || (isBusy && !expanded), expanded);
  }
  const detail = $("model-chat-detail");
  detail.textContent = chatPickerUnavailable
    ? "在 PenguinHarness 应用中心打开短剧工作台即可选择模型。"
    : effectiveChat
      ? [effectiveChat.provider, effectiveChat.modelId]
          .filter(Boolean)
          .join(" / ")
      : defaultChatModel === null
        ? "未选择对话模型时，剧本会使用本地规则拆解。"
        : "选择用于编写和修改剧本的对话模型。";
  if (chatModel && catalogChatModels && !catalogModel(chatModel)) {
    detail.textContent = `此前选择的 ${modelName(chatModel)} 已从项目的对话模型中移除。${effectiveChat ? `当前使用 ${name}。` : "可重新选择模型，或使用本地规则。"}`;
  }
  $("model-use-default").textContent = defaultChatModel
    ? `默认模型（${modelName(defaultChatModel)}）`
    : "默认模型";
  $("model-use-default").hidden = !chatModel;
  $("model-use-default").disabled = isBusy;
  $("dialog-open-host-settings-btn").hidden = !hostSdk?.openModelSettings;
  updateStageControls();
}

function showModelError(message) {
  if ($("models-dialog").open) {
    $("model-settings-error").textContent = message;
    $("model-settings-error").hidden = false;
  } else {
    showNotice(message);
  }
}

function setBusy(busy) {
  isBusy = busy;
  renderModelControls();
}

async function setChatModel(slot = null) {
  if (isBusy || (slot && !hostSdk?.chooseChatModel)) return;
  pickingChatSlot = slot;
  $("model-settings-error").hidden = true;
  setBusy(true);
  try {
    const next = slot
      ? await hostSdk.chooseChatModel(effectiveChatModel())
      : null;
    if (slot && !next?.modelId) return;
    const response = await apiRequest(
      "/ai/model",
      "POST",
      next
        ? { provider: next.provider, modelId: next.modelId, label: next.label }
        : {},
    );
    chatModel = response.aiRuntime?.activeModel ?? null;
    if (projectState) projectState.chatModel = chatModel;
    if (chatModel && catalogChatModels) {
      // The picker reads its own fresh catalog, including renamed entries.
      catalogChatModels = [
        { ...chatModel, displayName: chatModel.label },
        ...catalogChatModels.filter(
          (row) =>
            row.provider !== chatModel.provider ||
            row.modelId !== chatModel.modelId,
        ),
      ];
    }
  } catch (err) {
    showModelError(`切换剧本模型失败：${err.message}`);
  } finally {
    pickingChatSlot = null;
    setBusy(false);
  }
}

async function mountChatControls() {
  // Compiled workbench pages receive the same ModelSelect as the chat composer.
  // A plain HTML preview can still show the choice and use the SDK when available.
  const slots = [...document.querySelectorAll(".chat-control")];
  for (const slot of slots) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "model-trigger";
    button.setAttribute("aria-haspopup", "dialog");
    const value = document.createElement("span");
    value.className = "model-value";
    button.append(value);
    slot.append(button);
    button.onclick = () => chooseFrom(slot);
    chatControls.set(slot, (_model, name, disabled, expanded) => {
      value.textContent = name;
      button.title = name === "选择模型" ? name : `选择模型：${name}`;
      button.setAttribute("aria-label", button.title);
      button.setAttribute("aria-expanded", String(expanded));
      button.disabled = disabled;
    });
  }
  renderModelControls();
  if (document.querySelector("link[data-penguin-ui]")) {
    try {
      const { mountChatModel } = await import("./chat-model.js");
      for (const slot of slots) {
        chatControls.set(
          slot,
          mountChatModel(slot, () => chooseFrom(slot)),
        );
      }
      renderModelControls();
    } catch (error) {
      console.warn("无法加载会话模型按钮", error);
    }
  }
  async function chooseFrom(slot) {
    await setChatModel(slot);
    if (slot.getClientRects().length) {
      requestAnimationFrame(() => slot.querySelector("button")?.focus());
    }
  }
}

function bindModelControls() {
  const dialog = $("models-dialog");
  let dialogOpener = null;
  dialog.addEventListener("close", () => {
    dialogOpener?.setAttribute("aria-expanded", "false");
    dialogOpener = null;
  });
  for (const kind of Object.keys(operations)) {
    $(kind + "-model-choice").addEventListener("change", () =>
      renderMediaChoice(kind),
    );
    $("save-" + kind + "-model").addEventListener(
      "click",
      () => void saveMediaChoice(kind),
    );
  }
  $("model-use-default").addEventListener("click", () => void setChatModel());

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
      void refreshProjectModels();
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
 * Display the saved shot image, including artwork from older episodes.
 */
function shotKeyframeSrc(shot) {
  if (shot?.keyframeFileName)
    return `../api/shots/${encodeURIComponent(shot.shotId)}/host-image?h=${encodeURIComponent(shot.keyframeFileName)}`;
  return shot?.keyframeDataUrl?.startsWith("data:image/")
    ? shot.keyframeDataUrl
    : "";
}

function canUseMedia() {
  return (
    projectState &&
    projectState.scriptConfirmed !== false &&
    !scriptDirty &&
    !shotDrafts.size
  );
}

function updateStageControls() {
  const allowed = Boolean(canUseMedia());
  $("script-sync-shots-btn").disabled =
    isBusy || !chatChoiceLoaded || !scriptDirty || !!shotDrafts.size;
  $("script-editor-textarea").readOnly = isBusy;
  document.querySelector(".rail-inspector").inert = isBusy;
  $("rail-discard-shot-btn").hidden = !shotDrafts.has(selectedShotId);
  $("rail-save-shot-btn").disabled = isBusy || !shotDrafts.has(selectedShotId);

  for (const mode of ["keyframe", "video"])
    $("tab-mode-" + mode).disabled = !allowed || isBusy;
  $("confirm-script-btn").disabled =
    isBusy || !projectState || scriptDirty || !!shotDrafts.size;
  $("confirm-script-btn").textContent =
    projectState?.scriptConfirmed === false
      ? "确认剧本与分镜，开始配图"
      : "继续配图";
  $("script-review-status").textContent = scriptDirty
    ? "正文已修改，请先保存并更新分镜。"
    : shotDrafts.size
      ? "请先保存修改过的分镜。"
      : projectState?.scriptConfirmed === false
        ? "待确认"
        : "已确认";
  $("present-episode-btn").disabled = !allowed || isBusy;
  const shot = getSelectedShot();
  const imageModel = effectiveMedia("image");
  const videoModel = effectiveMedia("video");
  const hasPicture = !!shot?.keyframeFileName;
  if (shot && videoInputShot !== shot.shotId) {
    $("video-input").value =
      videoModel?.direct ||
      (hasPicture && (!videoModel || acceptsPicture("video", videoModel)))
        ? "image"
        : "text";
    videoInputShot = shot.shotId;
    $("use-reference").checked = false;
  }
  const wantsImage = $("video-input").value === "image";
  const canReference = acceptsPicture("video", videoModel);
  $("image-ref-option").hidden = !(
    hasPicture && acceptsPicture("image", imageModel)
  );
  $("kf-regen-btn").disabled = isBusy || !allowed || !shot || !imageModel;
  $("upload-picture-btn").disabled = isBusy || !allowed || !shot;
  $("kf-to-video-btn").disabled = isBusy || !allowed || !shot;
  $("local-preview-btn").disabled =
    isBusy ||
    !allowed ||
    !shotKeyframeSrc(shot) ||
    !capabilities.ffmpegAvailable;
  $("vid-rerender-btn").disabled =
    !capabilities.ffmpegAvailable ||
    isBusy ||
    !allowed ||
    !shot ||
    !videoModel ||
    (wantsImage ? !hasPicture || !canReference : videoModel.direct);
  $("video-input-detail").textContent = wantsImage
    ? !hasPicture
      ? "先在「分镜配图」生成图片或上传参考图。"
      : !videoModel
        ? "选择支持图片输入的生视频模型。"
        : canReference
          ? "将使用当前分镜的图片和动作描述生成视频。"
          : "此模型仅支持文字生成。可切换视频来源或选择支持图片的模型。"
    : !videoModel
      ? "请选择生视频模型，再根据分镜文字生成视频。"
      : videoModel?.direct
        ? "此模型使用分镜图片，请切换视频来源。"
        : "根据本镜的画面、动作和台词生成视频。";
  if (!capabilities.ffmpegAvailable)
    $("video-input-detail").textContent =
      "服务器需要安装 FFmpeg 才能保存和校验生成的视频。";
  $("image-model-hint").hidden = !!imageModel;
  $("video-input").disabled = isBusy;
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
        ${thumbSrc ? `<img src="${thumbSrc}" alt="" loading="lazy" />` : '<span class="thumb-pending">待配图</span>'}
        <span class="shot-thumb-num">${idx + 1}</span>
      </div>
      <div class="shot-thumb-caption">
        <strong>${escapeXml(shot.title)}</strong>
        <small>${shotDrafts.has(shot.shotId) ? "待保存 · " : ""}${shot.durationSec || 5} 秒</small>
      </div>
    `;
    btn.onclick = () => {
      selectedShotId = shot.shotId;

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
    $("kf-preview-img").hidden = !kfSrc;
    $("kf-empty").hidden = !!kfSrc;
    if (kfSrc) $("kf-preview-img").src = kfSrc;
    else $("kf-preview-img").removeAttribute("src");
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
    const hashShort = currentShot.videoSha256?.slice(0, 8) || "";
    $("vid-shot-meta").textContent = currentShot.videoSha256
      ? `${currentShot.lastProvider?.includes("preview") ? "图片运镜预览" : "已生成视频"} · 版本 ${currentShot.version || 1}`
      : `待生成 · 计划 ${currentShot.durationSec} 秒`;
    $("vid-dialogue-preview").textContent = subtitle
      ? `分镜台词：「${subtitle}」`
      : currentShot.cameraMovement || "";
    $("vid-empty").hidden = !!currentShot.videoSha256;
    $("vid-prev-btn").disabled = currentIndex <= 0;
    $("vid-next-btn").disabled = currentIndex >= shots.length - 1;

    const videoUrl = `../api/videos/${encodeURIComponent(currentShot.shotId)}?v=${currentShot.version || 1}&h=${hashShort}`;
    const vidPlayer = $("vid-preview-player");
    if (vidPlayer) {
      vidPlayer.hidden = !currentShot.videoSha256;
      if (kfSrc) vidPlayer.poster = kfSrc;
      else vidPlayer.removeAttribute("poster");
      if (!currentShot.videoSha256) {
        vidPlayer.removeAttribute("src");
        delete vidPlayer.dataset.loadedSrc;
        if (vidPlayer.currentSrc) vidPlayer.load();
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
  if (scriptArea && !scriptDirty) {
    scriptArea.value = projectState.scriptText || "";
  }
  const review = $("storyboard-review-list");
  review.replaceChildren(
    ...shots.map((shot, index) => {
      const item = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = `${index + 1}. ${shot.title} · ${shot.durationSec} 秒`;
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "link";
      edit.textContent = "编辑分镜";
      edit.setAttribute("aria-label", "编辑分镜：" + shot.title);
      edit.onclick = () => {
        selectedShotId = shot.shotId;
        renderStudio();
        if ($("app").dataset.rail !== "on") $("rail-toggle-btn").click();
        $("rail-prompt-input").focus();
      };
      const desc = document.createElement("p");
      desc.textContent = [
        shot.cameraShot,
        shot.videoPrompt || shot.startFrameDesc,
        ...(shot.actionBeats || []),
      ]
        .filter(Boolean)
        .join(" · ");
      item.append(title, edit, desc);
      if (shot.subtitleText) {
        const line = document.createElement("p");
        line.textContent = "台词：" + shot.subtitleText;
        item.append(line);
      }
      return item;
    }),
  );
  if (activeMode !== "script" && projectState.scriptConfirmed === false)
    setMode("script");
  updateStageControls();
  renderLocksSection();
  updateRailContext();
  renderTalkHistory();
  renderRecentEpisodes();
}

function renderLocksSection() {
  if (!projectState) return;
  const revision = projectState.updatedAt;
  const chars = projectState.characters || [];
  const locs = projectState.locations || [];

  $("char-lock-summary").textContent = `${chars.length} 位角色`;
  $("loc-lock-summary").textContent = `${locs.length} 处场景`;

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

      </div>
      <input type="text" value="${escapeXml(ch.identityAnchors || ch.summary || "")}" title="角色外貌与服装（修改后自动保存）" />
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
          projectUpdatedAt: revision,
        });
        if (res?.state) {
          projectState = res.state;
          renderStudio();
          showNotice(
            `已更新角色「${ch.name}」的外观，并同步至全剧 ${projectState.shots.length} 个分镜`,
          );
        }
      } catch (err) {
        showNotice(`更新角色失败：${err.message}`);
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

      </div>
      <input type="text" value="${escapeXml(loc.visualAnchors || loc.lightingMood || loc.summary || "")}" title="场景光影与空间（修改后自动保存）" />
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
          projectUpdatedAt: revision,
        });
        if (res?.state) {
          projectState = res.state;
          renderStudio();
          showNotice(`已更新场景「${loc.name}」的光影，并同步至全剧分镜`);
        }
      } catch (err) {
        showNotice(`更新场景失败：${err.message}`);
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
      : `${shot?.shotId || ""} ${target === "video" ? "视频" : "分镜图片"}`;
  $("ask-chat-control").hidden = target !== "script";
  $("ask-send-btn").disabled =
    isBusy || (target === "script" && !chatChoiceLoaded);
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
  setBusy(true);
  try {
    const res = await apiRequest("/preset/load", "POST", {
      presetId,
      projectUpdatedAt: projectState?.updatedAt,
    });
    if (res?.state) {
      applyReplacement(res);
      renderModelControls();
      selectedShotId = projectState.shots?.[0]?.shotId || "SHOT-001";
      renderStudio();
      if (enterEditor) {
        setView("editor");
        setMode("script");
      }
      showNotice(
        `已载入示例剧集《${projectState.title}》（共 ${projectState.shots?.length || 0} 镜）`,
      );
    }
  } catch (err) {
    showNotice(`载入失败：${err.message}`);
  } finally {
    setBusy(false);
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

async function requestScript(path, body) {
  if (!chatChoiceLoaded) await chatRead;
  // Scope the displayed choice to this request, including an inherited model.
  return apiRequest(path, "POST", {
    ...body,
    model: effectiveChatModel() ?? null,
  });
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
    ? { scriptText: text, newProject: true }
    : {
        idea: text,
        genre: $("start-genre-select").value,
        shotCount: Number($("start-count-select").value),
      };
  setBusy(true);
  const button = $("start-create-btn");
  button.disabled = true;
  button.textContent = "正在准备分镜…";

  try {
    const response = await requestScript(endpoint, {
      ...body,
      projectUpdatedAt: projectState.updatedAt,
    });
    applyReplacement(response);
    selectedShotId = projectState.shots[0]?.shotId;
    if (prompt.value.trim() === text) prompt.value = "";
    setView("editor");
    setMode("script");
    renderStudio();
    showNotice(
      response.aiRuntime?.taskLabel || `已生成 ${projectState.shots.length} 镜`,
    );
  } catch (err) {
    showNotice(`生成失败：${err.message}`);
  } finally {
    setBusy(false);
    button.disabled = false;
    setCreationSource();
  }
}

const formats = {
  image: ["image/png", "image/jpeg", "image/webp"],
  video: ["video/mp4", "video/webm", "video/quicktime"],
};

function revisionOf(shot) {
  return {
    updatedAt: shot.updatedAt,
    projectUpdatedAt: projectState.updatedAt,
    episodeGeneration: projectState.episodeGeneration ?? null,
  };
}

function shotApi(shot, action) {
  return "/shots/" + encodeURIComponent(shot.shotId) + "/" + action;
}

async function checked(response) {
  if (!response.ok) {
    const error = (await response.json().catch(() => ({}))).error;
    throw new Error(
      error?.message ||
        (typeof error === "string" && error) ||
        `请求失败（${response.status}）`,
    );
  }
  return response;
}

function fileData(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("无法读取图片。"));
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.readAsDataURL(blob);
  });
}

function validateMedia(blob, kind) {
  if (!blob.size || !formats[kind].includes(blob.type)) {
    throw new Error(
      kind === "image"
        ? "请选择 PNG、JPEG 或 WebP 图片。"
        : "模型没有返回可保存的视频。",
    );
  }
  const limit = kind === "image" ? 4.5 : 50;
  if (blob.size > limit * 1024 * 1024)
    throw new Error(`文件超过 ${limit} MiB。`);
  return blob;
}

async function generateMedia(kind, model, job, shot, instruction, useImage) {
  const text = [
    shot.compiledPrompt,
    shot.videoPrompt || shot.startFrameDesc,
    kind === "image"
      ? $("kf-camera-type-select").value
      : (shot.actionBeats || []).join("；"),
    kind === "video" && shot.subtitleText,
    instruction,
  ]
    .filter(Boolean)
    .join("\n");
  const body = { sessionId: job.sessionId, text, aspectRatio: "16:9" };
  if (kind === "video") body.duration = Math.round(shot.durationSec);
  const operation = operations[kind];
  if (mediaExtension) {
    body.model = { provider: model.provider, modelId: model.modelId };
    if (useImage) {
      if (!acceptsPicture(kind, model) || !shot.keyframeFileName)
        throw new Error("请上传分镜图片并选择支持图片输入的模型。");
      const reference = validateMedia(
        await (await checked(await fetch(shotKeyframeSrc(shot)))).blob(),
        "image",
      );
      body.image = {
        data: await fileData(reference),
        mimeType: reference.type,
      };
    }
    const response = await checked(
      await fetch(projectApi("short-drama-media/" + operation), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
    return validateMedia(await response.blob(), kind);
  }
  if (useImage) throw new Error("当前模型仅支持文字输入。");
  const response = await checked(
    await fetch(projectApi("multimodal-tools/" + operation + "/run"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
  const result = await response.json();
  const asset = result.files?.find((file) =>
    formats[kind].includes(file.mimeType),
  );
  if (
    !asset?.name ||
    !/^[\w.-]+$/.test(asset.name) ||
    [".", ".."].includes(asset.name)
  )
    throw new Error("模型没有返回可读取的媒体文件。");
  const file = await checked(
    await fetch(
      projectApi(
        "multimodal-tools/sessions/" +
          encodeURIComponent(job.sessionId) +
          "/files/" +
          encodeURIComponent(asset.name),
      ),
    ),
  );
  const blob = await file.blob();
  return validateMedia(blob.slice(0, blob.size, asset.mimeType), kind);
}

async function savePicture(shot, revision, blob) {
  const imageBase64 = await fileData(validateMedia(blob, "image"));
  applyResponse(
    await apiRequest(shotApi(shot, "host-image"), "PUT", {
      ...revision,
      imageBase64,
    }),
  );
  videoInputShot = null;
  renderStudio();
}

async function handleRegenerateKeyframe(instruction = "") {
  const shot = getSelectedShot();
  const model = effectiveMedia("image");
  if (!model) {
    showNotice("请先选择生图模型，也可以在分镜配图中上传参考图。");
    return;
  }
  if (!shot || isBusy || !canUseMedia()) return;
  const revision = revisionOf(shot);
  const useImage =
    acceptsPicture("image", model) &&
    !!shot.keyframeFileName &&
    $("use-reference").checked;
  setBusy(true);
  $("kf-regen-btn").textContent = "正在生成图片…";
  try {
    const job = await apiRequest(shotApi(shot, "host-image"), "POST", {
      ...revision,
      needsSession: !mediaExtension,
    });
    if (
      job.updatedAt !== revision.updatedAt ||
      job.projectUpdatedAt !== revision.projectUpdatedAt
    )
      throw new Error("分镜已更新，请刷新后重试。");
    const blob = await generateMedia(
      "image",
      model,
      job,
      shot,
      instruction,
      useImage,
    );
    await savePicture(shot, revision, blob);
    showNotice(`已用 ${model.label} 生成「${shot.title}」的图片。`);
    return true;
  } catch (err) {
    showNotice("生图失败：" + err.message);
  } finally {
    $("kf-regen-btn").textContent = "生成图片";
    setBusy(false);
  }
}

async function handleRerenderShotVideo(instruction = "", preview = false) {
  const shot = getSelectedShot();
  if (!shot || isBusy || !canUseMedia()) return;
  const model = effectiveMedia("video");
  const useImage = $("video-input").value === "image";
  if (!preview && (!model || $("vid-rerender-btn").disabled)) {
    showNotice($("video-input-detail").textContent);
    return;
  }
  const revision = revisionOf(shot);
  if (
    preview &&
    shot.videoSha256 &&
    !(await confirmAction(
      `「${shot.title}」已有视频。用图片运镜预览替换当前版本并用于成片导出？`,
      "替换本镜视频",
    ))
  )
    return;
  if (
    !preview &&
    !(await confirmAction(
      `用 ${model.label} 根据${useImage ? "当前分镜图片和文字" : "分镜文字"}生成「${shot.title}」的视频？`,
      "确认生成",
    ))
  )
    return;
  setBusy(true);
  let pendingTicket;
  const button = $(preview ? "local-preview-btn" : "vid-rerender-btn");
  button.textContent = preview ? "正在制作预览…" : "正在生成视频…";
  try {
    let response;
    if (preview) {
      response = await apiRequest(
        shotApi(shot, "image-preview"),
        "POST",
        revision,
      );
    } else if (model.direct) {
      response = await apiRequest(shotApi(shot, "image-to-video"), "POST", {
        ...revision,
        confirmedProvider: model.key,
        instruction,
      });
    } else {
      const path = shotApi(shot, "host-video");
      const job = await apiRequest(path, "POST", {
        ...revision,
        modelId: model.modelId,
        needsSession: !mediaExtension,
      });
      pendingTicket =
        "../api" + path + "?token=" + encodeURIComponent(job.token);
      const blob = await generateMedia(
        "video",
        model,
        job,
        shot,
        instruction,
        useImage,
      );
      const saved = await checked(
        await fetch(
          "../api" + path + "?token=" + encodeURIComponent(job.token),
          {
            method: "PUT",
            headers: { "content-type": blob.type },
            body: blob,
          },
        ),
      );
      pendingTicket = null;
      response = await saved.json();
    }
    applyResponse(response);
    renderStudio();
    showNotice(
      preview
        ? `「${shot.title}」的图片运镜预览已保存，可播放或导出。`
        : `已用 ${model.label} 生成「${shot.title}」的视频。`,
    );
    return true;
  } catch (err) {
    showNotice((preview ? "制作预览失败：" : "生成视频失败：") + err.message);
  } finally {
    if (pendingTicket)
      await fetch(pendingTicket, { method: "DELETE" }).catch(() => {});
    button.textContent = preview ? "制作图片运镜预览" : "生成视频";
    setBusy(false);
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
  if (!canUseMedia()) {
    showNotice("请先保存并确认剧本与分镜。");
    return;
  }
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
    !capabilities.ffmpegAvailable ||
    !canUseMedia();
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
  let upload;
  $("upload-picture-btn").addEventListener("click", () => {
    const shot = getSelectedShot();
    if (!shot || !canUseMedia() || isBusy) return;
    upload = { shot, revision: revisionOf(shot) };
    $("reference-file").click();
  });
  $("reference-file").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    const target = upload;
    upload = null;
    if (!file || !target || isBusy || !canUseMedia()) return;
    setBusy(true);
    try {
      await savePicture(target.shot, target.revision, file);
      showNotice(`已将参考图保存到「${target.shot.title}」。`);
    } catch (err) {
      showNotice("上传失败：" + err.message);
    } finally {
      setBusy(false);
    }
  });
  $("video-input").addEventListener("change", updateStageControls);
  $("local-preview-btn").addEventListener(
    "click",
    () => void handleRerenderShotVideo("", true),
  );
  $("script-editor-textarea").addEventListener("input", () => {
    scriptDirty = $("script-editor-textarea").value !== projectState.scriptText;
    updateStageControls();
  });
  $("confirm-script-btn").addEventListener("click", async () => {
    if (scriptDirty || shotDrafts.size || isBusy) return;
    setBusy(true);
    try {
      if (projectState.scriptConfirmed === false) {
        applyResponse(
          await apiRequest("/script/confirm", "POST", {
            scriptText: $("script-editor-textarea").value,
            projectUpdatedAt: projectState.updatedAt,
          }),
        );
      }
      renderStudio();
      setMode("keyframe");
    } catch (err) {
      showNotice(err.message);
    } finally {
      setBusy(false);
    }
  });
  $("kf-to-video-btn")?.addEventListener("click", () => setMode("video"));
  $("vid-rerender-btn")?.addEventListener(
    "click",
    () => void handleRerenderShotVideo(),
  );

  $("add-shot-btn").addEventListener("click", async () => {
    if (!projectState || isBusy) return;
    setBusy(true);
    try {
      const response = await apiRequest("/shots", "POST", {
        projectUpdatedAt: projectState.updatedAt,
      });
      applyResponse(response);
      selectedShotId = response.shot.shotId;
      setMode("script");
      renderStudio();
      showNotice(`已添加 ${selectedShotId}，可编辑分镜后生成视频。`);
    } catch (err) {
      showNotice(`新增分镜失败：${err.message}`);
    } finally {
      setBusy(false);
    }
  });

  // 剧本同步分镜
  $("script-sync-shots-btn")?.addEventListener("click", async () => {
    if (!projectState || isBusy || !scriptDirty || shotDrafts.size) return;
    const scriptText = $("script-editor-textarea").value.trim();
    if (!scriptText) {
      showNotice("请输入剧本正文。");
      return;
    }
    if (
      scriptDirty &&
      projectState.shots.some(
        (shot) => shot.videoSha256 || shot.keyframeFileName,
      ) &&
      !(await confirmAction(
        "更新分镜后，原有分镜图片和视频需要重新制作。",
        "更新分镜",
      ))
    )
      return;
    setBusy(true);
    try {
      const res = await requestScript("/script/breakdown", {
        scriptText,
        projectUpdatedAt: projectState.updatedAt,
      });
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
      setBusy(false);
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
    const base = shotDrafts.get(shot.shotId)?.revision || revisionOf(shot);
    shotDrafts.set(shot.shotId, { ...readInspector(), revision: base });
    updateStageControls();
    $("rail-isolation-note").textContent = "有未保存的分镜改动";
  });

  $("rail-discard-shot-btn").addEventListener("click", () => {
    shotDrafts.delete(selectedShotId);
    renderStudio();
  });
  // 保存本镜文本参数（调用后端 PUT /shots/:shotId）
  $("rail-save-shot-btn")?.addEventListener("click", async () => {
    const shot = getSelectedShot();
    if (!shot || isBusy) return;
    setBusy(true);
    try {
      const base = shotDrafts.get(shot.shotId)?.revision;
      if (!base) return;
      const { actionText, ...fields } = readInspector();
      const res = await apiRequest(
        `/shots/${encodeURIComponent(shot.shotId)}`,
        "PUT",
        {
          ...fields,
          ...base,
          actionBeats: actionText
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean),
        },
      );
      if (res?.state) {
        shotDrafts.delete(shot.shotId);
        for (const [id, draft] of shotDrafts) {
          const other = res.state.shots.find((item) => item.shotId === id);
          if (
            draft.revision.projectUpdatedAt === base.projectUpdatedAt &&
            draft.revision.updatedAt === other?.updatedAt
          ) {
            draft.revision.projectUpdatedAt = res.state.updatedAt;
          }
        }
        applyResponse(res);
        renderStudio();
        showNotice(`已保存 ${shot.shotId} 的分镜参数`);
      }
    } catch (err) {
      showNotice(`保存失败：${err.message}`);
    } finally {
      setBusy(false);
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
    if (target !== "script" && !canUseMedia()) {
      showNotice("请先保存并确认剧本与分镜。");
      return;
    }
    if (target === "script" && shotDrafts.size) {
      showNotice("请先保存或撤销修改过的分镜。");
      return;
    }
    let reply;
    try {
      if (target === "script") {
        if (
          projectState.shots.some(
            (shot) => shot.videoSha256 || shot.keyframeFileName,
          ) &&
          !(await confirmAction(
            "修改全剧会更新分镜，原有图片和视频需要重新制作。",
            "修改全剧",
          ))
        )
          return;
        setBusy(true);
        try {
          const response = await requestScript("/script/revise", {
            instruction,
            projectUpdatedAt: projectState.updatedAt,
            scriptText: $("script-editor-textarea").value,
          });
          applyReplacement(response);
          reply = response.summary || "已更新剧本与分镜。";
          renderStudio();
        } finally {
          setBusy(false);
        }
      } else if (target === "video") {
        if (await handleRerenderShotVideo(instruction))
          reply = `已重绘 ${shot.shotId} 视频。`;
      } else if (await handleRegenerateKeyframe(instruction)) {
        reply = `已重绘 ${shot.shotId} 的分镜图片。`;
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
    setBusy(true);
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
      setBusy(false);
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
  void mountChatControls();
  chatRead = loadSdk().then(refreshProjectModels);
  setCreationSource();
  setMode("script");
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
  await chatRead;
}

void init();
