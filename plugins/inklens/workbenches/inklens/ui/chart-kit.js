/** SVG chart kit: scales, frames, colours, legends and dataset shaping for InkLens charts. */
import { CHART_THEMES } from "./data.js";

export const NS = "http://www.w3.org/2000/svg";
export const W = 1000;
export const H = 560;

export const FIELDS = [
  { key: "__count__", label: "文献/文本数量", type: "num" },
  { key: "year", label: "年份", type: "dim" },
  { key: "journal", label: "期刊", type: "dim" },
  { key: "authors", label: "作者", type: "dim", multi: true },
  { key: "institutions", label: "机构", type: "dim", multi: true },
  { key: "keywords", label: "关键词", type: "dim", multi: true },
  { key: "source", label: "来源媒体/平台", type: "dim" },
  { key: "account", label: "账号", type: "dim" },
  { key: "category", label: "编码类别", type: "dim" },
  { key: "sentimentLabel", label: "情感倾向", type: "dim" },
  { key: "likes", label: "点赞", type: "num" },
  { key: "comments", label: "评论", type: "num" },
  { key: "reposts", label: "转发", type: "num" },
  { key: "textLength", label: "文本长度", type: "num" },
  { key: "yearNum", label: "年份（数值）", type: "num" },
];

/** Font stacks selectable per chart (style.fontFamily). "chart" keeps the theme font. */
export const FONT_STACKS = {
  chart: null,
  hei: "'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', 'Helvetica Neue', sans-serif",
  serif:
    "'Songti SC', 'Noto Serif SC', 'Source Han Serif SC', SimSun, Georgia, 'Times New Roman', serif",
  kai: "'Kaiti SC', KaiTi, STKaiti, 'Songti SC', serif",
  mono: "ui-monospace, 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace",
};

let ACTIVE_STYLE = null;
export function setActiveStyle(style) {
  ACTIVE_STYLE = style || null;
}
export function activeStyle() {
  return ACTIVE_STYLE;
}
/** Overall text scale: style.fontSize relative to the 16px reference size. */
export function styleScale(style = ACTIVE_STYLE) {
  const base = Number(style?.fontSize);
  return base ? Math.max(0.7, Math.min(2, base / 16)) : 1;
}

export function themeOf(chart) {
  const base =
    CHART_THEMES.find((t) => t.id === chart.themeId) || CHART_THEMES[0];
  const theme = { ...base, ...(chart.themeOverride || {}) };
  const s = chart.style || {};
  const font = FONT_STACKS[s.fontFamily];
  if (font) theme.font = font;
  if (s.textColor) theme.text = s.textColor;
  if (s.mutedColor) theme.muted = s.mutedColor;
  if (s.gridColor) theme.grid = s.gridColor;
  if (s.axisColor) theme.axis = s.axisColor;
  if (s.bg === "custom" && s.bgColor) theme.background = s.bgColor;
  return theme;
}

export function el(tag, attrs = {}, children = []) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined) continue;
    if (k === "text") node.textContent = String(v);
    else if (k === "cls") node.setAttribute("class", v);
    else node.setAttribute(k, String(v));
  }
  for (const c of [].concat(children)) if (c) node.appendChild(c);
  return node;
}

export function text(parent, x, y, str, opts = {}) {
  const size = Math.max(
    7,
    Math.round((opts.size || 14) * styleScale() * 10) / 10,
  );
  const t = el("text", {
    x,
    y,
    "font-size": size,
    "font-family": opts.font || null,
    fill: opts.fill || "#333",
    "text-anchor": opts.anchor || "start",
    "dominant-baseline": opts.baseline || "auto",
    "font-weight": opts.weight || null,
    opacity: opts.opacity ?? null,
    transform: opts.rotate ? `rotate(${opts.rotate} ${x} ${y})` : null,
    "letter-spacing": opts.spacing || null,
    "pointer-events": "none",
  });
  if (opts.tip) t.setAttribute("data-tip", opts.tip);
  t.textContent = str;
  parent.appendChild(t);
  return t;
}

export function fmt(n, d = 0) {
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 10000)
    return (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1) + "k";
  if (Math.abs(n) >= 1000)
    return n.toLocaleString("zh-CN", { maximumFractionDigits: d });
  return Number(n.toFixed(d)).toString();
}
export function pct(n, d = 1) {
  return Number.isFinite(n) ? (n * 100).toFixed(d) + "%" : "—";
}

