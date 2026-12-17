/* ------------------------------------------------------------------ *
 * 企鹅小屋 · 场景层（二维游戏美术包 v2）
 *
 * 美术：房间是 1536×1024 的精细二维插画 PNG（窗帘开 / 合配对两张），
 *       企鹅是一张 3 列 × 2 行、每格 512×512 的透明 PNG 图集：
 *       从左到右、从上到下是 观察 / 读书 / 点心 / 游戏 / 休息 / 互动。
 *
 * 坐标：一律用「画面宽高的 0—1 归一化值」，原点左上角。背景、角色、
 *       热点、光晕、气泡共用这一套坐标，页面再按 3:2 等比缩放舞台，
 *       所以窗口怎么变都对齐。
 *
 * 动作：六张是姿势图而不是行走序列，所以位置切换用「短暂渐隐 + 换位 +
 *       渐显」，不做滑行动画，不让角色穿过家具；站定后只加很轻的呼吸。
 * ------------------------------------------------------------------ */

(function () {
  "use strict";

  const W = 1536;
  const H = 1024;

  /* ---------------------------- 图集 ---------------------------- */

  const ATLAS = {
    src: "assets/penguin-poses.png",
    cell: 512,
    cols: 3,
    rows: 2,
    /** 单帧高度占舞台高度的比例（锚点在脚底，高度只影响大小） */
    height: 0.25,
    frames: {
      stand: { col: 0, row: 0, anchor: [0.52, 0.9] },
      read: { col: 1, row: 0, anchor: [0.52, 0.89] },
      eat: { col: 2, row: 0, anchor: [0.52, 0.89] },
      play: { col: 0, row: 1, anchor: [0.52, 0.89] },
      sleep: { col: 1, row: 1, anchor: [0.52, 0.86] },
      wave: { col: 2, row: 1, anchor: [0.52, 0.9] },
    },
    /** 各姿势在世界里保持同一体型，只做极小的差别 */
    scale: {
      stand: 1,
      wave: 1,
      read: 0.97,
      eat: 0.97,
      play: 0.97,
      sleep: 0.96,
    },
    aliases: {
      idle: "stand",
      look: "stand",
      walk: "stand",
      sit: "read",
      stretch: "wave",
      rest: "sleep",
    },
  };

  /* ---------------------------- 房间 ---------------------------- *
   * lights  底图里画着暖灯的位置；开灯只叠加光晕，不改变底图
   * screen  电视屏幕区域（客厅，玩游戏时点亮）
   * spots   行为落点：foot = 脚底在画面里的归一化位置
   * hotspots 可点家具：rect = [x, y, w, h]
   * ------------------------------------------------------------------ */

  const ROOMS = {
    bedroom: {
      label: "卧室兼书房",
      short: "卧室",
      bg: {
        open: "assets/bedroom-open.png",
        closed: "assets/bedroom-closed.png",
      },
      lights: [
        { center: [0.512, 0.298], radius: 0.17 }, // 书桌上的黄铜台灯
        { center: [0.907, 0.394], radius: 0.105 }, // 床头灯的暖光
      ],
      screen: null,
      spots: {
        idle: { foot: [0.425, 0.795] },
        read: { foot: [0.472, 0.815] },
        look: { foot: [0.334, 0.712] },
        desk: { foot: [0.468, 0.641] },
        shelf: { foot: [0.236, 0.792] },
        guide: { foot: [0.6, 0.9] },
        eat: { foot: [0.5, 0.862] },
        play: { foot: [0.548, 0.838] },
        stretch: { foot: [0.396, 0.858] },
        rest: { foot: [0.725, 0.605] },
      },
      hotspots: [
        {
          id: "shelf",
          label: "书架",
          rect: [0.03, 0.1, 0.26, 0.68],
          shot: "shelf",
        },
        {
          id: "desk",
          label: "书桌",
          rect: [0.29, 0.35, 0.26, 0.31],
          shot: "desk",
        },
        {
          id: "table",
          label: "翻开桌上的图鉴",
          rect: [0.545, 0.68, 0.185, 0.19],
          shot: "snack",
        },
        {
          id: "bed",
          label: "躺到床上",
          rect: [0.63, 0.36, 0.26, 0.28],
          shot: "bed",
        },
        {
          id: "window",
          label: "窗帘",
          rect: [0.3, 0.055, 0.25, 0.3],
          shot: "window",
          priority: 10,
        },
        {
          id: "lamp",
          label: "台灯暖光",
          rect: [0.855, 0.315, 0.115, 0.2],
          shot: "lamp",
          priority: 20,
        },
      ],
    },
    living: {
      label: "客厅",
      short: "客厅",
      bg: {
        open: "assets/living-open.png",
        closed: "assets/living-closed.png",
      },
      lights: [
        { center: [0.535, 0.332], radius: 0.2 }, // 落地灯
        { center: [0.79, 0.44], radius: 0.1 }, // 电视柜一侧的暖光
      ],
      screen: [0.8, 0.375, 0.125, 0.16],
      spots: {
        idle: { foot: [0.36, 0.79] },
        read: { foot: [0.358, 0.803] },
        look: { foot: [0.6, 0.578] },
        eat: { foot: [0.655, 0.885] },
        play: { foot: [0.845, 0.755] },
        tv: { foot: [0.845, 0.755] },
        beanbag: { foot: [0.358, 0.803] },
        stretch: { foot: [0.47, 0.845] },
        rest: { foot: [0.375, 0.55] },
      },
      hotspots: [
        {
          id: "door",
          label: "回卧室",
          rect: [0.02, 0.29, 0.115, 0.42],
          shot: "door",
        },
        {
          id: "sofa",
          label: "在沙发上休息",
          rect: [0.205, 0.35, 0.33, 0.27],
          shot: "sofa",
        },
        {
          id: "beanbag",
          label: "坐进软垫读书",
          rect: [0.285, 0.7, 0.17, 0.13],
          shot: "beanbag",
        },
        {
          id: "tv",
          label: "玩一会儿游戏",
          rect: [0.795, 0.355, 0.145, 0.17],
          shot: "tv",
        },
        {
          id: "coffee",
          label: "吃块点心",
          rect: [0.55, 0.62, 0.25, 0.21],
          shot: "coffee",
        },
        {
          id: "window",
          label: "窗帘",
          rect: [0.555, 0.06, 0.25, 0.38],
          shot: "window",
          priority: 10,
        },
        {
          id: "lamp",
          label: "落地灯暖光",
          rect: [0.49, 0.26, 0.1, 0.31],
          shot: "lamp",
          priority: 20,
        },
      ],
    },
  };

  /* ---------------------------- 舞台 ---------------------------- */

  function createStage(refs) {
    const frame = refs.frame;
    const canvas = refs.canvas;
    const hotspotLayer = refs.hotspots;
    const bgImg = { open: refs.bgOpen, closed: refs.bgClosed };
    const glowEls = (refs.glows || []).filter(Boolean);
    const screenEl = refs.screen || null;
    const petEl = refs.pet || null;

    const ctx = canvas.getContext("2d");
    canvas.width = W;
    canvas.height = H;

    const atlas = new Image();
    let atlasReady = false;
    atlas.addEventListener("load", () => {
      atlasReady = true;
      dirty = true;
    });
    atlas.src = ATLAS.src;

    const st = {
      room: "bedroom",
      pose: "stand",
      foot: [
        ROOMS.bedroom.spots.idle.foot[0],
        ROOMS.bedroom.spots.idle.foot[1],
      ],
      props: { lamp: false, curtain: true, playing: false },
      phase: "dusk",
      /** 上一姿势的淡出 */
      fadeFrom: null,
      fadeStart: 0,
      /** 摸头时轻轻一跳 */
      hopStart: 0,
      loaded: false,
    };

    let dirty = true;
    let walkSeq = 0;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    /* ------------------------- 背景与热点 ------------------------- */

    function loadImage(img, src) {
      return new Promise((resolve) => {
        if (!img) {
          resolve(false);
          return;
        }
        if (img.getAttribute("src") === src && img.complete) {
          resolve(true);
          return;
        }
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve(true);
        };
        img.addEventListener("load", finish, { once: true });
        img.addEventListener("error", finish, { once: true });
        img.setAttribute("src", src);
      });
    }

    async function loadRoom(name) {
      const room = ROOMS[name] || ROOMS.bedroom;
      st.room = name in ROOMS ? name : "bedroom";
      const jobs = [
        loadImage(bgImg.open, room.bg.open),
        loadImage(bgImg.closed, room.bg.closed),
      ];
      buildHotspots();
      applyDecor();
      st.loaded = true;
      dirty = true;
      await Promise.all(jobs);
      dirty = true;
    }

    function buildHotspots() {
      if (!hotspotLayer) return;
      const room = ROOMS[st.room];
      hotspotLayer.replaceChildren();
      const list = [...room.hotspots].sort(
        (a, b) => (a.priority || 0) - (b.priority || 0),
      );
      for (const h of list) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "hotspot";
        btn.dataset.shot = h.shot || h.id;
        btn.dataset.id = h.id;
        btn.setAttribute("aria-label", h.label);
        btn.style.left = h.rect[0] * 100 + "%";
        btn.style.top = h.rect[1] * 100 + "%";
        btn.style.width = h.rect[2] * 100 + "%";
        btn.style.height = h.rect[3] * 100 + "%";
        btn.style.zIndex = String(5 + (h.priority || 0));
        hotspotLayer.appendChild(btn);
      }
    }

    /** 光晕与电视光的位置跟着房间走 */
    function applyDecor() {
      const room = ROOMS[st.room];
      const lights = room.lights || [];
      glowEls.forEach((node, i) => {
        const light = lights[i];
        if (!light) {
          node.style.display = "none";
          return;
        }
        node.style.display = "";
        node.style.left = light.center[0] * 100 + "%";
        node.style.top = light.center[1] * 100 + "%";
        node.style.width = light.radius * 200 + "%";
      });
      if (screenEl) {
        if (room.screen) {
          screenEl.style.display = "";
          screenEl.style.left =
            (room.screen[0] + room.screen[2] / 2) * 100 + "%";
          screenEl.style.top =
            (room.screen[1] + room.screen[3] / 2) * 100 + "%";
          screenEl.style.width = room.screen[2] * 260 + "%";
        } else {
          screenEl.style.display = "none";
        }
      }
    }

    /* ---------------------------- 绘制 ---------------------------- */

    function poseHeight(pose) {
      return H * ATLAS.height * (ATLAS.scale[pose] || 1);
    }

    function poseHeightFor(pose, height) {
      return height * ATLAS.height * (ATLAS.scale[pose] || 1);
    }

    /**
     * 把某个姿势画到任意 2D 上下文里：屏幕上的画布与导出的合照共用这一份坐标，
     * 所以照片里的位置、比例和页面上一模一样。
     */
    function drawPoseOn(target, pose, alpha, ts, options) {
      const opts = options || {};
      const width = opts.width || W;
      const height = opts.height || H;
      const foot = opts.foot || st.foot;
      const f = ATLAS.frames[pose];
      if (!f || !atlasReady) return false;
      const sleeping = pose === "sleep";
      const breath =
        opts.still || reduceMotion
          ? 1
          : 1 +
            Math.sin((ts / 1000) * (sleeping ? 1.0 : 1.5)) *
              (sleeping ? 0.012 : 0.005);
      const h = poseHeightFor(pose, height) * breath;
      const x = foot[0] * width - f.anchor[0] * h;
      const y =
        foot[1] * height - f.anchor[1] * h + (opts.still ? 0 : hopOffset(ts));
      target.globalAlpha = alpha;
      target.drawImage(
        atlas,
        f.col * ATLAS.cell,
        f.row * ATLAS.cell,
        ATLAS.cell,
        ATLAS.cell,
        x,
        y,
        h,
        h,
      );
      target.globalAlpha = 1;
      return true;
    }

    function drawPose(pose, alpha, ts) {
      drawPoseOn(ctx, pose, alpha, ts);
    }

    /** 被摸头时轻轻跳一下，最多 8px */
    function hopOffset(ts) {
      if (!st.hopStart || reduceMotion) return 0;
      const t = (ts - st.hopStart) / 460;
      if (t >= 1) {
        st.hopStart = 0;
        return 0;
      }
      return -Math.sin(Math.PI * t) * 8;
    }

    function paint(ts) {
      if (!atlasReady) {
        dirty = true;
        return;
      }
      ctx.clearRect(0, 0, W, H);
      if (st.fadeFrom) {
        const t = Math.min(1, (ts - st.fadeStart) / 220);
        if (t >= 1) st.fadeFrom = null;
        else drawPose(st.fadeFrom, 1 - t, ts);
      }
      drawPose(
        st.pose,
        st.fadeFrom ? Math.min(1, (ts - st.fadeStart) / 220) : 1,
        ts,
      );
    }

    function loop(ts) {
      if (dirty || st.hopStart || st.fadeFrom || !reduceMotion) {
        paint(ts);
        updatePetBox();
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    /** 企鹅身上的点击区跟着脚底与姿势走 */
    let lastPetBox = "";
    function updatePetBox() {
      if (!petEl) return;
      const hFrac = poseHeight(st.pose) / H;
      const left = st.foot[0] * 100 - 6.6;
      const top = st.foot[1] * 100 - hFrac * 100 * 1.02 + 1.5;
      const box = `${left.toFixed(2)}|${top.toFixed(2)}|${hFrac.toFixed(3)}`;
      if (box === lastPetBox) return;
      lastPetBox = box;
      petEl.style.left = left + "%";
      petEl.style.top = top + "%";
      petEl.style.width = "13.2%";
      petEl.style.height = hFrac * 100 * 0.74 + "%";
    }

    /* ---------------------------- 动作 ---------------------------- */

    function setPose(pose, options) {
      const opts = options || {};
      const next = ATLAS.frames[pose] ? pose : ATLAS.aliases[pose] || "stand";
      if (!opts.instant && next !== st.pose) {
        st.fadeFrom = st.pose;
        st.fadeStart = performance.now();
      }
      st.pose = next;
      dirty = true;
      updatePetBox();
    }

    /**
     * 位置过渡：先淡出、换位、再淡入（六张姿势图没有行走帧，就不做滑行）。
     * route 的最后一点是终点，中间点仅为兼容旧调用，不再逐点滑过。
     */
    function walk(route) {
      const seq = ++walkSeq;
      const dest = route && route.length ? route[route.length - 1] : null;
      if (!dest) return Promise.resolve(true);
      const out = reduceMotion ? 0 : 170;
      const back = reduceMotion ? 0 : 210;
      canvas.classList.add("is-away");
      return new Promise((resolve) => {
        setTimeout(() => {
          if (seq !== walkSeq) {
            resolve(false);
            return;
          }
          st.foot = [dest[0], dest[1]];
          st.fadeFrom = null;
          canvas.classList.remove("is-away");
          dirty = true;
          setTimeout(() => resolve(seq === walkSeq), back);
        }, out);
      });
    }

    function cancelWalk() {
      walkSeq += 1;
      canvas.classList.remove("is-away");
    }

    function place(foot, occlude) {
      walkSeq += 1;
      canvas.classList.remove("is-away");
      st.foot = [foot[0], foot[1]];
      st.occludeFloor = !!occlude;
      dirty = true;
      updatePetBox();
    }

    /* ---------------------------- 状态 ---------------------------- */

    function setProps(props, phase) {
      st.props = props;
      if (phase) st.phase = phase;
      frame.dataset.lamp = props.lamp ? "on" : "off";
      frame.dataset.curtain = props.curtain ? "open" : "closed";
      if (bgImg.open) bgImg.open.classList.toggle("is-on", !!props.curtain);
      if (bgImg.closed) bgImg.closed.classList.toggle("is-on", !props.curtain);
      glowEls.forEach((node) => {
        node.dataset.on = props.lamp ? "on" : "off";
      });
      if (screenEl) screenEl.dataset.on = props.playing ? "on" : "off";
      dirty = true;
    }

    function setPhase(phase) {
      st.phase = phase;
      frame.dataset.phase = phase;
      dirty = true;
    }

    function pointOfHead() {
      const h = poseHeight(st.pose) / H;
      return { x: st.foot[0], y: Math.max(0.06, st.foot[1] - h * 0.98) };
    }

    function footPoint() {
      return { x: st.foot[0], y: st.foot[1] };
    }

    function nudge() {
      if (reduceMotion) return;
      st.hopStart = performance.now();
    }

    /* ---------------------------- 导出合照 ---------------------------- */

    function backgroundReady() {
      const room = ROOMS[st.room];
      const img = st.props.curtain ? bgImg.open : bgImg.closed;
      const want = st.props.curtain ? room.bg.open : room.bg.closed;
      if (!img || !atlasReady) return false;
      return (
        img.getAttribute("src") === want && img.complete && img.naturalWidth > 0
      );
    }

    /** 暖灯光晕：位置与页面上的 .glow 一致 */
    function drawLights(target, room, width, height) {
      for (const light of room.lights || []) {
        const cx = light.center[0] * width;
        const cy = light.center[1] * height;
        const r = Math.max(24, light.radius * width * 1.12);
        const g = target.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, "rgba(255, 216, 162, 0.46)");
        g.addColorStop(0.5, "rgba(255, 198, 140, 0.2)");
        g.addColorStop(1, "rgba(255, 188, 128, 0)");
        target.fillStyle = g;
        target.beginPath();
        target.arc(cx, cy, r, 0, Math.PI * 2);
        target.fill();
      }
    }

    /** 客厅电视屏幕的光（只在它正在玩的时候） */
    function drawScreen(target, room, width, height) {
      if (!room.screen) return;
      const [sx, sy, sw, sh] = room.screen;
      const cx = (sx + sw / 2) * width;
      const cy = (sy + sh / 2) * height;
      const r = Math.max(20, sw * width * 1.6);
      const g = target.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, "rgba(170, 214, 255, 0.5)");
      g.addColorStop(0.55, "rgba(140, 188, 240, 0.18)");
      g.addColorStop(1, "rgba(120, 170, 230, 0)");
      target.fillStyle = g;
      target.beginPath();
      target.arc(cx, cy, r, 0, Math.PI * 2);
      target.fill();
    }

    /**
     * 把当前房间 + 角色合成到一张 canvas（默认 1536×1024，与原始素材同尺寸）。
     * 背景是窗帘状态对应的那张底图，光晕按灯的开关叠加，角色用页面上的姿势与落脚点。
     */
    function compose(target, width, height, options) {
      const w = Math.round(width || W);
      const h = Math.round(height || H);
      const opts = options || {};
      if (!atlasReady) return { ok: false, reason: "角色素材还没载入" };
      if (!backgroundReady()) return { ok: false, reason: "房间背景还没载入" };
      const room = ROOMS[st.room];
      const bg = st.props.curtain ? bgImg.open : bgImg.closed;
      target.save();
      target.clearRect(0, 0, w, h);
      target.drawImage(bg, 0, 0, w, h);
      if (opts.lights !== false && st.props.lamp)
        drawLights(target, room, w, h);
      if (opts.lights !== false && st.props.playing)
        drawScreen(target, room, w, h);
      const pose = opts.pose || st.pose;
      const foot = opts.foot || st.foot;
      const drew = drawPoseOn(target, pose, 1, 0, {
        width: w,
        height: h,
        foot,
        still: true,
      });
      target.restore();
      if (!drew) return { ok: false, reason: "角色绘制失败" };
      return { ok: true, room: st.room, pose, foot, width: w, height: h };
    }

    function ready() {
      return atlasReady && backgroundReady();
    }

    return {
      loadRoom,
      setPose,
      walk,
      cancelWalk,
      place,
      setProps,
      setPhase,
      pointOfHead,
      footPoint,
      nudge,
      compose,
      ready,
      get state() {
        return st;
      },
    };
  }

  window.HutScene = {
    WIDTH: W,
    HEIGHT: H,
    ATLAS,
    ROOMS,
    createStage,
    poseFor(name) {
      return ATLAS.frames[name] ? name : ATLAS.aliases[name] || "stand";
    },
  };
})();
