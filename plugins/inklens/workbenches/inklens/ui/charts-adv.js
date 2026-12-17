/** Advanced scientific chart renderers: word clouds, networks, flows, hierarchies, maps. */
import {
  el,
  text,
  fmt,
  pct,
  W,
  H,
  colorAt,
  paletteOf,
  roundRect,
  emptyState,
  drawLegend,
  dimValues,
  numValue,
  crossTable,
  categorySeries,
  fieldLabel,
} from "./chart-kit.js";
import {
  cooccurrence,
  networkFrom,
  keywordsOf,
  centrality,
} from "./analysis.js";
import { correlationMatrix, toNumber } from "./stats.js";

let uid = 0;
const gid = () => `ink-grad-${++uid}`;

/* ---------------- word cloud ---------------- */
export function drawWordcloud(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  /* 没有「关键词」列的普通表格（绝大多数用户的数据）自动改用正文分词，
     否则一建词云就是「暂无词频数据」 */
  const kw = keywordsOf(ctx.records);
  const source = chart.options?.wordSource || (kw.length ? "keywords" : "text");
  let rows = [];
  if (source === "keywords") {
    rows = kw.map((r) => ({ word: r.word, count: r.count }));
  } else {
    rows = (ctx.analytics?.freq?.all || []).map((r) => ({
      word: r.word,
      count: r.freq,
    }));
  }
  if (!rows.length)
    return emptyState(
      svg,
      theme,
      style,
      "暂无词频数据",
      "导入文献或平台文本后，关键词与正文分词会自动汇入",
    );
  rows = rows.slice(0, Number(chart.options?.topN) || 70);
  const pal = paletteOf(theme, style);
  const max = rows[0].count,
    min = rows[rows.length - 1].count;
  const sizeOf = (c) => 13 + 34 * Math.sqrt((c - min + 1) / (max - min + 1));
  const placed = [];
  const cx = W / 2,
    cy = 300;
  rows.forEach((r, i) => {
    const fs = sizeOf(r.count);
    const cjk = /[\u3400-\u9fff]/.test(r.word);
    const wEst = cjk ? r.word.length * fs * 1.02 : r.word.length * fs * 0.62;
    const hEst = fs * 1.18;
    let pos = null;
    for (let a = 0; a < 420; a++) {
      const t = a * 0.55 + i * 0.9;
      const radius = 5.4 * Math.sqrt(a) * (1 + i * 0.004);
      const x = cx + Math.cos(t) * radius * 1.55;
      const y = cy + Math.sin(t) * radius;
      const box = { x: x - wEst / 2, y: y - hEst / 2, w: wEst, h: hEst };
      if (
        box.x < 24 ||
        box.y < 86 ||
        box.x + box.w > W - 24 ||
        box.y + box.h > H - 52
      )
        continue;
      const hit = placed.some(
        (p) =>
          !(
            box.x + box.w < p.x ||
            p.x + p.w < box.x ||
            box.y + box.h < p.y ||
            p.y + p.h < box.y
          ),
      );
      if (!hit) {
        pos = { x, y };
        break;
      }
    }
    if (!pos) return;
    placed.push({ x: pos.x - wEst / 2, y: pos.y - hEst / 2, w: wEst, h: hEst });
    text(svg, pos.x, pos.y, r.word, {
      size: fs,
      fill: colorAt(theme, style, i),
      anchor: "middle",
      baseline: "middle",
      tip: `${r.word}：${r.count} 次`,
    });
  });
  text(
    svg,
    W - 26,
    H - 20,
    source === "keywords"
      ? "数据来源：文献关键词字段"
      : "数据来源：标题+摘要+正文分词",
    { size: 10.5, fill: theme.muted, anchor: "end" },
  );
}

/* ---------------- zipf ---------------- */
export function drawZipf(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const freq = (ctx.analytics?.freq?.all || []).slice(0, 200);
  if (freq.length < 5)
    return emptyState(
      svg,
      theme,
      style,
      "语料不足，无法绘制 Zipf 分布",
      "至少需要 5 个有效词项",
    );
  const box = { x: 74, y: 84, w: W - 130, h: H - 160 };
  const xs = freq.map((_, i) => Math.log(i + 1));
  const ys = freq.map((r) => Math.log(r.freq));
  const xMax = Math.max(...xs) * 1.04,
    yMax = Math.max(...ys) * 1.06,
    yMin = Math.min(...ys) * 0.94;
  const sx = (v) => box.x + (v / xMax) * box.w;
  const sy = (v) => box.y + box.h - ((v - yMin) / (yMax - yMin || 1)) * box.h;
  for (let i = 0; i <= 4; i++) {
    const y = box.y + (box.h * i) / 4;
    svg.appendChild(
      el("line", {
        x1: box.x,
        x2: box.x + box.w,
        y1: y,
        y2: y,
        stroke: theme.grid,
        "stroke-width": 1,
      }),
    );
    text(
      svg,
      box.x - 10,
      y + 4,
      fmt(Math.exp(yMax - ((yMax - yMin) * i) / 4), 0),
      { size: 11, fill: theme.muted, anchor: "end" },
    );
  }
  for (let i = 0; i <= 4; i++) {
    const x = box.x + (box.w * i) / 4;
    text(svg, x, box.y + box.h + 18, Math.round(Math.exp((xMax * i) / 4)), {
      size: 11,
      fill: theme.muted,
      anchor: "middle",
    });
  }
  const path = freq
    .map((r, i) => `${i ? "L" : "M"}${sx(xs[i])},${sy(ys[i])}`)
    .join(" ");
  svg.appendChild(
    el("path", {
      d: path,
      fill: "none",
      stroke: colorAt(theme, style, 0),
      "stroke-width": style.lineWidth || 2,
      opacity: 0.9,
    }),
  );
  freq.slice(0, 40).forEach((r, i) => {
    svg.appendChild(
      el("circle", {
        cx: sx(xs[i]),
        cy: sy(ys[i]),
        r: 2.4,
        fill: colorAt(theme, style, 0),
        "data-tip": `${r.word}：第 ${i + 1} 位，${r.freq} 次`,
      }),
    );
  });
  text(svg, box.x + box.w / 2, H - 26, "词序（对数）", {
    size: 12,
    fill: theme.muted,
    anchor: "middle",
  });
  text(svg, 24, box.y + box.h / 2, "词频（对数）", {
    size: 12,
    fill: theme.muted,
    anchor: "middle",
    rotate: -90,
  });
  text(svg, W - 26, H - 26, `R²（幂律拟合示例）= ${fitR2(xs, ys).toFixed(3)}`, {
    size: 10.5,
    fill: theme.muted,
    anchor: "end",
  });
}
function fitR2(x, y) {
  const n = x.length,
    mx = x.reduce((s, v) => s + v, 0) / n,
    my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0,
    sxx = 0,
    syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return (sxy * sxy) / (sxx * syy || 1);
}

/* ---------------- heatmap ---------------- */
export function drawHeatmap(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  let rows,
    cols,
    matrix,
    title = "";
  if (chart.mapping?.group) {
    const t = crossTable(
      ctx.records,
      chart.mapping.x || "category",
      chart.mapping.group,
      10,
    );
    rows = t.rows;
    cols = t.cols;
    matrix = t.matrix;
    title = `${fieldLabel(chart.mapping.x || "category")} × ${fieldLabel(chart.mapping.group)}`;
  } else if (ctx.analytics?.cooc?.terms?.length) {
    rows = ctx.analytics.cooc.terms.slice(0, 14);
    cols = rows;
    matrix = ctx.analytics.cooc.matrix.slice(0, 14).map((r) => r.slice(0, 14));
    title = "关键词共现矩阵";
  } else {
    return emptyState(
      svg,
      theme,
      style,
      "暂无共现数据",
      "选择两个类别字段，或先对语料做关键词共现分析",
    );
  }
  if (!rows.length)
    return emptyState(
      svg,
      theme,
      style,
      "该组合暂无数据",
      "尝试更换字段或放宽筛选",
    );
  const left = 108,
    top = 100,
    right = 30,
    bottom = 88;
  const cw = (W - left - right) / cols.length;
  const ch = (H - top - bottom) / rows.length;
  const max = Math.max(1, ...matrix.flat());
  const g = el("g");
  rows.forEach((r, i) =>
    cols.forEach((c, j) => {
      const v = matrix[i][j];
      const t = v / max;
      const fill =
        v === 0
          ? theme.grid
          : `color-mix(in srgb, ${colorAt(theme, style, 0)} ${Math.round(18 + t * 80)}%, ${theme.background})`;
      const cell = el("rect", {
        x: left + j * cw + 1,
        y: top + i * ch + 1,
        width: Math.max(0, cw - 2),
        height: Math.max(0, ch - 2),
        rx: 2,
        fill,
        "data-tip": `${r} × ${c}：${v}`,
        "data-dim": chart.mapping?.x || null,
        "data-val": chart.mapping?.x ? r : null,
        style: "cursor:pointer",
      });
      g.appendChild(cell);
      if (cw > 34 && ch > 20 && v > 0)
        text(g, left + j * cw + cw / 2, top + i * ch + ch / 2 + 3, fmt(v), {
          size: Math.min(12, cw * 0.32),
          fill: t > 0.55 ? "#fff" : theme.text,
          anchor: "middle",
          opacity: 0.9,
        });
    }),
  );
  rows.forEach((r, i) =>
    text(g, left - 8, top + i * ch + ch / 2 + 4, String(r).slice(0, 10), {
      size: 10.5,
      fill: theme.muted,
      anchor: "end",
    }),
  );
  cols.forEach((c, j) =>
    text(g, left + j * cw + cw / 2, top - 8, String(c).slice(0, 8), {
      size: 10.5,
      fill: theme.muted,
      anchor: "start",
      rotate: -38,
    }),
  );
  svg.appendChild(g);
  text(svg, W / 2, H - 22, title, {
    size: 11,
    fill: theme.muted,
    anchor: "middle",
  });
}

