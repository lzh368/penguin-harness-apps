// Side-on gallop. The paws and hocks swing from the shoulder and hip,
// with the far pair offset half a beat and tucked on a leap.
const shapes = new Map();
function ink(c, d, color, line = "#462935", width = 2) {
  let p = shapes.get(d);
  if (!p) {
    p = new Path2D(d);
    shapes.set(d, p);
  }
  if (color) {
    c.fillStyle = color;
    c.fill(p);
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = width;
    c.stroke(p);
  }
}
function spot(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
const orange = "#ff882e",
  milk = "#fff4d6",
  dark = "#372432";
export function snowFox(c, t, air, rest = false) {
  const phase = t * 18,
    rise = air ? -5 : rest ? 0 : -3 * Math.abs(Math.sin(phase));
  c.save();
  c.translate(0, rise);
  c.lineCap = c.lineJoin = "round";
  c.save();
  c.translate(-21, -24);
  c.rotate(0.16 * Math.sin(t * 9) + (air ? 0.32 : 0));
  ink(
    c,
    "M4 -7Q-11 -21 -25 -18Q-42 -16 -55 -28Q-58 -12 -46 -3Q-51 -4 -54 -6Q-40 18 -15 9L0 5Z",
    orange,
  );
  ink(
    c,
    "M-54 -25Q-54 -14 -44 -3L-51 -4Q-43 6 -32 7L-37 -3L-29 -3L-36 -15Z",
    milk,
    null,
  );
  c.restore();
  function pair(back) {
    for (const side of [-1, 1]) {
      const stride = phase + (back ? 1.8 : 0) + (side < 0 ? 3.14 : 0);
      c.save();
      c.translate(side * 19, -22);
      c.rotate(
        air ? -0.85 * side : rest ? -0.14 * side : Math.cos(stride) * 0.84,
      );
      ink(c, "M-7 0Q-8 10 -3 15H5L8 0", back ? "#c75025" : orange);
      c.translate(0, 12);
      c.rotate(side * (air ? 0.95 : 0.37 + 0.53 * Math.sin(stride)));
      ink(
        c,
        "M-4 -2L-5 10Q-5 13 8 12Q12 8 4 6L4 -1",
        back ? "#833834" : "#653136",
      );
      c.restore();
    }
  }
  pair(true);
  ink(
    c,
    "M-28 -30Q-18 -40 6 -36Q22 -37 29 -45L34 -23Q17 -6 -16 -13Q-30 -13 -28 -30Z",
    orange,
  );
  ink(c, "M-10 -17Q15 -13 24 -36L32 -21Q19 -9 -10 -14Z", milk, null);
  pair(false);
  c.save();
  c.translate(28, -39);
  c.rotate(0.05 * Math.sin(phase));
  ink(
    c,
    "M-18 -5L-22 -24L-6 -15L7 -13L18 -23L18 -5L28 4L19 9Q5 20 -14 10L-22 5Z",
    orange,
  );
  ink(c, "M-17 -10L-19 -19L-9 -12M9 -10L16 -18L15 -8", "#863335", null);
  ink(c, "M-20 5Q-11 10 -3 2Q5 -3 12 3L25 4Q16 14 1 13L-10 10Z", milk, null);
  spot(c, 24, 3, 3.4, dark);
  spot(c, 9, -4, 3.2, dark);
  spot(c, 10, -5, 1.1, "white");
  ink(c, "M9 6Q14 11 20 6", null, dark, 1.5);
  ink(c, "M-15 10Q-7 14 5 14L2 20L-13 16Z", "#1fb2a8");
  c.restore();
  c.restore();
  return rise;
}

export function drawPickup(
  c,
  { x, rock, fox, slope = 0, lift = 0 },
  px,
  py,
  scale,
  r,
  quiet,
) {
  const t = quiet ? 0 : r.time;
  c.save();
  c.translate(px, py);
  c.lineJoin = c.lineCap = "round";
  if (rock) {
    c.rotate(slope);
    const k = Math.max(0.65, Math.min(1.36, (scale * 1.18) / 30));
    c.scale(k, k);
    ink(c, "M-30 0L-21 -19L-10 -28L7 -30L21 -20L30 0Z", "#493444");
    ink(c, "M-26 -2L-18 -19L-8 -25L7 -26L-4 -10Z", "#955e68", null);
    ink(c, "M-21 -20L-11 -30L4 -32L18 -22L10 -23L3 -19L-3 -22Z", milk, null);
    ink(c, "M-9 -3L3 -25L16 -3Z", "#ef4c32", milk, 2);
    ink(c, "M3 -17V-11", null, "white", 3);
    spot(c, 3, -7, 1.6, "white");
  } else {
    const k = Math.max(0.65, Math.min(1.2, scale / 28));
    if (fox) {
      c.save();
      c.translate(16 * k, -k * (6 + 5 * Math.sin(t * 6)));
      c.scale(k * 0.67, k * 0.67);
      snowFox(c, t, true);
      c.restore();
    }
    c.translate(0, lift - 4.3 * scale + Math.sin(t * 4 + x) * 2);
    c.scale(k, k);
    spot(c, 0, 0, 29 + 2 * Math.sin(t * 5), "#ffde5360");
    const d = "M0 -22L7 -8L22 -6L11 5L14 19L0 12L-14 19L-11 5L-22 -6L-7 -8Z";
    ink(c, d, null, "#fff6bf", 8);
    ink(c, d, "#ffbf15", "#983f12", 3.6);
    ink(c, "M0 -19L0 0L-18 -5L-6 -6Z", "#fff584", null);
    ink(c, "M0 0L11 15L0 10L-12 16Z", "#f58218", null);
    for (const side of [-1, 1]) {
      c.save();
      c.translate(side * 25, side * 16);
      c.rotate(t * 1.9);
      ink(c, "M0 -8L2 -2L6 0L2 2L0 8L-2 2L-6 0L-2 -2Z", "#ffffe3", null);
      c.restore();
    }
  }
  c.restore();
}
