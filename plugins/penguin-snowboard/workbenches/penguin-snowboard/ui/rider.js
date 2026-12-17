// The board touches y=0. Each binding stays on the board as the legs flex and
// the torso and scarf follow independent pivots. Cache only constant artwork.
import { oval } from "./landscape.js";
import { snowFox } from "./pickups.js";

const shapes = new Map();
const ink = "#102840",
  cream = "#fff7dc",
  red = "#ef493a";
function draw(ctx, data, fill, edge = ink, width = 2.2) {
  let path = shapes.get(data);
  if (!path) {
    path = new Path2D(data);
    shapes.set(data, path);
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(path);
  }
  if (edge) {
    ctx.lineWidth = width;
    ctx.strokeStyle = edge;
    ctx.stroke(path);
  }
}
function thread(ctx, color, width) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function scarf(ctx, time, speed, airborne, lean) {
  // Both loose ends lag behind the collar. A travelling wave lifts the fringe.
  const reach = 38 + Math.min(18, speed * 0.54);
  for (let tail = 1; tail >= 0; tail--) {
    const length = reach - tail * 13;
    const ripple = (u) =>
      (airborne ? 10 : -3) * u +
      tail * u * 9 +
      lean * 11 * u +
      (4 + 3 * u) * Math.sin(time * 14 - u * 6 + tail) * u;
    ctx.beginPath();
    for (let i = 0; i <= 12; i++)
      ctx.lineTo(-13 - (length * i) / 12, -35 + ripple(i / 12));
    for (let i = 12; i >= 0; i--)
      ctx.lineTo(-13 - (length * i) / 12, -26 + ripple(i / 12));
    ctx.closePath();
    ctx.fillStyle = tail ? "#bd2833" : red;
    thread(ctx, "#931e2e", 2);
    ctx.fill();
    for (const u of [0.76, 0.88]) {
      ctx.beginPath();
      ctx.moveTo(-13 - length * u, -35 + ripple(u));
      ctx.lineTo(-13 - length * u - 1, -26 + ripple(u));
      thread(ctx, tail ? "#ee8865" : "#ffda80", 2.8);
    }
  }
}

function legs(ctx, hip, bend) {
  for (const side of [-1, 1]) {
    const x = side * 16;
    const knee = x + 7 + bend * 7;
    ctx.beginPath();
    ctx.moveTo(side * 9, hip - 3);
    ctx.lineTo(knee, hip * 0.55 - 3);
    ctx.lineTo(x, -8);
    thread(ctx, ink, 12);
    thread(ctx, "#2f536c", 6);
    ctx.save();
    ctx.translate(x, -6);
    draw(ctx, "M-8 3V-5L-6 -9H3L5 -5Q14 -5 13 3Z", "#eb8542");
    draw(ctx, "M-7 2H12", null, cream, 2.3);
    draw(ctx, "M-3 -8L-1 0", null, ink, 3.8);
    ctx.restore();
  }
}

function flipper(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  draw(ctx, "M-6 -3Q-12 12 -5 27Q1 34 6 18Q10 7 6 -3Z", "#21425c");
  draw(ctx, "M-4 0Q-7 8 -3 17", null, "#517692", 2.7);
  draw(ctx, "M-7 17L6 15L5 20L-6 22Z", "#f0ad54", null);
  ctx.restore();
}