/* ---------------- network ---------------- */
function forceLayout(nodes, links, width, height) {
  const n = nodes.length;
  const k = Math.sqrt((width * height) / Math.max(1, n)) * 0.52;
  const pos = new Map();
  nodes.forEach((node, i) => {
    const a = (i / n) * Math.PI * 2;
    const r = Math.min(width, height) * 0.32;
    pos.set(node.id, {
      x: width / 2 + Math.cos(a) * r * (0.4 + (0.6 * ((i * 37) % 11)) / 11),
      y: height / 2 + Math.sin(a) * r,
    });
  });
  const deg = new Map(nodes.map((nd) => [nd.id, 0]));
  links.forEach((l) => {
    deg.set(l.source, (deg.get(l.source) || 0) + 1);
    deg.set(l.target, (deg.get(l.target) || 0) + 1);
  });
  for (let it = 0; it < 260; it++) {
    const disp = new Map(nodes.map((nd) => [nd.id, { x: 0, y: 0 }]));
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const a = pos.get(nodes[i].id),
          b = pos.get(nodes[j].id);
        let dx = a.x - b.x,
          dy = a.y - b.y;
        let d = Math.hypot(dx, dy);
        if (d < 0.8) {
          const jt = (((i * 7 + j * 13) % 100) / 100) * Math.PI * 2;
          dx = Math.cos(jt) * 0.8;
          dy = Math.sin(jt) * 0.8;
          d = 0.8;
        }
        const f = Math.min((k * k) / d, k * 6);
        dx /= d;
        dy /= d;
        disp.get(nodes[i].id).x += dx * f;
        disp.get(nodes[i].id).y += dy * f;
        disp.get(nodes[j].id).x -= dx * f;
        disp.get(nodes[j].id).y -= dy * f;
      }
    links.forEach((l) => {
      const a = pos.get(l.source),
        b = pos.get(l.target);
      if (!a || !b) return;
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.01;
      const f = Math.min(((d * d) / k) * 0.9, k * 6);
      disp.get(l.source).x += (dx / d) * f;
      disp.get(l.source).y += (dy / d) * f;
      disp.get(l.target).x -= (dx / d) * f;
      disp.get(l.target).y -= (dy / d) * f;
    });
    const cooling = 1 - it / 260;
    nodes.forEach((nd) => {
      const p = pos.get(nd.id),
        d = disp.get(nd.id);
      const len = Math.hypot(d.x, d.y);
      const step =
        len > 18 * cooling + 1.5 ? (18 * cooling + 1.5) / (len || 1) : 1;
      p.x += d.x * step * 0.06 + (width / 2 - p.x) * 0.004;
      p.y += d.y * step * 0.06 + (height / 2 - p.y) * 0.006;
      p.x = Math.max(50, Math.min(width - 50, p.x));
      p.y = Math.max(90, Math.min(height - 50, p.y));
    });
  }
  // 铺满画布：按最终包围盒等比缩放，避免几十个节点挤成中间一团
  const pts = [...pos.values()];
  const minX = Math.min(...pts.map((p) => p.x)),
    maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y)),
    maxY = Math.max(...pts.map((p) => p.y));
  const spanX = Math.max(1, maxX - minX),
    spanY = Math.max(1, maxY - minY);
  const scaleX = (width - 120) / spanX,
    scaleY = (height - 90) / spanY;
  const sy = Math.min(scaleY, 2.6);
  // 横向允许再多铺开一些，避免节点挤成中间一团、右侧空一片
  const sx = Math.min(scaleX, Math.max(sy, sy * 1.7));
  const cx = (minX + maxX) / 2,
    cy = (minY + maxY) / 2;
  pos.forEach((p) => {
    p.x = width / 2 + (p.x - cx) * sx;
    p.y = height / 2 + (p.y - cy) * sy;
  });
  return pos;
}

export function drawNetwork(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const kind =
    chart.options?.networkKind ||
    (ctx.dataset?.kind === "platform" ? "account" : "keyword");
  const inline = chart.options?.inlineNetwork;
  /* 外面算好的网络（含粘进来的边表）优先；带 kind 的缓存只在类型对得上时用 */
  const extraNet = ctx.extra?.network;
  const usable =
    extraNet?.nodes?.length && (!extraNet.kind || extraNet.kind === kind);
  const net =
    inline && inline.nodes?.length
      ? inline
      : usable
        ? extraNet
        : networkFrom(ctx.records, kind, { limit: 26, minPair: 1 });
  if (!net.nodes.length)
    return emptyState(
      svg,
      theme,
      style,
      "暂无网络数据",
      "需要关键词、作者或账号字段",
    );
  const width = W - 80,
    height = H - 140;
  // 密集网络只画最强的若干条边，否则会糊成一团；节点与中心度指标仍按全量计算
  const shownLinks =
    net.links.length > 140
      ? [...net.links].sort((a, b) => b.value - a.value).slice(0, 140)
      : net.links;
  const pos = forceLayout(net.nodes, shownLinks, width, height);
  const maxDeg = Math.max(...net.metrics.map((m) => m.degree)) || 1;
  const maxW = Math.max(...shownLinks.map((l) => l.value)) || 1;
  const metricById = new Map(net.metrics.map((m) => [m.id, m]));
  const commCount = Math.max(
    1,
    new Set(net.metrics.map((m) => m.community)).size,
  );
  const g = el("g", { transform: "translate(40,80)" });
  shownLinks.forEach((l) => {
    const a = pos.get(l.source),
      b = pos.get(l.target);
    if (!a || !b) return;
    g.appendChild(
      el("line", {
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        stroke:
          chart.options?.colorBy === "community"
            ? colorAt(theme, style, metricById.get(l.source)?.community || 0)
            : theme.axis,
        "stroke-width": 0.6 + (l.value / maxW) * 3.2,
        opacity: 0.28,
        "data-tip": `${l.source} — ${l.target}：共现/合作 ${l.value} 次`,
      }),
    );
  });
  net.nodes.forEach((node) => {
    const p = pos.get(node.id);
    if (!p) return;
    const m = metricById.get(node.id);
    const r = 3.4 + Math.sqrt((m?.degree || 1) / maxDeg) * 13;
    const color =
      chart.options?.colorBy === "community"
        ? colorAt(theme, style, m?.community ?? 0)
        : colorAt(theme, style, 0);
    g.appendChild(
      el("circle", {
        cx: p.x,
        cy: p.y,
        r,
        fill: color,
        opacity: 0.82,
        stroke: theme.background,
        "stroke-width": 1.2,
        "data-tip": `${node.id}\n度：${m?.degree ?? 0}　介数：${(m?.betweenness ?? 0).toFixed(3)}　社区：${(m?.community ?? 0) + 1}`,
      }),
    );
    /* 节点不多的网络（≤14）每个都标名字，否则小节点只剩一个点，读者认不出是谁 */
    if (
      net.nodes.length <= 14 ||
      (m?.degree || 0) >= Math.max(2, maxDeg * 0.28)
    ) {
      text(g, p.x, p.y - r - 5, String(node.id).slice(0, 12), {
        size: 11.5,
        fill: theme.text,
        anchor: "middle",
        opacity: 0.9,
      });
    }
  });
  svg.appendChild(g);
  text(
    svg,
    W - 40,
    52,
    `节点 ${net.nodes.length} · 边 ${shownLinks.length}${shownLinks.length < net.links.length ? "（共 " + net.links.length + "）" : ""} · 社区 ${commCount}`,
    { size: 11, fill: theme.muted, anchor: "end" },
  );
  text(svg, W - 40, H - 22, "节点大小 = 度中心度；悬停查看介数与社区", {
    size: 10.5,
    fill: theme.muted,
    anchor: "end",
  });
}

