import type {
  WorkbenchPackage,
  WorkbenchResponse,
} from "@prismshadow/penguin-server/plugin";

/* ------------------------------------------------------------------ *
 * 企鹅小屋 · 服务端
 * 只做三件事：读写存档（host.getState / setState）、发起一次真实模型对话、
 * 把对话结果交回页面。所有生活模拟、陪伴计时、动画都在前端本地规则里跑。
 * ------------------------------------------------------------------ */

type RoomId = "bedroom" | "living";
type Phase = "day" | "dusk" | "night";
type ChatStatus = "pending" | "ok" | "failed";
type CompanionMode = "read" | "tend";
type CompanionStatus = "active" | "paused" | "done" | "ended";

interface RoomProps {
  lamp: boolean;
  curtain: boolean;
}

interface Needs {
  energy: number;
  fullness: number;
  mood: number;
}

interface LogEntry {
  id: string;
  at: string;
  text: string;
}

interface ChatMsg {
  id: string;
  role: "user" | "penguin";
  text: string;
  at: string;
  source: "model" | "local";
  status: ChatStatus;
  error: string | null;
  sessionId: string | null;
}

/** 小纸条：用户亲手写下的、希望企鹅记住的一件小事 */
interface NoteItem {
  id: string;
  text: string;
  at: string;
  updatedAt: string;
}

/** 手账：只记真实发生的事，按 at 的本地日期归档 */
interface JournalEntry {
  id: string;
  at: string;
  /** 合并计数时，最后一次发生的时刻 */
  lastAt: string | null;
  kind: string;
  text: string;
  count: number;
  /** 陪伴类的实际时长（分钟，可为小数） */
  minutes: number | null;
}

/** 陪伴计时：绝对时间 + 已累计时长，暂停时不计 */
interface Companion {
  id: string;
  mode: CompanionMode;
  targetMs: number;
  accumulatedMs: number;
  runningSince: string | null;
  status: CompanionStatus;
  startedAt: string;
  completedAt: string | null;
  completedMs: number | null;
}

interface Cooldowns {
  pat: string | null;
  eat: string | null;
}

/** 一局「找到成对的星星」：整盘牌面都存下来，刷新后能接着翻 */
interface GameCard {
  id: string;
  pair: string;
}

interface GameRound {
  id: string;
  cards: GameCard[];
  matched: string[];
  flipped: string[];
  moves: number;
  startedAt: string;
  status: "active" | "won";
  finishedAt: string | null;
  elapsedMs: number | null;
}

/** 一张纪念卡：只记「什么时候因为什么解开的」 */
interface MemorialEntry {
  id: string;
  unlockedAt: string;
  evidence: string;
}

/** 只增不减的计数，用于判定纪念；老存档从手账里的真实条目补记一次 */
interface Stats {
  companionDone: number;
  companionDoneMs: number;
  companionDone45: number;
  noteSaved: number;
  gameWins: number;
  gameBestMoves: number | null;
  gameBestMs: number | null;
  /** 本地日期 YYYY-MM-DD，去重；只记真正一起做过事的日子 */
  activityDays: string[];
  firstCompanionAt: string | null;
  lastCompanionAt: string | null;
  firstGameWinAt: string | null;
  firstNoteAt: string | null;
  first45At: string | null;
  /** 补记完成的时间；非空表示这份计数已经定版，不再从手账重算 */
  seededAt: string | null;
}

interface Progress {
  stats: Stats;
  memorials: MemorialEntry[];
}

interface Doc {
  version: number;
  profile: { nickname: string; hutName: string };
  room: RoomId;
  props: { bedroom: RoomProps; living: RoomProps };
  needs: Needs;
  /** 页面里那次结算用的「最后一次保存」时间（ISO） */
  savedAt: string;
  /** 前端当前的作息描述，聊天时作为上下文，只读 */
  activity: string;
  log: LogEntry[];
  chats: ChatMsg[];
  notes: NoteItem[];
  journal: JournalEntry[];
  companion: Companion | null;
  cooldowns: Cooldowns;
  /** 当前的翻牌局；null 表示没有进行中的局 */
  game: GameRound | null;
  /** 累计计数与纪念卡 */
  progress: Progress;
  /** 各集合的最后修改时刻：旧页面（没有这些字段）保存时不会覆盖更新的内容 */
  notesUpdatedAt: string | null;
  journalUpdatedAt: string | null;
  chatsUpdatedAt: string | null;
  gameUpdatedAt: string | null;
  progressUpdatedAt: string | null;
}

