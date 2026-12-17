/* ------------------------------------------------------------------ *
 * 企鹅小屋 · 页面逻辑（原生 JS，无构建）
 *
 * 分工：
 *   本地规则 —— 生活状态、行为调度、条件回应、陪伴计时、走动、昼夜、小屋动态
 *   场景层   —— ui/scene.js：插画背景、精灵图集、热点、灯光与遮挡
 *   后端     —— 存档（host 由 index.ts 管）与「用户主动发消息」时的模型调用
 * 页面自身只调用工作台后端的 ../api/*，不接触任何密钥。
 * ------------------------------------------------------------------ */

(function () {
  "use strict";

  const API = "../api";
  const $ = (sel) => document.querySelector(sel);
  const HutScene = window.HutScene;
  const rooms = HutScene.ROOMS;

  const clamp = (v, min, max) =>
    Math.max(min == null ? 0 : min, Math.min(max == null ? 100 : max, v));
  const nowIso = () => new Date().toISOString();
  const uid = (p) =>
    `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const NOTE_MAX = 200;
  const NOTES_MAX = 10;
  const PAT_GAIN_COOLDOWN = 45 * 1000;
  const EAT_GAIN_COOLDOWN = 120 * 1000;
  const AUTO_EAT_COOLDOWN = 8 * 60 * 1000;

  function hhmm(iso) {
    const d = iso ? new Date(iso) : new Date();
    if (!Number.isFinite(d.getTime())) return "--:--";
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  function dayKey(iso) {
    const d = iso ? new Date(iso) : new Date();
    if (!Number.isFinite(d.getTime())) return "";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function dayLabel(key) {
    if (!key) return "";
    const today = dayKey(nowIso());
    const y = new Date();
    y.setDate(y.getDate() - 1);
    if (key === today) return "今天";
    if (key === dayKey(y.toISOString())) return "昨天";
    const d = new Date(`${key}T00:00:00`);
    if (!Number.isFinite(d.getTime())) return key;
    const week = "日一二三四五六"[d.getDay()];
    return `${d.getMonth() + 1} 月 ${d.getDate()} 日 · 周${week}`;
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  }

  /** 倒计时用的 mm:ss（超过一小时显示 h:mm:ss） */
  function clockText(ms) {
    const total = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0)
      return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function fmtDuration(ms) {
    const total = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h} 小时 ${m} 分`;
    if (m <= 0) return `${s} 秒`;
    return `${m} 分 ${String(s).padStart(2, "0")} 秒`;
  }

  function fmtAway(ms) {
    const minutes = Math.max(1, Math.round(ms / 60000));
    return minutes >= 60
      ? `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分钟`
      : `${minutes} 分钟`;
  }

  const NEED_KEYS = { energy: "精力", fullness: "饱腹", mood: "心情" };
  const PHASE_TEXT = { day: "白天", dusk: "傍晚", night: "夜间" };

  /* ------------------------------ 行为表 ------------------------------ */

  /**
   * 六张姿势图：stand / read / eat / play / sleep / wave。
   * 这里只描述「用哪张姿势、待在哪个落点、每分钟怎么变」，不发明新画面。
   * rates 是每分钟的变化；饱腹另有全屋统一 −0.08/分 的自然消耗。
   */
  const BEHAVIORS = {
    idle: {
      label: "发呆",
      pose: "stand",
      spot: "idle",
      rates: { energy: -0.35, fullness: -0.22, mood: 0.15 },
    },
    read: {
      label: "看书",
      pose: "read",
      spot: "read",
      rates: { energy: -0.5, fullness: -0.18, mood: 0.6 },
    },
    look: {
      label: "看窗外",
      pose: "stand",
      spot: "look",
      rates: { energy: -0.3, fullness: -0.18, mood: 0.4 },
    },
    play: {
      label: "玩游戏",
      pose: "play",
      spot: "play",
      rates: { energy: -1.3, fullness: -0.3, mood: 1.1 },
    },
    eat: {
      label: "吃点心",
      pose: "eat",
      spot: "eat",
      rates: { energy: 0.2, fullness: 0.5, mood: 0.4 },
    },
    stretch: {
      label: "伸懒腰",
      pose: "wave",
      spot: "stretch",
      rates: { energy: 1.2, fullness: -0.2, mood: 0.6 },
    },
    rest: {
      label: "打盹",
      pose: "sleep",
      spot: "rest",
      rates: { energy: 2.0, fullness: -0.15, mood: 0.3 },
    },
    sleep: {
      label: "睡觉",
      pose: "sleep",
      spot: "rest",
      rates: { energy: 1.6, fullness: -0.12, mood: 0.2 },
    },
    lounge: {
      label: "抱书歇会儿",
      pose: "read",
      spot: "rest",
      rates: { energy: 1.3, fullness: -0.15, mood: 0.5 },
    },
    company: {
      label: "陪着你",
      pose: "read",
      spot: "desk",
      rates: { energy: -0.2, fullness: -0.15, mood: 0.4 },
    },
    quiet: {
      label: "安静陪着",
      pose: "stand",
      spot: "idle",
      rates: { energy: -0.15, fullness: -0.16, mood: 0.3 },
    },
  };

  const ROOM_BEHAVIORS = {
    bedroom: [
      "idle",
      "read",
      "look",
      "play",
      "eat",
      "stretch",
      "rest",
      "lounge",
    ],
    living: [
      "idle",
      "read",
      "look",
      "play",
      "eat",
      "stretch",
      "rest",
      "lounge",
    ],
  };

  /** 会「站进屋里、需要被前面家具挡一下」的落点 */
  const FLOOR_SPOTS = { idle: true, look: true, stretch: true };

  /** 自主行为的最小间隔：避免同一种事连着做、也避免刷动态 */
  const AUTO_COOLDOWNS = {
    eat: AUTO_EAT_COOLDOWN,
    play: 4 * 60 * 1000,
    rest: 15 * 60 * 1000,
    read: 2 * 60 * 1000,
    look: 3 * 60 * 1000,
    stretch: 5 * 60 * 1000,
    lounge: 8 * 60 * 1000,
  };

  const INTERACTIONS = {
    bedroom: {
      penguin: { pat: true },
      desk: {
        behavior: "read",
        spot: "desk",
        bubble: ["它拉开椅子，趴在桌边看那本摊开的书。"],
        log: "你点了书桌，企鹅在桌边翻开一本书。",
      },
      shelf: {
        behavior: "read",
        spot: "shelf",
        bubble: ["它从书架上抽出一本旧绘本。"],
        log: "企鹅从书架上抽出一本书。",
      },
      snack: {
        behavior: "read",
        spot: "guide",
        bubble: ["低桌上摊着一本图鉴，它低头翻了起来。"],
        log: "企鹅在低桌边翻看图鉴。",
      },
      bed: {
        behavior: "rest",
        spot: "rest",
        bubble: ["它爬到床面上，枕着毯子休息。"],
        log: "你拍了拍床，企鹅躺到床面上休息。",
      },
      window: { curtain: true },
      lamp: { lamp: true },
    },
    living: {
      penguin: { pat: true },
      sofa: {
        behavior: "rest",
        spot: "rest",
        bubble: ["它把自己塞进沙发角里。"],
        log: "你拍了拍沙发，企鹅窝了进去。",
      },
      tv: {
        behavior: "play",
        spot: "tv",
        bubble: ["开机！屏幕亮起来了。"],
        log: "你打开了电视，企鹅握起了手柄。",
      },
      beanbag: {
        behavior: "read",
        spot: "beanbag",
        bubble: ["它抱着书坐进软垫里。"],
        log: "企鹅坐进软垫，翻开了书。",
      },
      coffee: {
        behavior: "eat",
        spot: "eat",
        bubble: ["茶几上的小饼干被发现了。"],
        log: "它在茶几边吃了块饼干。",
      },
      door: { goto: "bedroom" },
      window: { curtain: true },
      lamp: { lamp: true },
    },
  };

  /** 右下角六个动作：只点在场景里真正存在的落点上 */
  const ACTIONS = {
    look: {
      behavior: "look",
      bubble: ["它挪到窗边，往外看了一会儿。"],
      log: "你指了指窗户，企鹅看了一会儿窗外。",
    },
    read: {
      behavior: "read",
      bubble: ["它翻开一本书，慢慢看了起来。"],
      log: "你把书递给它，它翻开了。",
    },
    eat: {
      snack: true,
      bubble: ["它捧起一块小饼干。"],
      log: "你给了它一块小饼干。",
    },
    play: {
      behavior: "play",
      bubble: ["手柄亮起来了，再玩一局。"],
      log: "你把游戏手柄递过去，它接下了。",
    },
    rest: {
      behavior: "rest",
      bubble: ["它找了个软软的地方躺下来。"],
      log: "你拍了拍软垫，它躺下来休息。",
    },
    pat: { pat: true },
  };

  const COMPANION_MODES = {
    read: { label: "陪我读书", line: "它抱着书挪到你旁边，慢慢翻起来。" },
    tend: { label: "陪我做事", line: "它抱着书坐到你旁边，安静地陪你做事。" },
  };

  /** 已校准的两处落点：卧室书桌、客厅软垫 */
  const COMPANION_SPOTS = { bedroom: "desk", living: "beanbag" };

  /* ------------------------------ 小游戏 ------------------------------ */

  const GAME_LOCK_MS = 760;

  /** 六对图案：与界面同一套线稿风格（细线、单色、无糖果色） */
  const PAIR_ICON = {
    moon: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.8 21.4A9.6 9.6 0 0 1 11 10.2a9.8 9.8 0 1 0 10.8 11.2Z"/><path d="m23.6 7.4.6 1.8 1.8.6-1.8.6-.6 1.8-.6-1.8-1.8-.6 1.8-.6Z"/></svg>',
    star: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 5.4 3.1 7.2 7.8.7-5.9 5.2 1.7 7.6L16 22l-6.7 4.1 1.7-7.6-5.9-5.2 7.8-.7Z"/></svg>',
    flower:
      '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="16" cy="16" r="2.9"/><ellipse cx="16" cy="9.6" rx="2.5" ry="3.8"/><ellipse cx="16" cy="9.6" rx="2.5" ry="3.8" transform="rotate(72 16 16)"/><ellipse cx="16" cy="9.6" rx="2.5" ry="3.8" transform="rotate(144 16 16)"/><ellipse cx="16" cy="9.6" rx="2.5" ry="3.8" transform="rotate(216 16 16)"/><ellipse cx="16" cy="9.6" rx="2.5" ry="3.8" transform="rotate(288 16 16)"/></svg>',
    leaf: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M25.4 6.6c-9.4.5-15.6 4.4-15.6 10.6 0 3.3 2.5 5.8 5.8 5.8 6.2 0 10.1-6.4 9.8-16.4Z"/><path d="M9.6 23c3-4.3 6.2-7.1 10.4-9.2"/></svg>',
    tea: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.4 13.2h12.4v4.2a6.2 6.2 0 0 1-6.2 6.2 6.2 6.2 0 0 1-6.2-6.2Z"/><path d="M20.8 14.6h1.9a2.7 2.7 0 0 1 0 5.4h-1.9"/><path d="M6.6 26.2h15"/><path d="M13 10.4c0-1.3 1.7-1.5 1.7-2.8"/></svg>',
    book: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 9.4C13.1 7.6 9.7 7.6 7 8.6v14c2.7-1 6.1-1 9 .8 2.9-1.8 6.3-1.8 9-.8v-14c-2.7-1-6.1-1-9 .8Z"/><path d="M16 9.4v14"/></svg>',
  };

  const GAME_PAIRS = [
    { key: "moon", label: "月亮" },
    { key: "star", label: "星星" },
    { key: "flower", label: "花" },
    { key: "leaf", label: "叶子" },
    { key: "tea", label: "茶杯" },
    { key: "book", label: "书" },
  ];

  const pairLabel = (key) =>
    (GAME_PAIRS.find((pair) => pair.key === key) || {}).label || "图案";

  /* ------------------------------ 纪念 ------------------------------ */

  /**
   * 六张纪念卡：条件全部来自持久化计数，日期来自那次真实事件。
   * `date` 拿不到依据时返回 null —— 宁可不发，也不编一个日期。
   */
  const MEMORIALS = [
    {
      id: "first-companion",
      name: "第一次陪你到最后",
      cond: "完整走完一段陪伴",
      note: "第一次把约好的时间走完，谁都没有提前离开。",
      ready: (st) => st.companionDone >= 1,
      date: (st) => st.firstCompanionAt,
      evidence: (st) => `完整陪伴 ${fmtDuration(st.companionDoneMs)}`,
    },
    {
      id: "first-game",
      name: "第一次一起通关",
      cond: "完成一局「找到成对的星星」",
      note: "六对图案都找齐了，最后一对翻开时它跳了一下。",
      ready: (st) => st.gameWins >= 1,
      date: (st) => st.firstGameWinAt,
      evidence: (st) =>
        st.gameBestMoves
          ? `最好成绩 ${st.gameBestMoves} 步`
          : "一起翻完了整盘牌",
    },
    {
      id: "first-note",
      name: "第一张小纸条",
      cond: "写下并保存一张纸条",
      note: "你写下的事，它开始记着了。",
      ready: (st) => st.noteSaved >= 1,
      date: (st) => st.firstNoteAt,
      evidence: () => "保存过一张写着心事的纸条",
    },
    {
      id: "companion-45",
      name: "四十五分钟的那一次",
      cond: "完整走完一段 45 分钟的陪伴",
      note: "时针走了一大格，它一直没动。",
      ready: (st) => st.companionDone45 >= 1,
      date: (st) => st.first45At,
      evidence: () => "45 分钟陪伴完成",
    },
    {
      id: "three-days",
      name: "三天的痕迹",
      cond: "三天各有一次真实的共同活动",
      note: "三天，三件小事，被同一个屋子收着。",
      ready: (st) => st.activityDays.length >= 3,
      date: (st) =>
        st.activityDays[2] ? `${st.activityDays[2]}T12:00:00` : null,
      evidence: (st) => `${st.activityDays.length} 天在一起`,
    },
    {
      id: "five-companions",
      name: "五段陪伴",
      cond: "完整走完五段陪伴",
      note: "攒下了五段安安静静的时间。",
      ready: (st) => st.companionDone >= 5,
      date: (st) => st.lastCompanionAt,
      evidence: (st) => `累计 ${st.companionDone} 段完整陪伴`,
    },
  ];

  /* ------------------------------ 状态 ------------------------------ */

  const S = {
    booted: false,
    room: "bedroom",
    spotKey: null,
    pose: "stand",
    behavior: "idle",
    behaviorUntil: 0,
    intentUntil: 0,
    walking: false,
    props: {
      bedroom: { lamp: false, curtain: true },
      living: { lamp: false, curtain: true },
    },
    needs: { energy: 82, fullness: 66, mood: 78 },
    profile: { nickname: "小企鹅", hutName: "企鹅小屋" },
    phase: "day",
    phaseOverride: null,
    log: [],
    chats: [],
    notes: [],
    journal: [],
    companion: null,
    cooldowns: { pat: null, eat: null },
    /** 当前翻牌局（跨刷新保留）；progress 是累计计数与已解锁的纪念 */
    game: null,
    progress: {
      stats: {
        companionDone: 0,
        companionDoneMs: 0,
        companionDone45: 0,
        noteSaved: 0,
        gameWins: 0,
        gameBestMoves: null,
        gameBestMs: null,
        activityDays: [],
        firstCompanionAt: null,
        lastCompanionAt: null,
        firstGameWinAt: null,
        firstNoteAt: null,
        first45At: null,
        seededAt: null,
      },
      memorials: [],
    },
    /** 三个集合各自的最后修改时刻：旧页面不带这些字段，改不动这里的笔记、手账和对话 */
    notesUpdatedAt: null,
    journalUpdatedAt: null,
    chatsUpdatedAt: null,
    gameUpdatedAt: null,
    progressUpdatedAt: null,
    savedAt: null,
    dirty: false,
    sending: false,
    lastOutgoing: "",
    lastAutoAt: {},
    lastAutoLogAt: 0,
    lastAutoEatAt: 0,
    lastComfortHintAt: 0,
    ui: {
      panel: "now",
      companionMode: "read",
      companionMinutes: 15,
      editingNoteId: null,
      pendingDeleteId: null,
      choiceOpen: false,
      gameLock: 0,
      gameOpen: false,
      photoOpen: false,
      memOpen: null,
      lastFocus: null,
    },
    timers: {
      poll: null,
      say: null,
      wave: null,
      toast: null,
      save: null,
      delete: null,
    },
  };

  const el = {
    stage: $("#stage"),
    frame: $("#frame"),
    bgOpen: $("#bg-open"),
    bgClosed: $("#bg-closed"),
    canvas: $("#actor"),
    glow: $("#glow"),
    glowB: $("#glow-b"),
    screenglow: $("#screenglow"),
    veil: $("#veil"),
    hotspots: $("#hotspots"),
    pet: $("#pet"),
    say: $("#hud-say"),
    bubble: $("#hud-bubble"),
    actions: $("#actions"),
    toast: $("#toast"),
    hutName: $("#hut-name"),
    roomLabel: $("#room-label"),
    nowBadge: $("#now-badge"),
    nowRoom: $("#now-room"),
    nowLine: $("#now-line"),
    nowMeta: $("#now-meta"),
    nowDesc: $("#now-desc"),
    meters: $("#meters"),
    chatList: $("#chat-list"),
    chatForm: $("#chat-form"),
    chatInput: $("#chat-input"),
    chatSend: $("#chat-send"),
    logList: $("#log-list"),
    nickname: $("#input-nickname"),
    hutname: $("#input-hutname"),
    saveChip: $("#save-chip"),
    saveMeta: $("#save-meta"),
    clock: $("#clock"),
    phaseLabel: $("#phase-label"),
    roomSwitch: $("#room-switch"),
    phaseSwitch: $("#phase-switch"),
    settings: $("#settings"),
    settingsBtn: $("#open-settings"),
    closeSettings: $("#close-settings"),
    curtainBtn: $("#toggle-curtain"),
    lampBtn: $("#toggle-lamp"),
    drawer: $("#drawer"),
    drawerBody: $("#drawer-body"),
    drawerTabs: $("#drawer-tabs"),
    drawerTitle: $("#drawer-title"),
    openDiary: $("#open-diary"),
    openChat: $("#open-chat"),
    closeDrawer: $("#close-drawer"),
    scrim: $("#scrim"),
    openCompanion: $("#open-companion"),
    openCompanion2: $("#open-companion-2"),
    companionCard: $("#companion-card"),
    closeCompanion: $("#close-companion"),
    companionMode: $("#companion-mode"),
    companionDuration: $("#companion-duration"),
    startCompanion: $("#start-companion"),
    companionTag: $("#companion-tag"),
    ctagMode: $("#ctag-mode"),
    ctagTime: $("#ctag-time"),
    ctagState: $("#ctag-state"),
    ctagPause: $("#ctag-pause"),
    ctagEnd: $("#ctag-end"),
    companionSummary: $("#companion-summary"),
    choice: $("#choice"),
    choiceText: $("#choice-text"),
    choiceOpts: $("#choice-opts"),
    journalList: $("#journal-list"),
    noteForm: $("#note-form"),
    noteInput: $("#note-input"),
    noteSave: $("#note-save"),
    noteCount: $("#note-count"),
    noteLimit: $("#note-limit"),
    noteList: $("#note-list"),
    openPhoto: $("#open-photo"),
    game: $("#game"),
    gameGrid: $("#game-grid"),
    gameMoves: $("#game-moves"),
    gameTime: $("#game-time"),
    gameSub: $("#game-sub"),
    gameNote: $("#game-note"),
    gameClose: $("#game-close"),
    gameRestart: $("#game-restart"),
    gameExit: $("#game-exit"),
    photo: $("#photo"),
    photoStage: $("#photo-stage"),
    photoSave: $("#photo-save"),
    photoClose: $("#photo-close"),
    photoRetry: $("#photo-retry"),
    photoErr: $("#photo-err"),
    photoOptName: $("#photo-opt-name"),
    photoOptDate: $("#photo-opt-date"),
    photoOptAct: $("#photo-opt-act"),
    memorialList: $("#memorial-list"),
    memview: $("#memview"),
    memviewName: $("#memview-name"),
    memviewDate: $("#memview-date"),
    memviewNote: $("#memview-note"),
    memviewEv: $("#memview-ev"),
    memviewClose: $("#memview-close"),
    debugOpen: $("#debug-open"),
    debugPad: $("#debug-pad"),
    debugBody: $("#debug-body"),
    debugClose: $("#debug-close"),
  };

  let stage = null;
  let saveChain = Promise.resolve();
  let lastTick = Date.now();

  /* ------------------------------ 后端 ------------------------------ */

  async function api(path, options) {
    const opt = options || {};
    const res = await fetch(API + path, {
      method: opt.method || "GET",
      headers: opt.body ? { "content-type": "application/json" } : undefined,
      body: opt.body ? JSON.stringify(opt.body) : undefined,
    });
    const type = res.headers.get("content-type") || "";
    let data = null;
    if (type.includes("json")) {
      data = await res.json().catch(() => null);
    }
    if (!res.ok) {
      const message =
        data && typeof data.error === "string"
          ? data.error
          : `请求失败（HTTP ${res.status}）`;
      throw new Error(message);
    }
    return data;
  }

  /* ------------------------------ 渲染 ------------------------------ */

  function renderMeters() {
    el.meters.innerHTML = Object.keys(NEED_KEYS)
      .map((key) => {
        const value = Math.round(S.needs[key]);
        return (
          `<div class="meter" data-need="${key}">` +
          `<span class="meter__label"><i class="meter__dot"></i>${NEED_KEYS[key]}</span>` +
          `<span class="meter__track"><i class="meter__fill" style="width:${value}%"></i></span>` +
          `<span class="meter__value">${value}</span>` +
          `</div>`
        );
      })
      .join("");
  }

  function behaviorLabel(key) {
    if (key === "company" && S.companion)
      return COMPANION_MODES[S.companion.mode].label;
    return (BEHAVIORS[key] || BEHAVIORS.idle).label;
  }

  /** 所有独白都按当前房间、时段和状态挑一句，不用与场景无关的固定台词 */
  function lineFor(key) {
    const room = S.room;
    const phase = S.phase;
    switch (key) {
      case "read":
        return room === "living"
          ? "它窝在软垫里看书，偶尔抬头看看窗外。"
          : "它抱着那本蓝色的书，看得挺入神。";
      case "look":
        return phase === "night"
          ? "它贴着窗看外面的夜色，尾巴慢慢晃。"
          : phase === "dusk"
            ? "它站在窗边往外看，天色正一点点沉下来。"
            : "它站在窗边，太阳落在它的肩背上。";
      case "play":
        if (S.ui.gameOpen) {
          return room === "living"
            ? "它把牌摊在茶几边上，等你翻下一张。"
            : "它盘腿坐着，牌摊在毯子上，等你翻。";
        }
        return room === "living"
          ? "它握着电视手柄，说再玩最后一局。"
          : "它盘腿坐着玩掌机，屏幕的光映在脸上。";
      case "eat":
        return "它捧着一块小饼干，吃得正香。";
      case "stretch":
        return "它举起翅膀，伸了个长长的懒腰。";
      case "rest":
      case "sleep":
        return phase === "night"
          ? "它已经睡熟了，呼吸很轻。"
          : "它侧躺着打盹，呼吸慢慢匀了。";
      case "lounge":
        return "它抱着书靠在软垫上，眼睛半阖着。";
      case "company":
        return "它抱着书坐在你旁边，偶尔翻一页。";
      case "quiet":
        return "它靠在你旁边，安安静静地待着。";
      default:
        return phase === "night"
          ? "它坐在毯子上发呆，偶尔眨一下眼。"
          : "它站在地毯上发呆，尾巴轻轻晃。";
    }
  }

  function renderNow() {
    el.nowBadge.textContent = behaviorLabel(S.behavior);
    el.nowRoom.textContent = rooms[S.room].short;
    el.nowLine.textContent = lineFor(S.behavior);
    const moodText =
      S.needs.mood >= 75
        ? "心情很好"
        : S.needs.mood >= 50
          ? "心情还不错"
          : S.needs.mood >= 30
            ? "有点闷闷的"
            : "有点低落";
    const phaseText =
      S.phase === "day"
        ? "阳光正好"
        : S.phase === "dusk"
          ? "外面开始发黄"
          : "屋里点着灯";
    const bits = [phaseText, moodText];
    if (companionLive()) {
      const c = S.companion;
      bits.push(
        `${c.status === "paused" ? "陪伴暂停，还剩" : "还有"} ${clockText(companionRemaining(c))}`,
      );
    }
    if (S.props[S.room].lamp) bits.push("灯开着");
    el.nowMeta.textContent = `${bits.join("，")}。`;
    if (el.nowDesc) {
      el.nowDesc.textContent = `${rooms[S.room].label} · ${PHASE_TEXT[S.phase]} · ${behaviorLabel(S.behavior)}`;
    }
  }

  function renderLog() {
    if (!S.log.length) {
      el.logList.innerHTML =
        '<li class="log__empty">还没有什么动静，点点屋里的东西试试。</li>';
      return;
    }
    el.logList.innerHTML = S.log
      .slice(0, 5)
      .map(
        (item) =>
          `<li class="log__item"><span class="log__time">${hhmm(item.at)}</span><span>${esc(item.text)}</span></li>`,
      )
      .join("");
  }

  function chatHtml(chat, index) {
    if (chat.role === "user") {
      return `<div class="msg msg--user">${esc(chat.text)}<span class="msg__meta">${hhmm(chat.at)}</span></div>`;
    }
    if (chat.status === "pending") {
      return `<div class="msg msg--pg msg--pending">正在想<span class="dots"></span><span class="msg__meta">模型回复中…</span></div>`;
    }
    if (chat.status === "failed") {
      let retryText = "";
      for (let i = index - 1; i >= 0; i -= 1) {
        if (S.chats[i] && S.chats[i].role === "user") {
          retryText = S.chats[i].text;
          break;
        }
      }
      return (
        `<div class="msg msg--pg msg--error">它这次没说出话来。<span class="msg__meta">${esc(chat.error || "模型调用失败")}</span>` +
        (retryText
          ? `<button type="button" class="msg__retry" data-retry="${esc(retryText)}">再试一次</button>`
          : "") +
        `</div>`
      );
    }
    return `<div class="msg msg--pg">${esc(chat.text)}<span class="msg__meta">AI 回复 · ${hhmm(chat.at)}</span></div>`;
  }

  function renderChat() {
    const list = S.chats.slice(-16);
    if (!list.length) {
      el.chatList.innerHTML =
        '<p class="chat__empty">它现在住在这里。说句话，它会用自己的语气回你。</p>';
      return;
    }
    const offset = S.chats.length - list.length;
    el.chatList.innerHTML = list
      .map((chat, i) => chatHtml(chat, i + offset))
      .join("");
    el.chatList.scrollTop = el.chatList.scrollHeight;
  }

  function renderProfile() {
    el.hutName.textContent = S.profile.hutName;
    el.nickname.value = S.profile.nickname;
    el.hutname.value = S.profile.hutName;
    el.drawerTitle.textContent = S.profile.hutName;
    document.title = `${S.profile.hutName} · ${S.profile.nickname}`;
  }

  function renderSaveMeta() {
    el.saveMeta.textContent = S.savedAt
      ? `上次保存 ${hhmm(S.savedAt)}（${new Date(S.savedAt).toLocaleDateString("zh-CN")}）`
      : "还没有存档";
  }

  /** 房间、灯、窗帘、时段写到舞台属性上，场景层负责换图与打光 */
  function applyStage() {
    const props = S.props[S.room];
    el.stage.dataset.phase = S.phase;
    el.stage.dataset.lamp = props.lamp ? "on" : "off";
    el.stage.dataset.curtain = props.curtain ? "open" : "closed";
    el.phaseLabel.textContent = PHASE_TEXT[S.phase];
    el.clock.textContent = hhmm();

    el.roomSwitch.querySelectorAll("[data-room]").forEach((btn) => {
      btn.classList.toggle("is-on", btn.dataset.room === S.room);
    });
    el.phaseSwitch.querySelectorAll("[data-phase]").forEach((btn) => {
      const active = S.phaseOverride
        ? btn.dataset.phase === S.phaseOverride
        : btn.dataset.phase === "auto";
      btn.classList.toggle("is-on", active);
    });
    el.roomLabel.textContent = S.phaseOverride
      ? `${rooms[S.room].short} · 预览`
      : rooms[S.room].short;

    el.curtainBtn.setAttribute(
      "aria-pressed",
      props.curtain ? "true" : "false",
    );
    el.curtainBtn.querySelector("b").textContent = props.curtain
      ? "拉开"
      : "合上";
    el.lampBtn.setAttribute("aria-pressed", props.lamp ? "true" : "false");
    el.lampBtn.querySelector("b").textContent = props.lamp ? "叠加中" : "关着";

    const activeAction =
      {
        look: "look",
        read: "read",
        eat: "eat",
        play: "play",
        rest: "rest",
        sleep: "rest",
        lounge: "rest",
      }[S.behavior] || "";
    el.actions.querySelectorAll("[data-action]").forEach((btn) => {
      btn.classList.toggle("is-on", btn.dataset.action === activeAction);
    });
    if (el.nowRoom) el.nowRoom.textContent = rooms[S.room].short;

    if (stage) {
      stage.setPhase(S.phase);
      stage.setProps(
        {
          lamp: props.lamp,
          curtain: props.curtain,
          playing: S.behavior === "play" && S.room === "living",
        },
        S.phase,
      );
    }
  }

  /* ------------------------------ 企鹅 ------------------------------ */

  function setPose(pose) {
    S.pose = pose;
    if (stage) stage.setPose(pose);
  }

  /** 简短气泡：贴在左下角的卡片里，不挡住房间 */
  function showBubble(text) {
    if (!text || !el.say) return;
    el.say.textContent = text;
    el.say.hidden = false;
    el.say.classList.remove("is-in");
    void el.say.offsetWidth;
    el.say.classList.add("is-in");
    if (S.timers.say) clearTimeout(S.timers.say);
    S.timers.say = setTimeout(() => {
      el.say.hidden = true;
    }, 5200);
  }

  function wave() {
    if (!stage) return;
    stage.nudge();
    stage.setPose("wave");
    S.pose = "wave";
    if (S.timers.wave) clearTimeout(S.timers.wave);
    S.timers.wave = setTimeout(() => {
      if (!stage) return;
      if (S.behavior === "sleep" || S.behavior === "rest") return;
      S.pose = (BEHAVIORS[S.behavior] || BEHAVIORS.idle).pose || "stand";
      stage.setPose(S.pose);
    }, 2600);
  }

  /* ------------------------------ 走动 ------------------------------ */

  function routeTo(spotKey) {
    const room = rooms[S.room];
    const current =
      S.spotKey && room.spots[S.spotKey]
        ? room.spots[S.spotKey].path || []
        : [];
    const next = room.spots[spotKey] ? room.spots[spotKey].path || [] : [];
    const back = current
      .slice()
      .reverse()
      .map((p) => [p[0], p[1]]);
    return back.concat(next.map((p) => [p[0], p[1]]));
  }

  let behaviorSeq = 0;

  function durationFor(key) {
    const base = {
      idle: 26000,
      read: 46000,
      look: 28000,
      play: 40000,
      eat: 18000,
      stretch: 10000,
      rest: 70000,
      sleep: 90000,
      lounge: 50000,
      company: 10 * 60 * 1000,
      quiet: 30000,
    };
    const ms = base[key] || 30000;
    return ms * (0.8 + Math.random() * 0.5);
  }

  async function startBehavior(key, opts) {
    const options = opts || {};
    const seq = ++behaviorSeq;
    const room = rooms[S.room];
    let behavior = BEHAVIORS[key] || BEHAVIORS.idle;

    // 自主吃点心：饱腹足够或刚吃过就不真吃，换成就地待着
    if (key === "eat" && !options.user && !options.silent) {
      const now = Date.now();
      if (S.needs.fullness > 80 || now - S.lastAutoEatAt < AUTO_EAT_COOLDOWN) {
        key = "idle";
        behavior = BEHAVIORS.idle;
      } else {
        S.lastAutoEatAt = now;
        S.needs.fullness = clamp(S.needs.fullness + 5);
        S.needs.mood = clamp(S.needs.mood + moodGain(1));
      }
    }

    const spotKey = options.spot || behavior.spot || key;
    const spot = room.spots[spotKey] || room.spots.idle;
    S.behavior = key;
    S.behaviorUntil = Date.now() + 400;

    if (S.spotKey !== spotKey) {
      S.walking = true;
      if (stage) stage.setPose("stand");
      const done = stage ? await stage.walk(routeTo(spotKey)) : true;
      if (seq !== behaviorSeq) return;
      S.walking = false;
      if (!done) return;
      S.spotKey = spotKey;
    }
    if (stage) {
      stage.place(spot.foot, !!FLOOR_SPOTS[spotKey]);
      stage.setPose(behavior.pose || "stand");
    }
    S.pose = behavior.pose || "stand";
    S.behaviorUntil = Date.now() + durationFor(key);

    if (options.user) S.intentUntil = Date.now() + 45000;
    if (!options.user) {
      S.lastAutoAt[key] = Date.now();
      if (!options.silent) maybeAutoLog(key);
    }

    applyStage();
    renderNow();
    renderMeters();
    scheduleSave();
  }

  function pickBehavior() {
    const pool = ROOM_BEHAVIORS[S.room];
    const n = S.needs;
    const night = S.phase === "night";
    const lampOn = S.props[S.room].lamp;
    const day = S.phase === "day";
    const weights = {
      idle: 0.9,
      read:
        1.05 +
        (night ? 0.45 : 0) +
        (lampOn ? 0.3 : 0) +
        (n.mood < 60 ? 0.3 : 0),
      look: (day ? 1.05 : 0.35) + (S.props[S.room].curtain ? 0.15 : 0),
      play: (n.energy > 40 ? 0.9 : 0.04) + (n.mood < 55 ? 0.4 : 0),
      eat: (n.fullness < 55 ? 1.4 : 0.05) + (n.fullness < 30 ? 1.2 : 0),
      stretch: 0.4 + (n.energy < 55 ? 0.7 : 0),
      rest: (n.energy < 50 ? 1.6 : 0.25) + (night ? 2.0 : 0),
      lounge: (day ? 0.35 : 0.2) + (n.energy < 70 ? 0.5 : 0),
    };
    const now = Date.now();
    let total = 0;
    const list = pool.map((key) => {
      let w = Math.max(0.02, weights[key] || 0.3);
      if (key === S.behavior) w *= 0.25;
      const cooldown = AUTO_COOLDOWNS[key];
      if (cooldown && now - (S.lastAutoAt[key] || 0) < cooldown) w = 0.02;
      // 刚做过的事降权：最近三次里出现过的再减半
      total += w;
      return { key, w };
    });
    let roll = Math.random() * total;
    let chosen = list[0].key;
    for (const item of list) {
      roll -= item.w;
      if (roll <= 0) {
        chosen = item.key;
        break;
      }
    }
    return chosen;
  }

  /** 自主行为的小动静：只在状态合适时记一条，隔一段时间才有 */
  function maybeAutoLog(key) {
    const now = Date.now();
    if (now - S.lastAutoLogAt < 150000) return;
    if (Math.random() > 0.22) return;
    S.lastAutoLogAt = now;
    addLog(autoLine(key));
  }

  function autoLine(key) {
    const room = S.room;
    const phase = S.phase;
    if (key === "play")
      return room === "living"
        ? "它自己开了电视，手柄按得很轻。"
        : "它自己盘腿坐着，玩了两局掌机。";
    if (key === "read")
      return room === "living"
        ? "它在软垫里翻书，偶尔抬头发会儿呆。"
        : "它趴在桌边翻书，灯把书页照得发黄。";
    if (key === "look")
      return phase === "night"
        ? "它贴着窗看外面的夜色，呵了口气。"
        : "它站在窗边看了一会儿，尾巴慢慢晃。";
    if (key === "rest")
      return phase === "night"
        ? "它自己窝到软软的地方睡着了。"
        : "它打了个盹，呼吸慢慢匀了。";
    if (key === "eat") return "它自己跑去吃了一块小饼干。";
    if (key === "stretch") return "它自己伸了个长长的懒腰。";
    if (key === "sleep") return "它睡熟了，呼吸很轻。";
    if (key === "lounge") return "它抱着书在软垫上靠了会儿，没翻几页。";
    return "它在地毯上待了会儿。";
  }

  function maybeDecide() {
    if (!S.booted || S.walking || S.ui.choiceOpen) return;
    if (companionLive()) return;
    const now = Date.now();
    if (now < S.behaviorUntil || now < S.intentUntil) return;
    startBehavior(pickBehavior(), {});
  }

  /** 站定后的轻微小动静，不改动作、不写日志 */
  function ambientPulse() {
    if (!S.booted || companionLive() || S.walking || S.ui.choiceOpen) return;
    if (S.behavior === "sleep" || S.behavior === "rest") return;
    if (Math.random() < 0.18 && stage) stage.nudge();
  }

  /* ------------------------------ 数值平衡 ------------------------------ */

  /** 心情越接近 100，活动带来的收益越小，避免长期三项全满 */
  function moodFactor() {
    const headroom = Math.max(0, Math.min(1, (100 - S.needs.mood) / 45));
    return 0.25 + headroom * 0.75;
  }

  function moodGain(amount) {
    return amount * moodFactor();
  }

  function tickNeeds() {
    const now = Date.now();
    const minutes = Math.min(5, Math.max(0, (now - lastTick) / 60000));
    lastTick = now;
    if (!S.booted || minutes <= 0) return;
    const b = BEHAVIORS[S.behavior] || BEHAVIORS.idle;
    const rates = b.rates;
    S.needs.energy = clamp(S.needs.energy + rates.energy * minutes);
    // 饱腹始终自然下降，活动再叠加一点
    S.needs.fullness = clamp(
      S.needs.fullness + (rates.fullness - 0.08) * minutes,
    );
    let moodRate = rates.mood * moodFactor();
    if (S.needs.mood > 85) moodRate -= 0.4;
    else if (S.needs.mood < 58) moodRate += 0.22;
    else moodRate += (72 - S.needs.mood) * 0.012;
    if (S.needs.energy < 15) moodRate -= 0.15;
    if (S.needs.fullness < 12) moodRate -= 0.2;
    S.needs.mood = clamp(S.needs.mood + moodRate * minutes);
    renderMeters();
    renderNow();
    S.dirty = true;
  }

  /* ------------------------------ 昼夜 ------------------------------ */

  function phaseOfNow() {
    if (S.phaseOverride) return S.phaseOverride;
    const h = new Date().getHours();
    if (h >= 7 && h < 17) return "day";
    if (h >= 17 && h < 20) return "dusk";
    return "night";
  }

  function refreshPhase() {
    const next = phaseOfNow();
    if (next !== S.phase) {
      S.phase = next;
      applyStage();
      renderNow();
    }
    el.clock.textContent = hhmm();
  }

  /* ------------------------------ 手账 / 动态 ------------------------------ */

  function addLog(text) {
    S.log.unshift({ id: uid("l"), at: nowIso(), text });
    S.log = S.log.slice(0, 60);
    renderLog();
    scheduleSave();
  }

  function addJournal(kind, text, opts) {
    const o = opts || {};
    const now = nowIso();
    const last = S.journal[0];
    const windowMs = o.within || 5 * 60 * 1000;
    const sameDay = last && dayKey(last.at) === dayKey(now);
    if (
      o.merge !== false &&
      last &&
      last.kind === kind &&
      sameDay &&
      Date.now() - Date.parse(last.at) < windowMs
    ) {
      last.count = (last.count || 1) + 1;
      last.lastAt = now;
    } else {
      S.journal.unshift({
        id: uid("j"),
        at: now,
        lastAt: null,
        kind,
        text,
        count: 1,
        minutes:
          typeof o.minutes === "number" && Number.isFinite(o.minutes)
            ? o.minutes
            : null,
      });
    }
    S.journal = S.journal.slice(0, 400);
    S.journalUpdatedAt = now;
    // 真正一起做过事的日子（本地日期，去重）：三天/五天这类纪念靠它累计
    markActivityDay(now);
    renderJournal();
    scheduleSave();
  }

  function journalEntryHtml(item) {
    const time = `${hhmm(item.at)}${item.lastAt && item.lastAt !== item.at ? `–${hhmm(item.lastAt)}` : ""}`;
    const count =
      item.count > 1 ? `<span class="jcount">×${item.count}</span>` : "";
    const dur =
      typeof item.minutes === "number"
        ? `<span class="jdur">${fmtDuration(item.minutes * 60000)}</span>`
        : "";
    return (
      `<li class="jitem" data-kind="${esc(item.kind)}">` +
      `<span class="jtime">${time}</span>` +
      `<span class="jtext">${esc(item.text)}${count}${dur}</span>` +
      `</li>`
    );
  }

  function renderJournal() {
    if (!el.journalList) return;
    if (!S.journal.length) {
      el.journalList.innerHTML =
        '<p class="dnote">还没有一起做过的事。摸头、看书、陪它待一会儿都会记在这里。</p>';
      return;
    }
    const groups = new Map();
    for (const item of S.journal) {
      const key = dayKey(item.at);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    el.journalList.innerHTML = [...groups.entries()]
      .map(
        ([key, items]) =>
          `<section class="jday"><h4>${dayLabel(key)}</h4><ul>${items.map(journalEntryHtml).join("")}</ul></section>`,
      )
      .join("");
  }

  /* ------------------------------ 陪伴计时 ------------------------------ */

  function companionElapsed(c) {
    if (!c) return 0;
    const base = Number(c.accumulatedMs) || 0;
    if (c.status === "active" && c.runningSince) {
      const running = Date.now() - Date.parse(c.runningSince);
      return base + (Number.isFinite(running) ? Math.max(0, running) : 0);
    }
    return base;
  }

  function companionRemaining(c) {
    if (!c) return 0;
    return Math.max(0, (Number(c.targetMs) || 0) - companionElapsed(c));
  }

  function companionLive() {
    return (
      !!S.companion &&
      (S.companion.status === "active" || S.companion.status === "paused")
    );
  }

  function companionModeLabel(c) {
    return COMPANION_MODES[c && c.mode === "tend" ? "tend" : "read"].label;
  }

  async function enterCompanionSpot() {
    if (!S.companion) return;
    const spot = COMPANION_SPOTS[S.room] || "desk";
    await startBehavior("company", { user: true, spot });
  }

  async function startCompanion(minutes, mode) {
    if (companionLive()) {
      showToast("已经在一起待着了，浮签上可以暂停或结束。");
      return false;
    }
    const mins = Math.min(180, Math.max(0.05, Number(minutes) || 15));
    const targetMs = Math.round(mins * 60000);
    const now = nowIso();
    S.companion = {
      id: uid("cp"),
      mode: mode === "tend" ? "tend" : "read",
      targetMs,
      accumulatedMs: 0,
      runningSince: now,
      status: "active",
      startedAt: now,
      completedAt: null,
      completedMs: null,
    };
    S.lastComfortHintAt = 0;
    const label = companionModeLabel(S.companion);
    addJournal(
      "companion-start",
      `开始「${label}」，约好 ${fmtDuration(targetMs)}。`,
      { merge: false, minutes: null },
    );
    setCompanionCard(false);
    await enterCompanionSpot();
    renderCompanionTag();
    renderCompanionSummary();
    showBubble(COMPANION_MODES[S.companion.mode].line);
    await saveNow();
    return true;
  }

  async function pauseCompanion() {
    const c = S.companion;
    if (!c || c.status !== "active") return;
    c.accumulatedMs = companionElapsed(c);
    c.runningSince = null;
    c.status = "paused";
    renderCompanionTag();
    renderCompanionSummary();
    renderNow();
    showToast("先停一会儿，继续时接着算。");
    await saveNow();
  }

  async function resumeCompanion() {
    const c = S.companion;
    if (!c || c.status !== "paused") return;
    if (companionRemaining(c) <= 0) {
      await finishCompanion("done");
      return;
    }
    c.runningSince = nowIso();
    c.status = "active";
    S.lastComfortHintAt = 0;
    await enterCompanionSpot();
    renderCompanionTag();
    renderCompanionSummary();
    renderNow();
    showToast("接着一起待着。");
    await saveNow();
  }

  async function finishCompanion(kind) {
    const c = S.companion;
    if (!c || (c.status !== "active" && c.status !== "paused")) return;
    const rawElapsed = companionElapsed(c);
    // 完成记到约定的时长为止：中途关掉再打开，也不会把离开的几小时算成陪伴
    const elapsed = Math.min(rawElapsed, c.targetMs);
    c.accumulatedMs = elapsed;
    c.runningSince = null;
    c.completedMs = elapsed;
    c.completedAt = nowIso();
    c.status = kind === "done" ? "done" : "ended";
    const label = companionModeLabel(c);
    const dur = fmtDuration(elapsed);
    if (kind === "done") {
      const stats = S.progress.stats;
      stats.companionDone += 1;
      stats.companionDoneMs += elapsed;
      stats.lastCompanionAt = c.completedAt;
      if (!stats.firstCompanionAt) stats.firstCompanionAt = c.completedAt;
      // 只有真的走满 45 分钟以上的完整陪伴才算这段
      if (elapsed >= 44.5 * 60000) {
        stats.companionDone45 += 1;
        if (!stats.first45At) stats.first45At = c.completedAt;
      }
      S.progressUpdatedAt = c.completedAt;
      addJournal("companion-done", `「${label}」完成，一起待了 ${dur}。`, {
        merge: false,
        minutes: elapsed / 60000,
      });
      S.needs.mood = clamp(S.needs.mood + moodGain(4));
      showBubble(`陪你${label.slice(2)}，${dur}啦。`);
      showToast(`完成 · ${label} ${dur}`);
    } else {
      addJournal(
        "companion-end",
        `「${label}」提前结束，实际一起待了 ${dur}。`,
        { merge: false, minutes: elapsed / 60000 },
      );
      showBubble("那就先到这儿，改天再一起。");
      showToast(`已结束 · 实际 ${dur}`);
    }
    S.behavior = "idle";
    S.intentUntil = 0;
    S.behaviorUntil = Date.now() + 6000;
    await startBehavior("idle", { silent: true });
    if (kind === "done") wave();
    renderCompanionTag();
    renderCompanionSummary();
    renderNow();
    renderMeters();
    if (kind === "done") evaluateMemorials();
    await saveNow();
  }

  function comfortHint() {
    const now = Date.now();
    if (now - S.lastComfortHintAt < 60000) return;
    if (S.needs.energy < 15) {
      S.lastComfortHintAt = now;
      showBubble("它眼皮开始打架了，要不要先歇一会儿？");
    } else if (S.needs.fullness < 12) {
      S.lastComfortHintAt = now;
      showBubble("它肚子在叫了，要不要先吃块点心？");
    }
  }

  function companionTick() {
    const c = S.companion;
    if (!c || !S.booted) return;
    if (c.status === "active") {
      if (companionRemaining(c) <= 0) {
        finishCompanion("done");
        return;
      }
      renderCompanionTag();
      if (S.ui.panel === "now") renderCompanionSummary();
    } else if (c.status === "paused") {
      renderCompanionTag();
      if (S.ui.panel === "now") renderCompanionSummary();
    }
    if (companionLive()) comfortHint();
  }

  function renderCompanionTag() {
    const c = S.companion;
    if (!c || !companionLive()) {
      el.companionTag.hidden = true;
      return;
    }
    el.companionTag.hidden = false;
    el.companionTag.dataset.state = c.status === "paused" ? "paused" : "active";
    el.ctagMode.textContent = companionModeLabel(c);
    el.ctagState.textContent = c.status === "paused" ? "已暂停" : "一起待着";
    el.ctagTime.textContent = clockText(companionRemaining(c));
    el.ctagPause.textContent = c.status === "paused" ? "继续" : "暂停";
    el.ctagPause.dataset.cp = c.status === "paused" ? "resume" : "pause";
  }

  function renderCompanionSummary() {
    if (!el.companionSummary) return;
    const c = S.companion;
    if (!c) {
      el.companionSummary.textContent =
        "还没一起待过。选个时长，它会抱书在你旁边坐下。";
      return;
    }
    const label = companionModeLabel(c);
    const when = c.completedAt
      ? `${dayLabel(dayKey(c.completedAt))} ${hhmm(c.completedAt)}`
      : "";
    if (c.status === "active") {
      el.companionSummary.textContent = `正在${label} · 还剩 ${clockText(companionRemaining(c))}`;
    } else if (c.status === "paused") {
      el.companionSummary.textContent = `已暂停 · ${label} 还剩 ${clockText(companionRemaining(c))}`;
    } else if (c.status === "done") {
      el.companionSummary.textContent = `上次${label}，一起待了 ${fmtDuration(c.completedMs || c.targetMs)}（${when}）`;
    } else {
      el.companionSummary.textContent = `上次${label}提前结束，实际待了 ${fmtDuration(c.completedMs || 0)}（${when}）`;
    }
  }

  async function resumeCompanionOnBoot() {
    const c = S.companion;
    if (!c) {
      renderCompanionSummary();
      return;
    }
    if (c.status === "active") {
      if (companionRemaining(c) <= 0) {
        await finishCompanion("done");
        return;
      }
      await enterCompanionSpot();
      renderCompanionTag();
      showBubble(`接着陪你，还剩 ${clockText(companionRemaining(c))}。`);
    } else if (c.status === "paused") {
      await enterCompanionSpot();
      renderCompanionTag();
      showBubble("还在这儿等你，继续的时候说一声。");
    } else {
      renderCompanionSummary();
    }
  }

  /* ------------------------------ 小选项 ------------------------------ */

  let choiceOptions = [];

  function showChoice(text, options) {
    S.ui.choiceOpen = true;
    choiceOptions = options || [];
    el.choiceText.textContent = text;
    el.choiceOpts.innerHTML = choiceOptions
      .map(
        (option, i) =>
          `<button type="button" data-choice="${i}">${esc(option.label)}</button>`,
      )
      .join("");
    el.choice.hidden = false;
  }

  function hideChoice() {
    S.ui.choiceOpen = false;
    choiceOptions = [];
    el.choice.hidden = true;
  }

  /** 有陪伴在走时，用户想换动作不静默打断计时，先问一句 */
  function withCompanionGuard(run) {
    if (!companionLive()) {
      run();
      return;
    }
    const c = S.companion;
    showChoice(
      `它正${companionModeLabel(c)}，还剩 ${clockText(companionRemaining(c))}。要先结束这次陪伴吗？`,
      [
        { label: "继续陪着", run: () => {} },
        {
          label: "提前结束再去",
          run: () => {
            finishCompanion("ended").then(() => run());
          },
        },
      ],
    );
  }

  /* ------------------------------ 互动 ------------------------------ */

  function toggleProp(which) {
    const props = S.props[S.room];
    props[which] = !props[which];
    if (which === "lamp") {
      addLog(
        props.lamp ? "你把灯下的暖光调亮了一些。" : "你把那层暖光收起来了。",
      );
      showBubble(props.lamp ? "灯那边亮起来了一点。" : "暖光收起来了。");
    } else {
      addLog(
        props.curtain
          ? "你把窗帘拉开，窗外的天色透进来。"
          : "你把窗帘合上了，屋里暗了一点。",
      );
      showBubble(
        props.curtain ? "天色正好，多看一会儿。" : "拉上吧，这样更安静。",
      );
    }
    applyStage();
    scheduleSave();
  }

  function patPenguin() {
    const now = Date.now();
    const last = S.cooldowns.pat ? Date.parse(S.cooldowns.pat) : 0;
    const cooled = !Number.isFinite(last) || now - last > PAT_GAIN_COOLDOWN;
    wave();
    // 手账每次都记（可合并计数），数值与动态只在冷却结束后加一次
    addJournal("pat", "你摸了摸它的头。");
    if (cooled) {
      S.cooldowns.pat = nowIso();
      S.needs.mood = clamp(S.needs.mood + moodGain(5));
      showBubble(
        pick([
          "被摸头了，眼睛眯成一条缝。",
          "它歪着头，尾巴晃得很快。",
          "它蹭了蹭你的手。",
          "轻轻地「啾」了一声。",
        ]),
      );
      addLog("你摸了摸它的头，它很开心。");
      renderMeters();
      renderNow();
    } else {
      showBubble(
        pick([
          "它又把头凑过来，尾巴晃得更快。",
          "它哼哼了一声，窝在你手边没动。",
          "它闭着眼享受，没打算起身。",
        ]),
      );
    }
    S.intentUntil = Date.now() + 45000;
    scheduleSave();
  }

  function snackRefusalLine() {
    const late = S.phase === "night";
    return pick([
      "肚皮已经圆滚滚的啦，等会儿再吃好不好。",
      late ? "这么晚了，吃太多会睡不着的。" : "刚吃过没多久，先放着吧。",
      "它把饼干推回来一点：现在真的装不下了。",
    ]);
  }

  async function offerSnack(source) {
    const src = source || {};
    if (S.needs.fullness > 85) {
      // 婉拒：不进入进食动作、不加数值、不写动态
      showBubble(snackRefusalLine());
      return;
    }
    const now = Date.now();
    const last = S.cooldowns.eat ? Date.parse(S.cooldowns.eat) : 0;
    const cooled = !Number.isFinite(last) || now - last > EAT_GAIN_COOLDOWN;
    if (cooled) {
      S.cooldowns.eat = nowIso();
      S.needs.fullness = clamp(S.needs.fullness + 9);
      S.needs.mood = clamp(S.needs.mood + moodGain(3));
      addLog(src.log || "你给了它一块小饼干，它吃得很香。");
    } else {
      showBubble(
        pick([
          "它把饼干慢慢啃完，说等一会儿再吃。",
          "它捧着饼干小口小口地咬，肚皮还圆着。",
        ]),
      );
    }
    addJournal("snack", "一起吃了几块小饼干。");
    S.intentUntil = Date.now() + 45000;
    startBehavior("eat", { user: true, spot: src.spot });
    renderMeters();
    renderNow();
    scheduleSave();
  }

  function quietCompany() {
    S.needs.mood = clamp(S.needs.mood + moodGain(2));
    S.intentUntil = Date.now() + 45000;
    startBehavior("quiet", { user: true, spot: "idle" });
    showBubble("那就靠在一起待一会儿，不玩也行。");
    addJournal("quiet", "安静地陪了它一会儿。", { within: 10 * 60 * 1000 });
    renderMeters();
    scheduleSave();
  }

  function requestPlay(source) {
    const src = source || {};
    // 精力太低：先表达困倦，给「安静陪着 / 去休息 / 算了」，不强制切换
    if (S.needs.energy < 25) {
      showChoice("它抱着手柄打了个哈欠，说现在有点没力气。", [
        { label: "安静陪着", run: () => quietCompany() },
        { label: "去休息", run: () => requestRest({}) },
        { label: "算了", run: () => {} },
      ]);
      return;
    }
    if (src.log) addLog(src.log);
    if (src.bubble) showBubble(pick(src.bubble));
    S.intentUntil = Date.now() + 45000;
    startBehavior("play", { user: true, spot: src.spot });
    addJournal(
      "play",
      S.room === "living" ? "一起看屏幕玩了一会儿。" : "一起玩了两局掌机。",
    );
  }

  function requestRest(source) {
    const src = source || {};
    const night = S.phase === "night";
    const tired = S.needs.energy < 45;
    if (!night && !tired && S.needs.energy > 80) {
      // 白天精神好：抱书歇一会儿，不进入睡眠
      showBubble("它抱起书，在软垫上靠一会儿。");
      addLog("你让它歇会儿，它抱着书靠了下来。");
      S.intentUntil = Date.now() + 45000;
      startBehavior("lounge", { user: true, spot: src.spot || "rest" });
      addJournal("lounge", "抱书歇了一会儿。");
      return;
    }
    const key = night || S.needs.energy < 25 ? "sleep" : "rest";
    if (src.log) addLog(src.log);
    showBubble(
      key === "sleep"
        ? "它把书合上，钻进软软的地方睡了。"
        : "它找了个软软的地方，抱着书眯一会儿。",
    );
    S.intentUntil = Date.now() + 45000;
    startBehavior(key, { user: true, spot: src.spot || "rest" });
    addJournal(
      key === "sleep" ? "sleep" : "rest",
      key === "sleep" ? "一起安静下来，它睡着了。" : "它打盹，你在旁边待着。",
    );
  }

  async function switchRoom(room) {
    if (!rooms[room] || S.room === room) return;
    S.room = room;
    behaviorSeq += 1;
    S.walking = false;
    S.spotKey = null;
    if (stage) stage.cancelWalk();
    if (stage) await stage.loadRoom(room);
    const spot = rooms[room].spots.idle;
    if (stage) stage.place(spot.foot, false);
    S.spotKey = "idle";
    setPose("stand");
    S.behavior = "idle";
    S.behaviorUntil = Date.now() + 9000;
    S.intentUntil = 0;
    applyStage();
    renderNow();
    addLog(`你走进了${rooms[room].label}。`);
    el.frame.classList.remove("is-entering");
    void el.frame.offsetWidth;
    el.frame.classList.add("is-entering");
    showBubble("欢迎回来～");
    // 陪伴不因切房中断：到新房间的同一个「书桌 / 软垫」落点继续
    if (companionLive()) await enterCompanionSpot();
    scheduleSave();
  }

  function handleShot(shot) {
    const table = INTERACTIONS[S.room] || {};
    const action = table[shot];
    if (!action) return;
    if (action.pat) {
      patPenguin();
      return;
    }
    if (action.goto) {
      switchRoom(action.goto);
      return;
    }
    if (action.lamp) {
      toggleProp("lamp");
      return;
    }
    if (action.curtain) {
      toggleProp("curtain");
      return;
    }
    if (action.behavior === "eat") {
      withCompanionGuard(() =>
        offerSnack({ spot: action.spot, log: action.log }),
      );
      return;
    }
    if (action.behavior === "play") {
      // 游戏入口统一走「陪它玩 / 看它自己玩」，陪伴中会先问一句
      requestGame();
      return;
    }
    if (action.behavior === "rest") {
      withCompanionGuard(() =>
        requestRest({ spot: action.spot, log: action.log }),
      );
      return;
    }
    if (action.behavior) {
      withCompanionGuard(() => {
        if (action.log) addLog(action.log);
        if (action.bubble) showBubble(pick(action.bubble));
        S.intentUntil = Date.now() + 45000;
        startBehavior(action.behavior, { user: true, spot: action.spot });
      });
    }
  }

  /** 右下角动作：走同一套行为调度，只是不给落点、用默认的那一个 */
  function handleAction(name) {
    const action = ACTIONS[name];
    if (!action) return;
    if (action.pat) {
      patPenguin();
      return;
    }
    if (action.snack) {
      withCompanionGuard(() => offerSnack({ log: action.log }));
      return;
    }
    if (name === "play") {
      requestGame();
      return;
    }
    if (name === "rest") {
      withCompanionGuard(() => requestRest({}));
      return;
    }
    withCompanionGuard(() => {
      if (action.log) addLog(action.log);
      if (action.bubble) showBubble(pick(action.bubble));
      S.intentUntil = Date.now() + 45000;
      startBehavior(action.behavior, { user: true });
    });
  }

  /* ------------------------------ 面板 ------------------------------ */

  function setPanel(name) {
    const panel = ["now", "chat", "journal", "memorials", "notes"].includes(
      name,
    )
      ? name
      : "now";
    S.ui.panel = panel;
    el.drawerTabs.querySelectorAll("button[data-panel]").forEach((btn) => {
      btn.classList.toggle("is-on", btn.dataset.panel === panel);
    });
    document.querySelectorAll(".dpanel").forEach((node) => {
      node.hidden = node.dataset.panel !== panel;
    });
    el.chatForm.hidden = panel !== "chat";
    el.drawerTitle.textContent =
      panel === "chat"
        ? "和它聊天"
        : panel === "journal"
          ? "陪伴手账"
          : panel === "memorials"
            ? "纪念收藏"
            : panel === "notes"
              ? "小纸条"
              : S.profile.hutName;
    el.drawerBody.scrollTop = 0;
    if (panel === "chat") {
      renderChat();
      setTimeout(() => {
        el.chatList.scrollTop = el.chatList.scrollHeight;
        el.chatInput.focus({ preventScroll: true });
      }, 180);
    } else if (panel === "journal") {
      renderJournal();
    } else if (panel === "memorials") {
      renderMemorials();
    } else if (panel === "notes") {
      renderNotes();
      setTimeout(() => el.noteInput.focus({ preventScroll: true }), 180);
    } else {
      renderCompanionSummary();
    }
  }

  function openDrawer(panel) {
    if (!el.drawer) return;
    el.drawer.classList.add("is-open");
    el.drawer.setAttribute("aria-hidden", "false");
    el.scrim.hidden = false;
    setSettings(false);
    setCompanionCard(false);
    setPanel(panel || "now");
  }

  function closeDrawer() {
    if (!el.drawer) return;
    el.drawer.classList.remove("is-open");
    el.drawer.setAttribute("aria-hidden", "true");
    el.scrim.hidden = true;
  }

  function setSettings(open) {
    if (!el.settings) return;
    el.settings.hidden = !open;
    el.settingsBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      closeDrawer();
      setCompanionCard(false);
    }
  }

  function setCompanionCard(open) {
    if (!el.companionCard) return;
    el.companionCard.hidden = !open;
    el.openCompanion.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      setSettings(false);
      closeDrawer();
      syncCompanionChoices();
    }
  }

  function openCompanionCard() {
    if (companionLive()) {
      showToast("已经在一起待着了，浮签上可以暂停或结束。");
      return;
    }
    setCompanionCard(true);
  }

  function syncCompanionChoices() {
    el.companionMode.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.classList.toggle("is-on", btn.dataset.mode === S.ui.companionMode);
    });
    el.companionDuration.querySelectorAll("[data-min]").forEach((btn) => {
      btn.classList.toggle(
        "is-on",
        Number(btn.dataset.min) === Number(S.ui.companionMinutes),
      );
    });
  }

  /* ------------------------------ 小纸条 ------------------------------ */

  function updateNoteCount() {
    if (!el.noteCount) return;
    el.noteCount.textContent = `${el.noteInput.value.length} / ${NOTE_MAX}`;
  }

  function noteHtml(note) {
    const editing = S.ui.editingNoteId === note.id;
    const confirming = S.ui.pendingDeleteId === note.id;
    if (editing) {
      return (
        `<li class="note is-editing" data-id="${esc(note.id)}">` +
        `<textarea class="note__edit" data-edit maxlength="${NOTE_MAX}" rows="3">${esc(note.text)}</textarea>` +
        `<div class="note__meta"><span>${dayLabel(dayKey(note.updatedAt))} ${hhmm(note.updatedAt)}</span>` +
        `<span class="note__acts"><button type="button" data-note="save">保存</button><button type="button" data-note="cancel">取消</button></span></div>` +
        `</li>`
      );
    }
    return (
      `<li class="note" data-id="${esc(note.id)}">` +
      `<p class="note__text">${esc(note.text).replace(/\n/g, "<br>")}</p>` +
      `<div class="note__meta"><span>${dayLabel(dayKey(note.updatedAt))} ${hhmm(note.updatedAt)}</span>` +
      `<span class="note__acts"><button type="button" data-note="edit">改</button><button type="button" data-note="${confirming ? "del-confirm" : "del"}">${confirming ? "确认删除" : "删"}</button></span></div>` +
      `</li>`
    );
  }

  function renderNotes() {
    if (!el.noteList) return;
    const full = S.notes.length >= NOTES_MAX;
    el.noteLimit.hidden = !full;
    el.noteSave.disabled = full;
    el.noteInput.disabled = full;
    el.noteInput.placeholder = full
      ? "已经写满 10 张了"
      : "比如：我在准备英语考试";
    el.noteList.innerHTML = S.notes.length
      ? S.notes.map(noteHtml).join("")
      : '<li class="notes__empty">还没有小纸条。写下的事，下次聊天时它才会知道。</li>';
    updateNoteCount();
  }

  async function addNote(text) {
    const clean = String(text || "")
      .replace(/\r\n?/g, "\n")
      .trim();
    if (!clean) {
      showToast("先写点内容吧。");
      return;
    }
    if (clean.length > NOTE_MAX) {
      showToast("小纸条最多 200 字。");
      return;
    }
    if (S.notes.length >= NOTES_MAX) {
      showToast("小纸条已经写满 10 张，先删掉一张。");
      renderNotes();
      return;
    }
    const now = nowIso();
    S.notes.unshift({ id: uid("n"), text: clean, at: now, updatedAt: now });
    S.notesUpdatedAt = now;
    S.progress.stats.noteSaved += 1;
    if (!S.progress.stats.firstNoteAt) S.progress.stats.firstNoteAt = now;
    S.progressUpdatedAt = now;
    addJournal("note", "你写了一张小纸条。", { within: 60 * 1000 });
    el.noteInput.value = "";
    renderNotes();
    showToast("记下了。下次聊天时会参考。");
    evaluateMemorials();
    await saveNow();
  }

  async function saveNoteEdit(id) {
    const li = el.noteList.querySelector(`.note[data-id="${id}"]`);
    const input = li ? li.querySelector("[data-edit]") : null;
    const text = input
      ? String(input.value).replace(/\r\n?/g, "\n").trim()
      : "";
    const note = S.notes.find((item) => item.id === id);
    if (!note) return;
    if (!text) {
      showToast("小纸条不能是空的。");
      return;
    }
    if (text.length > NOTE_MAX) {
      showToast("小纸条最多 200 字。");
      return;
    }
    note.text = text;
    note.updatedAt = nowIso();
    S.notesUpdatedAt = note.updatedAt;
    S.ui.editingNoteId = null;
    addJournal("note", "你改了一张小纸条。", { within: 60 * 1000 });
    renderNotes();
    showToast("改好了，下次聊天会参考新的内容。");
    await saveNow();
  }

  async function deleteNote(id) {
    const before = S.notes.length;
    S.notes = S.notes.filter((item) => item.id !== id);
    S.notesUpdatedAt = nowIso();
    S.ui.pendingDeleteId = null;
    if (S.ui.editingNoteId === id) S.ui.editingNoteId = null;
    renderNotes();
    if (S.notes.length !== before) showToast("删掉了。");
    await saveNow();
  }

  /* ------------------------------ 聊天 ------------------------------ */

  function sceneHint() {
    return {
      room: S.room,
      phase: S.phase,
      activity: companionLive()
        ? COMPANION_MODES[S.companion.mode].label
        : (BEHAVIORS[S.behavior] || BEHAVIORS.idle).label,
      needs: {
        energy: Math.round(S.needs.energy),
        fullness: Math.round(S.needs.fullness),
        mood: Math.round(S.needs.mood),
      },
      lamp: S.props[S.room].lamp,
      curtain: S.props[S.room].curtain,
      companion: companionLive()
        ? {
            mode: S.companion.mode,
            remainingMs: companionRemaining(S.companion),
          }
        : null,
    };
  }

  function stopPoll() {
    if (S.timers.poll) {
      clearInterval(S.timers.poll);
      S.timers.poll = null;
    }
  }

  function startPoll(replyId, outgoing) {
    stopPoll();
    const started = Date.now();
    S.timers.poll = setInterval(async () => {
      try {
        const data = await api(`/chat?id=${encodeURIComponent(replyId)}`);
        const chat = data.chat;
        const index = S.chats.findIndex((item) => item.id === chat.id);
        if (index >= 0) S.chats[index] = chat;
        if (chat.status !== "pending") {
          stopPoll();
          renderChat();
          if (chat.status === "ok") {
            S.needs.mood = clamp(S.needs.mood + moodGain(2));
            renderMeters();
            if (chat.text) showBubble(chat.text);
            addJournal("chat", "和它说了一会儿话。", {
              within: 10 * 60 * 1000,
            });
          } else if (!el.chatInput.value && outgoing) {
            el.chatInput.value = outgoing;
          }
        } else if (Date.now() - started > 125000) {
          stopPoll();
          if (index >= 0) {
            S.chats[index] = {
              ...chat,
              status: "failed",
              error: "等了太久没有回音，再试一次吧。",
            };
          }
          if (!el.chatInput.value && outgoing) el.chatInput.value = outgoing;
          renderChat();
        } else {
          renderChat();
        }
      } catch (error) {
        stopPoll();
        if (S.chats.length) {
          const last = S.chats[S.chats.length - 1];
          if (last.role === "penguin" && last.status === "pending") {
            last.status = "failed";
            last.error = error.message;
          }
        }
        if (!el.chatInput.value && outgoing) el.chatInput.value = outgoing;
        renderChat();
      }
    }, 1700);
  }

  function setSending(on) {
    S.sending = on;
    el.chatSend.disabled = on;
    el.chatSend.textContent = on ? "发送中" : "发送";
    el.chatInput.disabled = on;
  }

  async function sendChat(text) {
    const clean = String(text || "").trim();
    if (!clean || S.sending) return;
    setSending(true);
    S.lastOutgoing = clean;
    const at = nowIso();
    S.chats.push({
      id: uid("u"),
      role: "user",
      text: clean,
      at,
      source: "local",
      status: "ok",
      error: null,
      sessionId: null,
    });
    S.chats.push({
      id: uid("p"),
      role: "penguin",
      text: "",
      at,
      source: "model",
      status: "pending",
      error: null,
      sessionId: null,
    });
    renderChat();
    el.chatInput.value = "";
    try {
      const res = await api("/chat", {
        method: "POST",
        body: { text: clean, scene: sceneHint() },
      });
      // 用服务端的记录覆盖本地乐观写入（会话 id 在服务端）
      try {
        const state = await api("/state");
        if (state && state.doc && Array.isArray(state.doc.chats)) {
          S.chats = state.doc.chats;
          S.chatsUpdatedAt = state.doc.chatsUpdatedAt || null;
        }
      } catch (error) {
        /* 拉不到就用本地记录继续轮询 */
      }
      renderChat();
      setSending(false);
      startPoll(res.replyId, clean);
    } catch (error) {
      setSending(false);
      const pending = S.chats[S.chats.length - 1];
      if (
        pending &&
        pending.role === "penguin" &&
        pending.status === "pending"
      ) {
        pending.status = "failed";
        pending.error = error.message;
      }
      // 失败时把输入还回去，用户可以手动再试
      if (!el.chatInput.value) el.chatInput.value = clean;
      renderChat();
      showToast("消息没发出去，可以直接再试一次。");
    }
  }

  /* ------------------------------ 小游戏：找到成对的星星 ------------------------------ */

  function freshDeck() {
    const deck = [];
    for (const pair of GAME_PAIRS) {
      deck.push({ id: `${pair.key}-a`, pair: pair.key });
      deck.push({ id: `${pair.key}-b`, pair: pair.key });
    }
    // 每次开局都重新洗牌
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    return deck;
  }

  function newGameRound() {
    const at = nowIso();
    return {
      id: uid("gm"),
      cards: freshDeck(),
      matched: [],
      flipped: [],
      moves: 0,
      startedAt: at,
      status: "active",
      finishedAt: null,
      elapsedMs: null,
    };
  }

  function gameElapsedMs() {
    const g = S.game;
    if (!g) return 0;
    if (g.status === "won") return Number(g.elapsedMs) || 0;
    return Math.max(0, Date.now() - Date.parse(g.startedAt || nowIso()));
  }

  function cardOf(id) {
    return (S.game && S.game.cards.find((card) => card.id === id)) || null;
  }

  function startGameRound(options) {
    const opts = options || {};
    S.game = newGameRound();
    S.ui.gameLock = 0;
    S.gameUpdatedAt = nowIso();
    renderGameBoard();
    if (opts.note) showGameNote(opts.note);
    scheduleSave();
  }

  function openGameOverlay() {
    if (!el.game) return false;
    // 没有局、或者上一局已经赢了：新开一局；进行中的局原样接着翻
    if (!S.game || S.game.status === "won") startGameRound({});
    else renderGameBoard();
    S.ui.gameOpen = true;
    S.ui.lastFocus = document.activeElement;
    el.game.hidden = false;
    document.body.classList.add("is-gaming");
    renderNow();
    const first = el.gameGrid.querySelector("[data-card]");
    if (first) first.focus({ preventScroll: true });
    return true;
  }

  function closeGameOverlay() {
    if (!el.game || el.game.hidden) return;
    el.game.hidden = true;
    S.ui.gameOpen = false;
    document.body.classList.remove("is-gaming");
    renderNow();
    // 退出后回到原场景：让它过几秒再自己安排
    S.intentUntil = Math.min(S.intentUntil, Date.now() + 6000);
    const back =
      S.ui.lastFocus && S.ui.lastFocus.isConnected
        ? S.ui.lastFocus
        : document.querySelector('.act[data-action="play"]');
    if (back && typeof back.focus === "function")
      back.focus({ preventScroll: true });
    scheduleSave();
  }

  function renderGameBoard() {
    if (!el.gameGrid) return;
    const g = S.game;
    if (!g) {
      el.gameGrid.innerHTML = "";
      updateGameStats();
      return;
    }
    el.gameGrid.innerHTML = g.cards
      .map((card, index) => {
        const open = g.matched.includes(card.id) || g.flipped.includes(card.id);
        const matched = g.matched.includes(card.id);
        return (
          `<button class="gcard${open ? " is-open" : ""}${matched ? " is-matched" : ""}" type="button" data-card="${esc(card.id)}" data-i="${index}" ` +
          `aria-pressed="${open}" aria-label="第 ${index + 1} 张牌${open ? `，${pairLabel(card.pair)}` : "，未翻开"}">` +
          `<span class="gcard__inner"><span class="gcard__face gcard__back" aria-hidden="true"></span>` +
          `<span class="gcard__face gcard__front" aria-hidden="true">${PAIR_ICON[card.pair] || ""}</span></span>` +
          `</button>`
        );
      })
      .join("");
    if (g.status === "won") {
      el.gameSub.textContent = "这一局赢了，随时可以重开";
    } else if (g.matched.length) {
      el.gameSub.textContent = `已经找到 ${g.matched.length / 2} 对`;
    } else {
      el.gameSub.textContent = "六对图案，一次翻两张";
    }
    updateGameStats();
  }

  function paintGameCards() {
    const g = S.game;
    if (!g || !el.gameGrid) return;
    el.gameGrid.querySelectorAll("[data-card]").forEach((node) => {
      const id = node.dataset.card;
      const open = g.matched.includes(id) || g.flipped.includes(id);
      const matched = g.matched.includes(id);
      node.classList.toggle("is-open", open);
      node.classList.toggle("is-matched", matched);
      node.setAttribute("aria-pressed", String(open));
      const card = cardOf(id);
      node.setAttribute(
        "aria-label",
        open && card
          ? `第 ${Number(node.dataset.i) + 1} 张牌，${pairLabel(card.pair)}`
          : `第 ${Number(node.dataset.i) + 1} 张牌，未翻开`,
      );
    });
    updateGameStats();
  }

  function updateGameStats() {
    if (el.gameMoves)
      el.gameMoves.textContent = String((S.game && S.game.moves) || 0);
    if (el.gameTime) el.gameTime.textContent = clockText(gameElapsedMs());
  }

  let gameNoteTimer = null;
  function showGameNote(text) {
    if (!el.gameNote) return;
    el.gameNote.textContent = text || "";
    el.gameNote.classList.add("is-on");
    if (gameNoteTimer) clearTimeout(gameNoteTimer);
    gameNoteTimer = setTimeout(() => {
      el.gameNote.classList.remove("is-on");
    }, 2600);
  }

  /** 翻开一张牌；同一张、已配对、以及「亮牌展示期间」的第三张都不参与 */
  function flipCard(id) {
    const g = S.game;
    if (!g || g.status !== "active" || S.ui.gameLock > Date.now()) return;
    if (!cardOf(id) || g.matched.includes(id) || g.flipped.includes(id)) return;
    g.flipped.push(id);
    S.gameUpdatedAt = nowIso();
    paintGameCards();
    if (g.flipped.length < 2) {
      showGameNote("再翻一张看看。");
      scheduleSave();
      return;
    }
    g.moves += 1;
    const first = cardOf(g.flipped[0]);
    const second = cardOf(g.flipped[1]);
    updateGameStats();
    if (first && second && first.pair === second.pair) {
      g.matched.push(g.flipped[0], g.flipped[1]);
      g.flipped = [];
      S.gameUpdatedAt = nowIso();
      paintGameCards();
      renderGameBoard();
      if (stage) stage.nudge();
      showBubble(
        pick([
          `${pairLabel(first.pair)}，配上了。`,
          "这一对找到了，尾巴轻轻晃。",
        ]),
      );
      showGameNote(`配上了：${pairLabel(first.pair)}`);
      if (g.matched.length === g.cards.length) finishGame();
      else scheduleSave();
      return;
    }
    // 不一样：先亮一会儿，再一起盖回去；这段时间内第三张牌不进来
    S.ui.gameLock = Date.now() + GAME_LOCK_MS;
    el.gameGrid.classList.add("is-locked");
    showGameNote("不是一对，再看一眼。");
    setTimeout(() => {
      if (!S.game || S.game.id !== g.id) return;
      g.flipped = [];
      S.ui.gameLock = 0;
      S.gameUpdatedAt = nowIso();
      if (el.gameGrid) el.gameGrid.classList.remove("is-locked");
      paintGameCards();
      scheduleSave();
    }, GAME_LOCK_MS);
  }

  /** 通关结算：只认一次（status 立刻变成 won），重复点击不会再记成绩 */
  function finishGame() {
    const g = S.game;
    if (!g || g.status !== "active") return;
    g.status = "won";
    g.finishedAt = nowIso();
    g.elapsedMs = Math.max(
      0,
      Date.parse(g.finishedAt) - Date.parse(g.startedAt),
    );
    S.gameUpdatedAt = g.finishedAt;
    const stats = S.progress.stats;
    stats.gameWins += 1;
    if (!stats.firstGameWinAt) stats.firstGameWinAt = g.finishedAt;
    if (!stats.gameBestMoves || g.moves < stats.gameBestMoves)
      stats.gameBestMoves = g.moves;
    if (!stats.gameBestMs || g.elapsedMs < stats.gameBestMs)
      stats.gameBestMs = g.elapsedMs;
    S.progressUpdatedAt = g.finishedAt;
    addJournal(
      "game-win",
      `一起翻牌：${g.moves} 步、${fmtDuration(g.elapsedMs)}，六对都找齐了。`,
      {
        merge: false,
        minutes: g.elapsedMs / 60000,
      },
    );
    S.needs.mood = clamp(S.needs.mood + moodGain(4));
    renderMeters();
    renderNow();
    wave();
    showBubble("六对都找到了，尾巴摇得很欢。");
    showGameNote(`全部配对 · ${g.moves} 步 · ${fmtDuration(g.elapsedMs)}`);
    renderGameBoard();
    evaluateMemorials();
    saveNow();
  }

  function restartGame() {
    if (S.ui.gameLock > Date.now()) return;
    startGameRound({ note: "重新洗牌，再来一局。" });
    if (stage) stage.nudge();
    const first = el.gameGrid.querySelector("[data-card]");
    if (first) first.focus({ preventScroll: true });
  }

  function gameTick() {
    if (!S.booted || !S.game) return;
    if (S.ui.gameOpen) {
      // 玩的时候它一直守着牌桌，不自己换动作
      S.intentUntil = Math.max(S.intentUntil, Date.now() + 60000);
      if (S.game.status === "active") updateGameStats();
    }
  }

  /** 键盘：方向键在牌面间移动，回车/空格由按钮自己处理 */
  function moveGameFocus(delta) {
    if (!el.gameGrid) return;
    const nodes = [...el.gameGrid.querySelectorAll("[data-card]")];
    if (!nodes.length) return;
    const current = nodes.indexOf(document.activeElement);
    const next =
      current < 0 ? 0 : (current + delta + nodes.length) % nodes.length;
    nodes[next].focus({ preventScroll: true });
  }

  function requestGame() {
    // 陪伴计时还在走：先问清楚，绝不无声取消
    if (companionLive()) {
      const c = S.companion;
      showChoice(
        `它正${companionModeLabel(c)}，还剩 ${clockText(companionRemaining(c))}。要先结束这次陪伴再玩吗？`,
        [
          { label: "继续陪着", run: () => {} },
          {
            label: "结束陪伴再玩",
            run: () => {
              finishCompanion("ended").then(() => startGameWithPenguin());
            },
          },
          { label: "算了", run: () => {} },
        ],
      );
      return;
    }
    const g = S.game;
    const resumable = !!(
      g &&
      g.status === "active" &&
      g.matched.length < g.cards.length
    );
    const options = [
      {
        label: resumable ? "接着上一局" : "陪它玩",
        run: () => startGameWithPenguin(),
      },
      resumable
        ? {
            label: "重新洗牌",
            run: () => {
              startGameRound({ note: "重新洗牌，再来一局。" });
              startGameWithPenguin();
            },
          }
        : null,
      {
        label: "看它自己玩",
        run: () =>
          requestPlay({ log: ACTIONS.play.log, bubble: ACTIONS.play.bubble }),
      },
      { label: "算了", run: () => {} },
    ].filter(Boolean);
    showChoice(
      resumable
        ? `上一局还剩 ${6 - g.matched.length / 2} 对没找，接着来？`
        : "手柄就在旁边，要一起翻牌吗？",
      options,
    );
  }

  async function startGameWithPenguin() {
    // 客厅里牌桌摆在茶几边上（电视那侧会被浮层挡住），卧室仍在毯子中间
    const spot = S.room === "living" ? "stretch" : "play";
    S.intentUntil = Date.now() + 10 * 60 * 1000;
    await startBehavior("play", { user: true, spot });
    openGameOverlay();
  }

  /* ------------------------------ 纪念收藏 ------------------------------ */

  function memorialUnlockedAt(id) {
    const entry = S.progress.memorials.find((item) => item.id === id);
    return entry ? entry.unlockedAt : null;
  }

  function memorialState(stats) {
    return MEMORIALS.map((def) => {
      const unlocked = def.ready(stats);
      return {
        id: def.id,
        name: def.name,
        cond: def.cond,
        unlocked,
        date: unlocked ? def.date(stats) : null,
        evidence: unlocked ? def.evidence(stats) : "",
      };
    });
  }

  /** 解锁判定：每个纪念只发一次；silent 用于老存档补记（没有提示、不写手账） */
  function evaluateMemorials(options) {
    const opts = options || {};
    const fresh = [];
    let changed = false;
    for (const def of MEMORIALS) {
      if (memorialUnlockedAt(def.id)) continue;
      if (!def.ready(S.progress.stats)) continue;
      const when =
        def.date(S.progress.stats) || (opts.silent ? null : nowIso());
      if (!when) continue;
      S.progress.memorials.push({
        id: def.id,
        unlockedAt: when,
        evidence: def.evidence(S.progress.stats),
      });
      changed = true;
      if (!opts.silent) {
        fresh.push(def);
        addJournal("memorial", `纪念「${def.name}」解锁了。`, { merge: false });
      }
    }
    if (changed) {
      S.progressUpdatedAt = nowIso();
      renderMemorials();
      scheduleSave();
    }
    if (fresh.length) {
      // 同一次里解锁多张只弹一条，避免连发
      showToast(
        fresh.length === 1
          ? `解锁纪念「${fresh[0].name}」`
          : `解锁 ${fresh.length} 张纪念：${fresh.map((def) => def.name).join("、")}`,
      );
    }
    return fresh;
  }

  function markActivityDay(at) {
    const key = dayKey(at || nowIso());
    if (!key) return;
    const days = S.progress.stats.activityDays;
    if (days.includes(key)) return;
    days.push(key);
    days.sort();
    if (days.length > 120) days.splice(0, days.length - 120);
    S.progressUpdatedAt = nowIso();
  }

  function memorialCardHtml(def, unlockedAt, evidence) {
    const got = !!unlockedAt;
    const when = got
      ? `${dayLabel(dayKey(unlockedAt))} · ${hhmm(unlockedAt)}`
      : "还没解锁";
    return (
      `<article class="mem${got ? " is-on" : ""}" data-mem="${esc(def.id)}">` +
      `<span class="mem__seal" aria-hidden="true">${got ? "✦" : "·"}</span>` +
      `<div class="mem__body"><h4>${esc(def.name)}</h4><p class="mem__cond">${esc(def.cond)}</p>` +
      `<p class="mem__meta">${esc(when)}${got && evidence ? ` · ${esc(evidence)}` : ""}</p></div>` +
      (got
        ? `<button class="mem__open" type="button" data-mem-open="${esc(def.id)}">查看</button>`
        : "") +
      `</article>`
    );
  }

  function renderMemorials() {
    if (!el.memorialList) return;
    el.memorialList.innerHTML = MEMORIALS.map((def) => {
      const entry = S.progress.memorials.find((item) => item.id === def.id);
      return memorialCardHtml(
        def,
        entry ? entry.unlockedAt : null,
        entry ? entry.evidence : "",
      );
    }).join("");
  }

  function openMemorial(id) {
    const def = MEMORIALS.find((item) => item.id === id);
    const entry = S.progress.memorials.find((item) => item.id === id);
    if (!def || !entry || !el.memview) return;
    el.memviewName.textContent = def.name;
    el.memviewDate.textContent = `${dayLabel(dayKey(entry.unlockedAt))} · ${hhmm(entry.unlockedAt)}`;
    el.memviewNote.textContent = def.note;
    el.memviewEv.textContent = entry.evidence
      ? `那一刻：${entry.evidence}`
      : "";
    el.memview.hidden = false;
    S.ui.memOpen = id;
    el.memviewClose.focus({ preventScroll: true });
  }

  function closeMemorial() {
    if (!el.memview) return;
    el.memview.hidden = true;
    S.ui.memOpen = null;
  }

  /* ------------------------------ 合照 ------------------------------ */

  const PHOTO_W = 1536;
  const PHOTO_H = 1024;
  let lastPhotoCanvas = null;

  function photoDateText() {
    const d = new Date();
    return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
  }

  function photoActivityText() {
    if (companionLive()) return `正在${companionModeLabel(S.companion)}`;
    const behavior = BEHAVIORS[S.behavior] || BEHAVIORS.idle;
    return `正在${behavior.label}`;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  /** 只画你勾选的字：小屋名 / 日期 / 这次在做什么 */
  function drawPhotoCaption(ctx) {
    const showName = !!(el.photoOptName && el.photoOptName.checked);
    const showDate = !!(el.photoOptDate && el.photoOptDate.checked);
    const showAct = !!(el.photoOptAct && el.photoOptAct.checked);
    const lines = [];
    if (showName) {
      lines.push({
        text: S.profile.hutName,
        font: '600 46px "Songti SC", "STSong", "Noto Serif SC", serif',
        color: "#fdf8ef",
        height: 58,
      });
    }
    if (showDate) {
      lines.push({
        text: photoDateText(),
        font: '400 23px "Microsoft YaHei UI", "Noto Sans SC", sans-serif',
        color: "rgba(253,248,239,0.84)",
        height: 32,
      });
    }
    if (showAct) {
      lines.push({
        text: photoActivityText(),
        font: '400 23px "Microsoft YaHei UI", "Noto Sans SC", sans-serif',
        color: "rgba(253,248,239,0.84)",
        height: 32,
      });
    }
    if (!lines.length) return;
    const padX = 36;
    const padY = 26;
    const gap = 6;
    let textWidth = 0;
    for (const line of lines) {
      ctx.font = line.font;
      textWidth = Math.max(textWidth, ctx.measureText(line.text).width);
    }
    const boxW = textWidth + padX * 2;
    const boxH =
      lines.reduce((sum, line) => sum + line.height, 0) +
      gap * (lines.length - 1) +
      padY * 2;
    const boxX = 52;
    const boxY = PHOTO_H - boxH - 46;
    ctx.save();
    roundRectPath(ctx, boxX, boxY, boxW, boxH, 18);
    const grad = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH);
    grad.addColorStop(0, "rgba(44,34,63,0.74)");
    grad.addColorStop(1, "rgba(28,21,44,0.68)");
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = "rgba(207,169,102,0.5)";
    ctx.lineWidth = 2;
    ctx.stroke();
    let cursorY = boxY + padY;
    for (const line of lines) {
      ctx.font = line.font;
      ctx.fillStyle = line.color;
      ctx.textBaseline = "top";
      ctx.fillText(line.text, boxX + padX, cursorY + 4);
      cursorY += line.height + gap;
    }
    ctx.restore();
  }

  /** 合成当前房间 + 角色（1536×1024，和原始素材同尺寸，不拉伸） */
  function buildPhotoCanvas() {
    if (!stage || typeof stage.compose !== "function")
      return { ok: false, reason: "场景还没准备好" };
    const canvas = document.createElement("canvas");
    canvas.width = PHOTO_W;
    canvas.height = PHOTO_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { ok: false, reason: "这台设备不支持画布合成" };
    let result;
    try {
      result = stage.compose(ctx, PHOTO_W, PHOTO_H);
    } catch (error) {
      return { ok: false, reason: `合成出错：${error.message}` };
    }
    if (!result || !result.ok)
      return { ok: false, reason: (result && result.reason) || "合成失败" };
    drawPhotoCaption(ctx);
    return { ok: true, canvas };
  }

  function showPhotoError(message) {
    if (!el.photoErr) return;
    el.photoErr.hidden = false;
    el.photoErr.textContent = message;
    if (el.photoRetry) el.photoRetry.hidden = false;
  }

  function renderPhotoPreview() {
    if (!el.photoStage) return null;
    el.photoStage.replaceChildren();
    if (el.photoErr) el.photoErr.hidden = true;
    if (el.photoRetry) el.photoRetry.hidden = true;
    if (!stage || !stage.ready()) {
      showPhotoError("房间素材还在载入，稍等一下再试。");
      return null;
    }
    const result = buildPhotoCanvas();
    if (!result.ok) {
      showPhotoError(result.reason);
      return null;
    }
    result.canvas.className = "photo__img";
    el.photoStage.appendChild(result.canvas);
    lastPhotoCanvas = result.canvas;
    return result.canvas;
  }

  function openPhoto() {
    if (!el.photo) return;
    el.photo.hidden = false;
    S.ui.photoOpen = true;
    S.ui.lastFocus = document.activeElement;
    renderPhotoPreview();
    if (el.photoSave) el.photoSave.focus({ preventScroll: true });
  }

  function closePhoto() {
    if (!el.photo) return;
    el.photo.hidden = true;
    S.ui.photoOpen = false;
    el.photoStage.replaceChildren();
    lastPhotoCanvas = null;
    if (S.ui.lastFocus && S.ui.lastFocus.isConnected)
      S.ui.lastFocus.focus({ preventScroll: true });
  }

  function photoFileName() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `penguin-hut-${S.room}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
  }

  function savePhoto() {
    const canvas =
      lastPhotoCanvas && lastPhotoCanvas.isConnected
        ? lastPhotoCanvas
        : renderPhotoPreview();
    if (!canvas) return;
    const name = photoFileName();
    if (el.photoSave) el.photoSave.disabled = true;
    const finish = (ok, message) => {
      if (el.photoSave) el.photoSave.disabled = false;
      if (ok) {
        if (el.photoErr) el.photoErr.hidden = true;
        if (el.photoRetry) el.photoRetry.hidden = true;
        showToast(message);
      } else {
        showPhotoError(message);
      }
    };
    try {
      canvas.toBlob((blob) => {
        if (!blob) {
          finish(false, "浏览器没能生成图片，再试一次。");
          return;
        }
        try {
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = name;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 10000);
          finish(true, `已保存 ${name}（在浏览器的下载目录里）`);
        } catch (error) {
          finish(false, `保存失败：${error.message}`);
        }
      }, "image/png");
    } catch (error) {
      finish(false, `保存失败：${error.message}`);
    }
  }

  /* ------------------------------ 内部调试（不写存档） ------------------------------ */

  function blankStats() {
    return {
      companionDone: 0,
      companionDoneMs: 0,
      companionDone45: 0,
      noteSaved: 0,
      gameWins: 0,
      gameBestMoves: null,
      gameBestMs: null,
      activityDays: [],
      firstCompanionAt: null,
      lastCompanionAt: null,
      firstGameWinAt: null,
      firstNoteAt: null,
      first45At: null,
      seededAt: null,
    };
  }

  /** 用假数据演算纪念条件；只读，绝不写进 S 或存档 */
  function previewMemorials(stats) {
    return memorialState(stats);
  }

  const DEBUG_SCENARIOS = [
    {
      title: "三天，各一件小事",
      build: () => {
        const st = blankStats();
        st.activityDays = ["2026-11-26", "2026-11-27", "2026-11-28"];
        return st;
      },
    },
    {
      title: "五段完整陪伴，其中一段 45 分钟",
      build: () => {
        const st = blankStats();
        st.companionDone = 5;
        st.companionDoneMs = 45 * 60000 + 4 * 15 * 60000;
        st.companionDone45 = 1;
        st.firstCompanionAt = "2026-11-20T10:00:00";
        st.lastCompanionAt = "2026-11-25T10:00:00";
        st.first45At = "2026-11-24T10:00:00";
        st.activityDays = [
          "2026-11-20",
          "2026-11-21",
          "2026-11-22",
          "2026-11-24",
          "2026-11-25",
        ];
        return st;
      },
    },
    {
      title: "一局通关 + 一张纸条",
      build: () => {
        const st = blankStats();
        st.gameWins = 2;
        st.gameBestMoves = 18;
        st.firstGameWinAt = "2026-11-28T21:40:00";
        st.noteSaved = 1;
        st.firstNoteAt = "2026-11-28T20:26:00";
        st.activityDays = ["2026-11-28"];
        return st;
      },
    },
  ];

  function renderDebugPanel() {
    if (!el.debugBody) return;
    const blocks = DEBUG_SCENARIOS.map((scenario) => {
      const rows = previewMemorials(scenario.build())
        .map(
          (item) =>
            `<li class="${item.unlocked ? "on" : ""}">${esc(item.name)}<span>${item.unlocked ? `解锁 · ${esc(item.date || "无日期")}` : "未解锁"}</span></li>`,
        )
        .join("");
      return `<section class="dbg"><h4>${esc(scenario.title)}<i>假数据</i></h4><ul>${rows}</ul></section>`;
    }).join("");
    const real = MEMORIALS.map((def) => {
      const entry = S.progress.memorials.find((item) => item.id === def.id);
      return `<li class="${entry ? "on" : ""}">${esc(def.name)}<span>${entry ? `解锁 · ${esc(entry.unlockedAt.slice(0, 16).replace("T", " "))}` : "未解锁"}</span></li>`;
    }).join("");
    el.debugBody.innerHTML =
      `<p class="dbg__lead">下面三组是编出来的样本，只用来核对条件与日期；不会写进存档。</p>${blocks}` +
      `<section class="dbg dbg--real"><h4>当前存档（真实）</h4><ul>${real}</ul></section>`;
  }

  function openDebug() {
    if (!el.debugPad) return;
    renderDebugPanel();
    el.debugPad.hidden = false;
  }

  /* ------------------------------ 存档 ------------------------------ */

  function toDoc() {
    return {
      version: 3,
      profile: { ...S.profile },
      room: S.room,
      props: {
        bedroom: { ...S.props.bedroom },
        living: { ...S.props.living },
      },
      needs: {
        energy: Math.round(S.needs.energy),
        fullness: Math.round(S.needs.fullness),
        mood: Math.round(S.needs.mood),
      },
      savedAt: nowIso(),
      activity: companionLive()
        ? COMPANION_MODES[S.companion.mode].label
        : (BEHAVIORS[S.behavior] || BEHAVIORS.idle).label,
      log: S.log,
      chats: S.chats,
      notes: S.notes,
      journal: S.journal,
      companion: S.companion,
      cooldowns: S.cooldowns,
      game: S.game,
      progress: S.progress,
      notesUpdatedAt: S.notesUpdatedAt,
      journalUpdatedAt: S.journalUpdatedAt,
      chatsUpdatedAt: S.chatsUpdatedAt,
      gameUpdatedAt: S.gameUpdatedAt,
      progressUpdatedAt: S.progressUpdatedAt,
    };
  }

  function setSaveChip(state, text) {
    el.saveChip.dataset.state = state;
    el.saveChip.textContent = text;
  }

  async function doSave() {
    if (!S.booted) return false;
    setSaveChip("saving", "保存中");
    try {
      const res = await api("/state", {
        method: "POST",
        body: { doc: toDoc() },
      });
      S.savedAt = res.savedAt || nowIso();
      S.dirty = false;
      setSaveChip("idle", "已保存");
      renderSaveMeta();
      return true;
    } catch (error) {
      setSaveChip("error", "保存失败");
      el.saveMeta.textContent = `保存失败：${error.message}`;
      return false;
    }
  }

  /** 存档串行化：小纸条要「保存后立即持久化」，不能被上一次保存吞掉 */
  function saveNow() {
    if (!S.booted) return Promise.resolve(false);
    saveChain = saveChain.then(doSave, doSave);
    return saveChain;
  }

  function scheduleSave() {
    S.dirty = true;
    if (S.timers.save) return;
    S.timers.save = setTimeout(() => {
      S.timers.save = null;
      if (S.dirty) saveNow();
    }, 1200);
  }

  /* ------------------------------ 离线结算 ------------------------------ */

  function settleOffline(savedAt) {
    const ms = Date.now() - Date.parse(savedAt);
    if (!Number.isFinite(ms) || ms < 6 * 60 * 1000) return null;
    const capped = Math.min(ms, 4 * 60 * 60 * 1000);
    const steps = Math.max(1, Math.round(capped / (5 * 60 * 1000)));
    const h = new Date().getHours();
    const night = h >= 20 || h < 7;
    for (let i = 0; i < steps; i += 1) {
      S.needs.energy = clamp(S.needs.energy + (night ? 2.0 : -0.5));
      S.needs.fullness = clamp(S.needs.fullness - 0.55);
      S.needs.mood = clamp(S.needs.mood + (70 - S.needs.mood) * 0.03);
    }
    // 明确标注这是小屋模拟，不和「和你一起做的事」混在一起
    const act = pick(["翻了会儿书", "打了个盹", "在窗边坐了坐"]);
    return `小屋模拟：你不在的 ${fmtAway(capped)}里，它自己${act}（不是和你一起做的）。`;
  }

  /* ------------------------------ 舞台尺寸 ------------------------------ */

  /** 舞台永远是 3:2：按可用空间算出最大等比尺寸，超出就被裁掉 */
  function fitFrame() {
    const box = el.stage.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const w = Math.min(box.width, box.height * 1.5);
    const h = w / 1.5;
    el.frame.style.width = `${Math.max(200, Math.floor(w))}px`;
    el.frame.style.height = `${Math.max(133, Math.floor(h))}px`;
  }

  /* ------------------------------ 启动 ------------------------------ */

  function bindEvents() {
    el.hotspots.addEventListener("click", (event) => {
      const node = event.target.closest("[data-shot]");
      if (!node) return;
      handleShot(node.dataset.shot);
    });

    el.pet.addEventListener("click", (event) => {
      event.preventDefault();
      handleShot("penguin");
    });

    el.roomSwitch.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-room]");
      if (btn) switchRoom(btn.dataset.room);
    });

    el.actions.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-action]");
      if (btn) handleAction(btn.dataset.action);
    });

    el.openDiary.addEventListener("click", () => openDrawer("journal"));
    el.openChat.addEventListener("click", () => openDrawer("chat"));
    el.closeDrawer.addEventListener("click", closeDrawer);
    el.scrim.addEventListener("click", () => {
      closeDrawer();
      setSettings(false);
      setCompanionCard(false);
    });

    el.drawerTabs.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-panel]");
      if (btn) setPanel(btn.dataset.panel);
    });

    el.settingsBtn.addEventListener("click", () =>
      setSettings(el.settings.hidden),
    );
    el.closeSettings.addEventListener("click", () => setSettings(false));
    el.curtainBtn.addEventListener("click", () => handleShot("window"));
    el.lampBtn.addEventListener("click", () => handleShot("lamp"));

    el.openCompanion.addEventListener("click", openCompanionCard);
    el.openCompanion2.addEventListener("click", openCompanionCard);
    el.closeCompanion.addEventListener("click", () => setCompanionCard(false));

    el.companionMode.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-mode]");
      if (!btn) return;
      S.ui.companionMode = btn.dataset.mode === "tend" ? "tend" : "read";
      syncCompanionChoices();
    });

    el.companionDuration.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-min]");
      if (!btn) return;
      S.ui.companionMinutes = Number(btn.dataset.min) || 15;
      syncCompanionChoices();
    });

    el.startCompanion.addEventListener("click", () => {
      startCompanion(S.ui.companionMinutes, S.ui.companionMode);
    });

    el.companionTag.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-cp]");
      if (!btn) return;
      if (btn.dataset.cp === "pause") pauseCompanion();
      else if (btn.dataset.cp === "resume") resumeCompanion();
      else if (btn.dataset.cp === "end") finishCompanion("ended");
    });

    el.choiceOpts.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-choice]");
      if (!btn) return;
      const option = choiceOptions[Number(btn.dataset.choice)];
      hideChoice();
      if (option && typeof option.run === "function") option.run();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (!el.memview.hidden) {
        closeMemorial();
        return;
      }
      if (!el.photo.hidden) {
        closePhoto();
        return;
      }
      if (!el.game.hidden) {
        closeGameOverlay();
        return;
      }
      if (S.ui.choiceOpen) {
        hideChoice();
        return;
      }
      if (!el.companionCard.hidden) {
        setCompanionCard(false);
        return;
      }
      closeDrawer();
      setSettings(false);
    });

    el.phaseSwitch.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-phase]");
      if (!btn) return;
      S.phaseOverride = btn.dataset.phase === "auto" ? null : btn.dataset.phase;
      S.phase = phaseOfNow();
      applyStage();
      renderNow();
      if (S.phaseOverride) showToast(`预览：${btn.textContent}`);
      else showToast("已回到跟随本机时间");
      scheduleSave();
    });

    el.chatForm.addEventListener("submit", (event) => {
      event.preventDefault();
      sendChat(el.chatInput.value);
    });

    el.chatList.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-retry]");
      if (!btn) return;
      sendChat(btn.getAttribute("data-retry"));
    });

    el.noteForm.addEventListener("submit", (event) => {
      event.preventDefault();
      addNote(el.noteInput.value);
    });

    el.noteInput.addEventListener("input", updateNoteCount);

    el.noteList.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-note]");
      if (!btn) return;
      const li = btn.closest(".note");
      const id = li ? li.dataset.id : "";
      if (!id) return;
      const act = btn.dataset.note;
      if (act === "edit") {
        S.ui.editingNoteId = id;
        S.ui.pendingDeleteId = null;
        renderNotes();
        const input = el.noteList.querySelector(
          `.note[data-id="${id}"] [data-edit]`,
        );
        if (input) {
          input.focus({ preventScroll: true });
          input.setSelectionRange(input.value.length, input.value.length);
        }
      } else if (act === "save") {
        saveNoteEdit(id);
      } else if (act === "cancel") {
        S.ui.editingNoteId = null;
        renderNotes();
      } else if (act === "del") {
        S.ui.pendingDeleteId = id;
        renderNotes();
        if (S.timers.delete) clearTimeout(S.timers.delete);
        S.timers.delete = setTimeout(() => {
          if (S.ui.pendingDeleteId === id) {
            S.ui.pendingDeleteId = null;
            renderNotes();
          }
        }, 4000);
      } else if (act === "del-confirm") {
        deleteNote(id);
      }
    });

    /* -------------------------- 小游戏 -------------------------- */

    el.gameGrid.addEventListener("click", (event) => {
      const card = event.target.closest("[data-card]");
      if (card) flipCard(card.dataset.card);
    });

    // 方向键在 4×3 的牌面里移动焦点，回车/空格由按钮自己触发翻牌
    el.gameGrid.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        moveGameFocus(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        moveGameFocus(-1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        moveGameFocus(4);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        moveGameFocus(-4);
      }
    });

    el.gameClose.addEventListener("click", closeGameOverlay);
    el.gameExit.addEventListener("click", closeGameOverlay);
    el.gameRestart.addEventListener("click", restartGame);

    /* -------------------------- 合照 -------------------------- */

    el.openPhoto.addEventListener("click", openPhoto);
    el.photoClose.addEventListener("click", closePhoto);
    el.photoSave.addEventListener("click", savePhoto);
    el.photoRetry.addEventListener("click", () => renderPhotoPreview());
    [el.photoOptName, el.photoOptDate, el.photoOptAct].forEach((box) => {
      if (box) box.addEventListener("change", () => renderPhotoPreview());
    });

    /* -------------------------- 纪念 -------------------------- */

    el.memorialList.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-mem-open]");
      if (btn) openMemorial(btn.dataset.memOpen);
    });
    el.memviewClose.addEventListener("click", closeMemorial);

    /* -------------------------- 内部调试 -------------------------- */

    if (el.debugOpen) el.debugOpen.addEventListener("click", openDebug);
    if (el.debugClose)
      el.debugClose.addEventListener("click", () => {
        el.debugPad.hidden = true;
      });

    el.nickname.addEventListener("change", () => {
      S.profile.nickname = el.nickname.value.trim().slice(0, 12) || "小企鹅";
      el.nickname.value = S.profile.nickname;
      renderProfile();
      addLog(`你把它的名字改成了「${S.profile.nickname}」。`);
      scheduleSave();
    });

    el.hutname.addEventListener("change", () => {
      S.profile.hutName = el.hutname.value.trim().slice(0, 16) || "企鹅小屋";
      el.hutname.value = S.profile.hutName;
      renderProfile();
      addLog(`小屋改名叫「${S.profile.hutName}」了。`);
      scheduleSave();
    });

    window.addEventListener("pagehide", () => {
      if (S.dirty && S.booted) {
        try {
          const body = JSON.stringify({ doc: toDoc() });
          fetch(API + "/state", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body,
            keepalive: true,
          });
        } catch (error) {
          /* 关闭时尽力而为 */
        }
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && S.dirty) saveNow();
    });

    if (window.ResizeObserver) new ResizeObserver(fitFrame).observe(el.stage);
    window.addEventListener("resize", fitFrame);
  }

  function showToast(text) {
    el.toast.hidden = false;
    el.toast.textContent = text;
    if (S.timers.toast) clearTimeout(S.timers.toast);
    S.timers.toast = setTimeout(() => {
      el.toast.hidden = true;
    }, 2400);
  }

  /** 旧存档 / 手动改过的数据也要能接住：缺字段填默认，活跃却没有起点就当作暂停 */
  function normalizeCompanion(value) {
    if (!value || typeof value !== "object" || !value.id) return null;
    const statuses = ["active", "paused", "done", "ended"];
    const status = statuses.includes(value.status) ? value.status : "ended";
    const targetMs = Math.min(
      3 * 60 * 60 * 1000,
      Math.max(3000, Number(value.targetMs) || 15 * 60000),
    );
    const accumulatedMs = Math.min(
      3 * 60 * 60 * 1000,
      Math.max(0, Number(value.accumulatedMs) || 0),
    );
    const runningSince =
      status === "active" &&
      value.runningSince &&
      Number.isFinite(Date.parse(value.runningSince))
        ? value.runningSince
        : null;
    const completedMs =
      value.completedMs != null && Number.isFinite(Number(value.completedMs))
        ? Number(value.completedMs)
        : null;
    return {
      id: String(value.id),
      mode: value.mode === "tend" ? "tend" : "read",
      targetMs,
      accumulatedMs,
      runningSince,
      status: status === "active" && !runningSince ? "paused" : status,
      startedAt: value.startedAt || nowIso(),
      completedAt: value.completedAt || null,
      completedMs,
    };
  }

  function applyDoc(doc) {
    if (!doc) return false;
    S.profile = {
      nickname: (doc.profile && doc.profile.nickname) || "小企鹅",
      hutName: (doc.profile && doc.profile.hutName) || "企鹅小屋",
    };
    S.room = doc.room === "living" ? "living" : "bedroom";
    if (doc.props) {
      S.props = {
        bedroom: {
          lamp: !!(doc.props.bedroom && doc.props.bedroom.lamp),
          curtain: !(doc.props.bedroom && doc.props.bedroom.curtain === false),
        },
        living: {
          lamp: !!(doc.props.living && doc.props.living.lamp),
          curtain: !(doc.props.living && doc.props.living.curtain === false),
        },
      };
    }
    if (doc.needs) {
      const num = (value, fallback) =>
        Number.isFinite(Number(value)) ? Number(value) : fallback;
      S.needs = {
        energy: clamp(num(doc.needs.energy, 60)),
        fullness: clamp(num(doc.needs.fullness, 60)),
        mood: clamp(num(doc.needs.mood, 60)),
      };
    }
    S.log = Array.isArray(doc.log) ? doc.log.slice(0, 60) : [];
    S.chats = Array.isArray(doc.chats) ? doc.chats : [];
    S.notes = Array.isArray(doc.notes)
      ? doc.notes
          .filter(
            (note) => note && typeof note.text === "string" && note.text.trim(),
          )
          .slice(0, NOTES_MAX)
          .map((note) => ({
            id: note.id || uid("n"),
            text: String(note.text).slice(0, NOTE_MAX),
            at: note.at || nowIso(),
            updatedAt: note.updatedAt || note.at || nowIso(),
          }))
      : [];
    S.journal = Array.isArray(doc.journal)
      ? doc.journal
          .filter((item) => item && item.text)
          .slice(0, 400)
          .map((item) => ({
            id: item.id || uid("j"),
            at: item.at || nowIso(),
            lastAt: item.lastAt || null,
            kind: item.kind || "misc",
            text: String(item.text).slice(0, 160),
            count: Number(item.count) > 1 ? Number(item.count) : 1,
            minutes:
              typeof item.minutes === "number" && Number.isFinite(item.minutes)
                ? item.minutes
                : null,
          }))
      : [];
    S.companion = normalizeCompanion(doc.companion);
    S.cooldowns = {
      pat: (doc.cooldowns && doc.cooldowns.pat) || null,
      eat: (doc.cooldowns && doc.cooldowns.eat) || null,
    };
    S.game = normalizeGameDoc(doc.game);
    S.gameUpdatedAt = doc.gameUpdatedAt || null;
    S.progress = normalizeProgressDoc(doc.progress);
    S.progressUpdatedAt = doc.progressUpdatedAt || null;
    S.notesUpdatedAt = doc.notesUpdatedAt || null;
    S.journalUpdatedAt = doc.journalUpdatedAt || null;
    S.chatsUpdatedAt = doc.chatsUpdatedAt || null;
    S.savedAt = doc.savedAt || null;
    return true;
  }

  /** 存档里的牌面必须是完整 12 张，否则当作没有这一局，不做半张牌 */
  function normalizeGameDoc(value) {
    if (!value || typeof value !== "object") return null;
    const cards = Array.isArray(value.cards)
      ? value.cards
          .filter(
            (card) =>
              card &&
              typeof card.id === "string" &&
              typeof card.pair === "string",
          )
          .map((card) => ({ id: String(card.id), pair: String(card.pair) }))
      : [];
    const ids = new Set(cards.map((card) => card.id));
    if (cards.length !== 12 || ids.size !== 12) return null;
    const clean = (list) =>
      Array.isArray(list)
        ? [...new Set(list.map(String).filter((id) => ids.has(id)))]
        : [];
    const status = value.status === "won" ? "won" : "active";
    return {
      id: String(value.id || uid("gm")),
      cards,
      matched: clean(value.matched),
      flipped: clean(value.flipped).slice(0, 2),
      moves: Math.max(0, Math.min(999, Number(value.moves) || 0)),
      startedAt:
        value.startedAt && Number.isFinite(Date.parse(value.startedAt))
          ? value.startedAt
          : nowIso(),
      status,
      finishedAt:
        status === "won" && value.finishedAt ? value.finishedAt : null,
      elapsedMs:
        status === "won" && Number.isFinite(Number(value.elapsedMs))
          ? Number(value.elapsedMs)
          : null,
    };
  }

  function normalizeProgressDoc(value) {
    const stats = blankStats();
    const src =
      value && value.stats && typeof value.stats === "object"
        ? value.stats
        : null;
    if (src) {
      stats.companionDone = Math.max(
        0,
        Math.min(9999, Number(src.companionDone) || 0),
      );
      stats.companionDoneMs = Math.max(
        0,
        Math.min(9999 * 3600000, Number(src.companionDoneMs) || 0),
      );
      stats.companionDone45 = Math.max(
        0,
        Math.min(9999, Number(src.companionDone45) || 0),
      );
      stats.noteSaved = Math.max(0, Math.min(9999, Number(src.noteSaved) || 0));
      stats.gameWins = Math.max(0, Math.min(9999, Number(src.gameWins) || 0));
      // 最好成绩只跟着真实通关走；0 步 / 0 毫秒都当作没有
      stats.gameBestMoves =
        stats.gameWins > 0 &&
        Number(src.gameBestMoves) > 0 &&
        Number.isFinite(Number(src.gameBestMoves))
          ? Number(src.gameBestMoves)
          : null;
      stats.gameBestMs =
        stats.gameWins > 0 &&
        Number(src.gameBestMs) > 0 &&
        Number.isFinite(Number(src.gameBestMs))
          ? Number(src.gameBestMs)
          : null;
      stats.activityDays = Array.isArray(src.activityDays)
        ? [
            ...new Set(
              src.activityDays
                .map(String)
                .filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day)),
            ),
          ]
            .sort()
            .slice(-120)
        : [];
      stats.firstCompanionAt = src.firstCompanionAt || null;
      stats.lastCompanionAt = src.lastCompanionAt || null;
      stats.firstGameWinAt = src.firstGameWinAt || null;
      stats.firstNoteAt = src.firstNoteAt || null;
      stats.first45At = src.first45At || null;
      stats.seededAt = src.seededAt || null;
    }
    const seen = new Set();
    const memorials = (
      value && Array.isArray(value.memorials) ? value.memorials : []
    ).flatMap((entry) => {
      if (!entry || typeof entry.id !== "string" || !entry.unlockedAt)
        return [];
      if (!Number.isFinite(Date.parse(entry.unlockedAt)) || seen.has(entry.id))
        return [];
      seen.add(entry.id);
      return [
        {
          id: entry.id,
          unlockedAt: entry.unlockedAt,
          evidence: String(entry.evidence || ""),
        },
      ];
    });
    return { stats, memorials };
  }

  async function boot() {
    bindEvents();

    stage = HutScene.createStage({
      frame: el.frame,
      canvas: el.canvas,
      hotspots: el.hotspots,
      bgOpen: el.bgOpen,
      bgClosed: el.bgClosed,
      glows: [el.glow, el.glowB],
      screen: el.screenglow,
      pet: el.pet,
    });

    let loaded = false;
    try {
      const state = await api("/state");
      if (state && state.doc && (state.doc.savedAt || state.doc.profile))
        loaded = applyDoc(state.doc);
    } catch (error) {
      showToast(`读存档失败：${error.message}`);
    }

    await stage.loadRoom(S.room);
    fitFrame();

    S.phase = phaseOfNow();
    const spot = rooms[S.room].spots.idle;
    stage.place(spot.foot, false);
    stage.setPose("stand");
    S.spotKey = "idle";
    S.pose = "stand";

    S.booted = true;
    if (loaded) {
      const note = settleOffline(S.savedAt || nowIso());
      if (note) addLog(note);
      const lastChat = S.chats
        .filter((item) => item.status === "pending")
        .slice(-1)[0];
      if (lastChat) startPoll(lastChat.id, "");
    }

    renderProfile();
    renderMeters();
    renderNow();
    renderLog();
    renderChat();
    renderJournal();
    renderNotes();
    renderMemorials();
    renderGameBoard();
    renderSaveMeta();
    setSaveChip("idle", "已同步");
    setPanel("now");
    applyStage();

    // 老存档补记：只补手账里有真实依据的纪念，安静解锁，不弹提示也不写手账
    if (loaded) evaluateMemorials({ silent: true });

    // 陪伴要在页面就绪之后恢复：仍有时长就接着计时，过期就只结算一次
    await resumeCompanionOnBoot();
    renderCompanionSummary();
    renderCompanionTag();

    if (!S.log.length) addLog("小屋收拾好了，企鹅在等你说句话。");

    // 内部调试面板只在 ?debug=1 时露出来
    const debugMode =
      new URLSearchParams(location.search).get("debug") === "1" ||
      location.hash === "#debug";
    if (debugMode && el.debugOpen) el.debugOpen.hidden = false;

    setInterval(tickNeeds, 1000);
    setInterval(refreshPhase, 8000);
    setInterval(companionTick, 1000);
    setInterval(gameTick, 1000);
    setInterval(maybeDecide, 1500);
    setInterval(ambientPulse, 14000);
    setInterval(() => {
      if (S.dirty) saveNow();
    }, 25000);
    setTimeout(() => {
      if (S.booted && !companionLive()) startBehavior("idle", {});
    }, 1200);
  }

  // 供排查与内部调试用：在控制台里能看到当前状态、舞台和陪伴计时
  window.__hut = {
    state: S,
    stage: null,
    debug: {
      startCompanion,
      pauseCompanion,
      resumeCompanion,
      finishCompanion,
      remaining: () => (S.companion ? companionRemaining(S.companion) : null),
      saveNow,
      pat: patPenguin,
      snack: (src) => offerSnack(src || {}),
      play: (src) => requestPlay(src || {}),
      rest: (src) => requestRest(src || {}),
      notes: () => S.notes,
      journal: () => S.journal,
      // 小游戏：与界面同一套逻辑，只是可以直接调用
      game: {
        open: () => startGameWithPenguin(),
        close: closeGameOverlay,
        restart: restartGame,
        flip: (id) => flipCard(id),
        finish: () => finishGame(),
        state: () => (S.game ? JSON.parse(JSON.stringify(S.game)) : null),
        pairs: () =>
          S.game
            ? S.game.cards.map((card) => ({ id: card.id, pair: card.pair }))
            : [],
      },
      // 纪念条件：用假数据演算，不写存档
      previewMemorials: (stats) => previewMemorials(stats || blankStats()),
      blankStats,
      scenarios: () =>
        DEBUG_SCENARIOS.map((item) => ({
          title: item.title,
          result: previewMemorials(item.build()),
        })),
      realMemorials: () =>
        MEMORIALS.map((def) => ({
          id: def.id,
          unlocked: !!memorialUnlockedAt(def.id),
          at: memorialUnlockedAt(def.id),
        })),
      progress: () => JSON.parse(JSON.stringify(S.progress)),
      // 合照：返回 canvas（不下载），用于核对画面
      photo: {
        build: () => buildPhotoCanvas(),
        preview: () => openPhoto(),
        options: (opts) => {
          if (el.photoOptName) el.photoOptName.checked = !!opts.name;
          if (el.photoOptDate) el.photoOptDate.checked = !!opts.date;
          if (el.photoOptAct) el.photoOptAct.checked = !!opts.act;
          return renderPhotoPreview() !== null;
        },
        save: savePhoto,
      },
    },
  };
  boot().then(() => {
    window.__hut.stage = stage;
  });
})();
