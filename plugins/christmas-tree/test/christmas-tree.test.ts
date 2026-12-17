import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import workbench from "../workbenches/christmas-tree/index";

const readAsset = (rel: string) =>
  readFileSync(new URL(rel, import.meta.url), "utf8");

function createUiSandbox(indexHtml: string) {
  const scriptMatch = indexHtml.match(/<script>([\s\S]*?)<\/script>/);
  if (!scriptMatch) throw new Error("Missing inline script in index.html");
  // Replace the huge base64 BGM literal so VM compilation is instantaneous
  const code = scriptMatch[1]!.replace(
    /const BGM_SRC\s*=\s*["']data:audio\/mp4;base64,[^"']*["'];/,
    "const BGM_SRC = 'data:audio/mp4;base64,AAAA';",
  );

  const elements = new Map<string, any>();
  const makeCtx = () => {
    const pixels = new Uint8ClampedArray(160 * 120 * 4);
    let lastDrawSrc: any = null;
    return {
      canvas: { width: 160, height: 120 },
      _pixels: pixels,
      _cleared: 0,
      _drawn: 0,
      setTransform() {},
      save() {},
      restore() {},
      translate() {},
      scale() {},
      rotate() {},
      clearRect() {
        this._cleared++;
      },
      fillRect() {},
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
      fill() {},
      stroke() {},
      clip() {},
      fillText() {},
      measureText: () => ({ width: 10 }),
      drawImage(src: any) {
        this._drawn++;
        lastDrawSrc = src;
        if (src && src._fillPixels) {
          src._fillPixels(pixels);
        }
      },
      getImageData: () => ({ data: pixels }),
      putImageData() {},
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      get lastDrawSrc() {
        return lastDrawSrc;
      },
    };
  };

  const makeEl = (id: string) => {
    const classes = new Set<string>();
    const attrs = new Map<string, string>();
    const listeners = new Map<string, Function[]>();
    const ctx = makeCtx();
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
      readyState: 4,
      videoWidth: 640,
      videoHeight: 480,
      width: 160,
      height: 120,
      offsetWidth: 300,
      offsetHeight: 200,
      open: false,
      dataset: {},
      children: [],
      parentElement: { dataset: {} },
      style: {
        width: "",
        height: "",
        left: "",
        top: "",
        bottom: "",
        background: "",
        setProperty() {},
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
      dispatchEvent: (ev: string) => {
        (listeners.get(ev) || []).slice().forEach((fn) => fn({ target: node }));
      },
      getContext: () => ctx,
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
      click() {},
      append: (...kids: any[]) => node.children.push(...kids),
      appendChild: (kid: any) => node.children.push(kid),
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
    };
    return node;
  };

  const getEl = (id: string) => {
    if (!elements.has(id)) elements.set(id, makeEl(id));
    return elements.get(id)!;
  };

  let nowMs = 1000;
  const storage = new Map<string, string>();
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
    navigator: {
      mediaDevices: {
        getUserMedia: async () => ({
          getTracks: () => [{ stop() {}, addEventListener() {} }],
        }),
      },
    },
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    URL: {
      createObjectURL: () => "blob:mock",
      revokeObjectURL() {},
    },
    Image: class {
      onload: (() => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      naturalWidth = 100;
      naturalHeight = 100;
      ready = true;
      set src(_v: string) {
        if (this.onload) this.onload();
      }
    },
    location: { href: "http://localhost/" },
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: false }),
    addEventListener() {},
    removeEventListener() {},
    open: () => ({}),
    document: {
      body: makeEl("body"),
      documentElement: makeEl("html"),
      getElementById: (id: string) => getEl(id),
      createElement: (tag: string) => makeEl(tag),
      querySelector: (sel: string) => getEl(sel),
      querySelectorAll: () => [],
      addEventListener() {},
    },
  };
  sandbox.window = sandbox;
  vm.runInNewContext(code, sandbox);
  return { tree: sandbox.__tree, getEl, sandbox };
}