const DOC_VERSION = 3;
const LOG_LIMIT = 60;
const CHAT_LIMIT = 40;
const JOURNAL_LIMIT = 400;
const NOTE_LIMIT = 10;
const NOTE_MAX = 200;
const GAME_CARDS = 12;
const MEMORIAL_LIMIT = 24;
const ACTIVITY_DAYS_LIMIT = 120;
const CHAT_TIMEOUT_MS = 120 * 1000;
const MAX_MESSAGE = 300;
const MAX_REPLY = 600;
const PROMPT_MAX = 3200;
// 正式界面只有 15/25/45 分钟；下限留得很小，方便内部调试短计时
const COMPANION_MIN_MS = 3 * 1000;
const COMPANION_MAX_MS = 3 * 60 * 60 * 1000;

const EMPTY_STATS: Stats = {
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

const DEFAULT_DOC: Doc = {
  version: DOC_VERSION,
  profile: { nickname: "小企鹅", hutName: "企鹅小屋" },
  room: "bedroom",
  props: {
    bedroom: { lamp: false, curtain: true },
    living: { lamp: false, curtain: true },
  },
  needs: { energy: 82, fullness: 66, mood: 78 },
  savedAt: new Date().toISOString(),
  activity: "发呆",
  log: [],
  chats: [],
  notes: [],
  journal: [],
  companion: null,
  cooldowns: { pat: null, eat: null },
  game: null,
  progress: { stats: { ...EMPTY_STATS, activityDays: [] }, memorials: [] },
  notesUpdatedAt: null,
  journalUpdatedAt: null,
  chatsUpdatedAt: null,
  gameUpdatedAt: null,
  progressUpdatedAt: null,
};

/* ------------------------------------------------------------------ *
 * 小工具
 * ------------------------------------------------------------------ */

function nowIso(): string {
  return new Date().toISOString();
}

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function clampText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

/** 小纸条保留换行（用户怎么写就怎么存），只修剪首尾 */
function cleanNoteText(value: unknown): string {
  const text =
    typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : "";
  return text.length > NOTE_MAX ? text.slice(0, NOTE_MAX) : text;
}

function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const num =
    typeof value === "number" ? value : Number.parseFloat(String(value));
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function clampFloat(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const num =
    typeof value === "number" ? value : Number.parseFloat(String(value));
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function isoOrNull(value: unknown): string | null {
  const text = str(value);
  if (!text) return null;
  return Number.isFinite(Date.parse(text)) ? text : null;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

function normalizeRoom(value: unknown): RoomId {
  return value === "living" ? "living" : "bedroom";
}

function normalizeProps(value: unknown): RoomProps {
  const item = asObject(value);
  return { lamp: item?.lamp === true, curtain: item?.curtain !== false };
}

function normalizeLog(value: unknown): LogEntry[] {
  return asArray(value)
    .flatMap((entry) => {
      const item = asObject(entry);
      const text = clampText(str(item?.text), 140);
      if (!item || !text) return [];
      return [
        { id: str(item.id) || newId("l"), at: str(item.at) || nowIso(), text },
      ];
    })
    .slice(0, LOG_LIMIT);
}

function normalizeChat(value: unknown): ChatMsg | null {
  const item = asObject(value);
  const id = str(item?.id);
  if (!item || !id) return null;
  const role: "user" | "penguin" = item.role === "user" ? "user" : "penguin";
  const status: ChatStatus =
    item.status === "pending" ||
    item.status === "ok" ||
    item.status === "failed"
      ? item.status
      : item.role === "user"
        ? "ok"
        : "failed";
  return {
    id,
    role,
    text: clampText(
      typeof item.text === "string" ? item.text : "",
      role === "user" ? MAX_MESSAGE : MAX_REPLY,
    ),
    at: str(item.at) || nowIso(),
    source: item.source === "local" ? "local" : "model",
    status,
    error: str(item.error) ? clampText(str(item.error), 200) : null,
    sessionId: str(item.sessionId) || null,
  };
}

function normalizeNote(value: unknown): NoteItem | null {
  const item = asObject(value);
  const text = cleanNoteText(item?.text);
  if (!item || !text) return null;
  const at = str(item.at) || nowIso();
  return {
    id: str(item.id) || newId("n"),
    text,
    at,
    updatedAt: str(item.updatedAt) || at,
  };
}

function normalizeJournal(value: unknown): JournalEntry | null {
  const item = asObject(value);
  const text = clampText(str(item?.text), 160);
  const kind = clampText(str(item?.kind), 24);
  if (!item || !text || !kind) return null;
  return {
    id: str(item.id) || newId("j"),
    at: str(item.at) || nowIso(),
    lastAt: isoOrNull(item.lastAt),
    kind,
    text,
    count: clampNumber(item.count, 1, 999, 1),
    minutes:
      typeof item.minutes === "number" && Number.isFinite(item.minutes)
        ? clampFloat(item.minutes, 0, 600, 0)
        : null,
  };
}

function normalizeCompanion(value: unknown): Companion | null {
  const item = asObject(value);
  if (!item) return null;
  const mode: CompanionMode = item.mode === "tend" ? "tend" : "read";
  const status: CompanionStatus =
    item.status === "active" ||
    item.status === "paused" ||
    item.status === "done" ||
    item.status === "ended"
      ? item.status
      : "ended";
  const targetMs = clampNumber(
    item.targetMs,
    COMPANION_MIN_MS,
    COMPANION_MAX_MS,
    15 * 60 * 1000,
  );
  const accumulatedMs = clampNumber(item.accumulatedMs, 0, COMPANION_MAX_MS, 0);
  const runningSince =
    status === "active" ? isoOrNull(item.runningSince) : null;
  return {
    id: str(item.id) || newId("cp"),
    mode,
    targetMs,
    accumulatedMs,
    runningSince,
    // 活跃状态却丢了起始时刻：当作暂停，宁可少计也不乱计
    status: status === "active" && !runningSince ? "paused" : status,
    startedAt: str(item.startedAt) || nowIso(),
    completedAt: isoOrNull(item.completedAt),
    completedMs:
      typeof item.completedMs === "number" && Number.isFinite(item.completedMs)
        ? clampNumber(item.completedMs, 0, COMPANION_MAX_MS, 0)
        : null,
  };
}

function normalizeCooldowns(value: unknown): Cooldowns {
  const item = asObject(value);
  return { pat: isoOrNull(item?.pat), eat: isoOrNull(item?.eat) };
}

/** 本地日期（不是 UTC），和页面手账的分组键一致 */
function localDayKey(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function normalizeGame(value: unknown): GameRound | null {
  const item = asObject(value);
  if (!item) return null;
  const cards = asArray(item.cards).flatMap((entry) => {
    const card = asObject(entry);
    const id = str(card?.id);
    const pair = clampText(str(card?.pair), 16);
    return id && pair ? [{ id, pair }] : [];
  });
  const ids = new Set(cards.map((card) => card.id));
  // 牌面必须是完整的 12 张、id 不重复，否则宁可当作没有这一局
  if (cards.length !== GAME_CARDS || ids.size !== GAME_CARDS) return null;
  const matched = [
    ...new Set(
      asArray(item.matched)
        .map(str)
        .filter((id) => ids.has(id)),
    ),
  ];
  const flipped = [
    ...new Set(
      asArray(item.flipped)
        .map(str)
        .filter((id) => ids.has(id)),
    ),
  ].slice(0, 2);
  const status = item.status === "won" ? "won" : "active";
  return {
    id: str(item.id) || newId("gm"),
    cards,
    matched,
    flipped,
    moves: clampNumber(item.moves, 0, 999, 0),
    startedAt: isoOrNull(item.startedAt) || nowIso(),
    status,
    finishedAt: status === "won" ? isoOrNull(item.finishedAt) : null,
    elapsedMs:
      status === "won" &&
      typeof item.elapsedMs === "number" &&
      Number.isFinite(item.elapsedMs)
        ? clampNumber(item.elapsedMs, 0, 24 * 60 * 60 * 1000, 0)
        : null,
  };
}

function normalizeStatsObject(value: Record<string, unknown>): Stats {
  const days = [
    ...new Set(
      asArray(value.activityDays)
        .map(str)
        .filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day)),
    ),
  ].sort();
  const wins = clampNumber(value.gameWins, 0, 9999, 0);
  // 最好成绩只可能在真的通关之后存在：一局至少要翻 6 步，0 步或 0 毫秒都是空值
  const bestMoves =
    wins > 0 &&
    typeof value.gameBestMoves === "number" &&
    Number.isFinite(value.gameBestMoves) &&
    value.gameBestMoves > 0
      ? clampNumber(value.gameBestMoves, 6, 999, 6)
      : null;
  const bestMs =
    wins > 0 &&
    typeof value.gameBestMs === "number" &&
    Number.isFinite(value.gameBestMs) &&
    value.gameBestMs > 0
      ? clampNumber(value.gameBestMs, 1, 24 * 60 * 60 * 1000, 1)
      : null;
  return {
    companionDone: clampNumber(value.companionDone, 0, 9999, 0),
    companionDoneMs: clampNumber(
      value.companionDoneMs,
      0,
      9999 * 3600 * 1000,
      0,
    ),
    companionDone45: clampNumber(value.companionDone45, 0, 9999, 0),
    noteSaved: clampNumber(value.noteSaved, 0, 9999, 0),
    gameWins: wins,
    gameBestMoves: bestMoves,
    gameBestMs: bestMs,
    activityDays: days.slice(-ACTIVITY_DAYS_LIMIT),
    firstCompanionAt: isoOrNull(value.firstCompanionAt),
    lastCompanionAt: isoOrNull(value.lastCompanionAt),
    firstGameWinAt: isoOrNull(value.firstGameWinAt),
    firstNoteAt: isoOrNull(value.firstNoteAt),
    first45At: isoOrNull(value.first45At),
    seededAt: isoOrNull(value.seededAt),
  };
}

/**
 * 老存档补记：只认手账里已经存在的真实条目（陪伴完成、纸条、一起玩过的日子），
 * 没有依据的计数一律从 0 开始，不凭「存档比较老」就送纪念。
 */
function seedStatsFromJournal(journal: JournalEntry[]): Stats {
  const stats: Stats = { ...EMPTY_STATS, activityDays: [], seededAt: nowIso() };
  const done = journal.filter((entry) => entry.kind === "companion-done");
  const doneTimes = done.map((entry) => entry.at).sort();
  const notes = journal
    .filter((entry) => entry.kind === "note")
    .map((entry) => entry.at)
    .sort();
  const fortyFive = done
    .filter((entry) => (entry.minutes || 0) >= 44.5)
    .map((entry) => entry.at)
    .sort();
  for (const entry of done) {
    const times = Math.max(1, entry.count || 1);
    stats.companionDone += times;
    stats.companionDoneMs += Math.round((entry.minutes || 0) * 60000);
  }
  stats.companionDone45 = fortyFive.length;
  stats.noteSaved = notes.length;
  stats.firstCompanionAt = doneTimes[0] || null;
  stats.lastCompanionAt = doneTimes[doneTimes.length - 1] || null;
  stats.firstNoteAt = notes[0] || null;
  stats.first45At = fortyFive[0] || null;
  const days = new Set<string>();
  for (const entry of journal) {
    const key = localDayKey(entry.at);
    if (key) days.add(key);
  }
  stats.activityDays = [...days].sort().slice(-ACTIVITY_DAYS_LIMIT);
  // 通关次数没有历史依据：从升级后开始算
  return stats;
}

function normalizeProgress(value: unknown, journal: JournalEntry[]): Progress {
  const item = asObject(value);
  const statsIn = asObject(item?.stats);
  const stats = statsIn
    ? normalizeStatsObject(statsIn)
    : seedStatsFromJournal(journal);
  const seen = new Set<string>();
  const memorials = asArray(item?.memorials).flatMap((entry) => {
    const memorial = asObject(entry);
    const id = clampText(str(memorial?.id), 32);
    const unlockedAt = isoOrNull(memorial?.unlockedAt);
    if (!id || !unlockedAt || seen.has(id)) return [];
    seen.add(id);
    return [
      { id, unlockedAt, evidence: clampText(str(memorial?.evidence), 120) },
    ];
  });
  return { stats, memorials: memorials.slice(0, MEMORIAL_LIMIT) };
}

function normalizeDoc(value: unknown): Doc {
  const item = asObject(value);
  if (!item)
    return {
      ...DEFAULT_DOC,
      log: [],
      chats: [],
      notes: [],
      journal: [],
      cooldowns: { pat: null, eat: null },
    };
  const profile = asObject(item.profile);
  const props = asObject(item.props);
  const needs = asObject(item.needs);
  const journal = asArray(item.journal)
    .flatMap((entry) => {
      const journalEntry = normalizeJournal(entry);
      return journalEntry ? [journalEntry] : [];
    })
    .slice(0, JOURNAL_LIMIT);
  return {
    version: DOC_VERSION,
    profile: {
      nickname:
        clampText(str(profile?.nickname), 12) || DEFAULT_DOC.profile.nickname,
      hutName:
        clampText(str(profile?.hutName), 16) || DEFAULT_DOC.profile.hutName,
    },
    room: normalizeRoom(item.room),
    props: {
      bedroom: normalizeProps(props?.bedroom),
      living: normalizeProps(props?.living),
    },
    needs: {
      energy: clampNumber(needs?.energy, 0, 100, DEFAULT_DOC.needs.energy),
      fullness: clampNumber(
        needs?.fullness,
        0,
        100,
        DEFAULT_DOC.needs.fullness,
      ),
      mood: clampNumber(needs?.mood, 0, 100, DEFAULT_DOC.needs.mood),
    },
    savedAt: str(item.savedAt) || nowIso(),
    activity: clampText(str(item.activity), 40) || DEFAULT_DOC.activity,
    log: normalizeLog(item.log),
    chats: asArray(item.chats)
      .flatMap((entry) => {
        const chat = normalizeChat(entry);
        return chat ? [chat] : [];
      })
      .slice(-CHAT_LIMIT),
    notes: asArray(item.notes)
      .flatMap((entry) => {
        const note = normalizeNote(entry);
        return note ? [note] : [];
      })
      .slice(0, NOTE_LIMIT),
    journal,
    companion: normalizeCompanion(item.companion),
    cooldowns: normalizeCooldowns(item.cooldowns),
    game: normalizeGame(item.game),
    progress: normalizeProgress(item.progress, journal),
    notesUpdatedAt: isoOrNull(item.notesUpdatedAt),
    journalUpdatedAt: isoOrNull(item.journalUpdatedAt),
    chatsUpdatedAt: isoOrNull(item.chatsUpdatedAt),
    gameUpdatedAt: isoOrNull(item.gameUpdatedAt),
    progressUpdatedAt: isoOrNull(item.progressUpdatedAt),
  };
}

/** incoming 比存档新才收：旧页面（从不带这些字段）改不动新数据 */
function isNewer(incomingAt: string | null, serverAt: string | null): boolean {
  if (!incomingAt) return false;
  if (!serverAt) return true;
  const a = Date.parse(incomingAt);
  const b = Date.parse(serverAt);
  if (!Number.isFinite(a)) return false;
  if (!Number.isFinite(b)) return true;
  return a >= b;
}

/* ------------------------------------------------------------------ *
 * 提示词：一次对话带最少上下文，控制成本
 * ------------------------------------------------------------------ */

const ROOM_LABEL: Record<RoomId, string> = {
  bedroom: "卧室兼书房",
  living: "客厅",
};
const PHASE_LABEL: Record<Phase, string> = {
  day: "白天",
  dusk: "傍晚",
  night: "夜里",
};
const COMPANION_LABEL: Record<CompanionMode, string> = {
  read: "陪我读书",
  tend: "陪我做事",
};

interface CompanionHint {
  mode: CompanionMode;
  remainingMs: number;
}

interface SceneHint {
  room: RoomId;
  phase: Phase;
  activity: string;
  needs: Needs;
  lamp: boolean;
  curtain: boolean;
  companion: CompanionHint | null;
}

function normalizeCompanionHint(value: unknown): CompanionHint | null {
  const item = asObject(value);
  if (!item) return null;
  return {
    mode: item.mode === "tend" ? "tend" : "read",
    remainingMs: clampNumber(item.remainingMs, 0, COMPANION_MAX_MS, 0),
  };
}

function normalizeHint(value: unknown): SceneHint | null {
  const item = asObject(value);
  if (!item) return null;
  const needs = asObject(item.needs);
  return {
    room: normalizeRoom(item.room),
    phase:
      item.phase === "night" ? "night" : item.phase === "dusk" ? "dusk" : "day",
    activity: clampText(str(item.activity), 40) || "发呆",
    needs: {
      energy: clampNumber(needs?.energy, 0, 100, 50),
      fullness: clampNumber(needs?.fullness, 0, 100, 50),
      mood: clampNumber(needs?.mood, 0, 100, 50),
    },
    lamp: item.lamp === true,
    curtain: item.curtain !== false,
    companion: normalizeCompanionHint(item.companion),
  };
}

/** 以存档里的绝对时间为准（暂停时 walk 不计），把在陪的事件算成「还剩多久」 */
function companionFromDoc(doc: Doc): CompanionHint | null {
  const c = doc.companion;
  if (!c || (c.status !== "active" && c.status !== "paused")) return null;
  const running =
    c.status === "active" && c.runningSince
      ? Math.max(0, Date.now() - Date.parse(c.runningSince))
      : 0;
  return {
    mode: c.mode,
    remainingMs: Math.max(0, c.targetMs - c.accumulatedMs - running),
  };
}

function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    return `${hours} 小时 ${minutes % 60} 分`;
  }
  if (minutes <= 0) return `${seconds} 秒`;
  return `${minutes} 分 ${String(seconds).padStart(2, "0")} 秒`;
}