export function niceMax(v) {
  if (!Number.isFinite(v) || v <= 0) return 1;
  const exp = Math.floor(Math.log10(v));
  const base = 10 ** exp;
  const n = v / base;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * base;
}

export function linearScale(d0, d1, r0, r1) {
  const span = d1 - d0 || 1;
  return (v) => r0 + ((v - d0) / span) * (r1 - r0);
}
export function bandScale(items, r0, r1, pad = 0.18) {
  const n = Math.max(1, items.length);
  const step = (r1 - r0) / n;
  const bw = step * (1 - pad * 2);
  const map = new Map(items.map((it, i) => [it, r0 + step * i + step * pad]));
  return { at: (it) => map.get(it) ?? r0, band: step, width: bw, step };
}

const MIX = (a, b, t) => {
  const pa = hex(a),
    pb = hex(b);
  return `rgb(${Math.round(pa[0] + (pb[0] - pa[0]) * t)},${Math.round(pa[1] + (pb[1] - pa[1]) * t)},${Math.round(pa[2] + (pb[2] - pa[2]) * t)})`;
};
function hex(h) {
  if (!h || h[0] !== "#") return [47, 93, 138];
  const s =
    h.length === 4 ? "#" + [...h.slice(1)].map((c) => c + c).join("") : h;
  return [
    parseInt(s.slice(1, 3), 16),
    parseInt(s.slice(3, 5), 16),
    parseInt(s.slice(5, 7), 16),
  ];
}

export function paletteOf(theme, style) {
  /* 一张图只有一个色板：style.palette 就是画出来的颜色，没有就退回主题色 */
  const pal = style?.palette;
  return Array.isArray(pal) && pal.length ? pal : theme.colors;
}
export function colorAt(theme, style, i, t = null) {
  const pal = paletteOf(theme, style);
  if (style?.colorMode === "single") return style.singleColor || pal[0];
  if (style?.colorMode === "value" && t !== null) {
    const stops = pal.slice(0, Math.min(4, pal.length));
    const pos = Math.min(0.999, Math.max(0, t)) * (stops.length - 1);
    const lo = Math.floor(pos),
      hi = Math.min(stops.length - 1, lo + 1);
    return MIX(stops[lo], stops[hi], pos - lo);
  }
  return pal[((i % pal.length) + pal.length) % pal.length];
}

/* 渐变与透明度：整张图画完之后统一套一遍。
   只改「实心用色」的图形（柱子、饼扇、节点、图例），本来就半透明的装饰形状不动。 */
export function applyPaintFx(svg, chart, theme, style) {
  const s = style || {};
  const pal = paletteOf(theme, s);
  const fx = s.seriesFx || {};
  const defs = svg.querySelector("defs");
  if (!defs) return;
  const strength =
    s.gradientStrength === "soft"
      ? 0.9
      : s.gradientStrength === "strong"
        ? 0.55
        : 0.78;
  const dir =
    s.gradientDirection === "h"
      ? "h"
      : s.gradientDirection === "v"
        ? "v"
        : "auto";
  const jobs = new Map();
  pal.forEach((color, i) => {
    const own = fx[i] || {};
    const grad = own.grad == null ? !!s.gradient : !!own.grad;
    const alpha =
      own.alpha == null
        ? Number(s.opacity == null ? 0.9 : s.opacity)
        : Number(own.alpha);
    if (!grad && alpha >= 0.999) return;
    const key = String(color).toLowerCase();
    if (!jobs.has(key)) jobs.set(key, { grad, alpha, i, color });
  });
  if (!jobs.size) return;
  const nodes = [...svg.querySelectorAll("[fill]")];
  const gradFor = (job, horizontal) => {
    const tag = `${job.i}-${horizontal ? "h" : "v"}-${String(strength).replace(".", "")}`;
    const id = `inkfx-${chart?.id || "c"}-${tag}`;
    if (!defs.querySelector("#" + id)) {
      /* 纵向从基线往上淡出（柱子底部实、顶部轻），横向从左往右淡出 */
      const g = horizontal
        ? el("linearGradient", { id, x1: "0", y1: "0", x2: "1", y2: "0" })
        : el("linearGradient", { id, x1: "0", y1: "1", x2: "0", y2: "0" });
      g.appendChild(
        el("stop", {
          offset: "0%",
          "stop-color": job.color,
          "stop-opacity": "1",
        }),
      );
      g.appendChild(
        el("stop", {
          offset: "62%",
          "stop-color": job.color,
          "stop-opacity": String(
            Number((1 - (1 - strength) * 0.55).toFixed(3)),
          ),
        }),
      );
      g.appendChild(
        el("stop", {
          offset: "100%",
          "stop-color": job.color,
          "stop-opacity": String(strength),
        }),
      );
      defs.appendChild(g);
    }
    return `url(#${id})`;
  };
  jobs.forEach((job) => {
    nodes.forEach((node) => {
      if (
        String(node.getAttribute("fill")).toLowerCase() !==
        String(job.color).toLowerCase()
      )
        return;
      const fo = Number(
        node.getAttribute("fill-opacity") == null
          ? 1
          : node.getAttribute("fill-opacity"),
      );
      const rawOp = node.getAttribute("opacity");
      const op = rawOp == null ? 1 : Number(rawOp);
      const solid = fo >= 0.8 && op >= 0.8;
      if (job.grad) {
        let horizontal = dir === "h";
        if (dir === "auto") {
          try {
            const bb = node.getBBox();
            horizontal = bb.width > bb.height * 1.6;
          } catch {
            /* 未渲染时按纵向 */
          }
        }
        node.setAttribute("fill", gradFor(job, horizontal));
      }
      /* 半透明的装饰形状（雷达填充、小提琴、散点）只换渐变，不动它原本的透明度 */
      if (!solid) return;
      if (job.alpha < 0.999) node.setAttribute("opacity", String(job.alpha));
      else if (rawOp != null) node.removeAttribute("opacity");
    });
  });
}

