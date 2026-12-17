import { execFile, spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import type {
  WorkbenchHost,
  WorkbenchModuleCtx,
  WorkbenchPackage,
  WorkbenchRequest,
  WorkbenchResponse,
  WorkbenchRootModule,
} from "@prismshadow/penguin-server/plugin";

const execFileAsync = promisify(execFile);

export interface MousePoint {
  t: number;
  epochMs?: number;
  x: number;
  y: number;
  rawX?: number;
  rawY?: number;
  relX?: number;
  relY?: number;
  screenW?: number;
  screenH?: number;
  scaleFactor?: number;
  inBounds?: boolean;
  type: "move" | "down" | "up";
  button: number;
}

export interface TrackerTargetOptions {
  mode?: "display" | "window" | "area" | "device";
  displayId?: number | string;
  windowId?: number | string;
  windowName?: string;
  bounds?: {
    x: number;
    y: number;
    width: number;
    height: number;
    scaleFactor?: number;
  } | null;
  includeOutOfBounds?: boolean;
}

export interface TrackerProcessHooks {
  ensureBinary?: (cacheDir: string) => Promise<string | null>;
  spawnProcess?: (binPath: string, args: string[]) => ChildProcess;
}

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const SWIFT_SOURCE_CANDIDATES = [
  path.resolve(MODULE_DIR, "native/mouse_tracker.swift"),
  path.resolve(MODULE_DIR, "../../native/mouse_tracker.swift"),
];

export function findTrackerSwiftSource(): string | null {
  for (const candidate of SWIFT_SOURCE_CANDIDATES) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

let compilePromise: Promise<string | null> | null = null;

export async function ensureTrackerBinary(
  cacheDir: string,
): Promise<string | null> {
  if (process.platform !== "darwin") return null;
  const swiftSource = findTrackerSwiftSource();
  if (!swiftSource) return null;

  const binDir = path.join(cacheDir, "bin");
  const binPath = path.join(binDir, "mouse_tracker");

  if (existsSync(binPath)) {
    try {
      const [srcStat, binStat] = await Promise.all([
        stat(swiftSource),
        stat(binPath),
      ]);
      if (binStat.mtimeMs >= srcStat.mtimeMs) {
        return binPath;
      }
    } catch {
      // Fall through to recompile
    }
  }

  if (compilePromise) {
    return compilePromise;
  }

  compilePromise = (async () => {
    try {
      await mkdir(binDir, { recursive: true });
      await execFileAsync("swiftc", [swiftSource, "-o", binPath, "-O"]);
      return existsSync(binPath) ? binPath : null;
    } finally {
      compilePromise = null;
    }
  })();

  return compilePromise;
}

export function buildTrackerCliArgs(options?: TrackerTargetOptions): string[] {
  const args: string[] = [];
  if (!options) return args;

  if (
    options.displayId !== undefined &&
    options.displayId !== null &&
    String(options.displayId).trim() !== ""
  ) {
    args.push("--display-id", String(options.displayId).trim());
  }
  if (
    options.windowId !== undefined &&
    options.windowId !== null &&
    String(options.windowId).trim() !== ""
  ) {
    args.push("--window-id", String(options.windowId).trim());
  } else if (options.windowName && options.windowName.trim() !== "") {
    args.push("--window-name", options.windowName.trim());
  }
  if (
    options.bounds &&
    Number.isFinite(options.bounds.width) &&
    Number.isFinite(options.bounds.height) &&
    options.bounds.width > 10 &&
    options.bounds.height > 10
  ) {
    args.push(
      "--bounds-x",
      String(options.bounds.x),
      "--bounds-y",
      String(options.bounds.y),
      "--bounds-w",
      String(options.bounds.width),
      "--bounds-h",
      String(options.bounds.height),
    );
  }
  if (options.includeOutOfBounds) {
    args.push("--include-out-of-bounds");
  }
  return args;
}

// Track active cleanup callbacks per cacheDir so reloading a workbench in the same server process
// immediately terminates any previous instance's tracker child process!
const activeInstanceDisposers = new Map<string, () => Promise<void>>();

export function createWorkbenchModule(
  hooks?: TrackerProcessHooks,
): WorkbenchRootModule {
  return {
    create(ctx: WorkbenchModuleCtx<{ host: WorkbenchHost }>) {
      const host = ctx.use.host;
      const { cacheDir } = host.dataPaths();

      // Clean up any orphaned tracker from an earlier workbench reload on the same cacheDir
      const prevDispose = activeInstanceDisposers.get(cacheDir);
      if (prevDispose) {
        void prevDispose().catch(() => {});
      }

      let trackerProc: ChildProcess | null = null;
      let recordedEvents: MousePoint[] = [];
      let trackerStartEpochMs: number | undefined;
      let trackerTarget: Record<string, unknown> | undefined;
      let lastTrackerError: string | null = null;

      // Strict serialization queue (mutex) for all start/stop/dispose operations
      let lifecycleQueue: Promise<unknown> = Promise.resolve();
      const enqueueLifecycle = <T>(fn: () => Promise<T>): Promise<T> => {
        const next = lifecycleQueue.then(fn, fn);
        lifecycleQueue = next.then(
          () => undefined,
          () => undefined,
        );
        return next;
      };

      const stopTrackerInternal = async (): Promise<{
        events: MousePoint[];
        trackerStartEpochMs?: number;
        target?: Record<string, unknown>;
        error?: string | null;
      }> => {
        const proc = trackerProc;
        trackerProc = null;

        if (proc) {
          await new Promise<void>((resolve) => {
            let settled = false;
            const finish = () => {
              if (settled) return;
              settled = true;
              clearTimeout(killTimer);
              resolve();
            };

            proc.once("close", finish);
            proc.once("exit", finish);
            proc.once("error", finish);

            try {
              if (proc.exitCode !== null || proc.killed) {
                finish();
                return;
              }
              proc.kill("SIGTERM");
            } catch {
              finish();
              return;
            }

            const killTimer = setTimeout(() => {
              try {
                proc.kill("SIGKILL");
              } catch {
                // ignore
              }
              finish();
            }, 350);
          });
        }

        const snapshot = [...recordedEvents];
        return {
          events: snapshot,
          trackerStartEpochMs,
          target: trackerTarget,
          error: lastTrackerError,
        };
      };

      const startTrackerInternal = async (
        options?: TrackerTargetOptions,
      ): Promise<WorkbenchResponse> => {
        await stopTrackerInternal();
        recordedEvents = [];
        trackerStartEpochMs = undefined;
        trackerTarget = undefined;
        lastTrackerError = null;

        try {
          const resolveBin = hooks?.ensureBinary ?? ensureTrackerBinary;
          const bin = await resolveBin(cacheDir);
          if (!bin) {
            return {
              status: 404,
              body: {
                ok: false,
                error:
                  "Native mouse_tracker is unavailable on this platform or swiftc is missing",
              },
            };
          }

          const cliArgs = buildTrackerCliArgs(options);
          const spawnFn =
            hooks?.spawnProcess ??
            ((b: string, a: string[]): ChildProcess =>
              spawn(b, a, {
                stdio: ["ignore", "pipe", "pipe"],
              }) as unknown as ChildProcess);

          const proc = spawnFn(bin, cliArgs);
          trackerProc = proc;

          let buffer = "";
          let stderrBuffer = "";

          const readyResult = await new Promise<{
            ok: boolean;
            error?: string;
            epochMs?: number;
            target?: Record<string, unknown>;
          }>((resolve) => {
            let handshakeDone = false;
            const timeout = setTimeout(() => {
              if (handshakeDone) return;
              handshakeDone = true;
              resolve({
                ok: false,
                error:
                  stderrBuffer.trim() ||
                  "Native mouse_tracker timed out waiting for ready handshake",
              });
            }, 2500);

            const failHandshake = (msg: string) => {
              if (handshakeDone) return;
              handshakeDone = true;
              clearTimeout(timeout);
              resolve({ ok: false, error: msg });
            };

            proc.once("error", (err) => {
              lastTrackerError = err.message;
              if (trackerProc === proc) trackerProc = null;
              failHandshake(`Failed to spawn mouse_tracker: ${err.message}`);
            });

            proc.once("exit", (code, signal) => {
              if (trackerProc === proc) trackerProc = null;
              if (!handshakeDone) {
                failHandshake(
                  stderrBuffer.trim() ||
                    `mouse_tracker exited prematurely (code=${code}, signal=${signal})`,
                );
              }
            });

            proc.stderr?.on("data", (chunk: Buffer) => {
              stderrBuffer += chunk.toString("utf8");
            });

            proc.stdout?.on("data", (chunk: Buffer) => {
              buffer += chunk.toString("utf8");
              const lines = buffer.split("\n");
              buffer = lines.pop() ?? "";
              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) continue;
                try {
                  const parsed = JSON.parse(trimmed) as Record<string, unknown>;
                  if (parsed.type === "ready") {
                    const ep =
                      typeof parsed.epochMs === "number"
                        ? parsed.epochMs
                        : Date.now();
                    const tgt =
                      typeof parsed.target === "object" && parsed.target
                        ? (parsed.target as Record<string, unknown>)
                        : undefined;
                    trackerStartEpochMs = ep;
                    trackerTarget = tgt;
                    if (!handshakeDone) {
                      handshakeDone = true;
                      clearTimeout(timeout);
                      resolve({ ok: true, epochMs: ep, target: tgt });
                    }
                  } else if (
                    parsed.type === "move" ||
                    parsed.type === "down" ||
                    parsed.type === "up"
                  ) {
                    recordedEvents.push(parsed as unknown as MousePoint);
                  }
                } catch {
                  // ignore malformed JSON line
                }
              }
            });
          });

          if (!readyResult.ok) {
            await stopTrackerInternal();
            return {
              status: 500,
              body: {
                ok: false,
                error:
                  readyResult.error || "Failed to initialize mouse_tracker",
              },
            };
          }

          return {
            body: {
              ok: true,
              trackerStartEpochMs: readyResult.epochMs ?? Date.now(),
              target: readyResult.target,
            },
          };
        } catch (err) {
          await stopTrackerInternal();
          return {
            status: 500,
            body: {
              ok: false,
              error:
                err instanceof Error ? err.message : "Failed to start tracker",
            },
          };
        }
      };

      const disposeInstance = async () => {
        await enqueueLifecycle(async () => {
          await stopTrackerInternal();
        });
      };

      activeInstanceDisposers.set(cacheDir, disposeInstance);
      if (typeof ctx.effect === "function") {
        ctx.effect(() => {
          void disposeInstance();
        });
      }

      return {
        dispose: disposeInstance,
        api: {
          main: {
            async handle(req: WorkbenchRequest): Promise<WorkbenchResponse> {
              if (req.path === "/info" && req.method === "GET") {
                const swiftSource = findTrackerSwiftSource();
                const desktopAppPath = "/Applications/Screen Studio Clone.app";
                return {
                  body: {
                    ok: true,
                    hasNativeTracker:
                      process.platform === "darwin" && Boolean(swiftSource),
                    desktopAppInstalled:
                      process.platform === "darwin" &&
                      existsSync(desktopAppPath),
                    capabilities: {
                      nativeCursorTracker:
                        process.platform === "darwin" && Boolean(swiftSource),
                      floatingDesktopHud: false, // Workbench runs in browser/iframe; floating HUD requires Electron studioAPI or launching the standalone desktop app
                      standaloneDesktopAppAvailable:
                        process.platform === "darwin" &&
                        existsSync(desktopAppPath),
                    },
                  },
                };
              }

              // Serialized start of on-demand native macOS global mouse & click tracker
              if (req.path === "/tracker/start" && req.method === "POST") {
                const options =
                  req.body && typeof req.body === "object"
                    ? (req.body as TrackerTargetOptions)
                    : undefined;
                return enqueueLifecycle(() => startTrackerInternal(options));
              }

              // Serialized stop of native mouse tracker and drain of captured events
              if (req.path === "/tracker/stop" && req.method === "POST") {
                return enqueueLifecycle(async () => {
                  const stopped = await stopTrackerInternal();
                  return {
                    body: {
                      ok: true,
                      trackerStartEpochMs: stopped.trackerStartEpochMs,
                      target: stopped.target,
                      events: stopped.events,
                    },
                  };
                });
              }

              // Launch the standalone macOS desktop app if installed
              if (req.path === "/launch-desktop" && req.method === "POST") {
                const desktopAppPath = "/Applications/Screen Studio Clone.app";
                if (
                  process.platform !== "darwin" ||
                  !existsSync(desktopAppPath)
                ) {
                  return {
                    status: 404,
                    body: {
                      ok: false,
                      error:
                        "独立桌面版 Screen Studio Clone.app 未安装，请直接使用当前工作台内建录屏功能",
                    },
                  };
                }
                try {
                  const child = spawn("open", [desktopAppPath], {
                    detached: true,
                    stdio: "ignore",
                  } as never) as unknown as ChildProcess;
                  child.unref();
                  return { body: { ok: true } };
                } catch (err) {
                  return {
                    status: 500,
                    body: {
                      ok: false,
                      error:
                        err instanceof Error
                          ? err.message
                          : "Failed to launch desktop app",
                    },
                  };
                }
              }

              // Save exported video bytes to workbench cacheDir with unique name & exclusive creation (`wx`),
              // so concurrent same-millisecond exports never collide or overwrite each other!
              if (req.path === "/export" && req.method === "POST") {
                const ext = req.query.ext === "mp4" ? "mp4" : "webm";
                const bytes = req.bytes;
                if (!bytes || bytes.byteLength === 0) {
                  return {
                    status: 400,
                    body: { error: "Empty video payload" },
                  };
                }
                const exportDir = path.join(cacheDir, "exports");
                await mkdir(exportDir, { recursive: true });

                let fileName = "";
                for (let attempt = 0; attempt < 8; attempt++) {
                  const uniqueSuffix = randomUUID()
                    .replace(/-/g, "")
                    .slice(0, 12);
                  const candidateName = `ScreenStudio-${Date.now()}-${uniqueSuffix}.${ext}`;
                  const candidatePath = path.join(exportDir, candidateName);
                  try {
                    await writeFile(candidatePath, bytes, { flag: "wx" });
                    fileName = candidateName;
                    break;
                  } catch (err: any) {
                    if (err?.code === "EEXIST") continue;
                    throw err;
                  }
                }

                if (!fileName) {
                  return {
                    status: 500,
                    body: { error: "Failed to allocate unique export file" },
                  };
                }

                return {
                  body: {
                    ok: true,
                    fileName,
                    downloadUrl: `../api/export/${encodeURIComponent(fileName)}`,
                  },
                };
              }

              if (req.path.startsWith("/export/") && req.method === "GET") {
                const rawName = decodeURIComponent(
                  req.path.slice("/export/".length),
                );
                if (
                  !/^ScreenStudio-\d+(?:-[0-9a-f]{8,32})?\.(mp4|webm)$/i.test(
                    rawName,
                  )
                ) {
                  return {
                    status: 400,
                    body: { error: "Invalid export file name" },
                  };
                }
                const filePath = path.join(cacheDir, "exports", rawName);
                if (!existsSync(filePath)) {
                  return {
                    status: 404,
                    body: { error: "Export not found" },
                  };
                }
                const data = await readFile(filePath);
                const mime = rawName.endsWith(".mp4")
                  ? "video/mp4"
                  : "video/webm";
                return {
                  headers: {
                    "content-type": mime,
                    "content-disposition": `attachment; filename="${rawName}"`,
                  },
                  bytes: new Uint8Array(data),
                };
              }

              return { status: 404, body: { error: "no such route" } };
            },
          },
        },
      };
    },
  };
}

export default {
  modules: {
    Workbench: createWorkbenchModule(),
  },
} satisfies WorkbenchPackage;
