"use strict";

// All art is drawn in stage pixels. Small reusable motifs use local coordinates
// so the skyline, passing express and platform can move at different depths.
const mint = "#72ffe4",
  peach = "#ffb260",
  nightInk = "#130d37",
  canvas = $("scene"),
  ctx = canvas.getContext("2d"),
  motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
function ellipse(x, y, rx, ry, colour, rotation = 0) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  ctx.fill();
}
function line(x1, y1, x2, y2, colour, weight) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = weight;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
function shape(points, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < points.length; i++)
    ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}
function block(x, y, w, h, colour) {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}
const artPaths = new Map();
function motif(path, colour, stroke, width = 1) {
  let shape = artPaths.get(path);
  if (!shape) {
    shape = new Path2D(path);
    artPaths.set(path, shape);
  }
  if (colour) {
    ctx.fillStyle = colour;
    ctx.fill(shape);
  }
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke(shape);
  }
}
function sparkle(x, y, r, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  motif("M0 -1 Q.07 -.1 .77 0Q.07 .1 0 1Q-.07 .1 -.77 0Q-.07 -.1 0 -1", colour);
  ctx.restore();
}
// Edition colours vary independently of lane colours.
const nightColours = [
  ["#1a1755", "#35267a", "#5942a1", "#ad539e", "#ff658f"],
  ["#200f47", "#41206b", "#743d96", "#ce4d93", "#ff785c"],
  ["#101e51", "#203572", "#325095", "#437f9d", "#6ed7c2"],
  ["#290d48", "#501865", "#812975", "#c54e8d", "#ff9954"],
  ["#121757", "#292476", "#5143af", "#9752b1", "#ff5da3"],
];
function moon(x, y, r, flash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 80, r / 80);
  ellipse(0, 0, 101 + flash * 2, 101 + flash * 2, "#8053be52");
  ellipse(0, 0, 88, 88, "#ffa499a1");
  ellipse(0, 0, 80, 80, "#ffae76");
  motif("M-78 16 A80 80 0 0 1 79 -14 Q22 53 -78 16", "#ffdf94");
  motif("M-72 -22Q-63 -66 -9 -75Q-52 -55 -72 -22", "#fff3b9");
  ellipse(39, -38, 11, 7, "#ffc683", 0.65);
  ellipse(51, -17, 5, 4, "#ffc683");
  ellipse(-42, -12, 8, 5, "#ffc683", -0.35);
  motif(
    "M-23 -4 Q-18 4 -12 -4 M12 -4Q17 4 23 -4 M-4 5Q0 10 4 5",
    null,
    "#a24561",
    3.4,
  );
  ellipse(-28, 4, 7, 3, "#ff9573");
  ellipse(28, 4, 7, 3, "#ff9573");
  // Rings disappear behind the planet.
  motif(
    "M-77 -17 C-155 10 -104 42 17 20 S163 -33 73 -30L74 -25C130 -26 101 -8 9 10S-121 14 -76 -11Z",
    "#ffe4ae",
  );
  sparkle(80, -3, 11, "#fffbe1");
  sparkle(-86, 32, 6, "#fffbe1");
  ctx.restore();
}
function cloud(x, y, k, colour, edge) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  motif(
    "M-125 0L-59 -6Q-44 -36 -19 -23Q-3 -61 31 -45Q48 -38 48 -23Q72 -29 82 -13L144 -8L81 -5L100 0Z",
    colour,
  );
  motif(
    "M-68 -4Q-44 -36 -19 -23Q-3 -61 31 -45Q2 -53 -14 -16Q-44 -28 -68 -4",
    edge,
  );
  block(-42, 6, 96, 3, colour);
  block(-65, 6, 15, 3, colour);
  ctx.restore();
}
// A little whale-shaped night bus sails above the rooftops. It travels more
// slowly than the towers, and only the propeller and tail use a local clock.
function skyFerry(w, h, drift, k, palette, flash) {
  const size = Math.min(k * 1.06, w / 840, h / 370);
  const cycle = w + size * 196;
  const x = cycle - ((w * 0.72 + drift * 22 * size) % cycle) - size * 98;
  const y = h * 0.198 + Math.sin(drift * 1.17) * size * 5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  line(56, -4, 101, -4, palette[2], 2.5);
  line(38, 5, 76, 5, palette[3], 1.5);
  ctx.save();
  ctx.translate(34, -4);
  ctx.rotate(Math.sin(drift * 2.4) * 0.19);
  motif(
    "M-10 4Q11 -4 21 -21Q30 -15 21 -3Q32 5 27 15Q5 4 -10 11Z",
    palette[4],
    nightInk,
    2.7,
  );
  ctx.restore();
  motif("M-28 12V24M10 11V24", null, nightInk, 2);
  motif("M-36 21H15L9 31H-26Z", "#403467", nightInk, 2.4);
  for (let n = 0; n < 4; n++)
    block(-25 + n * 8, 23, 5, 4, n === 1 ? "#ffe39c" : "#afa3db");
  motif(
    "M-56 -4Q-55 -27 -26 -29C1 -33 21 -11 43 -11L42 2C23 10 14 18 -17 18Q-58 17 -56 -4Z",
    palette[4],
    nightInk,
    3,
  );
  motif("M-54 0Q-35 9 -11 5Q19 2 33 2Q-4 21 -33 14Q-51 11 -54 0", "#ffd4ad");
  ellipse(-35, -7, 3.3, 4, nightInk);
  ellipse(-36, -8, 1, 1, "#fff8e1");
  motif("M-48 -4Q-46 0 -41 -4", null, nightInk, 1.8);
  motif("M-5 -5Q-7 8 16 11L13 -3Q5 -7 -5 -5", palette[3], nightInk, 2);
  motif("M-39 -20L-25 -24L-18 -23", null, "#ffeaa7", 2.2);
  ellipse(17, -10, 2.7, 2.7, "#ffe78a");
  if (flash > 0.3) sparkle(17, -10, flash * 7, "#fffce2");
  ctx.restore();
}
function firmament(w, h, drift, flash, palette, k) {
  block(0, 0, w, h, palette[0]);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.14);
  ctx.bezierCurveTo(w * 0.29, h * 0.32, w * 0.67, h * 0.025, w, h * 0.185);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fillStyle = palette[1];
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, h * 0.28);
  ctx.bezierCurveTo(w * 0.42, h * 0.17, w * 0.7, h * 0.37, w, h * 0.21);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fillStyle = palette[2];
  ctx.fill();
  for (let n = 0; n < 35; n++) {
    const x = (((n * 317.13 + w * 0.47 - drift * 1.5) % w) + w) % w;
    const y = h * (0.081 + ((n * n * 13 + n * 7 + 13) % 53) * 0.0042);
    if (n % 5) block(x, y, 2, 2, "#b3acff");
    else sparkle(x, y, (4 + (n % 4) + flash) * k, "#fff1ce");
  }
  for (let n = 0; n < 3; n++) {
    const x = w - ((drift * 18 + n * w * 0.33) % (w + 80));
    const y = h * (0.135 + 0.05 * n);
    line(x, y, x + 52 * k, y - 13 * k, "#a78def87", 1.7 * k);
    ellipse(x, y, 2 * k, 2 * k, "#ffc9ae");
  }
  moon(w * 0.755, h * 0.218, Math.min(h * 0.105, w * 0.135), flash);
  const span = k * 355;
  for (let i = -1; i < w / span + 2; i++) {
    const index = i + Math.floor((drift * 9 * k) / span);
    cloud(
      i * span - ((drift * 9 * k) % span),
      h * (0.3 + 0.029 * (index % 2)),
      k * (0.86 + 0.18 * Math.sin(index * 3.5)),
      palette[3],
      palette[4],
    );
  }
}
function antenna(x, y, k, flash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  motif(
    "M-46 102L-13 25L-6 -8H6L13 25L46 102ZM-20 77L0 48L20 77L0 60Z",
    "#292059",
  );
  motif("M-1 -49V-7M-7 -31V-10", null, "#8770c3", 2.8);
  ellipse(-1, -49, 3.3, 3.3, flash > 0.55 ? "#ffe39d" : "#fa5485");
  ellipse(0, -6, 30, 13, "#27194e");
  ellipse(0, -9, 30, 8, "#e565a5");
  ellipse(0, -11, 19, 4, "#663086");
  block(-24, 1, 48, 6, "#422766");
  for (let i = -2; i < 3; i++) block(i * 8 - 2, 1, 4, 4, "#9aeafa");
  motif("M-13 27H13M-21 47H21M-28 68H28", null, "#dc548d", 3);
  ctx.restore();
}
function motifRoof(x, roof, width, k, palette) {
  const center = x + width * 0.5;
  ellipse(center, roof, width * 0.42, 8 * k, "#76458e");
  block(x + width * 0.1, roof, width * 0.8, 1.5 * k, palette[4]);
}
function buildings(w, h, k, drift, palette, flash, bar) {
  // Modular lots form a continuous skyline without rendering invisible blocks.
  const unit = Math.max(30, 53 * k);
  for (let layer = 0; layer < 2; layer++) {
    const travel = drift * (layer ? 24 : 12) * k;
    const base = h * (layer ? 0.71 : 0.6);
    const offset = travel % unit;
    const first = Math.floor(travel / unit);
    for (let i = -1; i < w / unit + 1; i++) {
      const lot = first + i;
      const x = i * unit - offset;
      const roof = h * ((layer ? 0.404 : 0.28) + 0.012 * ((lot * 7 + 99) % 11));
      const width = unit * (layer ? 0.88 : 1.06);
      const ink = layer ? "#211b50" : "#573784";
      const side = layer ? "#302260" : "#6c4090";
      block(x, roof, width, base - roof, ink);
      block(x, roof, width * 0.27, base - roof, side);
      block(x + width * 0.13, roof - 7 * k, width * 0.5, 7 * k, ink);
      if (lot % 3 === 0) {
        block(x + width * 0.36, roof - 20 * k, k * 2, 20 * k, ink);
        block(x + width * 0.36, roof - 21 * k, k * 2, 3 * k, palette[4]);
      }
      if (!layer && lot % 11 === 2)
        antenna(x + width * 0.65, roof - 33 * k, k * 0.8, flash);
      if (layer && lot % 5 === 1) {
        block(x + width * 0.06, roof + 11 * k, width * 0.13, k * 33, "#272049");
        for (let j = 0; j < 4; j++)
          block(
            x + width * 0.08,
            roof + (13 + 8 * j) * k,
            width * 0.09,
            4 * k,
            (j + bar) % 4 ? "#6e71b0" : "#eb748f",
          );
      } else if (!layer && lot % 5 === 0) {
        motifRoof(x, roof, width, k, palette);
      }
      const lamps = layer ? "#5d61ae" : "#c56aa8";
      for (let row = 0; row < 4; row++) {
        const ly = roof + k * (7 + 9 * row);
        if (ly > base) break;
        block(
          x + width * 0.37,
          ly,
          width * (row % 2 ? 0.34 : 0.48),
          2.8 * k,
          lamps,
        );
        if ((lot + row + bar) % 4 === 0)
          block(
            x + width * 0.37,
            ly,
            width * 0.18,
            2.8 * k,
            layer ? "#8acee7" : "#fa907d",
          );
      }
    }
  }
}
function express(w, h, k, drift, bar) {
  const rail = h * 0.593;
  ctx.save();
  ctx.translate(0, rail);
  const step = Math.max(64, 137 * k);
  for (let x = -((drift * 50 * k) % step); x < w + step; x += step) {
    block(x - 6 * k, 0, 12 * k, h * 0.17, "#1e1749");
    if (h > 430) {
      ctx.strokeStyle = "#352563";
      ctx.lineWidth = k * 5;
      ctx.beginPath();
      ctx.moveTo(x, h * 0.107);
      ctx.bezierCurveTo(
        x + step * 0.16,
        h * 0.012,
        x + step * 0.83,
        h * 0.012,
        x + step,
        h * 0.107,
      );
      ctx.stroke();
    }
    line(x, 1, x + step * 0.5, h * 0.106, "#2b2257", 7 * k);
    line(x + step * 0.5, h * 0.106, x + step, 1, "#2b2257", 7 * k);
  }
  block(0, 0, w, 10 * k, "#211342");
  block(0, 0, w, 2 * k, "#ba5c97");
  const car = 143 * k;
  const period = w + car * 5.5;
  const front = (w * 0.8 + drift * 47 * k) % period;
  for (let n = 0; n < 5; n++) {
    const x = front - car * (n + 1);
    if (x > w || x < -car * 1.3) continue;
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(k, k);
    const nose = n === 0;
    if (nose) {
      motif(
        "M1 -3V-34Q2 -40 9 -40H98Q122 -39 150 -10Q157 -5 148 -2Z",
        "#a44b8d",
        nightInk,
        2,
      );
      motif("M98 -36H104Q120 -32 137 -17L113 -18Z", "#25235c");
      motif("M135 -11H149L152 -8L143 -7Z", "#ffda92");
    } else {
      block(0, -40, 141, 38, "#863e82");
      block(0, -40, 141, 3, "#e0709d");
      block(15, -44, 42, 4, "#533269");
    }
    block(0, -11, 131, 3, "#f08396");
    const windows = nose ? 5 : 7;
    for (let j = 0; j < windows; j++) {
      const x = 8 + j * 18;
      block(x, -33, 14, 16, "#382354");
      block(x + 1, -32, 12, 13, (j + bar + n) % 4 ? "#9994c3" : "#ffc17f");
      if ((j + n) % 3 === 1) {
        ellipse(x + 6, -22, 3, 4, "#4a3267");
        block(x + 2, -20, 9, 2, "#4a3267");
      }
    }
    block(8, -4, 123, 3, "#37204b");
    ctx.restore();
  }
  ctx.restore();
}
function platform(w, h, k, drift, flash, bar, y) {
  block(0, y, w, h - y, "#242253");
  block(0, y, w, 6 * k, "#736eb3");
  block(0, y + 6 * k, w, 5 * k, "#4c448e");
  block(0, y + 11 * k, w, 3 * k, "#161440");
  const unit = Math.max(55, 96 * k);
  const scroll = drift * 192 * k;
  for (let i = -1; i < w / unit + 2; i++) {
    const x = i * unit - (scroll % unit);
    const lit = (i + Math.floor(scroll / unit) + bar) % 4 === 0;
    block(x, y + 6 * k, unit * 0.78, 4 * k, lit ? "#ffcf87" : "#c37b87");
    line(x, y + 14 * k, x - unit * 0.42, h, "#131238", 3 * k);
    block(x + 8 * k, y + 18 * k, unit * 0.59, 2 * k, "#302964");
  }
  // The near wall slides faster than the ties. Its beat lights sit below the pads.
  const edge = h * 0.894;
  block(0, edge, w, h - edge, "#100e31");
  block(0, edge, w, 3 * k, "#64569c");
  const span = unit * 1.9;
  for (let x = -((drift * 289 * k) % span); x < w + span; x += span) {
    block(x, edge + 6 * k, span * 0.94, 4 * k, "#40306c");
    block(x, edge + 6 * k, span * (0.22 + 0.13 * flash), 4 * k, "#ce4881");
    for (let i = 0; i < 3; i++)
      line(
        x + i * 8 * k,
        edge + 27 * k,
        x + (i * 8 + 8) * k,
        edge + 16 * k,
        "#3b2a64",
        4 * k,
      );
  }
}
const feverPalette = ["#6a0b59", "#bb1657", "#f34563", "#ff794c", "#ffc834"];
function nightRail(w, h, t, platformY) {
  const pulse = motion ? beatClock(t) : 0;
  const flash = motion ? Math.pow(1 - (pulse % 1), 3) : 0;
  const drift = motion ? t : 0;
  const k = Math.max(0.42, Math.min(h / 540, w / 600, 1.75));
  const palette = combo >= 15 ? feverPalette : nightColours[route];
  const bar = Math.floor(pulse) % 4;
  firmament(w, h, drift, flash, palette, k);
  skyFerry(w, h, drift, k, palette, flash);
  buildings(w, h, k, drift, palette, flash, bar);
  express(w, h, k, drift, bar);
  platform(w, h, k, drift, flash, bar, platformY);
}
