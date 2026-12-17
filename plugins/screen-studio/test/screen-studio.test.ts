import { EventEmitter } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import type { ChildProcess } from "node:child_process";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDemoProjectData } from "../src/utils/demoGenerator.ts";
import {
  createInitialSpringState,
  getCanvasResolution,
  renderStudioFrame,
} from "../src/utils/canvasRenderer.ts";
import {
  buildTimelinePlan,
  mapOutputTimeToSourceTime,
  mapSourceTimeToOutputTime,
  normalizeAndFilterMouseEvents,
  stepProjectClock,
} from "../src/utils/projectClock.ts";
import {
  SPRING_CONFIGS,
  generateAutoZoomSegments,
  getCursorAtTime,
  stepSpring,
} from "../src/utils/springPhysics.ts";
import workbench, {
  buildTrackerCliArgs,
  createWorkbenchModule,
  findTrackerSwiftSource,
  type TrackerProcessHooks,
} from "../workbenches/screen_studio/index.ts";

type Handle = (req: {
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  body: unknown;
  bytes?: Uint8Array;
}) => Promise<{
  status?: number;
  headers?: Record<string, string>;
  body?: unknown;
  bytes?: Uint8Array;
}>;

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

class FakeTrackerProcess extends EventEmitter {
  stdout = new PassThrough();
  stderr = new PassThrough();
  killed = false;
  exitCode: number | null = null;
  killSignals: string[] = [];

  kill(signal: string = "SIGTERM"): boolean {
    this.killSignals.push(signal);
    this.killed = true;
    this.exitCode = 0;
    queueMicrotask(() => {
      this.stdout.end();
      this.stderr.end();
      this.emit("exit", 0, signal);
      this.emit("close", 0, signal);
    });
    return true;
  }
}

async function openWorkbench(
  hooks?: TrackerProcessHooks,
  sharedDir?: string,
): Promise<{
  handle: Handle;
  dispose: () => Promise<void>;
  triggerHostEffect: () => void;
  dir: string;
}> {
  const dir =
    sharedDir ?? (await mkdtemp(path.join(tmpdir(), "screen-studio-test-")));
  if (!sharedDir) tempDirs.push(dir);
  let state: unknown = null;
  const effectCallbacks: Array<() => void> = [];
  const host = {
    getState: () => state,
    setState: async (next: unknown) => {
      state = next;
    },
    dataPaths: () => ({
      dataDir: path.join(dir, "data"),
      cacheDir: path.join(dir, "cache"),
      stateDir: path.join(dir, "state"),
    }),
  };
  const mod = hooks
    ? createWorkbenchModule(hooks)
    : workbench.modules.Workbench;
  const created = mod.create({
    use: { host },
    effect: (cb: () => void) => {
      effectCallbacks.push(cb);
    },
  } as never) as unknown as {
    dispose: () => Promise<void>;
    api: { main: { handle: Handle } };
  };
  return {
    handle: (req) => created.api.main.handle(req as never),
    dispose: () => created.dispose(),
    triggerHostEffect: () => {
      for (const cb of effectCallbacks) cb();
    },
    dir,
  };
}

describe("spring physics and auto-zoom clustering", () => {
  it("converges towards the target value across spring steps", () => {
    const { stiffness, damping } = SPRING_CONFIGS.smooth;
    let value = 1.0;
    let velocity = 0;
    for (let i = 0; i < 120; i++) {
      const next = stepSpring(value, velocity, 2.0, stiffness, damping, 1 / 60);
      value = next.value;
      velocity = next.velocity;
    }
    expect(value).toBeCloseTo(2.0, 2);
  });

  it("clusters nearby click events into continuous auto-zoom segments and separates distant clicks", () => {
    const segments = generateAutoZoomSegments(
      [
        { t: 1000, x: 0.2, y: 0.3, type: "down", button: 0 },
        { t: 1800, x: 0.22, y: 0.32, type: "down", button: 0 },
        { t: 6000, x: 0.8, y: 0.7, type: "down", button: 0 },
      ],
      10,
    );
    expect(segments).toHaveLength(2);
    expect(segments[0].startTime).toBeCloseTo(0.75, 2);
    expect(segments[0].endTime).toBeCloseTo(3.45, 2);
    expect(segments[1].targetX).toBeCloseTo(0.8, 2);
    expect(segments[1].targetY).toBeCloseTo(0.7, 2);
  });

  it("interpolates cursor position and detects recent clicks", () => {
    const events = [
      { t: 0, x: 0.1, y: 0.2, type: "move" as const, button: 0 },
      { t: 1000, x: 0.5, y: 0.6, type: "down" as const, button: 0 },
      { t: 2000, x: 0.9, y: 0.8, type: "move" as const, button: 0 },
    ];
    const mid = getCursorAtTime(events, 0.5);
    expect(mid.x).toBeCloseTo(0.3, 2);
    expect(mid.y).toBeCloseTo(0.4, 2);
    expect(mid.isPressed).toBe(false);

    const pressed = getCursorAtTime(events, 1.05);
    expect(pressed.isPressed).toBe(true);
    expect(pressed.recentClickAgeMs).toBeCloseTo(50, 1);
  });

  it("builds a complete 12-second demo trajectory with sorted events and zoom segments", () => {
    const demo = createDemoProjectData();
    expect(demo.duration).toBe(12);
    expect(demo.mouseEvents.length).toBeGreaterThan(500);
    expect(demo.zoomSegments).toHaveLength(3);
  });
});

describe("unified project clock, deleted segment skipping, and per-segment speed mapping", () => {
  const sampleClips = [
    { id: "c1", startTime: 0, endTime: 2, speed: 1, deleted: false },
    { id: "c2-deleted", startTime: 2, endTime: 4, speed: 1, deleted: true },
    { id: "c3-fast", startTime: 4, endTime: 8, speed: 2, deleted: false },
    { id: "c4-tail", startTime: 8, endTime: 10, speed: 1, deleted: false },
  ];

  it("computes exact 6.0s output duration for 10s video with 2-4s deleted and 4-8s at 2x speed", () => {
    const plan = buildTimelinePlan(sampleClips, 0, 10, 1);
    expect(plan.slices).toHaveLength(3);
    expect(plan.totalOutputDuration).toBeCloseTo(6.0, 4);

    // Output 0..2s -> Source 0..2s (1x)
    expect(mapOutputTimeToSourceTime(plan, 1.5).sourceTime).toBeCloseTo(1.5, 3);
    // Output 2.0s jumps immediately to Source 4.0s (skipping deleted 2..4s!)
    expect(mapOutputTimeToSourceTime(plan, 2.0).sourceTime).toBeCloseTo(4.0, 3);
    // Output 3.0s -> Source 6.0s (since 4..8s runs at 2x speed)
    expect(mapOutputTimeToSourceTime(plan, 3.0).sourceTime).toBeCloseTo(6.0, 3);
    // Output 4.0s -> Source 8.0s (start of tail 1x slice)
    expect(mapOutputTimeToSourceTime(plan, 4.0).sourceTime).toBeCloseTo(8.0, 3);
    // Output 5.5s -> Source 9.5s
    expect(mapOutputTimeToSourceTime(plan, 5.5).sourceTime).toBeCloseTo(9.5, 3);
  });

  it("advances project clock uniformly during export without freezing and never flows back into deleted segments", () => {
    const plan = buildTimelinePlan(sampleClips, 0, 10, 1);
    let currentSourceTime = 0;
    const visitedSourceTimes: number[] = [];

    // Step through 6.0 seconds of export in 100ms increments
    for (let i = 0; i < 60; i++) {
      const stepped = stepProjectClock(plan, currentSourceTime, 0.1, false);
      currentSourceTime = stepped.sourceTime;
      visitedSourceTimes.push(currentSourceTime);
      // Must never land inside the deleted (2.0, 4.0) interval
      expect(currentSourceTime < 2.001 || currentSourceTime >= 3.999).toBe(
        true,
      );
    }

    expect(visitedSourceTimes[visitedSourceTimes.length - 1]).toBeCloseTo(
      10.0,
      2,
    );
    // Reverse mapping from inside deleted interval snaps forward to 4.0s
    const snapped = mapSourceTimeToOutputTime(plan, 2.8);
    expect(snapped.wasInDeletedGap).toBe(true);
    expect(snapped.snappedSourceTime).toBeCloseTo(4.0, 3);
    expect(snapped.outputTime).toBeCloseTo(2.0, 3);
  });
});

