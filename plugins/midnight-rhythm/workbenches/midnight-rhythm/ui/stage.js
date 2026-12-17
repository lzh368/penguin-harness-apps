"use strict";

function riderScale(w, h) {
  return Math.max(0.58, Math.min(1.98, w / 470, h / 310));
}

// Use the chart clock for every pose, so pausing cannot advance an attack.
// Hit-stop affects the drawing only. The music and incoming notes never wait.
function paintRider(w, h, gate, lanes, t) {
  const size = riderScale(w, h),
    hot = combo >= 15;
  const holding = activeHold && activeHold.note.lane === action?.lane;
  const age = action ? Math.max(0, (t - action.t) / tempo()) : Infinity;
  const upper = action?.lane === 0 && !action.chord;
  const strike = age < 0.275 || holding;
  const step =
    motion && age < 0.024
      ? "windup"
      : age < 0.11 || holding || !motion
        ? "impact"
        : age < 0.195
          ? "follow"
          : "recover";
  const pose =
    upper && (age < 0.51 || holding)
      ? "flight"
      : strike || (!upper && age < 0.35)
        ? "carve"
        : upper && age < 0.63
          ? "land"
          : "coast";
  const ground = lanes[1] - 9 * size,
    high = lanes[0] + 20 * size;
  const lunge =
    motion && strike
      ? step === "windup"
        ? -10
        : step === "follow"
          ? 3
          : step === "recover"
            ? -4
            : 0
      : 0;
  let x = gate - (strike ? 51 - lunge : 53) * size;
  let y = ground,
    angle = 0;
  if (pose === "flight") {
    // The glove lands on the star, then the board falls in a short arc.
    const rise = age < 0.024 ? 0.79 + (0.21 * age) / 0.024 : 1;
    const fall = holding ? 0 : Math.max(0, (age - 0.225) / 0.285);
    y = motion ? ground + (high - ground) * rise * (1 - fall * fall) : high;
    if (motion)
      angle =
        age < 0.024
          ? -9
          : holding
            ? 0
            : age < 0.115
              ? 0
              : -7 * Math.sin(((age - 0.115) / 0.395) * Math.PI) + 13 * fall;
  } else if (pose !== "coast") {
    y +=
      size *
      (age < 0.024 || pose === "land" || impacts.at(-1)?.kind === "empty"
        ? 8
        : -3);
    if (motion) angle = pose === "land" ? 5 : step === "follow" ? -4 : 0;
  } else if (motion) {
    y -= size * 2.3 * (1 - Math.cos(beatClock(t) * Math.PI * 2));
  }
  const rider = $("rider");
  const attrs = {
    pose,
    fever: String(hot),
    strike: strike ? (action.chord ? "both" : upper ? "upper" : "lower") : null,
    step: strike ? step : null,
    swing: strike ? String(action.swing) : null,
  };
  for (const key in attrs) {
    const value = attrs[key];
    if (value === null) {
      if (key in rider.dataset) delete rider.dataset[key];
    } else if (rider.dataset[key] !== value) rider.dataset[key] = value;
  }
  const squash = motion && age < 0.024 ? 0.9 : 1;
  rider.style.transform =
    "translate(" +
    (x - 52) +
    "px," +
    (y - 44) +
    "px) scale(" +
    size +
    "," +
    size * squash +
    ") rotate(" +
    angle +
    "deg)";
  $("high").classList.toggle(
    "struck",
    t - padTimes[0] < 0.15 * tempo() || activeHold?.note.lane === 0,
  );
  $("low").classList.toggle(
    "struck",
    t - padTimes[1] < 0.15 * tempo() || activeHold?.note.lane === 1,
  );
  if (!motion || (!hot && !strike)) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  const power = holding ? 0.8 : Math.max(0, 1 - age / 0.275);
  const trail = hot ? 1 : power;
  ctx.globalAlpha = 0.5 + 0.48 * trail;
  for (let i = 0; i < 7; i++) {
    const length = (18 + ((i * 29) % 35)) * trail;
    const dy = (i - 3) * 6;
    const dx = -27 - ((i * 61 + t * 186) % 31);
    line(
      dx,
      dy,
      dx - length,
      dy + 2,
      hot ? (i % 2 ? "#ff476c" : "#ffe785") : i % 2 ? peach : mint,
      (i % 3) + 1.3,
    );
  }
  ctx.restore();
}