export function roundRect(x, y, w, h, r) {
  /* 高度不足两个圆角时把圆角收小，避免出现 v--3 这类非法路径 */
  const W = Math.max(0, w),
    H = Math.max(0, h);
  const rr = Math.max(0, Math.min(r, W / 2, H / 2));
  const bx = W - 2 * rr,
    by = H - 2 * rr;
  return `M${x + rr},${y} h${bx} a${rr},${rr} 0 0 1 ${rr},${rr} v${by} a${rr},${rr} 0 0 1 -${rr},${rr} h-${bx} a${rr},${rr} 0 0 1 -${rr},-${rr} v-${by} a${rr},${rr} 0 0 1 ${rr},-${rr} z`;
}

export function svgRoot(theme, opts = {}) {
  const width = opts.width || W;
  const height = opts.height || H;
  const svg = el("svg", {
    viewBox: `0 0 ${width} ${height}`,
    width,
    height,
    role: "img",
    "font-family": theme.font,
    style: "max-width:100%;height:auto;display:block",
  });
  const bg = opts.bg || theme.background;
  if (bg && bg !== "transparent")
    svg.appendChild(el("rect", { x: 0, y: 0, width, height, fill: bg }));
  const defs = el("defs");
  svg.appendChild(defs);
  return { svg, defs, width, height };
}

export function addTitle(svg, chart, theme, style, width) {
  let y = 0;
  if (style.showTitle !== false) {
    text(svg, 30, 36, chart.title || chart.name || "未命名图表", {
      size: style.titleSize || 20,
      fill: style.titleColor || theme.text,
      weight: style.titleWeight ?? 600,
    });
    y = 36;
  }
  const sub = style.subtitle || chart.subtitle;
  if (sub) {
    text(svg, 30, y + 22, sub, {
      size: style.subtitleSize || 14,
      fill: style.mutedColor || theme.muted,
    });
    y += 22;
  }
  return y;
}

export function emptyState(svg, theme, style, message, detail = "") {
  const w = svg.viewBox.baseVal.width || W,
    h = svg.viewBox.baseVal.height || H;
  const g = el("g");
  g.appendChild(
    el("rect", {
      x: 30,
      y: 30,
      width: w - 60,
      height: h - 60,
      rx: 14,
      fill: "none",
      stroke: theme.grid,
      "stroke-dasharray": "5 6",
    }),
  );
  text(g, w / 2, h / 2 - 6, message, {
    size: 16,
    fill: theme.muted,
    anchor: "middle",
    weight: 500,
  });
  if (detail)
    text(g, w / 2, h / 2 + 22, detail, {
      size: 12,
      fill: theme.muted,
      anchor: "middle",
      opacity: 0.8,
    });
  svg.appendChild(g);
}