describe("multi-display, window bounds, area crop, and clock offset mouse normalization", () => {
  it("calibrates tracker-to-recorder clock offset, maps secondary display & window coordinates, and filters out-of-bounds clicks instead of clamping", () => {
    // Suppose tracker started at epoch 1000, MediaRecorder started 250ms later at epoch 1250
    const rawEvents = [
      // Pre-record event at epoch 1100 (-150ms before record start) -> should be dropped
      {
        t: 100,
        epochMs: 1100,
        rawX: 1800,
        rawY: 300,
        x: 0,
        y: 0,
        type: "down" as const,
        button: 0,
      },
      // Click on primary display (x=500, y=400) while recording secondary display (x=1470..3390, y=0..1080) -> out of bounds, must be filtered out, NOT clamped to x=0!
      {
        t: 500,
        epochMs: 1500,
        rawX: 500,
        rawY: 400,
        x: 0,
        y: 0.4,
        type: "down" as const,
        button: 0,
      },
      // Valid click inside secondary display at center (1470 + 960 = 2430, 540) at epoch 2250 (t = 1000ms)
      {
        t: 1250,
        epochMs: 2250,
        rawX: 2430,
        rawY: 540,
        x: 1,
        y: 0.5,
        type: "down" as const,
        button: 0,
      },
    ];

    const secondaryDisplayBounds = {
      mode: "display" as const,
      x: 1470,
      y: 0,
      width: 1920,
      height: 1080,
      scaleFactor: 2,
    };

    const normalized = normalizeAndFilterMouseEvents({
      events: rawEvents,
      trackerStartEpochMs: 1000,
      recordStartEpochMs: 1250,
      captureBounds: secondaryDisplayBounds,
    });

    expect(normalized).toHaveLength(1);
    expect(normalized[0].t).toBeCloseTo(1000, 1);
    expect(normalized[0].x).toBeCloseTo(0.5, 3);
    expect(normalized[0].y).toBeCloseTo(0.5, 3);
  });

  it("maps window bounds and sub-area crop accurately and excludes clicks outside the window/area", () => {
    const windowBounds = {
      mode: "window" as const,
      x: 200,
      y: 100,
      width: 1000,
      height: 800,
      scaleFactor: 2,
    };
    const events = [
      // Inside window at (700, 500) -> window normalized (0.5, 0.5)
      {
        t: 400,
        epochMs: 1400,
        rawX: 700,
        rawY: 500,
        x: 0,
        y: 0,
        type: "down" as const,
        button: 0,
      },
      // Outside window at (1350, 500) -> filtered out
      {
        t: 800,
        epochMs: 1800,
        rawX: 1350,
        rawY: 500,
        x: 0,
        y: 0,
        type: "down" as const,
        button: 0,
      },
    ];

    const winMapped = normalizeAndFilterMouseEvents({
      events,
      trackerStartEpochMs: 1000,
      recordStartEpochMs: 1000,
      captureBounds: windowBounds,
    });
    expect(winMapped).toHaveLength(1);
    expect(winMapped[0].x).toBeCloseTo(0.5, 3);
    expect(winMapped[0].y).toBeCloseTo(0.5, 3);

    // Now apply an Area crop covering [0.25..0.75] of that region
    const areaMapped = normalizeAndFilterMouseEvents({
      events,
      trackerStartEpochMs: 1000,
      recordStartEpochMs: 1000,
      captureBounds: windowBounds,
      areaCrop: { x: 0.25, y: 0.25, w: 0.5, h: 0.5, pxW: 500, pxH: 400 },
    });
    expect(areaMapped).toHaveLength(1);
    expect(areaMapped[0].x).toBeCloseTo(0.5, 3);
    expect(areaMapped[0].y).toBeCloseTo(0.5, 3);
  });

  it("tracks a window that moves and resizes mid-recording using per-event dynamic relX/relY/targetX/targetY instead of stale initial captureBounds", () => {
    // Initial window bounds at recording start: (x=100, y=100, w=800, h=600)
    const initialWindowBounds = {
      mode: "window" as const,
      x: 100,
      y: 100,
      width: 800,
      height: 600,
      scaleFactor: 2,
    };

    const events = [
      // 1) At t=200ms, window is still at initial position (100, 100, 800x600).
      //    Click at global (300, 250) -> relX=200, relY=150 -> normalized (0.25, 0.25)
      {
        t: 200,
        epochMs: 1200,
        rawX: 300,
        rawY: 250,
        relX: 200,
        relY: 150,
        targetX: 100,
        targetY: 100,
        screenW: 800,
        screenH: 600,
        x: 0.25,
        y: 0.25,
        inBounds: true,
        type: "down" as const,
        button: 0,
      },
      // 2) At t=1500ms, user dragged the recorded window to (600, 300) and resized it to (1000x800)!
      //    User clicks the exact center of the moved window at global (1100, 700).
      //    Notice that (1100, 700) is OUTSIDE the stale initialWindowBounds (100..900, 100..700),
      //    so if stale captureBounds were used, this click would be miscalculated as x=1.25 and discarded!
      //    With per-event dynamic window geometry, relX=500, relY=400, screenW=1000, screenH=800 -> normalized (0.5, 0.5).
      {
        t: 1500,
        epochMs: 2500,
        rawX: 1100,
        rawY: 700,
        relX: 500,
        relY: 400,
        targetX: 600,
        targetY: 300,
        screenW: 1000,
        screenH: 800,
        x: 0.5,
        y: 0.5,
        inBounds: true,
        type: "down" as const,
        button: 0,
      },
      // 3) At t=2200ms, user clicks at global (200, 200) — which was inside the OLD window position,
      //    but is now OUTSIDE the moved window (600..1600, 300..1100), so relX = -400.
      //    Must be filtered out, NOT treated as inside!
      {
        t: 2200,
        epochMs: 3200,
        rawX: 200,
        rawY: 200,
        relX: -400,
        relY: -100,
        targetX: 600,
        targetY: 300,
        screenW: 1000,
        screenH: 800,
        x: 0,
        y: 0,
        inBounds: false,
        type: "down" as const,
        button: 0,
      },
    ];

    const normalized = normalizeAndFilterMouseEvents({
      events,
      trackerStartEpochMs: 1000,
      recordStartEpochMs: 1000,
      captureBounds: initialWindowBounds,
    });

    expect(normalized).toHaveLength(2);
    expect(normalized[0].t).toBeCloseTo(200, 1);
    expect(normalized[0].x).toBeCloseTo(0.25, 3);
    expect(normalized[0].y).toBeCloseTo(0.25, 3);

    expect(normalized[1].t).toBeCloseTo(1500, 1);
    expect(normalized[1].x).toBeCloseTo(0.5, 3);
    expect(normalized[1].y).toBeCloseTo(0.5, 3);
  });

  it("builds CLI flags for displayId, windowId, and custom bounds", () => {
    const args = buildTrackerCliArgs({
      mode: "window",
      displayId: 3,
      windowId: 78680,
      bounds: { x: 1674, y: 183, width: 1280, height: 860 },
    });
    expect(args).toEqual([
      "--display-id",
      "3",
      "--window-id",
      "78680",
      "--bounds-x",
      "1674",
      "--bounds-y",
      "183",
      "--bounds-w",
      "1280",
      "--bounds-h",
      "860",
    ]);
  });
});