/* ---------------- burst ---------------- */
export function drawBurst(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const burst = ctx.analytics?.burst;
  if (!burst || !burst.rows?.length)
    return emptyState(
      svg,
      theme,
      style,
      burst?.note || "暂无突现词",
      "需要至少 3 个时间切片（年份或轮次）且词频 ≥ 4",
    );
  const rows = burst.rows.slice(0, 14);
  const box = { x: 150, y: 96, w: W - 240, h: H - 170 };
  const max = Math.max(...rows.map((r) => r.burst));
  const bh = box.h / rows.length;
  rows.forEach((r, i) => {
    const y = box.y + i * bh + bh * 0.2;
    const w = (r.burst / max) * box.w;
    svg.appendChild(
      el("path", {
        d: roundRect(box.x, y, w, bh * 0.58, 3),
        fill: colorAt(theme, style, i),
        "data-tip": `${r.word}：突现强度 ${r.burst.toFixed(2)}，峰值年份 ${r.peakYear}，总频次 ${r.total}`,
        "data-dim": "keywords",
        "data-val": r.word,
      }),
    );
    text(svg, box.x - 12, y + bh * 0.42, r.word, {
      size: 12,
      fill: theme.text,
      anchor: "end",
    });
    text(svg, box.x + w + 8, y + bh * 0.42, `${r.burst.toFixed(2)}×`, {
      size: 10.5,
      fill: theme.muted,
    });
  });
  text(svg, 40, 58, `${burst.slot || "年份"}切片：${burst.years.join(" · ")}`, {
    size: 11,
    fill: theme.muted,
  });
  text(
    svg,
    W - 30,
    H - 24,
    `突现强度 = 最近两个切片词频占比 ÷ 全期占比${burst.years.length < 4 ? `（仅 ${burst.years.length} 个切片，强度只有 0.75 / 1.5 / 3 三档）` : ""}`,
    { size: 10.5, fill: theme.muted, anchor: "end" },
  );
}

/* ---------------- strategic diagram ---------------- */
export function drawStrategic(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const kw = keywordsOf(ctx.records);
  if (kw.length < 4)
    return emptyState(
      svg,
      theme,
      style,
      "关键词不足",
      "战略坐标图需要至少 4 个关键词",
    );
  const years = [
    ...new Set(ctx.records.map((r) => Number(r.year)).filter(Boolean)),
  ].sort((a, b) => a - b);
  const recent = years.slice(-2);
  const rows = kw.slice(0, Number(chart.options?.topN) || 22).map((k) => {
    const recentCount = ctx.records.filter(
      (r) =>
        recent.includes(Number(r.year)) && (r.keywords || []).includes(k.word),
    ).length;
    const oldCount = ctx.records.filter(
      (r) =>
        !recent.includes(Number(r.year)) && (r.keywords || []).includes(k.word),
    ).length;
    const growth = (recentCount + 1) / (oldCount + 1);
    return { ...k, growth, recentCount };
  });
  const maxF = Math.max(...rows.map((r) => r.count));
  const maxG = Math.max(...rows.map((r) => r.growth));
  const box = { x: 84, y: 92, w: W - 180, h: H - 180 };
  const sx = (v) => box.x + (v / maxF) * box.w;
  const sy = (v) => box.y + box.h - (v / maxG) * box.h;
  const meanF = rows.reduce((s, r) => s + r.count, 0) / rows.length;
  const meanG = rows.reduce((s, r) => s + r.growth, 0) / rows.length;
  svg.appendChild(
    el("rect", {
      x: box.x,
      y: box.y,
      width: box.w,
      height: box.h,
      fill: "none",
      stroke: theme.grid,
    }),
  );
  svg.appendChild(
    el("line", {
      x1: sx(meanF),
      x2: sx(meanF),
      y1: box.y,
      y2: box.y + box.h,
      stroke: theme.axis,
      "stroke-dasharray": "4 5",
      opacity: 0.6,
    }),
  );
  svg.appendChild(
    el("line", {
      x1: box.x,
      x2: box.x + box.w,
      y1: sy(meanG),
      y2: sy(meanG),
      stroke: theme.axis,
      "stroke-dasharray": "4 5",
      opacity: 0.6,
    }),
  );
  const quads = [
    ["热点区 · 高频高增长", box.x + box.w - 16, box.y + 22, "end"],
    ["成熟区 · 高频低增长", box.x + 16, box.y + 22, "start"],
    ["新兴区 · 低频高增长", box.x + box.w - 16, box.y + box.h - 14, "end"],
    ["边缘区 · 低频低增长", box.x + 16, box.y + box.h - 14, "start"],
  ];
  quads.forEach(([label, x, y, anchor]) =>
    text(svg, x, y, label, {
      size: 10,
      fill: theme.muted,
      anchor,
      opacity: 0.65,
    }),
  );
  rows.forEach((r, i) => {
    const x = sx(r.count),
      y = sy(r.growth);
    svg.appendChild(
      el("circle", {
        cx: x,
        cy: y,
        r: 4.5,
        fill: colorAt(theme, style, i),
        opacity: 0.8,
        "data-tip": `${r.word}\n文献数：${r.count}\n增长比：${r.growth.toFixed(2)}\n近年出现：${r.recentCount}`,
      }),
    );
    text(svg, x + 7, y + 3, r.word.slice(0, 8), {
      size: 10,
      fill: theme.text,
      opacity: 0.85,
    });
  });
  text(svg, box.x + box.w / 2, H - 34, "关键词频次 →", {
    size: 11,
    fill: theme.muted,
    anchor: "middle",
  });
  text(svg, 30, box.y + box.h / 2, "近年增长比 →", {
    size: 11,
    fill: theme.muted,
    anchor: "middle",
    rotate: -90,
  });
}

/* ---------------- theme river ---------------- */
export function drawRiver(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const lda = ctx.extra?.lda;
  if (!lda || lda.error)
    return emptyState(
      svg,
      theme,
      style,
      "主题河流需要主题模型",
      "在「文本分析」中运行 LDA 后回到图表工作室",
    );
  const years = [
    ...new Set(ctx.records.map((r) => Number(r.year)).filter(Boolean)),
  ].sort((a, b) => a - b);
  if (years.length < 2)
    return emptyState(svg, theme, style, "时间切片不足", "至少需要 2 个年份");
  const series = lda.topics.map((t, k) => ({
    name: t.name,
    values: years.map((y) => {
      const idx = ctx.records
        .map((r, i) => (Number(r.year) === y ? i : -1))
        .filter((i) => i >= 0);
      return idx.length
        ? idx.reduce((s, i) => s + lda.docTopic[i][k], 0) / idx.length
        : 0;
    }),
  }));
  const totals = years.map(
    (_, i) => series.reduce((s, d) => s + d.values[i], 0) || 1,
  );
  const box = { x: 60, y: 96, w: W - 220, h: H - 190 };
  const sx = (i) =>
    box.x + (years.length === 1 ? box.w / 2 : (i / (years.length - 1)) * box.w);
  const cum = years.map(() => 0);
  const layers = series.map((s, k) => {
    const top = s.values.map((v, i) => cum[i] + (v / totals[i]) * box.h);
    const base = years.map((_, i) => cum[i]);
    s.values.forEach((v, i) => {
      cum[i] += (v / totals[i]) * box.h;
    });
    return { s, top, base, k };
  });
  layers.forEach(({ s, top, base, k }) => {
    const up = top
      .map((v, i) => `${i ? "L" : "M"}${sx(i)},${box.y + box.h - v}`)
      .join(" ");
    const down = [...base]
      .reverse()
      .map((v, j) => `L${sx(base.length - 1 - j)},${box.y + box.h - v}`)
      .join(" ");
    svg.appendChild(
      el("path", {
        d: `${up} ${down} Z`,
        fill: colorAt(theme, style, k),
        opacity: 0.68,
        "data-tip": s.name,
      }),
    );
  });
  years.forEach((y, i) =>
    text(svg, sx(i), box.y + box.h + 20, String(y), {
      size: 11,
      fill: theme.muted,
      anchor: "middle",
    }),
  );
  const items = series.map((s, k) => ({
    name: s.name,
    color: colorAt(theme, style, k),
  }));
  drawLegend(
    svg,
    items,
    theme,
    style,
    { x: box.x, y: box.y, w: box.w - 120, h: box.h },
    "right",
  );
  text(svg, 40, 58, "主题占比随时间的变化（LDA 文档—主题分布）", {
    size: 11,
    fill: theme.muted,
  });
}