describe("christmas-tree workbench", () => {
  it("answers GET /health and returns 404 for unknown routes", async () => {
    const mod = workbench.modules.Workbench.create();
    const health = await mod.api.main.handle({
      method: "GET",
      path: "/health",
      query: {},
      body: undefined,
      headers: {},
    });
    expect(health).toEqual({
      body: { ok: true, app: "christmas-tree" },
    });

    const missing = await mod.api.main.handle({
      method: "GET",
      path: "/unknown",
      query: {},
      body: undefined,
      headers: {},
    });
    expect(missing.status).toBe(404);
  });

  it("ships valid plugin and workbench manifests with UI entry files", () => {
    const pkg = JSON.parse(readAsset("../package.json"));
    expect(pkg.name).toBe("@penguinharness/christmas-tree");

    const wbPkg = JSON.parse(
      readAsset("../workbenches/christmas-tree/package.json"),
    );
    expect(wbPkg.penguin.appCenter.show).toBe(true);
    expect(
      wbPkg.penguin.modules[0].contributes["WebModule.sessionTabs"][0].id,
    ).toBe("christmas-tree.main");

    const indexHtml = readAsset("../workbenches/christmas-tree/ui/index.html");
    expect(indexHtml).toContain("<!doctype html>");
    expect(indexHtml).toContain("Merry Christmas");
    expect(indexHtml).toContain('id="dlgGcamWrap"');
    expect(indexHtml).toContain('id="gprevDlg"');
  });

  it("classifies hand trajectories and applies swipeX, swipeY, circle, and push gestures", () => {
    const indexHtml = readAsset("../workbenches/christmas-tree/ui/index.html");
    const { tree, getEl, sandbox } = createUiSandbox(indexHtml);

    // 1. Horizontal swipe right -> swipeX (+1)
    const swipeRightPts = [
      { x: 0.2, y: 0.5, t: 100 },
      { x: 0.3, y: 0.5, t: 180 },
      { x: 0.42, y: 0.51, t: 260 },
      { x: 0.55, y: 0.5, t: 340 },
    ];
    expect(tree.classifyPath(swipeRightPts, 1)).toEqual({
      kind: "swipeX",
      sign: 1,
    });

    // 2. Vertical swipe up -> swipeY (-1)
    const swipeUpPts = [
      { x: 0.5, y: 0.7, t: 100 },
      { x: 0.5, y: 0.55, t: 180 },
      { x: 0.51, y: 0.4, t: 260 },
      { x: 0.5, y: 0.25, t: 340 },
    ];
    expect(tree.classifyPath(swipeUpPts, 1)).toEqual({
      kind: "swipeY",
      sign: -1,
    });

    // 3. Circular trajectory -> circle
    const circlePts = Array.from({ length: 16 }, (_, i) => {
      const ang = (i / 15) * Math.PI * 1.8;
      return {
        x: 0.5 + Math.cos(ang) * 0.18,
        y: 0.5 + Math.sin(ang) * 0.18,
        t: 100 + i * 40,
      };
    });
    const circleHit = tree.classifyPath(circlePts, 1);
    expect(circleHit?.kind).toBe("circle");

    // 4. applyGesture updates tree state and syncs both HUD and dialog labels
    sandbox.setNow(2000);
    expect(tree.applyGesture("swipeX", 1)).toBe(true);
    expect(getEl("gname").textContent).toContain("挥手");
    expect(getEl("dlgGname").textContent).toContain("挥手");
    // Cooldown prevents duplicate fire right away
    expect(tree.applyGesture("swipeX", 1)).toBe(false);

    sandbox.setNow(4000);
    const prevSparks = tree.fw.sparks.length;
    expect(tree.applyGesture("circle", 1)).toBe(true);
    expect(tree.fw.sparks.length).toBeGreaterThan(prevSparks);

    sandbox.setNow(6000);
    expect(tree.applyGesture("push", 1)).toBe(true);
    expect(tree.waveOn).toBe(true);
  });

  it("manages camera stream lifecycle, fallback constraints, dialog preview sync, and cleanup", async () => {
    const indexHtml = readAsset("../workbenches/christmas-tree/ui/index.html");
    const { tree, getEl, sandbox } = createUiSandbox(indexHtml);

    let stopped = 0;
    let constraintTries = 0;
    sandbox.navigator.mediaDevices.getUserMedia = async (constraints: any) => {
      constraintTries++;
      // Fail first constraint with OverconstrainedError to test fallback
      if (constraintTries === 1 && constraints?.video?.facingMode) {
        const err = new Error("Overconstrained");
        err.name = "OverconstrainedError";
        throw err;
      }
      return {
        getTracks: () => [
          {
            stop() {
              stopped++;
            },
            addEventListener() {},
          },
        ],
      };
    };

    // Start while intro is on -> should automatically end intro and unhide both HUD and dialog preview
    tree.startIntro(true);
    expect(tree.intro.on).toBe(true);

    const ok = await tree.startGestures();
    expect(ok).toBe(true);
    expect(constraintTries).toBe(2);
    expect(tree.intro.on).toBe(false);
    expect(tree.gest.on).toBe(true);
    expect(getEl("ghud").hidden).toBe(false);
    expect(getEl("dlgGcamWrap").hidden).toBe(false);
    expect(getEl("gToggle").textContent).toBe("关闭摄像头");

    // Feed a synthetic frame with a skin-colored hand patch and verify both previews draw
    const fakeFrame = {
      _fillPixels(pixels: Uint8ClampedArray) {
        pixels.fill(10);
        for (let y = 30; y < 70; y++) {
          for (let x = 50; x < 90; x++) {
            const idx = (y * 160 + x) * 4;
            pixels[idx] = 215; // R
            pixels[idx + 1] = 155; // G
            pixels[idx + 2] = 125; // B
            pixels[idx + 3] = 255;
          }
        }
      },
    };
    const dlgCtx = getEl("gprevDlg").getContext();
    const drawnBefore = dlgCtx._drawn;
    tree.gestFrame(sandbox.advanceNow(50), fakeFrame);
    expect(tree.gest.found).toBe(true);
    expect(dlgCtx._drawn).toBeGreaterThan(drawnBefore);

    // Even when no hand is found, dialog preview still updates with the live camera frame
    const emptyFrame = {
      _fillPixels(pixels: Uint8ClampedArray) {
        pixels.fill(0);
      },
    };
    const drawnBeforeEmpty = dlgCtx._drawn;
    tree.gestFrame(sandbox.advanceNow(50), emptyFrame);
    expect(tree.gest.found).toBe(false);
    expect(dlgCtx._drawn).toBeGreaterThan(drawnBeforeEmpty);

    // Stop gestures -> tracks stopped, video srcObject cleared, HUD & dialog preview hidden
    tree.stopGestures();
    expect(tree.gest.on).toBe(false);
    expect(stopped).toBe(1);
    expect(getEl("gvideo").srcObject).toBeNull();
    expect(getEl("ghud").hidden).toBe(true);
    expect(getEl("dlgGcamWrap").hidden).toBe(true);
    expect(getEl("gToggle").textContent).toBe("开启摄像头");
  });
});