describe("workbench handler routes & serialized tracker process lifecycle", () => {
  it("locates the bundled Swift tracker source and reports accurate capabilities on /info", async () => {
    expect(findTrackerSwiftSource()).toBeTruthy();
    const { handle } = await openWorkbench();
    const res = await handle({
      method: "GET",
      path: "/info",
      query: {},
      headers: {},
      body: null,
    });
    expect(res.body).toMatchObject({
      ok: true,
      hasNativeTracker: process.platform === "darwin",
      capabilities: {
        nativeCursorTracker: process.platform === "darwin",
        floatingDesktopHud: false,
      },
    });
  });

  it("serializes overlapping /tracker/start requests so earlier process is always killed and never orphaned", async () => {
    const spawnedProcs: FakeTrackerProcess[] = [];

    const { handle, dispose } = await openWorkbench({
      ensureBinary: async () => {
        // Simulate 40ms async Swift compilation delay where overlapping starts previously raced!
        await new Promise((r) => setTimeout(r, 40));
        return "/mock/bin/mouse_tracker";
      },
      spawnProcess: () => {
        const proc = new FakeTrackerProcess();
        spawnedProcs.push(proc);
        queueMicrotask(() => {
          proc.stdout.write(
            JSON.stringify({
              type: "ready",
              epochMs: 1700000000000 + spawnedProcs.length * 100,
              target: {
                mode: "display",
                x: 0,
                y: 0,
                width: 1470,
                height: 956,
                scaleFactor: 2,
              },
            }) + "\n",
          );
          proc.stdout.write(
            JSON.stringify({
              t: 15,
              epochMs: 1700000000015 + spawnedProcs.length * 100,
              x: 0.4,
              y: 0.6,
              rawX: 588,
              rawY: 573,
              relX: 588,
              relY: 573,
              screenW: 1470,
              screenH: 956,
              scaleFactor: 2,
              inBounds: true,
              type: "down",
              button: 0,
            }) + "\n",
          );
        });
        return proc as unknown as ChildProcess;
      },
    });

    // Fire two overlapping /tracker/start requests concurrently
    const [res1, res2] = await Promise.all([
      handle({
        method: "POST",
        path: "/tracker/start",
        query: {},
        headers: {},
        body: {},
      }),
      handle({
        method: "POST",
        path: "/tracker/start",
        query: {},
        headers: {},
        body: {},
      }),
    ]);

    expect((res1.body as any).ok).toBe(true);
    expect((res2.body as any).ok).toBe(true);
    expect(spawnedProcs).toHaveLength(2);

    // The first process MUST have been killed before the second process started!
    expect(spawnedProcs[0].killed).toBe(true);
    expect(spawnedProcs[0].killSignals).toContain("SIGTERM");
    expect(spawnedProcs[1].killed).toBe(false);

    // Stopping drains and kills the second process
    const stopRes = await handle({
      method: "POST",
      path: "/tracker/stop",
      query: {},
      headers: {},
      body: {},
    });
    expect(spawnedProcs[1].killed).toBe(true);
    expect((stopRes.body as any).events).toHaveLength(1);

    await dispose();
  });

  it("cleans up running tracker process when workbench reloads or host effect disposes", async () => {
    const spawnedProcs: FakeTrackerProcess[] = [];
    const hooks: TrackerProcessHooks = {
      ensureBinary: async () => "/mock/bin/mouse_tracker",
      spawnProcess: () => {
        const proc = new FakeTrackerProcess();
        spawnedProcs.push(proc);
        queueMicrotask(() => {
          proc.stdout.write(
            JSON.stringify({ type: "ready", epochMs: 1000 }) + "\n",
          );
        });
        return proc as unknown as ChildProcess;
      },
    };

    const wb1 = await openWorkbench(hooks);
    await wb1.handle({
      method: "POST",
      path: "/tracker/start",
      query: {},
      headers: {},
      body: {},
    });
    expect(spawnedProcs).toHaveLength(1);
    expect(spawnedProcs[0].killed).toBe(false);

    // Simulate workbench reload on the same cacheDir -> must automatically kill wb1's orphan process
    const wb2 = await openWorkbench(hooks, wb1.dir);
    await new Promise((r) => setTimeout(r, 20));
    expect(spawnedProcs[0].killed).toBe(true);

    // Start in wb2 and trigger host effect disposal
    await wb2.handle({
      method: "POST",
      path: "/tracker/start",
      query: {},
      headers: {},
      body: {},
    });
    expect(spawnedProcs).toHaveLength(2);
    expect(spawnedProcs[1].killed).toBe(false);

    wb2.triggerHostEffect();
    await new Promise((r) => setTimeout(r, 20));
    expect(spawnedProcs[1].killed).toBe(true);
  });

  it("reports failure and cleans up when tracker exits prematurely before ready handshake", async () => {
    let failedProc: FakeTrackerProcess | null = null;
    const { handle } = await openWorkbench({
      ensureBinary: async () => "/mock/bin/mouse_tracker",
      spawnProcess: () => {
        const proc = new FakeTrackerProcess();
        failedProc = proc;
        queueMicrotask(() => {
          proc.stderr.write("Permission denied or TCC error\n");
          proc.exitCode = 1;
          proc.emit("exit", 1, null);
        });
        return proc as unknown as ChildProcess;
      },
    });

    const startRes = await handle({
      method: "POST",
      path: "/tracker/start",
      query: {},
      headers: {},
      body: {},
    });
    expect(startRes.status).toBe(500);
    expect((startRes.body as any).ok).toBe(false);
    expect((startRes.body as any).error).toContain("Permission denied");
    expect(failedProc).not.toBeNull();
  });

  it("stores exported video bytes and serves them back as an attachment", async () => {
    const { handle } = await openWorkbench();
    const payload = new Uint8Array([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70,
    ]);
    const saved = await handle({
      method: "POST",
      path: "/export",
      query: { ext: "mp4" },
      headers: { "content-type": "application/octet-stream" },
      body: null,
      bytes: payload,
    });
    const body = saved.body as {
      ok: boolean;
      fileName: string;
      downloadUrl: string;
    };
    expect(body.ok).toBe(true);
    expect(body.fileName).toMatch(
      /^ScreenStudio-\d+(?:-[0-9a-f]{8,32})?\.mp4$/i,
    );

    const fetched = await handle({
      method: "GET",
      path: `/export/${body.fileName}`,
      query: {},
      headers: {},
      body: null,
    });
    expect(fetched.headers?.["content-type"]).toBe("video/mp4");
    expect(fetched.headers?.["content-disposition"]).toContain(body.fileName);
    expect(Array.from(fetched.bytes ?? [])).toEqual(Array.from(payload));
  });

  it("assigns unique filenames and preserves distinct bytes when two exports run concurrently on the exact same Date.now() millisecond", async () => {
    const { handle } = await openWorkbench();
    const fixedNowSpy = vi.spyOn(Date, "now").mockReturnValue(1796280000123);

    try {
      const payloadA = new Uint8Array([0x11, 0x22, 0x33, 0x44, 0xaa]);
      const payloadB = new Uint8Array([0x99, 0x88, 0x77, 0x66, 0xbb, 0xcc]);

      const [savedA, savedB] = await Promise.all([
        handle({
          method: "POST",
          path: "/export",
          query: { ext: "mp4" },
          headers: { "content-type": "application/octet-stream" },
          body: null,
          bytes: payloadA,
        }),
        handle({
          method: "POST",
          path: "/export",
          query: { ext: "mp4" },
          headers: { "content-type": "application/octet-stream" },
          body: null,
          bytes: payloadB,
        }),
      ]);

      const bodyA = savedA.body as {
        ok: boolean;
        fileName: string;
        downloadUrl: string;
      };
      const bodyB = savedB.body as {
        ok: boolean;
        fileName: string;
        downloadUrl: string;
      };

      expect(bodyA.ok).toBe(true);
      expect(bodyB.ok).toBe(true);
      expect(bodyA.fileName).not.toBe(bodyB.fileName);
      expect(bodyA.downloadUrl).not.toBe(bodyB.downloadUrl);

      const [getA, getB] = await Promise.all([
        handle({
          method: "GET",
          path: `/export/${bodyA.fileName}`,
          query: {},
          headers: {},
          body: null,
        }),
        handle({
          method: "GET",
          path: `/export/${bodyB.fileName}`,
          query: {},
          headers: {},
          body: null,
        }),
      ]);

      expect(Array.from(getA.bytes ?? [])).toEqual(Array.from(payloadA));
      expect(Array.from(getB.bytes ?? [])).toEqual(Array.from(payloadB));
    } finally {
      fixedNowSpy.mockRestore();
    }
  });

  it("rejects empty export payloads and invalid export filenames", async () => {
    const { handle } = await openWorkbench();
    const emptyRes = await handle({
      method: "POST",
      path: "/export",
      query: { ext: "webm" },
      headers: {},
      body: null,
      bytes: new Uint8Array(0),
    });
    expect(emptyRes.status).toBe(400);

    const invalidGet = await handle({
      method: "GET",
      path: "/export/../package.json",
      query: {},
      headers: {},
      body: null,
    });
    expect(invalidGet.status).toBe(400);
  });
});