function clockOf(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "--:--";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function sceneLine(scene: SceneHint, companion: CompanionHint | null): string {
  const parts = [
    `房间：${ROOM_LABEL[scene.room]}`,
    `时段：${PHASE_LABEL[scene.phase]}`,
    `正在：${companion ? COMPANION_LABEL[companion.mode] : scene.activity}`,
  ];
  if (companion) {
    parts.push(
      `陪伴中：${COMPANION_LABEL[companion.mode]}${companion.remainingMs > 0 ? `（还剩 ${formatDuration(companion.remainingMs)}）` : "（刚到时间）"}`,
    );
  }
  parts.push(
    `精力 ${scene.needs.energy}/100，饱腹 ${scene.needs.fullness}/100，心情 ${scene.needs.mood}/100`,
  );
  parts.push(
    `台灯${scene.lamp ? "开着" : "关着"}，窗帘${scene.curtain ? "拉开" : "合上"}`,
  );
  return parts.join("；") + "。";
}

function buildPrompt(doc: Doc, text: string, hint: SceneHint | null): string {
  const intro = [
    `你是住在「${doc.profile.hutName}」里的小企鹅，名字叫${doc.profile.nickname}。`,
    "你圆滚滚的，深蓝羽毛、奶白肚皮，喜欢晒太阳、看书、打游戏和吃小饼干。你说话温柔、有点俏皮，会用第一人称口语回答。",
  ];

  const notes: string[] = ["", "【小纸条】主人亲手写下、希望你能记住的事："];
  if (doc.notes.length) {
    for (const note of doc.notes.slice(0, NOTE_LIMIT))
      notes.push(`- ${clampText(note.text, NOTE_MAX)}`);
    notes.push(
      "这些是主人明确写给你的记忆。可以自然地提到，但只能依据纸条上的内容；绝对不要编造纸条里没有的姓名、考试、偏好或共同经历，也不要把别处的对话当成你们的经历。",
    );
  } else {
    notes.push(
      "（主人还没有写下要你记住的事。不要编造姓名、考试、偏好或共同经历。）",
    );
  }

  const companion = companionFromDoc(doc) || hint?.companion || null;
  const scene: SceneHint = {
    room: hint?.room ?? doc.room,
    phase: hint?.phase ?? "day",
    activity: hint?.activity || doc.activity,
    needs: hint?.needs ?? doc.needs,
    lamp: hint?.lamp ?? doc.props[doc.room].lamp,
    curtain: hint?.curtain ?? doc.props[doc.room].curtain,
    companion,
  };
  const sceneParts = ["", "【现在的样子】" + sceneLine(scene, companion)];

  let journalLines: string[] = doc.journal
    .slice(0, 6)
    .map(
      (entry) =>
        `- ${clockOf(entry.at)} ${clampText(entry.text, 60)}${entry.count > 1 ? `（×${entry.count}）` : ""}`,
    );

  let historyLines: string[] = doc.chats
    .filter((chat) => chat.status === "ok" && chat.text)
    .slice(-4)
    .map(
      (chat) =>
        `${chat.role === "user" ? "主人" : "你"}：${clampText(chat.text, 80)}`,
    );

  const tail = [
    "",
    `主人现在对你说：${text}`,
    "",
    "要求：",
    "1. 只回 1–3 句很短的话，总字数不超过 80 字，像在屋里随口回答。",
    "2. 可以带一点当下的动作或感受，贴合上面的场景，但不要编造屋里没有的东西。",
    "3. 小纸条里的内容可以自然带到话里；纸条没写过的姓名、考试、偏好、共同经历，一律不要编。",
    "4. 不要列表、不要标题、不要 Markdown、不要加引号包住整段、不要复述这些要求。",
  ];

  const assemble = (): string =>
    [
      ...intro,
      ...notes,
      ...sceneParts,
      ...(journalLines.length
        ? ["", "【最近一起做的事】", ...journalLines]
        : []),
      ...(historyLines.length
        ? ["", "【刚刚的对话，只作参考，不要复述】", ...historyLines]
        : []),
      ...tail,
    ].join("\n");

  // 超长时先丢较早的对话，再丢手账，纸条与场景始终保留
  while (assemble().length > PROMPT_MAX && historyLines.length > 1)
    historyLines.shift();
  while (assemble().length > PROMPT_MAX && journalLines.length > 1)
    journalLines.shift();
  return assemble();
}

/* ------------------------------------------------------------------ *
 * 模块
 * ------------------------------------------------------------------ */

export default {
  modules: {
    Workbench: {
      create({ use }) {
        const host = use.host;

        let cache: Doc | null = null;
        let queue: Promise<unknown> = Promise.resolve();

        function withLock<T>(task: () => Promise<T>): Promise<T> {
          const run = queue.then(task, task);
          queue = run.catch(() => undefined);
          return run;
        }

        async function load(): Promise<Doc> {
          if (cache) return cache;
          const raw = host.getState();
          cache = normalizeDoc(raw);
          return cache;
        }

        async function save(doc: Doc): Promise<void> {
          cache = doc;
          await host.setState(doc);
        }

        /** 把超时的 pending 消息判失败，避免页面一直转圈 */
        async function refreshPending(doc: Doc): Promise<boolean> {
          let changed = false;
          const stamp = (): void => {
            if (changed) doc.chatsUpdatedAt = nowIso();
          };
          for (const chat of doc.chats) {
            if (chat.status !== "pending" || !chat.sessionId) continue;
            if (Date.now() - Date.parse(chat.at) > CHAT_TIMEOUT_MS) {
              chat.status = "failed";
              chat.error = "等了太久没有回音，再试一次吧。";
              changed = true;
              continue;
            }
            try {
              const result = await host.sessionResult(chat.sessionId);
              if (result.status === "completed") {
                const reply = clampText(result.text || "", MAX_REPLY);
                if (reply) {
                  chat.text = reply;
                  chat.status = "ok";
                  chat.error = null;
                } else {
                  chat.status = "failed";
                  chat.error = "模型这次没有给出文字，再试一次吧。";
                }
                changed = true;
              } else if (result.status === "failed") {
                chat.status = "failed";
                chat.error = clampText(result.error || "模型调用失败", 200);
                changed = true;
              }
            } catch (error) {
              chat.status = "failed";
              chat.error = `读取回复失败：${clampText(errorText(error), 160)}`;
              changed = true;
            }
          }
          stamp();
          return changed;
        }

        function fail(message: string, status = 400): WorkbenchResponse {
          return { status, body: { error: message } };
        }

        return {
          api: {
            main: {
              async handle(req): Promise<WorkbenchResponse> {
                const method = req.method.toUpperCase();
                const path = req.path.replace(/\/+$/, "") || "/";
                const body = asObject(req.body) ?? {};
                try {
                  if (method === "GET" && path === "/health") {
                    return { body: { ok: true, serverTime: nowIso() } };
                  }

                  if (method === "GET" && path === "/state") {
                    return await withLock(async () => {
                      const doc = await load();
                      const changed = await refreshPending(doc);
                      if (changed) await save(doc);
                      return { body: { doc, serverTime: nowIso() } };
                    });
                  }

                  if (method === "POST" && path === "/state") {
                    return await withLock(async () => {
                      // 旧版页面只会提交老字段。缺字段时保留存档里的值，
                      // 不让一次旧客户端的保存把纸条、手账或陪伴计时清空。
                      const raw = asObject(body.doc) ?? {};
                      const has = (key: string): boolean =>
                        Object.prototype.hasOwnProperty.call(raw, key);
                      const incoming = normalizeDoc(body.doc);
                      const doc = await load();
                      if (
                        !has("notes") ||
                        !isNewer(incoming.notesUpdatedAt, doc.notesUpdatedAt)
                      ) {
                        incoming.notes = doc.notes;
                        incoming.notesUpdatedAt = doc.notesUpdatedAt;
                      }
                      if (
                        !has("journal") ||
                        !isNewer(
                          incoming.journalUpdatedAt,
                          doc.journalUpdatedAt,
                        )
                      ) {
                        incoming.journal = doc.journal;
                        incoming.journalUpdatedAt = doc.journalUpdatedAt;
                      }
                      if (
                        !has("chats") ||
                        !isNewer(incoming.chatsUpdatedAt, doc.chatsUpdatedAt)
                      ) {
                        incoming.chats = doc.chats;
                        incoming.chatsUpdatedAt = doc.chatsUpdatedAt;
                      }
                      if (!has("companion")) {
                        incoming.companion = doc.companion;
                      } else if (
                        !incoming.companion &&
                        doc.companion &&
                        (doc.companion.status === "active" ||
                          doc.companion.status === "paused")
                      ) {
                        // 不认识「陪伴」的旧页面保存时不会带它，别让一次顺手保存把计时无声取消
                        incoming.companion = doc.companion;
                      }
                      if (!has("cooldowns")) incoming.cooldowns = doc.cooldowns;
                      // 游戏进度与纪念计数同一套规则：更新的人才写得动
                      if (
                        !has("game") ||
                        !isNewer(incoming.gameUpdatedAt, doc.gameUpdatedAt)
                      ) {
                        incoming.game = doc.game;
                        incoming.gameUpdatedAt = doc.gameUpdatedAt;
                      }
                      if (
                        !has("progress") ||
                        !isNewer(
                          incoming.progressUpdatedAt,
                          doc.progressUpdatedAt,
                        )
                      ) {
                        incoming.progress = doc.progress;
                        incoming.progressUpdatedAt = doc.progressUpdatedAt;
                      }
                      // 只保留服务端还没回完的对话，避免把在途的模型回复丢掉
                      const incomingIds = new Set(
                        incoming.chats.map((chat) => chat.id),
                      );
                      const inFlight = doc.chats.filter(
                        (chat) =>
                          chat.status === "pending" &&
                          !incomingIds.has(chat.id),
                      );
                      const merged: Doc = {
                        ...incoming,
                        savedAt: nowIso(),
                        chats: [...incoming.chats, ...inFlight]
                          .sort((a, b) => a.at.localeCompare(b.at))
                          .slice(-CHAT_LIMIT),
                        log: incoming.log.slice(0, LOG_LIMIT),
                      };
                      if (inFlight.length) merged.chatsUpdatedAt = nowIso();
                      await save(merged);
                      return {
                        body: { savedAt: merged.savedAt, needs: merged.needs },
                      };
                    });
                  }

                  // 只读：按当前存档构造一次对话上下文，不调用模型。
                  // 用于页面自检「下次会带上哪些内容」，也方便核对待发送的小纸条。
                  if (method === "GET" && path === "/preview") {
                    return await withLock(async () => {
                      const doc = await load();
                      const text =
                        clampText(str(req.query.text), MAX_MESSAGE) ||
                        "（预览）";
                      const phase: Phase =
                        req.query.phase === "night"
                          ? "night"
                          : req.query.phase === "dusk"
                            ? "dusk"
                            : "day";
                      const hint: SceneHint = {
                        room: doc.room,
                        phase,
                        activity: doc.activity,
                        needs: doc.needs,
                        lamp: doc.props[doc.room].lamp,
                        curtain: doc.props[doc.room].curtain,
                        companion: null,
                      };
                      const prompt = buildPrompt(doc, text, hint);
                      return {
                        body: {
                          prompt,
                          chars: prompt.length,
                          notes: doc.notes.map((note) => note.text),
                          companion: companionFromDoc(doc),
                        },
                      };
                    });
                  }

                  if (method === "POST" && path === "/chat") {
                    const text = clampText(str(body.text), MAX_MESSAGE);
                    if (text.length < 1) return fail("先写一句话再发送");
                    const hint = normalizeHint(body.scene);

                    return await withLock(async () => {
                      const doc = await load();
                      const at = nowIso();
                      // 场景说明只用于这一次对话；陪伴期间以存档里的绝对时间为准，
                      // 不会因为页面上的旧行为描述把「正在陪你读书」覆盖掉。
                      const companion =
                        companionFromDoc(doc) || hint?.companion || null;
                      const prompt = buildPrompt(doc, text, hint);
                      const userMsg: ChatMsg = {
                        id: newId("u"),
                        role: "user",
                        text,
                        at,
                        source: "local",
                        status: "ok",
                        error: null,
                        sessionId: null,
                      };
                      const replyMsg: ChatMsg = {
                        id: newId("p"),
                        role: "penguin",
                        text: "",
                        at,
                        source: "model",
                        status: "pending",
                        error: null,
                        sessionId: null,
                      };
                      doc.chats = [...doc.chats, userMsg, replyMsg].slice(
                        -CHAT_LIMIT,
                      );
                      doc.chatsUpdatedAt = at;
                      doc.savedAt = at;
                      doc.activity = companion
                        ? COMPANION_LABEL[companion.mode]
                        : (hint?.activity ?? doc.activity);
                      if (hint?.needs) doc.needs = hint.needs;
                      await save(doc);

                      try {
                        // The penguin only talks: its Session may not run tools.
                        const { sessionId } = await host.createSession({
                          approvalMode: "deny-all",
                        });
                        replyMsg.sessionId = sessionId;
                        await save(doc);
                        await host.run(sessionId, [{ text: prompt }]);
                      } catch (error) {
                        const message = clampText(errorText(error), 180);
                        replyMsg.status = "failed";
                        replyMsg.error = `没能连上模型：${message}`;
                        await save(doc);
                        host.log(`[penguin-hut] 聊天启动失败：${message}`);
                      }

                      return {
                        body: {
                          replyId: replyMsg.id,
                          userId: userMsg.id,
                          reply: replyMsg,
                          promptChars: prompt.length,
                        },
                      };
                    });
                  }

                  if (method === "GET" && path === "/chat") {
                    const id =
                      typeof req.query.id === "string" ? req.query.id : "";
                    if (!id) return fail("缺少消息 id");
                    return await withLock(async () => {
                      const doc = await load();
                      const chat = doc.chats.find((entry) => entry.id === id);
                      if (!chat) return fail("找不到这条消息", 404);
                      const changed = await refreshPending(doc);
                      if (changed) await save(doc);
                      return { body: { chat } };
                    });
                  }

                  if (method === "GET" && path === "/chats") {
                    return await withLock(async () => {
                      const doc = await load();
                      return { body: { chats: doc.chats.slice(-CHAT_LIMIT) } };
                    });
                  }

                  return fail(`没有这个接口：${method} ${req.path}`, 404);
                } catch (error) {
                  const message = clampText(errorText(error), 200);
                  host.log(
                    `[penguin-hut] ${method} ${req.path} 失败：${message}`,
                  );
                  return {
                    status: 500,
                    body: { error: `小屋内部错误：${message}` },
                  };
                }
              },
            },
          },
        };
      },
    },
  },
} satisfies WorkbenchPackage;