/* ---------------- sankey ---------------- */
export function drawSankey(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const leftKey = chart.mapping?.x || "journal";
  const rightKey = chart.mapping?.group || "year";
  const flows = new Map();
  ctx.records.forEach((r) => {
    const ls = dimValues(r, leftKey),
      rs = dimValues(r, rightKey);
    ls.forEach((l) =>
      rs.forEach((rr) => {
        const key = `${l}||${rr}`;
        flows.set(key, (flows.get(key) || 0) + 1);
      }),
    );
  });
  if (!flows.size)
    return emptyState(svg, theme, style, "暂无流向数据", "选择来源与目标字段");
  const leftTotals = new Map(),
    rightTotals = new Map();
  [...flows.entries()].forEach(([k, v]) => {
    const [a, b] = k.split("||");
    leftTotals.set(a, (leftTotals.get(a) || 0) + v);
    rightTotals.set(b, (rightTotals.get(b) || 0) + v);
  });
  const lefts = [...leftTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  const rights = [...rightTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  const total = lefts.reduce((s, e) => s + e[1], 0) || 1;
  const bodyH = H - 190;
  const gap = 8;
  const leftH = lefts.reduce((s, e) => s + e[1], 0);
  const rightH = rights.reduce((s, e) => s + e[1], 0);
  const hScale = bodyH / Math.max(leftH, rightH);
  let y = 92;
  const leftPos = new Map();
  lefts.forEach(([name, v]) => {
    const h = v * hScale;
    leftPos.set(name, { y, h, v });
    y += h + gap;
  });
  y = 92;
  const rightPos = new Map();
  rights.forEach(([name, v]) => {
    const h = v * hScale;
    rightPos.set(name, { y, h, v });
    y += h + gap;
  });
  const lx = 170,
    rx = W - 190,
    lw = 14,
    rw = 14;
  const leftColor = new Map(
    lefts.map(([n], i) => [n, colorAt(theme, style, i)]),
  );
  [...flows.entries()].forEach(([key, v]) => {
    const [a, b] = key.split("||");
    const lp = leftPos.get(a),
      rp = rightPos.get(b);
    if (!lp || !rp) return;
    const h1 = (v / lp.v) * lp.h,
      h2 = (v / rp.v) * rp.h;
    const off1 = leftPos.get(a).used || 0,
      off2 = rightPos.get(b).used || 0;
    leftPos.get(a).used = off1 + h1;
    rightPos.get(b).used = off2 + h2;
    const y1 = lp.y + off1,
      y2 = rp.y + off2;
    const d = `M${lx + lw},${y1} C${lx + 180},${y1} ${rx - 180},${y2} ${rx},${y2} L${rx},${y2 + h2} C${rx - 180},${y2 + h2} ${lx + 180},${y1 + h1} ${lx + lw},${y1 + h1} Z`;
    svg.appendChild(
      el("path", {
        d,
        fill: leftColor.get(a),
        opacity: 0.24,
        stroke: "none",
        "data-tip": `${a} → ${b}：${v}`,
      }),
    );
  });
  lefts.forEach(([name, v]) => {
    const p = leftPos.get(name);
    svg.appendChild(
      el("rect", {
        x: lx,
        y: p.y,
        width: lw,
        height: p.h,
        rx: 3,
        fill: leftColor.get(name),
      }),
    );
    text(svg, lx - 10, p.y + p.h / 2 + 4, String(name).slice(0, 14), {
      size: 11,
      fill: theme.text,
      anchor: "end",
    });
  });
  rights.forEach(([name, v], i) => {
    const p = rightPos.get(name);
    svg.appendChild(
      el("rect", {
        x: rx,
        y: p.y,
        width: rw,
        height: p.h,
        rx: 3,
        fill: colorAt(theme, style, i + 2),
      }),
    );
    text(svg, rx + rw + 10, p.y + p.h / 2 + 4, String(name).slice(0, 14), {
      size: 11,
      fill: theme.text,
    });
  });
  text(svg, lx, 66, fieldLabel(leftKey), {
    size: 11,
    fill: theme.muted,
    anchor: "middle",
  });
  text(svg, rx + rw, 66, fieldLabel(rightKey), {
    size: 11,
    fill: theme.muted,
    anchor: "middle",
  });
  text(svg, W - 30, H - 20, `样本 ${total} 条 · 流向宽度 = 记录数`, {
    size: 10.5,
    fill: theme.muted,
    anchor: "end",
  });
}

/* ---------------- chord ---------------- */
export function drawChord(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  let terms = [],
    matrix = [];
  if (ctx.analytics?.cooc?.terms?.length) {
    const take = Math.min(8, ctx.analytics.cooc.terms.length);
    terms = ctx.analytics.cooc.terms.slice(0, take);
    matrix = ctx.analytics.cooc.matrix
      .slice(0, take)
      .map((r) => r.slice(0, take));
  } else {
    return emptyState(svg, theme, style, "暂无和弦数据", "需要关键词共现矩阵");
  }
  const cx = W / 2,
    cy = 310,
    R = 190,
    r0 = 138;
  const total = matrix.flat().reduce((s, v) => s + v, 0) / 2 || 1;
  const groupTotals = matrix.map((r) => r.reduce((s, v) => s + v, 0));
  let angle = -Math.PI / 2;
  const arcs = groupTotals.map((t, i) => {
    const span = (t / total) * Math.PI * 2;
    const a = {
      start: angle,
      end: angle + span,
      mid: angle + span / 2,
      span,
      i,
    };
    angle += span;
    return a;
  });
  const arcPath = (a, rad1, rad2) => {
    const x1 = cx + Math.cos(a.start) * rad1,
      y1 = cy + Math.sin(a.start) * rad1;
    const x2 = cx + Math.cos(a.end) * rad1,
      y2 = cy + Math.sin(a.end) * rad1;
    const x3 = cx + Math.cos(a.end) * rad2,
      y3 = cy + Math.sin(a.end) * rad2;
    const x4 = cx + Math.cos(a.start) * rad2,
      y4 = cy + Math.sin(a.start) * rad2;
    const large = a.span > Math.PI ? 1 : 0;
    return `M${x1},${y1} A${rad1},${rad1} 0 ${large} 1 ${x2},${y2} L${x3},${y3} A${rad2},${rad2} 0 ${large} 0 ${x4},${y4} Z`;
  };
  arcs.forEach((a) => {
    svg.appendChild(
      el("path", {
        d: arcPath(a, R, R - 16),
        fill: colorAt(theme, style, a.i),
        opacity: 0.9,
      }),
    );
    const lx = cx + Math.cos(a.mid) * (R + 14),
      ly = cy + Math.sin(a.mid) * (R + 14);
    const anchor = Math.cos(a.mid) >= 0 ? "start" : "end";
    text(svg, lx, ly + 4, terms[a.i], { size: 11, fill: theme.text, anchor });
  });
  const cursor = arcs.map(() => 0);
  const ribbons = [];
  for (let i = 0; i < terms.length; i++)
    for (let j = i + 1; j < terms.length; j++) {
      const v = matrix[i][j];
      if (!v) continue;
      ribbons.push({ i, j, v });
    }
  ribbons
    .sort((a, b) => b.v - a.v)
    .slice(0, 40)
    .forEach(({ i, j, v }) => {
      const a = arcs[i],
        b = arcs[j];
      const wi = (v / groupTotals[i]) * a.span,
        wj = (v / groupTotals[j]) * b.span;
      const ai0 = a.start + cursor[i],
        ai1 = ai0 + wi;
      cursor[i] += wi;
      const bj0 = b.start + cursor[j],
        bj1 = bj0 + wj;
      cursor[j] += wj;
      const p = (ang, rad) =>
        `${cx + Math.cos(ang) * rad},${cy + Math.sin(ang) * rad}`;
      const d = `M${p(ai0, r0)} A${r0},${r0} 0 0 1 ${p(ai1, r0)} Q${cx},${cy} ${p(bj1, r0)} A${r0},${r0} 0 0 0 ${p(bj0, r0)} Q${cx},${cy} ${p(ai0, r0)} Z`;
      svg.appendChild(
        el("path", {
          d,
          fill: colorAt(theme, style, i),
          opacity: 0.2,
          stroke: colorAt(theme, style, i),
          "stroke-width": 0.5,
          "data-tip": `${terms[i]} — ${terms[j]}：${v}`,
        }),
      );
    });
  text(svg, 40, 58, "关键词共现和弦图（弦宽 = 共现次数）", {
    size: 11,
    fill: theme.muted,
  });
}

/* ---------------- treemap / sunburst ---------------- */
export function drawTreemap(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const rows =
    chart.options?.wordSource === "text"
      ? (ctx.analytics?.freq?.all || []).map((r) => ({
          word: r.word,
          count: r.freq,
        }))
      : keywordsOf(ctx.records);
  if (!rows.length)
    return emptyState(svg, theme, style, "暂无类目数据", "导入数据或更换字段");
  const data = rows.slice(0, 30);
  const box = { x: 30, y: 86, w: W - 60, h: H - 130 };
  const items = squarify(
    data.map((d) => ({ ...d, value: d.count })),
    box,
  );
  items.forEach((it, i) => {
    svg.appendChild(
      el("rect", {
        x: it.x + 1,
        y: it.y + 1,
        width: Math.max(0, it.w - 2),
        height: Math.max(0, it.h - 2),
        rx: 3,
        fill: colorAt(theme, style, i),
        opacity: 0.82,
        stroke: theme.background,
        "stroke-width": 1,
        "data-tip": `${it.word}：${it.count}`,
        "data-dim": "keywords",
        "data-val": it.word,
      }),
    );
    if (it.w > 52 && it.h > 26) {
      const label =
        it.word.length > Math.floor(it.w / 13)
          ? it.word.slice(0, Math.max(2, Math.floor(it.w / 13))) + "…"
          : it.word;
      text(svg, it.x + 6, it.y + 17, label, {
        size: Math.min(13, Math.max(9, it.w / 8)),
        fill: "#fff",
        weight: 500,
      });
      if (it.h > 44)
        text(svg, it.x + 6, it.y + 33, String(it.count), {
          size: 10,
          fill: "#fff",
          opacity: 0.85,
        });
    }
  });
  text(svg, 30, 58, "关键词规模矩形树图（面积 = 频次）", {
    size: 11,
    fill: theme.muted,
  });
}
function squarify(items, box) {
  const total = items.reduce((s, d) => s + d.value, 0) || 1;
  const scale = (box.w * box.h) / total;
  const scaled = items
    .map((d) => ({ ...d, area: d.value * scale }))
    .sort((a, b) => b.area - a.area);
  const out = [];
  let x = box.x,
    y = box.y,
    w = box.w,
    h = box.h;
  let row = [];
  const worst = (r, side) => {
    const s = r.reduce((a, d) => a + d.area, 0);
    const mx = Math.max(...r.map((d) => d.area)),
      mn = Math.min(...r.map((d) => d.area));
    return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
  };
  const layoutRow = (r, side) => {
    const s = r.reduce((a, d) => a + d.area, 0);
    const thickness = s / side;
    let offset = 0;
    r.forEach((d) => {
      const len = d.area / thickness;
      if (w >= h) out.push({ ...d, x, y: y + offset, w: thickness, h: len });
      else out.push({ ...d, x: x + offset, y, w: len, h: thickness });
      offset += len;
    });
    if (w >= h) {
      x += thickness;
      w -= thickness;
    } else {
      y += thickness;
      h -= thickness;
    }
  };
  while (scaled.length) {
    const side = Math.min(w, h);
    const d = scaled[0];
    if (!row.length) {
      row.push(d);
      scaled.shift();
      continue;
    }
    if (worst([...row, d], side) <= worst(row, side)) {
      row.push(d);
      scaled.shift();
    } else {
      layoutRow(row, side);
      row = [];
    }
  }
  if (row.length) layoutRow(row, Math.min(w, h));
  return out;
}

export function drawSunburst(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const cats = new Map();
  ctx.records.forEach((r) => {
    const cat = r.category || "未编码";
    const kws = (r.keywords || []).slice(0, 3);
    if (!cats.has(cat)) cats.set(cat, new Map());
    kws.forEach((k) => cats.get(cat).set(k, (cats.get(cat).get(k) || 0) + 1));
  });
  if (!cats.size)
    return emptyState(
      svg,
      theme,
      style,
      "暂无编码类别",
      "先在「内容分析」中建立编码本并完成编码",
    );
  const total =
    [...cats.values()].reduce(
      (s, m) => s + [...m.values()].reduce((a, b) => a + b, 0),
      0,
    ) || 1;
  const cx = W / 2,
    cy = 320,
    R = 230,
    r1 = 120,
    r2 = 185;
  const arc = (a0, a1, rad1, rad2, fill, tip) => {
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (ang, rad) =>
      `${cx + Math.cos(ang) * rad},${cy + Math.sin(ang) * rad}`;
    return el("path", {
      d: `M${p(a0, rad1)} A${rad1},${rad1} 0 ${large} 1 ${p(a1, rad1)} L${p(a1, rad2)} A${rad2},${rad2} 0 ${large} 0 ${p(a0, rad2)} Z`,
      fill,
      stroke: theme.background,
      "stroke-width": 1,
      "data-tip": tip,
    });
  };
  let a = -Math.PI / 2;
  [...cats.entries()].forEach(([cat, kws], i) => {
    const catTotal = [...kws.values()].reduce((s, v) => s + v, 0) || 1;
    const span = (catTotal / total) * Math.PI * 2;
    svg.appendChild(
      arc(a, a + span, r1, r2, colorAt(theme, style, i), `${cat}：${catTotal}`),
    );
    const mid = a + span / 2;
    text(
      svg,
      cx + Math.cos(mid) * (r1 + 34),
      cy + Math.sin(mid) * (r1 + 34),
      cat.slice(0, 8),
      { size: 10.5, fill: "#fff", anchor: "middle" },
    );
    let b = a;
    [...kws.entries()]
      .sort((x, y) => y[1] - x[1])
      .slice(0, 6)
      .forEach(([k, v], j) => {
        const s = (v / catTotal) * span;
        svg.appendChild(
          arc(
            b,
            b + s,
            r2,
            R,
            colorAt(theme, style, (i + j + 2) % 8),
            `${cat} / ${k}：${v}`,
          ),
        );
        if (s > 0.12) {
          const m2 = b + s / 2;
          text(
            svg,
            cx + Math.cos(m2) * (R + 12),
            cy + Math.sin(m2) * (R + 12),
            k.slice(0, 6),
            {
              size: 9.5,
              fill: theme.muted,
              anchor: Math.cos(m2) > 0 ? "start" : "end",
            },
          );
        }
        b += s;
      });
    a += span;
  });
  text(svg, 40, 58, "编码类别 → 关键词 层级结构", {
    size: 11,
    fill: theme.muted,
  });
}

/* ---------------- frame matrix ---------------- */
export function drawFrameMatrix(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const xKey = chart.mapping?.x || "category";
  const gKey = chart.mapping?.group || "year";
  const t = crossTable(ctx.records, xKey, gKey, 10);
  if (!t.rows.length)
    return emptyState(
      svg,
      theme,
      style,
      "暂无框架矩阵数据",
      "需要编码类别与时间/媒体字段",
    );
  const { rows, cols, matrix } = t;
  const left = 130,
    top = 110,
    cw = (W - left - 40) / cols.length,
    ch = (H - top - 110) / rows.length;
  const max = Math.max(1, ...matrix.flat());
  rows.forEach((r, i) =>
    cols.forEach((c, j) => {
      const v = matrix[i][j],
        t2 = v / max;
      const rad = 4 + t2 * Math.min(cw, ch) * 0.34;
      svg.appendChild(
        el("circle", {
          cx: left + j * cw + cw / 2,
          cy: top + i * ch + ch / 2,
          r: rad,
          fill: colorAt(theme, style, 0),
          opacity: 0.2 + t2 * 0.6,
          "data-tip": `${r} × ${c}：${v}`,
        }),
      );
      if (v)
        text(
          svg,
          left + j * cw + cw / 2,
          top + i * ch + ch / 2 + 3,
          String(v),
          { size: 9.5, fill: theme.text, anchor: "middle" },
        );
    }),
  );
  rows.forEach((r, i) =>
    text(svg, left - 10, top + i * ch + ch / 2 + 4, String(r).slice(0, 12), {
      size: 10.5,
      fill: theme.muted,
      anchor: "end",
    }),
  );
  cols.forEach((c, j) =>
    text(svg, left + j * cw + cw / 2, top - 10, String(c).slice(0, 8), {
      size: 10.5,
      fill: theme.muted,
      anchor: "start",
      rotate: -35,
    }),
  );
  text(
    svg,
    40,
    58,
    `${fieldLabel(xKey)} × ${fieldLabel(gKey)} 框架矩阵（气泡 = 频次）`,
    { size: 11, fill: theme.muted },
  );
}

/* ---------------- three-line table ---------------- */
export function drawTableChart(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const data = categorySeries(ctx.records, {
    ...chart,
    mapping: { ...chart.mapping, group: "" },
  });
  if (!data.labels.length)
    return emptyState(svg, theme, style, "暂无数据", "导入数据后生成三线表");
  const rows = data.labels.slice(0, 12);
  const total = rows.reduce(
    (s, l) => s + (data.series[0]?.values[data.labels.indexOf(l)] || 0),
    0,
  );
  const left = 60,
    right = W - 60,
    top = 110;
  const rh = Math.min(34, (H - top - 60) / (rows.length + 1));
  svg.appendChild(
    el("line", {
      x1: left,
      x2: right,
      y1: top,
      y2: top,
      stroke: theme.text,
      "stroke-width": 1.8,
    }),
  );
  text(svg, left, top - 12, "类别", {
    size: 11.5,
    fill: theme.text,
    weight: 600,
  });
  text(svg, right, top - 12, "频次", {
    size: 11.5,
    fill: theme.text,
    weight: 600,
    anchor: "end",
  });
  svg.appendChild(
    el("line", {
      x1: left,
      x2: right,
      y1: top + 8,
      y2: top + 8,
      stroke: theme.text,
      "stroke-width": 1,
    }),
  );
  rows.forEach((l, i) => {
    const y = top + 26 + i * rh;
    text(svg, left, y, String(l), { size: 12, fill: theme.text });
    const v = data.series[0]?.values[data.labels.indexOf(l)] || 0;
    text(
      svg,
      right,
      y,
      `${fmt(v)}${total ? "（" + pct(v / total) + "）" : ""}`,
      { size: 12, fill: theme.text, anchor: "end" },
    );
  });
  const yEnd = top + 26 + rows.length * rh;
  svg.appendChild(
    el("line", {
      x1: left,
      x2: right,
      y1: yEnd,
      y2: yEnd,
      stroke: theme.text,
      "stroke-width": 1.8,
    }),
  );
  text(svg, W / 2, 58, chart.title || "三线表", {
    size: 13,
    fill: theme.text,
    anchor: "middle",
    weight: 600,
  });
}

/* ---------------- reliability ---------------- */
export function drawReliability(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const r = ctx.extra?.reliability;
  if (!r)
    return emptyState(
      svg,
      theme,
      style,
      "尚无信度结果",
      "在「内容分析」完成双人编码后自动生成",
    );
  const items = [
    { name: "Krippendorff's α", value: r.alpha, target: 0.8 },
    { name: "Holsti 一致率", value: r.holsti, target: 0.9 },
    { name: "编码单元", value: r.units, target: null },
    { name: "争议样本", value: r.disputes, target: null },
  ];
  const box = { x: 210, y: 110, w: W - 300, h: H - 220 };
  items.forEach((it, i) => {
    const y = box.y + i * (box.h / items.length) + 12;
    text(svg, box.x - 16, y + 5, it.name, {
      size: 12,
      fill: theme.text,
      anchor: "end",
    });
    if (it.target === null) {
      text(svg, box.x, y + 5, String(it.value ?? "—"), {
        size: 18,
        fill: colorAt(theme, style, i),
        weight: 600,
      });
      return;
    }
    const v = Number.isFinite(it.value)
      ? Math.max(0, Math.min(1, it.value))
      : 0;
    svg.appendChild(
      el("rect", {
        x: box.x,
        y: y - 8,
        width: box.w,
        height: 16,
        rx: 8,
        fill: theme.grid,
      }),
    );
    const good = v >= (it.target === 0.9 ? 0.9 : 0.8);
    svg.appendChild(
      el("rect", {
        x: box.x,
        y: y - 8,
        width: box.w * v,
        height: 16,
        rx: 8,
        fill: good ? theme.colors[0] : "#B7791F",
      }),
    );
    text(
      svg,
      box.x + box.w + 12,
      y + 5,
      `${v.toFixed(3)}${good ? " ✓" : " !"}`,
      { size: 13, fill: good ? theme.text : "#B7791F", weight: 600 },
    );
  });
  text(svg, 40, 58, "双人编码信度（α ≥ .80；Holsti 仅作辅助）", {
    size: 11,
    fill: theme.muted,
  });
}

/* ---------------- forest ---------------- */
export function drawForest(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const reg = ctx.extra?.regression;
  if (!reg || !reg.coefficients)
    return emptyState(
      svg,
      theme,
      style,
      "尚无回归结果",
      "在「问卷与实验」运行回归后生成森林图",
    );
  const coefs = reg.coefficients.filter((c) => c.name !== "（常量）");
  if (!coefs.length)
    return emptyState(
      svg,
      theme,
      style,
      "回归中没有自变量",
      "选择至少一个自变量",
    );
  const box = { x: 220, y: 100, w: W - 320, h: H - 180 };
  const vals = coefs.flatMap((c) => [c.b - 1.96 * c.se, c.b + 1.96 * c.se]);
  const min = Math.min(0, ...vals) * 1.1,
    max = Math.max(0, ...vals) * 1.1;
  const sx = (v) => box.x + ((v - min) / (max - min || 1)) * box.w;
  const rh = box.h / coefs.length;
  svg.appendChild(
    el("line", {
      x1: sx(0),
      x2: sx(0),
      y1: box.y,
      y2: box.y + box.h,
      stroke: theme.axis,
      "stroke-dasharray": "4 5",
    }),
  );
  coefs.forEach((c, i) => {
    const y = box.y + i * rh + rh / 2;
    const lo = c.b - 1.96 * c.se,
      hi = c.b + 1.96 * c.se;
    svg.appendChild(
      el("line", {
        x1: sx(lo),
        x2: sx(hi),
        y1: y,
        y2: y,
        stroke: colorAt(theme, style, i),
        "stroke-width": 2.4,
        "data-tip": `${c.name}：b=${c.b.toFixed(3)}, 95%CI [${lo.toFixed(3)}, ${hi.toFixed(3)}], p=${c.p.toFixed(4)}`,
      }),
    );
    svg.appendChild(
      el("rect", {
        x: bx(c.b, sx),
        y: y - 5,
        width: 10,
        height: 10,
        fill: colorAt(theme, style, i),
      }),
    );
    text(svg, box.x - 12, y + 4, c.name.slice(0, 14), {
      size: 11,
      fill: theme.text,
      anchor: "end",
    });
    text(svg, W - 34, y + 4, `b=${c.b.toFixed(2)}${c.p < 0.05 ? " *" : ""}`, {
      size: 10.5,
      fill: theme.muted,
      anchor: "end",
    });
  });
  text(
    svg,
    box.x + box.w / 2,
    H - 30,
    `回归系数与 95% CI · R² = ${(reg.r2 ?? 0).toFixed(3)} · N = ${reg.n}`,
    { size: 11, fill: theme.muted, anchor: "middle" },
  );
}
function bx(v, sx) {
  return sx(v) - 5;
}

/* ---------------- projection ---------------- */
export function drawProjection(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const proj = ctx.extra?.projection;
  if (!proj || !proj.points?.length)
    return emptyState(
      svg,
      theme,
      style,
      "尚无聚类投影",
      "在「文本分析」运行文本聚类后生成",
    );
  const pts = proj.points;
  const xs = pts.map((p) => p.x),
    ys = pts.map((p) => p.y);
  const pad = 60;
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const sx = (v) => pad + ((v - minX) / (maxX - minX || 1)) * (W - pad * 2);
  const sy = (v) => H - 90 - ((v - minY) / (maxY - minY || 1)) * (H - 180);
  const clusters = kmeans(
    pts,
    Math.min(4, Math.max(2, Math.round(Math.sqrt(pts.length / 3)))),
  );
  pts.forEach((p, i) => {
    const color = colorAt(theme, style, clusters[i] || 0);
    svg.appendChild(
      el("circle", {
        cx: sx(p.x),
        cy: sy(p.y),
        r: 5,
        fill: color,
        opacity: 0.75,
        "data-tip": `${p.record.title || `文本 ${i + 1}`}\n聚类 ${(clusters[i] || 0) + 1}`,
      }),
    );
    if (i < 12)
      text(
        svg,
        sx(p.x) + 7,
        sy(p.y) + 3,
        String(p.record.title || "").slice(0, 12),
        { size: 9.5, fill: theme.muted, opacity: 0.85 },
      );
  });
  text(
    svg,
    40,
    58,
    `文本相似度投影（PCA）· 解释方差 ${(proj.explained?.[0] * 100 || 0).toFixed(1)}% + ${(proj.explained?.[1] * 100 || 0).toFixed(1)}%`,
    { size: 11, fill: theme.muted },
  );
}

function kmeans(pts, k) {
  const n = pts.length;
  if (n <= k) return pts.map((_, i) => i);
  let centers = Array.from({ length: k }, (_, i) => ({
    x: pts[Math.floor((i * n) / k)].x,
    y: pts[Math.floor((i * n) / k)].y,
  }));
  let assign = new Array(n).fill(0);
  for (let it = 0; it < 30; it++) {
    let changed = false;
    pts.forEach((p, i) => {
      let best = 0,
        bd = Infinity;
      centers.forEach((c, ci) => {
        const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
        if (d < bd) {
          bd = d;
          best = ci;
        }
      });
      if (assign[i] !== best) {
        assign[i] = best;
        changed = true;
      }
    });
    const sums = centers.map(() => ({ x: 0, y: 0, n: 0 }));
    pts.forEach((p, i) => {
      const s = sums[assign[i]];
      s.x += p.x;
      s.y += p.y;
      s.n++;
    });
    centers = sums.map((s, i) =>
      s.n ? { x: s.x / s.n, y: s.y / s.n } : centers[i],
    );
    if (!changed) break;
  }
  return assign;
}

/* ---------------- dendrogram ---------------- */
export function drawDendrogram(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const h = ctx.extra?.hierarchical;
  if (!h || !h.merges?.length)
    return emptyState(
      svg,
      theme,
      style,
      "尚无聚类树",
      "在「文本分析」运行层次聚类后生成",
    );
  const leaves = h.leaves;
  const box = { x: 70, y: 100, w: W - 140, h: H - 240 };
  const maxH = Math.max(...h.merges.map((m) => m.height)) || 1;
  const leafX = new Map(
    leaves.map((l, i) => [l.id, box.x + (i + 0.5) * (box.w / leaves.length)]),
  );
  const nodePos = new Map();
  leaves.forEach((l) =>
    nodePos.set(l.id, { x: leafX.get(l.id), y: box.y + box.h }),
  );
  const merges = h.merges.map((m) => ({ ...m }));
  let nid = leaves.length;
  merges.forEach((m) => {
    const a = nodePos.get(m.a),
      b = nodePos.get(m.b);
    if (!a || !b) return;
    const y = box.y + box.h - (m.height / maxH) * box.h;
    const x = (a.x + b.x) / 2;
    svg.appendChild(
      el("path", {
        d: `M${a.x},${a.y} L${a.x},${y} L${b.x},${y} L${b.x},${b.y}`,
        fill: "none",
        stroke: colorAt(theme, style, 0),
        "stroke-width": 1.4,
        opacity: 0.8,
      }),
    );
    nodePos.set(m.a, { x: a.x, y });
    nodePos.set(m.b, { x: b.x, y });
    nodePos.set(nid, { x, y });
    m.id = nid++;
  });
  leaves.forEach((l) =>
    text(
      svg,
      leafX.get(l.id),
      box.y + box.h + 20,
      String(l.label || "").slice(0, 7),
      { size: 9.5, fill: theme.muted, anchor: "start", rotate: -45 },
    ),
  );
  text(svg, 40, 58, "文本层次聚类树（平均连接，余弦距离）", {
    size: 11,
    fill: theme.muted,
  });
}

/* ---------------- correlation ---------------- */
export function drawCorrelation(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const numericKeys = (
    chart.options?.numericFields || [
      "yearNum",
      "likes",
      "comments",
      "reposts",
      "textLength",
    ]
  ).map((k) => ({ key: k, label: fieldLabel(k) }));
  // Values stay aligned by record (NaN where a cell is blank): each pair uses the records that
  // hold both, and a blank is never read as 0.
  const cols = numericKeys.map((k) => ({
    name: k.label,
    values: ctx.records.map((r) =>
      k.key in r ? toNumber(r[k.key]) : numValue(r, k.key),
    ),
  }));
  const valid = cols.filter(
    (c) => c.values.filter(Number.isFinite).length >= 3,
  );
  if (valid.length < 2)
    return emptyState(
      svg,
      theme,
      style,
      "数值变量不足",
      "至少需要 2 个数值字段",
    );
  const cm = correlationMatrix(valid);
  const left = 150,
    top = 130,
    size = Math.min(W - 260, H - 240);
  const cw = size / valid.length,
    ch = size / valid.length;
  valid.forEach((c, i) =>
    valid.forEach((d, j) => {
      const r = cm.matrix[i][j];
      const t = (r + 1) / 2;
      const color =
        r >= 0
          ? `color-mix(in srgb, ${colorAt(theme, style, 0)} ${Math.round(10 + t * 75)}%, ${theme.background})`
          : `color-mix(in srgb, #B7791F ${Math.round(10 + (1 - t) * 75)}%, ${theme.background})`;
      svg.appendChild(
        el("rect", {
          x: left + j * cw,
          y: top + i * ch,
          width: cw - 2,
          height: ch - 2,
          rx: 3,
          fill: color,
          "data-tip": `${c.name} × ${d.name}：r=${r.toFixed(3)}, p=${cm.p[i][j].toFixed(4)}`,
        }),
      );
      text(
        svg,
        left + j * cw + cw / 2,
        top + i * ch + ch / 2 + 4,
        r.toFixed(2),
        { size: Math.min(12, cw * 0.3), fill: "#fff", anchor: "middle" },
      );
    }),
  );
  valid.forEach((c, i) =>
    text(svg, left - 8, top + i * ch + ch / 2 + 4, c.name, {
      size: 10.5,
      fill: theme.muted,
      anchor: "end",
    }),
  );
  valid.forEach((c, j) =>
    text(svg, left + j * cw + cw / 2, top - 10, c.name, {
      size: 10.5,
      fill: theme.muted,
      anchor: "start",
      rotate: -35,
    }),
  );
  text(svg, 40, 58, "相关矩阵（Pearson r；蓝色正相关，金色负相关）", {
    size: 11,
    fill: theme.muted,
  });
}

/* ---------------- parallel ---------------- */
export function drawParallel(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const keys = chart.options?.numericFields || [
    "yearNum",
    "likes",
    "comments",
    "reposts",
    "textLength",
  ];
  const fields = keys.map((k) => ({
    key: k,
    label: fieldLabel(k),
    values: ctx.records.map((r) => numValue(r, k)).filter(Number.isFinite),
  }));
  const valid = fields.filter((f) => f.values.length);
  if (valid.length < 2)
    return emptyState(
      svg,
      theme,
      style,
      "数值变量不足",
      "至少需要 2 个数值字段",
    );
  const ranges = valid.map((f) => ({
    min: Math.min(...f.values),
    max: Math.max(...f.values),
  }));
  const box = { x: 70, y: 92, w: W - 140, h: H - 190 };
  const xs = valid.map((_, i) => box.x + (i / (valid.length - 1)) * box.w);
  valid.forEach((f, i) => {
    svg.appendChild(
      el("line", {
        x1: xs[i],
        x2: xs[i],
        y1: box.y,
        y2: box.y + box.h,
        stroke: theme.grid,
      }),
    );
    text(svg, xs[i], box.y - 12, f.label, {
      size: 11,
      fill: theme.muted,
      anchor: "middle",
    });
    text(
      svg,
      xs[i],
      box.y + box.h + 16,
      fmt(ranges[i].min) + "–" + fmt(ranges[i].max),
      { size: 9.5, fill: theme.muted, anchor: "middle", opacity: 0.7 },
    );
  });
  ctx.records.slice(0, 80).forEach((r, ri) => {
    const pts = valid
      .map((f, i) => {
        const v = numValue(r, f.key);
        if (!Number.isFinite(v)) return null;
        const t = (v - ranges[i].min) / (ranges[i].max - ranges[i].min || 1);
        return `${xs[i]},${box.y + box.h - t * box.h}`;
      })
      .filter(Boolean);
    if (pts.length < 2) return;
    svg.appendChild(
      el("polyline", {
        points: pts.join(" "),
        fill: "none",
        stroke: colorAt(theme, style, ri),
        "stroke-width": 1,
        opacity: 0.28,
      }),
    );
  });
  text(svg, 40, 58, "平行坐标（每条线 = 一条记录，按数值归一化）", {
    size: 11,
    fill: theme.muted,
  });
}

/* ---------------- calendar ---------------- */
export function drawCalendar(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const dated = ctx.records
    .map((r) => ({ r, d: r.publishedAt || r.year }))
    .filter((x) => x.d);
  if (!dated.length)
    return emptyState(
      svg,
      theme,
      style,
      "暂无时间数据",
      "平台文本需要发布时间字段",
    );
  const years = [
    ...new Set(
      dated
        .map((x) => String(x.d).slice(0, 4))
        .filter((y) => /^\d{4}$/.test(y)),
    ),
  ].sort();
  const year =
    Number(chart.options?.calendarYear) ||
    Number(years[years.length - 1]) ||
    new Date().getFullYear();
  const counts = new Map();
  dated.forEach(({ d }) => {
    const s = String(d);
    if (!s.startsWith(String(year))) return;
    const m = s.slice(5, 7),
      day = s.slice(8, 10);
    if (!/^\d{2}$/.test(m) || !/^\d{2}$/.test(day)) return;
    const key = `${Number(m)}-${Number(day)}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  const left = 70,
    top = 100,
    cell = 16,
    gap = 3;
  const max = Math.max(1, ...counts.values());
  const monthNames = [
    "1月",
    "2月",
    "3月",
    "4月",
    "5月",
    "6月",
    "7月",
    "8月",
    "9月",
    "10月",
    "11月",
    "12月",
  ];
  let x0 = left;
  for (let m = 0; m < 12; m++) {
    const days = new Date(year, m + 1, 0).getDate();
    const firstDay = new Date(year, m, 1).getDay();
    const weeks = Math.ceil((firstDay + days) / 7);
    text(svg, x0, top - 10, monthNames[m], { size: 10, fill: theme.muted });
    for (let d = 1; d <= days; d++) {
      const idx = firstDay + d - 1;
      const wk = Math.floor(idx / 7),
        wd = idx % 7;
      const v = counts.get(`${m + 1}-${d}`) || 0;
      const t = v / max;
      const fill = v
        ? `color-mix(in srgb, ${colorAt(theme, style, 0)} ${Math.round(20 + t * 75)}%, ${theme.background})`
        : theme.grid;
      svg.appendChild(
        el("rect", {
          x: x0 + wk * (cell + gap),
          y: top + wd * (cell + gap),
          width: cell,
          height: cell,
          rx: 2,
          fill,
          "data-tip": `${year}-${m + 1}-${d}：${v} 条`,
        }),
      );
    }
    x0 += weeks * (cell + gap) + 14;
    if (x0 > W - 60) break;
  }
  text(svg, 40, 58, `${year} 年发布日历热力图`, {
    size: 11,
    fill: theme.muted,
  });
  text(svg, W - 30, H - 24, "颜色深浅 = 当日内容数量", {
    size: 10,
    fill: theme.muted,
    anchor: "end",
  });
}

/* ---------------- map ---------------- */
export function drawMap(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const geo = ctx.geo;
  if (!geo || !geo.features?.length)
    return emptyState(
      svg,
      theme,
      style,
      "尚未导入地图数据",
      "在地图卡片导入 GeoJSON（支持中国/省/市边界）后即可按地域着色",
    );
  const coords = [];
  geo.features.forEach((f) => {
    const walk = (c) => {
      if (typeof c[0] === "number") coords.push(c);
      else c.forEach(walk);
    };
    if (f.geometry) walk(f.geometry.coordinates);
  });
  if (!coords.length)
    return emptyState(
      svg,
      theme,
      style,
      "GeoJSON 无有效坐标",
      "请检查文件格式",
    );
  const lon0 = Math.min(...coords.map((c) => c[0])),
    lon1 = Math.max(...coords.map((c) => c[0]));
  const lat0 = Math.min(...coords.map((c) => c[1])),
    lat1 = Math.max(...coords.map((c) => c[1]));
  const box = { x: 60, y: 90, w: W - 120, h: H - 170 };
  const scale = Math.min(
    box.w / (lon1 - lon0 || 1),
    box.h / (lat1 - lat0 || 1),
  );
  const ox = box.x + (box.w - (lon1 - lon0) * scale) / 2;
  const oy = box.y + (box.h - (lat1 - lat0) * scale) / 2;
  const px = (lon) => ox + (lon - lon0) * scale;
  const py = (lat) => oy + (lat1 - lat) * scale;
  const counts = new Map();
  ctx.records.forEach((r) => {
    const region = r.region || r.province || r.city;
    if (region) counts.set(region, (counts.get(region) || 0) + 1);
  });
  const max = Math.max(1, ...counts.values());
  geo.features.forEach((f) => {
    const name = f.properties?.name || f.properties?.NAME || "";
    const v = counts.get(name) || 0;
    const t = v / max;
    const fill = v
      ? `color-mix(in srgb, ${colorAt(theme, style, 0)} ${Math.round(16 + t * 78)}%, ${theme.background})`
      : theme.grid;
    const drawRing = (ring) => {
      const d =
        ring
          .map((c, i) => `${i ? "L" : "M"}${px(c[0])},${py(c[1])}`)
          .join(" ") + " Z";
      svg.appendChild(
        el("path", {
          d,
          fill,
          stroke: theme.background,
          "stroke-width": 0.6,
          "data-tip": `${name}：${v} 条`,
        }),
      );
    };
    const g = f.geometry;
    if (!g) return;
    if (g.type === "Polygon") g.coordinates.forEach(drawRing);
    if (g.type === "MultiPolygon")
      g.coordinates.forEach((poly) => poly.forEach(drawRing));
  });
  if (!counts.size)
    text(svg, W - 30, H - 24, "已加载边界；记录中暂无 region 字段可匹配", {
      size: 10,
      fill: theme.muted,
      anchor: "end",
    });
  text(svg, 40, 58, `地域分布 · ${geo.features.length} 个区域`, {
    size: 11,
    fill: theme.muted,
  });
}

/* ---------------- timeline ---------------- */
export function drawTimeline(svg, defs, chart, ctx) {
  const { theme, style } = ctx;
  const rows = ctx.records
    .map((r) => ({
      r,
      d: new Date(r.publishedAt || `${r.year || 2024}-01-01`),
    }))
    .filter((x) => !Number.isNaN(x.d.getTime()))
    .sort((a, b) => a.d - b.d)
    .slice(0, Number(chart.options?.topN) || 24);
  if (!rows.length)
    return emptyState(
      svg,
      theme,
      style,
      "暂无时间信息",
      "需要发布时间或年份字段",
    );
  const left = 90,
    right = W - 60,
    yMid = H / 2;
  const t0 = rows[0].d.getTime(),
    t1 = rows[rows.length - 1].d.getTime();
  const sx = (t) => left + ((t - t0) / (t1 - t0 || 1)) * (right - left);
  svg.appendChild(
    el("line", {
      x1: left,
      x2: right,
      y1: yMid,
      y2: yMid,
      stroke: theme.axis,
      "stroke-width": 1.2,
    }),
  );
  const bySource = new Map();
  rows.forEach((x, i) => {
    const s = x.r.source || x.r.journal || "其他";
    if (!bySource.has(s)) bySource.set(s, bySource.size);
    const ci = bySource.get(s);
    const up = i % 2 === 0;
    const x0 = sx(x.d.getTime()),
      y0 = yMid + (up ? -1 : 1) * (40 + (i % 3) * 26);
    svg.appendChild(
      el("line", { x1: x0, y1: yMid, x2: x0, y2: y0, stroke: theme.grid }),
    );
    svg.appendChild(
      el("circle", {
        cx: x0,
        cy: yMid,
        r: 4,
        fill: colorAt(theme, style, ci),
        "data-tip": `${x.r.title}\n${x.r.publishedAt || x.r.year}\n${s}`,
      }),
    );
    const label = String(x.r.title || "").slice(0, 18);
    text(svg, x0, y0 + (up ? -4 : 12), label, {
      size: 10,
      fill: theme.text,
      anchor: x0 > W * 0.75 ? "end" : x0 < W * 0.25 ? "start" : "middle",
      opacity: 0.9,
    });
    text(
      svg,
      x0,
      y0 + (up ? -18 : 26),
      String(x.r.publishedAt || x.r.year || "").slice(0, 10),
      { size: 9, fill: theme.muted, anchor: "middle", opacity: 0.7 },
    );
  });
  const items = [...bySource.entries()].map(([name], i) => ({
    name,
    color: colorAt(theme, style, i),
  }));
  drawLegend(
    svg,
    items,
    theme,
    style,
    { x: left, y: 90, w: right - left, h: 30 },
    "top",
  );
  text(svg, 40, 58, "传播/发布时间线", { size: 11, fill: theme.muted });
}