function helmet(ctx, time, air, tilt, bump) {
  ctx.save();
  ctx.translate(4, -47 + bump);
  ctx.rotate(-tilt * 0.66 + Math.sin(time * 5) * 0.022);
  draw(ctx, "M-20 -4Q-19 -22 0 -22Q21 -21 22 0Q22 17 3 19Q-20 20 -20 -4Z", ink);
  draw(ctx, "M-1 -1Q16 -12 21 0Q24 14 7 17Q-9 16 -1 -1Z", cream, null);
  draw(ctx, "M16 4Q27 4 32 8Q28 12 17 12Z", "#ffad34", "#5a3729", 1.3);
  draw(ctx, "M19 9L29 8", null, "#b76327", 1.1);
  // Red watch cap with broad contrasting ribs and a bobbing pompom.
  draw(ctx, "M-23 -9Q-24 -25 -7 -29Q14 -34 21 -15L10 -9Z", red);
  draw(
    ctx,
    "M-11 -26Q-17 -21 -16 -15M0 -27Q-8 -21 -6 -15",
    null,
    "#ff9868",
    2.7,
  );
  oval(ctx, ink, -10, -30 + Math.sin(time * 12) * 1.1, 7.2, 7.2);
  oval(ctx, cream, -10, -30 + Math.sin(time * 12) * 1.1, 5.5, 5.5);
  draw(
    ctx,
    "M-23 -12Q-4 -12 19 -18Q26 -19 24 -10Q7 -4 -23 -4Q-26 -6 -23 -12Z",
    "#ff8757",
  );
  draw(ctx, "M-20 -2L5 -5", null, "#f7af3c", 5);
  // Mirrored visor. The horizon reflection shifts when the rider leans.
  draw(ctx, "M-2 -6Q18 -13 25 -9Q30 -4 24 4Q18 8 2 6Q-5 5 -2 -6Z", "#ffcb59");
  draw(
    ctx,
    "M1 -4Q18 -10 23 -7Q26 -1 21 2Q15 5 4 3Q0 3 1 -4Z",
    "#104d70",
    null,
  );
  draw(ctx, "M3 -4Q10 -7 20 -7L15 -2L4 1Z", "#43ced8", null);
  oval(ctx, "#e1ffff", 13 + tilt * 5, -5, 4.3, 1.3, -0.32);
  oval(ctx, "#f98b65", 4, 10, 3.4, 1.8);
  if (air) oval(ctx, "#fff8d6", 21, -4, 1.5, 1.1);
  ctx.restore();
}

export function drawRider(ctx, x, y, angle, size, r, quiet) {
  const time = quiet ? 0 : r.time;
  const air = r.mode === "air",
    glide = r.kite > 0,
    down = r.mode === "tumble";
  const lift = air && r.jumped ? Math.min(1, r.airborne * 7) : 0;
  const bend = Math.min(
    1,
    0.09 +
      Math.max(0, r.edge) * 0.38 +
      r.impact * 0.86 +
      lift * 0.65 +
      (down ? 0.6 : 0),
  );
  const hip = -23 + 10 * bend + Math.sin(time * 9) * 0.75;
  const lean = down
    ? -0.53
    : glide
      ? -0.12
      : air
        ? 0.03 + r.edge * 0.27
        : 0.15 + 0.22 * r.edge + 0.14 * bend;
  const k = size / 104;

  const rotateHeight = 40 * k;
  // Rotate around the body, keeping the contact edge at its true height when aligned.
  const swing = down
    ? 1
    : air
      ? Math.min(1, Math.abs(r.angle - r.launchAngle) * 1.3)
      : 0;
  ctx.save();
  ctx.translate(x, y - (down ? Math.abs(Math.sin(angle)) * k * 18 : 0));
  ctx.rotate(angle);
  if (swing)
    ctx.translate(
      -Math.sin(angle) * rotateHeight * swing,
      (1 - Math.cos(angle)) * rotateHeight * swing,
    );
  ctx.scale(k, k);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (r.mount) {
    const rise = snowFox(ctx, time, air || glide, r.preview);
    ctx.translate(-5, -29 + rise);
    ctx.scale(0.83, 0.83);
  }
  draw(
    ctx,
    "M-52 -11Q-48 -3 -34 -3H32Q47 -3 53 -14Q51 1 35 2H-34Q-50 2 -52 -11Z",
    red,
    ink,
    3,
  );
  draw(ctx, "M-34 -1H34", null, r.boost > 0 ? "#ffe06e" : "#ff855f", 2);
  legs(ctx, hip, bend);
  ctx.translate(-bend * 5, hip);
  ctx.rotate(lean);
  flipper(ctx, 14, -22, glide ? -2.75 : air ? -1.82 : -1.14 + r.edge * 0.4);
  scarf(ctx, time, r.speed, air, lean);
  draw(
    ctx,
    "M-22 -19Q-22 -39 2 -38Q22 -37 22 -12Q22 6 2 7Q-23 7 -22 -19Z",
    ink,
  );
  draw(ctx, "M-2 -23Q13 -34 19 -18Q26 2 7 4Q-9 7 -2 -23Z", cream, null);
  draw(ctx, "M-16 -30L-9 -30L-6 0L-18 -3Z", "#4e9eaa", null);
  draw(
    ctx,
    "M-16 -28Q-5 -22 17 -29L20 -22Q6 -16 -14 -20Z",
    red,
    "#942333",
    1.6,
  );
  flipper(
    ctx,
    -11,
    -21,
    glide ? 2.55 : air ? 1.32 + r.edge * 0.57 : 0.56 + lean + 0.22 * bend,
  );
  helmet(ctx, time, air, lean, Math.sin(time * 9) * 0.7);
  ctx.restore();
}