export function drawLegend(svg, items, theme, style, box, position = "right") {
  if (!items.length || style.showLegend === false) return;
  if (position === "right") {
    const x = box.x + box.w + 16;
    let y = box.y + 6;
    items.slice(0, 12).forEach((it, i) => {
      if (y > box.y + box.h - 4) return;
      svg.appendChild(
        el("rect", {
          x,
          y: y - 8,
          width: 10,
          height: 10,
          rx: 2,
          fill: it.color,
        }),
      );
      text(svg, x + 16, y + 1, it.name, {
        size: style.legendSize || 12,
        fill: theme.muted,
      });
      y += 19;
    });
  } else if (position === "bottom") {
    let x = box.x,
      y = box.y + box.h + 28;
    items.slice(0, 10).forEach((it) => {
      svg.appendChild(
        el("rect", {
          x,
          y: y - 8,
          width: 10,
          height: 10,
          rx: 2,
          fill: it.color,
        }),
      );
      text(svg, x + 15, y + 1, it.name, {
        size: style.legendSize || 12,
        fill: theme.muted,
      });
      x += 26 + it.name.length * 11;
    });
  } else if (position === "top") {
    let x = box.x,
      y = box.y - 14;
    items.slice(0, 10).forEach((it) => {
      svg.appendChild(
        el("rect", {
          x,
          y: y - 8,
          width: 10,
          height: 10,
          rx: 2,
          fill: it.color,
        }),
      );
      text(svg, x + 15, y + 1, it.name, {
        size: style.legendSize || 12,
        fill: theme.muted,
      });
      x += 26 + it.name.length * 11;
    });
  }
}

export function dimValues(record, key) {
  if (!key) return [];
  if (key === "keywords")
    return (record.keywords || []).filter(Boolean).map(String);
  if (key === "authors")
    return (record.authors || []).filter(Boolean).map(String);
  if (key === "institutions")
    return (record.institutions || []).filter(Boolean).map(String);
  const v = record[key];
  if (v === null || v === undefined || v === "") return [];
  if (Array.isArray(v)) return v.map(String);
  return [String(v)];
}

export function numValue(record, key) {
  if (key === "__count__") return 1;
  if (key === "textLength")
    return (record.text || "").length || (record.abstract || "").length;
  if (key === "yearNum") return Number(record.year) || 0;
  const v = Number(record[key]);
  return Number.isFinite(v) ? v : NaN;
}

export function filterRecords(records, chart) {
  const f = chart.filter;
  if (!f || !f.field || f.value === undefined || f.value === "") return records;
  return records.filter((r) => dimValues(r, f.field).includes(String(f.value)));
}

/** Aggregate records into a label × series table for cartesian charts. */
export function categorySeries(records, chart) {
  const style = chart.style || {};
  const xKey = chart.mapping?.x || "journal";
  const groupKey = chart.mapping?.group || "";
  const metric =
    chart.mapping?.y && chart.mapping.y !== "" ? chart.mapping.y : "__count__";
  const agg =
    chart.options?.aggregate || (metric === "__count__" ? "count" : "sum");
  const map = new Map();
  const groupMap = new Map();
  records.forEach((r) => {
    const xs = dimValues(r, xKey);
    if (!xs.length) return;
    const gs = groupKey ? dimValues(r, groupKey) : [""];
    const v = numValue(r, metric);
    xs.forEach((x) => {
      if (!map.has(x)) map.set(x, new Map());
      gs.forEach((g) => {
        const row = map.get(x);
        const cur = row.get(g) || { sum: 0, n: 0 };
        if (Number.isFinite(v)) {
          cur.sum += v;
          cur.n += 1;
        }
        row.set(g, cur);
        if (!groupMap.has(g)) groupMap.set(g, 0);
        groupMap.set(g, groupMap.get(g) + 1);
      });
    });
  });
  let labels = [...map.keys()];
  let seriesNames = groupKey
    ? [...new Set([...groupMap.keys()].filter(Boolean))]
    : [
        chart.mapping?.yLabel ||
          (metric === "__count__" ? "数量" : fieldLabel(metric)),
      ];
  if (groupKey && seriesNames.length > 8) {
    const top = [...groupMap.entries()]
      .filter(([k]) => k)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map((e) => e[0]);
    seriesNames = top;
  }
  const valueOf = (x, g) => {
    const rec = map.get(x)?.get(g) || map.get(x)?.get("") || { sum: 0, n: 0 };
    if (agg === "mean") return rec.n ? rec.sum / rec.n : 0;
    if (agg === "count") return rec.n || (map.get(x) ? 1 : 0);
    return rec.sum;
  };
  const totals = new Map(
    labels.map((l) => [l, seriesNames.reduce((s, g) => s + valueOf(l, g), 0)]),
  );
  const isTime =
    /^(year|年份)$/i.test(xKey) || labels.every((l) => /^\d{4}$/.test(l));
  if (chart.options?.sort === "none") {
    /* 保持记录顺序：论文表格的自定义次序 */
  } else if (isTime) labels.sort((a, b) => Number(a) - Number(b));
  else labels.sort((a, b) => (totals.get(b) || 0) - (totals.get(a) || 0));
  const topN = Number(chart.options?.topN) || 0;
  if (topN > 0 && !isTime) labels = labels.slice(0, topN);
  if (chart.options?.sort === "asc") labels.reverse();
  if (chart.options?.sort === "alpha")
    labels.sort((a, b) => String(a).localeCompare(String(b), "zh"));
  const series = seriesNames.map((name) => ({
    name: String(name || "数量"),
    values: labels.map((l) => {
      const rec = map.get(l)?.get(name) || map.get(l)?.get("");
      if (!rec && groupKey) return 0;
      if (agg === "mean") return rec?.n ? rec.sum / rec.n : 0;
      if (agg === "count") return rec?.n || (map.get(l) ? 1 : 0);
      return rec?.sum || 0;
    }),
  }));
  return { labels, series, isTime, metric, agg, total: labels.length };
}

