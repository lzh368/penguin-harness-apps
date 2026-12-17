import { mkdtemp, readdir, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkbenchHost } from "@prismshadow/penguin-server/plugin";
import workbench from "../workbenches/christmas-tree/index";

const readAsset = (rel: string) =>
  readFileSync(new URL(rel, import.meta.url), "utf8");

function makeValidPngDataUrl(
  width = 320,
  height = 180,
  fillByte = 0x9a,
): string {
  // Construct a valid PNG header + IHDR chunk + non-zero payload
  const buf = new Uint8Array(64);
  // PNG signature
  buf.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  // IHDR length (13) + "IHDR"
  buf.set([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52], 8);
  const view = new DataView(buf.buffer);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  buf[24] = 8; // bit depth
  buf[25] = 6; // RGBA
  for (let i = 26; i < buf.length; i++) {
    buf[i] = (fillByte + i) & 0xff;
  }
  return "data:image/png;base64," + Buffer.from(buf).toString("base64");
}

function createInteractiveSandbox(
  indexHtml: string,
  opts?: {
    storage?: Map<string, string>;
    sessionStorage?: Map<string, string>;
    locationHref?: string;
    fetchImpl?: (url: string, init?: any) => Promise<any>;
  },
) {
  const scriptMatch = indexHtml.match(/<script>([\s\S]*?)<\/script>/);
  if (!scriptMatch) throw new Error("Missing inline script in index.html");
  const code = scriptMatch[1]!.replace(
    /const BGM_SRC\s*=\s*["']data:audio\/mp4;base64,[^"']*["'];/,
    "const BGM_SRC = 'data:audio/mp4;base64,AAAA';",
  );

  const storage = opts?.storage ?? new Map<string, string>();
  const sessStorage = opts?.sessionStorage ?? new Map<string, string>();
  const locUrl = new URL(opts?.locationHref ?? "http://localhost/");
  const elements = new Map<string, any>();
  const windowListeners = new Map<string, Function[]>();
  const rafCallbacks = new Map<number, Function>();
  const activeIntervals = new Set<number>();
  const activeTimeouts = new Set<number>();
  const revokedUrls: string[] = [];
  let nextTimerId = 1;
  let nowMs = 1000;

  const makeCtx = (canvasNode: any) => {
    const pixels = new Uint8ClampedArray(160 * 120 * 4);
    return {
      canvas: canvasNode,
      _pixels: pixels,
      _cleared: 0,
      _drawn: 0,
      _filledRects: 0,
      _texts: [] as string[],
      fillStyle: "#000",
      strokeStyle: "#fff",
      font: "",
      globalAlpha: 1,
      globalCompositeOperation: "source-over",
      lineCap: "butt",
      lineJoin: "miter",
      lineWidth: 1,
      shadowColor: "transparent",
      shadowBlur: 0,
      shadowOffsetY: 0,
      filter: "none",
      setTransform() {},
      save() {},
      restore() {},
      translate() {},
      scale() {},
      rotate() {},
      clearRect() {
        this._cleared++;
      },
      fillRect() {
        this._filledRects++;
        pixels[0] = 255;
        pixels[1] = 210;
        pixels[2] = 180;
        pixels[3] = 255;
      },
      strokeRect() {},
      beginPath() {},
      closePath() {},
      moveTo() {},
      lineTo() {},
      arc() {},
      arcTo() {},
      ellipse() {},
      quadraticCurveTo() {},
      bezierCurveTo() {},
      rect() {},
      fill() {
        pixels[4] = 240;
        pixels[5] = 180;
        pixels[6] = 210;
        pixels[7] = 255;
      },
      stroke() {},
      clip() {},
      fillText(txt: string) {
        this._texts.push(String(txt));
      },
      measureText: (s: string) => ({ width: String(s).length * 8 }),
      drawImage(src: any) {
        this._drawn++;
        pixels[8] = 255;
        pixels[9] = 230;
        pixels[10] = 200;
        pixels[11] = 255;
        if (src && src._fillPixels) {
          src._fillPixels(pixels);
        }
      },
      getImageData: () => ({ data: pixels }),
      putImageData() {},
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
    };
  };

  const makeEl = (id: string, dataset: Record<string, string> = {}) => {
    const classes = new Set<string>();
    const attrs = new Map<string, string>();
    const listeners = new Map<string, Function[]>();
    const node: any = {
      id,
      hidden: id === "ghud" || id === "dlgGcamWrap" || id === "gate",
      textContent: "",
      innerHTML: "",
      value: "",
      src: "",
      srcObject: null,
      muted: false,
      playsInline: false,
      paused: true,
      volume: 1,
      readyState: 4,
      videoWidth: 640,
      videoHeight: 480,
      width: 320,
      height: 180,
      offsetWidth: 300,
      offsetHeight: 200,
      open: false,
      files: [],
      dataset: { ...dataset },
      children: [] as any[],
      parentElement: { dataset: {} as Record<string, string> },
      style: {
        width: "",
        height: "",
        left: "",
        top: "",
        bottom: "",
        background: "",
        props: new Map<string, string>(),
        setProperty(k: string, v: string) {
          this.props.set(k, v);
        },
        getPropertyValue(k: string) {
          return this.props.get(k) ?? "";
        },
      },
      classList: {
        add: (...cs: string[]) => cs.forEach((c) => classes.add(c)),
        remove: (...cs: string[]) => cs.forEach((c) => classes.delete(c)),
        toggle: (c: string, force?: boolean) => {
          const on = force === undefined ? !classes.has(c) : !!force;
          if (on) classes.add(c);
          else classes.delete(c);
          return on;
        },
        contains: (c: string) => classes.has(c),
      },
      setAttribute: (k: string, v: string) => attrs.set(k, v),
      getAttribute: (k: string) => attrs.get(k) ?? null,
      addEventListener: (ev: string, fn: Function) => {
        const list = listeners.get(ev) || [];
        list.push(fn);
        listeners.set(ev, list);
      },
      removeEventListener: (ev: string, fn: Function) => {
        const list = listeners.get(ev) || [];
        const idx = list.indexOf(fn);
        if (idx >= 0) list.splice(idx, 1);
      },
      dispatchEvent: (ev: string, extra: Record<string, any> = {}) => {
        (listeners.get(ev) || [])
          .slice()
          .forEach((fn) => fn({ target: node, preventDefault() {}, ...extra }));
      },
      play: async () => {
        node.paused = false;
      },
      pause: () => {
        node.paused = true;
      },
      showModal: () => {
        node.open = true;
      },
      close: () => {
        node.open = false;
      },
      focus() {},
      click() {
        node.dispatchEvent("click");
      },
      append: (...kids: any[]) => node.children.push(...kids),
      appendChild: (kid: any) => {
        node.children.push(kid);
        return kid;
      },
      querySelector: () => makeEl("sub"),
      closest: (sel: string) => {
        if (sel === "[hidden]") {
          if (id === "gprevDlg") return getEl("dlgGcamWrap").hidden ? {} : null;
          return node.hidden ? node : null;
        }
        return makeEl("dialog");
      },
      getBoundingClientRect: () => ({
        left: 10,
        top: 10,
        right: 110,
        bottom: 50,
        width: 100,
        height: 40,
      }),
      toDataURL: () =>
        makeValidPngDataUrl(node.width || 320, node.height || 180),
    };
    const ctx = makeCtx(node);
    node.getContext = () => ctx;
    node._ctx = ctx;
    return node;
  };

  const getEl = (id: string) => {
    if (!elements.has(id)) elements.set(id, makeEl(id));
    return elements.get(id)!;
  };

  // Pre-build mode buttons & segmented controls so querySelectorAll finds them
  const modeButtons = ["tree", "river", "hearth"].map((m) => {
    const b = makeEl(`mode-${m}`, { mode: m });
    if (m === "tree") b.classList.add("sel");
    return b;
  });

  const segDefs: Record<string, number[]> = {
    dust: [0.6, 1, 1.5],
    snow: [0, 1, 2],
    fw: [0, 1, 2],
    gifts: [6, 12, 20],
  };
  const segContainers: any[] = [];
  const segButtons: any[] = [];
  for (const [key, vals] of Object.entries(segDefs)) {
    const seg = makeEl(`seg-${key}`, { key });
    for (const v of vals) {
      const btn = makeEl(`seg-${key}-${v}`, { v: String(v) });
      btn.parentElement = seg;
      seg.children.push(btn);
      segButtons.push(btn);
    }
    segContainers.push(seg);
  }

  const sensButtons = [0.7, 1, 1.5].map((v) =>
    makeEl(`sens-${v}`, { v: String(v) }),
  );

  const sandbox: any = {
    Math,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    Float32Array,
    Float64Array,
    Uint8Array,
    Int32Array,
    Promise,
    Error,
    JSON,
    console,
    performance: { now: () => nowMs },
    setNow: (t: number) => {
      nowMs = t;
    },
    advanceNow: (dt: number) => {
      nowMs += dt;
      return nowMs;
    },
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
    },
    sessionStorage: {
      getItem: (k: string) => sessStorage.get(k) ?? null,
      setItem: (k: string, v: string) => sessStorage.set(k, v),
    },
    fetch: opts?.fetchImpl,
    navigator: {
      mediaDevices: {
        getUserMedia: async () => ({
          getTracks: () => [{ stop() {}, addEventListener() {} }],
        }),
      },
    },
    setTimeout: (fn: Function) => {
      const id = nextTimerId++;
      activeTimeouts.add(id);
      void fn;
      return id;
    },
    clearTimeout: (id: number) => {
      activeTimeouts.delete(id);
    },
    setInterval: () => {
      const id = nextTimerId++;
      activeIntervals.add(id);
      return id;
    },
    clearInterval: (id: number) => {
      activeIntervals.delete(id);
    },
    requestAnimationFrame: (fn: Function) => {
      const id = nextTimerId++;
      rafCallbacks.set(id, fn);
      return id;
    },
    cancelAnimationFrame: (id: number) => {
      rafCallbacks.delete(id);
    },
    runNextAnimationFrames: (dt = 16) => {
      nowMs += dt;
      const pending = [...rafCallbacks.entries()];
      rafCallbacks.clear();
      for (const [, fn] of pending) {
        fn(nowMs);
      }
    },
    URL: {
      createObjectURL: () => `blob:mock-${nextTimerId++}`,
      revokeObjectURL: (u: string) => {
        revokedUrls.push(u);
      },
    },
    Image: class {
      onload: (() => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      naturalWidth = 120;
      naturalHeight = 90;
      ready = true;
      set src(_v: string) {
        if (this.onload) this.onload();
      }
    },
    location: {
      href: locUrl.href,
      search: locUrl.search,
      origin: locUrl.origin,
      pathname: locUrl.pathname,
    },
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: false }),
    addEventListener: (ev: string, fn: Function) => {
      const list = windowListeners.get(ev) || [];
      list.push(fn);
      windowListeners.set(ev, list);
    },
    removeEventListener: (ev: string, fn: Function) => {
      const list = windowListeners.get(ev) || [];
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    },
    dispatchWindowEvent: (ev: string, payload: Record<string, any> = {}) => {
      (windowListeners.get(ev) || [])
        .slice()
        .forEach((fn) => fn({ preventDefault() {}, ...payload }));
    },
    open: () => ({}),
    document: {
      body: makeEl("body"),
      documentElement: makeEl("html"),
      getElementById: (id: string) => getEl(id),
      createElement: (tag: string) => makeEl(tag),
      querySelector: (sel: string) => getEl(sel),
      querySelectorAll: (sel: string) => {
        if (sel === ".mode") return modeButtons;
        if (sel === ".seg[data-key]" || sel === ".seg") return segContainers;
        if (sel === ".seg[data-key] button") return segButtons;
        if (sel === "#gSens button") return sensButtons;
        return [];
      },
      addEventListener() {},
    },
  };
  sandbox.window = sandbox;
  vm.runInNewContext(code, sandbox);
  return {
    tree: sandbox.__tree,
    getEl,
    sandbox,
    storage,
    modeButtons,
    segContainers,
    segButtons,
    rafCallbacks,
    activeIntervals,
    revokedUrls,
  };
}

