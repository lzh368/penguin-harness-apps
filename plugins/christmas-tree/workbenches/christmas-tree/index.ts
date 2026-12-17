/// <reference path="./node-builtins.d.ts" />
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  WorkbenchHost,
  WorkbenchModuleCtx,
  WorkbenchPackage,
  WorkbenchRequest,
  WorkbenchResponse,
} from "@prismshadow/penguin-server/plugin";

export interface ChristmasTreeSettings {
  dust: number;
  snow: number;
  gifts: number;
  hue: number;
  fw: number;
  music: boolean;
  gestSens: number;
}

export interface ChristmasTreeGreeting {
  eyebrow: string;
  title: string;
  sub: string;
  to: string;
  l1: string;
  l2: string;
  sign: string;
}

export interface ChristmasTreeSnapshotMeta {
  id: string;
  filename: string;
  createdAt: number;
  width: number;
  height: number;
  byteLength: number;
  hue: number;
  mode: "tree" | "river" | "hearth";
  greetingTitle: string;
}

export interface ChristmasTreeState {
  stateRev: number;
  updatedAt: number;
  mode: "tree" | "river" | "hearth";
  zoom: number;
  settings: ChristmasTreeSettings;
  greeting: ChristmasTreeGreeting;
  photos: string[];
  snapshots: ChristmasTreeSnapshotMeta[];
}

const DEFAULT_SETTINGS: ChristmasTreeSettings = {
  dust: 1,
  snow: 1,
  gifts: 12,
  hue: 340,
  fw: 1,
  music: true,
  gestSens: 1,
};

const DEFAULT_GREETING: ChristmasTreeGreeting = {
  eyebrow: "Christmas Eve is coming",
  title: "Merry Christmas",
  sub: "圣诞夜 · 点亮冬日心愿",
  to: "亲爱的你",
  l1: "圣诞快乐",
  l2: "愿所有的美好都如约而至",
  sign: "小喵",
};

const MAX_PHOTOS = 12;
const DEFAULT_MAX_SNAPSHOTS = 12;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function normalizeHue(v: unknown, fallback = DEFAULT_SETTINGS.hue): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return ((Math.round(n) % 360) + 360) % 360;
}

function normalizeEnum<T extends number>(
  v: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  const n = typeof v === "number" ? v : Number(v);
  return (allowed as readonly number[]).includes(n) ? (n as T) : fallback;
}

function normalizeMode(
  v: unknown,
  fallback: "tree" | "river" | "hearth" = "tree",
): "tree" | "river" | "hearth" {
  return v === "tree" || v === "river" || v === "hearth" ? v : fallback;
}

function normalizeZoom(v: unknown, fallback = 1): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Number(clamp(n, 0.62, 1.9).toFixed(4));
}

function normalizeText(v: unknown, fallback: string, maxLen = 80): string {
  if (typeof v !== "string") return fallback;
  const trimmed = v.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function normalizeSettings(
  raw: unknown,
  base: ChristmasTreeSettings = DEFAULT_SETTINGS,
): ChristmasTreeSettings {
  const obj =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    dust: normalizeEnum(obj.dust, [0.6, 1, 1.5] as const, base.dust as 1),
    snow: normalizeEnum(obj.snow, [0, 1, 2] as const, base.snow as 1),
    gifts: normalizeEnum(obj.gifts, [6, 12, 20] as const, base.gifts as 12),
    hue: normalizeHue(obj.hue, base.hue),
    fw: normalizeEnum(obj.fw, [0, 1, 2] as const, base.fw as 1),
    music: typeof obj.music === "boolean" ? obj.music : base.music,
    gestSens: normalizeEnum(
      obj.gestSens,
      [0.7, 1, 1.5] as const,
      base.gestSens as 1,
    ),
  };
}

function normalizeGreeting(
  raw: unknown,
  base: ChristmasTreeGreeting = DEFAULT_GREETING,
): ChristmasTreeGreeting {
  const obj =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    eyebrow: normalizeText(obj.eyebrow, base.eyebrow, 64),
    title: normalizeText(obj.title, base.title, 48),
    sub: normalizeText(obj.sub, base.sub, 64),
    to: normalizeText(obj.to, base.to, 24),
    l1: normalizeText(obj.l1, base.l1, 36),
    l2: normalizeText(obj.l2, base.l2, 48),
    sign: normalizeText(obj.sign, base.sign, 24),
  };
}

