import {
  crossing,
  COURSE,
  LANDING_ZONES,
  snow,
  incline,
  KITE,
  region,
} from "./ride.js";

const colors = {
  ink: "#142d43",
  cream: "#fff6df",
  red: "#ea533d",
  ice: "#b9e3e2",
};
import { jitter, quiet, polygon, oval, landscape } from "./landscape.js";
import { drawPickup } from "./pickups.js";
import { drawRider } from "./rider.js";

function sparks(ctx, x, y, remaining) {
  const f = 1 - remaining / 0.42;
  ctx.save();
  ctx.globalAlpha = 1 - f;
  for (let k = 0; k < 12; k++) {
    const angle = (Math.PI * 2 * k) / 12;
    const radius = 26 + f * (58 + jitter(k) * 32);
    const px = x + Math.cos(angle) * radius,
      py = y + Math.sin(angle) * radius;
    polygon(ctx, k % 2 ? "#f89a23" : "#fff5b6", [
      [px, py - 7],
      [px + 3, py],
      [px, py + 7],
      [px - 3, py],
    ]);
  }
  ctx.restore();
}
function sail(ctx, anchor, y, size, r) {
  ctx.save();
  ctx.translate(anchor, y);
  const k = size / 84;
  ctx.scale(k, k);
  const open = Math.min(1, r.kite / 0.18, (KITE - r.kite) / 0.2);
  ctx.scale(open, open);
  ctx.rotate(quiet ? 0 : Math.sin(r.time * 4) * 0.04);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#19354a";
  ctx.beginPath();
  ctx.moveTo(-9, r.mount ? -74 : -50);
  ctx.lineTo(-67, -105);
  ctx.moveTo(9, r.mount ? -74 : -50);
  ctx.lineTo(63, -112);
  ctx.moveTo(9, r.mount ? -74 : -50);
  ctx.lineTo(2, -128);
  ctx.stroke();
  // A narrow segmented airfoil. Each cell flattens into the next at the leading edge.
  const arc = (u) => -135 + u * u * 27 - 4 * u;
  for (let n = 0; n < 8; n++) {
    const a = (n - 4) / 4,
      b = a + 0.25;
    polygon(ctx, n % 2 ? "#ffbf56" : "#e74636", [
      [a * 76, arc(a) - 24],
      [b * 76, arc(b) - 24],
      [b * 67, arc(b)],
      [a * 67, arc(a)],
    ]);
    polygon(ctx, n % 2 ? "#ee8b3c" : "#a93129", [
      [a * 67, arc(a) - 7],
      [b * 67, arc(b) - 7],
      [b * 67, arc(b)],
      [a * 67, arc(a)],
    ]);
  }
  ctx.restore();
}
function powder(ctx, w, h, anchor, r) {
  const gap = r.front === null ? Infinity : r.x - r.front;
  if (gap > 50 || r.caught) return;
  const leading = anchor * (1 - Math.min(1, gap / 50)) * 0.93;
  const t = quiet ? 0 : r.time;
  ctx.save();
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer ? "#f0f9fc" : "#a6cfdd";
    ctx.beginPath();
    const diameter = Math.min(106, h * 0.18);
    for (let i = 0; i < 14; i++) {
      const pct = i / 13;
      const cy = h * (0.275 + 0.73 * pct);
      const radius = diameter * (0.23 + jitter(i + 14) * 0.37);
      const cx =
        leading * (0.32 + 0.72 * Math.sin(pct * Math.PI)) -
        layer * 14 +
        Math.sin(7 * t + i) * 6 -
        radius * 0.62;
      ctx.moveTo(0, cy - radius);
      ctx.lineTo(cx, cy - radius);
      ctx.arc(cx, cy, radius, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(0, cy + radius);
    }
    ctx.fill();
  }
  for (let i = 0; i < 38; i++) {
    const life = (t * (0.65 + jitter(i + 55)) + jitter(i)) % 1;
    const phase = jitter(i + 4);
    const y = h * (0.32 + 0.52 * phase) - Math.sin(life * Math.PI) * 42;
    const x =
      leading * (0.32 + 0.67 * Math.sin(phase * Math.PI)) + life * 43 - 18;
    const radius = 1 + (1 - life) * 6;
    oval(ctx, i % 4 ? "#ffffffcc" : "#acf2ffab", x, y, radius, radius * 0.84);
  }
  ctx.restore();
}
// Keep the run readable while zooming out for speed. Only the camera is
// smoothed, not the contact point, collision geometry, or simulation clock.
const cameras = new WeakMap();
function follow(r, w, h) {
  // Leave over a second to read the next obstacle at top speed. Above the
  // starting pace, each 10 m/s only widens the visible route by four metres.
  const speed = Math.max(24, Math.min(46, r.viewSpeed));
  const anchor = Math.max(60, w * (r.preview ? 0.3 : w < 520 ? 0.276 : 0.256));
  const scale = Math.min(
    35,
    h * 0.056,
    (w - anchor) / (39 + (speed - 24) * 0.42),
  );
  const floor = snow(r.x);
  const rise = Math.max(0, floor - r.y);
  const aspect = Math.min(48, h * 0.047);
  const ahead = Math.min(30, speed * 0.71);
  // Preview both the shoulder of the hill and the grade beyond it. A single
  // look-ahead sample can jerk the horizon as it crosses a ridge.
  const grade =
    (snow(r.x + ahead * 0.48) * 0.44 +
      snow(r.x + ahead) * 0.36 +
      snow(r.x + ahead * 1.5) * 0.2 -
      floor) *
    Math.min(scale, h * 0.022);
  const y = r.preview
    ? h * 0.65
    : h * 0.649 -
      Math.min(h * 0.13, Math.max(-h * 0.037, grade * 0.71)) +
      Math.min(h * 0.096, rise * aspect * 0.32);
  let cam = cameras.get(r);
  const dt = cam ? r.time - cam.time : 0;
  if (
    !cam ||
    cam.w !== w ||
    cam.h !== h ||
    dt > 0.2 ||
    dt < 0 ||
    Math.abs(cam.x - r.x) > 9
  ) {
    cam = { y, scale, aspect, w, h };
    cameras.set(r, cam);
  } else {
    const blend = 1 - Math.exp(-dt * 6.8);
    cam.y += (y - cam.y) * blend;
    cam.scale += (scale - cam.scale) * blend;
    cam.aspect += (aspect - cam.aspect) * blend;
  }
  cam.time = r.time;
  cam.x = r.x;
  // On a narrow screen the horizon is compressed horizontally. Keep airborne
  // height and target height in the same larger scale, so a jump stays visible.
  return {
    anchor,
    scale: cam.scale,
    aspect: cam.aspect,
    floor,
    horizon: cam.y,
    rise,
  };
}