// Each courier has a different silhouette. The arrow is always upright
// relative to its lane and the face stays right-side-up in both lanes.
function note(x, y, r, lane, charged, phase) {
  const colour = lane ? peach : mint;
  const shade = lane ? "#ff684e" : "#20bfc7";
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 24, r / 24);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (motion) {
    motif("M8 -13L41 -5L30 -1L38 3L10 13Z", colour + "50");
    line(19, -3, 33, -3, colour, 2);
    line(21, 4, 28, 4, colour, 1.5);
  }
  if (charged) {
    ellipse(0, 0, 27.6, 27.6, "#ffe968");
    ellipse(0, 0, 25, 25, "#c15a25");
  }
  if (lane) {
    motif(
      "M-19 -11Q-29 -26 -12 -19L-5 -21Q8 -24 12 -17Q28 -24 20 -8Q26 11 12 18L0 25L-13 19Q-24 16 -19 -11",
      colour,
      nightInk,
      3,
    );
    motif("M-18 0Q-3 8 18 0L16 11L0 22L-15 12Z", shade);
  } else {
    motif(
      "M-20 2Q-34 -13 -18 -8L-8 -19L0 -25L9 -19L19 -8Q35 -12 21 2Q25 19 7 21H-9Q-25 19 -20 2",
      colour,
      nightInk,
      3,
    );
    motif("M-18 4Q-14 17 0 17Q13 17 19 3Q21 19 6 20H-8Q-20 17 -18 4", shade);
    motif(
      "M-17 1L-31 -2Q-29 8 -18 9M17 1L31 -2Q29 8 18 9",
      "#fff6cb",
      nightInk,
      2.6,
    );
  }
  const face = lane ? -6 : 6;
  for (const side of [-1, 1]) {
    const eye = side * 7 - 2;
    if (phase > 0.9) line(eye - 2, face, eye + 2, face, nightInk, 2.7);
    else {
      ellipse(eye, face, 2.6, 4.1, nightInk);
      ellipse(eye - 0.5, face - 1.4, 0.85, 1.2, "#fff");
    }
    ellipse(side * 12 - 1, face + 4, 2.8, 1.55, lane ? "#fa525d" : "#ed8cb6");
  }
  ctx.save();
  ctx.translate(-2, face + 2);
  motif("M-2 0Q0 4 2 0", null, nightInk, 1.75);
  ctx.restore();
  ctx.scale(1, lane ? -1 : 1);
  motif("M-10 -6L0 -16L10 -6", null, "#fffadd", 8.5);
  motif("M-10 -6L0 -16L10 -6", null, nightInk, 5.6);
  ctx.restore();
}
function rails(w, y, lane, gate, r, pitch, clock, pulse) {
  const colour = lane ? peach : mint;
  const depth = r * 1.35;
  block(0, y - depth, w, 2 * depth, lane ? "#2b163ddf" : "#111943df");
  block(0, y - depth, w, 2, colour + "46");
  block(0, y + depth, w, 2, colour + "80");
  line(0, y, w, y, colour + "44", 1.4);
  const first = gate - (clock % 1) * pitch;
  for (let x = first; x < w; x += pitch) {
    line(x, y - 3, x, y + 3, colour + "ab", 2);
    block(x - r * 0.32, y + depth - 2, r * 0.64, 3, colour);
  }
  ctx.save();
  ctx.translate(gate, y);
  const size = r * (1.08 + 0.12 * pulse);
  ellipse(0, 0, size, size, nightInk);
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, size, 0, Math.PI * 2);
  ctx.stroke();
  ctx.scale(r / 22, r / 22);
  motif("M0 -16L3 -4L14 0L3 4L0 16L-3 4L-14 0L-3 -4Z", colour);
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.scale(1, sign);
    motif("M-7 -35L0 -27L7 -35Z", colour, nightInk, 1.5);
    ctx.restore();
  }
  ctx.restore();
}
function sustain(sx, ex, y, r, lane, progress) {
  const colour = lane ? peach : mint;
  ctx.save();
  ctx.lineCap = "round";
  line(sx, y, ex, y, nightInk, r * 0.91);
  line(sx, y, ex, y, colour, r * 0.66);
  line(sx, y - r * 0.11, ex, y - r * 0.11, "#fff8df", r * 0.135);
  const tail = r * 0.53;
  ellipse(ex, y, tail, tail, nightInk);
  ellipse(ex, y, tail * 0.68, tail * 0.68, colour);
  if (progress !== null) {
    ctx.beginPath();
    ctx.arc(
      sx,
      y,
      r * 1.42,
      -Math.PI / 2,
      -Math.PI / 2 + progress * Math.PI * 2,
    );
    ctx.strokeStyle = "#fff8df";
    ctx.lineWidth = Math.max(3, r * 0.19);
    ctx.stroke();
    if (motion) sparkle(ex, y, r * 0.88, "#fffacd");
  }
  ctx.restore();
}
function linkNotes(x, lanes, r) {
  const gold = "#ffdd60";
  // Either lane can appear first in a chord. Stop at the rims so the link
  // never paints over the other courier, regardless of chart order.
  const top = lanes[0] + r * 1.1,
    bottom = lanes[1] - r * 1.1;
  line(x, top, x, bottom, nightInk, 6);
  line(x, top, x, bottom, gold, 3);
  const steps = Math.max(2, Math.floor((lanes[1] - lanes[0]) / (r * 1.7)));
  for (let i = 1; i < steps; i++) {
    const y = lanes[0] + ((lanes[1] - lanes[0]) * i) / steps;
    const k = r * 0.21;
    shape(
      [
        [x, y - k * 1.4],
        [x + k, y],
        [x, y + k * 1.4],
        [x - k, y],
      ],
      gold,
    );
  }
}
// Only the distant scenery moves on contact. The hit circles and both note
// streams are drawn later at exactly the same coordinates as in normal play.
function stageBackdrop(w, h, t, platformY) {
  const hot = combo >= 15;
  const hit = impacts.at(-1);
  const age = hit ? (t - hit.t) / tempo() : Infinity;
  const kick =
    motion &&
    age >= 0 &&
    age < 0.13 &&
    hit.kind !== "miss" &&
    hit.kind !== "empty"
      ? Math.sin(age * 65) *
        (1 - age / 0.13) ** 2 *
        (hit.pair ? 8 : hot ? 5 : 3)
      : 0;
  if (kick) {
    ctx.save();
    ctx.translate(kick - 6, -Math.abs(kick) * 0.52);
    ctx.scale(1 + 12 / w, 1 + 8 / h);
  }
  nightRail(w, h, t, platformY);
  if (kick) ctx.restore();
  if (!hot) return;
  const since = (t - ignition) / tempo();
  const surge = motion ? Math.max(0, 1 - since / 0.7) : 0;
  const pulse = motion ? Math.pow(1 - (beatClock(t) % 1), 3) : 0;
  const dx = w * 0.52,
    dy = h * 0.5;
  ctx.save();
  // Broken beams accelerate outwards on ignition. Keep the middle quiet.
  for (let i = 0; i < 32; i++) {
    const sign = i % 2 === 0 ? 1 : -1;
    const a = (i * 0.618034) % 1;
    const z = motion ? (a + t * (0.58 + (i % 4) * 0.05)) % 1 : a;
    const y = dy + sign * h * (0.3 + z * 0.24);
    const x = dx + (1.5 * ((i * 0.41421) % 1) - 0.75) * w * (1 + z * 0.4);
    const size = (0.18 + surge * 0.38) * z + 0.04;
    const breadth = (2 + surge * 6 + z * 6) * Math.min(1, w / 750);
    ctx.globalAlpha = Math.min(1, 0.4 + surge + 0.28 * pulse);
    shape(
      [
        [x - breadth, y],
        [x + breadth, y],
        [x + (dx - x) * size, y + (dy - y) * size],
      ],
      i % 3 ? "#ffc336" : "#ffdbdc",
    );
  }
  ctx.globalAlpha = 1;
  for (const side of [0, 1]) {
    const edge = side ? h : 0,
      dir = side ? -1 : 1;
    const height = Math.max(3, Math.min(10, h * 0.01)) * (1 + pulse * 0.64);
    block(0, edge, w, dir * height, "#ff356d");
    for (let j = 0; j < 24; j++) {
      const x = (j / 24) * w;
      const k = height * (1.1 + ((j * 19) % 5) * 0.28 + surge * 2) * dir;
      shape(
        [
          [x, edge],
          [x + w * 0.042, edge],
          [x - (j % 3) * 6, edge + k],
        ],
        j % 3 ? "#ff4772" : "#ffe754",
      );
    }
  }
  ctx.restore();
}