function normalizePhotos(raw: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === "string" && item.trim().length > 0) {
      out.push(item);
      if (out.length >= MAX_PHOTOS) break;
    }
  }
  return out;
}

function normalizeSnapshots(
  raw: unknown,
  fallback: ChristmasTreeSnapshotMeta[] = [],
): ChristmasTreeSnapshotMeta[] {
  if (!Array.isArray(raw)) return [...fallback];
  const out: ChristmasTreeSnapshotMeta[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const s = item as Record<string, unknown>;
    if (typeof s.id !== "string" || typeof s.filename !== "string") continue;
    out.push({
      id: s.id,
      filename: s.filename,
      createdAt:
        typeof s.createdAt === "number" && Number.isFinite(s.createdAt)
          ? s.createdAt
          : 0,
      width:
        typeof s.width === "number" && Number.isFinite(s.width) ? s.width : 0,
      height:
        typeof s.height === "number" && Number.isFinite(s.height)
          ? s.height
          : 0,
      byteLength:
        typeof s.byteLength === "number" && Number.isFinite(s.byteLength)
          ? s.byteLength
          : 0,
      hue: normalizeHue(s.hue, DEFAULT_SETTINGS.hue),
      mode: normalizeMode(s.mode, "tree"),
      greetingTitle: normalizeText(s.greetingTitle, DEFAULT_GREETING.title, 48),
    });
  }
  return out;
}

function createDefaultState(): ChristmasTreeState {
  return {
    stateRev: 0,
    updatedAt: 0,
    mode: "tree",
    zoom: 1,
    settings: { ...DEFAULT_SETTINGS },
    greeting: { ...DEFAULT_GREETING },
    photos: [],
    snapshots: [],
  };
}

function normalizeFullState(raw: unknown): ChristmasTreeState {
  const def = createDefaultState();
  if (!raw || typeof raw !== "object") return def;
  const obj = raw as Record<string, unknown>;
  const stateRev =
    typeof obj.stateRev === "number" &&
    Number.isFinite(obj.stateRev) &&
    obj.stateRev >= 0
      ? Math.floor(obj.stateRev)
      : 0;
  const updatedAt =
    typeof obj.updatedAt === "number" &&
    Number.isFinite(obj.updatedAt) &&
    obj.updatedAt >= 0
      ? Math.floor(obj.updatedAt)
      : 0;
  return {
    stateRev,
    updatedAt,
    mode: normalizeMode(obj.mode, def.mode),
    zoom: normalizeZoom(obj.zoom, def.zoom),
    settings: normalizeSettings(obj.settings, def.settings),
    greeting: normalizeGreeting(obj.greeting, def.greeting),
    photos: normalizePhotos(obj.photos, def.photos),
    snapshots: normalizeSnapshots(obj.snapshots, def.snapshots),
  };
}

function cloneState(s: ChristmasTreeState): ChristmasTreeState {
  return {
    stateRev: s.stateRev,
    updatedAt: s.updatedAt,
    mode: s.mode,
    zoom: s.zoom,
    settings: { ...s.settings },
    greeting: { ...s.greeting },
    photos: [...s.photos],
    snapshots: s.snapshots.map((item) => ({ ...item })),
  };
}

function decodeBase64DataUrl(dataUrl: string): {
  mime: string;
  bytes: Uint8Array;
} | null {
  const match =
    /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(
      dataUrl.trim(),
    );
  if (!match) return null;
  const mime = match[1]!;
  const b64 = match[2]!.replace(/\s+/g, "");
  if (!b64) return null;
  const buf = (
    globalThis as unknown as {
      Buffer: { from(s: string, enc: string): Uint8Array };
    }
  ).Buffer.from(b64, "base64");
  if (!buf || buf.byteLength < 16) return null;
  return { mime, bytes: new Uint8Array(buf) };
}

function parsePngDimensions(
  bytes: Uint8Array,
): { width: number; height: number } | null {
  if (bytes.byteLength < 24) return null;
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] !== 0x89 ||
    bytes[1] !== 0x50 ||
    bytes[2] !== 0x4e ||
    bytes[3] !== 0x47
  ) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16, false);
  const height = view.getUint32(20, false);
  if (width <= 0 || height <= 0) return null;
  return { width, height };
}

