/** Basic scientific chart renderers and the dispatcher used by the chart studio. */
import {
  W,
  H,
  FIELDS,
  el,
  text,
  fmt,
  pct,
  niceMax,
  linearScale,
  bandScale,
  colorAt,
  paletteOf,
  roundRect,
  svgRoot,
  addTitle,
  emptyState,
  drawLegend,
  annotateAxes,
  dimValues,
  numValue,
  categorySeries,
  filterRecords,
  fieldLabel,
  crossTable,
  setActiveStyle,
  applyPaintFx,
} from "./chart-kit.js";
import {
  drawWordcloud,
  drawZipf,
  drawHeatmap,
  drawNetwork,
  drawBurst,
  drawStrategic,
  drawRiver,
  drawSankey,
  drawChord,
  drawTreemap,
  drawSunburst,
  drawFrameMatrix,
  drawTableChart,
  drawReliability,
  drawForest,
  drawProjection,
  drawDendrogram,
  drawCorrelation,
  drawParallel,
  drawCalendar,
  drawMap,
  drawTimeline,
} from "./charts-adv.js";

export const CHART_TYPES = [
  { id: "bar", name: "条形图", group: "基础统计", glyph: "▥" },
  { id: "hbar", name: "横向条形图", group: "基础统计", glyph: "▤" },
  { id: "grouped", name: "分组条形图", group: "基础统计", glyph: "▥▥" },
  { id: "stacked", name: "堆叠条形图", group: "基础统计", glyph: "▩" },
  { id: "percent", name: "百分比堆叠图", group: "基础统计", glyph: "▦" },
  { id: "line", name: "折线图", group: "基础统计", glyph: "╱╲" },
  { id: "area", name: "面积图", group: "基础统计", glyph: "◤" },
  { id: "scatter", name: "散点图", group: "基础统计", glyph: "⁙" },
  { id: "bubble", name: "气泡图", group: "基础统计", glyph: "◉" },
  { id: "box", name: "箱线图", group: "基础统计", glyph: "⌶" },
  { id: "violin", name: "小提琴图", group: "基础统计", glyph: "♢" },
  { id: "swarm", name: "蜂群图", group: "基础统计", glyph: "⁘" },
  { id: "ridge", name: "山脊图", group: "基础统计", glyph: "≈" },
  { id: "radar", name: "雷达图", group: "基础统计", glyph: "◈" },
  { id: "waterfall", name: "瀑布图", group: "基础统计", glyph: "▨" },
  { id: "funnel", name: "漏斗图", group: "基础统计", glyph: "▽" },
  { id: "pie", name: "饼图", group: "基础统计", glyph: "◔" },
  { id: "donut", name: "环形图", group: "基础统计", glyph: "◕" },

  { id: "wordcloud", name: "词云", group: "文献计量", glyph: "☁" },
  { id: "zipf", name: "Zipf 词频分布", group: "文献计量", glyph: "＼" },
  { id: "heatmap", name: "共现矩阵热力图", group: "文献计量", glyph: "▦" },
  { id: "network", name: "关键词共现网络", group: "文献计量", glyph: "✳" },
  { id: "burst", name: "突现词条形图", group: "文献计量", glyph: "↑" },
  { id: "strategic", name: "战略坐标图", group: "文献计量", glyph: "⊞" },
  { id: "river", name: "主题河流图", group: "文献计量", glyph: "≋" },
  { id: "sankey", name: "桑基图", group: "文献计量", glyph: "⑃" },
  { id: "chord", name: "和弦图", group: "文献计量", glyph: "◯" },
  { id: "treemap", name: "矩形树图", group: "文献计量", glyph: "▦" },
  { id: "sunburst", name: "旭日图", group: "文献计量", glyph: "◉" },

  { id: "frameMatrix", name: "框架矩阵图", group: "内容分析", glyph: "⊞" },
  { id: "codingDist", name: "编码分布图", group: "内容分析", glyph: "▥" },
  { id: "crossHeat", name: "交叉表热力图", group: "内容分析", glyph: "▩" },
  {
    id: "reliability",
    name: "编码信度一致性图",
    group: "内容分析",
    glyph: "◎",
  },
  { id: "table", name: "三线表", group: "内容分析", glyph: "☰" },

  {
    id: "accountNetwork",
    name: "账号/媒体转发网络",
    group: "传播网络",
    glyph: "✳",
  },
  { id: "bipartite", name: "二模网络", group: "传播网络", glyph: "✥" },
  { id: "community", name: "社区发现网络", group: "传播网络", glyph: "◍" },
  { id: "centrality", name: "中心度排序图", group: "传播网络", glyph: "▤" },
  { id: "influencer", name: "意见领袖气泡图", group: "传播网络", glyph: "◉" },
  { id: "path", name: "传播路径图", group: "传播网络", glyph: "⇢" },
  { id: "timeline", name: "时间线图", group: "传播网络", glyph: "—●—" },

  { id: "projection", name: "聚类投影散点", group: "高级科研", glyph: "⁙" },
  { id: "dendrogram", name: "聚类树状图", group: "高级科研", glyph: "⋔" },
  { id: "correlation", name: "相关矩阵", group: "高级科研", glyph: "▩" },
  { id: "forest", name: "回归系数森林图", group: "高级科研", glyph: "⌶" },
  { id: "parallel", name: "平行坐标", group: "高级科研", glyph: "≋" },
  { id: "calendar", name: "日历热力图", group: "高级科研", glyph: "▦" },
  { id: "map", name: "地图", group: "高级科研", glyph: "◧" },

  { id: "likert", name: "Likert 堆叠条形", group: "问卷实验", glyph: "▤" },
  { id: "errorbar", name: "误差线图", group: "问卷实验", glyph: "╤" },
  { id: "significance", name: "显著性标注图", group: "问卷实验", glyph: "＊" },
];

export function chartType(id) {
  return CHART_TYPES.find((t) => t.id === id) || CHART_TYPES[0];
}

/* ---------------- shared helpers ---------------- */
function frameLayout(svg, chart, style, theme, multiSeries, extraRight = 0) {
  const titleH = style.showTitle === false ? 0 : 32;
  const legendRight =
    style.showLegend !== false &&
    multiSeries &&
    style.legendPosition === "right";
  const right = 36 + (legendRight ? 150 : 0) + extraRight;
  const top =
    34 +
    titleH +
    (style.subtitle ? 20 : 0) +
    (style.legendPosition === "top" && multiSeries ? 22 : 0);
  const bottom = 64 + (style.axisX?.title ? 20 : 0);
  const left = chart.options?.horizontal ? 132 : 62;
  return {
    x: left,
    y: top,
    w: W - left - right,
    h: H - top - bottom,
    legendRight,
  };
}

function drawingFrame(
  svg,
  L,
  theme,
  style,
  xTicks,
  xScale,
  yTicks,
  yScale,
  opts = {},
) {
  if (style.showGrid !== false) {
    yTicks.forEach((t) => {
      const y = yScale(t);
      if (y < L.y - 1 || y > L.y + L.h + 1) return;
      svg.appendChild(
        el("line", {
          x1: L.x,
          x2: L.x + L.w,
          y1: y,
          y2: y,
          stroke: theme.grid,
          "stroke-width": 1,
        }),
      );
    });
  }
  if (style.showAxis !== false) {
    svg.appendChild(
      el("line", {
        x1: L.x,
        x2: L.x,
        y1: L.y,
        y2: L.y + L.h,
        stroke: theme.axis,
        "stroke-width": 1,
      }),
    );
    svg.appendChild(
      el("line", {
        x1: L.x,
        x2: L.x + L.w,
        y1: L.y + L.h,
        y2: L.y + L.h,
        stroke: theme.axis,
        "stroke-width": 1,
      }),
    );
  }
  const fs = style.tickSize || 13;
  yTicks.forEach((t) =>
    text(
      svg,
      L.x - 9,
      yScale(t) + 4,
      opts.yFormat ? opts.yFormat(t) : fmt(t, 1),
      { size: fs, fill: theme.muted, anchor: "end" },
    ),
  );
  const rotate = Number(style.axisX?.rotate) || 0;
  const step = Math.max(1, Math.ceil(xTicks.length / (opts.maxXTicks || 14)));
  xTicks.forEach((x, i) => {
    if (i % step) return;
    const cx = xScale.at(x) + xScale.width / 2;
    const raw = String(x);
    const maxChars = opts.maxChars || 8;
    const label =
      raw.length > maxChars ? raw.slice(0, maxChars - 1) + "…" : raw;
    text(svg, cx, L.y + L.h + 19, label, {
      size: fs,
      fill: theme.muted,
      anchor: rotate ? "end" : "middle",
      rotate: rotate ? `-${rotate}` : null,
    });
    if (rotate) {
      // rotate() helper expects degrees; svg text already has transform support
    }
  });
  if (style.axisY?.title)
    text(svg, L.x - 44, L.y + L.h / 2, style.axisY.title, {
      size: fs,
      fill: theme.muted,
      anchor: "middle",
      rotate: -90,
    });
  if (style.axisX?.title)
    text(svg, L.x + L.w / 2, L.y + L.h + 48, style.axisX.title, {
      size: fs,
      fill: theme.muted,
      anchor: "middle",
    });
  return fs;
}