function judgement(hit, age, w, h, gate, lanes, radius) {
  ctx.save();
  const fade = Math.min(1, (0.65 - age) * 5);
  const punch = motion && age < 0.16 ? Math.sin((Math.PI * age) / 0.16) : 0;
  const ink = hit.miss
    ? "#ff718b"
    : hit.chord
      ? "#ffe060"
      : hit.lane
        ? peach
        : mint;
  const fontSize =
    Math.max(13, Math.min(32, radius * 1.13)) * (1 + punch * 0.22);
  ctx.font = "italic 950 " + fontSize + "px system-ui";
  const label = hit.label === "Miss" ? (zh ? "漏拍" : "Miss") : hit.label;
  // SVG artwork sits above the canvas. Leave room for its widest recoil,
  // the caption outline and the slanted edge, including on narrow phones.
  const start = gate + 44 * riderScale(w, h) + fontSize * 0.91;
  const available = Math.max(1, w - start - fontSize);
  const width = Math.min(available, ctx.measureText(label).width);
  const x = start + width / 2;
  const y = (lanes[0] + lanes[1]) / 2;
  const side = width / 2 + fontSize * 0.38;
  const depth = fontSize * 0.72;
  ctx.translate(x, y);
  if (motion) ctx.rotate(-0.09 * punch);
  ctx.globalAlpha = fade;
  shape(
    [
      [-side, -depth * 0.87],
      [side + depth * 0.45, -depth],
      [side, depth * 0.72],
      [-side - depth * 0.43, depth],
    ],
    nightInk,
  );
  shape(
    [
      [-side - depth * 0.47, depth * 1.04],
      [side, depth * 0.7],
      [side * 0.71, depth * 1.02],
      [-side * 0.54, depth * 1.19],
    ],
    ink,
  );
  if (!hit.miss) {
    sparkle(-side + depth * 0.05, -depth * 0.71, fontSize * 0.38, "#fffce4");
    sparkle(side + depth * 0.08, depth * 0.49, fontSize * 0.28, ink);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = ink;
  ctx.fillText(label, 0, 0, available);
  ctx.restore();
}
let layout;
function measureStage() {
  const box = canvas.getBoundingClientRect(),
    w = box.width,
    h = box.height;
  if (!w || !h) {
    layout = null;
    return;
  }
  const dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt(1800000 / (w * h)));
  if (
    canvas.width !== Math.round(w * dpr) ||
    canvas.height !== Math.round(h * dpr)
  ) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  layout = { w, h };
}
function draw(t) {
  if (!layout) return;
  const { w, h } = layout;
  const gate = Math.max(60, w * 0.232);
  const lanes = [h * 0.38, h * 0.685];
  const radius = Math.max(12, Math.min(30, h * 0.052, w * 0.041));
  // Keep the platform immediately under the lower rail on portrait screens.
  // A fixed fraction of height leaves a visible gap under a small rider.
  const platformY =
    lanes[1] +
    Math.min(h * 0.079, Math.max(radius * 1.44, riderScale(w, h) * 29));
  stageBackdrop(w, h, t, platformY);
  // Eighth-note clusters retain room for the wings at phone widths.
  const approach = Math.min(2.45, ((w - gate) * beat) / (radius * 5.95));
  const pitch = ((w - gate) * beat) / approach;
  const clock = motion ? beatClock(t) : 0;
  const pulse = motion ? Math.pow(1 - (clock % 1), 3) : 0;
  for (let lane = 0; lane < 2; lane++)
    rails(w, lanes[lane], lane, gate, radius, pitch, clock, pulse);
  const visible = phase === "ready" ? chart : notes;
  for (
    let i = phase === "ready" ? 0 : Math.max(0, cursor - 4);
    i < visible.length;
    i++
  ) {
    const n = visible[i];
    if (n.time > t + approach * 1.1) break;
    const offset = n.time - t;
    const end = offset + (n.length || 0);
    if (
      n.length &&
      end >= 0 &&
      offset < approach &&
      (!n.hit || activeHold?.note === n)
    ) {
      const x1 = gate + (Math.max(0, offset) * (w - gate)) / approach;
      const x2 = gate + (end * (w - gate)) / approach;
      const progress =
        activeHold?.note === n
          ? Math.max(0, Math.min(1, (t - n.time) / n.length))
          : null;
      sustain(x1, x2, lanes[n.lane], radius, n.lane, progress);
    }
    if (n.hit || offset < -0.28 || offset > approach * 1.1) continue;
    const x = gate + (offset * (w - gate)) / approach;
    if (n.pair && n.lane === 0) linkNotes(x, lanes, radius);
    note(
      x,
      lanes[n.lane],
      radius,
      n.lane,
      n.pair,
      motion ? (clock * 0.5 + i * 0.35) % 1 : 0,
    );
  }
  paintRider(w, h, gate, lanes, t);
  // Keep the last eight timing samples visible together, even on dense chords.
  if (phase === "playing" && timing.length && h >= 200) {
    const cx = w * 0.5,
      cy = h * 0.821,
      span = Math.min(115, w * 0.21);
    ctx.save();
    line(cx - span, cy, cx + span, cy, "#17182b", h < 340 ? 6 : 10);
    line(cx - span * 0.61, cy, cx + span * 0.61, cy, "#517577", 5);
    line(cx, cy - 8, cx, cy + 8, "white", 1.5);
    for (let i = Math.max(0, timing.length - 8); i < timing.length; i++) {
      const x = cx + ((timing[i] * tempo()) / 205) * span;
      const current = i === timing.length - 1;
      ctx.globalAlpha = current ? 1 : 0.36;
      line(x, cy - 5, x, cy + 5, current ? "#ffe697" : "#fff", current ? 4 : 2);
    }
    const ms = Math.round(timing.at(-1));
    ctx.fillStyle = "white";
    ctx.textAlign = "center";
    ctx.font = "bold " + (h < 400 ? 10 : 13) + "px system-ui";
    ctx.strokeStyle = "#161832";
    ctx.lineWidth = 3;
    const caption =
      (ms > 0 ? words.late : ms < 0 ? words.early : "Perfect") +
      " " +
      Math.abs(ms) +
      " ms";
    ctx.strokeText(caption, cx, cy - 11);
    ctx.fillText(caption, cx, cy - 11);
    ctx.restore();
  }
  paintImpacts(w, h, gate, lanes, t);
  energy.paint(t);
  if (lastHit && t >= lastHit.t && t - lastHit.t < 0.65 * tempo()) {
    const age = (t - lastHit.t) / tempo();
    judgement(lastHit, age, w, h, gate, lanes, radius);
  }
  const stop = Math.min(3, Math.max(0, Math.floor((t / duration) * 4)));
  if (drill) {
    const key = "phrase-" + drill.index + "-" + tempo();
    if ($("station").dataset.stop !== key) {
      $("station").dataset.stop = key;
      $("station").textContent =
        words.practice +
        " " +
        (drill.index + 1) +
        " · " +
        Math.round(100 * tempo()) +
        "%";
    }
  } else if ($("station").dataset.stop !== String(stop)) {
    $("station").dataset.stop = String(stop);
    $("station").textContent = stop + 1 + " / 4 · " + words.stations[stop];
  }
  $("meter").style.transform =
    "scaleX(" +
    Math.max(
      0,
      Math.min(1, (t - trackOrigin()) / (trackEnd() - trackOrigin())),
    ) +
    ")";
  const displayTime =
    Math.floor(t / 60) + ":" + String(Math.floor(t) % 60).padStart(2, "0");
  if ($("time").textContent !== displayTime)
    $("time").textContent = displayTime;
}