const tempDirs: string[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const d of tempDirs.splice(0)) {
    await rm(d, { recursive: true, force: true });
  }
});

async function createTempHost() {
  const dir = await mkdtemp(join(tmpdir(), "christmas-tree-test-"));
  tempDirs.push(dir);
  let persistedState: unknown = null;
  const disposes: (() => void)[] = [];
  const host: WorkbenchHost = {
    listAgents: () => [],
    createSession: async () => ({ sessionId: "s1" }),
    run: async () => ({ sessionId: "s1", queued: false }),
    sessionStatus: () => "idle",
    sessionTitle: () => null,
    sessionResult: async () => ({ status: "completed", text: "", error: null }),
    subscribe: () => () => {},
    dataPaths: () => ({ dataDir: dir, cacheDir: dir, stateDir: dir }),
    socketPath: () => join(dir, "sock"),
    getState: () => persistedState,
    setState: async (next) => {
      persistedState = next;
    },
    log: () => {},
  };
  const open = () => {
    const inst = workbench.modules.Workbench.create({
      use: { host },
      effect: (fn) => disposes.push(fn),
    });
    return inst.api.main;
  };
  return {
    dir,
    host,
    open,
    disposeAll: () => {
      for (const fn of disposes.splice(0)) fn();
    },
  };
}