function seriesColors(chart, theme, style, names) {
  return names.map((n, i) => colorAt(theme, style, i));
}

function drawValueLabels(
  svg,
  chart,
  style,
  theme,
  x,
  y,
  w,
  h,
  value,
  color = theme.text,
) {
  if (!style.showLabels) return;
  const txt = `${style.labelPrefix || ""}${fmt(value, style.labelDecimals ?? 0)}${style.labelSuffix || ""}`;
  text(svg, x + w / 2, y - 6, txt, {
    size: style.labelSize || 12,
    fill: style.labelColor || color,
    anchor: "middle",
  });
}

/* 横向条形的数值标签：贴在条尾，放不下就压进条里用白字；0 值不标，免得挤在轴线上 */
function hbarValue(svg, L, style, theme, xEnd, y, value) {
  if (!style.showLabels || !value) return;
  const txt = `${style.labelPrefix || ""}${fmt(value, style.labelDecimals ?? 0)}${style.labelSuffix || ""}`;
  const size = style.labelSize || 12;
  const outside = xEnd + 7 + txt.length * size * 0.62 <= L.x + L.w + 2;
  text(svg, outside ? xEnd + 7 : xEnd - 7, y, txt, {
    size,
    anchor: outside ? "start" : "end",
    fill: outside ? style.labelColor || theme.muted : "#ffffff",
  });
}