function surface(ctx, zone, wx, wy, left, right, w, h, scale, vertical, pace) {
  const edge = new Path2D();
  const stride = Math.max(0.25, 5 / scale);
  for (let x = left; x < right + stride; x += stride)
    edge.lineTo(wx(x), wy(snow(x)));
  const field = new Path2D(edge);
  field.lineTo(w + 80, h + 2);
  field.lineTo(-80, h + 2);
  const body = ctx.createLinearGradient(0, h * 0.5, 0, h);
  body.addColorStop(0, ["#b1d8e6", "#89d8e0", "#819ec8", "#e2b5b0"][zone]);
  body.addColorStop(1, ["#577fab", "#4284a3", "#354a84", "#845d85"][zone]);
  ctx.fillStyle = body;
  ctx.fill(field);
  ctx.save();
  ctx.clip(field);
  // Broken planes of ice and smooth white ridges move at the terrain's speed.
  for (let i = Math.floor(left / 5) - 1; i <= right / 5; i++) {
    const x = i * 5,
      px = wx(x),
      py = wy(snow(x));
    const dx = scale * (4 + 2 * jitter(i + 9));
    const dy = h * (0.13 + 0.24 * jitter(i + 55));
    polygon(ctx, i % 2 ? "#ffffff27" : "#19436c0e", [
      [px, py + 9],
      [px + dx, py + 34],
      [px + dx * 0.16, py + dy * 0.5],
      [px + dx * 0.62, py + dy * 0.69],
      [px - dx * 0.5, py + dy],
    ]);
  }
  for (let i = Math.floor(left / 2.5); i <= right / 2.5; i++) {
    const x = i * 2.5 + 2 * jitter(i + 18),
      px = wx(x),
      py = wy(snow(x));
    const drop = h * (0.08 + 0.11 * jitter(i + 17));
    const length = scale * (0.25 + 0.3 * jitter(i + 49));
    polygon(ctx, "#eeffff6a", [
      [px - length, py + 10],
      [px + length, py + 14],
      [px + length * 0.1, py + drop],
    ]);
    polygon(ctx, "#629acc52", [
      [px, py + 12],
      [px + length, py + 14],
      [px + length * 0.1, py + drop],
    ]);
    oval(ctx, "#f2ffff87", px + 8, py + drop + 9, 1.8, 2.7);
  }
  ctx.lineCap = "round";
  for (const [depth, color] of [
    [h * 0.077, "#ffffff49"],
    [h * 0.053, "#eaf7fd"],
    [h * 0.029, "#fffef5"],
  ]) {
    ctx.lineWidth = Math.max(24, depth * 2);
    ctx.strokeStyle = color;
    ctx.stroke(edge);
  }
  ctx.restore();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "#fffff8";
  ctx.stroke(edge);
  for (let i = Math.floor(left / 1.65); i <= right / 1.65; i++) {
    const x = i * 1.65 + jitter(i + 8) * 1.3;
    const y = wy(snow(x));
    const d = 10 + jitter(i + 26) * Math.min(113, h * 0.16);
    const len = Math.max(7, scale * (0.26 + jitter(i) * (0.74 + pace * 0.7)));
    const slope = (incline(x) * vertical) / scale;
    ctx.beginPath();
    ctx.moveTo(wx(x), y + d);
    ctx.lineTo(wx(x) + len, y + d + slope * len);
    if (i % 3 === 0) {
      ctx.moveTo(wx(x) - 4, y + d + 5);
      ctx.lineTo(wx(x) + len * 0.6 - 4, y + d + 5 + slope * len * 0.6);
    }
    ctx.strokeStyle = i % 4 === 0 ? "#f8ffffc0" : "#2b71933d";
    ctx.lineWidth = i % 3 === 0 ? 2.8 : 1.5;
    ctx.stroke();
  }
}