export function fieldLabel(key, fields = FIELDS) {
  return fields.find((f) => f.key === key)?.label || key;
}

export function crossTable(records, xKey, yKey, max = 9) {
  const xs = new Map(),
    ys = new Map();
  const pairs = [];
  records.forEach((r) => {
    dimValues(r, xKey).forEach((x) => {
      if (yKey) dimValues(r, yKey).forEach((y) => pairs.push([x, y]));
      else pairs.push([x, "全部"]);
    });
  });
  pairs.forEach(([x, y]) => {
    xs.set(x, (xs.get(x) || 0) + 1);
    ys.set(y, (ys.get(y) || 0) + 1);
  });
  const rows = [...xs.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map((e) => e[0]);
  const cols = [...ys.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map((e) => e[0]);
  const matrix = rows.map(() => cols.map(() => 0));
  pairs.forEach(([x, y]) => {
    const i = rows.indexOf(x),
      j = cols.indexOf(y);
    if (i >= 0 && j >= 0) matrix[i][j]++;
  });
  return { rows, cols, matrix };
}

export function annotateAxes(
  g,
  theme,
  style,
  x,
  y,
  w,
  h,
  xLabels,
  xScale,
  yScale,
  yTicks,
  opts = {},
) {
  const fs = style.tickSize || 13;
  if (style.showGrid !== false) {
    yTicks.forEach((t) => {
      const yy = yScale(t);
      g.appendChild(
        el("line", {
          x1: x,
          x2: x + w,
          y1: yy,
          y2: yy,
          stroke: theme.grid,
          "stroke-width": 1,
        }),
      );
    });
  }
  if (style.showAxis !== false) {
    g.appendChild(
      el("line", {
        x1: x,
        x2: x,
        y1: y,
        y2: y + h,
        stroke: theme.axis,
        "stroke-width": 1,
      }),
    );
    g.appendChild(
      el("line", {
        x1: x,
        x2: x + w,
        y1: y + h,
        y2: y + h,
        stroke: theme.axis,
        "stroke-width": 1,
      }),
    );
  }
  yTicks.forEach((t) =>
    text(g, x - 10, yScale(t) + 4, fmt(t, 1), {
      size: fs,
      fill: theme.muted,
      anchor: "end",
    }),
  );
  const step = Math.max(1, Math.ceil(xLabels.length / 18));
  xLabels.forEach((l, i) => {
    if (i % step) return;
    const cx = xScale.at(l) + xScale.width / 2;
    const rotate = Number(style.axisX?.rotate) || 0;
    const maxChars = opts.maxChars || 8;
    const label =
      String(l).length > maxChars
        ? String(l).slice(0, maxChars - 1) + "…"
        : String(l);
    text(g, cx, y + h + 18, label, {
      size: fs,
      fill: theme.muted,
      anchor: rotate ? "end" : "middle",
      rotate,
    });
  });
  const yTitle = style.axisY?.title;
  if (yTitle)
    text(g, x - 46, y + h / 2, yTitle, {
      size: fs,
      fill: theme.muted,
      anchor: "middle",
      rotate: -90,
    });
  const xTitle = style.axisX?.title;
  if (xTitle)
    text(g, x + w / 2, y + h + 44, xTitle, {
      size: fs,
      fill: theme.muted,
      anchor: "middle",
    });
}

export function tipAttr(label, value) {
  return `${label}：${value}`;
}