function resolveUiDir(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  // When compiled by the host, import.meta.url is inside <workbench>/.build/<rev>/index.js
  if (
    here.includes("/.build/") ||
    here.includes("\\.build\\") ||
    here.endsWith("/.build")
  ) {
    return join(resolve(here, "..", ".."), "ui");
  }
  return join(here, "ui");
}

function openExternalUrl(
  url: string,
): Promise<{ opened: boolean; error?: string }> {
  return new Promise((resolveOpen) => {
    try {
      const env =
        (
          process as unknown as {
            env?: Record<string, string | undefined>;
          }
        ).env ?? {};
      const plat = process.platform;
      const customLauncher = (env.PENGUIN_BROWSER_LAUNCHER ?? "").trim();

      if (
        !customLauncher &&
        plat !== "darwin" &&
        plat !== "win32" &&
        !env.DISPLAY &&
        !env.WAYLAND_DISPLAY &&
        !env.MIR_SOCKET
      ) {
        resolveOpen({
          opened: false,
          error:
            "当前环境未检测到图形桌面会话 (缺少 DISPLAY / WAYLAND_DISPLAY)",
        });
        return;
      }

      const cmd =
        customLauncher ||
        (plat === "darwin" ? "open" : plat === "win32" ? "cmd" : "xdg-open");
      const args =
        !customLauncher && plat === "win32" ? ["/c", "start", "", url] : [url];

      let settled = false;
      const finish = (res: { opened: boolean; error?: string }) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolveOpen(res);
      };

      const child = spawn(cmd, args, {
        env,
        stdio: ["ignore", "ignore", "ignore"],
      });

      const timer = setTimeout(() => {
        try {
          child.kill("SIGTERM");
        } catch {
          // ignore
        }
        finish({
          opened: false,
          error: `桌面启动器 (${cmd}) 响应超时`,
        });
      }, 2500);

      child.on("error", (err: Error) => {
        finish({
          opened: false,
          error: `未找到或无法执行系统桌面启动器 (${cmd}): ${err?.message || "spawn error"}`,
        });
      });

      child.on("close", (code: number | null) => {
        if (code === 0) {
          finish({ opened: true });
        } else {
          finish({
            opened: false,
            error: `系统桌面启动器 (${cmd}) 未能打开窗口 (退出码 ${String(code)})`,
          });
        }
      });
    } catch (err) {
      resolveOpen({
        opened: false,
        error:
          err instanceof Error ? err.message : "无法调用系统桌面浏览器启动器",
      });
    }
  });
}

async function readHttpBody(req: IncomingMessage): Promise<{
  body: unknown;
  bytes?: Uint8Array;
}> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  await new Promise<void>((resolveBody, rejectBody) => {
    req.on("data", (chunk) => {
      chunks.push(chunk);
      total += chunk.byteLength;
    });
    req.on("end", () => resolveBody());
    req.on("error", rejectBody);
  });
  if (total === 0) return { body: null };
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  const text = new TextDecoder().decode(merged);
  try {
    return { body: JSON.parse(text), bytes: merged };
  } catch {
    return { body: null, bytes: merged };
  }
}