export function drawMountain(canvas, ride) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(
    window.devicePixelRatio || 1,
    2,
    Math.sqrt(2000000 / (w * h)),
  );
  if (
    canvas.width !== Math.round(w * ratio) ||
    canvas.height !== Math.round(h * ratio)
  ) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  landscape(ctx, w, h, ride);
  const { anchor, scale, aspect, floor, horizon, rise } = follow(ride, w, h);
  const size = Math.max(
    40,
    Math.min(
      ride.preview ? 188 : 135,
      h * (ride.preview ? 0.262 : 0.17),
      w * 0.24,
    ),
  );
  const ceiling = Math.min(h * 0.228, w <= 780 ? 145 : 108);
  const sailSize = Math.min(size, anchor * 0.98, h * 0.159);
  const clearance =
    ceiling +
    Math.max(size * (ride.mount ? 1.33 : 1.1), ride.kite ? sailSize * 1.97 : 0);
  // Move the ground down at the apex instead of shrinking the rider or clipping
  // the canopy. Cap camera travel above the lower control strip on short screens.
  const contact = ride.preview
    ? horizon
    : Math.min(h * 0.782, Math.max(horizon, clearance + rise * aspect));
  const y = contact - Math.min(Math.max(0, contact - clearance), rise * aspect);
  const vertical = Math.min(scale, h * 0.022);
  const gradient = (x) => Math.atan((incline(x) * vertical) / scale);
  const pace =
    quiet || ride.preview
      ? 0
      : Math.max(0, Math.min(1, (ride.speed - 16) / 30));
  const wx = (x) => anchor + (x - ride.x) * scale;
  const wy = (y) => contact + (y - floor) * vertical;
  const left = ride.x - anchor / scale - 1,
    right = left + w / scale + 2;
  const zone = ride.endless ? region(ride) : 0;
  surface(ctx, zone, wx, wy, left, right, w, h, scale, vertical, pace);
  // Follow the edges carved on the snow. A gap remains where the board was airborne.
  ctx.beginPath();
  for (const mark of ride.tracks) {
    if (mark.joined) ctx.lineTo(wx(mark.x), wy(mark.y) + 2);
    else ctx.moveTo(wx(mark.x), wy(mark.y) + 2);
  }
  ctx.strokeStyle = "rgba(50,104,131,.52)";
  ctx.lineWidth = 2.7;
  ctx.stroke();
  if (ride.endless) {
    for (let i = Math.max(0, ride.index - 2); ; i++) {
      const target = crossing(i);
      const { x } = target;
      if (x > right + 6) break;
      if (x < left - 6 || (!target.rock && i < ride.index)) continue;
      // Pull a nearby pickup to the board during the last fraction of a
      // jump. Keep the fox on the snow until the rider actually collects it.
      const approach = 1 - (x - ride.x) / (ride.speed * 0.32);
      const attract =
        !target.rock && rise > 0.95 && approach > 0
          ? approach ** 2 * (3 - 2 * approach)
          : 0;
      const lift = attract * (y - size * 0.28 - wy(snow(x)) + 4.3 * aspect);
      drawPickup(
        ctx,
        { ...target, slope: gradient(x), lift },
        wx(x),
        wy(snow(x)),
        aspect,
        ride,
        quiet,
      );
    }
    if (pace > 0) {
      for (let i = 0; i < (ride.boost ? 15 : 8); i++) {
        const px =
            w *
            (1 - ((jitter(i) + ride.x * (0.026 + 0.01 * jitter(i + 7))) % 1)),
          py = h * (0.16 + 0.64 * jitter(i + 24));
        ctx.fillStyle = ride.boost ? "#ffffffad" : "#ffffff5c";
        ctx.fillRect(px, py, pace * (16 + 62 * jitter(i)), 1 + pace * 0.8);
      }
    }
  } else {
    for (const [i, zone] of LANDING_ZONES.entries()) {
      if (zone.end < left || zone.start > right) continue;
      const claimed = ride.stamps.includes(i);
      for (let marker = zone.start + 4; marker < zone.end; marker += 9) {
        if (marker < left || marker > right) continue;
        const px = wx(marker),
          py = wy(snow(marker));
        polygon(ctx, claimed ? "#389378" : "#f4a95e", [
          [px - 12, py + 5],
          [px - 5, py + 5],
          [px + 2, py + 9],
          [px - 5, py + 9],
        ]);
      }
      ctx.strokeStyle = claimed ? "#227454" : "#e65436";
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (
        let x = Math.max(zone.start, left);
        x <= Math.min(zone.end, right);
        x += 0.35
      ) {
        ctx.lineTo(wx(x), wy(snow(x)) + 2);
      }
      ctx.stroke();
    }
    for (const x of [
      0,
      ...LANDING_ZONES.flatMap(({ start, end }) => [start, end]),
      COURSE,
    ]) {
      if (x < left - 2 || x > right) continue;
      const px = wx(x),
        py = wy(snow(x));
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const finish = x === COURSE;
      const tall = finish ? 62 : 49;
      ctx.moveTo(px, py);
      ctx.lineTo(px, py - tall);
      ctx.stroke();
      const flutter = quiet ? 0 : Math.sin(ride.time * 4 + x) * 2.5;
      const index = LANDING_ZONES.findIndex(
        (zone) => zone.start === x || zone.end === x,
      );
      polygon(
        ctx,
        finish
          ? colors.ink
          : ride.stamps.includes(index)
            ? "#227454"
            : colors.red,
        [
          [px, py - tall],
          [px + 33, py - tall + flutter],
          [px + 24, py - tall + 10 + flutter],
          [px + 33, py - tall + 20 + flutter],
          [px, py - tall + 19],
        ],
      );
      ctx.fillStyle = colors.cream;
      ctx.font = "800 12px system-ui";
      ctx.fillText(
        finish ? "◆" : index >= 0 ? String(index + 1) : "▶",
        px + 5,
        py - tall + 14,
      );
    }
  }
  const shadow = Math.max(0.24, 1 - rise * 0.16);
  oval(
    ctx,
    "#29536c44",
    anchor,
    contact + 2,
    size * 0.45 * shadow,
    3.4,
    gradient(ride.x),
  );
  if (!quiet) {
    if (ride.mode === "riding" || ride.mode === "tumble") {
      const amount =
        ride.mode === "tumble"
          ? 1
          : 0.19 +
            pace * 0.41 +
            0.42 * Math.max(0, -ride.edge) +
            0.68 * ride.impact;
      const tail = ride.x - (size * 0.33) / scale;
      // A short powder rooster tail follows the board, curling with the grade.
      if (pace > 0) {
        const tx = wx(tail),
          ty = wy(snow(tail));
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(gradient(tail));
        ctx.lineCap = "round";
        for (let j = 0; j < 5; j++) {
          const reach = size * (0.43 + pace * 0.68) * (0.63 + 0.46 * jitter(j));
          const height =
            size *
            amount *
            (0.18 + 0.47 * jitter(j + 7) + 0.07 * Math.sin(ride.time * 14 + j));
          ctx.beginPath();
          ctx.moveTo(4, 0);
          ctx.quadraticCurveTo(-reach * 0.31, -height * 0.84, -reach, -height);
          ctx.strokeStyle = j % 2 ? "#efffffad" : "#b9edf5a2";
          ctx.lineWidth = 1 + j * 0.57;
          ctx.stroke();
        }
        ctx.restore();
      }
      for (let i = 0; i < 22; i++) {
        const t = (ride.time * (1.35 + jitter(i)) + jitter(i + 14)) % 1;
        const x = tail - t * (0.8 + 2.8 * amount + ride.speed * 0.06);
        const y =
          wy(snow(x)) -
          Math.sin(t * Math.PI) * (9 + 33 * amount) * jitter(i + 3);
        const radius = size * 0.045 * (1 - t) + 0.35;
        oval(
          ctx,
          i % 4 ? "#ffffffc9" : "#a2cce0bf",
          wx(x),
          y,
          radius,
          radius * 0.7,
        );
      }
    } else if (ride.mode === "air" && ride.jumped && ride.airborne < 0.35) {
      const t = ride.airborne / 0.35;
      const x = ride.x - ride.speed * ride.airborne;
      ctx.globalAlpha = 1 - t;
      for (let i = 0; i < 15; i++) {
        oval(
          ctx,
          "#faffff",
          wx(x) - t * (jitter(i) * 51 - 9),
          wy(snow(x)) - jitter(i + 16) * t * 37,
          3,
          2,
        );
      }
      ctx.globalAlpha = 1;
    }
  }
  if (ride.front !== null) powder(ctx, w, h, anchor, ride);
  if (ride.kite) sail(ctx, anchor, y, sailSize, ride);
  const angle =
    ride.angle +
    (gradient(ride.x) - Math.atan(incline(ride.x))) *
      Math.max(0, 1 - rise * 0.6);
  drawRider(ctx, anchor, y - 1, angle, size, ride, quiet);
  if (ride.burst && !quiet) sparks(ctx, anchor, y - size * 0.52, ride.burst);
}