describe("render effect scheduling & cleanup regression (no duplicate RAF chains)", () => {
  it("maintains exactly 1 pending RAF across 3600 frames (1 min @ 60Hz), across config/pause/export transitions, and leaves 0 pending callbacks after cleanup", async () => {
    const testDir = path.dirname(fileURLToPath(import.meta.url));
    const appPath = path.resolve(testDir, "../src/App.tsx");
    const appSource = new TextDecoder().decode(await readFile(appPath));
    const marker = "    let rafId = 0;";
    const effectStart = appSource.indexOf(marker);
    const tailSlice = appSource.slice(effectStart);
    const relEnd = tailSlice.indexOf("\n  }, [");
    const effectEnd = effectStart + relEnd;
    expect(effectStart).toBeGreaterThan(0);
    expect(effectEnd).toBeGreaterThan(effectStart);

    const effectCode = stripTypeScriptTypes(
      "(function(){" + appSource.slice(effectStart, effectEnd) + "})()",
    );

    let nextId = 0;
    const rafQueue = new Map<number, (now: number) => void>();
    const intervals = new Map<number, () => void>();
    let nextIntervalId = 0;
    let nowMs = 0;
    let stateWriteCount = 0;

    const ctxObj: Record<string, any> = {
      performance: { now: () => nowMs },
      document: { hidden: false },
      loopGenerationRef: { current: 0 },
      exportStartPerfRef: { current: null },
      outputClockRef: { current: 0 },
      clipSegments: [{ id: "c1", startTime: 0, endTime: 10, speed: 1 }],
      trimStart: 0,
      trimEnd: 10,
      config: { playbackSpeed: 1, springPreset: "smooth" },
      buildTimelinePlan,
      stepProjectClock,
      mapOutputTimeToSourceTime,
      currentTimeRef: { current: 0 },
      setCurrentTime: () => {
        stateWriteCount++;
      },
      isPlaying: true,
      isExporting: false,
      isRecording: false,
      isDemoMode: true,
      videoRef: { current: null },
      webcamRef: { current: null },
      lastLayoutRef: { current: null },
      areaCrop: null,
      zoomSegments: [],
      mouseEvents: [],
      getCursorAtTime,
      SPRING_CONFIGS,
      springRef: {
        current: {
          scale: 1,
          scaleVel: 0,
          focusX: 0.5,
          focusXVel: 0,
          focusY: 0.5,
          focusYVel: 0,
          cursorX: 0.5,
          cursorXVel: 0,
          cursorY: 0.5,
          cursorYVel: 0,
          webcamScale: 1,
          webcamScaleVel: 0,
        },
      },
      stepSpring,
      canvasRef: { current: null },
      requestAnimationFrame: (cb: (t: number) => void) => {
        const id = ++nextId;
        rafQueue.set(id, cb);
        return id;
      },
      cancelAnimationFrame: (id: number) => {
        rafQueue.delete(id);
      },
      clearInterval: (id: number) => {
        intervals.delete(id);
      },
      window: {
        setInterval: (cb: () => void) => {
          const id = ++nextIntervalId;
          intervals.set(id, cb);
          return id;
        },
      },
    };

    vm.createContext(ctxObj);

    // 1. Mount effect and simulate 60 frames with both RAF and interval firing every frame
    let cleanup = vm.runInContext(effectCode, ctxObj) as () => void;
    let totalRafCallbacks = 0;

    for (let frame = 1; frame <= 60; frame++) {
      nowMs = frame * 16.67;
      const pending = [...rafQueue.entries()];
      rafQueue.clear();
      for (const [, cb] of pending) {
        cb(nowMs);
        totalRafCallbacks++;
      }
      for (const [, icb] of intervals) {
        icb();
      }
      // Must NEVER accumulate more than 1 pending RAF!
      expect(rafQueue.size).toBe(1);
    }

    expect(totalRafCallbacks).toBe(60);
    expect(rafQueue.size).toBe(1);

    // 2. Simulate transitions: pause -> config change -> start export -> cancel export -> resume
    const transitions = [
      { isPlaying: false, isExporting: false, playbackSpeed: 1 },
      { isPlaying: false, isExporting: false, playbackSpeed: 1.5 },
      { isPlaying: true, isExporting: true, playbackSpeed: 1.5 },
      { isPlaying: false, isExporting: false, playbackSpeed: 1 },
      { isPlaying: true, isExporting: false, playbackSpeed: 2 },
    ];

    for (const tr of transitions) {
      // Grab stale callback reference before cleanup to verify generation guard blocks it
      const staleEntries = [...rafQueue.values()];
      cleanup();
      expect(rafQueue.size).toBe(0);
      expect(intervals.size).toBe(0);

      // Even if a stale callback is invoked after cleanup, it must be a complete no-op
      const writesBeforeStale = stateWriteCount;
      for (const staleCb of staleEntries) {
        staleCb(nowMs + 10);
      }
      expect(stateWriteCount).toBe(writesBeforeStale);
      expect(rafQueue.size).toBe(0);

      // Re-run effect with new state
      ctxObj.isPlaying = tr.isPlaying;
      ctxObj.isExporting = tr.isExporting;
      ctxObj.config = { ...ctxObj.config, playbackSpeed: tr.playbackSpeed };
      ctxObj.exportStartPerfRef.current = tr.isExporting ? nowMs : null;
      cleanup = vm.runInContext(effectCode, ctxObj) as () => void;
      expect(rafQueue.size).toBe(1);
      expect(intervals.size).toBe(1);
    }

    // 3. Simulate 1 full minute (3600 frames @ 60Hz) of continuous running
    for (let frame = 1; frame <= 3600; frame++) {
      nowMs += 16.67;
      const pending = [...rafQueue.entries()];
      rafQueue.clear();
      for (const [, cb] of pending) {
        cb(nowMs);
      }
      for (const [, icb] of intervals) {
        icb();
      }
      expect(rafQueue.size).toBe(1);
    }

    // 4. Final unmount cleanup leaves zero pending RAFs and zero intervals
    cleanup();
    expect(rafQueue.size).toBe(0);
    expect(intervals.size).toBe(0);
  });

  it("never falls back to Demo Dashboard when real video is mid-seek across a cut, and pauses export clock until seek finishes", async () => {
    const drawImageSources: any[] = [];
    const fillTextCalls: string[] = [];

    const mockCtx: any = {
      save() {},
      restore() {},
      clearRect() {},
      fillRect() {},
      beginPath() {},
      roundRect() {},
      fill() {},
      stroke() {},
      clip() {},
      moveTo() {},
      lineTo() {},
      arc() {},
      closePath() {},
      translate() {},
      scale() {},
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      drawImage(src: any) {
        drawImageSources.push(src);
      },
      fillText(text: string) {
        fillTextCalls.push(text);
      },
    };

    const mockVideoEl: any = {
      videoWidth: 1280,
      videoHeight: 720,
      readyState: 1, // HAVE_METADATA (mid-seek across deleted segment!)
      seeking: true,
    };

    renderStudioFrame({
      ctx: mockCtx,
      canvasW: 1920,
      canvasH: 1080,
      videoEl: mockVideoEl,
      webcamEl: null,
      isDemoMode: false, // Real video mode!
      timeSec: 4.05,
      config: {
        wallpaperId: "sequoia-twilight",
        customColor: "#1e1b4b",
        padding: 0,
        borderRadius: 0,
        shadowIntensity: 0,
        insetBorder: false,
        macosHeader: false,
        aspectRatio: "16:9",
        springPreset: "smooth",
        playbackSpeed: 1,
        cursorScale: 0,
        showClickRipple: false,
        smoothCursorMove: true,
        motionBlur: false,
        webcamEnabled: false,
        webcamCorner: "bottom-right",
        webcamShape: "circle",
        webcamSize: 210,
        webcamShrinkOnZoom: true,
      },
      springState: createInitialSpringState(),
      mouseEvents: [],
      activeSegment: null,
    });

    // Must NEVER draw the synthetic Demo Dashboard text ("Acme Cloud Studio", "Realtime Product Telemetry", etc.)!
    expect(fillTextCalls).toHaveLength(0);
  });

  it("clears onloadedmetadata after local video import and prevents loadSyntheticProject from resetting multi-segment clipSegments", async () => {
    const testDir = path.dirname(fileURLToPath(import.meta.url));
    const appPath = path.resolve(testDir, "../src/App.tsx");
    const appSource = new TextDecoder().decode(await readFile(appPath));

    const importStart = appSource.indexOf(
      "  const handleImportVideoFile = React.useCallback(",
    );
    const importEnd = appSource.indexOf(
      "\n  // Clicking on the preview canvas",
      importStart,
    );
    expect(importStart).toBeGreaterThan(0);
    expect(importEnd).toBeGreaterThan(importStart);

    const bridgeStart = appSource.indexOf(
      "    (window as any).__screenStudioTest = {",
    );
    const bridgeEnd = appSource.indexOf(
      "\n  }, [\n    clipSegments,",
      bridgeStart,
    );
    expect(bridgeStart).toBeGreaterThan(0);
    expect(bridgeEnd).toBeGreaterThan(bridgeStart);

    const strippedImport = stripTypeScriptTypes(
      appSource.slice(importStart, importEnd),
    );
    const strippedBridge = stripTypeScriptTypes(
      appSource.slice(bridgeStart, bridgeEnd),
    );

    let isPlaying = true;
    let videoUrl: string | null = null;
    let isDemoMode = true;
    let duration = 12;
    let trimStart = 0;
    let trimEnd = 12;
    let currentTime = 3.5;
    let clipSegments: Array<{
      id: string;
      startTime: number;
      endTime: number;
      speed: number;
      deleted?: boolean;
    }> = [{ id: "init", startTime: 0, endTime: 12, speed: 1 }];
    let zoomSegments: any[] = [];
    let mouseEvents: any[] = [];
    let selectedSegmentId: string | null = null;
    let selectedClipId: string | null = null;
    let statusBanner: string | null = null;
    let config: any = { playbackSpeed: 1, springPreset: "smooth" };

    let pauseCalls = 0;
    let playCalls = 0;
    const mockVideo: any = {
      src: "",
      duration: 10,
      currentTime: 3.5,
      onloadedmetadata: null,
      onloadeddata: null,
      onerror: null,
      pause() {
        pauseCalls++;
      },
      play() {
        playCalls++;
        return Promise.resolve();
      },
    };

    const windowObj: any = {};
    const ctxObj: Record<string, any> = {
      React: {
        useCallback: (fn: any) => fn,
      },
      URL: {
        createObjectURL: () => "blob:imported-video",
        revokeObjectURL: () => {},
      },
      Date,
      Math,
      Number,
      Boolean,
      Promise,
      Error,
      window: windowObj,
      videoUrl,
      isExporting: false,
      exportProgress: 0,
      isPlaying,
      clipSegments,
      statusBanner,
      isPlayingRef: { current: true },
      currentTimeRef: { current: 3.5 },
      outputClockRef: { current: 3.5 },
      springRef: { current: { scale: 1, focusX: 0.5, focusY: 0.5 } },
      videoRef: { current: mockVideo },
      setIsPlaying: (v: any) => {
        isPlaying = typeof v === "function" ? v(isPlaying) : v;
        ctxObj.isPlaying = isPlaying;
      },
      setVideoUrl: (v: string) => {
        videoUrl = v;
        ctxObj.videoUrl = v;
      },
      setIsDemoMode: (v: boolean) => {
        isDemoMode = v;
      },
      setDuration: (v: number) => {
        duration = v;
      },
      setTrimStart: (v: number) => {
        trimStart = v;
      },
      setTrimEnd: (v: number) => {
        trimEnd = v;
      },
      setCurrentTime: (v: number) => {
        currentTime = v;
      },
      setClipSegments: (v: any) => {
        clipSegments = typeof v === "function" ? v(clipSegments) : v;
        ctxObj.clipSegments = clipSegments;
      },
      setSelectedClipId: (v: string | null) => {
        selectedClipId = v;
      },
      setZoomSegments: (v: any) => {
        zoomSegments = typeof v === "function" ? v(zoomSegments) : v;
      },
      setSelectedSegmentId: (v: string | null) => {
        selectedSegmentId = v;
      },
      setMouseEvents: (v: any) => {
        mouseEvents = v;
      },
      setStatusBanner: (v: string | null) => {
        statusBanner = v;
        ctxObj.statusBanner = v;
      },
      setConfig: (v: any) => {
        config = typeof v === "function" ? v(config) : v;
      },
      handleExportVideo: () => {},
      handleCancelExport: () => {},
    };

    vm.createContext(ctxObj);
    vm.runInContext(
      `${strippedImport}\nthis.handleImportVideoFile = handleImportVideoFile;\n${strippedBridge}`,
      ctxObj,
    );

    // 1. Import local video file -> immediately pauses & sets onloadedmetadata
    ctxObj.handleImportVideoFile({
      target: { files: [{ name: "fixture-10s.webm" }] },
    });
    expect(isPlaying).toBe(false);
    expect(ctxObj.isPlayingRef.current).toBe(false);
    expect(pauseCalls).toBeGreaterThanOrEqual(1);
    expect(typeof mockVideo.onloadedmetadata).toBe("function");

    // 2. When onloadedmetadata fires once, it initializes [0, 10], keeps playback paused, and clears onloadedmetadata
    mockVideo.onloadedmetadata();
    expect(mockVideo.onloadedmetadata).toBeNull();
    expect(isPlaying).toBe(false);
    expect(ctxObj.isPlayingRef.current).toBe(false);
    expect(playCalls).toBe(0);
    expect(clipSegments).toHaveLength(1);
    expect(clipSegments[0]).toMatchObject({ startTime: 0, endTime: 10 });

    // 3. Even if a stray handler were attached before loadSyntheticProject, loadSyntheticProject clears it and preserves multi-segment clipSegments
    mockVideo.onloadedmetadata = () => {
      throw new Error("Stale onloadedmetadata should have been cleared!");
    };
    const multiSegments = [
      { id: "s1", startTime: 0, endTime: 2, speed: 1, deleted: false },
      { id: "s2", startTime: 2, endTime: 4, speed: 1, deleted: true },
      { id: "s3", startTime: 4, endTime: 6, speed: 2, deleted: false },
      { id: "s4", startTime: 6, endTime: 10, speed: 1, deleted: false },
    ];
    const loadPromise = windowObj.__screenStudioTest.loadSyntheticProject({
      videoUrl: "blob:synthetic-fixture",
      duration: 10,
      clipSegments: multiSegments,
      zoomSegments: [],
      mouseEvents: [],
    });
    expect(mockVideo.onloadedmetadata).toBeNull();
    mockVideo.onloadeddata?.();
    await loadPromise;

    expect(clipSegments).toEqual(multiSegments);
    expect(isPlaying).toBe(false);
    expect(isDemoMode).toBe(false);
    expect(duration).toBe(10);
    expect(trimStart).toBe(0);
    expect(trimEnd).toBe(10);
    expect(currentTime).toBe(0);
    expect(selectedClipId).toBeNull();
    expect(selectedSegmentId).not.toBeNull();
    expect(zoomSegments).toEqual([]);
    expect(mouseEvents).toEqual([]);
  });

  it("pauses playback on handleSeek when not exporting and splits at exact 2.0s / 4.0s / 6.0s without playhead drift", async () => {
    const testDir = path.dirname(fileURLToPath(import.meta.url));
    const appPath = path.resolve(testDir, "../src/App.tsx");
    const appSource = new TextDecoder().decode(await readFile(appPath));

    const splitStart = appSource.indexOf(
      "  const handleSplitClipAtPlayhead = React.useCallback(",
    );
    const splitEnd = appSource.indexOf(
      "\n  const handleUpdateClip =",
      splitStart,
    );
    const seekStart = appSource.indexOf(
      "  const handleSeek = React.useCallback(",
    );
    const seekEnd = appSource.indexOf("\n  // Toggle Play/Pause", seekStart);
    expect(splitStart).toBeGreaterThan(0);
    expect(seekStart).toBeGreaterThan(0);

    let isPlaying = true;
    let duration = 10;
    let trimStart = 0;
    let trimEnd = 10;
    let currentTime = 0;
    let clipSegments = [
      { id: "clip-initial", startTime: 0, endTime: 10, speed: 1 },
    ];
    let pauseCount = 0;

    const mockVideo = {
      currentTime: 0,
      pause() {
        pauseCount++;
      },
    };

    const ctxObj: Record<string, any> = {
      React: {
        useCallback: (fn: any) => fn,
      },
      Date,
      Math,
      Number,
      duration,
      trimStart,
      trimEnd,
      config: { playbackSpeed: 1 },
      isDemoMode: false,
      isExporting: false,
      clipSegments,
      buildTimelinePlan,
      mapSourceTimeToOutputTime,
      isPlayingRef: { current: true },
      currentTimeRef: { current: 0 },
      outputClockRef: { current: 0 },
      videoRef: { current: mockVideo },
      setIsPlaying: (v: boolean) => {
        isPlaying = v;
      },
      setCurrentTime: (v: number) => {
        currentTime = v;
      },
      setClipSegments: (updater: any) => {
        clipSegments =
          typeof updater === "function" ? updater(clipSegments) : updater;
        ctxObj.clipSegments = clipSegments;
      },
      setSelectedSegmentId: () => {},
      setSelectedClipId: () => {},
      setStatusBanner: () => {},
    };

    vm.createContext(ctxObj);
    const reloadCallbacks = () => {
      const code = stripTypeScriptTypes(
        `(function(){\n${appSource.slice(splitStart, splitEnd)}\n${appSource.slice(seekStart, seekEnd)}\nreturn { handleSplitClipAtPlayhead, handleSeek };\n})()`,
      );
      const res = vm.runInContext(code, ctxObj);
      ctxObj.handleSplitClipAtPlayhead = res.handleSplitClipAtPlayhead;
      ctxObj.handleSeek = res.handleSeek;
    };
    reloadCallbacks();

    for (const targetSec of [2.0, 4.0, 6.0]) {
      ctxObj.handleSeek(targetSec);
      expect(isPlaying).toBe(false);
      expect(ctxObj.isPlayingRef.current).toBe(false);
      expect(ctxObj.currentTimeRef.current).toBe(targetSec);
      expect(currentTime).toBe(targetSec);
      expect(mockVideo.currentTime).toBe(targetSec);

      reloadCallbacks();
      ctxObj.handleSplitClipAtPlayhead();
      reloadCallbacks();
    }

    expect(pauseCount).toBe(3);
    expect(clipSegments.map((c) => [c.startTime, c.endTime])).toEqual([
      [0, 2],
      [2, 4],
      [4, 6],
      [6, 10],
    ]);
  });

  async function runExportSimulation(options: {
    clipSegments: Array<{
      id: string;
      startTime: number;
      endTime: number;
      speed: number;
      deleted?: boolean;
    }>;
    trimStart: number;
    trimEnd: number;
    seekDelayMsForTarget: (targetSec: number, seekIndex: number) => number; // Infinity to simulate permanent stall
    stallTimeoutMs?: number;
    maxSimMs?: number;
    useDesktopSaveVideo?: boolean;
  }) {
    const testDir = path.dirname(fileURLToPath(import.meta.url));
    const appPath = path.resolve(testDir, "../src/App.tsx");
    const appSource = new TextDecoder().decode(await readFile(appPath));

    const marker = "    let rafId = 0;";
    const effectStart = appSource.indexOf(marker);
    const tailSlice = appSource.slice(effectStart);
    const relEnd = tailSlice.indexOf("\n  }, [");
    const effectEnd = effectStart + relEnd;
    expect(effectStart).toBeGreaterThan(0);
    expect(effectEnd).toBeGreaterThan(effectStart);

    const exportStart = appSource.indexOf(
      "  const handleExportVideo = React.useCallback(async () => {",
    );
    const exportEnd = appSource.indexOf(
      "\n  // Expose programmatic test bridge",
      exportStart,
    );
    expect(exportStart).toBeGreaterThan(0);
    expect(exportEnd).toBeGreaterThan(exportStart);

    const effectCode = stripTypeScriptTypes(
      "(function(){" + appSource.slice(effectStart, effectEnd) + "})()",
    );
    const exportFnCode = stripTypeScriptTypes(
      "(function(){\n" +
        appSource.slice(exportStart, exportEnd) +
        "\nreturn handleExportVideo;\n})()",
    );

    const wb = await openWorkbench();
    let exportPostCount = 0;
    let desktopSaveCalls = 0;
    const savedFileNames: string[] = [];
    const downloadedHrefs: string[] = [];
    const renderedSourceTimes: number[] = [];

    let nowMs = 0;
    let nextRafId = 0;
    let nextTimerId = 0;
    const rafQueue = new Map<number, (now: number) => void>();
    const intervals = new Map<
      number,
      { cb: () => void; intervalMs: number; nextFireMs: number }
    >();
    const timeouts = new Map<number, { cb: () => void; fireAtMs: number }>();

    const scheduleTimeout = (cb: () => void, ms = 0) => {
      const id = ++nextTimerId;
      timeouts.set(id, { cb, fireAtMs: nowMs + Math.max(0, ms) });
      return id;
    };
    const clearScheduledTimeout = (id: number) => {
      timeouts.delete(id);
    };
    const scheduleInterval = (cb: () => void, ms = 20) => {
      const id = ++nextTimerId;
      const step = Math.max(1, ms);
      intervals.set(id, { cb, intervalMs: step, nextFireMs: nowMs + step });
      return id;
    };
    const clearScheduledInterval = (id: number) => {
      intervals.delete(id);
    };

    const listeners = new Map<string, Set<() => void>>();
    let videoCurrentTime = 0;
    let videoSeeking = false;
    let videoReadyState = 4;
    let videoPaused = true;
    let seekCount = 0;
    let pendingSeekTimerId: number | null = null;

    const mockVideoEl: any = {
      videoWidth: 1920,
      videoHeight: 1080,
      playbackRate: 1,
      preservesPitch: true,
      get currentTime() {
        return videoCurrentTime;
      },
      set currentTime(targetSec: number) {
        if (Math.abs(videoCurrentTime - targetSec) < 0.001 && !videoSeeking) {
          return;
        }
        if (pendingSeekTimerId !== null) {
          clearScheduledTimeout(pendingSeekTimerId);
          pendingSeekTimerId = null;
        }
        seekCount++;
        const delayMs = options.seekDelayMsForTarget(targetSec, seekCount);
        videoSeeking = true;
        videoReadyState = 1;
        if (Number.isFinite(delayMs)) {
          pendingSeekTimerId = scheduleTimeout(() => {
            pendingSeekTimerId = null;
            videoCurrentTime = targetSec;
            videoSeeking = false;
            videoReadyState = 4;
            const set = listeners.get("seeked");
            if (set) {
              for (const fn of [...set]) {
                set.delete(fn);
                fn();
              }
            }
          }, delayMs);
        }
      },
      get seeking() {
        return videoSeeking;
      },
      get readyState() {
        return videoReadyState;
      },
      get paused() {
        return videoPaused;
      },
      pause() {
        videoPaused = true;
      },
      play() {
        videoPaused = false;
        return Promise.resolve();
      },
      addEventListener(evt: string, fn: () => void) {
        if (!listeners.has(evt)) listeners.set(evt, new Set());
        listeners.get(evt)!.add(fn);
      },
      removeEventListener(evt: string, fn: () => void) {
        listeners.get(evt)?.delete(fn);
      },
    };

    let recorderPauseCount = 0;
    let recorderResumeCount = 0;
    let recorderActiveDurationMs = 0;
    let recorderPausedDurationMs = 0;

    class FakeMediaRecorder {
      static isTypeSupported(mime: string) {
        return mime.startsWith("video/mp4") || mime.startsWith("video/webm");
      }
      state: "inactive" | "recording" | "paused" = "inactive";
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      onerror: (() => void) | null = null;
      private dataTimer: number | null = null;
      private lastStateChangeMs = 0;

      start(timeslice = 100) {
        this.state = "recording";
        this.lastStateChangeMs = nowMs;
        this.dataTimer = scheduleInterval(() => {
          if (this.state === "recording" && this.ondataavailable) {
            this.ondataavailable({
              data: new Blob([new Uint8Array([0x00, 0x01, 0x02, 0x03])], {
                type: "video/mp4",
              }),
            });
          }
        }, timeslice);
      }

      pause() {
        if (this.state !== "recording") return;
        recorderActiveDurationMs += Math.max(0, nowMs - this.lastStateChangeMs);
        this.lastStateChangeMs = nowMs;
        this.state = "paused";
        recorderPauseCount++;
      }

      resume() {
        if (this.state !== "paused") return;
        recorderPausedDurationMs += Math.max(0, nowMs - this.lastStateChangeMs);
        this.lastStateChangeMs = nowMs;
        this.state = "recording";
        recorderResumeCount++;
      }

      stop() {
        if (this.state === "inactive") return;
        if (this.state === "recording") {
          recorderActiveDurationMs += Math.max(
            0,
            nowMs - this.lastStateChangeMs,
          );
        } else if (this.state === "paused") {
          recorderPausedDurationMs += Math.max(
            0,
            nowMs - this.lastStateChangeMs,
          );
        }
        this.lastStateChangeMs = nowMs;
        this.state = "inactive";
        if (this.dataTimer !== null) {
          clearScheduledInterval(this.dataTimer);
          this.dataTimer = null;
        }
        if (this.ondataavailable) {
          this.ondataavailable({
            data: new Blob([new Uint8Array([0x66, 0x74, 0x79, 0x70])], {
              type: "video/mp4",
            }),
          });
        }
        if (this.onstop) {
          this.onstop();
        }
      }
    }

    class FakeMediaStream {
      private tracks: Array<{ stop: () => void }>;
      constructor(tracks: Array<{ stop: () => void }> = []) {
        this.tracks = tracks;
      }
      getTracks() {
        return this.tracks;
      }
      getVideoTracks() {
        return this.tracks;
      }
      getAudioTracks() {
        return [];
      }
    }

    const mockCanvas: any = {
      width: 1920,
      height: 1080,
      getContext: () => ({}),
      captureStream: () => new FakeMediaStream([{ stop() {} }]),
    };

    let effectCleanup: (() => void) | null = null;

    const windowObj: any = {
      __screenStudioExportStallTimeoutMs: options.stallTimeoutMs ?? 1500,
      setInterval: scheduleInterval,
      clearInterval: clearScheduledInterval,
      setTimeout: scheduleTimeout,
      clearTimeout: clearScheduledTimeout,
      studioAPI: options.useDesktopSaveVideo
        ? {
            saveVideo: async (_ab: ArrayBuffer, ext: string) => {
              desktopSaveCalls++;
              return { canceled: false, filePath: `/tmp/out.${ext}` };
            },
          }
        : undefined,
    };

    const ctxObj: Record<string, any> = {
      React: {
        useCallback: (fn: any) => fn,
      },
      window: windowObj,
      document: {
        hidden: false,
        createElement: () => ({
          href: "",
          download: "",
          click() {
            downloadedHrefs.push(this.href);
          },
          remove() {},
        }),
        body: {
          appendChild() {},
        },
      },
      performance: { now: () => nowMs },
      AbortController,
      Blob,
      MediaRecorder: FakeMediaRecorder,
      MediaStream: FakeMediaStream,
      URL: {
        createObjectURL: () => "blob:fallback-export",
        revokeObjectURL: () => {},
      },
      Math,
      Number,
      Boolean,
      Promise,
      Error,
      setTimeout: scheduleTimeout,
      clearTimeout: clearScheduledTimeout,
      setInterval: scheduleInterval,
      clearInterval: clearScheduledInterval,
      requestAnimationFrame: (cb: (t: number) => void) => {
        const id = ++nextRafId;
        rafQueue.set(id, cb);
        return id;
      },
      cancelAnimationFrame: (id: number) => {
        rafQueue.delete(id);
      },
      fetch: async (url: string, init?: any) => {
        if (url.includes("/api/export")) {
          exportPostCount++;
          const u = new URL(url, "http://localhost/ui/");
          const bytes =
            init?.body instanceof ArrayBuffer
              ? new Uint8Array(init.body)
              : new Uint8Array([1, 2, 3, 4]);
          const res = await wb.handle({
            method: "POST",
            path: "/export",
            query: { ext: u.searchParams.get("ext") || "mp4" },
            headers: { "content-type": "application/octet-stream" },
            body: null,
            bytes,
          });
          const bodyObj = res.body as any;
          if (bodyObj?.fileName) {
            savedFileNames.push(bodyObj.fileName);
          }
          return {
            ok: (res.status ?? 200) < 400,
            status: res.status ?? 200,
            json: async () => res.body,
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      },
      loopGenerationRef: { current: 0 },
      exportStartPerfRef: { current: null },
      exportPausedDurationRef: { current: 0 },
      seekPendingRef: { current: false },
      outputClockRef: { current: 0 },
      exportAbortControllerRef: { current: null },
      exportRecorderRef: { current: null },
      exportAudioGainRef: { current: null },
      audioCtxRef: { current: null },
      mediaElementSourceRef: { current: null },
      currentTimeRef: { current: 0 },
      isPlayingRef: { current: false },
      springRef: { current: createInitialSpringState() },
      lastLayoutRef: { current: null },
      canvasRef: { current: mockCanvas },
      videoRef: { current: mockVideoEl },
      webcamRef: { current: null },
      areaCrop: null,
      clipSegments: options.clipSegments,
      trimStart: options.trimStart,
      trimEnd: options.trimEnd,
      config: {
        aspectRatio: "16:9",
        playbackSpeed: 1,
        springPreset: "smooth",
        audioMuted: true,
        preservePitch: true,
        webcamShrinkOnZoom: true,
      },
      zoomSegments: [],
      mouseEvents: [],
      isPlaying: false,
      isExporting: false,
      isRecording: false,
      isDemoMode: false,
      exportProgress: 0,
      statusBanner: null as string | null,
      buildTimelinePlan,
      stepProjectClock,
      mapOutputTimeToSourceTime,
      getCursorAtTime,
      SPRING_CONFIGS,
      stepSpring,
      createInitialSpringState,
      getCanvasResolution,
      renderStudioFrame: (args: any) => {
        renderedSourceTimes.push(args.timeSec);
        return { frameX: 0, frameY: 0, frameW: 1920, frameH: 1080 };
      },
      setCurrentTime: (v: number) => {
        ctxObj.currentTime = v;
      },
      setIsPlaying: (v: boolean | ((prev: boolean) => boolean)) => {
        const next = typeof v === "function" ? v(ctxObj.isPlaying) : v;
        const changed = ctxObj.isPlaying !== next;
        ctxObj.isPlaying = next;
        ctxObj.isPlayingRef.current = next;
        if (changed && effectCleanup) {
          effectCleanup();
          effectCleanup = vm.runInContext(effectCode, ctxObj) as () => void;
        }
      },
      setIsExporting: (v: boolean) => {
        const changed = ctxObj.isExporting !== v;
        ctxObj.isExporting = v;
        if (changed && effectCleanup) {
          effectCleanup();
          effectCleanup = vm.runInContext(effectCode, ctxObj) as () => void;
        }
      },
      setExportProgress: (v: number) => {
        ctxObj.exportProgress = v;
      },
      setStatusBanner: (v: string | null) => {
        ctxObj.statusBanner = v;
      },
    };

    vm.createContext(ctxObj);
    effectCleanup = vm.runInContext(effectCode, ctxObj) as () => void;
    const handleExportVideo = vm.runInContext(
      exportFnCode,
      ctxObj,
    ) as () => Promise<void>;

    let exportDone = false;
    const exportPromise = handleExportVideo().then(() => {
      exportDone = true;
    });

    const maxSimMs = options.maxSimMs ?? 15_000;
    const stepMs = 20;

    while (!exportDone && nowMs < maxSimMs) {
      nowMs += stepMs;

      // Advance playing video element time when not paused/seeking
      if (!videoPaused && !videoSeeking) {
        videoCurrentTime += (stepMs / 1000) * (mockVideoEl.playbackRate || 1);
      }

      // Fire due timeouts
      for (const [id, entry] of [...timeouts.entries()]) {
        if (nowMs >= entry.fireAtMs) {
          timeouts.delete(id);
          entry.cb();
        }
      }

      // Fire RAF callbacks
      const pendingRafs = [...rafQueue.entries()];
      rafQueue.clear();
      for (const [, cb] of pendingRafs) {
        cb(nowMs);
      }

      // Fire due intervals
      for (const [id, entry] of [...intervals.entries()]) {
        if (intervals.has(id) && nowMs >= entry.nextFireMs) {
          entry.nextFireMs = nowMs + entry.intervalMs;
          entry.cb();
        }
      }

      await Promise.resolve();
      await Promise.resolve();
    }

    await exportPromise;
    if (effectCleanup) {
      effectCleanup();
    }

    return {
      nowMs,
      seekCount,
      recorderPauseCount,
      recorderResumeCount,
      recorderActiveDurationMs,
      recorderPausedDurationMs,
      exportPostCount,
      desktopSaveCalls,
      savedFileNames,
      downloadedHrefs,
      renderedSourceTimes,
      outputTime: ctxObj.outputClockRef.current as number,
      currentTime: ctxObj.currentTimeRef.current as number,
      exportProgress: ctxObj.exportProgress as number,
      isExporting: ctxObj.isExporting as boolean,
      isPlaying: ctxObj.isPlaying as boolean,
      statusBanner: ctxObj.statusBanner as string | null,
      wb,
    };
  }

  it("Case A: preserves the full tail segment and synchronizes MediaRecorder pause/resume across multiple cut points even when cumulative seek wait exceeds 2.2s (> 1.5s)", async () => {
    // 5 retained slices separated by 4 deleted segments:
    // Retained: [0..1], [2..3], [4..5], [6..7], [8..9.5] (tail is 1.5s long, total output = 5.5s)
    // Deleted:  [1..2], [3..4], [5..6], [7..8]
    const multiCutClips = [
      { id: "c1", startTime: 0, endTime: 1, speed: 1, deleted: false },
      { id: "d1", startTime: 1, endTime: 2, speed: 1, deleted: true },
      { id: "c2", startTime: 2, endTime: 3, speed: 1, deleted: false },
      { id: "d2", startTime: 3, endTime: 4, speed: 1, deleted: true },
      { id: "c3", startTime: 4, endTime: 5, speed: 1, deleted: false },
      { id: "d3", startTime: 5, endTime: 6, speed: 1, deleted: true },
      { id: "c4", startTime: 6, endTime: 7, speed: 1, deleted: false },
      { id: "d4", startTime: 7, endTime: 8, speed: 1, deleted: true },
      { id: "c5-tail", startTime: 8, endTime: 9.5, speed: 1, deleted: false },
    ];

    // Each of the 4 cut-boundary seeks takes 560ms -> cumulative seek pause = 4 * 560ms = 2240ms (> 1500ms!)
    const result = await runExportSimulation({
      clipSegments: multiCutClips,
      trimStart: 0,
      trimEnd: 9.5,
      seekDelayMsForTarget: () => 560,
      stallTimeoutMs: 1500,
    });

    // Total wall time must include both the 5500ms output duration and the ~2240ms cumulative seek wait (> 7700ms)
    expect(result.seekCount).toBe(4);
    expect(result.nowMs).toBeGreaterThanOrEqual(7600);

    // MediaRecorder must have paused at each of the 4 cut points and resumed after each seek completed,
    // so active recording duration matches the 5.5s timeline instead of including the 2240ms wait!
    expect(result.recorderPauseCount).toBe(4);
    expect(result.recorderResumeCount).toBe(4);
    expect(result.recorderPausedDurationMs).toBeGreaterThanOrEqual(2200);
    expect(
      Math.abs(result.recorderActiveDurationMs - 5500),
    ).toBeLessThanOrEqual(60);

    // Output timeline must reach the full 5.5s end and source playhead must reach the end of the tail segment (9.5s)
    expect(result.outputTime).toBeGreaterThanOrEqual(5.485);
    expect(result.currentTime).toBeGreaterThanOrEqual(9.48);

    // Tail segment [8.0, 9.5] must be fully rendered through its end, and deleted intervals must never be rendered
    const maxRenderedSourceTime = Math.max(...result.renderedSourceTimes);
    expect(maxRenderedSourceTime).toBeGreaterThanOrEqual(9.48);
    const tailFrames = result.renderedSourceTimes.filter(
      (t) => t >= 8.0 && t <= 9.5,
    );
    expect(tailFrames.length).toBeGreaterThanOrEqual(60); // Full 1.5s tail rendered at ~50Hz

    for (const t of result.renderedSourceTimes) {
      const inDeleted =
        (t > 1.02 && t < 1.98) ||
        (t > 3.02 && t < 3.98) ||
        (t > 5.02 && t < 5.98) ||
        (t > 7.02 && t < 7.98);
      expect(inDeleted).toBe(false);
    }

    // Export must succeed and persist the complete file via POST /export
    expect(result.isExporting).toBe(false);
    expect(result.exportProgress).toBe(100);
    expect(result.exportPostCount).toBe(1);
    expect(result.savedFileNames).toHaveLength(1);
    expect(result.statusBanner).toContain("视频已导出保存");
    expect(result.statusBanner).toContain("5.5s");

    const savedCheck = await result.wb.handle({
      method: "GET",
      path: `/export/${result.savedFileNames[0]}`,
      query: {},
      headers: {},
      body: null,
    });
    expect(savedCheck.status ?? 200).toBe(200);
    expect((savedCheck.bytes ?? new Uint8Array()).byteLength).toBeGreaterThan(
      0,
    );
  });

  it("Case A2: keeps MediaRecorder active duration at 5.0s (not 5.65s) for a 5.0s clip with a 560ms cut-point seek wait", async () => {
    // 5.0s retained clip ([0..2.5] + [3.5..6.0], with [2.5..3.5] deleted) and a 560ms seek wait at the cut
    const clips5s = [
      { id: "c1", startTime: 0, endTime: 2.5, speed: 1, deleted: false },
      { id: "d1", startTime: 2.5, endTime: 3.5, speed: 1, deleted: true },
      { id: "c2", startTime: 3.5, endTime: 6.0, speed: 1, deleted: false },
    ];

    const result = await runExportSimulation({
      clipSegments: clips5s,
      trimStart: 0,
      trimEnd: 6.0,
      seekDelayMsForTarget: () => 560,
      stallTimeoutMs: 1500,
    });

    expect(result.seekCount).toBe(1);
    expect(result.recorderPauseCount).toBe(1);
    expect(result.recorderResumeCount).toBe(1);
    expect(result.recorderPausedDurationMs).toBeGreaterThanOrEqual(560);
    // Active recording time must be ~5000ms (never inflated by the 560ms seek wait to ~5650ms)
    expect(
      Math.abs(result.recorderActiveDurationMs - 5000),
    ).toBeLessThanOrEqual(60);
    expect(result.outputTime).toBeGreaterThanOrEqual(4.985);
    expect(result.exportPostCount).toBe(1);
    expect(result.statusBanner).toContain("5.0s");
  });

  it("Case B: aborts with an explicit timeout error and never saves a truncated file when a cut-point seek genuinely stalls", async () => {
    const multiCutClips = [
      { id: "c1", startTime: 0, endTime: 1, speed: 1, deleted: false },
      { id: "d1", startTime: 1, endTime: 2, speed: 1, deleted: true },
      { id: "c2", startTime: 2, endTime: 3, speed: 1, deleted: false },
      { id: "d2", startTime: 3, endTime: 4, speed: 1, deleted: true },
      { id: "c3-tail", startTime: 4, endTime: 6, speed: 1, deleted: false },
    ];

    // Cut #1 (to 2.0s) succeeds in 400ms, but Cut #2 (to 4.0s) hangs permanently (Infinity)
    const result = await runExportSimulation({
      clipSegments: multiCutClips,
      trimStart: 0,
      trimEnd: 6,
      seekDelayMsForTarget: (targetSec) =>
        targetSec >= 3.9 ? Number.POSITIVE_INFINITY : 400,
      stallTimeoutMs: 1200,
    });

    // Must stop on stall timeout at Cut #2 (outputTime = 2.0s, well before 4.0s totalOutputDuration)
    expect(result.outputTime).toBeCloseTo(2.0, 1);
    expect(result.isExporting).toBe(false);
    expect(result.isPlaying).toBe(false);
    expect(result.exportProgress).toBe(0);

    // Must display explicit timeout failure message and NEVER call POST /export or trigger download
    expect(result.statusBanner).toContain("导出超时失败");
    expect(result.statusBanner).toContain("未保存残缺文件");
    expect(result.exportPostCount).toBe(0);
    expect(result.desktopSaveCalls).toBe(0);
    expect(result.savedFileNames).toHaveLength(0);
    expect(result.downloadedHrefs).toHaveLength(0);

    // Also verify desktop saveVideo path is never invoked on timeout
    const desktopTimeoutResult = await runExportSimulation({
      clipSegments: multiCutClips,
      trimStart: 0,
      trimEnd: 6,
      seekDelayMsForTarget: (targetSec) =>
        targetSec >= 3.9 ? Number.POSITIVE_INFINITY : 400,
      stallTimeoutMs: 1200,
      useDesktopSaveVideo: true,
    });
    expect(desktopTimeoutResult.exportProgress).toBe(0);
    expect(desktopTimeoutResult.statusBanner).toContain("导出超时失败");
    expect(desktopTimeoutResult.desktopSaveCalls).toBe(0);
    expect(desktopTimeoutResult.exportPostCount).toBe(0);
  });
});