describe("christmas-tree lifecycle & anti-pattern regressions", () => {
  it("serializes concurrent state updates, rejects stale/same-version out-of-order requests, and persists across reloads", async () => {
    const { open, disposeAll } = await createTempHost();
    const api = open();

    // 1. Concurrent partial updates must be serialized without Read-Modify-Write loss
    const [r1, r2, r3] = await Promise.all([
      api.handle({
        method: "PUT",
        path: "/state",
        query: {},
        headers: {},
        body: {
          mode: "hearth",
          settings: {
            hue: 202,
            snow: 2,
            dust: 1.5,
            gifts: 20,
            fw: 2,
            music: false,
            gestSens: 1.5,
          },
        },
      }),
      api.handle({
        method: "PUT",
        path: "/state",
        query: {},
        headers: {},
        body: {
          greeting: { title: "星夜圣诞", sub: "冬夜 · 愿星光常伴" },
        },
      }),
      api.handle({
        method: "PUT",
        path: "/state",
        query: {},
        headers: {},
        body: {
          photos: [
            "data:image/jpeg;base64,AAA1",
            "data:image/jpeg;base64,AAA2",
          ],
        },
      }),
    ]);

    expect((r1.body as any).ok).toBe(true);
    expect((r2.body as any).ok).toBe(true);
    expect((r3.body as any).ok).toBe(true);

    const afterConcurrent = await api.handle({
      method: "GET",
      path: "/state",
      query: {},
      headers: {},
      body: null,
    });
    const st = (afterConcurrent.body as any).state;
    expect(st.stateRev).toBe(3);
    expect(st.mode).toBe("hearth");
    expect(st.settings.hue).toBe(202);
    expect(st.settings.snow).toBe(2);
    expect(st.settings.dust).toBe(1.5);
    expect(st.settings.gifts).toBe(20);
    expect(st.settings.music).toBe(false);
    expect(st.greeting.title).toBe("星夜圣诞");
    expect(st.greeting.sub).toBe("冬夜 · 愿星光常伴");
    expect(st.photos).toEqual([
      "data:image/jpeg;base64,AAA1",
      "data:image/jpeg;base64,AAA2",
    ]);

    // 2. Same-revision conflict & out-of-order tie-breaking on (stateRev, updatedAt)
    // Tab B sends rev=4, updatedAt=5000 (hue=164) and arrives first
    const tabB = await api.handle({
      method: "PUT",
      path: "/state",
      query: {},
      headers: {},
      body: {
        stateRev: 4,
        updatedAt: 5000,
        settings: { ...st.settings, hue: 164 },
      },
    });
    expect(tabB.status ?? 200).toBe(200);
    expect((tabB.body as any).state.settings.hue).toBe(164);
    expect((tabB.body as any).state.updatedAt).toBe(5000);

    // Tab A had the same stateRev=4 but an older timestamp updatedAt=4500 (hue=24) arriving late
    const tabALate = await api.handle({
      method: "PUT",
      path: "/state",
      query: {},
      headers: {},
      body: {
        stateRev: 4,
        updatedAt: 4500,
        settings: { ...st.settings, hue: 24 },
      },
    });
    expect(tabALate.status).toBe(409);
    expect((tabALate.body as any).conflict).toBe(true);

    // Duplicate same-millisecond timestamp at same stateRev=4 must also be rejected
    const tabADup = await api.handle({
      method: "PUT",
      path: "/state",
      query: {},
      headers: {},
      body: {
        stateRev: 4,
        updatedAt: 5000,
        settings: { ...st.settings, hue: 24 },
      },
    });
    expect(tabADup.status).toBe(409);

    // Older stateRev (< 4) must be rejected
    const staleRev = await api.handle({
      method: "PUT",
      path: "/state",
      query: {},
      headers: {},
      body: {
        stateRev: 2,
        updatedAt: 9000,
        settings: { ...st.settings, hue: 24 },
      },
    });
    expect(staleRev.status).toBe(409);

    // Verify no field tearing occurred: hue is still 164 and updatedAt is still 5000
    // Reopen workbench from disk to verify persistence across host restarts
    const apiReloaded = open();
    const reloaded = await apiReloaded.handle({
      method: "GET",
      path: "/state",
      query: {},
      headers: {},
      body: null,
    });
    const rst = (reloaded.body as any).state;
    expect(rst.stateRev).toBe(4);
    expect(rst.updatedAt).toBe(5000);
    expect(rst.settings.hue).toBe(164);
    expect(rst.mode).toBe("hearth");
    expect(rst.greeting.title).toBe("星夜圣诞");
    expect(rst.photos).toHaveLength(2);

    disposeAll();
  });

  it("handles same-millisecond concurrent snapshot exports and protects in-flight files during quota pruning", async () => {
    const { dir, open, disposeAll } = await createTempHost();
    const api = open();

    // Freeze Date.now() to simulate exact same-millisecond concurrent exports
    const fixedNow = 1764849600000;
    vi.spyOn(Date, "now").mockReturnValue(fixedNow);

    const png1 = makeValidPngDataUrl(640, 360, 0x11);
    const png2 = makeValidPngDataUrl(640, 360, 0x22);
    const png3 = makeValidPngDataUrl(640, 360, 0x33);
    const png4 = makeValidPngDataUrl(640, 360, 0x44);

    // Fire 4 concurrent exports in the same millisecond with maxSnapshots=2
    const results = await Promise.all([
      api.handle({
        method: "POST",
        path: "/snapshots",
        query: {},
        headers: {},
        body: {
          dataUrl: png1,
          hue: 340,
          mode: "tree",
          greetingTitle: "Card 1",
          maxSnapshots: 2,
        },
      }),
      api.handle({
        method: "POST",
        path: "/snapshots",
        query: {},
        headers: {},
        body: {
          dataUrl: png2,
          hue: 24,
          mode: "river",
          greetingTitle: "Card 2",
          maxSnapshots: 2,
        },
      }),
      api.handle({
        method: "POST",
        path: "/snapshots",
        query: {},
        headers: {},
        body: {
          dataUrl: png3,
          hue: 202,
          mode: "hearth",
          greetingTitle: "Card 3",
          maxSnapshots: 2,
        },
      }),
      api.handle({
        method: "POST",
        path: "/snapshots",
        query: {},
        headers: {},
        body: {
          dataUrl: png4,
          hue: 164,
          mode: "tree",
          greetingTitle: "Card 4",
          maxSnapshots: 2,
        },
      }),
    ]);

    const ids = new Set(results.map((r) => (r.body as any).snapshot.id));
    const filenames = new Set(
      results.map((r) => (r.body as any).snapshot.filename),
    );
    // All 4 concurrent same-millisecond exports got unique IDs and filenames
    expect(ids.size).toBe(4);
    expect(filenames.size).toBe(4);

    // Final retained snapshot list respects maxSnapshots=2 and every retained file exists on disk with intact bytes
    const listRes = await api.handle({
      method: "GET",
      path: "/snapshots",
      query: {},
      headers: {},
      body: null,
    });
    const retained = (listRes.body as any).snapshots;
    expect(retained).toHaveLength(2);

    const diskFiles = await readdir(join(dir, "snapshots"));
    expect(diskFiles.sort()).toEqual(
      retained.map((s: any) => s.filename).sort(),
    );

    for (const meta of retained) {
      expect(meta.width).toBe(640);
      expect(meta.height).toBe(360);
      const binRes = await api.handle({
        method: "GET",
        path: `/snapshots/${meta.id}`,
        query: {},
        headers: {},
        body: null,
      });
      expect(binRes.status ?? 200).toBe(200);
      expect(binRes.bytes?.byteLength).toBe(meta.byteLength);
      expect(binRes.bytes?.[0]).toBe(0x89);
      expect(binRes.bytes?.[1]).toBe(0x50);
    }

    disposeAll();
  });

  it("Restores 100% of UI & canvas state across reloads, commits animateHue immediately, and never downgrades user dust setting on slow frames", async () => {
    const indexHtml = readAsset("../workbenches/christmas-tree/ui/index.html");
    const sharedStorage = new Map<string, string>();

    // Session 1: User adjusts preset hue (animateHue), mode, greeting, music, dust=1.5, snow=2, gifts=20, and hangs 5 photos
    const s1 = createInteractiveSandbox(indexHtml, { storage: sharedStorage });

    // Trigger animateHue(202) (冰雪蓝) and do NOT finish the 760ms animation before reload
    s1.tree.animateHue(202, 760);
    // Target hue 202 must be committed immediately to settings & storage even at t=0 of animation
    expect(s1.tree.settings.hue).toBe(202);
    expect(s1.getEl("hue").value).toBe("202");
    expect(s1.getEl("hueVal").textContent).toBe("202°");

    // If user drags the slider during animateHue, hueAnim is cancelled and does not overwrite the slider value on next rAF
    s1.getEl("hue").value = "164";
    s1.getEl("hue").dispatchEvent("input");
    s1.sandbox.runNextAnimationFrames(200);
    expect(s1.tree.settings.hue).toBe(164);
    expect(s1.tree.pal.hue).toBe(164);

    // Select dust=1.5, snow=2, gifts=20, fw=2 via segmented controls
    for (const btn of s1.segButtons) {
      if (
        (btn.parentElement.dataset.key === "dust" && btn.dataset.v === "1.5") ||
        (btn.parentElement.dataset.key === "snow" && btn.dataset.v === "2") ||
        (btn.parentElement.dataset.key === "gifts" && btn.dataset.v === "20") ||
        (btn.parentElement.dataset.key === "fw" && btn.dataset.v === "2")
      ) {
        btn.click();
      }
    }
    expect(s1.tree.settings.dust).toBe(1.5);
    expect(s1.tree.settings.snow).toBe(2);
    expect(s1.tree.settings.gifts).toBe(20);
    expect(s1.tree.settings.fw).toBe(2);

    // Simulate 60 consecutive slow frames (>45ms each) in loop() -> must NOT overwrite settings.dust back to 0.6!
    for (let i = 0; i < 60; i++) {
      s1.sandbox.runNextAnimationFrames(48);
    }
    expect(s1.tree.settings.dust).toBe(1.5);

    // Switch mode to "hearth", toggle music off, customize greeting, and add 5 photos
    s1.tree.setMode("hearth");
    s1.getEl("btnMusic").click();
    s1.tree.setGreeting({
      title: "Aurora Noel",
      sub: "极光夜 · 岁岁常欢愉",
    });
    for (let i = 1; i <= 5; i++) {
      expect(s1.tree.addPhoto(`data:image/jpeg;base64,PHOTO_${i}`)).toBe(true);
    }
    expect(s1.tree.getPhotos()).toHaveLength(5);

    // Session 2: Reload page with the same localStorage and verify immediate restoration & canvas render sync
    const s2 = createInteractiveSandbox(indexHtml, { storage: sharedStorage });
    expect(s2.tree.settings.hue).toBe(164);
    expect(s2.tree.pal.hue).toBe(164);
    expect(s2.tree.settings.dust).toBe(1.5);
    expect(s2.tree.settings.snow).toBe(2);
    expect(s2.tree.settings.gifts).toBe(20);
    expect(s2.tree.settings.fw).toBe(2);
    expect(s2.tree.settings.music).toBe(false);
    expect(s2.tree.mode).toBe("hearth");
    expect(s2.tree.greeting.title).toBe("Aurora Noel");
    expect(s2.tree.greeting.sub).toBe("极光夜 · 岁岁常欢愉");
    expect(s2.tree.getPhotos()).toHaveLength(5);

    // Verify DOM controls are synced immediately on startup without opening dialogs first
    expect(s2.getEl("hue").value).toBe("164");
    expect(s2.getEl("hueVal").textContent).toBe("164°");
    expect(s2.getEl("heroTitle").textContent).toBe("Aurora Noel");
    expect(s2.getEl("phCount").textContent).toBe("· 5");
    expect(s2.getEl("btnMusic").classList.contains("on")).toBe(false);
    expect(s2.getEl("gallery").children.length).toBe(6); // 5 photos + 1 add-tile

    // Step the canvas render and verify all 5 uploaded photos are hung on the tree (not capped at 3)
    s2.tree.endIntro();
    s2.tree.step(1 / 60);
    const activeCards = s2.tree.scene.cards.filter((c: any) => c.ok);
    expect(activeCards).toHaveLength(5);

    // Export snapshot while intro is active and verify non-blank PNG output & state restoration
    s2.tree.startIntro(true);
    expect(s2.tree.intro.on).toBe(true);
    const snap = await s2.tree.exportSnapshot({
      width: 640,
      height: 360,
      download: false,
    });
    expect(snap.ok).toBe(true);
    expect(snap.width).toBe(640);
    expect(snap.height).toBe(360);
    expect(snap.dataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(s2.tree.intro.on).toBe(true);

    // Verify resource cleanup on destroy() / pagehide
    await s2.tree.startGestures();
    expect(s2.tree.gest.on).toBe(true);
    s2.sandbox.dispatchWindowEvent("pagehide");
    expect(s2.tree.isDestroyed).toBe(true);
    expect(s2.tree.gest.on).toBe(false);
    expect(s2.rafCallbacks.size).toBe(0);
    expect(s2.activeIntervals.size).toBe(0);
  });

  it("reuses a single standalone browser server across concurrent /open-browser calls and closes it on dispose", async () => {
    const prevLauncher = process.env.PENGUIN_BROWSER_LAUNCHER;
    process.env.PENGUIN_BROWSER_LAUNCHER = "true";
    const { open, disposeAll } = await createTempHost();
    const api = open();

    try {
      const [b1, b2, b3] = await Promise.all([
        api.handle({
          method: "POST",
          path: "/open-browser",
          query: {},
          headers: {},
          body: null,
        }),
        api.handle({
          method: "POST",
          path: "/open-browser",
          query: {},
          headers: {},
          body: null,
        }),
        api.handle({
          method: "POST",
          path: "/open-browser",
          query: {},
          headers: {},
          body: null,
        }),
      ]);

      expect((b1.body as any).opened).toBe(true);
      const url1 = (b1.body as any).url as string;
      expect(url1).toMatch(
        /^http:\/\/127\.0\.0\.1:\d+\/\?session=[A-Za-z0-9_-]+$/,
      );
      expect((b2.body as any).url).toBe(url1);
      expect((b3.body as any).url).toBe(url1);

      const parsedUrl = new URL(url1);
      const baseOrigin = `${parsedUrl.protocol}//${parsedUrl.host}`;
      const sessionToken = parsedUrl.searchParams.get("session")!;
      expect(sessionToken.length).toBeGreaterThanOrEqual(36);

      // Seed a photo and a snapshot via the workbench API so we can test unauthorized vs authorized access
      const samplePng =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
      await api.handle({
        method: "PUT",
        path: "/state",
        query: {},
        headers: {},
        body: {
          stateRev: 1,
          updatedAt: 1000,
          settings: { hue: 145 },
          greeting: { title: "Secret Greeting", sub: "Private" },
          photos: [samplePng],
        },
      });
      const snapCreated = await api.handle({
        method: "POST",
        path: "/snapshots",
        query: {},
        headers: {},
        body: {
          dataUrl: samplePng,
          width: 320,
          height: 180,
          hue: 145,
          mode: "tree",
          greetingTitle: "Secret Snap",
        },
      });
      const snapId = (snapCreated.body as any).snapshot.id as string;

      // 1. Requests WITHOUT session credentials (or with forged token / forged Referer / malformed encoding) MUST be rejected with 401
      const unauthPage = await fetch(`${baseOrigin}/`);
      expect(unauthPage.status).toBe(401);

      const unauthClassicPage = await fetch(`${baseOrigin}/classic.html`);
      expect(unauthClassicPage.status).toBe(401);

      const unauthStateGet = await fetch(`${baseOrigin}/api/state`);
      expect(unauthStateGet.status).toBe(401);
      const unauthStateBody = await unauthStateGet.json();
      expect(unauthStateBody.ok).toBe(false);
      expect(unauthStateBody.state).toBeUndefined();

      const forgedStateGet = await fetch(`${baseOrigin}/api/state`, {
        headers: {
          "x-standalone-session": "forged-wrong-token",
          authorization: "Bearer forged-wrong-token",
          cookie: "xm_standalone_session=forged-wrong-token",
          referer: `${baseOrigin}/?session=${sessionToken}`,
        },
      });
      expect(forgedStateGet.status).toBe(401);

      // Forged Referer alone (without Cookie or session header/query) must NOT bypass auth
      const forgedRefererOnly = await fetch(`${baseOrigin}/api/state`, {
        headers: {
          referer: `${baseOrigin}/?session=${sessionToken}`,
        },
      });
      expect(forgedRefererOnly.status).toBe(401);

      // Malformed percent-encoding in query/cookie must NOT crash the server and must return 401
      const malformedRes = await fetch(
        `${baseOrigin}/api/state?session=%E0%A4%A`,
        {
          headers: { cookie: "xm_standalone_session=%E0%A4%A" },
        },
      );
      expect(malformedRes.status).toBe(401);

      const unauthStatePut = await fetch(`${baseOrigin}/api/state`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          stateRev: 99,
          updatedAt: 99999,
          settings: { hue: 0 },
          greeting: { title: "Hacked", sub: "Hacked" },
        }),
      });
      expect(unauthStatePut.status).toBe(401);

      const unauthStatePost = await fetch(`${baseOrigin}/api/state`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reset: true }),
      });
      expect(unauthStatePost.status).toBe(401);

      const unauthOpenBrowser = await fetch(`${baseOrigin}/api/open-browser`, {
        method: "POST",
      });
      expect(unauthOpenBrowser.status).toBe(401);

      const unauthSnapsList = await fetch(`${baseOrigin}/api/snapshots`);
      expect(unauthSnapsList.status).toBe(401);

      const unauthSnapGet = await fetch(
        `${baseOrigin}/api/snapshots/${encodeURIComponent(snapId)}`,
      );
      expect(unauthSnapGet.status).toBe(401);

      const unauthSnapPost = await fetch(`${baseOrigin}/api/snapshots`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ dataUrl: samplePng, width: 100, height: 100 }),
      });
      expect(unauthSnapPost.status).toBe(401);

      const unauthSnapDel = await fetch(
        `${baseOrigin}/api/snapshots/${encodeURIComponent(snapId)}`,
        { method: "DELETE" },
      );
      expect(unauthSnapDel.status).toBe(401);

      // 2. Opening the fallback page with the issued session URL succeeds and issues an HttpOnly session cookie
      const htmlRes = await fetch(url1);
      expect(htmlRes.status).toBe(200);
      const fetchedHtml = await htmlRes.text();
      expect(fetchedHtml).toContain("<!doctype html>");
      const setCookieHeader = htmlRes.headers.get("set-cookie") || "";
      expect(setCookieHeader).toContain(
        `xm_standalone_session=${sessionToken}`,
      );
      expect(setCookieHeader).toContain("HttpOnly");
      const cookiePair = setCookieHeader.split(";")[0]!;

      // 3. Authenticated fallback session (via session Cookie or x-standalone-session header) can read & update state and snapshots
      const apiStateRes = await fetch(`${baseOrigin}/api/state`, {
        headers: { cookie: cookiePair },
      });
      expect(apiStateRes.status).toBe(200);
      const stateJson = await apiStateRes.json();
      expect(stateJson.ok).toBe(true);
      expect(stateJson.state.settings.hue).toBe(145);
      expect(stateJson.state.photos).toEqual([samplePng]);

      // 4. End-to-end UI script execution inside the opened standalone page (even in a cookieless browser environment):
      //    hydrates state, updates settings, exports snapshot, and preserves ?session=<token> on classic.html link
      const standaloneSessionStore = new Map<string, string>();
      const standaloneUi = createInteractiveSandbox(fetchedHtml, {
        locationHref: url1,
        sessionStorage: standaloneSessionStore,
        fetchImpl: (relUrl: string, init?: any) => {
          const resolved = new URL(relUrl, url1).toString();
          return fetch(resolved, init);
        },
      });
      // Wait for initial hydration (or trigger hydration and verify memory state)
      await standaloneUi.tree.hydrateFromBackend();
      expect(standaloneUi.tree.stateRev).toBe(1);
      expect(standaloneUi.tree.settings.hue).toBe(145);
      expect(standaloneUi.tree.getPhotos()).toEqual([samplePng]);
      expect(standaloneSessionStore.get("xm2.standaloneSession")).toBe(
        sessionToken,
      );
      expect(standaloneUi.getEl("linkClassic").getAttribute("href")).toBe(
        `classic.html?session=${encodeURIComponent(sessionToken)}`,
      );

      standaloneUi.tree.setHue(210);
      await standaloneUi.tree.flushSync();

      const exportedSnap = await standaloneUi.tree.exportSnapshot({
        width: 320,
        height: 180,
        download: false,
      });
      expect(exportedSnap.ok).toBe(true);
      expect(exportedSnap.snapshot?.id).toBeTruthy();

      // Verify classic.html is also accessible via the link href (or cookie)
      const classicRes = await fetch(
        `${baseOrigin}/${standaloneUi.getEl("linkClassic").getAttribute("href")}`,
      );
      expect(classicRes.status).toBe(200);
      expect(await classicRes.text()).toContain("<!doctype html>");

      const authSnapRes = await fetch(
        `${baseOrigin}/api/snapshots/${encodeURIComponent(snapId)}`,
        { headers: { cookie: cookiePair } },
      );
      expect(authSnapRes.status).toBe(200);
      expect(authSnapRes.headers.get("content-type")).toBe("image/png");

      const verifyAfterUi = await fetch(`${baseOrigin}/api/state`, {
        headers: { cookie: cookiePair },
      });
      const verifyJson = await verifyAfterUi.json();
      expect(verifyJson.state.settings.hue).toBe(210);
      expect(verifyJson.state.snapshots.length).toBeGreaterThanOrEqual(2);
    } finally {
      if (prevLauncher === undefined) {
        delete process.env.PENGUIN_BROWSER_LAUNCHER;
      } else {
        process.env.PENGUIN_BROWSER_LAUNCHER = prevLauncher;
      }
      disposeAll();
    }
  });

  it("returns opened: false when no desktop launcher is available and shows explicit failure notice in UI without falsely claiming the browser opened", async () => {
    const indexHtml = readAsset("../workbenches/christmas-tree/ui/index.html");
    const prevLauncher = process.env.PENGUIN_BROWSER_LAUNCHER;
    const prevPath = process.env.PATH;
    const { open, disposeAll } = await createTempHost();
    const api = open();

    try {
      // 1. Environment with no desktop launcher in PATH (ENOENT)
      delete process.env.PENGUIN_BROWSER_LAUNCHER;
      process.env.PATH = "";
      const resNoPath = await api.handle({
        method: "POST",
        path: "/open-browser",
        query: {},
        headers: {},
        body: null,
      });
      const bodyNoPath = resNoPath.body as {
        ok: boolean;
        url: string;
        opened: boolean;
        error?: string;
      };
      expect(bodyNoPath.ok).toBe(true);
      expect(bodyNoPath.opened).toBe(false);
      expect(bodyNoPath.url).toMatch(
        /^http:\/\/127\.0\.0\.1:\d+\/\?session=[A-Za-z0-9_-]+$/,
      );
      expect(bodyNoPath.error).toBeTruthy();

      // 2. Environment where launcher command exits non-zero (e.g. headless xdg-open failure)
      process.env.PATH = prevPath;
      process.env.PENGUIN_BROWSER_LAUNCHER = "false";
      const resExitFail = await api.handle({
        method: "POST",
        path: "/open-browser",
        query: {},
        headers: {},
        body: null,
      });
      const bodyExitFail = resExitFail.body as {
        ok: boolean;
        url: string;
        opened: boolean;
        error?: string;
      };
      expect(bodyExitFail.ok).toBe(true);
      expect(bodyExitFail.opened).toBe(false);
      expect(bodyExitFail.error).toContain("退出码");

      // 3. UI check when desktop launcher fails (opened: false):
      // Clicking "在系统浏览器打开" or camera fallback must show explicit failure notice and NEVER claim it opened!
      const uiNoLauncher = createInteractiveSandbox(indexHtml, {
        fetchImpl: async (url: string, init?: any) => {
          const method = init?.method || "GET";
          const path = url.replace(/^\.\.\/api/, "");
          const res = await api.handle({
            method,
            path,
            query: {},
            headers: {},
            body: null,
          });
          return {
            ok: (res.status ?? 200) < 400,
            status: res.status ?? 200,
            json: async () => res.body,
          };
        },
      });

      const openedResult = await uiNoLauncher.tree.openInSystemBrowser(false);
      expect(openedResult).toBe(false);
      const toastText = uiNoLauncher.getEl("toast").textContent;
      const gstatText = uiNoLauncher.getEl("gStatTxt").textContent;
      expect(toastText).toContain("无法自动打开系统浏览器");
      expect(toastText).toContain(bodyExitFail.url);
      expect(toastText).not.toContain("已在系统浏览器");
      expect(gstatText).toContain("无法自动打开系统浏览器");

      // Also verify camera permission denial fallback when launcher fails does NOT falsely toast "已为你唤起系统浏览器"
      uiNoLauncher.sandbox.navigator.mediaDevices.getUserMedia = async () => {
        const err = new Error("Permission denied");
        err.name = "NotAllowedError";
        throw err;
      };
      const camStarted = await uiNoLauncher.tree.startGestures();
      expect(camStarted).toBe(false);
      expect(uiNoLauncher.getEl("toast").textContent).toContain(
        "无法自动打开系统浏览器",
      );
      expect(uiNoLauncher.getEl("toast").textContent).not.toContain(
        "已为你唤起系统浏览器",
      );

      // 4. When desktop launcher succeeds (exit 0), API returns opened: true and UI shows success
      process.env.PENGUIN_BROWSER_LAUNCHER = "true";
      const openedSuccess = await uiNoLauncher.tree.openInSystemBrowser(false);
      expect(openedSuccess).toBe(true);
      expect(uiNoLauncher.getEl("toast").textContent).toContain(
        "已在系统浏览器中打开电子圣诞树",
      );
    } finally {
      process.env.PATH = prevPath;
      if (prevLauncher === undefined) {
        delete process.env.PENGUIN_BROWSER_LAUNCHER;
      } else {
        process.env.PENGUIN_BROWSER_LAUNCHER = prevLauncher;
      }
      disposeAll();
    }
  });

  it("hydrates empty standalone-browser localStorage from backend /api/state while preventing stale GET responses from overwriting newer local edits", async () => {
    const indexHtml = readAsset("../workbenches/christmas-tree/ui/index.html");
    const { open, disposeAll } = await createTempHost();
    const api = open();

    // Seed backend state (simulating state saved in the PenguinHarness workbench)
    await api.handle({
      method: "PUT",
      path: "/state",
      query: {},
      headers: {},
      body: {
        stateRev: 3,
        updatedAt: 5000,
        mode: "river",
        zoom: 1.12,
        settings: {
          hue: 278,
          dust: 1.5,
          snow: 2,
          gifts: 20,
          fw: 2,
          music: false,
          gestSens: 1.5,
        },
        greeting: {
          title: "Stardust River",
          sub: "星河 · 愿长夜温柔",
        },
        photos: [
          "data:image/jpeg;base64,RIVER_1",
          "data:image/jpeg;base64,RIVER_2",
        ],
      },
    });

    // 1. Standalone browser opens with fresh empty localStorage -> hydrates from backend
    const freshStorage = new Map<string, string>();
    const standalone = createInteractiveSandbox(indexHtml, {
      storage: freshStorage,
      fetchImpl: async (url: string, init?: any) => {
        const method = init?.method || "GET";
        const path = url.replace(/^\.\.\/api/, "");
        const body = init?.body ? JSON.parse(init.body) : null;
        const res = await api.handle({
          method,
          path,
          query: {},
          headers: {},
          body,
        });
        return {
          ok: (res.status ?? 200) < 400,
          status: res.status ?? 200,
          json: async () => res.body,
        };
      },
    });

    await standalone.tree.hydrateFromBackend();
    expect(standalone.tree.mode).toBe("river");
    expect(standalone.tree.settings.hue).toBe(278);
    expect(standalone.tree.settings.dust).toBe(1.5);
    expect(standalone.tree.settings.snow).toBe(2);
    expect(standalone.tree.settings.gifts).toBe(20);
    expect(standalone.tree.settings.music).toBe(false);
    expect(standalone.tree.greeting.title).toBe("Stardust River");
    expect(standalone.tree.getPhotos()).toEqual([
      "data:image/jpeg;base64,RIVER_1",
      "data:image/jpeg;base64,RIVER_2",
    ]);

    // 2. If user makes a newer local edit (stateRev becomes 4) before a delayed stale GET (stateRev=3) resolves,
    // the stale GET must NOT overwrite the user's newer local edit!
    let resolveDelayedGet: ((v: any) => void) | null = null;
    const delayedSandbox = createInteractiveSandbox(indexHtml, {
      storage: freshStorage,
      fetchImpl: async (url: string, init?: any) => {
        const method = init?.method || "GET";
        if (method === "GET" && url.endsWith("/state")) {
          return new Promise((r) => {
            resolveDelayedGet = r;
          });
        }
        return { ok: true, status: 200, json: async () => ({ ok: true }) };
      },
    });

    // User edits hue to 24 locally while initial GET is still in flight
    delayedSandbox.tree.setHue(24);
    expect(delayedSandbox.tree.settings.hue).toBe(24);

    // Now the stale GET (stateRev=3, hue=278) resolves
    resolveDelayedGet!({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        state: {
          stateRev: 3,
          updatedAt: 5000,
          mode: "river",
          settings: {
            hue: 278,
            dust: 1,
            snow: 1,
            gifts: 12,
            fw: 1,
            music: true,
            gestSens: 1,
          },
        },
      }),
    });
    await new Promise((r) => setTimeout(r, 10));

    // Newer local hue (24) is preserved, NOT clobbered by stale GET (278)
    expect(delayedSandbox.tree.settings.hue).toBe(24);
    expect(delayedSandbox.tree.pal.hue).toBe(24);

    disposeAll();
  });

  it("synchronizes rejected client memory state, UI controls, and localStorage on 409 save conflict so subsequent edits to other fields never write stale values back", async () => {
    const indexHtml = readAsset("../workbenches/christmas-tree/ui/index.html");
    const { open, disposeAll } = await createTempHost();
    const api = open();

    const makeFetch = () => async (url: string, init?: any) => {
      const method = init?.method || "GET";
      const path = url.replace(/^\.\.\/api/, "");
      const body = init?.body ? JSON.parse(init.body) : null;
      const res = await api.handle({
        method,
        path,
        query: {},
        headers: {},
        body,
      });
      return {
        ok: (res.status ?? 200) < 400,
        status: res.status ?? 200,
        json: async () => res.body,
      };
    };

    // Seed baseline state (stateRev: 1, updatedAt: 1000)
    await api.handle({
      method: "PUT",
      path: "/state",
      query: {},
      headers: {},
      body: {
        stateRev: 1,
        updatedAt: 1000,
        mode: "tree",
        settings: {
          hue: 340,
          dust: 1,
          snow: 1,
          gifts: 12,
          fw: 1,
          music: true,
          gestSens: 1,
        },
        greeting: {
          title: "Merry Christmas",
          sub: "圣诞夜 · 点亮冬日心愿",
        },
      },
    });

    const storageA = new Map<string, string>();
    const storageB = new Map<string, string>();
    const pageA = createInteractiveSandbox(indexHtml, {
      storage: storageA,
      fetchImpl: makeFetch(),
    });
    const pageB = createInteractiveSandbox(indexHtml, {
      storage: storageB,
      fetchImpl: makeFetch(),
    });
    await pageA.tree.hydrateFromBackend();
    await pageB.tree.hydrateFromBackend();
    expect(pageA.tree.stateRev).toBe(1);
    expect(pageB.tree.stateRev).toBe(1);

    // 1. Page B updates hue to 180 at t=2000 (stateRev: 2, updatedAt: 2000) and saves first
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(2000);
    pageB.tree.setHue(180);
    await pageB.tree.flushSync();
    expect(pageB.tree.stateRev).toBe(2);
    expect(pageB.tree.updatedAt).toBe(2000);
    expect(pageB.tree.settings.hue).toBe(180);

    // 2. Old Page A updates hue to 30 with an older timestamp (stateRev: 2, updatedAt: 1500)
    nowSpy.mockReturnValue(1500);
    pageA.tree.setHue(30);
    await pageA.tree.flushSync();

    // Verify Page A immediately reconciled its memory state, UI controls, and localStorage to server's hue: 180
    expect(pageA.tree.settings.hue).toBe(180);
    expect(pageA.tree.pal.hue).toBe(180);
    expect(pageA.tree.stateRev).toBe(2);
    expect(pageA.tree.updatedAt).toBe(2000);
    expect(pageA.getEl("hue").value).toBe("180");
    expect(pageA.getEl("hueVal").textContent).toBe("180°");
    expect(JSON.parse(storageA.get("xm2.settings")!).hue).toBe(180);
    expect(JSON.parse(storageA.get("xm2.stateMeta")!)).toEqual({
      stateRev: 2,
      updatedAt: 2000,
    });

    // 3. User on Page A now edits greeting title and toggles snow=2, then saves
    nowSpy.mockReturnValue(2500);
    pageA.tree.setGreeting({ title: "星愿成真 · 2026" });
    for (const btn of pageA.segButtons) {
      if (btn.parentElement.dataset.key === "snow" && btn.dataset.v === "2") {
        btn.click();
      }
    }
    await pageA.tree.flushSync();

    expect(pageA.tree.settings.hue).toBe(180);
    expect(pageA.tree.settings.snow).toBe(2);
    expect(pageA.tree.greeting.title).toBe("星愿成真 · 2026");
    expect(pageA.tree.stateRev).toBe(4);

    // 4. Reload page and verify server state: both hue=180 and new title/snow are preserved, stale hue=30 was never written back
    const serverStateRes = await api.handle({
      method: "GET",
      path: "/state",
      query: {},
      headers: {},
      body: null,
    });
    const serverState = (serverStateRes.body as any).state;
    expect(serverState.settings.hue).toBe(180);
    expect(serverState.settings.snow).toBe(2);
    expect(serverState.greeting.title).toBe("星愿成真 · 2026");

    const reloadedStorage = new Map<string, string>(storageA);
    const pageReloaded = createInteractiveSandbox(indexHtml, {
      storage: reloadedStorage,
      fetchImpl: makeFetch(),
    });
    await pageReloaded.tree.hydrateFromBackend();
    expect(pageReloaded.tree.settings.hue).toBe(180);
    expect(pageReloaded.tree.pal.hue).toBe(180);
    expect(pageReloaded.tree.settings.snow).toBe(2);
    expect(pageReloaded.tree.greeting.title).toBe("星愿成真 · 2026");
    expect(pageReloaded.getEl("hue").value).toBe("180");
    expect(pageReloaded.getEl("heroTitle").textContent).toBe("星愿成真 · 2026");

    disposeAll();
  });
});