/* 纵轴上限：按 1 / 2 / 2.5 / 5 的整刻度取，尽量贴着最大值，不留半个画布的空 */
function axisTicks(rawMax) {
  const raw = Math.max(1, Number.isFinite(rawMax) ? rawMax : 1);
  const rough = raw / 4;
  const exp = Math.floor(Math.log10(rough));
  const base = 10 ** Math.max(-6, Math.min(9, exp));
  const n = rough / base;
  let step =
    (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * base;
  let count = Math.ceil(raw / step - 1e-9);
  while (count > 5) {
    step *= 2;
    count = Math.ceil(raw / step - 1e-9);
  }
  const max = step * count;
  return { max, ticks: Array.from({ length: count + 1 }, (_, i) => step * i) };
}

function addRefLines(svg, L, style, theme, yScale) {
  (style.referenceLines || []).forEach((r) => {
    if (!Number.isFinite(Number(r.value))) return;
    const y = yScale(Number(r.value));
    svg.appendChild(
      el("line", {
        x1: L.x,
        x2: L.x + L.w,
        y1: y,
        y2: y,
        stroke: "#B7791F",
        "stroke-width": 1,
        "stroke-dasharray": "5 4",
      }),
    );
    text(svg, L.x + L.w - 4, y - 5, r.label || `参考线 ${r.value}`, {
      size: 10,
      fill: "#B7791F",
      anchor: "end",
    });
  });
}

/* ---------------- cartesian bars & lines ---------------- */
function drawCartesian(svg, chart, ctx, mode) {
  const { theme, style } = ctx;
  const data = categorySeries(ctx.records, chart);
  if (!data.labels.length)
    return emptyState(
      svg,
      theme,
      style,
      "当前字段组合没有数据",
      "检查字段映射或筛选条件",
    );
  const multi = data.series.length > 1;
  const horizontal = chart.options?.horizontal || mode === "hbar";
  const L = frameLayout(svg, chart, style, theme, multi);
  if (horizontal) {
    /* 左侧标签最多画 14 字，留出够放最长那个字的宽度（中文名长的关键词表不会顶出画布） */
    const tickFs = style.tickSize || 13;
    const longest = Math.max(
      2,
      ...data.labels.map((l) => Math.min(14, String(l).length)),
    );
    L.x = Math.min(W * 0.34, Math.max(96, longest * tickFs * 0.98 + 18));
    L.w = W - L.x - (L.legendRight ? 180 : 46);
  }
  const stacked = ["stacked", "percent"].includes(mode);
  let values = data.series.flatMap((s) => s.values);
  let maxVal;
  let ticks;
  if (mode === "percent") {
    maxVal = 100;
    ticks = [0, 25, 50, 75, 100];
  } else if (stacked) {
    const ax = axisTicks(
      Math.max(
        ...data.labels.map((_, i) =>
          data.series.reduce((s, se) => s + (se.values[i] || 0), 0),
        ),
      ),
    );
    maxVal = ax.max;
    ticks = ax.ticks;
  } else {
    const ax = axisTicks(Math.max(1, ...values));
    maxVal = ax.max;
    ticks = ax.ticks;
  }
  const minVal = 0;
  const xScale = bandScale(
    data.labels,
    L.x,
    L.x + L.w,
    data.labels.length > 20 ? 0.1 : 0.24,
  );
  const yScale = linearScale(minVal, maxVal, L.y + L.h, L.y);
  const colors = seriesColors(
    chart,
    theme,
    style,
    data.series.map((s) => s.name),
  );
  const fs = style.tickSize || 13;

  if (!horizontal) {
    drawingFrame(
      svg,
      L,
      theme,
      style,
      data.labels,
      xScale,
      ticks,
      (t) => yScale(t),
      {
        yFormat: mode === "percent" ? (t) => t + "%" : (t) => fmt(t, 1),
        maxChars: Number(chart.options?.maxChars) || 8,
        maxXTicks: data.labels.length > 12 ? 12 : 20,
      },
    );
    addRefLines(svg, L, style, theme, yScale);
    const groupW =
      multi && !stacked ? xScale.width / data.series.length : xScale.width;
    data.labels.forEach((label, li) => {
      const baseX = xScale.at(label);
      if (stacked) {
        let acc = 0;
        data.series.forEach((s, si) => {
          const raw = s.values[li] || 0;
          const v =
            mode === "percent"
              ? (raw /
                  (data.series.reduce((a, se) => a + (se.values[li] || 0), 0) ||
                    1)) *
                100
              : raw;
          const h = yScale(0) - yScale(Math.min(maxVal, v));
          const y =
            yScale(0) - (acc + v) * ((yScale(0) - yScale(maxVal)) / maxVal);
          svg.appendChild(
            el("path", {
              d: roundRect(
                baseX,
                y,
                xScale.width,
                Math.max(0, h),
                style.barRadius ?? 3,
              ),
              fill: colors[si],
              opacity: style.opacity ?? 0.9,
              "data-tip": `${label} · ${s.name}：${fmt(raw)}${mode === "percent" ? `（${pct(raw / (data.series.reduce((a, se) => a + (se.values[li] || 0), 0) || 1))}）` : ""}`,
              "data-dim": chart.mapping?.x || null,
              "data-val": chart.mapping?.x ? label : null,
            }),
          );
          if (mode === "percent" && style.showLabels && h > 20) {
            text(
              svg,
              baseX + xScale.width / 2,
              y + h / 2 + 4,
              pct(
                raw /
                  (data.series.reduce((a, se) => a + (se.values[li] || 0), 0) ||
                    1),
              ),
              { size: 10.5, fill: "#ffffff", anchor: "middle" },
            );
          }
          acc += v;
        });
        if (mode !== "percent" && style.showLabels) {
          const total = data.series.reduce(
            (a, se) => a + (se.values[li] || 0),
            0,
          );
          text(
            svg,
            baseX + xScale.width / 2,
            yScale(0) - acc * ((yScale(0) - yScale(maxVal)) / maxVal) - 6,
            fmt(total, style.labelDecimals ?? 0),
            { size: 10, fill: theme.muted, anchor: "middle" },
          );
        }
      } else if (multi) {
        data.series.forEach((s, si) => {
          const v = s.values[li] || 0;
          const h = yScale(0) - yScale(v);
          const x = baseX + si * groupW;
          svg.appendChild(
            el("path", {
              d: roundRect(
                x + 0.8,
                yScale(0) - h,
                Math.max(1, groupW - 1.6),
                h,
                style.barRadius ?? 3,
              ),
              fill: colors[si],
              opacity: style.opacity ?? 0.9,
              "data-tip": `${label} · ${s.name}：${fmt(v)}`,
              "data-dim": chart.mapping?.x || null,
              "data-val": chart.mapping?.x ? label : null,
            }),
          );
          if (style.showLabels && data.labels.length <= 12)
            drawValueLabels(
              svg,
              chart,
              style,
              theme,
              x,
              yScale(0) - h,
              groupW,
              h,
              v,
            );
        });
      } else {
        const v = data.series[0]?.values[li] || 0;
        const h = yScale(0) - yScale(v);
        const color =
          style.colorMode === "category" || !multi
            ? colors[li % colors.length]
            : colors[0];
        svg.appendChild(
          el("path", {
            d: roundRect(
              baseX,
              yScale(0) - h,
              xScale.width,
              h,
              style.barRadius ?? 3,
            ),
            fill: color,
            opacity: style.opacity ?? 0.9,
            "data-tip": `${label}：${fmt(v)}`,
            "data-dim": chart.mapping?.x || null,
            "data-val": chart.mapping?.x ? label : null,
          }),
        );
        drawValueLabels(
          svg,
          chart,
          style,
          theme,
          baseX,
          yScale(0) - h,
          xScale.width,
          h,
          v,
          theme.muted,
        );
      }
    });
  } else {
    // horizontal bars: labels on the left
    const yBand = bandScale(data.labels, L.y, L.y + L.h, 0.2);
    const xScaleH = linearScale(0, maxVal, L.x, L.x + L.w);
    if (style.showGrid !== false) {
      ticks.forEach((t) => {
        const x = xScaleH(t);
        svg.appendChild(
          el("line", {
            x1: x,
            x2: x,
            y1: L.y,
            y2: L.y + L.h,
            stroke: theme.grid,
          }),
        );
        text(svg, x, L.y + L.h + 17, fmt(t, 1), {
          size: fs,
          fill: theme.muted,
          anchor: "middle",
        });
      });
    }
    if (style.showAxis !== false)
      svg.appendChild(
        el("line", {
          x1: L.x,
          x2: L.x,
          y1: L.y,
          y2: L.y + L.h,
          stroke: theme.axis,
        }),
      );
    const step = Math.max(1, Math.ceil(data.labels.length / 12));
    data.labels.forEach((label, li) => {
      const top = yBand.at(label);
      const bandH = yBand.band;
      if (li % step === 0)
        text(svg, L.x - 10, top + bandH / 2 + 4, String(label).slice(0, 14), {
          size: fs,
          fill: theme.muted,
          anchor: "end",
        });
      const total = data.series.reduce((a, se) => a + (se.values[li] || 0), 0);
      if (stacked) {
        let acc = 0;
        data.series.forEach((s, si) => {
          const raw = s.values[li] || 0;
          const v = mode === "percent" ? (raw / (total || 1)) * 100 : raw;
          const x = xScaleH(acc);
          const w = xScaleH(acc + v) - x;
          svg.appendChild(
            el("path", {
              d: roundRect(
                x,
                top,
                Math.max(1, w),
                Math.max(3, bandH * 0.7),
                style.barRadius ?? 3,
              ),
              fill: colors[si],
              opacity: style.opacity ?? 0.9,
              "data-tip": `${label} · ${s.name}：${fmt(raw)}${mode === "percent" ? `（${pct(raw / (total || 1))}）` : ""}`,
              "data-dim": chart.mapping?.x || null,
              "data-val": chart.mapping?.x ? label : null,
            }),
          );
          acc += v;
        });
        if (style.showLabels)
          text(
            svg,
            xScaleH(acc) + 6,
            top + bandH / 2 + 4,
            mode === "percent" ? "100%" : fmt(total, style.labelDecimals ?? 0),
            { size: style.labelSize || 12, fill: theme.muted },
          );
      } else if (multi) {
        const sub = Math.max(3, (bandH * 0.78) / data.series.length);
        const y0 = top + (bandH - sub * data.series.length) / 2;
        data.series.forEach((s, si) => {
          const v = s.values[li] || 0;
          const w = xScaleH(v) - L.x;
          const y = y0 + si * sub;
          svg.appendChild(
            el("path", {
              d: roundRect(
                L.x,
                y,
                Math.max(1, w),
                Math.max(2, sub - 2),
                style.barRadius ?? 3,
              ),
              fill: colors[si],
              opacity: style.opacity ?? 0.9,
              "data-tip": `${label} · ${s.name}：${fmt(v)}`,
              "data-dim": chart.mapping?.x || null,
              "data-val": chart.mapping?.x ? label : null,
            }),
          );
          hbarValue(svg, L, style, theme, L.x + w, y + (sub - 2) / 2 + 4, v);
        });
      } else {
        const v = data.series[0]?.values[li] || 0;
        const w = xScaleH(v) - L.x;
        const color =
          style.colorMode === "category"
            ? colors[li % colors.length]
            : colors[0];
        svg.appendChild(
          el("path", {
            d: roundRect(
              L.x,
              top,
              Math.max(1, w),
              Math.max(3, bandH * 0.7),
              style.barRadius ?? 3,
            ),
            fill: color,
            opacity: style.opacity ?? 0.9,
            "data-tip": `${label}：${fmt(v)}`,
            "data-dim": chart.mapping?.x || null,
            "data-val": chart.mapping?.x ? label : null,
          }),
        );
        hbarValue(svg, L, style, theme, L.x + w, top + bandH / 2 + 4, v);
      }
    });
    if (style.axisY?.title)
      text(svg, L.x, L.y - 16, style.axisY.title, {
        size: fs,
        fill: theme.muted,
      });
    if (style.axisX?.title)
      text(svg, L.x + L.w / 2, L.y + L.h + 40, style.axisX.title, {
        size: fs,
        fill: theme.muted,
        anchor: "middle",
      });
  }
  if (multi)
    drawLegend(
      svg,
      data.series.map((s, i) => ({ name: s.name, color: colors[i] })),
      theme,
      style,
      L,
      style.legendPosition === "top"
        ? "top"
        : style.legendPosition === "bottom"
          ? "bottom"
          : "right",
    );
  return { L, data };
}

function drawLineArea(svg, chart, ctx, area) {
  const { theme, style } = ctx;
  const data = categorySeries(ctx.records, chart);
  if (!data.labels.length)
    return emptyState(
      svg,
      theme,
      style,
      "当前字段组合没有数据",
      "折线图适合「年份 × 数量」这类有序序列",
    );
  const multi = data.series.length > 1;
  const L = frameLayout(svg, chart, style, theme, multi);
  const maxVal = niceMax(Math.max(1, ...data.series.flatMap((s) => s.values)));
  const minVal = 0;
  const xScale = chart.options?.horizontal
    ? bandScale(data.labels, L.y, L.y + L.h, 0.1)
    : bandScale(data.labels, L.x, L.x + L.w, 0.06);
  const yScale = linearScale(minVal, maxVal, L.y + L.h, L.y);
  const ticks = Array.from({ length: 5 }, (_, i) => (maxVal / 4) * i);
  const fs = style.tickSize || 13;
  drawingFrame(svg, L, theme, style, data.labels, xScale, ticks, yScale, {
    maxChars: data.isTime ? 6 : 8,
  });
  addRefLines(svg, L, style, theme, yScale);
  const pointX = (i) =>
    xScale.at(data.labels[i]) +
    (data.labels.length === 1 ? xScale.width / 2 : xScale.width / 2);
  const colors = seriesColors(
    chart,
    theme,
    style,
    data.series.map((s) => s.name),
  );
  const defs = svg.querySelector("defs");
  data.series.forEach((s, si) => {
    const points = s.values.map((v, i) => [pointX(i), yScale(v)]);
    if (area) {
      const gid = `ink-area-${chart.id || "c"}-${si}-${Math.random().toString(36).slice(2, 6)}`;
      const grad = el("linearGradient", {
        id: gid,
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 1,
      });
      grad.appendChild(
        el("stop", {
          offset: "0%",
          "stop-color": colors[si],
          "stop-opacity": 0.34,
        }),
      );
      grad.appendChild(
        el("stop", {
          offset: "100%",
          "stop-color": colors[si],
          "stop-opacity": 0.02,
        }),
      );
      defs.appendChild(grad);
      const d =
        `M${points[0][0]},${L.y + L.h} ` +
        points.map((p) => `L${p[0]},${p[1]}`).join(" ") +
        ` L${points[points.length - 1][0]},${L.y + L.h} Z`;
      svg.appendChild(el("path", { d, fill: `url(#${gid})`, stroke: "none" }));
    }
    const path = points
      .map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`)
      .join(" ");
    svg.appendChild(
      el("path", {
        d: path,
        fill: "none",
        stroke: colors[si],
        "stroke-width": style.lineWidth || 2,
        "stroke-linejoin": "round",
        "stroke-linecap": "round",
      }),
    );
    if (style.showLabels || chart.options?.showPoints !== false) {
      points.forEach((p, i) => {
        svg.appendChild(
          el("circle", {
            cx: p[0],
            cy: p[1],
            r: chart.options?.showPoints === false ? 0 : style.pointSize || 4,
            fill: theme.background,
            stroke: colors[si],
            "stroke-width": 2,
            "data-tip": `${data.labels[i]} · ${s.name}：${fmt(s.values[i])}`,
            "data-dim": chart.mapping?.x || null,
            "data-val": chart.mapping?.x ? data.labels[i] : null,
          }),
        );
      });
    }
    if (style.showLabels)
      s.values.forEach((v, i) =>
        text(svg, points[i][0], points[i][1] - 9, fmt(v), {
          size: 9.5,
          fill: colors[si],
          anchor: "middle",
        }),
      );
  });
  if (multi)
    drawLegend(
      svg,
      data.series.map((s, i) => ({ name: s.name, color: colors[i] })),
      theme,
      style,
      L,
      style.legendPosition === "top" ? "top" : "right",
    );
  text(
    svg,
    L.x + L.w / 2,
    L.y + L.h + 44,
    style.axisX?.title || (data.isTime ? "" : ""),
    { size: fs, fill: theme.muted, anchor: "middle" },
  );
}

/* ---------------- scatter / bubble ---------------- */
function drawScatter(svg, chart, ctx, bubble) {
  const { theme, style } = ctx;
  const xKey =
    chart.mapping?.x && chart.mapping.x !== "__count__"
      ? chart.mapping.x
      : "yearNum";
  const yKey =
    chart.mapping?.y && chart.mapping.y !== "__count__"
      ? chart.mapping.y
      : "likes";
  const pts = ctx.records
    .map((r) => {
      const x = numValue(r, xKey === "year" ? "yearNum" : xKey);
      const y = numValue(r, yKey === "year" ? "yearNum" : yKey);
      const size = bubble ? numValue(r, chart.mapping?.size || "comments") : 1;
      return { x, y, size: Number.isFinite(size) ? size : 1, r };
    })
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (pts.length < 2)
    return emptyState(
      svg,
      theme,
      style,
      "散点图需要两个数值字段",
      "把「年份(数值)/点赞/评论/转发/文本长度」拖到 X 与 Y",
    );
  const L = { x: 72, y: 100, w: W - 140, h: H - 190 };
  const xMax = niceMax(Math.max(...pts.map((p) => p.x))),
    xMin = Math.min(0, ...pts.map((p) => p.x));
  const yMax = niceMax(Math.max(...pts.map((p) => p.y))),
    yMin = Math.min(0, ...pts.map((p) => p.y));
  const sx = linearScale(xMin, xMax, L.x, L.x + L.w);
  const sy = linearScale(yMin, yMax, L.y + L.h, L.y);
  const xt = Array.from(
    { length: 5 },
    (_, i) => xMin + ((xMax - xMin) / 4) * i,
  );
  const yt = Array.from(
    { length: 5 },
    (_, i) => yMin + ((yMax - yMin) / 4) * i,
  );
  const fs = style.tickSize || 13;
  xt.forEach((t) => {
    svg.appendChild(
      el("line", {
        x1: sx(t),
        x2: sx(t),
        y1: L.y,
        y2: L.y + L.h,
        stroke: theme.grid,
      }),
    );
    text(svg, sx(t), L.y + L.h + 18, fmt(t), {
      size: fs,
      fill: theme.muted,
      anchor: "middle",
    });
  });
  yt.forEach((t) => {
    svg.appendChild(
      el("line", {
        x1: L.x,
        x2: L.x + L.w,
        y1: sy(t),
        y2: sy(t),
        stroke: theme.grid,
      }),
    );
    text(svg, L.x - 9, sy(t) + 4, fmt(t), {
      size: fs,
      fill: theme.muted,
      anchor: "end",
    });
  });
  const groups = new Map();
  pts.forEach((p) => {
    const g = chart.mapping?.group
      ? dimValues(p.r, chart.mapping.group)[0] || "—"
      : "";
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(p);
  });
  const gNames = [...groups.keys()];
  const maxSize = Math.max(1, ...pts.map((p) => p.size));
  gNames.forEach((g, gi) => {
    groups.get(g).forEach((p) => {
      const rr = bubble
        ? 4 + Math.sqrt(p.size / maxSize) * 18
        : style.pointSize || 5;
      svg.appendChild(
        el("circle", {
          cx: sx(p.x),
          cy: sy(p.y),
          r: rr,
          fill: colorAt(theme, style, gi),
          opacity: 0.62,
          stroke: theme.background,
          "stroke-width": 0.8,
          "data-tip": `${p.r.title || p.r.account || "记录"}\n${fieldLabel(xKey)}：${fmt(p.x)}　${fieldLabel(yKey)}：${fmt(p.y)}`,
          "data-dim": chart.mapping?.group || null,
          "data-val": null,
        }),
      );
      if (style.showLabels && pts.length <= 16)
        text(
          svg,
          sx(p.x) + 6,
          sy(p.y) - 6,
          String(p.r.title || p.r.account || "").slice(0, 10),
          { size: 9.5, fill: theme.text, opacity: 0.8 },
        );
    });
  });
  if (gNames.length > 1)
    drawLegend(
      svg,
      gNames.map((n, i) => ({ name: n, color: colorAt(theme, style, i) })),
      theme,
      style,
      L,
      "right",
    );
  text(svg, L.x + L.w / 2, H - 28, `${fieldLabel(xKey)} →`, {
    size: fs,
    fill: theme.muted,
    anchor: "middle",
  });
  text(svg, 26, L.y + L.h / 2, `${fieldLabel(yKey)} →`, {
    size: fs,
    fill: theme.muted,
    anchor: "middle",
    rotate: -90,
  });
  text(
    svg,
    L.x + 8,
    L.y + 14,
    bubble ? "气泡大小 = 评论/指定数值" : "散点 = 一条记录",
    { size: 10, fill: theme.muted, opacity: 0.7 },
  );
}

/* ---------------- pie / donut ---------------- */
function drawPie(svg, chart, ctx, donut) {
  const { theme, style } = ctx;
  const data = categorySeries(ctx.records, chart);
  let items = data.labels
    .map((l, i) => ({ label: l, value: data.series[0]?.values[i] || 0 }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);
  if (!items.length)
    return emptyState(svg, theme, style, "暂无类目数据", "选择类别字段");
  if (items.length > 9) {
    const rest = items.slice(8).reduce((s, d) => s + d.value, 0);
    items = items.slice(0, 8).concat([{ label: "其他", value: rest }]);
  }
  const total = items.reduce((s, d) => s + d.value, 0);
  const cx = W / 2 - 70,
    cy = 310,
    R = 178,
    r0 = donut ? 96 : 0;
  let angle = -Math.PI / 2;
  const arc = (a0, a1, rad1, rad2) => {
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (a, rad) => `${cx + Math.cos(a) * rad},${cy + Math.sin(a) * rad}`;
    if (rad2 === 0)
      return `M${cx},${cy} L${p(a0, rad1)} A${rad1},${rad1} 0 ${large} 1 ${p(a1, rad1)} Z`;
    return `M${p(a0, rad1)} A${rad1},${rad1} 0 ${large} 1 ${p(a1, rad1)} L${p(a1, rad2)} A${rad2},${rad2} 0 ${large} 0 ${p(a0, rad2)} Z`;
  };
  items.forEach((d, i) => {
    const span = (d.value / total) * Math.PI * 2;
    svg.appendChild(
      el("path", {
        d: arc(angle, angle + span, R, r0),
        fill: colorAt(theme, style, i),
        stroke: theme.background,
        "stroke-width": 2,
        "data-tip": `${d.label}：${d.value}（${pct(d.value / total)}）`,
        "data-dim": chart.mapping?.x || null,
        "data-val": chart.mapping?.x ? d.label : null,
      }),
    );
    if (span > 0.22) {
      const mid = angle + span / 2;
      text(
        svg,
        cx + Math.cos(mid) * (R + 18),
        cy + Math.sin(mid) * (R + 18),
        String(d.label).slice(0, 8),
        {
          size: 10.5,
          fill: theme.muted,
          anchor: Math.cos(mid) >= 0 ? "start" : "end",
        },
      );
    }
    angle += span;
  });
  if (donut) {
    text(svg, cx, cy - 4, fmt(total), {
      size: 24,
      fill: theme.text,
      anchor: "middle",
      weight: 650,
    });
    text(svg, cx, cy + 20, "总计", {
      size: 11,
      fill: theme.muted,
      anchor: "middle",
    });
  }
  drawLegend(
    svg,
    items.map((d, i) => ({
      name: `${d.label} ${pct(d.value / total)}`,
      color: colorAt(theme, style, i),
    })),
    theme,
    style,
    { x: cx + 230, y: 150, w: 160, h: 300 },
    "right",
  );
}

/* ---------------- waterfall / funnel ---------------- */
function drawWaterfall(svg, chart, ctx) {
  const { theme, style } = ctx;
  const data = categorySeries(ctx.records, {
    ...chart,
    mapping: { ...chart.mapping, group: "" },
  });
  if (!data.labels.length)
    return emptyState(svg, theme, style, "暂无数据", "选择类别字段");
  const L = { x: 70, y: 96, w: W - 120, h: H - 180 };
  let cum = 0;
  const steps = data.labels.map((l, i) => {
    const v = data.series[0]?.values[i] || 0;
    const start = cum;
    cum += v;
    return { label: l, value: v, start, end: cum };
  });
  const maxV = Math.max(1, ...steps.map((s) => Math.max(s.start, s.end)));
  const y = linearScale(0, niceMax(maxV), L.y + L.h, L.y);
  const bw = bandScale(
    steps.map((s) => s.label),
    L.x,
    L.x + L.w,
    0.24,
  );
  svg.appendChild(
    el("line", {
      x1: L.x,
      x2: L.x + L.w,
      y1: y(0),
      y2: y(0),
      stroke: theme.axis,
    }),
  );
  steps.forEach((s, i) => {
    const top = y(Math.max(s.start, s.end)),
      bottom = y(Math.min(s.start, s.end));
    svg.appendChild(
      el("path", {
        d: roundRect(
          bw.at(s.label),
          top,
          bw.width,
          Math.max(2, bottom - top),
          2,
        ),
        fill: colorAt(theme, style, i),
        opacity: 0.85,
        "data-tip": `${s.label}：+${fmt(s.value)}（累计 ${fmt(s.end)}）`,
      }),
    );
    if (i < steps.length - 1)
      svg.appendChild(
        el("line", {
          x1: bw.at(s.label) + bw.width,
          x2: bw.at(steps[i + 1].label),
          y1: y(s.end),
          y2: y(s.end),
          stroke: theme.axis,
          "stroke-dasharray": "3 4",
          opacity: 0.6,
        }),
      );
    text(
      svg,
      bw.at(s.label) + bw.width / 2,
      L.y + L.h + 18,
      String(s.label).slice(0, 7),
      { size: 10, fill: theme.muted, anchor: "middle" },
    );
  });
  text(svg, 40, 58, "累计贡献瀑布图", { size: 11, fill: theme.muted });
}

function drawFunnel(svg, chart, ctx) {
  const { theme, style } = ctx;
  const data = categorySeries(ctx.records, chart);
  const items = data.labels
    .map((l, i) => ({ label: l, value: data.series[0]?.values[i] || 0 }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);
  if (!items.length)
    return emptyState(svg, theme, style, "暂无数据", "选择类别字段");
  const max = items[0].value || 1;
  const cx = W / 2 - 60,
    top = 100,
    layerH = Math.min(56, (H - 200) / items.length);
  items.forEach((d, i) => {
    const w = (d.value / max) * 460 + 40;
    const y = top + i * (layerH + 8);
    const next = items[i + 1]
      ? (items[i + 1].value / max) * 460 + 40
      : w * 0.82;
    const p = `M${cx - w / 2},${y} L${cx + w / 2},${y} L${cx + next / 2},${y + layerH} L${cx - next / 2},${y + layerH} Z`;
    svg.appendChild(
      el("path", {
        d: p,
        fill: colorAt(theme, style, i),
        opacity: 0.88,
        "data-tip": `${d.label}：${fmt(d.value)}`,
      }),
    );
    text(
      svg,
      cx,
      y + layerH / 2 + 5,
      `${d.label} · ${fmt(d.value)}（${pct(d.value / max)}）`,
      { size: 12, fill: "#fff", anchor: "middle" },
    );
  });
  text(svg, 40, 58, "转化漏斗（排序后展示）", { size: 11, fill: theme.muted });
}

/* ---------------- distributions ---------------- */
function groupValues(records, chart) {
  const xKey = chart.mapping?.x || "category";
  const yKey =
    chart.mapping?.y && chart.mapping.y !== "__count__"
      ? chart.mapping.y
      : "textLength";
  const groups = new Map();
  records.forEach((r) => {
    const v = numValue(r, yKey);
    if (!Number.isFinite(v)) return;
    const labels = dimValues(r, xKey).length ? dimValues(r, xKey) : ["全部"];
    labels.forEach((l) => {
      if (!groups.has(l)) groups.set(l, []);
      groups.get(l).push(v);
    });
  });
  return {
    groups: [...groups.entries()]
      .filter(([, v]) => v.length >= 3)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 10),
    yKey,
    xKey,
  };
}

function quartiles(a) {
  const s = [...a].sort((x, y) => x - y);
  const q = (p) => {
    const pos = (s.length - 1) * p,
      lo = Math.floor(pos),
      hi = Math.ceil(pos);
    return lo === hi ? s[lo] : s[lo] + (s[hi] - s[lo]) * (pos - lo);
  };
  return {
    min: s[0],
    q1: q(0.25),
    med: q(0.5),
    q3: q(0.75),
    max: s[s.length - 1],
    iqr: q(0.75) - q(0.25),
  };
}

function drawBox(svg, chart, ctx) {
  const { theme, style } = ctx;
  const { groups, yKey } = groupValues(ctx.records, chart);
  if (!groups.length)
    return emptyState(
      svg,
      theme,
      style,
      "箱线图需要数值字段与分组",
      "把「文本长度/点赞」拖到 Y，把「期刊/来源」拖到 X",
    );
  const L = { x: 66, y: 100, w: W - 130, h: H - 190 };
  const all = groups.flatMap((g) => g[1]);
  const maxV = niceMax(Math.max(...all));
  const y = linearScale(0, maxV, L.y + L.h, L.y);
  const bw = bandScale(
    groups.map((g) => g[0]),
    L.x,
    L.x + L.w,
    0.24,
  );
  [0, 0.25, 0.5, 0.75, 1].forEach((t) => {
    svg.appendChild(
      el("line", {
        x1: L.x,
        x2: L.x + L.w,
        y1: y(maxV * t),
        y2: y(maxV * t),
        stroke: theme.grid,
      }),
    );
    text(svg, L.x - 9, y(maxV * t) + 4, fmt(maxV * t), {
      size: 10.5,
      fill: theme.muted,
      anchor: "end",
    });
  });
  groups.forEach(([name, vals], i) => {
    const q = quartiles(vals);
    const x = bw.at(name),
      w = Math.max(14, bw.width);
    const color = colorAt(theme, style, i);
    svg.appendChild(
      el("line", {
        x1: x + w / 2,
        x2: x + w / 2,
        y1: y(q.min),
        y2: y(q.max),
        stroke: color,
        "stroke-width": 1.4,
      }),
    );
    svg.appendChild(
      el("line", {
        x1: x + w * 0.2,
        x2: x + w * 0.8,
        y1: y(q.min),
        y2: y(q.min),
        stroke: color,
      }),
    );
    svg.appendChild(
      el("line", {
        x1: x + w * 0.2,
        x2: x + w * 0.8,
        y1: y(q.max),
        y2: y(q.max),
        stroke: color,
      }),
    );
    svg.appendChild(
      el("path", {
        d: roundRect(x + 3, y(q.q3), w - 6, Math.max(2, y(q.q1) - y(q.q3)), 2),
        fill: color,
        opacity: 0.25,
        stroke: color,
        "stroke-width": 1.2,
        "data-tip": `${name}\nn=${vals.length}  中位数=${q.med.toFixed(1)}\nQ1=${q.q1.toFixed(1)}  Q3=${q.q3.toFixed(1)}`,
      }),
    );
    svg.appendChild(
      el("line", {
        x1: x + 3,
        x2: x + w - 3,
        y1: y(q.med),
        y2: y(q.med),
        stroke: color,
        "stroke-width": 2,
      }),
    );
    text(svg, x + w / 2, L.y + L.h + 19, String(name).slice(0, 7), {
      size: 10,
      fill: theme.muted,
      anchor: "middle",
    });
  });
  text(svg, 40, 58, `箱线图 · 数值字段：${fieldLabel(yKey)}`, {
    size: 11,
    fill: theme.muted,
  });
}

function kde(values, points = 60, bandwidth) {
  const min = Math.min(...values),
    max = Math.max(...values);
  const span = max - min || 1;
  const h = bandwidth || span / 16 || 1;
  const out = [];
  for (let i = 0; i <= points; i++) {
    const x = min + (span * i) / points;
    const y =
      values.reduce((s, v) => s + Math.exp(-0.5 * ((x - v) / h) ** 2), 0) /
      (values.length * h * Math.sqrt(2 * Math.PI));
    out.push([x, y]);
  }
  return { points: out, min, max };
}

function drawViolin(svg, chart, ctx) {
  const { theme, style } = ctx;
  const { groups, yKey } = groupValues(ctx.records, chart);
  if (!groups.length)
    return emptyState(
      svg,
      theme,
      style,
      "小提琴图需要数值字段与分组",
      "把「文本长度/点赞」拖到 Y，把「期刊/来源」拖到 X",
    );
  const L = { x: 66, y: 100, w: W - 130, h: H - 190 };
  const all = groups.flatMap((g) => g[1]);
  const maxV = niceMax(Math.max(...all));
  const y = linearScale(0, maxV, L.y + L.h, L.y);
  const bw = bandScale(
    groups.map((g) => g[0]),
    L.x,
    L.x + L.w,
    0.24,
  );
  const maxD = Math.max(
    ...groups.map(([name, vals]) =>
      Math.max(...kde(vals).points.map((p) => p[1])),
    ),
  );
  [0, 0.25, 0.5, 0.75, 1].forEach((t) => {
    svg.appendChild(
      el("line", {
        x1: L.x,
        x2: L.x + L.w,
        y1: y(maxV * t),
        y2: y(maxV * t),
        stroke: theme.grid,
      }),
    );
    text(svg, L.x - 9, y(maxV * t) + 4, fmt(maxV * t), {
      size: 10.5,
      fill: theme.muted,
      anchor: "end",
    });
  });
  groups.forEach(([name, vals], i) => {
    const k = kde(vals);
    const cx = bw.at(name) + Math.max(14, bw.width) / 2;
    const half = Math.max(12, bw.width * 0.55);
    const right = k.points
      .map((p) => `${cx + (p[1] / (maxD || 1)) * half},${y(p[0])}`)
      .join(" L");
    const left = [...k.points]
      .reverse()
      .map((p) => `${cx - (p[1] / (maxD || 1)) * half},${y(p[0])}`)
      .join(" L");
    svg.appendChild(
      el("path", {
        d: `M${right} L${left} Z`,
        fill: colorAt(theme, style, i),
        opacity: 0.4,
        stroke: colorAt(theme, style, i),
        "stroke-width": 1,
        "data-tip": `${name}\nn=${vals.length}`,
      }),
    );
    const q = quartiles(vals);
    svg.appendChild(
      el("line", {
        x1: cx - 4,
        x2: cx + 4,
        y1: y(q.med),
        y2: y(q.med),
        stroke: theme.text,
        "stroke-width": 1.6,
      }),
    );
    text(svg, cx, L.y + L.h + 19, String(name).slice(0, 7), {
      size: 10,
      fill: theme.muted,
      anchor: "middle",
    });
  });
  text(svg, 40, 58, `小提琴图 · 数值字段：${fieldLabel(yKey)}`, {
    size: 11,
    fill: theme.muted,
  });
}

function drawSwarm(svg, chart, ctx) {
  const { theme, style } = ctx;
  const { groups, yKey } = groupValues(ctx.records, chart);
  if (!groups.length)
    return emptyState(
      svg,
      theme,
      style,
      "蜂群图需要数值字段与分组",
      "把数值字段拖到 Y，类别字段拖到 X",
    );
  const L = { x: 66, y: 100, w: W - 130, h: H - 190 };
  const all = groups.flatMap((g) => g[1]);
  const maxV = niceMax(Math.max(...all));
  const y = linearScale(0, maxV, L.y + L.h, L.y);
  const bw = bandScale(
    groups.map((g) => g[0]),
    L.x,
    L.x + L.w,
    0.24,
  );
  [0, 0.25, 0.5, 0.75, 1].forEach((t) => {
    svg.appendChild(
      el("line", {
        x1: L.x,
        x2: L.x + L.w,
        y1: y(maxV * t),
        y2: y(maxV * t),
        stroke: theme.grid,
      }),
    );
    text(svg, L.x - 9, y(maxV * t) + 4, fmt(maxV * t), {
      size: 10.5,
      fill: theme.muted,
      anchor: "end",
    });
  });
  groups.forEach(([name, vals], i) => {
    const cx = bw.at(name) + Math.max(14, bw.width) / 2;
    const half = Math.max(10, bw.width * 0.42);
    vals
      .sort((a, b) => a - b)
      .forEach((v, j) => {
        const offset =
          Math.sin(j * 2.4) * half * (j / Math.max(1, vals.length)) * 0.9;
        svg.appendChild(
          el("circle", {
            cx: cx + offset,
            cy: y(v),
            r: 2.6,
            fill: colorAt(theme, style, i),
            opacity: 0.6,
            "data-tip": `${name}：${fmt(v)}`,
          }),
        );
      });
    text(svg, cx, L.y + L.h + 19, String(name).slice(0, 7), {
      size: 10,
      fill: theme.muted,
      anchor: "middle",
    });
  });
  text(svg, 40, 58, `蜂群图 · 数值字段：${fieldLabel(yKey)}`, {
    size: 11,
    fill: theme.muted,
  });
}

function drawRidge(svg, chart, ctx) {
  const { theme, style } = ctx;
  const { groups, yKey } = groupValues(ctx.records, chart);
  if (!groups.length)
    return emptyState(
      svg,
      theme,
      style,
      "山脊图需要数值字段与分组",
      "把数值字段拖到 Y，类别字段拖到 X",
    );
  const L = { x: 120, y: 90, w: W - 180, h: H - 150 };
  const all = groups.flatMap((g) => g[1]);
  const minV = Math.min(...all),
    maxV = Math.max(...all);
  const sx = (v) => L.x + ((v - minV) / (maxV - minV || 1)) * L.w;
  const step = L.h / (groups.length + 1);
  const maxD = Math.max(
    ...groups.map(([, vals]) => Math.max(...kde(vals).points.map((p) => p[1]))),
  );
  groups.forEach(([name, vals], i) => {
    const k = kde(vals);
    const base = L.y + (i + 1) * step;
    const pts = k.points.map(
      (p) => `${sx(p[0])},${base - (p[1] / (maxD || 1)) * step * 1.5}`,
    );
    const color = colorAt(theme, style, i);
    svg.appendChild(
      el("path", {
        d: `M${pts.join(" L")} L${sx(maxV)},${base} L${sx(minV)},${base} Z`,
        fill: color,
        opacity: 0.3,
        stroke: color,
        "stroke-width": 1.2,
        "data-tip": `${name}（n=${vals.length}）`,
      }),
    );
    text(svg, L.x - 10, base - 4, String(name).slice(0, 12), {
      size: 10.5,
      fill: theme.muted,
      anchor: "end",
    });
  });
  text(svg, 40, 58, `山脊密度图 · ${fieldLabel(yKey)}`, {
    size: 11,
    fill: theme.muted,
  });
}

/* ---------------- radar ---------------- */
function drawRadar(svg, chart, ctx) {
  const { theme, style } = ctx;
  const data = categorySeries(ctx.records, chart);
  if (!data.labels.length)
    return emptyState(
      svg,
      theme,
      style,
      "雷达图需要类别字段",
      "选择最多 8 个类别",
    );
  if (data.labels.length < 3)
    return emptyState(
      svg,
      theme,
      style,
      "雷达图至少要 3 个维度",
      "当前只有 2 个类别：把类别换成取值更多的列（如分类、关键词），或改用条形图",
    );
  const labels = data.labels.slice(0, 8);
  const series = data.series.slice(0, 5);
  const cx = W / 2,
    cy = 320,
    R = 190;
  const maxV = Math.max(1, ...series.flatMap((s) => s.values.slice(0, 8)));
  const angle = (i) => -Math.PI / 2 + (i / labels.length) * Math.PI * 2;
  [0.25, 0.5, 0.75, 1].forEach((t) => {
    const pts = labels
      .map(
        (_, i) =>
          `${cx + Math.cos(angle(i)) * R * t},${cy + Math.sin(angle(i)) * R * t}`,
      )
      .join(" ");
    svg.appendChild(
      el("polygon", { points: pts, fill: "none", stroke: theme.grid }),
    );
  });
  labels.forEach((l, i) => {
    svg.appendChild(
      el("line", {
        x1: cx,
        y1: cy,
        x2: cx + Math.cos(angle(i)) * R,
        y2: cy + Math.sin(angle(i)) * R,
        stroke: theme.grid,
      }),
    );
    const lx = cx + Math.cos(angle(i)) * (R + 20),
      ly = cy + Math.sin(angle(i)) * (R + 20);
    text(svg, lx, ly + 4, String(l).slice(0, 8), {
      size: style.tickSize ? Math.max(11, style.tickSize - 1) : 12,
      fill: theme.muted,
      anchor:
        Math.abs(Math.cos(angle(i))) < 0.3
          ? "middle"
          : Math.cos(angle(i)) > 0
            ? "start"
            : "end",
    });
  });
  series.forEach((s, si) => {
    const pts = labels
      .map((_, i) => {
        const v = (s.values[i] || 0) / maxV;
        return `${cx + Math.cos(angle(i)) * R * v},${cy + Math.sin(angle(i)) * R * v}`;
      })
      .join(" ");
    const color = colorAt(theme, style, si);
    svg.appendChild(
      el("polygon", {
        points: pts,
        fill: color,
        "fill-opacity": 0.16,
        stroke: color,
        "stroke-width": 2.4,
        "stroke-linejoin": "round",
        "data-tip": s.name,
      }),
    );
    labels.forEach((_, i) => {
      const v = (s.values[i] || 0) / maxV;
      svg.appendChild(
        el("circle", {
          cx: cx + Math.cos(angle(i)) * R * v,
          cy: cy + Math.sin(angle(i)) * R * v,
          r: 3.4,
          fill: color,
          stroke: theme.background,
          "stroke-width": 1.2,
        }),
      );
    });
  });
  if (series.length > 1)
    drawLegend(
      svg,
      series.map((s, i) => ({ name: s.name, color: colorAt(theme, style, i) })),
      theme,
      style,
      { x: 730, y: 160, w: 160, h: 300 },
      "right",
    );
}

/* ---------------- survey visualisations ---------------- */
function drawLikert(svg, chart, ctx) {
  const { theme, style } = ctx;
  const likert = ctx.extra?.likert;
  if (!likert || !likert.length)
    return emptyState(
      svg,
      theme,
      style,
      "Likert 图需要问卷量表",
      "在「问卷与实验」选择量表题后生成",
    );
  const L = {
    x: 150,
    y: 110,
    w: W - 230,
    h: Math.min(H - 210, likert.length * 44),
  };
  const levels = [1, 2, 3, 4, 5];
  const colors = [
    colorAt(theme, style, 4),
    colorAt(theme, style, 3),
    colorAt(theme, style, 2),
    colorAt(theme, style, 1),
    colorAt(theme, style, 0),
  ];
  likert.forEach((item, i) => {
    const total = Object.values(item.dist).reduce((s, v) => s + v, 0) || 1;
    let x = L.x;
    const y = L.y + i * 44;
    levels.forEach((lv, li) => {
      const v = item.dist[lv] || 0;
      const w = (v / total) * L.w;
      svg.appendChild(
        el("rect", {
          x,
          y,
          width: Math.max(0, w - 1),
          height: 26,
          rx: 2,
          fill: colors[li],
          opacity: 0.9,
          "data-tip": `${item.name} · ${lv}：${v}（${pct(v / total)}）`,
        }),
      );
      x += w;
    });
    text(svg, L.x - 12, y + 17, String(item.name).slice(0, 12), {
      size: 11,
      fill: theme.muted,
      anchor: "end",
    });
    text(svg, L.x + L.w + 10, y + 17, item.mean.toFixed(2), {
      size: 11.5,
      fill: theme.text,
      weight: 600,
    });
  });
  drawLegend(
    svg,
    [1, 2, 3, 4, 5].map((lv, i) => ({ name: `${lv} 分`, color: colors[i] })),
    theme,
    style,
    { x: L.x, y: L.y - 36, w: L.w, h: 30 },
    "top",
  );
  text(svg, 40, 58, "Likert 堆叠条形（右列为均值）", {
    size: 11,
    fill: theme.muted,
  });
  text(svg, W - 30, H - 20, `N = ${ctx.extra?.likertN || "—"}`, {
    size: 10.5,
    fill: theme.muted,
    anchor: "end",
  });
}

function groupMeans(records, chart) {
  const { groups } = groupValues(records, chart);
  return groups.map(([name, vals]) => {
    const n = vals.length;
    const mean = vals.reduce((s, v) => s + v, 0) / n;
    const sd = Math.sqrt(
      vals.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, n - 1),
    );
    return { name, n, mean, sd, se: sd / Math.sqrt(n) };
  });
}

function drawErrorbar(svg, chart, ctx) {
  const { theme, style } = ctx;
  const means = ctx.extra?.groupMeans || groupMeans(ctx.records, chart);
  if (!means.length)
    return emptyState(
      svg,
      theme,
      style,
      "误差线图需要数值字段与分组",
      "选择类别字段与数值字段",
    );
  const L = { x: 70, y: 110, w: W - 140, h: H - 200 };
  const maxV = niceMax(Math.max(...means.map((m) => m.mean + 1.96 * m.se)));
  const y = linearScale(0, maxV, L.y + L.h, L.y);
  const bw = bandScale(
    means.map((m) => m.name),
    L.x,
    L.x + L.w,
    0.3,
  );
  [0, 0.25, 0.5, 0.75, 1].forEach((t) => {
    svg.appendChild(
      el("line", {
        x1: L.x,
        x2: L.x + L.w,
        y1: y(maxV * t),
        y2: y(maxV * t),
        stroke: theme.grid,
      }),
    );
    text(svg, L.x - 9, y(maxV * t) + 4, fmt(maxV * t), {
      size: 10.5,
      fill: theme.muted,
      anchor: "end",
    });
  });
  means.forEach((m, i) => {
    const x = bw.at(m.name) + Math.max(10, bw.width) / 2;
    const lo = y(m.mean - 1.96 * m.se),
      hi = y(m.mean + 1.96 * m.se);
    const color = colorAt(theme, style, i);
    svg.appendChild(
      el("line", {
        x1: x,
        x2: x,
        y1: lo,
        y2: hi,
        stroke: color,
        "stroke-width": 2,
      }),
    );
    svg.appendChild(
      el("line", { x1: x - 7, x2: x + 7, y1: lo, y2: lo, stroke: color }),
    );
    svg.appendChild(
      el("line", { x1: x - 7, x2: x + 7, y1: hi, y2: hi, stroke: color }),
    );
    svg.appendChild(
      el("circle", {
        cx: x,
        cy: y(m.mean),
        r: 5,
        fill: color,
        "data-tip": `${m.name}\nM=${m.mean.toFixed(2)} SD=${m.sd.toFixed(2)} n=${m.n}\n95%CI [${(m.mean - 1.96 * m.se).toFixed(2)}, ${(m.mean + 1.96 * m.se).toFixed(2)}]`,
      }),
    );
    text(svg, x, L.y + L.h + 19, String(m.name).slice(0, 7), {
      size: 10,
      fill: theme.muted,
      anchor: "middle",
    });
  });
  text(svg, 40, 58, "组均值与 95% 置信区间（误差线 = 1.96×SE）", {
    size: 11,
    fill: theme.muted,
  });
}

function drawSignificance(svg, chart, ctx) {
  const { theme, style } = ctx;
  const means = ctx.extra?.groupMeans || groupMeans(ctx.records, chart);
  if (means.length < 2)
    return emptyState(
      svg,
      theme,
      style,
      "显著性标注需要至少两组",
      "选择分组字段与数值字段",
    );
  drawErrorbar(svg, chart, ctx);
  const L = { x: 70, y: 110, w: W - 140, h: H - 200 };
  const maxV = niceMax(Math.max(...means.map((m) => m.mean + 1.96 * m.se)));
  const y = linearScale(0, maxV, L.y + L.h, L.y);
  const bw = bandScale(
    means.map((m) => m.name),
    L.x,
    L.x + L.w,
    0.3,
  );
  const y0 = Math.max(
    L.y + 24,
    y(Math.max(...means.map((m) => m.mean + 1.96 * m.se))) - 34,
  );
  const x1 = bw.at(means[0].name) + Math.max(10, bw.width) / 2,
    x2 = bw.at(means[1].name) + Math.max(10, bw.width) / 2;
  svg.appendChild(
    el("path", {
      d: `M${x1},${y0 + 14} L${x1},${y0} L${x2},${y0} L${x2},${y0 + 14}`,
      fill: "none",
      stroke: theme.text,
      "stroke-width": 1.2,
    }),
  );
  text(svg, (x1 + x2) / 2, y0 - 6, ctx.extra?.sigLabel || "*", {
    size: 12,
    fill: "#B7791F",
    anchor: "middle",
    weight: 600,
  });
}

/* ---------------- dispatcher ---------------- */
export function renderChart(host, chart, ctx) {
  host.innerHTML = "";
  const theme = ctx.theme;
  const style = chart.style || {};
  setActiveStyle(style);
  // All chart geometry is authored against the fixed 1000×560 canvas; export scales the vectors.
  const width = W;
  const height = H;
  const { svg, defs } = svgRoot(theme, {
    width,
    height,
    bg: style.bg === "transparent" ? "transparent" : theme.background,
  });
  host.appendChild(svg);
  addTitle(svg, chart, theme, style, width);

  const type = chart.type || "bar";
  const filtered = filterRecords(ctx.records, chart);
  const c = { ...ctx, records: filtered, theme, style };
  try {
    switch (type) {
      case "bar": {
        if (chart.options?.horizontal) drawCartesian(svg, chart, c, "hbar");
        else drawCartesian(svg, chart, c, "bar");
        break;
      }
      case "hbar":
        drawCartesian(svg, chart, c, "hbar");
        break;
      case "grouped":
        drawCartesian(svg, chart, c, "grouped");
        break;
      case "stacked":
        drawCartesian(svg, chart, c, "stacked");
        break;
      case "percent":
        drawCartesian(svg, chart, c, "percent");
        break;
      case "codingDist":
        drawCartesian(svg, chart, c, "bar");
        break;
      case "centrality": {
        const net = ctx.extra?.network;
        if (!net)
          return emptyState(
            svg,
            theme,
            style,
            "尚无网络结果",
            "先运行传播网络分析",
          );
        const metrics = net.metrics.slice(0, 15);
        const fakeChart = {
          ...chart,
          type: "hbar",
          mapping: { x: "label", y: "__count__" },
        };
        drawCentralityBars(svg, metrics, theme, style, ctx);
        break;
      }
      case "line":
        drawLineArea(svg, chart, c, false);
        break;
      case "area":
        drawLineArea(svg, chart, c, true);
        break;
      case "scatter":
        drawScatter(svg, chart, c, false);
        break;
      case "bubble":
        drawScatter(svg, chart, c, true);
        break;
      case "pie":
      case "donut":
        drawPie(svg, chart, c, type === "donut");
        break;
      case "waterfall":
        drawWaterfall(svg, chart, c);
        break;
      case "funnel":
        drawFunnel(svg, chart, c);
        break;
      case "box":
        drawBox(svg, chart, c);
        break;
      case "violin":
        drawViolin(svg, chart, c);
        break;
      case "swarm":
        drawSwarm(svg, chart, c);
        break;
      case "ridge":
        drawRidge(svg, chart, c);
        break;
      case "radar":
        drawRadar(svg, chart, c);
        break;
      case "likert":
        drawLikert(svg, chart, c);
        break;
      case "errorbar":
        drawErrorbar(svg, chart, c);
        break;
      case "significance":
        drawSignificance(svg, chart, c);
        break;

      case "wordcloud":
        drawWordcloud(svg, defs, chart, c);
        break;
      case "zipf":
        drawZipf(svg, defs, chart, c);
        break;
      case "heatmap":
      case "crossHeat":
        drawHeatmap(svg, defs, chart, c);
        break;
      case "network":
      case "community":
      case "path":
        drawNetwork(
          svg,
          defs,
          {
            ...chart,
            options: {
              ...chart.options,
              networkKind: chart.options?.networkKind || "keyword",
              colorBy:
                type === "community" ? "community" : chart.options?.colorBy,
            },
          },
          c,
        );
        break;
      case "accountNetwork":
        drawNetwork(
          svg,
          defs,
          {
            ...chart,
            options: {
              ...chart.options,
              networkKind: "account",
              colorBy: "community",
            },
          },
          c,
        );
        break;
      case "bipartite":
        drawNetwork(
          svg,
          defs,
          { ...chart, options: { ...chart.options, networkKind: "bipartite" } },
          c,
        );
        break;
      case "influencer":
        drawInfluencer(svg, chart, c);
        break;
      case "burst":
        drawBurst(svg, defs, chart, c);
        break;
      case "strategic":
        drawStrategic(svg, defs, chart, c);
        break;
      case "river":
        drawRiver(svg, defs, chart, c);
        break;
      case "sankey":
        drawSankey(svg, defs, chart, c);
        break;
      case "chord":
        drawChord(svg, defs, chart, c);
        break;
      case "treemap":
        drawTreemap(svg, defs, chart, c);
        break;
      case "sunburst":
        drawSunburst(svg, defs, chart, c);
        break;

      case "frameMatrix":
        drawFrameMatrix(svg, defs, chart, c);
        break;
      case "reliability":
        drawReliability(svg, defs, chart, c);
        break;
      case "table":
        drawTableChart(svg, defs, chart, c);
        break;

      case "projection":
        drawProjection(svg, defs, chart, c);
        break;
      case "dendrogram":
        drawDendrogram(svg, defs, chart, c);
        break;
      case "correlation":
        drawCorrelation(svg, defs, chart, c);
        break;
      case "forest":
        drawForest(svg, defs, chart, c);
        break;
      case "parallel":
        drawParallel(svg, defs, chart, c);
        break;
      case "calendar":
        drawCalendar(svg, defs, chart, c);
        break;
      case "map":
        drawMap(svg, defs, chart, c);
        break;
      case "timeline":
        drawTimeline(svg, defs, chart, c);
        break;

      default:
        drawCartesian(svg, chart, c, "bar");
    }
  } catch (error) {
    emptyState(
      svg,
      theme,
      style,
      "这张图暂时画不出来",
      String(error.message || error),
    );
    console.error("[InkLens chart]", type, error);
  }
  try {
    applyPaintFx(svg, chart, theme, style);
  } catch (error) {
    console.error("[InkLens paint]", error);
  }
  setActiveStyle(null);
  return svg;
}

function drawCentralityBars(svg, metrics, theme, style, ctx) {
  const L = {
    x: 170,
    y: 100,
    w: W - 300,
    h: Math.min(H - 180, metrics.length * 30),
  };
  const max = Math.max(...metrics.map((m) => m.degree)) || 1;
  metrics.forEach((m, i) => {
    const y = L.y + i * (L.h / metrics.length);
    svg.appendChild(
      el("rect", {
        x: L.x,
        y,
        width: (m.degree / max) * L.w,
        height: Math.max(8, L.h / metrics.length - 6),
        rx: 3,
        fill: colorAt(theme, style, i),
        opacity: 0.85,
        "data-tip": `${m.id}\n度=${m.degree} 介数=${(m.betweenness || 0).toFixed(3)} 社区=${(m.community ?? 0) + 1}`,
      }),
    );
    text(
      svg,
      L.x - 10,
      y + L.h / metrics.length / 2 + 4,
      String(m.id).slice(0, 16),
      { size: 10.5, fill: theme.muted, anchor: "end" },
    );
    text(
      svg,
      L.x + (m.degree / max) * L.w + 8,
      y + L.h / metrics.length / 2 + 4,
      String(m.degree),
      { size: 10.5, fill: theme.text },
    );
  });
  text(svg, 40, 58, "节点度中心度排序（前 15 位）", {
    size: 11,
    fill: theme.muted,
  });
}

function drawInfluencer(svg, chart, ctx) {
  const { theme, style } = ctx;
  const net = ctx.extra?.network;
  if (!net)
    return emptyState(svg, theme, style, "尚无网络结果", "先运行传播网络分析");
  const pts = net.metrics.slice(0, 40);
  if (!pts.length)
    return emptyState(svg, theme, style, "网络为空", "检查节点定义");
  const maxD = Math.max(...pts.map((p) => p.degree)) || 1;
  const maxB = Math.max(...pts.map((p) => p.betweenness || 0)) || 1;
  const L = { x: 80, y: 100, w: W - 160, h: H - 190 };
  const sx = (v) => L.x + (v / maxD) * L.w;
  const sy = (v) => L.y + L.h - (v / maxB) * L.h;
  svg.appendChild(
    el("line", {
      x1: L.x,
      x2: L.x + L.w,
      y1: L.y + L.h,
      y2: L.y + L.h,
      stroke: theme.axis,
    }),
  );
  svg.appendChild(
    el("line", {
      x1: L.x,
      x2: L.x,
      y1: L.y,
      y2: L.y + L.h,
      stroke: theme.axis,
    }),
  );
  pts.forEach((p, i) => {
    const r =
      6 + (p.weighted / (Math.max(...pts.map((x) => x.weighted)) || 1)) * 16;
    svg.appendChild(
      el("circle", {
        cx: sx(p.degree),
        cy: sy(p.betweenness || 0),
        r,
        fill: colorAt(theme, style, i),
        opacity: 0.65,
        "data-tip": `${p.id}\n度=${p.degree} 介数=${(p.betweenness || 0).toFixed(3)}`,
      }),
    );
    if (i < 8)
      text(
        svg,
        sx(p.degree) + r + 4,
        sy(p.betweenness || 0) + 4,
        String(p.id).slice(0, 10),
        { size: 10, fill: theme.text },
      );
  });
  text(svg, L.x + L.w / 2, H - 30, "度中心度 →", {
    size: 11,
    fill: theme.muted,
    anchor: "middle",
  });
  text(svg, 26, L.y + L.h / 2, "介数中心度 →", {
    size: 11,
    fill: theme.muted,
    anchor: "middle",
    rotate: -90,
  });
  text(svg, 40, 58, "意见领袖气泡图（气泡 = 加权度）", {
    size: 11,
    fill: theme.muted,
  });
}

export function chartWarnings(chart, ctx) {
  const warnings = [];
  const theme = ctx.theme;
  const style = chart.style || {};
  if ((style.fontSize || 14) < 12)
    warnings.push("图表字号小于 12px，投影或印刷时可能难以辨认");
  if ((style.titleSize || 18) < 14) warnings.push("标题字号偏小，建议 ≥ 14px");
  const pal = paletteOf(theme, style);
  if (pal.length > 8)
    warnings.push("配色超过 8 种，建议合并类别或减少颜色数量");
  if (style.colorMode === "value")
    warnings.push("数值渐变在黑白打印时可能丢失区分度，建议保留分类编码或图例");
  const bg = theme.background;
  /* 只检查图上真正用到的颜色：以前固定查前 4 个，2 系列图也会被告知第 3、4 个色偏浅 */
  const seriesCount = chart.mapping?.group
    ? new Set(ctx.records.flatMap((r) => dimValues(r, chart.mapping.group)))
        .size
    : ["pie", "donut", "bar", "hbar", "treemap", "wordcloud"].includes(
          chart.type,
        )
      ? new Set(ctx.records.flatMap((r) => dimValues(r, chart.mapping?.x))).size
      : 1;
  pal.slice(0, Math.max(1, Math.min(4, seriesCount))).forEach((color, i) => {
    if (contrast(color, bg) < 2.2)
      warnings.push(
        `第 ${i + 1} 个系列色与背景对比度偏低（${contrast(color, bg).toFixed(2)}:1）`,
      );
  });
  if (
    style.showLegend !== false &&
    chart.mapping?.group &&
    ["bar", "hbar", "line", "area"].includes(chart.type)
  ) {
    const count = new Set(
      ctx.records.flatMap((r) => dimValues(r, chart.mapping.group)),
    ).size;
    if (count > 8)
      warnings.push("分组数较多，右侧图例可能拥挤，建议合并小类或改用堆叠图");
  }
  if (chart.type === "pie" || chart.type === "donut") {
    const slices = new Set(
      ctx.records.flatMap((r) => dimValues(r, chart.mapping?.x)),
    ).size;
    const cap = Number(chart.options?.topN) || 0;
    if ((cap > 0 ? Math.min(cap, slices) : slices) > 6)
      warnings.push("饼图类别超过 6 类时建议改用条形图，阅读更准确");
  }
  return [...new Set(warnings)];
}

function contrast(a, b) {
  const la = lum(a),
    lb = lum(b);
  const hi = Math.max(la, lb),
    lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}
function lum(c) {
  const [r, g, b] = hex(c);
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function hex(h) {
  if (!h || h[0] !== "#") return [128, 128, 128];
  const s =
    h.length === 4 ? "#" + [...h.slice(1)].map((c) => c + c).join("") : h;
  return [
    parseInt(s.slice(1, 3), 16),
    parseInt(s.slice(3, 5), 16),
    parseInt(s.slice(5, 7), 16),
  ];
}

/* defaults used when a chart type is switched */
export function defaultMapping(type, datasetKind = "literature") {
  const base = {
    x:
      datasetKind === "platform"
        ? "source"
        : datasetKind === "survey"
          ? ""
          : "journal",
    y: "__count__",
    group: "",
    size: "comments",
    label: "title",
  };
  switch (type) {
    case "line":
    case "area":
    case "river":
    case "calendar":
      return { ...base, x: "year", group: "" };
    case "scatter":
      return { ...base, x: "yearNum", y: "likes" };
    case "bubble":
      return { ...base, x: "yearNum", y: "likes", size: "comments" };
    case "box":
    case "violin":
    case "swarm":
    case "ridge":
    case "errorbar":
    case "significance":
      return {
        ...base,
        x: datasetKind === "platform" ? "source" : "journal",
        y: "likes",
      };
    case "radar":
      return { ...base, x: "category", group: "year" };
    case "heatmap":
      return { ...base, x: "category", group: "year" };
    case "crossHeat":
      return { ...base, x: "category", group: "source" };
    case "frameMatrix":
      return { ...base, x: "category", group: "year" };
    case "sankey":
      return { ...base, x: "journal", group: "year" };
    case "likert":
      return { ...base, x: "", y: "" };
    case "table":
      return { ...base, x: "journal", y: "__count__" };
    default:
      return base;
  }
}