export default {
  modules: {
    Workbench: {
      create(ctx?: Partial<WorkbenchModuleCtx<{ host: WorkbenchHost }>>) {
        const host = ctx?.use?.host;
        let standaloneServer: Server | null = null;
        let standaloneUrl: string | null = null;
        let standaloneSessionToken: string | null = null;
        let standalonePromise: Promise<string> | null = null;
        let disposed = false;
        const uiDir = resolveUiDir();

        let state: ChristmasTreeState = createDefaultState();
        let stateLoaded = false;
        let writeSeq = 0;
        let snapshotSeq = 0;
        const inFlightFiles = new Set<string>();
        const memorySnapshots = new Map<string, Uint8Array>();

        // Serialized async lock to prevent concurrent Read-Modify-Write races
        let lockChain: Promise<void> = Promise.resolve();
        function withStateLock<T>(fn: () => Promise<T>): Promise<T> {
          const next = lockChain.then(fn, fn);
          lockChain = next.then(
            () => {},
            () => {},
          );
          return next;
        }

        function getDataDir(): string | null {
          try {
            const paths = host?.dataPaths?.();
            return paths?.dataDir ? paths.dataDir : null;
          } catch {
            return null;
          }
        }

        async function ensureStateLoaded(): Promise<void> {
          if (stateLoaded) return;
          stateLoaded = true;
          const dataDir = getDataDir();
          if (dataDir) {
            try {
              const raw = await readFile(join(dataDir, "state.json"));
              const parsed = JSON.parse(raw.toString("utf8"));
              state = normalizeFullState(parsed);
              return;
            } catch {
              // Fall through to host.getState()
            }
          }
          try {
            const hostState = host?.getState?.();
            if (hostState && typeof hostState === "object") {
              state = normalizeFullState(hostState);
            }
          } catch {
            // Keep default state
          }
        }

        async function persistState(): Promise<void> {
          const snapshot = cloneState(state);
          const dataDir = getDataDir();
          if (dataDir) {
            await mkdir(dataDir, { recursive: true });
            const tmpName = `.state.tmp-${process.pid}-${Date.now()}-${++writeSeq}-${randomUUID().slice(0, 6)}.json`;
            const tmpPath = join(dataDir, tmpName);
            const finalPath = join(dataDir, "state.json");
            await writeFile(tmpPath, JSON.stringify(snapshot, null, 2));
            await rename(tmpPath, finalPath);
          }
          try {
            await host?.setState?.(snapshot);
          } catch {
            // Host state persistence is optional in standalone test contexts
          }
        }

        async function pruneSnapshotsOnDisk(
          snapshotsDir: string,
          retained: ChristmasTreeSnapshotMeta[],
        ): Promise<void> {
          const keepNames = new Set(retained.map((s) => s.filename));
          let entries: string[] = [];
          try {
            entries = await readdir(snapshotsDir);
          } catch {
            return;
          }
          for (const name of entries) {
            if (name.startsWith(".tmp-")) continue;
            if (keepNames.has(name)) continue;
            if (inFlightFiles.has(name)) continue;
            try {
              await rm(join(snapshotsDir, name), { force: true });
            } catch {
              // Ignore individual file removal error
            }
          }
        }

        const handleRequest = async (
          req: WorkbenchRequest,
        ): Promise<WorkbenchResponse> => {
          if (req.path === "/health" && req.method === "GET") {
            return { body: { ok: true, app: "christmas-tree" } };
          }

          if (req.path === "/state" && req.method === "GET") {
            return withStateLock(async () => {
              await ensureStateLoaded();
              return { body: { ok: true, state: cloneState(state) } };
            });
          }

          if (
            req.path === "/state" &&
            (req.method === "PUT" || req.method === "POST")
          ) {
            return withStateLock(async () => {
              await ensureStateLoaded();
              const payload =
                req.body && typeof req.body === "object"
                  ? (req.body as Record<string, unknown>)
                  : {};

              const hasBaseRev =
                typeof payload.baseRev === "number" &&
                Number.isFinite(payload.baseRev);
              const hasReqRev =
                typeof payload.stateRev === "number" &&
                Number.isFinite(payload.stateRev);
              const reqUpdatedAt =
                typeof payload.updatedAt === "number" &&
                Number.isFinite(payload.updatedAt)
                  ? Math.floor(payload.updatedAt)
                  : undefined;

              if (hasBaseRev) {
                const baseRev = Math.floor(payload.baseRev as number);
                if (baseRev < state.stateRev) {
                  return {
                    status: 409,
                    body: {
                      ok: false,
                      conflict: true,
                      staleIgnored: true,
                      error: "stale baseRev",
                      state: cloneState(state),
                    },
                  };
                }
              }

              if (hasReqRev) {
                const reqRev = Math.floor(payload.stateRev as number);
                if (reqRev < state.stateRev) {
                  return {
                    status: 409,
                    body: {
                      ok: false,
                      conflict: true,
                      staleIgnored: true,
                      error: "stale stateRev",
                      state: cloneState(state),
                    },
                  };
                }
                if (
                  reqRev === state.stateRev &&
                  (state.stateRev > 0 || state.updatedAt > 0)
                ) {
                  // Tie-breaking on (stateRev, updatedAt): reject same-revision requests
                  // with an older or equal timestamp to prevent out-of-order field tearing.
                  if (
                    reqUpdatedAt === undefined ||
                    reqUpdatedAt <= state.updatedAt
                  ) {
                    return {
                      status: 409,
                      body: {
                        ok: false,
                        conflict: true,
                        staleIgnored: true,
                        error: "stale or duplicate updatedAt for same stateRev",
                        state: cloneState(state),
                      },
                    };
                  }
                }
              }

              if (payload.reset === true) {
                const nextRev = state.stateRev + 1;
                const nextUpdatedAt = Math.max(
                  state.updatedAt + 1,
                  reqUpdatedAt ?? Date.now(),
                );
                const preservedSnapshots = state.snapshots;
                state = {
                  ...createDefaultState(),
                  stateRev: nextRev,
                  updatedAt: nextUpdatedAt,
                  snapshots: preservedSnapshots,
                };
                await persistState();
                return { body: { ok: true, state: cloneState(state) } };
              }

              const nextMode =
                payload.mode !== undefined
                  ? normalizeMode(payload.mode, state.mode)
                  : state.mode;
              const nextZoom =
                payload.zoom !== undefined
                  ? normalizeZoom(payload.zoom, state.zoom)
                  : state.zoom;
              const nextSettings =
                payload.settings !== undefined
                  ? normalizeSettings(payload.settings, state.settings)
                  : state.settings;
              const nextGreeting =
                payload.greeting !== undefined
                  ? normalizeGreeting(payload.greeting, state.greeting)
                  : state.greeting;
              const nextPhotos =
                payload.photos !== undefined
                  ? normalizePhotos(payload.photos, state.photos)
                  : state.photos;

              const computedRev = hasReqRev
                ? Math.max(
                    state.stateRev +
                      (Math.floor(payload.stateRev as number) === state.stateRev
                        ? 0
                        : 0),
                    Math.floor(payload.stateRev as number),
                  )
                : state.stateRev + 1;
              const nextRev =
                hasReqRev &&
                Math.floor(payload.stateRev as number) >= state.stateRev
                  ? Math.floor(payload.stateRev as number) === 0
                    ? state.stateRev + 1
                    : Math.floor(payload.stateRev as number)
                  : computedRev;
              const nextUpdatedAt =
                reqUpdatedAt !== undefined
                  ? hasReqRev
                    ? reqUpdatedAt
                    : Math.max(state.updatedAt + 1, reqUpdatedAt)
                  : Math.max(state.updatedAt + 1, Date.now());

              state = {
                stateRev: nextRev,
                updatedAt: nextUpdatedAt,
                mode: nextMode,
                zoom: nextZoom,
                settings: nextSettings,
                greeting: nextGreeting,
                photos: nextPhotos,
                snapshots: state.snapshots,
              };
              await persistState();
              return { body: { ok: true, state: cloneState(state) } };
            });
          }

          if (req.path === "/snapshots" && req.method === "GET") {
            return withStateLock(async () => {
              await ensureStateLoaded();
              return {
                body: {
                  ok: true,
                  snapshots: state.snapshots.map((s) => ({ ...s })),
                },
              };
            });
          }

          if (req.path === "/snapshots" && req.method === "POST") {
            const payload =
              req.body && typeof req.body === "object"
                ? (req.body as Record<string, unknown>)
                : {};
            const dataUrl =
              typeof payload.dataUrl === "string" ? payload.dataUrl : "";
            const decoded = decodeBase64DataUrl(dataUrl);
            if (!decoded || decoded.bytes.byteLength < 32) {
              return {
                status: 400,
                body: {
                  ok: false,
                  error: "invalid or empty snapshot image dataUrl",
                },
              };
            }
            const pngDims = parsePngDimensions(decoded.bytes);
            if (decoded.mime === "image/png" && !pngDims) {
              return {
                status: 400,
                body: {
                  ok: false,
                  error: "invalid PNG header in snapshot dataUrl",
                },
              };
            }

            const now = Date.now();
            const seq = ++snapshotSeq;
            const uid = randomUUID().slice(0, 8);
            const id = `snap-${now}-${seq}-${uid}`;
            const ext = decoded.mime === "image/jpeg" ? "jpg" : "png";
            const filename = `${id}.${ext}`;
            const tmpFilename = `.tmp-${id}.${ext}`;

            const width =
              pngDims?.width ??
              (typeof payload.width === "number" && payload.width > 0
                ? Math.round(payload.width)
                : 0);
            const height =
              pngDims?.height ??
              (typeof payload.height === "number" && payload.height > 0
                ? Math.round(payload.height)
                : 0);
            const maxSnapshots =
              typeof payload.maxSnapshots === "number" &&
              Number.isFinite(payload.maxSnapshots)
                ? clamp(Math.floor(payload.maxSnapshots), 1, 50)
                : DEFAULT_MAX_SNAPSHOTS;

            // Mark file as in-flight BEFORE writing to disk so concurrent prune() never deletes it
            inFlightFiles.add(filename);
            inFlightFiles.add(tmpFilename);
            try {
              const dataDir = getDataDir();
              const snapshotsDir = dataDir ? join(dataDir, "snapshots") : null;
              if (snapshotsDir) {
                await mkdir(snapshotsDir, { recursive: true });
                const tmpPath = join(snapshotsDir, tmpFilename);
                const finalPath = join(snapshotsDir, filename);
                await writeFile(tmpPath, decoded.bytes);
                await rename(tmpPath, finalPath);
              } else {
                memorySnapshots.set(filename, decoded.bytes);
              }

              return await withStateLock(async () => {
                await ensureStateLoaded();
                const meta: ChristmasTreeSnapshotMeta = {
                  id,
                  filename,
                  createdAt: now,
                  width,
                  height,
                  byteLength: decoded.bytes.byteLength,
                  hue: normalizeHue(payload.hue, state.settings.hue),
                  mode: normalizeMode(payload.mode, state.mode),
                  greetingTitle: normalizeText(
                    payload.greetingTitle,
                    state.greeting.title,
                    48,
                  ),
                };
                const updatedList = [meta, ...state.snapshots];
                const retained = updatedList.slice(0, maxSnapshots);
                const evicted = updatedList.slice(maxSnapshots);
                state = {
                  ...state,
                  snapshots: retained,
                };
                for (const old of evicted) {
                  if (!inFlightFiles.has(old.filename)) {
                    memorySnapshots.delete(old.filename);
                  }
                }
                if (snapshotsDir) {
                  await pruneSnapshotsOnDisk(snapshotsDir, retained);
                }
                await persistState();
                return {
                  body: {
                    ok: true,
                    snapshot: { ...meta },
                    snapshots: state.snapshots.map((s) => ({ ...s })),
                  },
                };
              });
            } finally {
              inFlightFiles.delete(filename);
              inFlightFiles.delete(tmpFilename);
            }
          }

          if (req.path.startsWith("/snapshots/") && req.method === "GET") {
            const id = decodeURIComponent(req.path.slice("/snapshots/".length));
            return withStateLock(async () => {
              await ensureStateLoaded();
              const meta = state.snapshots.find(
                (s) => s.id === id || s.filename === id,
              );
              if (!meta) {
                return {
                  status: 404,
                  body: { ok: false, error: "snapshot not found" },
                };
              }
              const dataDir = getDataDir();
              if (dataDir) {
                try {
                  const bytes = await readFile(
                    join(dataDir, "snapshots", meta.filename),
                  );
                  return {
                    headers: {
                      "content-type": meta.filename.endsWith(".jpg")
                        ? "image/jpeg"
                        : "image/png",
                      "cache-control": "no-store",
                    },
                    bytes: new Uint8Array(bytes),
                  };
                } catch {
                  return {
                    status: 404,
                    body: { ok: false, error: "snapshot file missing" },
                  };
                }
              }
              const mem = memorySnapshots.get(meta.filename);
              if (!mem) {
                return {
                  status: 404,
                  body: { ok: false, error: "snapshot file missing" },
                };
              }
              return {
                headers: {
                  "content-type": meta.filename.endsWith(".jpg")
                    ? "image/jpeg"
                    : "image/png",
                  "cache-control": "no-store",
                },
                bytes: mem,
              };
            });
          }

          if (req.path.startsWith("/snapshots/") && req.method === "DELETE") {
            const id = decodeURIComponent(req.path.slice("/snapshots/".length));
            return withStateLock(async () => {
              await ensureStateLoaded();
              const idx = state.snapshots.findIndex(
                (s) => s.id === id || s.filename === id,
              );
              if (idx < 0) {
                return {
                  status: 404,
                  body: { ok: false, error: "snapshot not found" },
                };
              }
              const [removed] = state.snapshots.splice(idx, 1);
              state = {
                ...state,
                snapshots: [...state.snapshots],
              };
              if (removed && !inFlightFiles.has(removed.filename)) {
                memorySnapshots.delete(removed.filename);
                const dataDir = getDataDir();
                if (dataDir) {
                  try {
                    await rm(join(dataDir, "snapshots", removed.filename), {
                      force: true,
                    });
                  } catch {
                    // Ignore missing file
                  }
                }
              }
              await persistState();
              return {
                body: {
                  ok: true,
                  snapshots: state.snapshots.map((s) => ({ ...s })),
                },
              };
            });
          }

          if (req.path === "/open-browser" && req.method === "POST") {
            try {
              const url = await ensureStandaloneServer();
              const launchRes = await openExternalUrl(url);
              return {
                body: {
                  ok: true,
                  url,
                  opened: launchRes.opened,
                  ...(launchRes.error ? { error: launchRes.error } : {}),
                },
              };
            } catch (err) {
              return {
                status: 500,
                body: {
                  ok: false,
                  error:
                    err instanceof Error
                      ? err.message
                      : "failed to start standalone server",
                },
              };
            }
          }

          return {
            status: 404,
            body: { error: "no such route: " + req.path },
          };
        };

        const safeTokenEquals = (
          candidate: string,
          expected: string,
        ): boolean => {
          if (!candidate || !expected || candidate.length !== expected.length) {
            return false;
          }
          let diff = 0;
          for (let i = 0; i < expected.length; i++) {
            diff |= candidate.charCodeAt(i) ^ expected.charCodeAt(i);
          }
          return diff === 0;
        };

        const parseSessionTokenFromQuery = (rawQuery: string): string => {
          if (!rawQuery) return "";
          for (const part of rawQuery.split("&")) {
            const eqIdx = part.indexOf("=");
            if (eqIdx <= 0) continue;
            try {
              const k = decodeURIComponent(part.slice(0, eqIdx).trim());
              if (k === "session" || k === "token") {
                return decodeURIComponent(part.slice(eqIdx + 1).trim());
              }
            } catch {
              continue;
            }
          }
          return "";
        };

        const parseSessionTokenFromCookies = (cookieHeader: string): string => {
          if (!cookieHeader) return "";
          for (const part of cookieHeader.split(";")) {
            const eqIdx = part.indexOf("=");
            if (eqIdx <= 0) continue;
            const k = part.slice(0, eqIdx).trim();
            if (k === "xm_standalone_session") {
              try {
                return decodeURIComponent(part.slice(eqIdx + 1).trim());
              } catch {
                continue;
              }
            }
          }
          return "";
        };

        const hasValidStandaloneSession = (
          req: IncomingMessage,
          rawQuery: string,
        ): boolean => {
          if (!standaloneSessionToken) return false;
          const queryTok = parseSessionTokenFromQuery(rawQuery);
          if (safeTokenEquals(queryTok, standaloneSessionToken)) return true;

          const headers =
            (
              req as unknown as {
                headers?: Record<string, string | string[] | undefined>;
              }
            ).headers || {};
          const rawHeaderTok = headers["x-standalone-session"];
          const headerTok = Array.isArray(rawHeaderTok)
            ? rawHeaderTok[0]
            : rawHeaderTok;
          if (
            headerTok &&
            safeTokenEquals(headerTok.trim(), standaloneSessionToken)
          ) {
            return true;
          }

          const rawAuth = headers["authorization"];
          const authVal = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
          if (authVal && authVal.startsWith("Bearer ")) {
            const bearerTok = authVal.slice(7).trim();
            if (safeTokenEquals(bearerTok, standaloneSessionToken)) return true;
          }

          const rawCookie = headers["cookie"];
          const cookieStr = Array.isArray(rawCookie)
            ? rawCookie.join("; ")
            : rawCookie || "";
          const cookieTok = parseSessionTokenFromCookies(cookieStr);
          if (safeTokenEquals(cookieTok, standaloneSessionToken)) return true;

          return false;
        };

        const ensureStandaloneServer = async (): Promise<string> => {
          if (disposed) {
            throw new Error("workbench has been disposed");
          }
          if (standaloneServer && standaloneUrl) return standaloneUrl;
          if (standalonePromise) return standalonePromise;

          standalonePromise = (async () => {
            const sessionToken = `${randomUUID()}-${randomUUID()}`;
            standaloneSessionToken = sessionToken;

            const srv = createServer((req, res) => {
              const fullReqUrl = req.url || "/";
              const qSplitIdx = fullReqUrl.indexOf("?");
              const rawUrl =
                (qSplitIdx >= 0
                  ? fullReqUrl.slice(0, qSplitIdx)
                  : fullReqUrl) || "/";
              const rawQuery =
                qSplitIdx >= 0 ? fullReqUrl.slice(qSplitIdx + 1) : "";

              if (rawUrl.startsWith("/api/")) {
                if (!hasValidStandaloneSession(req, rawQuery)) {
                  res.writeHead(401, {
                    "content-type": "application/json; charset=utf-8",
                    "cache-control": "no-store",
                  });
                  res.end(
                    JSON.stringify({
                      ok: false,
                      error: "unauthorized standalone session",
                    }),
                  );
                  return;
                }
                const apiPath = rawUrl.slice(4) || "/";
                void readHttpBody(req).then(
                  async ({ body, bytes }) => {
                    const wbRes = await handleRequest({
                      method: req.method || "GET",
                      path: apiPath,
                      query: {},
                      headers: {},
                      body,
                      bytes,
                    });
                    const status = wbRes.status ?? 200;
                    const headers: Record<string, string> = {
                      "cache-control": "no-store",
                      ...(wbRes.headers || {}),
                    };
                    if (wbRes.bytes) {
                      res.writeHead(status, headers);
                      res.end(wbRes.bytes);
                    } else {
                      if (!headers["content-type"]) {
                        headers["content-type"] =
                          "application/json; charset=utf-8";
                      }
                      res.writeHead(status, headers);
                      res.end(
                        typeof wbRes.body === "string"
                          ? wbRes.body
                          : JSON.stringify(wbRes.body ?? {}),
                      );
                    }
                  },
                  () => {
                    res.writeHead(500, {
                      "content-type": "application/json; charset=utf-8",
                    });
                    res.end(JSON.stringify({ ok: false, error: "read error" }));
                  },
                );
                return;
              }

              if (
                rawUrl !== "/" &&
                rawUrl !== "/index.html" &&
                rawUrl !== "/classic.html" &&
                rawUrl !== "/icon.svg"
              ) {
                res.writeHead(404, { "content-type": "text/plain" });
                res.end("Not found");
                return;
              }
              if (
                rawUrl !== "/icon.svg" &&
                !hasValidStandaloneSession(req, rawQuery)
              ) {
                res.writeHead(401, {
                  "content-type": "text/plain; charset=utf-8",
                  "cache-control": "no-store",
                });
                res.end("Unauthorized standalone session");
                return;
              }
              const fileName =
                rawUrl === "/classic.html"
                  ? "classic.html"
                  : rawUrl === "/icon.svg"
                    ? "icon.svg"
                    : "index.html";
              const contentType = fileName.endsWith(".svg")
                ? "image/svg+xml"
                : "text/html; charset=utf-8";
              void readFile(join(uiDir, fileName)).then(
                (bytes) => {
                  const respHeaders: Record<string, string> = {
                    "content-type": contentType,
                    "cache-control": "no-store",
                  };
                  if (fileName.endsWith(".html") && standaloneSessionToken) {
                    respHeaders["set-cookie"] =
                      `xm_standalone_session=${encodeURIComponent(standaloneSessionToken)}; HttpOnly; SameSite=Strict; Path=/`;
                  }
                  res.writeHead(200, respHeaders);
                  res.end(bytes);
                },
                () => {
                  res.writeHead(404, { "content-type": "text/plain" });
                  res.end("Not found");
                },
              );
            });

            try {
              await new Promise<void>((resolveListen, rejectListen) => {
                srv.on("error", rejectListen);
                srv.listen(0, "127.0.0.1", () => resolveListen());
              });
              if (disposed) {
                srv.close();
                throw new Error("workbench disposed while server was starting");
              }
              const addr = srv.address();
              const port = typeof addr === "object" && addr ? addr.port : 0;
              standaloneServer = srv;
              standaloneUrl = `http://127.0.0.1:${port}/?session=${sessionToken}`;
              return standaloneUrl;
            } finally {
              standalonePromise = null;
            }
          })();

          return standalonePromise;
        };

        ctx?.effect?.(() => {
          disposed = true;
          standalonePromise = null;
          standaloneSessionToken = null;
          if (standaloneServer) {
            standaloneServer.close();
            standaloneServer = null;
            standaloneUrl = null;
          }
        });

        return {
          api: {
            main: {
              handle: handleRequest,
            },
          },
        };
      },
    },
  },
} satisfies WorkbenchPackage;
