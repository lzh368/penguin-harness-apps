/** InkLens Workbench — application shell, state, and pages. */
import * as an from "./analysis.js";
import * as st from "./stats.js";
import * as imp from "./importers.js";
import { CHART_THEMES, DEFAULT_STYLE, SPEC_SECTIONS } from "./data.js";
import { SPEC_HTML } from "./spec.js";
import { blankDocument } from "./blank.js";
import {
  recommendAnalyses,
  profileSummary,
  profileDataset,
  smartMapping,
} from "./recommend.js";
import {
  parsePlan,
  executePlan,
  describePlan,
  EXAMPLES as NL_EXAMPLES,
} from "./nlplan.js";
import {
  CHART_TYPES,
  renderChart,
  chartWarnings,
  defaultMapping,
  chartType,
} from "./charts.js";
import {
  themeOf,
  categorySeries,
  FIELDS,
  filterRecords,
  paletteOf,
} from "./chart-kit.js";

const PAGES = [
  { id: "dashboard", name: "概览", group: "工作台", icon: "dashboard" },
  { id: "library", name: "数据集", group: "工作台", icon: "library" },
  { id: "analysis", name: "文本分析", group: "工作台", icon: "analysis" },
  { id: "studio", name: "图表工作室", group: "工作台", icon: "chart" },
  { id: "coding", name: "内容分析", group: "分析", icon: "coding" },
  { id: "network", name: "传播网络", group: "分析", icon: "network" },
  { id: "survey", name: "问卷与实验", group: "分析", icon: "survey" },
  { id: "qualitative", name: "质性资料", group: "分析", icon: "qual" },
  { id: "report", name: "报告", group: "方法与材料", icon: "report" },
  { id: "spec", name: "设计规范", group: "方法与材料", icon: "spec" },
];

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (name, cls = "ico") =>
  `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const uid = (p) => `${p}_${Math.random().toString(36).slice(2, 9)}`;
const NOW = () => new Date().toISOString();
const fmtN = (n, d = 0) => {
  if (!Number.isFinite(Number(n))) return "—";
  const v = Number(Number(n).toFixed(d));
  return (v === 0 ? 0 : v).toLocaleString("zh-CN", {
    maximumFractionDigits: d,
  });
};
const pct = (n, d = 1) =>
  Number.isFinite(n) ? (n * 100).toFixed(d) + "%" : "—";
const dateShort = (s) =>
  String(s || "")
    .slice(0, 16)
    .replace("T", " ");
const clone = (v) =>
  typeof structuredClone === "function"
    ? structuredClone(v)
    : JSON.parse(JSON.stringify(v));
const safeId = (s) => String(s).replace(/[^\w-]/g, "_");
const themeByName = (id) =>
  CHART_THEMES.find((t) => t.id === id) ||
  doc?.themes?.find((t) => t.id === id) ||
  CHART_THEMES[0];

let doc = null;
let loadError = null;
let saveTimer = null;
let saving = false;
let savedAt = null;
/* 本地有未保存的改动时，遇到别处更新过就不能直接覆盖 */
let dirty = false;
/* 上一次真正落库的文档快照：内容没变就不要 POST，否则空点两下就把别的标签页点成「过期」 */
let lastSavedJson = null;
function persistKey() {
  if (!doc) return "";
  const { activeChartId, activeDatasetId, ui, ...rest } = doc;
  return JSON.stringify(rest);
}
let paletteOpen = false;
const cache = new Map();
const ui = {
  library: { q: "", year: "", journal: "", sort: "year", page: 0, filters: [] },
  studio: { tab: "data", table: "aggregate", rail: false, railExplicit: false },
  nl: { text: "", dsId: "", plan: null, keys: null, preview: null, error: "" },
  ai: {
    text: "",
    open: false,
    samples: false,
    status: "",
    note: "",
    error: "",
  },
  coding: { coder: "coderA", index: 0, tab: "workspace" },
  network: { kind: "keyword", limit: 26, minPair: 1, intake: null },
  survey: { group: "", metric: "", y: "", xs: [], tab: "desc" },
  qual: { index: 0 },
  report: { charts: [] },
  specSection: "ia",
  paletteIndex: 0,
};

/* ================= boot & persistence ================= */
async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { "content-type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `HTTP ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return data;
}

async function loadState() {
  try {
    const data = await api("../api/state");
    if (data.doc && typeof data.doc === "object") {
      doc = data.doc;
      doc.revision = data.revision ?? 0;
      savedAt = data.savedAt;
    } else {
      // 还没有文档：先显示空文档，等第一次编辑再保存，绝不用空文档覆盖已有数据。
      doc = blankDocument();
      savedAt = null;
    }
    migrate();
    lastSavedJson = persistKey();
    applyTheme();
    applyFont();
  } catch (error) {
    loadError = error;
  }
}

function recommendedMapping(type, ds) {
  if (!ds) return defaultMapping(type, "literature");
  return ds.kind === "table" ||
    ds.kind === "survey" ||
    ds.kind === "qualitative"
    ? smartMapping(ds, type)
    : defaultMapping(type, ds.kind);
}

function migrate() {
  doc.projects ||= [];
  doc.datasets ||= [];
  doc.charts ||= [];
  doc.themes ||= [];
  doc.templates ||= [];
  doc.settings ||= {};
  doc.ui ||= {};
  doc.codings ||= {};
  doc.codingLog ||= [];
  doc.memos ||= [];
  doc.settings.preprocess ||= {
    stopwords: "",
    customTerms: "",
    synonyms: true,
    nounsOnly: false,
    minLen: 2,
  };
  doc.settings.fontScale ||= "large";
  doc.settings.theme ||= "auto";
  doc.settings.chartTheme ||= "journal-blue";
  /* 整套配色：paletteId 是哪张色卡，palette 是它现在的颜色（可能被改过某几个） */
  doc.settings.paletteId ||= doc.settings.chartTheme;
  if (!Array.isArray(doc.settings.palette) || !doc.settings.palette.length) {
    doc.settings.palette = themeByName(doc.settings.paletteId).colors.slice();
  }
  doc.qualCoding ||= {};
  doc.topicNames ||= {};
  doc.reportConfig ||= {
    title: "",
    author: "",
    sections: {
      method: true,
      sample: true,
      results: true,
      limitations: true,
      references: true,
    },
    chartIds: [],
  };
  if (!doc.activeProjectId) doc.activeProjectId = doc.projects[0]?.id;
  if (!doc.activeDatasetId) doc.activeDatasetId = doc.datasets[0]?.id;
  if (!doc.activeChartId) doc.activeChartId = doc.charts[0]?.id;
  if (!doc.codebook)
    doc.codebook = { categories: [], units: "文本/记录", version: 1, note: "" };
  doc.charts.forEach((ch) => {
    ch.style = { ...clone(DEFAULT_STYLE), ...(ch.style || {}) };
    ch.style.axisX = {
      ...clone(DEFAULT_STYLE.axisX),
      ...(ch.style.axisX || {}),
    };
    ch.style.axisY = {
      ...clone(DEFAULT_STYLE.axisY),
      ...(ch.style.axisY || {}),
    };
    ch.mapping ||= recommendedMapping(ch.type, datasetById(ch.datasetId));
    ch.filter ||= { field: "", value: "" };
    ch.options ||= { aggregate: "count", topN: 12, sort: "desc" };
    ch.snapshots ||= [];
    /* 颜色系统 v2：一张图只有一个色板（chart.style.palette = 实际画出来的颜色） */
    if ("paletteMode" in ch.style) {
      delete ch.style.paletteMode;
      delete ch.style.customPalette;
      ch.style.palette = null;
      if (!ch.themeOverride) ch.themeId = doc.settings.paletteId;
    }
    if (!ch.style.singleColor)
      ch.style.singleColor = themeByName(ch.themeId).colors[0];
    const custom = (doc.themes || []).find((t) => t.id === ch.themeId);
    if (custom && !ch.themeOverride) {
      ch.themeOverride = {
        colors: custom.colors,
        background: custom.background,
        text: custom.text,
        muted: custom.muted,
        grid: custom.grid,
        axis: custom.axis,
        font: custom.font,
      };
    }
    if (ch.themeOverride === undefined) ch.themeOverride = null;
    if (!Array.isArray(ch.style.palette) || !ch.style.palette.length) {
      ch.style.palette = doc.settings.palette.slice();
      ch.style.colorOverride = false;
    }
  });
}

/* ---------------- 颜色系统（v2，只有三个概念） ----------------
   1. 整套配色：doc.settings.paletteId + palette，全站共用；
   2. 这张图：chart.style.palette，点色块改某个系列后 colorOverride = true；
   3. 单色图：chart.style.colorMode = "single" + singleColor。
   没有 paletteMode / customPalette，也没有第二套色块行。 */
function appPalette() {
  const id = doc.settings.paletteId || doc.settings.chartTheme;
  const own = doc.settings.palette;
  return (
    Array.isArray(own) && own.length ? own : themeByName(id).colors
  ).slice();
}
function chartPalette(chart) {
  return (
    chart?.style?.palette?.length ? chart.style.palette : appPalette()
  ).slice();
}
function setSeriesColorAt(chart, i, color) {
  if (!chart) return;
  if (chart.locked) {
    toast("样式已锁定，先解锁再改颜色", "warn");
    return;
  }
  const hex = String(color || "").trim();
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return;
  const pal = chartPalette(chart);
  while (pal.length <= i) pal.push(pal[pal.length - 1] || hex);
  pal[i] = hex;
  chart.style.palette = pal;
  chart.style.colorOverride = true;
  if (!chart.style.singleColor) chart.style.singleColor = pal[0];
  chart.updatedAt = NOW();
  pushHistory(chart);
  markDirty();
  renderInspector();
  updateChartStage();
  const labels = chartSeriesLabels(chart);
  toast(`${seriesNameOf(labels, i)} 已换成 ${hex}`);
}
/* 逐系列效果：渐变与透明度，key 为系列序号 */
function seriesFxOf(chart, i) {
  const s = chart?.style || {};
  const fx = s.seriesFx || {};
  return {
    grad: fx[i]?.grad == null ? !!s.gradient : !!fx[i].grad,
    alpha:
      fx[i]?.alpha == null
        ? Number(s.opacity == null ? 0.9 : s.opacity)
        : Number(fx[i].alpha),
  };
}
function writeSeriesFx(chart, i, patch) {
  chart.style.seriesFx ||= {};
  chart.style.seriesFx[i] = { ...(chart.style.seriesFx[i] || {}), ...patch };
}
function chartSeriesLabels(chart) {
  try {
    const ds = datasetById(chart.datasetId) || activeDataset();
    const { series } = categorySeries(
      filterRecords(ds?.records || [], chart),
      chart,
    );
    return series.map((s) => String(s.name || "")).filter(Boolean);
  } catch {
    return [];
  }
}
function seriesNameOf(labels, i) {
  return labels.length > 1 && labels[i] ? labels[i] : `系列 ${i + 1}`;
}
function colorCards(group) {
  const g = (t) => t.group || "";
  if (group === "journal")
    return CHART_THEMES.filter((t) => g(t) === "经典期刊");
  if (group === "dake")
    return CHART_THEMES.filter((t) => g(t).startsWith("大康科研"));
  return CHART_THEMES.filter((t) => g(t).startsWith("我的色卡"));
}

function scheduleSave(immediate = false) {
  setSave("running");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, immediate ? 30 : 700);
}

async function saveNow() {
  if (!doc) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  const snapshot = persistKey();
  /* 没有任何改动就不写盘：读一眼、点一下图签不应该让别的标签页变成「过期」 */
  if (snapshot === lastSavedJson) {
    dirty = false;
    setSave("done");
    return;
  }
  saving = true;
  setSave("running");
  try {
    const res = await api("../api/state", {
      method: "POST",
      body: JSON.stringify({ doc, revision: doc.revision || 0 }),
    });
    doc.revision = res.revision;
    savedAt = res.savedAt;
    dirty = false;
    lastSavedJson = snapshot;
    setSave("done");
  } catch (error) {
    setSave("danger", String(error.message || error).slice(0, 40));
    /* A newer version was saved elsewhere (another tab or device): neither ignore it nor
       overwrite it with this older one. Follow it when nothing changed here; otherwise ask. */
    if (error.status === 409) handleStaleDocument();
  } finally {
    saving = false;
  }
}

/* 文档在别处被更新过：本地无改动就跟上最新，有改动就让用户选 */
let stalePrompting = false;
async function handleStaleDocument() {
  if (stalePrompting) return;
  stalePrompting = true;
  try {
    const data = await api("../api/state");
    const remote = data.doc && typeof data.doc === "object" ? data.doc : null;
    const rev = data.revision ?? 0;
    if (!remote) {
      doc.revision = rev;
      dirty = false;
      setSave("done");
      return;
    }
    if (!dirty) {
      doc = remote;
      doc.revision = rev;
      migrate();
      cache.clear();
      lastSavedJson = persistKey();
      renderShell();
      render();
      setSave("done");
      toast("已同步到别处保存的最新版本");
      return;
    }
    askStaleChoice(remote, rev);
  } catch (error) {
    setSave("danger", "保存冲突");
  } finally {
    stalePrompting = false;
  }
}

function askStaleChoice(remote, rev) {
  const mine = clone(doc);
  openModal({
    title: "这份文档在别处被更新过",
    desc: "另一个标签页或另一台设备已经保存了新版本，你这里的改动还没存进去。",
    body: `<p class="muted" style="font-size:16px;line-height:1.8">载入最新版本会丢掉这页上刚才的改动；用这边的覆盖会把别处保存的内容换成本页的内容。不确定时先载入最新，再重做一次编辑。</p>`,
    footer: `<button class="btn" id="st-load">载入最新版本</button><button class="btn btn-primary" id="st-force">用这边的覆盖</button>`,
    onMount: (d) => {
      d.querySelector("#st-load").onclick = () => {
        doc = remote;
        doc.revision = rev;
        dirty = false;
        migrate();
        cache.clear();
        lastSavedJson = persistKey();
        d.close();
        renderShell();
        render();
        setSave("done");
        toast("已载入最新版本");
      };
      d.querySelector("#st-force").onclick = async () => {
        dirty = true;
        doc = mine;
        doc.revision = rev;
        d.close();
        await saveNow();
      };
    },
  });
}

function setSave(tone, label) {
  const el = $("#save-state");
  if (!el) return;
  el.querySelector(".dot").dataset.tone = tone;
  $("#save-label").textContent =
    label ||
    (tone === "running"
      ? "保存中…"
      : tone === "danger"
        ? "保存失败"
        : "已保存");
}

/* ================= theme / font ================= */
function applyTheme() {
  const pref = doc?.settings.theme || "auto";
  const dark =
    pref === "dark" ||
    (pref === "auto" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const use = $("#theme-icon");
  if (use) use.setAttribute("href", dark ? "#i-sun" : "#i-moon");
  const btn = $("#theme-btn");
  if (btn)
    btn.setAttribute("aria-label", dark ? "切换到浅色模式" : "切换到深色模式");
}
function applyFont() {
  const scale = doc?.settings.fontScale || "large";
  document.documentElement.dataset.fontsize = scale;
  $("#font-label").textContent = { large: "大", medium: "中", small: "小" }[
    scale
  ];
  $("#font-btn").title =
    `字号：${{ large: "大", medium: "中", small: "小" }[scale]}（点击切换）`;
}

/* ================= shell ================= */
function renderShell() {
  const nav = $("#nav");
  nav.innerHTML = [...new Set(PAGES.map((p) => p.group))]
    .map(
      (group) => `
    <div class="nav-label">${esc(group)}</div>
    ${PAGES.filter((p) => p.group === group)
      .map(
        (p) => `
      <button class="nav-item ${doc.ui.page === p.id ? "active" : ""}" data-act="nav" data-page="${p.id}">
        ${icon(p.icon)}<span>${esc(p.name)}</span>
        ${navBadge(p.id)}
      </button>`,
      )
      .join("")}
  `,
    )
    .join("");
  const project =
    doc.projects.find((p) => p.id === doc.activeProjectId) || doc.projects[0];
  $("#project-switch").innerHTML = `
    <button class="project-btn" data-act="switchProject">
      <span class="project-avatar">${esc((project?.name || "新")[0])}</span>
      <span class="project-meta"><strong>${esc(project?.name || "未命名项目")}</strong><span>${projectDatasets().length} 个数据集 · ${projectCharts().length} 张图表</span></span>
      ${icon("chevron-down", "ico-sm")}
    </button>`;
}

function navBadge(page) {
  if (page === "library")
    return `<span class="nav-count">${projectDatasets().reduce((s, d) => s + d.records.length, 0)}</span>`;
  if (page === "studio")
    return `<span class="nav-count">${projectCharts().length}</span>`;
  return "";
}

function renderTopbarMeta() {
  if (savedAt) {
    $("#save-label").textContent = "已保存";
  }
}

/* ================= routing ================= */
function pageFromHash() {
  const id = (location.hash || "").replace(/^#\/?/, "").split("?")[0];
  return PAGES.some((p) => p.id === id) ? id : doc.ui.page || "dashboard";
}

function render() {
  const main = $("#main");
  const inspector = $("#inspector");
  if (!main || !inspector) return;
  if (loading || (!doc && !loadError)) {
    main.innerHTML = skeletonPage();
    inspector.hidden = true;
    if (doc) renderShell();
    return;
  }
  if (loadError || !doc) {
    main.innerHTML = `<div class="page"><div class="empty"><div class="empty-icon">${icon("alert")}</div><h3>无法读取工作台数据</h3><p>${esc(loadError?.message || loadError || "状态为空")}</p><div class="row"><button class="btn" data-act="retryLoad">重试</button></div></div></div>`;
    inspector.hidden = true;
    return;
  }
  const page = pageFromHash();
  if (page !== lastRenderedPage) {
    lastRenderedPage = page;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }
  doc.ui.page = page;
  renderShell();
  main.innerHTML = renderPage();
  const narrow = window.innerWidth <= 900;
  const showInspector =
    page === "studio" &&
    !!activeChart() &&
    ui.studio.rail &&
    (!narrow || ui.studio.railExplicit);
  document
    .querySelector(".app-shell")
    .classList.toggle("has-inspector", showInspector);
  if (showInspector) {
    inspector.hidden = false;
    renderInspector();
  } else {
    inspector.hidden = true;
    inspector.innerHTML = "";
  }
  afterRender();
}

function renderPage() {
  switch (pageFromHash()) {
    case "library":
      return renderLibrary();
    case "analysis":
      return renderAnalysis();
    case "studio":
      return renderStudio();
    case "coding":
      return renderCoding();
    case "network":
      return renderNetwork();
    case "survey":
      return renderSurvey();
    case "qualitative":
      return renderQualitative();
    case "report":
      return renderReport();
    case "spec":
      return renderSpec();
    default:
      return renderDashboard();
  }
}

function afterRender() {
  if (pageFromHash() === "dashboard") {
    drawHeroViz(heroVizType());
    heroCountUp();
  }
  if (pageFromHash() === "studio") {
    const host = $("#chart-stage");
    if (host && activeChart()) {
      try {
        renderChart(host, activeChart(), chartContext(activeChart()));
      } catch (e) {
        host.innerHTML = `<div class="chart-empty">${esc(e.message)}</div>`;
      }
    }
  }
  if (pageFromHash() === "report") mountReportCharts();
  if (pageFromHash() === "network") mountNetworkChart();
  const stage = $("#studio-stage");
  if (stage) stage.addEventListener("scroll", () => {}, { passive: true });
}

function skeletonPage() {
  return `<div class="page"><div class="hero"><div class="hero-eyebrow">INKLENS</div><h1>正在打开墨析工作台…</h1><p class="hero-sub">读取本机项目数据与图表配置。</p></div>
  <div class="grid grid-3" style="margin-top:20px">${[0, 1, 2].map(() => `<div class="card"><div class="meter"><span style="width:40%"></span></div><p class="muted small" style="margin-top:14px">加载中…</p></div>`).join("")}</div></div>`;
}

/* ================= data access ================= */
function datasetById(id) {
  return doc.datasets.find((d) => d.id === id);
}
function activeDataset() {
  const own = doc.datasets.find(
    (d) => d.id === doc.activeDatasetId && d.projectId === doc.activeProjectId,
  );
  return own || projectDatasets()[0];
}
function activeChart() {
  const ids = new Set(projectDatasets().map((d) => d.id));
  return (
    doc.charts.find(
      (c) => c.id === doc.activeChartId && ids.has(c.datasetId),
    ) || doc.charts.find((c) => ids.has(c.datasetId))
  );
}
function activeProject() {
  return (
    doc.projects.find((p) => p.id === doc.activeProjectId) || doc.projects[0]
  );
}
function projectDatasets() {
  return doc.datasets.filter((d) => d.projectId === doc.activeProjectId);
}
function projectCharts() {
  return doc.charts.filter(
    (c) => datasetById(c.datasetId)?.projectId === doc.activeProjectId,
  );
}
function otherProjectsWithData() {
  return doc.projects.filter(
    (p) =>
      p.id !== doc.activeProjectId &&
      doc.datasets.some(
        (d) => d.projectId === p.id && (d.records || []).length,
      ),
  );
}

function otherProjectsHint() {
  const others = otherProjectsWithData();
  if (!others.length) return "";
  return `<div class="notice" style="margin-top:16px">${icon("library")}<div><strong>当前项目还没有数据</strong>，这些项目里有，点一下就能切过去：
    <div class="row wrap" style="margin-top:8px">${others
      .map((p) => {
        const n = doc.datasets
          .filter((d) => d.projectId === p.id)
          .reduce((s, d) => s + d.records.length, 0);
        return `<button class="btn btn-sm" data-act="useProject" data-id="${p.id}">${esc(p.name)} · ${n} 条</button>`;
      })
      .join("")}</div></div></div>`;
}

function textOf(r) {
  return [r.title, r.abstract, r.text].filter(Boolean).join("。");
}
function preprocessOptions() {
  const p = doc.settings.preprocess || {};
  return {
    customTerms: String(p.customTerms || "")
      .split(/[\s,，;；、\n]+/)
      .filter(Boolean),
    minLen: Number(p.minLen) || 2,
    nounsOnly: !!p.nounsOnly,
    synonyms: p.synonyms !== false,
  };
}

/* 突现词要按时间切片：有年份用年份，没有就用轮次这类有序数字列 */
function burstTimeKey(ds) {
  const recs = ds.records || [];
  if (!recs.length) return null;
  const numeric = (k) =>
    recs.filter(
      (r) => String(r[k] ?? "").trim() !== "" && Number.isFinite(Number(r[k])),
    ).length >=
    recs.length * 0.6;
  if (numeric("year")) return "year";
  for (const k of Object.keys(recs[0])) {
    if (k === "id" || !/轮次|年份|时间|年度|期次|阶段/.test(k) || !numeric(k))
      continue;
    const vals = new Set(recs.map((r) => Number(r[k])));
    if (vals.size >= 3 && vals.size <= 12) return k;
  }
  return null;
}

function analyticsFor(ds) {
  if (!ds)
    return {
      docs: [],
      freq: { all: [], rows: [] },
      cooc: { terms: [], matrix: [] },
      burst: { rows: [] },
      sentiments: new Map(),
    };
  const key = `${ds.id}:${ds._ver || 0}:${JSON.stringify(doc.settings.preprocess || {})}`;
  if (cache.has(key)) return cache.get(key);
  const options = preprocessOptions();
  const recs = corpusRecords(ds);
  const docs = an.corpusTokens(recs, options);
  const freq = an.wordFrequency(docs, 120);
  const cooc = an.cooccurrence(docs, 30, 1);
  const timeKey = burstTimeKey(ds);
  const burst = an.burstTerms(docs, 18, timeKey || "year");
  const sentiments = new Map();
  ds.records.forEach((r, i) => {
    const s = an.sentiment(textOf(recs[i] || r));
    sentiments.set(r.id, s);
    if (!r.sentimentLabel || r._sentVer !== (ds._ver || 0)) {
      r.sentimentLabel = s.label;
      r._sentVer = ds._ver || 0;
    }
  });
  const result = { docs, freq, cooc, burst, sentiments };
  cache.set(key, result);
  return result;
}

function ldaFor(ds, topics = 6) {
  const key = `lda:${ds.id}:${ds._ver || 0}:${topics}:${JSON.stringify(doc.settings.preprocess || {})}`;
  if (cache.has(key)) return cache.get(key);
  const a = analyticsFor(ds);
  const res = an.lda(a.docs, { topics });
  if (!res.error) {
    res.topics.forEach((t, k) => {
      const custom = doc.topicNames?.[ds.id]?.[k];
      if (custom) t.name = custom;
    });
  }
  cache.set(key, res);
  return res;
}

function projectFor(ds) {
  const key = `pca:${ds.id}:${ds._ver || 0}`;
  if (!cache.has(key))
    cache.set(key, an.pcaProjection(analyticsFor(ds).docs, 40));
  return cache.get(key);
}
function dendroFor(ds) {
  const key = `hier:${ds.id}:${ds._ver || 0}`;
  if (!cache.has(key))
    cache.set(key, an.hierarchical(analyticsFor(ds).docs, 30));
  return cache.get(key);
}
function networkFor(ds, kind, opts = {}) {
  // 图表里的参数优先；「传播网络」页没有图表参数时用页面上的设置
  const limit = Math.max(4, Number(opts.topN) || ui.network.limit);
  const minPair = Math.max(1, Number(opts.minPair) || ui.network.minPair);
  const key = `net:${ds.id}:${ds._ver || 0}:${kind}:${limit}:${minPair}`;
  if (!cache.has(key)) {
    let records = ds?.records || [];
    let mode = kind;
    if (
      kind === "keyword" &&
      !records.some((r) => (r.keywords || []).length) &&
      wideTextColumns(ds).length
    ) {
      records = corpusRecords(ds);
      mode = "cooccurrence-text";
    }
    cache.set(key, {
      ...an.networkFrom(records, mode, { limit, minPair }),
      kind,
      textMode: mode === "cooccurrence-text",
    });
  }
  return cache.get(key);
}

/* ================= 宽表文本列：让任意 Excel 也能做文本分析与共现 ================= */
function wideTextColumns(ds) {
  if (!ds?.records?.length || !wideDataset(ds)) return [];
  const cols = Object.keys(ds.records[0] || {}).filter(
    (c) =>
      !c.startsWith("_") &&
      !["id", "importedAt", "demo", "工作表", "来源数据集"].includes(c),
  );
  return cols.filter((c) => {
    const vals = ds.records
      .map((r) => cellText(r[c]))
      .filter((v) => v && v !== "—");
    if (vals.length < Math.max(1, Math.ceil(ds.records.length * 0.5)))
      return false;
    const long = vals.filter((v) => v.length >= 10).length;
    return long / vals.length >= 0.5 && new Set(vals).size > 1;
  });
}

function corpusRecords(ds) {
  const cols = wideTextColumns(ds);
  if (!cols.length) return ds.records;
  return ds.records.map((r) => {
    const extra = cols
      .map((c) => cellText(r[c]))
      .filter((v) => v && v !== "—")
      .join("。");
    if (!extra) return r;
    return { ...r, text: [r.text, extra].filter(Boolean).join("。") };
  });
}

function fieldsFor(ds) {
  if (!ds) return FIELDS;
  if (!wideDataset(ds)) return FIELDS;
  const hasData = (c) =>
    ds.records.some((r) => {
      const v = r[c];
      if (v === "" || v === null || v === undefined) return false;
      return !(Array.isArray(v) && !v.length);
    });
  const cols = Object.keys(ds.records[0] || {}).filter((c) => {
    if (
      c.startsWith("_") ||
      ["id", "importedAt", "demo"].includes(c) ||
      !hasData(c)
    )
      return false;
    if (c === "title" && (ds.kind === "table" || ds.kind === "survey"))
      return false;
    if (
      ["reposts", "comments", "likes"].includes(c) &&
      !ds.records.some((r) => Number(r[c]))
    )
      return false;
    return true;
  });
  return [
    { key: "__count__", label: "记录数量", type: "num" },
    ...cols.map((c) => {
      const nums = ds.records.map((r) => Number(r[c])).filter(Number.isFinite);
      const texts = ds.records
        .map((r) => String(r[c] ?? ""))
        .filter((v) => v !== "");
      const type =
        nums.length > ds.records.length * 0.7
          ? "num"
          : texts.some((v) => v.length >= 60)
            ? "text"
            : "dim";
      return { key: c, label: c, type };
    }),
  ];
}

function chartContext(chart) {
  const ds = datasetById(chart.datasetId) || activeDataset();
  const theme = themeOf(chart);
  const a =
    ds?.kind === "survey"
      ? {
          docs: [],
          freq: { all: [], rows: [] },
          cooc: { terms: [], matrix: [] },
          burst: { rows: [] },
          sentiments: new Map(),
        }
      : analyticsFor(ds);
  return {
    /* 图的筛选在这里生效：以前只有柱状/折线自己过滤，网络、热力图、词云吃的都是全表 */
    records: filterRecords(ds?.records || [], chart),
    dataset: ds,
    theme,
    style: chart.style,
    analytics: a,
    extra: extrasFor(chart, ds),
    geo: doc.geo,
  };
}

function extrasFor(chart, ds) {
  const extra = {};
  const type = chart.type;
  if (["reliability"].includes(type)) extra.reliability = codingStats();
  if (type === "forest") extra.regression = ui.survey.regression || null;
  if (type === "likert") Object.assign(extra, surveyLikert(ds));
  if (type === "errorbar" || type === "significance")
    extra.groupMeans = surveyGroupMeans(ds);
  if (type === "projection") extra.projection = projectFor(ds);
  if (type === "dendrogram") extra.hierarchical = dendroFor(ds);
  if (type === "river") extra.lda = ldaFor(ds, 5);
  if (
    [
      "network",
      "accountNetwork",
      "bipartite",
      "community",
      "path",
      "centrality",
      "influencer",
    ].includes(type)
  ) {
    const kind =
      chart.options?.networkKind ||
      (ds?.kind === "platform" ? "account" : "keyword");
    extra.network = networkFor(ds, kind, chart.options || {});
  }
  return extra;
}

function recommendationCards(ds, limit = 3, withHead = false) {
  if (!ds) return "";
  const recs = recommendAnalyses(ds).slice(0, limit);
  if (!recs.length) return "";
  const body = `<div class="rec-grid">${recs
    .map(
      (r, i) => `
    <button class="rec-card" data-act="useRecommendation" data-index="${i}" data-ds="${ds.id}">
      <span class="rec-type">${esc(chartType(r.type).name)}</span>
      <strong>${esc(r.name)}</strong>
      <span class="rec-reason">${esc(r.reason)}</span>
      <span class="rec-go">生成 →</span>
    </button>`,
    )
    .join("")}</div>`;
  if (!withHead) return body;
  return `<div class="card rec-panel">
    <div class="row-between" style="align-items:flex-start;gap:16px;flex-wrap:wrap">
      <div><div class="card-title" style="font-size:17px">基于「${esc(ds.name)}」的推荐分析</div><div class="card-desc">${esc(profileSummary(ds))}</div></div>
      <span class="badge neutral">${icon("spark", "ico-sm")}自动识别</span>
    </div>
    ${body}
  </div>`;
}

function recommendationChips(ds, limit = 3) {
  if (!ds) return "";
  const recs = recommendAnalyses(ds).slice(0, limit);
  if (!recs.length) return "";
  return `<div class="rec-chips">
    <span class="rec-chips-label">${icon("spark", "ico-sm")}推荐</span>
    ${recs.map((r, i) => `<button class="rec-chip" data-act="useRecommendation" data-index="${i}" data-ds="${ds.id}" title="${esc(r.reason)}"><b>${esc(r.name)}</b><span>${esc(chartType(r.type).name)}</span></button>`).join("")}
  </div>`;
}

function openRecommendationsModal(ds = activeDataset()) {
  if (!ds || !(ds.records || []).length) return;
  const p = profileDataset(ds);
  const cols = p.columns
    .slice(0, 8)
    .map(
      (c) =>
        `<tr><td>${esc(c.label)}</td><td><span class="badge neutral">${c.type === "num" ? "数值" : c.type === "time" ? "时间" : c.type === "text" ? "文本" : "分类"}</span></td><td class="tiny faint">${esc(c.sample)}</td></tr>`,
    )
    .join("");
  openModal({
    title: "数据已识别",
    desc: "下面的分析建议由你导入的列自动生成，不会套用任何示例论文。",
    wide: true,
    body: `<div class="notice">${icon("check")}<div><strong>${esc(ds.name)}</strong><div class="tiny faint">${esc(profileSummary(ds))}</div></div></div>
      <div class="table-wrap" style="margin-top:12px;max-height:220px"><table class="mapping-table"><thead><tr><th>列名</th><th>类型</th><th>示例</th></tr></thead><tbody>${cols}</tbody></table></div>
      ${recommendationCards(ds, 4)}`,
    footer: `<button class="btn" data-act="closeModal">稍后</button><button class="btn btn-primary" data-act="nav" data-page="studio">进入图表工作室</button>`,
  });
}

/* ================= dashboard ================= */
/* ---------- 首页 ---------- */
/* 首屏那张「实时预览」用当前数据集的真实数字：一个分类列 + 一个数值列，取前 6 项 */
function heroSeries() {
  const ds = activeDataset();
  const recs = (ds && ds.records) || [];
  if (!recs.length) return { data: [], source: "" };
  const skip = new Set([
    "id",
    "importedAt",
    "demo",
    "sentimentLabel",
    "_sentVer",
    "工作表",
  ]);
  const keys = Object.keys(recs[0] || {}).filter(
    (k) => !skip.has(k) && !k.startsWith("_"),
  );
  const isNum = (k) => {
    const vals = recs
      .map((r) => r[k])
      .filter((v) => String(v ?? "").trim() !== "");
    return (
      vals.length >= 2 &&
      vals.every((v) => Number.isFinite(Number(v))) &&
      new Set(vals.map(Number)).size > 1
    );
  };
  const numeric = keys.find(isNum);
  const cat = keys.find(
    (k) => k !== numeric && recs.some((r) => String(r[k] ?? "").trim() !== ""),
  );
  const rows = new Map();
  recs.forEach((r) => {
    const label = cat ? String(r[cat] ?? "").trim() : "全部";
    if (!label) return;
    const v = numeric ? Number(r[numeric]) : 1;
    rows.set(label, (rows.get(label) || 0) + (Number.isFinite(v) ? v : 1));
  });
  const data = [...rows.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
  return { data, source: ds.name, numeric, cat };
}

function heroVizType() {
  return (ui.dash && ui.dash.viz) || "bar";
}

function drawHeroViz(type = heroVizType()) {
  const host = $("#hero-viz-host");
  if (!host) return;
  const { data, source } = heroSeries();
  if (!data.length) {
    host.innerHTML =
      '<div class="viz-empty"><b>还没有数据</b><span>导入一份 Excel，这里立刻长出你自己的图</span></div>';
    return;
  }
  const pal = (
    Array.isArray(doc.settings.palette) && doc.settings.palette.length
      ? doc.settings.palette
      : themeByName(doc.settings.paletteId).colors
  ).slice();
  const W = 448,
    H = 252,
    L = 10,
    R = 10,
    T = 32,
    B = 48;
  const innerW = W - L - R,
    innerH = H - T - B;
  const max = Math.max(...data.map((d) => d.value)) || 1;
  const short = (t) => (t.length > 6 ? t.slice(0, 6) + "…" : t);
  const color = (i) => pal[i % pal.length];
  const baseline =
    '<line x1="' +
    L +
    '" y1="' +
    (T + innerH) +
    '" x2="' +
    (W - R) +
    '" y2="' +
    (T + innerH) +
    '" stroke="var(--line-3)" stroke-width="1"/>';
  let defs = "",
    body = "",
    legend = "";

  const labelAt = (x, y, text) =>
    '<text class="hv-label" x="' +
    x.toFixed(1) +
    '" y="' +
    y.toFixed(1) +
    '" text-anchor="middle">' +
    esc(short(text)) +
    "</text>";
  const valueAt = (x, y, v, i) =>
    '<text class="hv-val" style="animation-delay:' +
    (120 + i * 70) +
    'ms" x="' +
    x.toFixed(1) +
    '" y="' +
    y.toFixed(1) +
    '" text-anchor="middle">' +
    fmtN(v) +
    "</text>";

  if (type === "line") {
    const pad = 14;
    const step =
      data.length > 1 ? (innerW - pad * 2) / (data.length - 1) : innerW;
    const pts = data.map((d, i) => [
      L + pad + i * step,
      T + innerH - (d.value / max) * innerH * 0.86,
    ]);
    const d = pts
      .map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1))
      .join(" ");
    defs =
      '<linearGradient id="hv-fill" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' +
      color(0) +
      '" stop-opacity=".3"/>' +
      '<stop offset="1" stop-color="' +
      color(0) +
      '" stop-opacity="0"/></linearGradient>';
    body =
      baseline +
      '<path d="' +
      d +
      " L" +
      pts[pts.length - 1][0] +
      "," +
      (T + innerH) +
      " L" +
      pts[0][0] +
      "," +
      (T + innerH) +
      ' Z" fill="url(#hv-fill)"/>' +
      '<path class="hv-line" d="' +
      d +
      '" fill="none" stroke="' +
      color(0) +
      '" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      pts
        .map(
          (p, i) =>
            '<circle class="hv-dot" style="animation-delay:' +
            (240 + i * 70) +
            'ms" cx="' +
            p[0].toFixed(1) +
            '" cy="' +
            p[1].toFixed(1) +
            '" r="5" fill="#fff" stroke="' +
            color(0) +
            '" stroke-width="3"><title>' +
            esc(data[i].label) +
            "：" +
            fmtN(data[i].value) +
            "</title></circle>" +
            valueAt(p[0], p[1] - 15, data[i].value, i),
        )
        .join("") +
      pts.map((p, i) => labelAt(p[0], H - 14, data[i].label)).join("");
  } else if (type === "donut") {
    const total = data.reduce((n, d) => n + d.value, 0) || 1;
    const cx = W / 2,
      cy = T + innerH / 2,
      r = Math.min(innerH, 150) / 2 + 20,
      sw = 32;
    let acc = -Math.PI / 2;
    body =
      data
        .map((d, i) => {
          const a0 = acc,
            a1 = acc + (d.value / total) * Math.PI * 2;
          acc = a1;
          const big = a1 - a0 > Math.PI ? 1 : 0;
          const x0 = cx + r * Math.cos(a0),
            y0 = cy + r * Math.sin(a0);
          const x1 = cx + r * Math.cos(a1),
            y1 = cy + r * Math.sin(a1);
          return (
            '<path class="hv-arc" style="animation-delay:' +
            i * 90 +
            'ms" d="M' +
            x0.toFixed(1) +
            "," +
            y0.toFixed(1) +
            " A" +
            r +
            "," +
            r +
            " 0 " +
            big +
            " 1 " +
            x1.toFixed(1) +
            "," +
            y1.toFixed(1) +
            '" fill="none" stroke="' +
            color(i) +
            '" stroke-width="' +
            sw +
            '"><title>' +
            esc(d.label) +
            "：" +
            fmtN(d.value) +
            "</title></path>"
          );
        })
        .join("") +
      '<text class="hv-center" x="' +
      cx +
      '" y="' +
      (cy + 2) +
      '" text-anchor="middle">' +
      fmtN(total) +
      "</text>" +
      '<text class="hv-center-sub" x="' +
      cx +
      '" y="' +
      (cy + 26) +
      '" text-anchor="middle">合计</text>';
    const slot = innerW / data.length;
    legend = data
      .map((d, i) => {
        const x = L + i * slot + slot / 2;
        return (
          '<rect class="hv-legend" x="' +
          (x - 5).toFixed(1) +
          '" y="' +
          (H - 30) +
          '" width="10" height="10" rx="3" fill="' +
          color(i) +
          '"/>' +
          labelAt(x, H - 10, d.label)
        );
      })
      .join("");
  } else {
    const slot = innerW / data.length;
    const bw = Math.min(54, slot - 20);
    data.forEach((d, i) => {
      const h = Math.max(8, (d.value / max) * innerH * 0.88);
      const x = L + i * slot + (slot - bw) / 2;
      const y = T + innerH - h;
      defs +=
        '<linearGradient id="hvg' +
        i +
        '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' +
        color(i) +
        '"/><stop offset="1" stop-color="' +
        color(i) +
        '" stop-opacity=".55"/></linearGradient>';
      body +=
        '<g class="hv-bar" style="animation-delay:' +
        i * 70 +
        'ms"><rect x="' +
        x.toFixed(1) +
        '" y="' +
        y.toFixed(1) +
        '" width="' +
        bw +
        '" height="' +
        h.toFixed(1) +
        '" rx="10" fill="url(#hvg' +
        i +
        ')"><title>' +
        esc(d.label) +
        "：" +
        fmtN(d.value) +
        "</title></rect></g>" +
        valueAt(x + bw / 2, y - 12, d.value, i) +
        labelAt(x + bw / 2, H - 14, d.label);
    });
    body = baseline + body;
  }

  host.innerHTML =
    '<svg viewBox="0 0 ' +
    W +
    " " +
    H +
    '" role="img" aria-label="数据预览：' +
    esc(source) +
    '">' +
    (defs ? "<defs>" + defs + "</defs>" : "") +
    body +
    legend +
    "</svg>";
}

/* 首页数字从 0 数到真实值，只在进入首页时跑一次 */
let heroCountTimer = null;
function heroCountUp() {
  clearInterval(heroCountTimer);
  const els = [...document.querySelectorAll("[data-count]")];
  if (!els.length) return;
  const from = els.map((el) => ({
    el,
    to: Number(el.getAttribute("data-count")) || 0,
  }));
  let step = 0;
  heroCountTimer = setInterval(() => {
    step += 1;
    const k = Math.min(1, step / 18);
    const ease = 1 - Math.pow(1 - k, 3);
    from.forEach((item) => {
      const v = item.to * ease;
      item.el.textContent =
        item.to >= 100
          ? fmtN(Math.round(v))
          : Number.isInteger(item.to)
            ? String(Math.round(v))
            : v.toFixed(2);
    });
    if (k >= 1) clearInterval(heroCountTimer);
  }, 34);
}

/* 首页 → 最近图表：把真图缩成缩略图 */
function chartThumb(chart) {
  try {
    return chartSvgMarkup(chart);
  } catch (error) {
    return "";
  }
}

function heroFeatureCards() {
  return [
    {
      act: 'data-act="openImport"',
      art: "import",
      title: "导入任意表格",
      text: "Excel 多工作表、CSV、知网导出、PDF 一次读进来，列自动认，乱码与通栏标题也处理好了。",
    },
    {
      act: 'data-act="nav" data-page="studio"',
      art: "chart",
      title: "图表工作室",
      text: "50+ 科研图型、多套配色，图下自动配三线表，导出 SVG / PNG / HTML / PDF。",
    },
    {
      act: 'data-act="openIntent"',
      art: "ai",
      title: "AI · 一句话出图",
      text: "「按模型分组画百分比堆叠图」——内嵌在本项目的 Agent 里把话变成图，数字仍由你自己算。",
    },
  ]
    .map(
      (f) => `<button class="feat" ${f.act}>
      <span class="feat-art art-${f.art}" aria-hidden="true">${featArt(f.art)}</span>
      <h3>${f.title}</h3>
      <p>${f.text}</p>
      <span class="feat-go">试一试 →</span>
    </button>`,
    )
    .join("");
}

function featArt(kind) {
  if (kind === "import") {
    return '<svg viewBox="0 0 120 76" aria-hidden="true"><rect x="8" y="10" width="46" height="56" rx="7" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M16 24h30M16 33h30M16 42h18" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".45"/><path d="M70 38h26m0 0-7-7m7 7-7 7" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><rect x="100" y="18" width="14" height="40" rx="4" fill="currentColor" opacity=".18"/></svg>';
  }
  if (kind === "chart") {
    return '<svg viewBox="0 0 120 76" aria-hidden="true"><rect x="10" y="46" width="16" height="20" rx="4" fill="currentColor" opacity=".32"/><rect x="32" y="34" width="16" height="32" rx="4" fill="currentColor" opacity=".55"/><rect x="54" y="22" width="16" height="44" rx="4" fill="currentColor" opacity=".8"/><rect x="76" y="30" width="16" height="36" rx="4" fill="currentColor" opacity=".45"/><path d="M12 40c14-4 20-16 32-16s22 10 34-8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".7"/></svg>';
  }
  return '<svg viewBox="0 0 120 76" aria-hidden="true"><path d="M60 10l6 16 17 2-13 12 3 17-13-9-13 9 3-17-13-12 17-2 6-16Z" fill="currentColor" opacity=".2"/><path d="M24 54c14 8 44 12 72 2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".55"/><circle cx="30" cy="30" r="4" fill="currentColor" opacity=".7"/><circle cx="92" cy="24" r="3" fill="currentColor" opacity=".5"/></svg>';
}

function renderDashboard() {
  const datasets = projectDatasets();
  const records = datasets.flatMap((d) => d.records);
  const lit = datasets.filter((d) => d.kind === "literature");
  const reliability = codingStats();
  const selected = lit[0] || activeDataset();
  const recent = [...doc.charts]
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, 3);
  const hasData = records.length > 0;
  const vizHost = '<div class="viz-body" id="hero-viz-host"></div>';
  const hero = `<section class="hero2">
      <div class="hero2-copy">
        <span class="eyebrow-chip"><i class="pulse"></i>文科科研 · 从数据到图表</span>
        <h1>把一张 Excel<br /><em>变成说得清的图</em></h1>
        <p class="hero2-lede">导入表格就自动认列、推荐图型；图下自动配三线表；一句话就能让它出图。数据只留在本机。</p>
        <div class="hero2-actions">
          <button class="btn btn-primary btn-lg" data-act="openImport">${icon("import")}导入数据</button>
          <button class="btn btn-lg" data-act="${hasData ? "nav" : "openImport"}" data-page="studio">${icon("chart")}打开图表工作室</button>
          <button class="btn btn-lg btn-ai" data-act="openIntent">${icon("spark")}AI 一句话出图</button>
        </div>
        <div class="hero2-stats">
          <div class="hs"><b data-count="${records.length}">${fmtN(records.length)}</b><span>条记录</span></div>
          <div class="hs"><b data-count="${datasets.length}">${datasets.length}</b><span>个数据集</span></div>
          <div class="hs"><b data-count="${doc.charts.length}">${doc.charts.length}</b><span>张图表</span></div>
          <div class="hs"><b${Number.isFinite(reliability.alpha) ? ` data-count="${reliability.alpha.toFixed(2)}"` : ""}>${Number.isFinite(reliability.alpha) ? reliability.alpha.toFixed(2) : "—"}</b><span>编码信度 α</span></div>
        </div>
      </div>
      <div class="hero2-stage">
        <figure class="viz">
          <div class="viz-top">
            <span class="viz-label">实时预览 · 你的数据</span>
            <div class="viz-tabs">${["bar", "line", "donut"].map((t, i) => `<button class="${heroVizType() === t ? "on" : ""}" data-act="heroVizType" data-type="${t}">${["条形", "折线", "环形"][i]}</button>`).join("")}</div>
          </div>
          ${vizHost}
          <figcaption>
            <span class="viz-cap">${hasData ? `取自「${esc(activeDataset()?.name || "")}」 · 悬停看数值` : "导入数据后，这里就是你的图"}</span>
            <span class="viz-badge">${icon("spark", "ico-sm")}AI 一句话出图</span>
          </figcaption>
        </figure>
      </div>
    </section>`;

  const gallery = recent.length
    ? `<div class="section">
      <div class="section-head"><h2>最近做的图</h2><button class="btn btn-sm" data-act="nav" data-page="studio">全部图表</button></div>
      <div class="gallery">
        ${recent
          .map(
            (c) => `<button class="shot" data-act="openChart" data-id="${c.id}">
          <span class="shot-art">${chartThumb(c)}</span>
          <span class="shot-meta"><b>${esc(c.name)}</b><span>${esc(chartType(c.type).name)} · ${esc(themeByName(c.themeId).name)}</span></span>
        </button>`,
          )
          .join("")}
      </div>
    </div>`
    : "";

  return `<div class="page">
    ${hero}
    ${otherProjectsHint()}
    <div class="section feature-grid">${heroFeatureCards()}</div>
    ${gallery}
    <div class="section">
      <div class="section-head"><h2>研究闭环</h2><span>每一步都留下数据与参数</span></div>
      <div class="pipeline">
        ${[
          ["01", "导入", "Excel / CSV / PDF", hasData],
          ["02", "清洗", "去重 · 分词", hasData],
          [
            "03",
            "编码",
            "编码本 · 信度",
            Object.keys(doc.codings || {}).length > 0,
          ],
          ["04", "分析", "词频 · 共现 · 主题", fsDone(selected)],
          ["05", "成图", "可编辑 · 可导出", doc.charts.length > 0],
          ["06", "成文", "三线表 · 报告", !!doc.reportConfig?.generatedAt],
        ]
          .map(
            ([n, t, d, done]) => `
          <div class="pipe-step ${done ? "done" : ""}"><span class="pn">${done ? "✓" : n}</span><b>${t}</b><span>${d}</span></div>`,
          )
          .join("")}
      </div>
    </div>
    <div class="section grid grid-2">
      <div class="card pad-lg">
        <div class="card-head"><div><div class="card-title" style="font-size:20px">编码信度</div><div class="card-desc">双人编码完成后自动计算</div></div><span class="badge ${reliability.alpha >= 0.8 ? "green" : "gold"}">${Number.isFinite(reliability.alpha) ? (reliability.alpha >= 0.8 ? "可接受" : "待改进") : "未编码"}</span></div>
        <div class="stat-line big"><span>Krippendorff's α</span><span class="v">${Number.isFinite(reliability.alpha) ? reliability.alpha.toFixed(3) : "—"}</span></div>
        <div class="stat-line big"><span>Holsti 一致率</span><span class="v">${Number.isFinite(reliability.holsti) ? reliability.holsti.toFixed(3) : "—"}</span></div>
        <div class="stat-line big"><span>已双编单元</span><span class="v">${reliability.units} / ${reliability.total}</span></div>
        <button class="btn" style="margin-top:14px" data-act="nav" data-page="coding">${icon("coding")}进入内容分析</button>
      </div>
      <div class="card pad-lg">
        <div class="card-head"><div><div class="card-title" style="font-size:20px">数据在你手里</div><div class="card-desc">不抓全文、不绕登录；访谈与编码只存本机</div></div><span class="badge green">${icon("lock", "ico-sm")}本地处理</span></div>
        <div class="stat-line big"><span>当前项目</span><span class="v">${esc(activeProject()?.name || "—")}</span></div>
        <div class="stat-line big"><span>数据集</span><span class="v">${datasets.length} 个 · ${fmtN(records.length)} 条</span></div>
        <div class="stat-line big"><span>图表</span><span class="v">${doc.charts.length} 张</span></div>
        <button class="btn" style="margin-top:14px" data-act="nav" data-page="report">${icon("report")}生成报告</button>
      </div>
    </div>
  </div>`;
}

function fsDone(ds) {
  if (!ds) return false;
  return ds._analyzed || doc.charts.some((c) => c.datasetId === ds.id);
}

/* ================= library ================= */
const FILTER_OPS = [
  ["eq", "等于"],
  ["neq", "不等于"],
  ["contains", "包含"],
  ["empty", "为空"],
  ["notempty", "不为空"],
];

function filterableFields(ds) {
  if (!ds) return [];
  if (!wideDataset(ds))
    return fieldsFor(ds)
      .filter((f) => f.key !== "__count__")
      .map((f) => ({ key: f.key, label: f.label }));
  return profileDataset(ds).columns.map((c) => ({
    key: c.key,
    label: c.label || c.key,
  }));
}

function cellString(record, key) {
  const v = record?.[key];
  if (Array.isArray(v)) return v.map(String).join("、");
  return v === null || v === undefined ? "" : String(v);
}

function distinctValues(ds, key, limit = 60) {
  const seen = new Set();
  (ds?.records || []).forEach((r) =>
    cellString(r, key)
      .split("、")
      .forEach((v) => {
        const t = v.trim();
        if (t) seen.add(t);
      }),
  );
  return [...seen].slice(0, limit);
}

function rowMatchesFilter(record, f) {
  if (!f || !f.field) return true;
  const raw = cellString(record, f.field);
  const hay = raw.toLowerCase();
  const needle = String(f.value ?? "")
    .trim()
    .toLowerCase();
  switch (f.op || "eq") {
    case "empty":
      return raw.trim() === "";
    case "notempty":
      return raw.trim() !== "";
    case "neq":
      return hay !== needle;
    case "contains":
      return !needle || hay.includes(needle);
    default:
      return hay === needle;
  }
}

function filterOpName(op) {
  const hit = FILTER_OPS.find(([k]) => k === (op || "eq"));
  return hit ? hit[1] : "等于";
}

function filterChipText(f, ds) {
  const name = fieldLabelFor(f.field, ds);
  if (f.op === "empty" || f.op === "notempty")
    return `${name} ${filterOpName(f.op)}`;
  return `${name} ${filterOpName(f.op)} ${String(f.value ?? "") || "（空）"}`;
}

/* ================= 自动分类 ================= */
function categoryKeys(ds) {
  const cols = Object.keys(ds?.records?.[0] || {}).filter(
    (c) => !c.startsWith("_") && !["id", "importedAt", "demo"].includes(c),
  );
  return cols
    .map((key) => {
      const vals = ds.records
        .map((r) => String(r[key] ?? "").trim())
        .filter(Boolean);
      return { key, unique: new Set(vals).size, filled: vals.length };
    })
    .filter(
      (x) =>
        x.unique >= 2 &&
        x.filled >= Math.max(1, Math.ceil(ds.records.length * 0.5)),
    )
    .sort((a, b) => a.unique - b.unique || a.key.localeCompare(b.key));
}

function categoryColumn(ds) {
  if (!ds?.records?.length) return "";
  const f = ds.categoryField;
  if (f && ds.records.some((r) => r[f] !== undefined && r[f] !== "")) return f;
  return imp.detectCategoryColumn(Object.keys(ds.records[0] || {}), ds.records);
}

function categoryCounts(ds, key) {
  const m = new Map();
  ds.records.forEach((r) =>
    String(r[key] ?? "")
      .split("、")
      .forEach((v) => {
        const k = v.trim() || "（空）";
        m.set(k, (m.get(k) || 0) + 1);
      }),
  );
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function categoryRow(ds) {
  if (!ds?.records?.length) return "";
  const col = categoryColumn(ds);
  if (!col) {
    return `<div class="row" style="gap:8px;margin-top:10px;align-items:center"><button class="btn btn-xs" data-act="openClassify">${icon("spark", "ico-sm")}自动分类</button><span class="tiny faint">选一列把记录分成几类，之后可以按类别出图</span></div>`;
  }
  const top = categoryCounts(ds, col);
  return `<div class="row wrap" style="gap:8px;margin-top:10px;align-items:center">
    <span class="chip active">${icon("spark", "ico-sm")}分类字段：${esc(col)} · ${top.length} 类</span>
    ${top
      .slice(0, 4)
      .map(([k, n]) => `<span class="chip">${esc(k)} ${n}</span>`)
      .join("")}${top.length > 4 ? `<span class="chip">…</span>` : ""}
    <button class="btn btn-xs btn-ghost" data-act="openClassify">调整分类</button>
    <button class="btn btn-xs" data-act="classChart">按分类出图</button>
  </div>`;
}

function openClassifyModal() {
  const ds = activeDataset();
  if (!ds || !ds.records?.length) {
    toast("先导入数据，再自动分类", "warn");
    return;
  }
  const keys = categoryKeys(ds);
  if (!keys.length) {
    toast("没有可用来分类的列：至少需要一列有 2 个以上取值", "warn");
    return;
  }
  let chosen = categoryColumn(ds);
  if (!keys.some((k) => k.key === chosen)) chosen = keys[0].key;
  const rowsHtml = () =>
    keys
      .map((k) => {
        const vals = [
          ...new Set(
            ds.records
              .map((r) => String(r[k.key] ?? "").trim())
              .filter(Boolean),
          ),
        ];
        return `<tr>
      <td><label class="check" style="gap:8px;cursor:pointer"><input type="radio" name="classify-col" value="${esc(k.key)}" ${k.key === chosen ? "checked" : ""} /><b>${esc(k.key)}</b></label></td>
      <td class="num">${k.unique}</td>
      <td class="tiny faint">${esc(vals.slice(0, 3).join(" / ").slice(0, 52))}</td>
    </tr>`;
      })
      .join("");
  const previewHtml = () => {
    const list = categoryCounts(ds, chosen);
    const max = Math.max(1, ...list.map((x) => x[1]));
    const total = list.reduce((s, x) => s + x[1], 0);
    return `<div class="card tight" style="margin:0">
      <div class="row-between"><strong style="font-size:17px">按「${esc(chosen)}」分成 ${list.length} 类</strong><span class="tiny faint">合计 ${total} 条</span></div>
      <div style="margin-top:10px">
        ${list
          .slice(0, 12)
          .map(
            ([
              k,
              n,
            ]) => `<div class="row" style="gap:10px;align-items:center;margin-bottom:6px">
          <span class="tiny ellipsis" style="min-width:88px;max-width:170px;text-align:right" title="${esc(k)}">${esc(k)}</span>
          <span style="flex:1;height:10px;border-radius:6px;background:var(--line-2)"><span style="display:block;height:10px;border-radius:6px;background:var(--accent);width:${Math.round((n / max) * 100)}%"></span></span>
          <span class="tiny faint" style="min-width:36px">${n}</span>
        </div>`,
          )
          .join("")}
        ${list.length > 12 ? `<div class="tiny faint" style="margin-top:2px">还有 ${list.length - 12} 类未显示</div>` : ""}
      </div>
    </div>`;
  };
  const d = openModal({
    title: "自动分类",
    desc: `${ds.name} · 选一列作为分类字段，只给记录打标签，原始内容不改`,
    wide: true,
    body: `<div class="table-wrap" style="max-height:240px"><table class="mapping-table"><thead><tr><th>候选列</th><th class="num">类别数</th><th>取值示例</th></tr></thead><tbody id="classify-rows">${rowsHtml()}</tbody></table></div>
      <div id="classify-preview" style="margin-top:12px">${previewHtml()}</div>
      <div class="notice" style="margin-top:12px">${icon("spark")}<div>分类字段会记在数据集上：数据集页面显示各类计数，可以直接「按分类出图」；原始列一个都不会改。</div></div>`,
    footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="classify-apply">按「<span id="classify-chosen">${esc(chosen)}</span>」分类</button>`,
    onMount: (m) => {
      const rows = m.querySelector("#classify-rows");
      const prev = m.querySelector("#classify-preview");
      const redraw = () => {
        rows.innerHTML = rowsHtml();
        prev.innerHTML = previewHtml();
        m.querySelector("#classify-chosen").textContent = chosen;
      };
      m.addEventListener("change", (e) => {
        const t = e.target;
        if (!(t instanceof Element) || !t.matches('input[name="classify-col"]'))
          return;
        chosen = t.value;
        redraw();
      });
      m.querySelector("#classify-apply").onclick = () => {
        ds.categoryField = chosen;
        ds.records.forEach((r) => {
          r.category = String(r[chosen] ?? "");
        });
        cache.clear();
        markDirty();
        d.close();
        render();
        toast(`已按「${chosen}」分成 ${categoryCounts(ds, chosen).length} 类`);
      };
    },
  });
}

function renderLibrary() {
  const dsets = projectDatasets();
  const ds = activeDataset();
  const all = ds?.records || [];
  const p = ds ? profileDataset(ds) : null;
  const generic = wideDataset(ds);
  const yearKey = generic ? p.time?.key || "" : "year";
  const q = ui.library.q.trim().toLowerCase();
  const rowText = (r) =>
    generic
      ? Object.values(r).map(cellText).join(" ")
      : [
          r.title,
          r.abstract,
          r.text,
          r.journal,
          r.account,
          (r.keywords || []).join(" "),
          (r.authors || []).join(" "),
        ].join(" ");
  const yearOf = (r) => (yearKey ? r[yearKey] : "");
  let rows = all.filter((r) => {
    if (ui.library.year && String(yearOf(r) ?? "") !== ui.library.year)
      return false;
    if (!generic && ui.library.journal && r.journal !== ui.library.journal)
      return false;
    if (!ui.library.filters.every((f) => rowMatchesFilter(r, f))) return false;
    if (!q) return true;
    return rowText(r).toLowerCase().includes(q);
  });
  if (!generic && ui.library.sort === "year")
    rows.sort((a, b) => String(b.year).localeCompare(String(a.year)));
  if (!generic && ui.library.sort === "title")
    rows.sort((a, b) => String(a.title).localeCompare(String(b.title), "zh"));
  const years = [...new Set(all.map(yearOf).filter(Boolean))].sort((a, b) =>
    String(b).localeCompare(String(a)),
  );
  const journals = generic
    ? []
    : [...new Set(all.map((r) => r.journal).filter(Boolean))].sort();
  const pageSize = 40;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  ui.library.page = Math.min(ui.library.page, pageCount - 1);
  const pageRows = rows.slice(
    ui.library.page * pageSize,
    ui.library.page * pageSize + pageSize,
  );
  const complete =
    generic && p.columns.length
      ? Math.round(
          (p.columns.reduce((sum, c) => sum + c.values, 0) /
            (p.columns.length * Math.max(1, all.length))) *
            100,
        )
      : all.length
        ? Math.round(
            (all.filter(
              (r) =>
                r.title &&
                ((r.authors || []).length ||
                  ds.kind === "platform" ||
                  ds.kind === "survey" ||
                  ds.kind === "table"),
            ).length /
              all.length) *
              100,
          )
        : 0;
  const cols = generic ? p.columns.slice(0, 6) : [];
  const showCoding = (doc.codebook?.categories || []).length > 0;
  return `<div class="page wide">
    <div class="page-head">
      <div><div class="eyebrow">Data</div><h1>数据集</h1><p class="page-sub">导入、识别、去重与抽样。每条记录都保留来源批次，图表与报告的每个数字都能回到这里。</p></div>
      <div class="page-actions"><button class="btn" data-act="openImport">${icon("import")}导入</button><button class="btn btn-primary" data-act="newQuickChart">${icon("chart")}生成推荐图</button>${dsets.length > 1 ? `<button class="btn" data-act="openMergeDatasets">合并数据集</button>` : ""}<button class="btn" data-act="openIntent">${icon("spark")}我的想法</button><button class="btn" data-act="openDedupe">${icon("spark")}去重与抽样</button></div>
    </div>
    <div class="dataset-tabs">
      ${dsets.map((d) => `<button class="dataset-tab ${d.id === doc.activeDatasetId ? "active" : ""}" data-act="selectDataset" data-id="${d.id}">${esc(d.name)}<span class="badge neutral">${d.records.length}</span></button>`).join("")}
      <button class="dataset-tab" data-act="openDatasetForm">${icon("plus", "ico-sm")}新建数据集</button>
    </div>
    ${
      ds
        ? `<div class="toolbar" style="margin-bottom:12px">
      <div class="search">${icon("search")}<input type="search" placeholder="${generic ? "搜索所有字段…" : "搜索标题、作者、摘要、关键词…"}" value="${esc(ui.library.q)}" data-act="libSearch" /></div>
      ${years.length ? `<select class="select input-sm" style="width:auto" data-act="libYear"><option value="">全部${generic && p.time ? esc(p.time.label) : "年份"}</option>${years.map((y) => `<option ${ui.library.year === String(y) ? "selected" : ""}>${esc(y)}</option>`).join("")}</select>` : ""}
      ${journals.length ? `<select class="select input-sm" style="width:auto;max-width:180px" data-act="libJournal"><option value="">全部期刊</option>${journals.map((j) => `<option ${ui.library.journal === j ? "selected" : ""}>${esc(j)}</option>`).join("")}</select>` : ""}
      ${generic ? "" : `<select class="select input-sm" style="width:auto" data-act="libSort"><option value="year" ${ui.library.sort === "year" ? "selected" : ""}>按年份</option><option value="title" ${ui.library.sort === "title" ? "selected" : ""}>按标题</option></select>`}
      <button class="btn btn-sm ${ui.library.filters.length ? "btn-primary" : ""}" data-act="openFilterSettings" title="按任意列添加筛选条件">${icon("filter")}筛选${ui.library.filters.length ? "（" + ui.library.filters.length + "）" : "设置"}</button>
      <button class="btn btn-sm" data-act="exportRecords">${icon("download")}CSV</button>
      <button class="btn btn-sm btn-ghost" data-act="datasetMenu" aria-label="数据集设置">${icon("more")}</button>
    </div>
    ${
      ui.library.filters.length
        ? `<div class="row wrap" style="gap:8px;margin:0 0 12px">
      <span class="tiny faint" style="align-self:center">筛选条件</span>
      ${ui.library.filters.map((f, i) => `<span class="chip active">${esc(filterChipText(f, ds))}<span class="rm" data-act="removeFilter" data-i="${i}" role="button" aria-label="删除筛选条件" style="cursor:pointer">×</span></span>`).join("")}
      <button class="btn btn-xs btn-ghost" data-act="clearFilters">清除筛选</button>
    </div>`
        : ""
    }
    <div class="notice" style="margin-bottom:12px">
      ${icon("lock")}
      <div><strong>${esc(ds.name)}</strong> · ${esc(kindName(ds.kind))} · ${all.length} 条
      <div class="tiny faint" style="margin-top:3px">来源批次：${esc(ds.batch?.fileName || ds.source || "用户导入")} · ${dateShort(ds.batch?.importedAt || ds.createdAt)}${ds.note ? " · " + esc(ds.note) : ""}</div></div>
    </div>
    ${categoryRow(ds)}
    <div class="card tight" style="margin-bottom:14px">
      <div class="row-between">
        <div class="row" style="gap:16px;flex-wrap:wrap">
          <div class="kpi"><span class="kpi-label">字段完整度</span><span class="kpi-value" style="font-size:24px">${complete}%</span></div>
          <div class="kpi"><span class="kpi-label">筛选结果</span><span class="kpi-value" style="font-size:24px">${rows.length}<small>/ ${all.length}</small></span></div>
          ${
            generic
              ? `<div class="kpi"><span class="kpi-label">数值列</span><span class="kpi-value" style="font-size:24px">${p.numerics.length}</span></div><div class="kpi"><span class="kpi-label">分类列</span><span class="kpi-value" style="font-size:24px">${p.dims.length}</span></div>`
              : `<div class="kpi"><span class="kpi-label">关键词</span><span class="kpi-value" style="font-size:24px">${new Set(all.flatMap((r) => r.keywords || [])).size}</span></div><div class="kpi"><span class="kpi-label">年份跨度</span><span class="kpi-value" style="font-size:24px">${years.length ? years[years.length - 1] + "–" + years[0] : "—"}</span></div>`
          }
        </div>
        <div class="row"><span class="tiny faint">第 ${ui.library.page + 1} / ${pageCount} 页</span>
          <button class="btn btn-xs" data-act="libPrev" ${ui.library.page === 0 ? "disabled" : ""}>上一页</button>
          <button class="btn btn-xs" data-act="libNext" ${ui.library.page >= pageCount - 1 ? "disabled" : ""}>下一页</button>
        </div>
      </div>
    </div>
    <div class="table-wrap">
      ${
        pageRows.length
          ? generic
            ? `<table class="data"><thead><tr>${cols.map((c) => `<th>${esc(c.key)}</th>`).join("")}${showCoding ? "<th>编码</th>" : ""}<th></th></tr></thead><tbody>
        ${pageRows.map((r) => `<tr>${cols.map((c, i) => `<td class="small ${c.type === "num" ? "num" : ""}"><div class="${i === 0 ? "row-title" : "ellipsis"}" ${i === 0 ? `data-act="openRecord" data-id="${r.id}" style="cursor:pointer"` : ""} title="${esc(cellText(r[c.key]))}">${esc(cellText(r[c.key]).slice(0, 60))}</div></td>`).join("")}${showCoding ? `<td class="small">${doc.codings[r.id]?.coderA?.[0] ? `<span class="badge">${esc(catName(doc.codings[r.id].coderA[0]))}</span>` : "—"}</td>` : ""}<td><span class="row" style="gap:2px;flex-wrap:nowrap"><button class="btn btn-xs btn-ghost" data-act="openRecord" data-id="${r.id}" aria-label="查看记录">${icon("chevron", "ico-sm")}</button><button class="btn btn-xs btn-ghost" data-act="deleteRecord" data-id="${r.id}" aria-label="删除记录" title="删除这条记录">${icon("trash", "ico-sm")}</button></span></td></tr>`).join("")}</tbody></table>`
            : `<table class="data"><thead><tr><th style="width:34%">标题 / 摘要</th><th>作者</th><th>来源</th><th>年份</th><th>关键词</th><th>编码</th><th></th></tr></thead><tbody>
        ${pageRows
          .map(
            (r) => `<tr>
          <td><div class="row-title" data-act="openRecord" data-id="${r.id}" style="cursor:pointer">${esc(r.title)}</div><div class="row-sub ellipsis">${esc((r.abstract || r.text || "").slice(0, 90))}</div></td>
          <td class="small">${esc((r.authors || []).slice(0, 2).join("、") || r.account || "—")}</td>
          <td class="small">${esc(r.journal || r.source || "—")}</td>
          <td class="num small">${esc(r.year || "—")}</td>
          <td class="small">${
            (r.keywords || [])
              .slice(0, 3)
              .map(
                (k) =>
                  `<span class="chip" style="font-size:13px;padding:1px 7px">${esc(k)}</span>`,
              )
              .join(" ") || "—"
          }</td>
          <td class="small">${doc.codings[r.id]?.coderA?.[0] ? `<span class="badge">${esc(catName(doc.codings[r.id].coderA[0]))}</span>` : "—"}</td>
          <td><span class="row" style="gap:2px;flex-wrap:nowrap"><button class="btn btn-xs btn-ghost" data-act="openRecord" data-id="${r.id}" aria-label="查看记录">${icon("chevron", "ico-sm")}</button><button class="btn btn-xs btn-ghost" data-act="deleteRecord" data-id="${r.id}" aria-label="删除记录" title="删除这条记录">${icon("trash", "ico-sm")}</button></span></td>
        </tr>`,
          )
          .join("")}</tbody></table>`
          : `<div class="empty"><div class="empty-icon">${icon("library")}</div><h3>${all.length ? "没有匹配的记录" : "这个数据集还是空的"}</h3><p>${all.length ? "换个关键词，或清空筛选。" : "导入 Excel / CSV；所有列都会保留，图表按列名直接选字段。"}</p><div class="row">${all.length ? `<button class="btn btn-sm" data-act="libClear">清空筛选</button>` : `<button class="btn btn-primary" data-act="openImport">导入 Excel / CSV</button>`}</div></div>`
      }
    </div>
  </div>`
        : `<div class="page"><div class="empty"><h3>还没有数据集</h3><p>导入你的 Excel / CSV，所有列都会保留；一个 Excel 的多个工作表会一起导入。</p><button class="btn btn-primary" data-act="openImport">导入数据</button></div>${otherProjectsHint()}</div>`
    }
  </div>`;
}

function wideDataset(ds) {
  return (
    !!ds &&
    (["table", "survey", "qualitative"].includes(ds.kind) ||
      Object.prototype.hasOwnProperty.call(ds.records?.[0] || {}, "工作表"))
  );
}

function cellText(v) {
  if (Array.isArray(v)) return v.join("、");
  if (v === null || v === undefined || v === "") return "—";
  return String(v);
}

function kindName(kind) {
  return (
    {
      literature: "文献",
      platform: "平台文本",
      survey: "问卷数据",
      qualitative: "访谈转录",
      table: "通用表格",
    }[kind] || kind
  );
}

const IMPORT_KINDS = [
  ["auto", "自动识别（推荐）"],
  ["literature", "文献 / 论文列表"],
  ["survey", "问卷数据"],
  ["platform", "平台文本"],
  ["table", "通用表格（任意 Excel）"],
  ["qualitative", "访谈转录"],
];
function catName(id) {
  return doc.codebook?.categories?.find((c) => c.id === id)?.name || id;
}

/* ================= analysis ================= */
/* 页面上直接换数据集：文本分析 / 内容分析 / 传播网络 / 质性资料都按当前数据集算，
   以前只能在「数据集」页先选中再切回来，多份数据时几乎没法用。 */
function pageDatasetSwitch(datasets) {
  const list = (datasets || projectDatasets()).filter(
    (d) => (d.records || []).length,
  );
  if (list.length < 2) return "";
  const cur = doc.activeDatasetId;
  return `<div class="field" style="min-width:200px;max-width:300px"><label>数据集</label><select class="select input-sm" data-act="setActiveDataset">${list.map((d) => `<option value="${d.id}" ${d.id === cur ? "selected" : ""}>${esc(d.name)}（${d.records.length}）</option>`).join("")}</select></div>`;
}

function renderAnalysis() {
  const ds = activeDataset();
  if (!ds) return emptyPage("还没有数据集", "先导入 Excel / CSV 数据。");
  const a = analyticsFor(ds);
  const totalTokens = [...a.freq.all].reduce((s, r) => s + r.freq, 0);
  const lda = ldaFor(ds, ui.ldaK || 6);
  const sentiments = [...a.sentiments.values()];
  const pos = sentiments.filter((s) => s.label === "正面").length;
  const neg = sentiments.filter((s) => s.label === "负面").length;
  const neu = sentiments.length - pos - neg;
  return `<div class="page wide">
    <div class="page-head">
      <div><div class="eyebrow">Analysis</div><h1>文本分析</h1><p class="page-sub">中文分词、词频与 TF-IDF、共现、LDA 主题、情感与突现词。参数与结果一起保存，便于方法段落引用。</p></div>
      <div class="page-actions">${pageDatasetSwitch()}<button class="btn" data-act="openPreprocess">${icon("settings")}预处理设置</button><button class="btn btn-primary" data-act="newAnalysisChart">${icon("chart")}把词频变成图表</button></div>
    </div>
    <div class="grid grid-4">
      <div class="card kpi"><span class="kpi-label">有效文本</span><span class="kpi-value">${a.docs.length}<small>篇</small></span><span class="tiny faint">参与分词的记录数</span></div>
      <div class="card kpi"><span class="kpi-label">词项总数</span><span class="kpi-value">${fmtN(totalTokens)}<small>个</small></span><span class="tiny faint">去停用词后</span></div>
      <div class="card kpi"><span class="kpi-label">主题数</span><span class="kpi-value">${lda.error ? "—" : lda.topics.length}<small>个</small></span><span class="tiny faint">LDA，K=${lda.topics?.length || 6}</span></div>
      <div class="card kpi"><span class="kpi-label">情感倾向</span><span class="kpi-value">${neu}<small>中性</small></span><span class="tiny faint">正 ${pos} · 负 ${neg}</span></div>
    </div>

    <div class="section grid grid-2">
      <div class="card">
        <div class="card-head"><div><div class="card-title">高频词</div><div class="card-desc">标题 + 摘要 + 正文，Top 20。</div></div><button class="btn btn-xs" data-act="chartFromFreq" data-type="hbar">${icon("chart", "ico-sm")}成图</button></div>
        <div class="table-wrap" style="max-height:420px"><table class="data"><thead><tr><th>词项</th><th class="num">频次</th><th class="num">占比</th><th class="num">IDF</th></tr></thead><tbody>
          ${
            a.freq.rows
              .slice(0, 20)
              .map(
                (r) =>
                  `<tr><td class="row-title">${esc(r.word)}</td><td class="num">${fmtN(r.freq)}</td><td class="num">${pct(r.share)}</td><td class="num">${r.idf.toFixed(2)}</td></tr>`,
              )
              .join("") ||
            `<tr><td colspan="4" class="table-empty">暂无词频</td></tr>`
          }
        </tbody></table></div>
      </div>
      <div class="card">
        <div class="card-head"><div><div class="card-title">关键词共现</div><div class="card-desc">同时出现在一条记录中的关键词对。</div></div><span class="row" style="gap:6px"><button class="btn btn-xs" data-act="pasteNetwork" title="粘一张「词A / 词B / 共现次数」的边表，直接出网络图">${icon("import", "ico-sm")}粘边表</button><button class="btn btn-xs" data-act="chartFromCooc">${icon("chart", "ico-sm")}网络 / 热力</button></span></div>
        ${
          a.cooc.terms.length
            ? `<div class="table-wrap" style="max-height:420px"><table class="data"><thead><tr><th>关键词</th><th class="num">共现节点数</th><th>Top 共现词</th></tr></thead><tbody>
          ${a.cooc.terms
            .slice(0, 15)
            .map((t, i) => {
              const partners = a.cooc.links
                .filter((l) => l.source === t || l.target === t)
                .sort((x, y) => y.value - x.value)
                .slice(0, 3)
                .map((l) => (l.source === t ? l.target : l.source));
              return `<tr><td class="row-title">${esc(t)}</td><td class="num">${a.cooc.links.filter((l) => l.source === t || l.target === t).length}</td><td class="small">${partners.map((p) => esc(p)).join("、") || "—"}</td></tr>`;
            })
            .join("")}</tbody></table></div>`
            : `<div class="empty" style="padding:30px"><p>关键词不足。导入带关键词字段的文献后自动计算。</p></div>`
        }
      </div>
    </div>

    <div class="section card">
      <div class="card-head"><div><div class="card-title">LDA 主题模型</div><div class="card-desc">本地 Gibbs 采样，结果可解释、可改名；主题名会用于主题河流图。</div></div>
        <div class="row"><select class="select input-sm" style="width:auto" data-act="ldaTopics">${[4, 5, 6, 8, 10].map((k) => `<option value="${k}" ${k === 6 ? "selected" : ""}>K = ${k}</option>`).join("")}</select><button class="btn btn-sm" data-act="runLda">${icon("spark")}重新训练</button></div></div>
      ${
        lda.error
          ? `<div class="notice warn">${icon("alert")}<div>${esc(lda.error)}。主题模型需要至少 3 篇有效文本与足够词表。</div></div>`
          : `<div class="grid grid-3">
        ${lda.topics
          .map(
            (
              t,
              k,
            ) => `<div class="card flat" style="padding:15px;background:var(--card-solid)">
          <div class="row-between"><span class="badge">主题 ${k + 1}</span><span class="tiny faint">权重 ${pct(t.weight)}</span></div>
          <input class="input input-sm" style="margin:8px 0" value="${esc(t.name)}" data-act="renameTopic" data-k="${k}" aria-label="主题名称" />
          <div class="row wrap">${t.terms
            .slice(0, 7)
            .map(
              (x) =>
                `<span class="chip" style="font-size:13px;padding:1px 7px">${esc(x.word)}</span>`,
            )
            .join("")}</div>
        </div>`,
          )
          .join("")}
      </div>`
      }
    </div>

    <div class="section grid grid-2">
      <div class="card">
        <div class="card-head"><div><div class="card-title">情感分布</div><div class="card-desc">基于内置新闻传播词表的词典法，否定词窗口修正。</div></div><button class="btn btn-xs" data-act="chartSentiment">${icon("chart", "ico-sm")}情感图</button></div>
        <div class="stat-line"><span>正面</span><span class="v">${pos}（${pct(pos / Math.max(1, sentiments.length))}）</span></div>
        <div class="meter" style="margin:6px 0 12px"><span style="width:${(pos / Math.max(1, sentiments.length)) * 100}%"></span></div>
        <div class="stat-line"><span>中性</span><span class="v">${neu}（${pct(neu / Math.max(1, sentiments.length))}）</span></div>
        <div class="meter" style="margin:6px 0 12px"><span style="width:${(neu / Math.max(1, sentiments.length)) * 100}%;background:var(--faint)"></span></div>
        <div class="stat-line"><span>负面</span><span class="v">${neg}（${pct(neg / Math.max(1, sentiments.length))}）</span></div>
        <div class="meter gold" style="margin:6px 0 0"><span style="width:${(neg / Math.max(1, sentiments.length)) * 100}%"></span></div>
        <p class="tiny faint" style="margin-top:12px">词典法适合趋势观察，不适合作为唯一效度依据；重要结论建议人工复核 10% 样本。</p>
      </div>
      <div class="card">
        <div class="card-head"><div><div class="card-title">突现词</div><div class="card-desc">最近两个时间切片相对全期的升温词。</div></div><button class="btn btn-xs" data-act="chartBurst">${icon("chart", "ico-sm")}突现图</button></div>
        ${
          a.burst.rows?.length
            ? `<div class="table-wrap" style="max-height:300px"><table class="data"><thead><tr><th>词项</th><th class="num">突现强度</th><th class="num">峰值年</th><th class="num">总频次</th></tr></thead><tbody>
          ${a.burst.rows
            .slice(0, 10)
            .map(
              (r) =>
                `<tr><td class="row-title">${esc(r.word)}</td><td class="num" style="color:var(--gold);font-weight:600">${r.burst.toFixed(2)}×</td><td class="num">${r.peakYear || "—"}</td><td class="num">${r.total}</td></tr>`,
            )
            .join("")}
        </tbody></table></div>`
            : `<div class="notice">${icon("alert")}<div>${esc(a.burst.note || "暂无突现词。需要至少 3 个年份切片。")}</div></div>`
        }
      </div>
    </div>

    <div class="section card">
      <div class="card-head"><div><div class="card-title">预处理参数</div><div class="card-desc">这些参数与图表一起记录，保证方法可复现。</div></div><button class="btn btn-sm" data-act="openPreprocess">${icon("settings")}调整</button></div>
      <div class="grid grid-4 small">
        <div><span class="faint">分词</span><div>Intl.Segmenter（中文词典）</div></div>
        <div><span class="faint">最小词长</span><div>${Number(doc.settings.preprocess?.minLen) || 2}</div></div>
        <div><span class="faint">同义词合并</span><div>${doc.settings.preprocess?.synonyms === false ? "关闭" : "开启（默认 6 组）"}</div></div>
        <div><span class="faint">自定义词典</span><div>${String(doc.settings.preprocess?.customTerms || "").trim() ? "已设置" : "未设置"}</div></div>
      </div>
    </div>
  </div>`;
}

/* ================= chart studio ================= */
function renderStudio() {
  const chart = activeChart();
  const ds = datasetById(chart?.datasetId) || activeDataset();
  if (!chart || !ds) {
    const emptyDs = activeDataset();
    if (!emptyDs)
      return `<div class="page wide"><div class="empty"><h3>还没有数据</h3><p>先导入你的 Excel / CSV，工作台会自动识别列并推荐图表。</p><button class="btn btn-primary" data-act="openImport">导入数据</button></div></div>`;
    return `<div class="page wide">
      <div class="page-head"><div><div class="eyebrow">Studio</div><h1>图表工作室</h1><p class="page-sub">先看根据「${esc(emptyDs.name)}」列类型生成的建议，或直接新建一张图。</p></div><div class="page-actions"><button class="btn" data-act="openIntent">${icon("spark")}我的想法</button><button class="btn" data-act="newChart">${icon("plus")}自定义图表</button></div></div>
      ${recommendationCards(emptyDs, 4, true)}
      <div class="empty" style="padding:24px"><p>也可以直接切换图型、拖字段，从空白图开始。</p><button class="btn" data-act="newQuickChart">生成第一张推荐图</button></div>
    </div>`;
  }
  const theme = themeByName(chart.themeId);
  const fields = fieldsFor(ds);
  const warnings = chartWarnings(chart, chartContext(chart));
  /* 网络图却没有网络数据：画布上直接给一个粘边表的入口，别让人满工具栏找 */
  const netEmpty =
    TABLE_NETWORK_TYPES.includes(chart.type) &&
    !chart.options?.inlineNetwork?.nodes?.length &&
    !chartContext(chart).extra?.network?.nodes?.length;
  const groups = [...new Set(CHART_TYPES.map((t) => t.group))];
  const tabGroups = [];
  doc.charts.forEach((c, i) => {
    const s = c.section || "";
    let g = tabGroups.find((x) => x.section === s);
    if (!g) {
      g = { section: s, items: [] };
      tabGroups.push(g);
    }
    g.items.push({ c, i });
  });
  return `<div class="page wide">
    <div class="page-head">
      <div><div class="eyebrow">Studio</div><h1>图表工作室</h1></div>
      <div class="page-actions">
        <button class="btn" data-act="newChart">${icon("plus")}新建</button>
      </div>
    </div>
    <div class="chart-tabs" role="tablist" aria-label="图表切换">
      ${tabGroups
        .map(
          (g) => `<div class="chart-tabs-group">
        ${g.section ? `<span class="chart-tabs-label">${esc(g.section)}</span>` : ""}
        ${g.items.map(({ c, i }) => `<button class="chart-tab ${c.id === chart.id ? "active" : ""}" role="tab" aria-selected="${c.id === chart.id}" data-act="selectChart" data-id="${c.id}" title="${esc(c.name)}"><span class="tab-no">${i + 1}</span>${esc(c.tab || c.name)}</button>`).join("")}
      </div>`,
        )
        .join("")}
    </div>
    ${chart.section ? "" : recommendationChips(ds, 3)}
    ${nlPanel(activeDataset())}
    <div class="studio">
      <div class="studio-main">
        <div class="studio-toolbar">
          <details class="type-menu">
            <summary class="btn btn-sm" title="换图型">${icon("chart", "ico-sm")}<b class="tm-cur">${esc(chartType(chart.type).name)}</b>${icon("chevron-down", "ico-sm")}</summary>
            <div class="type-pop" aria-label="图表类型">
              ${groups
                .map(
                  (g) =>
                    `<div class="type-pop-group"><div class="type-group-label">${esc(g)}</div>${CHART_TYPES.filter(
                      (t) => t.group === g,
                    )
                      .map(
                        (t) =>
                          `<button class="type-btn ${t.id === chart.type ? "active" : ""}" data-act="setType" data-type="${t.id}" title="${esc(t.name)}"><span class="glyph">${t.glyph}</span>${esc(t.name)}</button>`,
                      )
                      .join("")}</div>`,
                )
                .join("")}
            </div>
          </details>
          <div class="segmented" role="group" aria-label="数据表视图">
            <button class="${ui.studio.table === "aggregate" ? "active" : ""}" data-act="studioTable" data-mode="aggregate">聚合表</button>
            <button class="${ui.studio.table === "records" ? "active" : ""}" data-act="studioTable" data-mode="records">原始记录</button>
          </div>
          <span class="tiny faint">${esc(kindName(ds.kind))} · N = ${chart.filter?.field && chart.filter.value ? `${filterRecords(ds.records, chart).length} / ${ds.records.length}` : ds.records.length}</span>
          <button class="btn btn-xs btn-ghost" data-act="chartData" title="这张图的数据：换数据集、粘一张表、或传文件">${icon("table", "ico-sm")}换数据</button>
          <button class="btn btn-xs btn-ghost" data-act="aiToggle" aria-expanded="${ui.ai.open}" title="用一句话说明这张表该怎么整理：AI 只读表名、行数、列名、类型、取值个数与数值列的范围，数值仍由工作台自己算">${icon("spark", "ico-sm")}AI 整理</button>
          <span class="grow"></span>
          <button class="btn btn-sm btn-ghost" data-act="undoChart" title="撤销 ⌘Z">${icon("undo", "ico-sm")}</button>
          <button class="btn btn-sm btn-ghost" data-act="redoChart" title="重做 ⇧⌘Z">${icon("redo", "ico-sm")}</button>
          <button class="btn btn-sm" data-act="toggleInspector" title="样式面板">${icon("settings", "ico-sm")}样式</button>
          <button class="btn btn-sm" data-act="copyChart">${icon("copy", "ico-sm")}复制</button>
          <button class="btn btn-sm" data-act="saveTemplate" title="把当前图型、字段与样式存成模板">${icon("template", "ico-sm")}模板</button>
          <button class="btn btn-sm" data-act="toggleLock" title="${chart.locked ? "样式已锁定：点一下解锁" : "锁定样式：避免误改"}">${icon(chart.locked ? "lock" : "unlock", "ico-sm")}${chart.locked ? "已锁定" : "锁定"}</button>
        </div>
        ${ui.ai.open ? aiBar() : ""}
        <div class="chart-stage">
          <div class="row-between" style="margin-bottom:6px">
            <div class="row"><span class="badge neutral">${esc(theme.name)}</span>${chart.filter?.field ? `<span class="chip active">筛选：${esc(chart.filter.field)} = ${esc(chart.filter.value)} <span class="rm" data-act="clearChartFilter" style="cursor:pointer">×</span></span>` : ""}</div>
            ${chart.locked ? `<span class="tiny faint">${icon("lock", "ico-sm")}样式已锁定</span>` : ""}
          </div>
          <div class="chart-frame" id="chart-stage" aria-label="图表画布"></div>
          ${netEmpty ? `<div class="chart-cta">${icon("alert", "ico-sm")}<span>这张图还没有网络数据：粘一张共现边表（词 A / 词 B / 共现次数）就能出图。</span><button class="btn btn-sm btn-primary" data-act="chartData">粘一张表</button></div>` : ""}
          <div class="chart-caption">
            <span class="cap-title">图 ${doc.charts.indexOf(chart) + 1}　${esc(chart.name)}</span>
            <span>${esc(chart.style?.caption || chartCaption(chart, ds))}</span>
            <span class="actions row">${warnings.length ? `<span class="chip gold" title="${esc(warnings.join("\n"))}">${icon("alert", "ico-sm")}${warnings.length} 条样式提示</span>` : `<span class="chip">${icon("check", "ico-sm")}样式检查通过</span>`}</span>
          </div>
          <div id="fig-table-host">${netEmpty ? "" : figureTableHtml(chart)}</div>
        </div>
        <details class="fold-card">
          <summary class="fold-head"><span class="fold-title">字段映射</span><span class="fold-sum">${esc(mappingSummary(chart, ds))}</span></summary>
          <div class="fold-body">
          <div class="row-between" style="margin-bottom:10px"><span class="tiny faint">拖动字段到通道；或先点字段，再点通道</span><button class="btn btn-xs btn-ghost" data-act="resetMapping">恢复推荐映射</button></div>
          <div class="field-zone-grid">
            ${fieldZone("x", "X 轴 / 类别", chart.mapping.x, fields)}
            ${fieldZone("y", "Y 轴 / 指标", chart.mapping.y, fields)}
            ${fieldZone("group", "分组 / 颜色", chart.mapping.group, fields)}
            ${fieldZone("size", "大小（气泡）", chart.mapping.size, fields)}
            ${fieldZone("label", "标签", chart.mapping.label, fields)}
            ${fieldZone("filter", "筛选字段", chart.filter?.field, fields)}
          </div>
          <div class="field-pool">${fields
            .filter((f) => !fieldUsed(chart, f.key))
            .map(
              (f) =>
                `<span class="field-chip" draggable="true" data-act="pickField" data-field="${f.key}">${icon("drag", "ico-sm")}${esc(f.label)}</span>`,
            )
            .join("")}</div>
          ${fields.every((f) => fieldUsed(chart, f.key)) ? `<div class="tiny faint" style="margin-top:8px">所有字段都已放置；点击通道上的「清除」可以换字段。</div>` : ""}
          </div>
        </details>
        <details class="fold-card">
          <summary class="fold-head"><span class="fold-title">${ui.studio.table === "records" ? "原始记录" : "聚合数据"}<span class="fold-note">图表输入</span></span><span class="fold-sum">${ui.studio.table === "records" ? `${ds.records.length} 条记录 · 改完失焦即更新图表` : TABLE_NETWORK_TYPES.includes(chart.type) ? "网络图按共现边出图" : "由字段映射自动计算"} · ${esc(ds.name)}</span></summary>
          <div class="fold-body fold-table">${ui.studio.table === "records" ? recordsTable(ds) : aggregateCardBody(chart, ds)}</div>
        </details>
        <div class="card tight export-strip">
          <div class="row wrap" style="gap:8px;align-items:center">
            <span class="card-title" style="font-size:15.5px">导出</span>
            <span class="tiny faint export-hint">${warnings.length ? `${warnings.length} 条样式提示` : "样式检查通过"} · 1000×560 基准</span>
            <button class="btn btn-sm" data-act="copyTable">复制表格</button>
            <button class="btn btn-sm" data-act="exportSvg">SVG</button>
            <button class="btn btn-sm" data-act="exportPng">PNG 300dpi</button>
            <button class="btn btn-sm" data-act="exportHtml">交互 HTML</button>
            <button class="btn btn-sm" data-act="exportPdf">打印 PDF</button>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

function fieldZone(channel, label, value, fields) {
  const f = fields.find((x) => x.key === value);
  return `<div class="field-zone" data-act="assignChannel" data-channel="${channel}">
    <div class="zl">${esc(label)}${value ? `<span class="rm" data-act="clearField" data-channel="${channel}" style="cursor:pointer">清除</span>` : ""}</div>
    <div class="zv ${value ? "" : "empty"}">${value ? `<span class="field-chip">${esc(f?.label || value)}</span>` : "拖入字段"}</div>
  </div>`;
}
function fi(key) {
  return !key;
}

/* 网络图不按类别汇总：聚合表对它没有意义，说清楚再让用户切「原始记录」 */
function aggregateCardBody(chart, ds) {
  if (TABLE_NETWORK_TYPES.includes(chart.type)) {
    return `<div class="fold-hint">这张图按共现边（节点 + 连接）出图，不按字段分组汇总。要看底层数据，切到工具栏的「原始记录」；要看共现词频，看图下的表。</div>`;
  }
  return aggregateTable(chart, ds);
}

function aggregateTable(chart, ds) {
  const data = categorySeries(filterRecords(ds.records, chart), chart);
  if (!data.labels.length)
    return `<div class="table-empty">当前字段组合没有可聚合的数据。</div>`;
  return `<div class="table-wrap"><table class="data"><thead><tr><th>${esc(fieldLabelFor(chart.mapping.x, ds))}</th>${data.series.map((s) => `<th class="num">${esc(s.name)}</th>`).join("")}</tr></thead><tbody>
    ${data.labels
      .slice(0, 30)
      .map(
        (l, i) =>
          `<tr><td class="row-title">${esc(l)}</td>${data.series.map((s) => `<td class="num">${fmtN(s.values[i], 2)}</td>`).join("")}</tr>`,
      )
      .join("")}
  </tbody></table></div>`;
}

function recordsTable(ds) {
  const wide = wideDataset(ds);
  const prof = wide ? profileDataset(ds).columns.slice(0, 10) : [];
  const cols = wide
    ? prof.map((c) => c.key)
    : ["title", "year", "journal", "keywords", "category"];
  const heads = wide
    ? prof.map((c) => c.label)
    : ["标题", "年份", "期刊/来源", "关键词", "编码类别"];
  return `<div class="table-wrap"><table class="data"><thead><tr>${heads.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>
    ${ds.records
      .slice(0, 40)
      .map(
        (r) =>
          `<tr>${cols
            .map((c) => {
              if (Array.isArray(r[c]))
                return `<td><input class="cell" value="${esc(r[c].join("; "))}" data-act="editCell" data-id="${r.id}" data-field="${c}" aria-label="${esc(c)}" /></td>`;
              return `<td><input class="cell" value="${esc(r[c] ?? "")}" data-act="editCell" data-id="${r.id}" data-field="${c}" aria-label="${esc(c)}" /></td>`;
            })
            .join("")}</tr>`,
      )
      .join("")}
  </tbody></table></div>`;
}

function fieldLabelFor(key, ds) {
  return fieldsFor(ds).find((f) => f.key === key)?.label || key || "—";
}

/* 折叠起来的字段映射，摘要里就说清现在映射到哪几个字段 */
function mappingSummary(chart, ds) {
  const m = chart.mapping || {};
  if (!m.x && !m.y && !m.group) {
    return TABLE_NETWORK_TYPES.includes(chart.type)
      ? "网络图按共现数据直接出图，不用字段映射"
      : "还没有放字段";
  }
  const f = (k) => (k ? fieldLabelFor(k, ds) : "");
  const parts = [`X ${f(m.x) || "—"}`, `Y ${f(m.y) || "—"}`];
  if (m.group) parts.push(`分组 ${f(m.group)}`);
  if (m.size) parts.push(`大小 ${f(m.size)}`);
  return parts.join(" · ");
}

function chartCaption(chart, ds) {
  const map = chart.mapping || {};
  const agg = chart.options?.aggregate || "count";
  /* 图注里的 N 必须是这张图实际用到的行数，不是整张表的行数 */
  const n = filterRecords(ds.records, chart).length;
  const scope =
    chart.filter?.field && chart.filter.value
      ? `（筛选 ${chart.filter.field} = ${chart.filter.value}，全表 ${ds.records.length} 条）`
      : "";
  return `N = ${n}${scope}｜X：${fieldLabelFor(map.x, ds)}${map.group ? "｜分组：" + fieldLabelFor(map.group, ds) : ""}｜聚合：${agg === "count" ? "计数" : agg === "mean" ? "均值" : "求和"}｜${esc(ds.name)}`;
}

/* ---------------- 图下配套表（表 N） ---------------- */
const TABLE_DEFAULTS = {
  show: true,
  title: "",
  mode: "count",
  decimals: 0,
  total: false,
  cols: [],
  order: [],
  netMode: "edges",
};
const TABLE_NETWORK_TYPES = [
  "network",
  "accountNetwork",
  "bipartite",
  "community",
  "path",
  "centrality",
  "influencer",
];

function tableSpec(chart) {
  const style = chart.style || (chart.style = {});
  if (!style.table || typeof style.table !== "object")
    style.table = { ...TABLE_DEFAULTS };
  Object.keys(TABLE_DEFAULTS).forEach((k) => {
    if (style.table[k] === undefined) style.table[k] = TABLE_DEFAULTS[k];
  });
  if (!Array.isArray(style.table.cols)) style.table.cols = [];
  if (!Array.isArray(style.table.order)) style.table.order = [];
  return style.table;
}

/* 表格数字必须跟图同源：类别类图用 categorySeries（图自己也用它画），
   网络类图用节点与连接强度，突现词用突现结果，词云用词频。 */
function tableSourceFor(chart, ctx) {
  const ds = ctx.dataset || datasetById(chart.datasetId) || activeDataset();
  const type = chart.type;
  const map = chart.mapping || {};
  /* 两个轴用了同一列：按它分组出来的表一定是错的，宁可不画 */
  if (map.x && map.y && map.x === map.y) {
    return {
      kind: "invalid",
      columns: [],
      rows: [],
      reason: `X 轴和 Y 轴都用了「${fieldLabelFor(map.x, ds)}」这一列，按它分组没有意义。把 X 换成分类列，或把图型改回网络图 / 散点图。`,
    };
  }
  const net = ctx.extra?.network;
  if (TABLE_NETWORK_TYPES.includes(type)) {
    /* 论文里的语义网络是预计算好的（options.inlineNetwork），优先用它 */
    const inline = chart.options?.inlineNetwork;
    const net = inline?.nodes?.length ? inline : ctx.extra?.network;
    if (net?.nodes?.length) {
      const deg = new Map();
      (net.links || []).forEach((l) => {
        const w = Number(l.value) || 1;
        const k1 = String(l.source?.id ?? l.source);
        const k2 = String(l.target?.id ?? l.target);
        deg.set(k1, (deg.get(k1) || 0) + w);
        deg.set(k2, (deg.get(k2) || 0) + w);
      });
      /* 语义网络是共现算出来的：默认就把「词对 / 共现次数」列成表 */
      const wantEdges = (tableSpec(chart).netMode || "edges") !== "nodes";
      const links = (net.links || [])
        .map((l) => ({
          a: String(l.source?.id ?? l.source),
          b: String(l.target?.id ?? l.target),
          w: Number(l.value) || 1,
        }))
        .sort(
          (x, y) =>
            y.w - x.w || String(x.a).localeCompare(String(y.a), "zh-Hans-CN"),
        );
      if (wantEdges && links.length) {
        const LIMIT = 20;
        const shown = links.slice(0, LIMIT);
        return {
          kind: "network",
          columns: [
            { label: "词 A", num: false },
            { label: "词 B", num: false },
            { label: "共现次数", num: true },
          ],
          rows: shown.map((e) => [e.a, e.b, e.w]),
          note: `${links.length > shown.length ? `按共现次数取前 ${shown.length} 条，共 ${links.length} 条连接` : `共 ${links.length} 条连接`}｜${net.nodes.length} 个节点｜共现次数 = 两个词同时出现在同一文档（或同一条分析单元）里的次数｜${ds?.name || ""}`,
        };
      }
      const hasValue = net.nodes.some((n) => n.value != null);
      const nodes = net.nodes
        .map((n) => ({
          id: String(n.id),
          value: Number(n.value) || 0,
          degree:
            n.degree != null
              ? Number(n.degree) || 0
              : Math.round((deg.get(String(n.id)) || 0) * 10) / 10,
        }))
        .sort((x, y) => y.degree - x.degree || y.value - x.value);
      const columns = [{ label: "节点" }, { label: "连接强度" }];
      if (hasValue) columns.splice(1, 0, { label: "频次" });
      return {
        kind: "network",
        columns,
        rows: nodes.map((n) =>
          hasValue ? [n.id, n.value, n.degree] : [n.id, n.degree],
        ),
        note: `N = ${nodes.length} 个节点 · ${(net.links || []).length} 条连接｜连接强度 = 与相邻节点连接权重之和｜${ds?.name || ""}`,
      };
    }
  }
  if (TABLE_NETWORK_TYPES.includes(type)) {
    return {
      kind: "invalid",
      columns: [],
      rows: [],
      reason:
        "这张图还没有网络数据（节点 / 边）。用工具栏的「换数据」粘一张共现边表，或把图型改回分组条形图。",
    };
  }
  if (type === "burst" && ctx.analytics?.burst?.rows?.length) {
    return {
      kind: "burst",
      columns: [
        { label: "词" },
        { label: "突现强度" },
        { label: "峰值切片" },
        { label: "总频次" },
      ],
      rows: ctx.analytics.burst.rows.map((r) => [
        String(r.word),
        Number(r.burst) || 0,
        String(r.peakYear ?? "—"),
        Number(r.total) || 0,
      ]),
      note: `N = ${ctx.analytics.burst.rows.length} 个词｜突现强度 = 最近两个切片词频占比 ÷ 全期占比${ctx.analytics.burst.years?.length ? "｜切片：" + ctx.analytics.burst.years.join(" · ") : ""}`,
    };
  }
  if (type === "wordcloud") {
    const kw = an
      .keywordsOf(ctx.records)
      .slice(0, Math.max(1, Number(chart.options?.topN) || 30));
    if (kw.length)
      return {
        kind: "keyword",
        columns: [{ label: "词" }, { label: "频次" }],
        rows: kw.map((k) => [k.word, k.count]),
        note: `N = ${kw.length} 个词｜频次 = 关键词出现次数｜${ds?.name || ""}`,
      };
  }
  const data = categorySeries(ctx.records, chart);
  return {
    kind: "category",
    columns: [
      { label: fieldLabelFor(chart.mapping?.x, ds) },
      ...data.series.map((s) => ({ label: s.name })),
    ],
    rows: data.labels.map((l, i) => [
      String(l),
      ...data.series.map((s) => Number(s.values[i]) || 0),
    ]),
  };
}

function tableModel(chart, ctx) {
  const t = tableSpec(chart);
  const src = tableSourceFor(chart, ctx);
  if (src.kind === "invalid")
    return {
      kind: "invalid",
      reason: src.reason,
      all: [],
      visible: [],
      rows: [],
      totalRow: null,
      mode: "count",
      dec: 0,
      note: "",
    };
  const n = src.columns.length;
  const order =
    t.order.length === n ? t.order.slice() : src.columns.map((_, i) => i);
  const all = order.map((i) => {
    const own = t.cols[i] || {};
    const label =
      own.label != null && String(own.label).trim()
        ? String(own.label).trim()
        : src.columns[i].label;
    const num = src.columns[i].num !== undefined ? !!src.columns[i].num : i > 0;
    return { idx: i, label, num, hide: i !== 0 && !!own.hide };
  });
  const visible = all.filter((c) => !c.hide);
  const rawDec = String(t.decimals ?? "auto");
  const fixedDec =
    rawDec === "auto" || rawDec === ""
      ? null
      : Math.max(0, Math.min(2, Number(rawDec) || 0));
  /* 自动：每一列各看着办——这列全是整数就 0 位，否则 2 位 */
  const decFor = (i) =>
    fixedDec != null
      ? fixedDec
      : src.rows.some((r) => Math.abs(Number(r[i]) % 1) > 1e-9)
        ? 2
        : 0;
  const dec =
    fixedDec != null
      ? fixedDec
      : src.rows.some((r) =>
            r.slice(1).some((v) => Math.abs(Number(v) % 1) > 1e-9),
          )
        ? 2
        : 0;
  const mode =
    src.kind === "category" && (t.mode === "pct" || t.mode === "both")
      ? t.mode
      : "count";
  const val = (r, i) => Number(r[i]) || 0;
  const isNum = (i) =>
    src.columns[i]?.num !== undefined ? !!src.columns[i].num : i > 0;
  const numIdx = src.columns.map((_, i) => i).filter(isNum);
  const rowTotal = (r) => numIdx.reduce((s, i) => s + val(r, i), 0);
  const numText = (v, i) => {
    const d = decFor(i);
    const x = Number(v) || 0;
    if (!d) return String(Math.round(x) === 0 ? 0 : Math.round(x));
    return Number(x.toFixed(d)) === 0 ? (0).toFixed(d) : x.toFixed(d);
  };
  const cellText = (r, i) => {
    if (!isNum(i)) return String(r[i] ?? "");
    const v = val(r, i);
    if (mode === "count") return numText(v, i);
    const tot = rowTotal(r);
    const p = tot ? pct(v / tot, decFor(i)) : "—";
    return mode === "pct" ? p : `${numText(v, i)}（${p}）`;
  };
  const rows = src.rows.map((r) => visible.map((c) => cellText(r, c.idx)));
  let totalRow = null;
  if (t.total && mode !== "pct" && src.rows.length) {
    totalRow = visible.map((c, k) => {
      if (!c.num) return k === 0 ? "合计" : "—";
      return numText(
        src.rows.reduce((s, r) => s + val(r, c.idx), 0),
        c.idx,
      );
    });
  }
  return {
    kind: src.kind,
    all,
    visible,
    rows,
    totalRow,
    mode,
    dec,
    note: src.note || "",
  };
}

function tableMarkup(chart, ctx) {
  const t = tableSpec(chart);
  if (!t.show) return "";
  const c = ctx || chartContext(chart);
  const m = tableModel(chart, c);
  if (m.kind === "invalid")
    return `<div class="fig-table fig-table-empty"><span class="tiny">${esc(m.reason)}</span></div>`;
  if (!m.rows.length)
    return `<div class="fig-table fig-table-empty"><span class="tiny faint">这张图暂时没有可汇总的数据，表格先留空。</span></div>`;
  const no = doc.charts.indexOf(chart) + 1;
  const title = String(t.title || "").trim() || chart.name;
  return `<figure class="fig-table">
          <figcaption><b>表 ${no}</b>　${esc(title)}</figcaption>
          <div class="fig-table-wrap"><table class="paper-table${m.visible.length <= 3 ? " narrow" : ""}">
            <thead><tr>${m.visible.map((col) => `<th class="${col.num ? "num" : ""}">${esc(col.label)}</th>`).join("")}</tr></thead>
            <tbody>${m.rows.map((r) => `<tr>${r.map((v, i) => `<td class="${m.visible[i].num ? "num" : ""}">${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody>
            ${m.totalRow ? `<tfoot><tr>${m.totalRow.map((v, i) => `<td class="${m.visible[i].num ? "num" : ""}">${esc(v)}</td>`).join("")}</tr></tfoot>` : ""}
          </table></div>
          <div class="fig-table-note">注：${esc(m.note || chartCaption(chart, c.dataset))}</div>
        </figure>`;
}

function figureTableHtml(chart) {
  return chart ? tableMarkup(chart) : "";
}

function refreshFigureTable() {
  const chart = activeChart();
  const host = $("#fig-table-host");
  if (!chart || !host) return;
  host.innerHTML = tableMarkup(chart);
}

function inspectorTable(chart) {
  const t = tableSpec(chart);
  const m = tableModel(chart, chartContext(chart));
  const no = doc.charts.indexOf(chart) + 1;
  if (m.kind === "invalid") {
    return `
    <div class="mini-title">配套表格（图下）</div>
    <p class="tiny" style="margin:0 0 8px;line-height:1.6">${esc(m.reason)}</p>
    <p class="tiny faint" style="margin:0">表格按图自己的数据生成；图和表必须是同一份数据。</p>`;
  }
  return `
    <div class="mini-title">配套表格（图下）</div>
    <label class="check"><input type="checkbox" data-bind="style.table.show" ${t.show ? "checked" : ""} />在图下面显示这张表（表 ${no}）</label>
    <div class="field"><label>表题</label><input class="input input-sm" value="${esc(t.title || "")}" data-bind="style.table.title" placeholder="${esc(chart.name)}" /></div>
    ${
      m.kind === "category"
        ? `<div class="field"><label>数值</label><select class="select input-sm" data-bind="style.table.mode">
      <option value="count" ${m.mode === "count" ? "selected" : ""}>计数 / 求和（与图一致）</option>
      <option value="pct" ${m.mode === "pct" ? "selected" : ""}>行内百分比</option>
      <option value="both" ${m.mode === "both" ? "selected" : ""}>计数（百分比）</option>
    </select></div>`
        : m.kind === "network"
          ? `<div class="field"><label>表格内容</label><select class="select input-sm" data-bind="style.table.netMode">
      <option value="edges" ${(t.netMode || "edges") === "edges" ? "selected" : ""}>词对共现（词 A / 词 B / 共现次数）</option>
      <option value="nodes" ${t.netMode === "nodes" ? "selected" : ""}>节点（节点 / 连接强度）</option>
    </select></div>`
          : `<p class="tiny faint" style="margin:0 0 8px">这张表来自图自己的数据（${m.kind === "burst" ? "突现词" : "词频"}），不按系列拆分。</p>`
    }
    <div class="field-row">
      <div class="field"><label>小数位</label><select class="select input-sm" data-bind="style.table.decimals"><option value="auto" ${String(t.decimals) === "auto" ? "selected" : ""}>自动</option>${[0, 1, 2].map((x) => `<option value="${x}" ${String(t.decimals) === String(x) ? "selected" : ""}>${x} 位</option>`).join("")}</select></div>
      <label class="check" style="min-height:34px;align-self:end" title="${m.mode === "pct" ? "百分比口径下没有合计行" : "在表底加一行合计"}"><input type="checkbox" data-bind="style.table.total" ${t.total && m.mode !== "pct" ? "checked" : ""} ${m.mode === "pct" ? "disabled" : ""} />合计行${m.mode === "pct" ? "（百分比不合计）" : ""}</label>
    </div>
    <details class="more-box"><summary>列与表头 · ${m.all.length} 列</summary>
      <div class="tbl-cols">${m.all
        .map(
          (col) => `<div class="tbl-col${col.hide ? " off" : ""}">
        <input class="input input-xs" value="${esc(col.label)}" data-act="tblColLabel" data-index="${col.idx}" aria-label="列名" />
        <button class="btn btn-xs btn-ghost" data-act="tblColShow" data-index="${col.idx}" title="${col.hide ? "显示这一列" : "隐藏这一列"}" ${col.idx === 0 ? "disabled" : ""}>${col.hide ? "显示" : "隐藏"}</button>
        <button class="btn btn-xs btn-ghost" data-act="tblColMove" data-index="${col.idx}" data-dir="-1" title="往前移" ${col.idx === 0 ? "disabled" : ""}>↑</button>
        <button class="btn btn-xs btn-ghost" data-act="tblColMove" data-index="${col.idx}" data-dir="1" title="往后移" ${col.idx === 0 ? "disabled" : ""}>↓</button>
      </div>`,
        )
        .join("")}</div>
      <p class="tiny faint" style="margin:8px 0 0">改表头只影响表格文字；隐藏/移动只影响这张表的列，图和原始数据都不动。</p>
    </details>`;
}

function copyTableViaSelection(html) {
  const box = document.createElement("div");
  box.contentEditable = "true";
  box.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
  box.innerHTML = html;
  document.body.appendChild(box);
  const range = document.createRange();
  range.selectNodeContents(box);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (error) {
    console.error("[InkLens copy]", error);
  }
  sel.removeAllRanges();
  box.remove();
  toast(
    ok ? "表格已复制，可直接粘到 Word" : "复制失败：请手动选表格右键复制",
    ok ? "ok" : "warn",
  );
}

function copyTable() {
  const chart = activeChart();
  if (!chart) return;
  const ctx = chartContext(chart);
  const m = tableModel(chart, ctx);
  if (!m.rows.length) {
    toast("这张图暂时没有可复制的表格", "warn");
    return;
  }
  const styleTh = (num) =>
    `border-top:1.5px solid #000;border-bottom:1px solid #000;padding:6px 10px;text-align:${num ? "right" : "left"};font-weight:600`;
  const styleTd = (num) =>
    `padding:5px 10px;text-align:${num ? "right" : "left"}`;
  const head = `<tr>${m.visible.map((col) => `<th style="${styleTh(col.num)}">${esc(col.label)}</th>`).join("")}</tr>`;
  const body = m.rows
    .map(
      (r) =>
        `<tr>${r.map((v, i) => `<td style="${styleTd(m.visible[i].num)}">${esc(v)}</td>`).join("")}</tr>`,
    )
    .join("");
  const foot = m.totalRow
    ? `<tr>${m.totalRow.map((v, i) => `<td style="${styleTd(m.visible[i].num)}border-bottom:1.5px solid #000">${esc(v)}</td>`).join("")}</tr>`
    : "";
  const title = String(tableSpec(chart).title || "").trim() || chart.name;
  const html = `<p><b>表 ${doc.charts.indexOf(chart) + 1}　${esc(title)}</b></p><table style="border-collapse:collapse;font-size:11pt">${head}${body}${foot}</table><p style="font-size:9pt">注：${esc(m.note || chartCaption(chart, ctx.dataset))}</p>`;
  const plain = [
    m.visible.map((c) => c.label).join("\t"),
    ...m.rows.map((r) => r.join("\t")),
  ].join("\n");
  try {
    if (navigator.clipboard?.write && window.ClipboardItem) {
      navigator.clipboard
        .write([
          new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([plain], { type: "text/plain" }),
          }),
        ])
        .then(() => toast("表格已复制，可直接粘到 Word"))
        .catch(() => copyTableViaSelection(html));
      return;
    }
  } catch (error) {
    /* 落到选区复制 */
  }
  copyTableViaSelection(html);
}

/* ---------------- 这张图的数据：换数据集 / 粘一张表 / 传文件 ---------------- */
const EDGE_SKIP = new Set([
  "id",
  "importedAt",
  "demo",
  "stems",
  "sentimentLabel",
  "工作表",
  "来源数据集",
]);

function edgeColumnsOf(records) {
  const cols = Object.keys(records[0] || {}).filter(
    (c) => !EDGE_SKIP.has(c) && !c.startsWith("_"),
  );
  const filled = (c) => records.filter((r) => String(r[c] ?? "").trim() !== "");
  const isNum = (c) => {
    const vals = filled(c);
    return vals.length > 0 && vals.every((r) => Number.isFinite(Number(r[c])));
  };
  const texts = cols.filter((c) => !isNum(c));
  const nums = cols.filter((c) => isNum(c));
  if (texts.length < 2) return null;
  return { source: texts[0], target: texts[1], weight: nums[0] || "" };
}

function networkFromEdges(records) {
  const ec = edgeColumnsOf(records);
  if (!ec) return null;
  const nodes = new Map();
  const links = new Map();
  records.forEach((r) => {
    const s = String(r[ec.source] ?? "").trim();
    const t = String(r[ec.target] ?? "").trim();
    if (!s || !t || s === t) return;
    const w = ec.weight ? Number(r[ec.weight]) || 1 : 1;
    [s, t].forEach((id) => {
      if (!nodes.has(id)) nodes.set(id, { id });
    });
    const key = s < t ? `${s}||${t}` : `${t}||${s}`;
    links.set(key, (links.get(key) || 0) + w);
  });
  const nodeList = [...nodes.values()];
  const linkList = [...links.entries()].map(([k, v]) => {
    const [source, target] = k.split("||");
    return { source, target, value: v };
  });
  if (!nodeList.length) return null;
  const c = an.centrality(nodeList, linkList);
  const weighted = new Map();
  linkList.forEach((l) => {
    weighted.set(l.source, (weighted.get(l.source) || 0) + l.value);
    weighted.set(l.target, (weighted.get(l.target) || 0) + l.value);
  });
  nodeList.forEach((n) => {
    n.degree = Math.round((weighted.get(n.id) || 0) * 10) / 10;
  });
  return {
    nodes: nodeList,
    links: linkList,
    metrics: c.metrics,
    communities: c.communities,
  };
}

function tableFromParsed(res) {
  if (!res) return null;
  if (res.kind !== "sheets") return res.columns?.length ? res : null;
  const sheets = (res.sheets || []).filter((s) => s.columns?.length);
  if (!sheets.length) return null;
  if (sheets.length === 1) return sheets[0];
  const columns = ["工作表"];
  sheets.forEach((s) =>
    s.columns.forEach((c) => {
      if (!columns.includes(c)) columns.push(c);
    }),
  );
  const rows = [];
  sheets.forEach((s) =>
    (s.rows || []).forEach((r) =>
      rows.push({ 工作表: s.sheetName || s.fileName || "", ...r }),
    ),
  );
  return { columns, rows, fileName: res.fileName };
}

/* 这份数据适不适合当前图型：词云要文本，数值图要有数字。 */
const TEXT_CHART_TYPES = ["wordcloud"];
function datasetHasText(records) {
  const keys = Object.keys(records[0] || {}).filter(
    (k) => k !== "id" && !EDGE_SKIP.has(k),
  );
  return keys.some((k) => {
    const vals = records.map((r) => String(r[k] ?? "").trim()).filter(Boolean);
    if (!vals.length) return false;
    if (
      /文本|内容|摘要|正文|提问|回答|输出|备注|说明|comment|text|abstract|title|标题/i.test(
        k,
      )
    )
      return true;
    return (
      vals.filter((v) => v.length >= 8).length >= Math.max(1, vals.length * 0.3)
    );
  });
}
function datasetHasNumber(records) {
  const keys = Object.keys(records[0] || {}).filter(
    (k) => k !== "id" && !EDGE_SKIP.has(k),
  );
  return keys.some((k) => {
    const vals = records.map((r) => String(r[k] ?? "").trim()).filter(Boolean);
    return vals.length > 0 && vals.every((v) => Number.isFinite(Number(v)));
  });
}
function chartFitsData(chart, records) {
  if (TEXT_CHART_TYPES.includes(chart.type)) return datasetHasText(records);
  const needsNumber =
    chart.mapping?.y &&
    chart.mapping.y !== "__count__" &&
    chart.options?.aggregate !== "count";
  if (needsNumber && !datasetHasNumber(records)) return false;
  return true;
}

function adoptChartData(chart, table, name, mode) {
  const rows = (table.rows || []).filter((r) =>
    Object.values(r).some((v) => String(v ?? "").trim() !== ""),
  );
  if (!rows.length) {
    toast("这张表里没有有效行", "error");
    return false;
  }
  const columns = table.columns || Object.keys(rows[0] || {});
  const records = rows.map((r, i) => ({
    id: uid("r"),
    ...r,
    importedAt: NOW(),
  }));
  const kind =
    mode === "edges" ? "table" : imp.detectDatasetKind(columns, rows);
  /* 边表先验证再用：验不过就别动这张图，否则图会指向一份画不出东西的新数据 */
  let edgeNet = null;
  if (mode === "edges") {
    edgeNet = networkFromEdges(records);
    if (!edgeNet) {
      toast("边表需要两列词 +（可选）一列权重；这张图的数据没有改动", "warn");
      return false;
    }
  }
  const ds = makeDataset(
    records,
    kind,
    name || `${chart.name} · 数据`,
    table.fileName || "这张图的数据",
  );
  ds.categoryField = imp.detectCategoryColumn(columns, records);
  doc.datasets.push(ds);
  cache.clear();
  chart.datasetId = ds.id;
  chart.filter = { field: "", value: "" };
  if (mode === "edges") {
    const net = edgeNet;
    chart.type = "network";
    chart.mapping = defaultMapping("network");
    chart.options = {
      ...chart.options,
      inlineNetwork: net,
      colorBy: "community",
    };
    toast(
      `「${ds.name}」${net.nodes.length} 个节点、${net.links.length} 条边，已画成网络图`,
    );
  } else {
    /* 上一张还是网络图、这次给的却是普通表：换回按类别出图，不然会画成空网络 */
    if (TABLE_NETWORK_TYPES.includes(chart.type)) chart.type = "grouped";
    const smart = smartMapping(ds, chart.type) || {};
    /* 智能映射没找到数值列时，退一步自己认：整列都是数字就当指标 */
    if (!smart.y || smart.y === "__count__") {
      const numericCol = columns.find((c) => {
        const vals = records.map((r) => String(r[c] ?? "").trim());
        return (
          vals.some((v) => v !== "") &&
          vals.every((v) => v === "" || Number.isFinite(Number(v))) &&
          !EDGE_SKIP.has(c)
        );
      });
      if (numericCol) smart.y = numericCol;
    }
    chart.mapping = { ...defaultMapping(chart.type), ...smart };
    chart.options = { ...chart.options, inlineNetwork: null };
    /* 图型吃不下这份数据（如把数值表喂给词云）就换成这份数据最合适的图，
       否则画面上只剩「暂无词频数据」这种空图 */
    if (!chartFitsData(chart, records)) {
      const alt = recommendAnalyses(ds)[0];
      if (alt) {
        const why = TEXT_CHART_TYPES.includes(chart.type)
          ? "这份数据没有可用文本"
          : "这份数据没有可用数值列";
        chart.type = alt.type;
        chart.mapping = { ...defaultMapping(alt.type), ...alt.mapping };
        chart.options = {
          ...chart.options,
          ...alt.options,
          inlineNetwork: null,
        };
        if (!chart.nameLocked) chart.name = alt.name;
        toast(`${why}，已改成「${chartType(alt.type).name}」`);
      }
    }
    toast(`已换成「${ds.name}」，${records.length} 行，字段按图型重配`);
  }
  const stale =
    String(chart.style?.subtitle || "").trim() ||
    String(chart.style?.caption || "").trim();
  if (stale) {
    chart.style.subtitle = "";
    chart.style.caption = "";
    toast("图注里描述旧数据的文字已清空，可重新写");
  }
  chart.updatedAt = NOW();
  pushHistory(chart);
  markDirty();
  render();
  return true;
}

/* 通用「把一张表喂给这张图」弹窗：粘表 / 选文件 /（可选）换成已有数据集。
   opts = { title, desc, mode, modes, name, namePlaceholder, datasets:{list,currentId},
            onUse(target), onTable(table, {name, mode}) → true 表示成功，关弹窗 } */
function openDataIntake(opts) {
  const o = {
    title: "换数据",
    desc: "",
    modes: ["plain", "edges"],
    mode: "plain",
    name: "",
    namePlaceholder: "默认：图表名 · 数据",
    datasets: null,
    onUse: null,
    onTable: null,
    ...opts,
  };
  const modes = o.modes?.length ? o.modes : ["plain"];
  const modeLabel = { plain: "普通数据表", edges: "共现边表 → 网络图" };
  const modeSelect = (id) =>
    modes.length > 1
      ? `<select class="select input-sm" id="${id}" style="width:auto">${modes.map((m) => `<option value="${m}" ${m === o.mode ? "selected" : ""}>${modeLabel[m]}</option>`).join("")}</select>`
      : `<input type="hidden" id="${id}" value="${modes[0]}" />`;
  const list = o.datasets?.list || [];
  const d = openModal({
    title: o.title,
    desc: o.desc,
    wide: true,
    body: `
      ${
        o.datasets && list.length
          ? `<div class="mini-title">现在用的是</div>
      <div class="row" style="gap:8px;align-items:center;margin-bottom:4px">
        <select class="select input-sm grow" id="cd-ds">${list.map((x) => `<option value="${x.id}" ${x.id === o.datasets.currentId ? "selected" : ""}>${esc(x.name)}（${x.records.length} 条）</option>`).join("")}</select>
        <button class="btn btn-sm" id="cd-use">换成这个</button>
      </div>
      <p class="tiny faint" style="margin:0 0 12px">只换这张图；其他图还各用各的数据。</p>`
          : ""
      }

      <div class="mini-title" style="margin-top:${o.datasets ? 16 : 0}px">粘一张表</div>
      <p class="tiny faint" style="margin:0 0 8px">在 Excel 里框选表格 → Ctrl+C → 回到这里 Ctrl+V。要带表头。</p>
      <textarea class="textarea" id="cd-paste" style="min-height:132px" placeholder="词A&#9;词B&#9;共现次数&#10;全球&#9;中国&#9;26"></textarea>
      <div class="form-grid" style="margin-top:10px">
        <div class="field"><label>当成什么用</label>${modeSelect("cd-mode")}</div>
        <div class="field"><label>数据名字</label><input class="input input-sm" id="cd-name" value="${esc(o.name)}" placeholder="${esc(o.namePlaceholder)}" /></div>
      </div>
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn btn-sm btn-primary" id="cd-paste-run">用它出图</button></div>

      <div class="mini-title" style="margin-top:18px">或者选个文件</div>
      <div class="row wrap" style="gap:10px;align-items:center">
        <label class="btn btn-sm file-btn">${icon("upload-cloud", "ico-sm")}<span>选文件</span><input type="file" id="cd-file" accept=".xlsx,.xls,.csv,.tsv,.txt" /></label>
        ${modeSelect("cd-file-mode")}
        <span class="tiny faint">xlsx / csv / tsv</span>
      </div>
      <p class="tiny faint" style="margin:8px 0 0">xlsx 有多个工作表时会拼成一张表（多一列「工作表」）。边表：前两列是词、第三列（若有）是权重。</p>

      <div class="notice" style="margin-top:16px">${icon("alert")}<div><strong>图片（表格截图）这里读不了</strong><div class="tiny faint">截图里的数字只能靠认字，机器直接抠会出错。你可以把截图发到对话里、或存进项目文件夹告诉我，我转成表格再导进来——数字我会逐格核对。</div></div></div>`,
    footer: `<button class="btn" data-act="closeModal">关闭</button>`,
  });

  if (o.datasets && list.length) {
    d.querySelector("#cd-use").onclick = () => {
      const target = datasetById(d.querySelector("#cd-ds").value);
      if (!target) {
        toast("找不到这个数据集", "warn");
        return;
      }
      if (o.onUse?.(target) !== false) d.close();
    };
  }

  const takeTable = (table) => {
    const mode = d.querySelector("#cd-mode").value;
    const name = d.querySelector("#cd-name").value.trim();
    if (o.onTable?.(table, { name, mode }) !== false) d.close();
  };

  d.querySelector("#cd-paste-run").onclick = () => {
    const text = d.querySelector("#cd-paste").value.trim();
    if (!text) {
      toast("先粘一张表", "warn");
      return;
    }
    const table = parsePastedTable(text);
    if (!table) {
      toast("没认出表格：至少要有表头和两行，用制表符或逗号分隔", "warn");
      return;
    }
    takeTable(table);
  };

  d.querySelector("#cd-file").onchange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const mode = d.querySelector("#cd-file-mode").value;
    const name = d.querySelector("#cd-name").value.trim();
    try {
      const res = await imp.parseFile(file, { kind: "auto" });
      const table = tableFromParsed(res);
      if (!table) {
        toast("没从这个文件里读出表格", "error");
        return;
      }
      if (!table.fileName) table.fileName = file.name;
      if (o.onTable?.(table, { name, mode }) !== false) d.close();
    } catch (error) {
      console.error("[InkLens chart data]", error);
      toast(`读文件失败：${error.message || error}`, "error");
    }
  };
  return d;
}

/* 工作室：这张图自己的数据 */
function openChartData() {
  const chart = activeChart();
  if (!chart) {
    toast("先打开一张图", "warn");
    return;
  }
  const ds = datasetById(chart.datasetId) || activeDataset();
  const netChart = TABLE_NETWORK_TYPES.includes(chart.type);
  openDataIntake({
    title: "这张图的数据",
    desc: "每张图可以有自己的数据：换成本地已有数据集、粘一张表、或传一个文件。图片见文末说明。",
    modes: ["plain", "edges"],
    mode: netChart ? "edges" : "plain",
    name: `${chart.name} · 数据`,
    datasets: { list: projectDatasets(), currentId: ds?.id },
    onUse: (target) => {
      chart.datasetId = target.id;
      chart.filter = { field: "", value: "" };
      const smart = smartMapping(target, chart.type) || {};
      chart.mapping = { ...defaultMapping(chart.type), ...smart };
      chart.options = { ...chart.options, inlineNetwork: null };
      chart.updatedAt = NOW();
      pushHistory(chart);
      markDirty();
      render();
      toast(`已换成「${target.name}」`);
      return true;
    },
    onTable: (table, { name, mode }) =>
      adoptChartData(chart, table, name || `${chart.name} · 数据`, mode),
  });
}

/* 表格 → 记录：上面几条路共用 */
function intakeRecords(table) {
  const rows = (table.rows || []).filter((r) =>
    Object.values(r).some((v) => String(v ?? "").trim() !== ""),
  );
  if (!rows.length) return null;
  const columns = table.columns || Object.keys(rows[0] || {});
  const records = rows.map((r, i) => ({
    id: uid("r"),
    ...r,
    importedAt: NOW(),
  }));
  return { rows, columns, records };
}

/* 传播网络页：粘一张表 = 直接出这张网络图（边表）或换本页数据源（普通表） */
function adoptNetworkIntake(table, name, mode) {
  const got = intakeRecords(table);
  if (!got) {
    toast("这张表里没有有效行", "error");
    return false;
  }
  const ds = makeDataset(
    got.records,
    "table",
    name || "网络图数据",
    table.fileName || "网络图数据",
  );
  ds.categoryField = imp.detectCategoryColumn(got.columns, got.records);
  doc.datasets.push(ds);
  cache.clear();
  if (mode === "edges") {
    const net = networkFromEdges(ds.records);
    if (!net) {
      toast(
        "边表要两列词（词A / 词B）和可选的权重；普通表请把「当成什么用」改成普通数据表",
        "warn",
      );
      return false;
    }
    ui.network.intake = { dsId: ds.id, net, name: ds.name, at: NOW() };
    markDirty();
    render();
    toast(
      `「${ds.name}」${net.nodes.length} 个节点、${net.links.length} 条边，已画在这页`,
    );
  } else {
    ui.network.intake = null;
    doc.activeDatasetId = ds.id;
    markDirty();
    render();
    toast(`本页数据源换成「${ds.name}」，共现按新表重算`);
  }
  return true;
}

/* 粘一张边表 = 直接在工作室建一张网络图 */
function adoptIntakeChart(table, name) {
  const got = intakeRecords(table);
  if (!got) {
    toast("这张表里没有有效行", "error");
    return false;
  }
  const ds = makeDataset(
    got.records,
    "table",
    name,
    table.fileName || "共现边表",
  );
  ds.categoryField = imp.detectCategoryColumn(got.columns, got.records);
  doc.datasets.push(ds);
  cache.clear();
  const net = networkFromEdges(ds.records);
  if (!net) {
    toast("边表要两列词（词A / 词B）和可选的权重", "warn");
    return false;
  }
  const chart = createChart("network", {
    datasetId: ds.id,
    name,
    mapping: defaultMapping("network"),
    options: { inlineNetwork: net, colorBy: "community" },
    style: { showLegend: false },
  });
  markDirty();
  if (chart) {
    goStudio(chart);
    toast(
      `「${ds.name}」${net.nodes.length} 个节点、${net.links.length} 条边，已建成网络图`,
    );
  }
  return !!chart;
}

/* 传播网络页当前的网络：粘进来的边表优先，否则按数据集算 */
function pageNetwork() {
  const intake = ui.network.intake;
  if (intake?.net?.nodes?.length) return { net: intake.net, intake };
  const ds = activeDataset();
  const net = ds
    ? networkFor(ds, ui.network.kind)
    : { nodes: [], links: [], metrics: [], communities: 0 };
  return { net, intake: null };
}

/* ================= inspector ================= */
function renderInspector() {
  const chart = activeChart();
  if (!chart) return;
  const theme = themeByName(chart.themeId);
  const s = chart.style;
  const tab = ui.studio.tab;
  const pal = paletteOf(theme, s);
  $("#inspector").innerHTML = `
    <div class="inspector-head"><div><h3>图表样式</h3><span class="tiny faint">${esc(chart.name)}</span></div><button class="close-btn" data-act="closeInspector" aria-label="关闭样式面板">${icon("close", "ico-sm")}</button></div>
    <div class="inspector-tabs">
      ${[
        ["data", "数据"],
        ["style", "样式"],
        ["color", "配色"],
        ["axis", "坐标轴"],
        ["export", "导出"],
      ]
        .map(
          ([id, n]) =>
            `<button class="${tab === id ? "active" : ""}" data-act="inspectorTab" data-tab="${id}">${n}</button>`,
        )
        .join("")}
    </div>
    <div class="inspector-body">
      ${tab === "data" ? inspectorData(chart, s) : tab === "color" ? inspectorColors(chart, theme) : tab === "axis" ? inspectorAxis(chart, s) : tab === "export" ? inspectorExport(chart, s) : inspectorStyle(chart, s, theme, pal)}
    </div>`;
  /* 配色页的两个折叠区记住开合状态：换色卡会重绘面板，不能每次都收起来 */
  const boxes = $("#inspector").querySelectorAll(".more-box");
  if (boxes.length) {
    boxes[0].open = !!ui.colorCardsOpen;
    boxes[0].addEventListener("toggle", () => {
      ui.colorCardsOpen = boxes[0].open;
    });
  }
}

function inspectorData(chart, s) {
  const ds = datasetById(chart.datasetId) || activeDataset();
  const fields = fieldsFor(ds);
  const sel = (label, path, value, opts) =>
    `<div class="field"><label>${label}</label><select class="select input-sm" data-bind="${path}">${opts.map((o) => `<option value="${esc(o.key)}" ${String(value) === String(o.key) ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></div>`;
  const no = doc.charts.indexOf(chart) + 1;
  return `
    <div class="field"><label>图表标题</label><input class="input input-sm" value="${esc(chart.name)}" data-bind="name" /></div>
    <div class="field"><label>副标题 / 图注</label><input class="input input-sm" value="${esc(s.subtitle || "")}" data-bind="style.subtitle" placeholder="如：2019–2025 年核心期刊" /></div>
    ${inspectorTable(chart)}
    <details class="more-box"><summary>字段映射 · ${esc(mappingSummary(chart, ds))}</summary>
      <div class="fold-inset">
        ${sel("X 轴 / 类别", "mapping.x", chart.mapping.x, fields)}
        ${sel("Y 轴 / 指标", "mapping.y", chart.mapping.y, fields)}
        ${sel("分组 / 颜色", "mapping.group", chart.mapping.group, [{ key: "", label: "（无）" }, ...fields])}
        ${sel("大小（气泡）", "mapping.size", chart.mapping.size, [{ key: "", label: "（无）" }, ...fields])}
      </div>
    </details>
    <details class="more-box"><summary>聚合与排序 · ${chart.options.aggregate === "sum" ? "求和" : chart.options.aggregate === "mean" ? "均值" : "计数"}</summary>
      <div class="fold-inset">
        <div class="field"><label>聚合方式</label><select class="select input-sm" data-bind="options.aggregate"><option value="count" ${chart.options.aggregate === "count" ? "selected" : ""}>计数</option><option value="sum" ${chart.options.aggregate === "sum" ? "selected" : ""}>求和</option><option value="mean" ${chart.options.aggregate === "mean" ? "selected" : ""}>均值</option></select></div>
        <div class="field-row"><div class="field"><label>排序</label><select class="select input-sm" data-bind="options.sort"><option value="none" ${chart.options.sort === "none" ? "selected" : ""}>原始顺序</option><option value="desc" ${chart.options.sort === "desc" ? "selected" : ""}>降序</option><option value="asc" ${chart.options.sort === "asc" ? "selected" : ""}>升序</option><option value="alpha" ${chart.options.sort === "alpha" ? "selected" : ""}>按名称</option></select></div>
        <div class="field"><label>Top N</label><input class="input input-sm" type="number" min="0" max="60" value="${chart.options.topN ?? 12}" data-bind="options.topN" /></div></div>
      </div>
    </details>
    <details class="more-box"><summary>筛选 · ${chart.filter?.field ? esc(chart.filter.field) : "不筛选"}</summary>
      <div class="fold-inset">
        <div class="field"><label>筛选字段</label><select class="select input-sm" data-bind="filter.field"><option value="">（不筛选）</option>${fields.map((f) => `<option value="${f.key}" ${chart.filter.field === f.key ? "selected" : ""}>${esc(f.label)}</option>`).join("")}</select></div>
        <div class="field"><label>筛选值（留空表示全部）</label><input class="input input-sm" value="${esc(chart.filter.value || "")}" data-bind="filter.value" /></div>
      </div>
    </details>
    <details class="more-box"><summary>数据版本</summary>
      <div class="kv tiny fold-inset"><dt>数据集</dt><dd>${esc(ds?.name || "—")}</dd><dt>版本</dt><dd>v${ds?._ver || 0}</dd><dt>图表版本</dt><dd>v${chart.version || 1}</dd><dt>表号</dt><dd>表 ${no}</dd></div>
    </details>
  `;
}

function inspectorStyle(chart, s, theme, pal) {
  const fontOptions = [
    ["chart", "跟随主题（无衬线）"],
    ["hei", "黑体 / 苹方"],
    ["serif", "宋体 / Serif（论文）"],
    ["kai", "楷体"],
    ["mono", "等宽 Mono"],
  ];
  const numField = (label, path, value, min, max) =>
    `<div class="field"><label>${label}</label><input class="input input-sm" type="number" min="${min}" max="${max}" value="${esc(value)}" data-bind="${path}" /></div>`;
  const colorField = (label, path, value, fallback) =>
    `<div class="field"><label>${label}</label><input type="color" value="${esc(value || fallback)}" data-bind="${path}" aria-label="${label}" /></div>`;
  return `
    <div class="mini-title">文字</div>
    <div class="field"><label>字体</label><select class="select input-sm" data-bind="style.fontFamily">${fontOptions.map(([v, n]) => `<option value="${v}" ${(s.fontFamily || "chart") === v ? "selected" : ""}>${n}</option>`).join("")}</select></div>
    <div class="field-row">${numField("整体字号", "style.fontSize", s.fontSize, 10, 32)}${numField("标题字号", "style.titleSize", s.titleSize, 10, 40)}</div>
    <div class="field-row">${numField("副标题字号", "style.subtitleSize", s.subtitleSize, 10, 26)}${numField("图例字号", "style.legendSize", s.legendSize, 9, 22)}</div>
    <div class="field-row"><div class="field"><label>标题字重</label><select class="select input-sm" data-bind="style.titleWeight">${[400, 500, 600, 700].map((w) => `<option value="${w}" ${Number(s.titleWeight ?? 600) === w ? "selected" : ""}>${w}</option>`).join("")}</select></div>
      <div class="field"><label>X 标签旋转</label><select class="select input-sm" data-bind="style.axisX.rotate"><option value="0" ${!s.axisX.rotate ? "selected" : ""}>水平</option><option value="30" ${Number(s.axisX.rotate) === 30 ? "selected" : ""}>30°</option><option value="45" ${Number(s.axisX.rotate) === 45 ? "selected" : ""}>45°</option><option value="90" ${Number(s.axisX.rotate) === 90 ? "selected" : ""}>90°</option></select></div></div>
    <div class="field-row">${numField("刻度字号", "style.tickSize", s.tickSize, 9, 22)}${numField("数值标签字号", "style.labelSize", s.labelSize, 9, 24)}</div>

    <details class="more-box"><summary>文字与网格颜色</summary>
      <div class="fold-inset">
        <div class="field-row">${colorField("标题颜色", "style.titleColor", s.titleColor, theme.text)}${colorField("正文 / 数值", "style.textColor", s.textColor, theme.text)}</div>
        <div class="field-row">${colorField("刻度 / 注释", "style.mutedColor", s.mutedColor, theme.muted)}${colorField("数据标签", "style.labelColor", s.labelColor, theme.text)}</div>
        <div class="field-row">${colorField("网格线", "style.gridColor", s.gridColor, theme.grid)}${colorField("坐标轴线", "style.axisColor", s.axisColor, theme.axis)}</div>
        <div class="field"><label>背景</label><div class="row" style="gap:8px"><select class="select input-sm grow" data-bind="style.bg"><option value="theme" ${s.bg === "theme" ? "selected" : ""}>跟随主题</option><option value="custom" ${s.bg === "custom" ? "selected" : ""}>自定义颜色</option><option value="transparent" ${s.bg === "transparent" ? "selected" : ""}>透明</option></select>${s.bg === "custom" ? `<input type="color" value="${esc(s.bgColor || theme.background)}" data-bind="style.bgColor" aria-label="背景颜色" />` : ""}</div></div>
        <div class="row" style="margin:0"><button class="btn btn-xs btn-ghost" data-act="resetColors">${icon("undo", "ico-sm")}重置文字与网格颜色</button></div>
      </div>
    </details>

    <details class="more-box"><summary>图形细节 · 圆角 ${s.barRadius} · 线宽 ${s.lineWidth}</summary>
      <div class="fold-inset">
        <div class="field-row"><div class="field"><label>圆角</label><input type="range" min="0" max="12" step="1" value="${s.barRadius}" data-bind="style.barRadius" /></div>
          <div class="field"><label>线宽</label><input type="range" min="0.5" max="5" step="0.5" value="${s.lineWidth}" data-bind="style.lineWidth" /></div></div>
        <div class="field-row"><div class="field"><label>点大小</label><input type="range" min="1" max="10" step="0.5" value="${s.pointSize}" data-bind="style.pointSize" /></div>
          <div class="field"><label class="check" style="min-height:34px"><input type="checkbox" ${s.smooth ? "checked" : ""} data-bind="style.smooth" />平滑曲线</label></div></div>
      </div>
    </details>

    <details class="more-box"><summary>数值标签${s.showLabels ? " · 已显示" : ""}</summary>
      <div class="fold-inset">
        <div class="field"><label class="check"><input type="checkbox" ${s.showLabels ? "checked" : ""} data-bind="style.showLabels" />显示数值标签</label></div>
        <div class="field-row"><div class="field"><label>小数位</label><input class="input input-sm" type="number" min="0" max="4" value="${esc(s.labelDecimals)}" data-bind="style.labelDecimals" /></div>
          <div class="field"><label>后缀</label><input class="input input-sm" value="${esc(s.labelSuffix || "")}" data-bind="style.labelSuffix" placeholder="% 或 条" /></div></div>
      </div>
    </details>

    <details class="more-box"><summary>图例与坐标轴</summary>
      <div class="fold-inset">
        <div class="field-row"><div class="field"><label>图例位置</label><select class="select input-sm" data-bind="style.legendPosition"><option value="right" ${s.legendPosition === "right" ? "selected" : ""}>右侧</option><option value="top" ${s.legendPosition === "top" ? "selected" : ""}>顶部</option><option value="bottom" ${s.legendPosition === "bottom" ? "selected" : ""}>底部</option></select></div>
          <div class="field"><label>显示图例</label><label class="check" style="min-height:34px"><input type="checkbox" ${s.showLegend !== false ? "checked" : ""} data-bind="style.showLegend" />显示</label></div></div>
        <div class="field"><label class="check"><input type="checkbox" ${s.showTitle !== false ? "checked" : ""} data-bind="style.showTitle" />显示标题</label></div>
        <div class="field"><label class="check"><input type="checkbox" ${s.showGrid !== false ? "checked" : ""} data-bind="style.showGrid" />显示网格</label></div>
        <div class="field"><label class="check"><input type="checkbox" ${s.showAxis !== false ? "checked" : ""} data-bind="style.showAxis" />显示坐标轴</label></div>
      </div>
    </details>
  `;
}

function inspectorAxis(chart, s) {
  return `
    <div class="mini-title">X 轴</div>
    <div class="field"><label>轴标题</label><input class="input input-sm" value="${esc(s.axisX.title || "")}" data-bind="style.axisX.title" /></div>
    <div class="field-row"><div class="field"><label>最小值</label><input class="input input-sm" value="${esc(s.axisX.min ?? "")}" data-bind="style.axisX.min" placeholder="自动" /></div>
      <div class="field"><label>最大值</label><input class="input input-sm" value="${esc(s.axisX.max ?? "")}" data-bind="style.axisX.max" placeholder="自动" /></div></div>
    <div class="field"><label class="check"><input type="checkbox" ${s.axisX.log ? "checked" : ""} data-bind="style.axisX.log" />对数轴（X）</label></div>
    <div class="mini-title">Y 轴</div>
    <div class="field"><label>轴标题</label><input class="input input-sm" value="${esc(s.axisY.title || "")}" data-bind="style.axisY.title" /></div>
    <div class="field-row"><div class="field"><label>最小值</label><input class="input input-sm" value="${esc(s.axisY.min ?? "")}" data-bind="style.axisY.min" placeholder="自动" /></div>
      <div class="field"><label>最大值</label><input class="input input-sm" value="${esc(s.axisY.max ?? "")}" data-bind="style.axisY.max" placeholder="自动" /></div></div>
    <div class="field"><label class="check"><input type="checkbox" ${s.axisY.log ? "checked" : ""} data-bind="style.axisY.log" />对数轴（Y）</label></div>
    <div class="mini-title">参考线</div>
    ${(s.referenceLines || []).map((r, i) => `<div class="field-row"><input class="input input-sm" type="number" value="${r.value}" data-act="refValue" data-i="${i}" placeholder="数值" /><button class="btn btn-sm btn-ghost" data-act="removeRef" data-i="${i}">${icon("trash", "ico-sm")}</button></div>`).join("")}
    <button class="btn btn-sm" data-act="addRef">${icon("plus", "ico-sm")}添加参考线</button>
    <div class="mini-title">星号与标注</div>
    <p class="tiny faint">显著性标注由「问卷与实验」结果自动生成；参考线用于均值、阈值或基线。图上不自动添加未经检验的显著性星号。</p>
  `;
}

function inspectorExport(chart, s) {
  const ds = datasetById(chart.datasetId);
  return `
    <div class="mini-title">导出基准</div>
    <p class="tiny faint" style="margin:0 0 10px">所有图表按 1000×560 基准排版：SVG 无损缩放，PNG 以 3 倍输出 3000×1680（含图注），打印时自动适配纸张。</p>
    <div class="mini-title">导出</div>
    <div class="grid" style="gap:8px">
      <button class="btn btn-sm" data-act="exportSvg">${icon("download")}SVG 矢量</button>
      <button class="btn btn-sm" data-act="exportPng">${icon("download")}PNG 300dpi（3×）</button>
      <button class="btn btn-sm" data-act="exportHtml">${icon("download")}交互 HTML</button>
      <button class="btn btn-sm" data-act="exportPdf">${icon("download")}打印 / PDF</button>
    </div>
    <div class="mini-title">样式检查</div>
    ${
      chartWarnings(chart, chartContext(chart))
        .map(
          (w) =>
            `<div class="warn-item">${icon("alert")}<span>${esc(w)}</span></div>`,
        )
        .join("") ||
      `<div class="warn-item ok">${icon("check")}<span>未发现明显问题</span></div>`
    }
    <div class="mini-title">快照</div>
    <button class="btn btn-sm" data-act="snapshot">${icon("template")}保存样式快照</button>
    <div class="code-log" style="margin-top:8px">
      ${
        (chart.snapshots || [])
          .slice()
          .reverse()
          .map(
            (sn) =>
              `<div class="log-row"><span class="t">${dateShort(sn.at)}</span><span class="grow">${esc(sn.note || "样式快照")} · v${sn.dataVersion ?? 0}</span><button class="btn btn-xs" data-act="restoreSnapshot" data-id="${sn.id}">恢复</button></div>`,
          )
          .join("") || `<div class="tiny faint">还没有快照。</div>`
      }
    </div>
    <div class="mini-title">数据版本</div>
    <div class="kv tiny"><dt>数据集</dt><dd>${esc(ds?.name || "—")}</dd><dt>记录数</dt><dd>${ds?.records.length || 0}</dd><dt>版本</dt><dd>v${ds?._ver || 0}</dd></div>
  `;
}

/* 配色页：先管这张图（逐系列颜色、渐变、透明度），整套配色收在折叠里 */
function inspectorColors(chart) {
  const s = chart.style;
  const pal = chartPalette(chart);
  const group = ui.colorGroup || "mine";
  const cards = colorCards(group);
  const open = Number(ui.colorOpen ?? -1);
  const over = !!s.colorOverride;
  const labels = chartSeriesLabels(chart);
  /* 只用到的系列才列出来；网络、词云这类按颜色分组的图保留整板 */
  const paletteDriven = [
    "network",
    "community",
    "path",
    "accountNetwork",
    "bipartite",
    "wordcloud",
    "burst",
    "sankey",
    "chord",
    "treemap",
    "sunburst",
    "river",
    "heatmap",
    "crossHeat",
    "map",
    "calendar",
  ].includes(chart.type);
  const rowCount = paletteDriven
    ? Math.min(8, pal.length)
    : labels.length <= 1
      ? 1
      : Math.min(8, labels.length);
  const single = s.colorMode === "single";
  const chips = [...new Set([...pal, ...appPalette()])].slice(0, 12);
  const current = themeByName(doc.settings.paletteId).name;
  const alphaAll = Math.round(
    Number(s.opacity == null ? 0.9 : s.opacity) * 100,
  );
  return `
    <div class="mini-title">这张图的系列</div>
    <p class="tiny faint" style="margin:0 0 8px">点一行展开：换色、加渐变、调透明度。只影响这张图。</p>
    <div class="fx-global">
      <label class="check"><input type="checkbox" data-act="allGradient" ${s.gradient ? "checked" : ""} />渐变填充（全部系列）</label>
      ${
        s.gradient
          ? `<div class="grad-opts">
        <div><span class="tiny faint">强度</span><div class="segmented" style="width:100%">${[
          ["soft", "轻"],
          ["medium", "中"],
          ["strong", "强"],
        ]
          .map(
            ([v, n]) =>
              `<button class="${(s.gradientStrength || "medium") === v ? "active" : ""}" data-act="gradientStrength" data-v="${v}" style="flex:1">${n}</button>`,
          )
          .join("")}</div></div>
        <div><span class="tiny faint">方向</span><div class="segmented" style="width:100%">${[
          ["auto", "自动"],
          ["v", "纵向"],
          ["h", "横向"],
        ]
          .map(
            ([v, n]) =>
              `<button class="${(s.gradientDirection || "auto") === v ? "active" : ""}" data-act="gradientDirection" data-v="${v}" style="flex:1">${n}</button>`,
          )
          .join("")}</div></div>
      </div>`
          : ""
      }
      <div class="alpha-line"><span>整体透明度</span><input type="range" min="20" max="100" step="5" value="${alphaAll}" data-act="allAlpha" /><em>${alphaAll}%</em></div>
    </div>
    <div class="series-list">
      ${pal
        .slice(0, rowCount)
        .map((c, i) => {
          const fx = seriesFxOf(chart, i);
          return `<div class="series-item${open === i ? " open" : ""}">
          <button class="series-line" data-act="openSeries" data-index="${i}" aria-expanded="${open === i}">
            <span class="series-dot" style="--sc:${esc(c)}"></span>
            <span class="series-name">${esc(seriesNameOf(labels, i))}</span>
            <span class="series-sum">${fx.grad ? "渐变" : "实色"} · ${Math.round(fx.alpha * 100)}%</span>
            <span class="series-caret">${open === i ? "▴" : "▾"}</span>
          </button>
          ${
            open === i
              ? `<div class="series-panel">
            <div class="field"><label>颜色 · 当前 ${esc(c)}</label>
              <div class="swatch-row">${chips.map((x) => `<button class="swatch${String(x).toLowerCase() === String(c).toLowerCase() ? " on" : ""}" style="background:${esc(x)}" data-act="setSeriesColor" data-color="${esc(x)}" data-index="${i}" title="${esc(x)}"></button>`).join("")}<label class="swatch swatch-add" title="自定义颜色">＋<input type="color" value="${esc(c || "#2F5D8A")}" data-act="seriesCustom" data-index="${i}" style="opacity:0;width:0;height:0" /></label></div>
            </div>
            <label class="check" style="margin-bottom:8px"><input type="checkbox" data-act="seriesGradient" data-index="${i}" ${fx.grad ? "checked" : ""} />渐变填充</label>
            <div class="alpha-line"><span>透明度</span><input type="range" min="20" max="100" step="5" value="${Math.round(fx.alpha * 100)}" data-act="seriesAlpha" data-index="${i}" /><em>${Math.round(fx.alpha * 100)}%</em></div>
          </div>`
              : ""
          }
        </div>`;
        })
        .join("")}
    </div>
    <div class="tiny faint" style="margin-top:6px">${rowCount > 1 ? `这张图用到 ${rowCount} 个系列` : "这张图只有一个系列，改第 1 个颜色即可"}</div>
    <div class="field" style="margin-top:10px"><label>颜色怎么分配</label><select class="select input-sm" data-bind="style.colorMode"><option value="category" ${!single && s.colorMode !== "value" ? "selected" : ""}>每个系列一个颜色</option><option value="value" ${s.colorMode === "value" ? "selected" : ""}>按数值深浅渐变</option><option value="single" ${single ? "selected" : ""}>整张图一个颜色</option></select></div>
    ${
      single
        ? `<div class="field"><label>整张图用的颜色</label><div class="swatch-row">${pal
            .slice(0, 8)
            .map(
              (c) =>
                `<button class="swatch${String(s.singleColor || pal[0]).toLowerCase() === c.toLowerCase() ? " on" : ""}" style="background:${esc(c)}" data-act="setSingleColor" data-color="${esc(c)}"></button>`,
            )
            .join("")}</div></div>`
        : ""
    }
    ${over ? `<button class="btn btn-sm btn-ghost" data-act="syncAllColors">${icon("undo", "ico-sm")}还原成整套配色</button>` : ""}

    <details class="more-box">
      <summary>整套配色 · ${esc(current)}${over ? " （这张图单独调过）" : ""}</summary>
      <p class="tiny faint" style="margin:9px 0 8px">点一张色卡，${doc.charts.length} 张图一起换成这套。整篇论文的配色就这一个开关。</p>
      <div class="palette-strip">${pal
        .slice(0, 8)
        .map(
          (c) => `<span style="background:${esc(c)}" title="${esc(c)}"></span>`,
        )
        .join("")}</div>
      <div class="segmented" style="width:100%;margin:9px 0">${[
        ["mine", "我的色卡"],
        ["journal", "经典期刊"],
        ["dake", "大康合集"],
      ]
        .map(
          ([v, n]) =>
            `<button class="${group === v ? "active" : ""}" data-act="colorGroup" data-group="${v}" style="flex:1">${n}</button>`,
        )
        .join("")}</div>
      <div class="color-cards">${cards
        .map(
          (
            t,
          ) => `<button class="color-card${t.id === doc.settings.paletteId ? " active" : ""}" data-act="applyPalette" data-id="${t.id}" title="${esc(t.desc || t.name)}">
        <span class="cc-name">${esc(t.name)}${t.id === doc.settings.paletteId ? `<em>整套</em>` : ""}</span>
        <span class="cc-strip">${t.colors
          .slice(0, 8)
          .map((c) => `<i style="background:${esc(c)}"></i>`)
          .join("")}</span>
      </button>`,
        )
        .join("")}</div>
    </details>

    <details class="more-box">
      <summary>更多：我的主题 / 我的模板 / 导入导出</summary>
      <div class="mini-title">我的主题</div>
      ${(doc.themes || []).map((t) => `<div class="row-between tiny" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(t.name)}</span><span class="row"><button class="btn btn-xs" data-act="useCustomTheme" data-id="${t.id}">应用</button><button class="btn btn-xs btn-ghost" data-act="deleteTheme" data-id="${t.id}">${icon("trash", "ico-sm")}</button></span></div>`).join("") || `<div class="tiny faint">还没有自定义主题。</div>`}
      <button class="btn btn-sm" style="margin-top:8px" data-act="saveTheme">${icon("plus", "ico-sm")}保存当前颜色为我的主题</button>
      <div class="mini-title">我的模板</div>
      ${
        (doc.templates || [])
          .slice()
          .reverse()
          .slice(0, 8)
          .map(
            (t) =>
              `<div class="row-between tiny" style="padding:6px 0;border-bottom:1px solid var(--line)"><span class="ellipsis" style="max-width:62%">${esc(t.name)}</span><span class="row"><button class="btn btn-xs" data-act="useTemplate" data-id="${t.id}">套用</button></span></div>`,
          )
          .join("") ||
        `<div class="tiny faint">还没有模板。工作室工具栏的「存模板」会保存当前图型与样式。</div>`
      }
      <div class="mini-title">导入导出</div>
      <div class="grid" style="gap:8px">
        <button class="btn btn-sm" data-act="exportThemeJson">${icon("download")}导出配色 JSON</button>
        <button class="btn btn-sm" data-act="exportThemeCss">${icon("download")}导出 CSS 变量</button>
        <button class="btn btn-sm" data-act="importTheme">${icon("import")}导入配色</button>
      </div>
    </details>
    <div class="notice" style="margin-top:12px">${icon("lock")}<div>渐变与透明度只影响这一张图；换整套配色会覆盖颜色，但不动渐变设置。</div></div>
  `;
}

/* ================= coding stats ================= */
function codingStats() {
  const units = [];
  let disputes = 0;
  const order = (doc.codebook?.categories || []).map((c) => c.id);
  Object.entries(doc.codings || {}).forEach(([id, c]) => {
    const a = c.coderA?.[0] ?? null;
    const b = c.coderB?.[0] ?? null;
    if (a || b) units.push({ id, coders: [a, b].filter(Boolean) });
    if (a && b && a !== b) disputes++;
  });
  const both = units.filter((u) => u.coders.length === 2);
  const alphaNom = st.krippendorffNominal(both);
  const ordered = both.map((u) => ({
    coders: u.coders.map((c) => {
      const i = order.indexOf(c);
      return i < 0 ? c : i + 1;
    }),
  }));
  const alphaOrd = ordered.length
    ? st.krippendorffOrdinal(ordered)
    : { alpha: NaN };
  const a = both
    .map((u) => order.indexOf(u.coders[0]) + 1)
    .filter((n) => n > 0);
  const b = both
    .map((u) => order.indexOf(u.coders[1]) + 1)
    .filter((n) => n > 0);
  const hol =
    a.length === b.length && a.length ? st.holsti(a, b) : { holsti: NaN };
  return {
    alpha: alphaNom.alpha,
    alphaOrd: alphaOrd.alpha,
    holsti: hol.holsti,
    units: both.length,
    disputes,
    total: units.length,
  };
}

/* ================= shared bits + placeholder for part 2 ================= */
function emptyPage(title, desc, action = "") {
  return `<div class="page"><div class="empty"><div class="empty-icon">${icon("chart")}</div><h3>${esc(title)}</h3><p>${esc(desc)}</p>${action}</div></div>`;
}

/* ================= content analysis / coding ================= */
function renderCoding() {
  const ds = activeDataset();
  const cats = doc.codebook?.categories || [];
  const rated = Object.keys(doc.codings || {}).length;
  const stats = codingStats();
  const tab = ui.coding.tab;
  return `<div class="page wide">
    <div class="page-head">
      <div><div class="eyebrow">Content Analysis</div><h1>内容分析</h1><p class="page-sub">编码本、双人编码、信度与争议协商。编码日志记录每一次修改，α 与 Holsti 自动计算。</p></div>
      <div class="page-actions">${pageDatasetSwitch()}<button class="btn" data-act="codingChart">${icon("chart")}信度 / 分布图</button><button class="btn btn-primary" data-act="codingTab" data-tab="workspace">${icon("coding")}开始编码</button></div>
    </div>
    <div class="grid grid-4">
      <div class="card kpi"><span class="kpi-label">编码本类目</span><span class="kpi-value">${cats.length}</span><span class="tiny faint">${esc(doc.codebook.units || "编码单元")}</span></div>
      <div class="card kpi"><span class="kpi-label">已编码单元</span><span class="kpi-value">${rated}<small>/ ${ds?.records.length || 0}</small></span><span class="tiny faint">含单人与双人</span></div>
      <div class="card kpi"><span class="kpi-label">Krippendorff's α</span><span class="kpi-value" style="color:${stats.alpha >= 0.8 ? "var(--success)" : "var(--gold)"}">${Number.isFinite(stats.alpha) ? stats.alpha.toFixed(3) : "—"}</span><span class="tiny faint">名义变量 · ≥ .80 可接受</span></div>
      <div class="card kpi"><span class="kpi-label">争议样本</span><span class="kpi-value">${stats.disputes}</span><span class="tiny faint">双人结果不一致</span></div>
    </div>
    <div class="tabs" style="margin:18px 0 16px">
      ${[
        ["workspace", "编码工作台"],
        ["codebook", "编码本"],
        ["reliability", "信度与争议"],
        ["log", "编码日志"],
      ]
        .map(
          ([id, n]) =>
            `<button class="${tab === id ? "active" : ""}" data-act="codingTab" data-tab="${id}">${n}</button>`,
        )
        .join("")}
    </div>
    ${tab === "codebook" ? codingCodebook(cats) : tab === "reliability" ? codingReliability(stats) : tab === "log" ? codingLog() : codingWorkspace(ds, cats)}
  </div>`;
}

/* 编码本为空时，按表里的分类列一键建类目：挑取值 2–12 个、平均字数不长的文字列。 */
function codebookColumnName(ds) {
  if (!ds || !(ds.records || []).length) return "";
  if (ds.categoryField) return ds.categoryField;
  return (
    imp.detectCategoryColumn(Object.keys(ds.records[0] || {}), ds.records) || ""
  );
}

function codingWorkspace(ds, cats) {
  if (!ds) return emptyPage("还没有数据集", "导入文献后开始编码。");
  const records = ds.records;
  const idx = Math.min(ui.coding.index || 0, Math.max(0, records.length - 1));
  const rec = records[idx];
  if (!rec) return emptyPage("没有可编码的记录", "先导入数据。");
  const coder = ui.coding.coder;
  const cur = (doc.codings[rec.id]?.[coder] || [])[0] || "";
  const doneA = records.filter((r) => doc.codings[r.id]?.coderA?.length).length;
  const doneB = records.filter((r) => doc.codings[r.id]?.coderB?.length).length;
  return `<div class="split">
    <div>
      <div class="card">
        <div class="row-between" style="margin-bottom:12px">
          <div class="row"><strong style="font-size:17px">编码员</strong>
            <div class="segmented"><button class="${coder === "coderA" ? "active" : ""}" data-act="codingCoder" data-coder="coderA">A · 我</button><button class="${coder === "coderB" ? "active" : ""}" data-act="codingCoder" data-coder="coderB">B · 第二位编码员</button></div>
          </div>
          <span class="tiny faint">A 完成 ${doneA}/${records.length} · B 完成 ${doneB}/${records.length}</span>
        </div>
        <div class="coding-unit">
          <div class="u-title">${esc(rec.title)}</div>
          <div class="u-meta">${esc(rec.journal || rec.source || "")} ${rec.year ? "· " + esc(rec.year) : ""} ${rec.authors?.length ? "· " + esc(rec.authors.join("、")) : ""} · 单元 ${idx + 1}/${records.length}</div>
          <div class="u-text">${esc(rec.abstract || rec.text || "（该记录没有摘要或正文）")}</div>
          <div class="divider soft"></div>
          <div class="tiny faint">选择最符合主导倾向的一个类目（单编保证 α 可计算）：</div>
          ${
            cats.length
              ? `<div class="code-picker">
            ${cats.map((c) => `<button class="code-pill ${cur === c.id ? "on" : ""}" data-act="toggleCode" data-cat="${c.id}"><span class="code-dot" style="background:${c.color}"></span>${esc(c.name)}</button>`).join("")}
          </div>`
              : `<div class="notice warn">${icon("alert")}<div>编码本里还没有类目，所以这里没得选。可以按这张表里的分类列一键成类目，也可以自己写操作性定义。<div class="row" style="margin-top:8px;gap:8px"><button class="btn btn-sm btn-primary" data-act="codebookFromColumn">按「${esc(codebookColumnName(ds) || "分类")}」列生成类目</button><button class="btn btn-sm" data-act="codingTab" data-tab="codebook">去编码本新建</button></div></div></div>`
          }
        </div>
        <div class="row wrap" style="margin-top:14px">
          <button class="btn btn-sm" data-act="codingIndex" data-delta="-1" ${idx === 0 ? "disabled" : ""}>← 上一条</button>
          <button class="btn btn-sm" data-act="codingIndex" data-delta="1" ${idx >= records.length - 1 ? "disabled" : ""}>下一条 →</button>
          <span class="grow"></span>
          <span class="tiny faint">${doc.codings[rec.id] ? "已保存，可随时修改" : "尚未编码"}</span>
          <button class="btn btn-sm btn-ghost" data-act="openRecord" data-id="${rec.id}">查看完整记录</button>
        </div>
      </div>
      <div class="notice" style="margin-top:12px">${icon("lock")}<div>编码数据只保存在本机。若研究涉及个人信息，请先化名并去标识化，再开始编码。</div></div>
    </div>
    <div>
      <div class="card">
        <div class="card-title" style="font-size:17px;margin-bottom:8px">编码进度</div>
        <div class="meter"><span style="width:${(doneA / Math.max(1, records.length)) * 100}%"></span></div>
        <div class="tiny faint" style="margin:6px 0 14px">A：${pct(doneA / Math.max(1, records.length))}</div>
        <div class="meter gold"><span style="width:${(doneB / Math.max(1, records.length)) * 100}%"></span></div>
        <div class="tiny faint" style="margin:6px 0 0">B：${pct(doneB / Math.max(1, records.length))}</div>
        <div class="divider"></div>
        <div class="card-title" style="font-size:17px;margin-bottom:8px">单元导航</div>
        <div class="code-log">
          ${records
            .slice(0, 30)
            .map(
              (
                r,
                i,
              ) => `<button class="log-row" style="border:0;background:transparent;width:100%;text-align:left;cursor:pointer" data-act="codingJump" data-i="${i}">
            <span class="t">${String(i + 1).padStart(2, "0")}</span><span class="grow ellipsis">${esc(r.title)}</span><span class="tiny" style="color:${doc.codings[r.id]?.coderA ? "var(--success)" : "var(--faint)"}">${doc.codings[r.id]?.coderA ? "A✓" : ""}${doc.codings[r.id]?.coderB ? " B✓" : ""}</span>
          </button>`,
            )
            .join("")}
        </div>
      </div>
    </div>
  </div>`;
}

function codingCodebook(cats) {
  return `<div class="split">
    <div class="card">
      <div class="card-head"><div><div class="card-title">类目体系</div><div class="card-desc">类目应互斥且穷尽。修改会记录版本，已编码单元保留原类目名。</div></div><button class="btn btn-sm" data-act="addCategory">${icon("plus")}添加类目</button></div>
      <div class="codebook-list">
        ${
          cats
            .map(
              (c) => `<div class="code-item">
          <span class="code-dot" style="background:${c.color}"></span>
          <div class="grow"><input class="input input-sm" value="${esc(c.name)}" data-act="editCat" data-id="${c.id}" data-field="name" aria-label="类目名称" />
            <input class="input input-sm" style="margin-top:5px;font-size:14px" value="${esc(c.desc || "")}" data-act="editCat" data-id="${c.id}" data-field="desc" placeholder="操作性定义与示例" aria-label="类目定义" /></div>
          <input type="color" value="${c.color}" data-act="editCat" data-id="${c.id}" data-field="color" style="width:34px;height:34px;padding:2px;border:1px solid var(--line);border-radius:8px;background:transparent" aria-label="类目颜色" />
          <button class="btn btn-xs btn-ghost" data-act="deleteCat" data-id="${c.id}" aria-label="删除类目">${icon("trash", "ico-sm")}</button>
        </div>`,
            )
            .join("") ||
          `<div class="empty" style="padding:26px"><p>还没有类目。添加第一个编码类目。</p></div>`
        }
      </div>
      <div class="divider"></div>
      <div class="grid grid-2">
        <div class="field"><label>编码单元</label><input class="input input-sm" value="${esc(doc.codebook.units || "")}" data-act="codebookMeta" data-field="units" /></div>
        <div class="field"><label>版本</label><input class="input input-sm" value="${doc.codebook.version || 1}" data-act="codebookMeta" data-field="version" type="number" /></div>
      </div>
      <div class="field" style="margin-top:10px"><label>编码本说明 / 预试记录</label><textarea class="textarea" data-act="codebookMeta" data-field="note">${esc(doc.codebook.note || "")}</textarea></div>
    </div>
    <div class="card">
      <div class="card-title" style="font-size:17px">类目分布</div>
      <p class="tiny faint" style="margin:5px 0 12px">基于当前编码结果（编码员 A 优先）。</p>
      ${cats
        .map((c) => {
          const n = (activeDataset()?.records || []).filter((r) =>
            (doc.codings[r.id]?.coderA || []).includes(c.id),
          ).length;
          const total = Math.max(1, Object.keys(doc.codings).length);
          return `<div class="stat-line"><span class="row"><span class="code-dot" style="background:${c.color}"></span>${esc(c.name)}</span><span class="v">${n}（${pct(n / total)}）</span></div>
        <div class="meter" style="margin:4px 0 10px"><span style="width:${(n / total) * 100}%;background:${c.color}"></span></div>`;
        })
        .join("")}
    </div>
  </div>`;
}

function codingReliability(stats) {
  const units = Object.entries(doc.codings || {})
    .map(([id, c]) => ({ id, a: c.coderA?.[0], b: c.coderB?.[0] }))
    .filter((u) => u.a && u.b);
  const disputes = units.filter((u) => u.a !== u.b);
  return `<div class="grid grid-2">
    <div class="card">
      <div class="card-head"><div><div class="card-title">信度指标</div><div class="card-desc">α 采用名义变量；Holsti 仅作辅助报告。</div></div><span class="badge ${stats.alpha >= 0.8 ? "green" : "gold"}">${Number.isFinite(stats.alpha) ? (stats.alpha >= 0.8 ? "达到可接受" : "需检查类目") : "待编码"}</span></div>
      <div class="reliability">
        <div class="r-item ${stats.alpha >= 0.8 ? "good" : "warn"}"><b>${Number.isFinite(stats.alpha) ? stats.alpha.toFixed(3) : "—"}</b><span>Krippendorff's α</span></div>
        <div class="r-item"><b>${Number.isFinite(stats.holsti) ? stats.holsti.toFixed(3) : "—"}</b><span>Holsti 一致率</span></div>
        <div class="r-item"><b>${stats.units}</b><span>双编单元</span></div>
      </div>
      <div class="divider"></div>
      <p class="small muted">α ≥ .80 通常可接受；.67–.80 仅适合探索性研究。若 α 偏低，先检查类目定义是否互斥、编码员是否完成培训，再考虑修订编码本并重新编码。</p>
      <div class="row" style="margin-top:12px"><button class="btn btn-sm" data-act="codingChart" data-kind="reliability">${icon("chart", "ico-sm")}生成一致性图</button></div>
    </div>
    <div class="card">
      <div class="card-head"><div><div class="card-title">争议样本</div><div class="card-desc">双人结果不一致，需协商并记录理由。</div></div><span class="badge gold">${disputes.length}</span></div>
      <div class="code-log">
        ${
          disputes
            .slice(0, 20)
            .map((u) => {
              const rec = activeDataset()?.records.find((r) => r.id === u.id);
              return `<div class="log-row"><span class="t">${esc(u.id.slice(0, 6))}</span><span class="grow"><div class="ellipsis">${esc(rec?.title || u.id)}</div><div class="tiny faint">A：${esc(catName(u.a))} · B：${esc(catName(u.b))}</div></span><button class="btn btn-xs" data-act="openRecord" data-id="${u.id}">协商</button></div>`;
            })
            .join("") ||
          `<div class="tiny faint" style="padding:10px 0">没有争议样本。</div>`
        }
      </div>
    </div>
  </div>`;
}

function codingLog() {
  return `<div class="card"><div class="card-head"><div><div class="card-title">编码日志</div><div class="card-desc">记录编码、修改与协商；导出时随附录提交。</div></div><button class="btn btn-sm" data-act="exportCodingLog">${icon("download")}CSV</button></div>
    <div class="code-log" style="max-height:520px">
      ${
        (doc.codingLog || [])
          .slice()
          .reverse()
          .map(
            (l) =>
              `<div class="log-row"><span class="t">${dateShort(l.at)}</span><span class="tiny">${esc(l.actor || "")}</span><span class="grow">${esc(l.action || "")} · ${esc(catName(l.detail) || l.detail || "")}</span></div>`,
          )
          .join("") || `<div class="tiny faint">暂无日志。</div>`
      }
    </div></div>`;
}

/* ================= network ================= */
function renderNetwork() {
  const ds = activeDataset();
  if (!ds) return emptyPage("还没有数据", "导入文献或平台文本后分析传播网络。");
  const kind = ui.network.kind;
  const { net, intake } = pageNetwork();
  const top = net.metrics.slice(0, 12);
  return `<div class="page wide">
    <div class="page-head">
      <div><div class="eyebrow">Networks</div><h1>传播网络</h1><p class="page-sub">关键词共现、作者合作、账号—平台二模网络。节点与边定义写在图注里，中心度与社区可以复核。</p></div>
      <div class="page-actions">${pageDatasetSwitch()}<button class="btn" data-act="exportNetworkCsv">${icon("download")}指标 CSV</button><button class="btn btn-primary" data-act="createNetworkChart">${icon("chart")}加入工作室</button></div>
    </div>
    <div class="card tight" style="margin-bottom:14px">
      <div class="row wrap">
        <div class="field" style="min-width:220px"><label>网络类型</label><select class="select input-sm" data-act="networkKind">
          ${[
            ["keyword", "关键词共现"],
            ["author", "作者合作"],
            ["account", "账号—关键词"],
            ["bipartite", "账号—平台二模"],
            ["cooccurrence-text", "正文共现"],
          ]
            .map(
              ([v, n]) =>
                `<option value="${v}" ${kind === v ? "selected" : ""}>${n}</option>`,
            )
            .join("")}
        </select></div>
        <div class="field"><label>节点上限</label><input class="input input-sm" type="number" value="${ui.network.limit}" data-act="networkLimit" style="width:90px" /></div>
        <div class="field"><label>最小共现</label><input class="input input-sm" type="number" value="${ui.network.minPair}" data-act="networkMinPair" style="width:90px" /></div>
        <button class="btn btn-sm" data-act="networkIntake" title="粘一张共现边表（词A / 词B / 共现次数），或选个文件；也可以换成已有数据集">${icon("import", "ico-sm")}粘一张表</button>
        ${intake ? `<span class="chip active" style="align-self:flex-end">数据：${esc(intake.name)} <span class="rm" data-act="clearNetworkIntake" style="cursor:pointer" title="回到按数据集算的共现">×</span></span>` : ""}
        <span class="grow"></span>
        <div class="kpi"><span class="kpi-label">节点 / 边</span><span style="font-size:20px;font-weight:600">${net.nodes.length} / ${net.links.length}</span></div>
        <div class="kpi"><span class="kpi-label">社区</span><span style="font-size:20px;font-weight:600">${net.communities}</span></div>
        <button class="btn btn-sm" data-act="networkRefresh">${icon("spark")}重算</button>
      </div>
    </div>
    <div class="split">
      <div class="chart-stage">
        <div class="chart-frame" id="network-stage" aria-label="网络图"></div>
        ${net.nodes.length ? "" : `<div class="chart-cta">${icon("alert", "ico-sm")}<span>这页还没有网络：粘一张共现边表就能出图。</span><button class="btn btn-sm btn-primary" data-act="networkIntake">粘一张表</button></div>`}
        <div class="chart-caption"><span class="cap-title">图 · ${intake ? esc(intake.name) : esc(netKindName(kind))}</span><span>节点大小 = 度；颜色 = 社区；N = ${net.nodes.length}</span><span>${intake ? "共现边表" : esc(ds.name)}</span></div>
      </div>
      <div class="card">
        <div class="card-head"><div><div class="card-title" style="font-size:17px">中心度与社区</div><div class="card-desc">前 12 位节点；介数为归一化值。</div></div></div>
        <div class="table-wrap" style="max-height:520px"><table class="data"><thead><tr><th>节点</th><th class="num">度</th><th class="num">介数</th><th class="num">社区</th></tr></thead><tbody>
          ${top.map((m) => `<tr><td class="row-title">${esc(m.id)}</td><td class="num">${m.degree}</td><td class="num">${(m.betweenness || 0).toFixed(3)}</td><td class="num">${(m.community ?? 0) + 1}</td></tr>`).join("") || `<tr><td colspan="4" class="table-empty">暂无网络</td></tr>`}
        </tbody></table></div>
        <div class="notice" style="margin-top:12px">${icon("alert")}<div>网络指标对删边阈值敏感。报告时请同时写明节点/边定义、时间窗与最小共现次数。</div></div>
      </div>
    </div>
  </div>`;
}

function netKindName(k) {
  return (
    {
      keyword: "关键词共现网络",
      author: "作者合作网络",
      account: "账号—关键词网络",
      bipartite: "账号—平台二模网络",
      "cooccurrence-text": "正文共现网络",
    }[k] || k
  );
}

function mountNetworkChart() {
  const host = $("#network-stage");
  const ds = activeDataset();
  if (!host || !ds) return;
  const { net } = pageNetwork();
  const chart = {
    id: "net-preview",
    type: "network",
    name: "网络",
    themeId: doc.settings.chartTheme,
    mapping: { x: "keywords", y: "__count__", group: "" },
    filter: { field: "", value: "" },
    style: clone(DEFAULT_STYLE),
    options: { networkKind: ui.network.kind, colorBy: "community" },
  };
  renderChart(host, chart, {
    records: ds.records,
    dataset: ds,
    theme: themeOf(chart),
    style: chart.style,
    analytics: analyticsFor(ds),
    extra: { network: net },
  });
}

/* ================= survey ================= */
const SURVEY_META = new Set([
  "id",
  "title",
  "authors",
  "institutions",
  "journal",
  "year",
  "keywords",
  "abstract",
  "references",
  "doi",
  "text",
  "source",
  "account",
  "publishedAt",
  "category",
  "region",
  "tags",
  "importedAt",
  "demo",
  "sentimentLabel",
  "reposts",
  "comments",
  "likes",
]);
function numericCols(ds) {
  if (!ds) return [];
  const cols = Object.keys(ds.records[0] || {});
  return cols.filter(
    (c) =>
      !SURVEY_META.has(c) &&
      !c.startsWith("_") &&
      ds.records.filter((r) => Number.isFinite(st.toNumber(r[c]))).length >=
        ds.records.length * 0.6,
  );
}
function categoricalCols(ds) {
  if (!ds) return [];
  const cols = Object.keys(ds.records[0] || {});
  const num = new Set(numericCols(ds));
  return cols.filter(
    (c) =>
      !SURVEY_META.has(c) &&
      !c.startsWith("_") &&
      !num.has(c) &&
      ds.records.some((r) => !st.isMissing(r[c])),
  );
}
function surveyDatasets() {
  return projectDatasets().filter((d) => d.kind === "survey");
}

function surveyLikert(ds) {
  const nums = numericCols(ds).filter((c) => {
    const vals = st.columnValues(ds.records, c);
    return vals.length && vals.every((v) => v >= 1 && v <= 5) && c !== "编号";
  });
  const likert = nums.map((c) => {
    const vals = st.columnValues(ds.records, c);
    const dist = {};
    vals.forEach((v) => {
      dist[v] = (dist[v] || 0) + 1;
    });
    return {
      name: c.replace(/^Q\d+_/, ""),
      column: c,
      dist,
      n: vals.length,
      mean: vals.length ? st.mean(vals) : NaN,
    };
  });
  /* Respondents who answered at least one item; blank cells are missing, not 0. */
  const likertN = ds.records.filter((r) =>
    nums.some((c) => Number.isFinite(st.toNumber(r[c]))),
  ).length;
  return { likert, likertN };
}

function surveyGroupMeans(ds) {
  if (!ds) return [];
  const group =
    ui.survey.group || categoricalCols(ds).find((c) => c !== "编号") || "";
  const metric =
    ui.survey.metric ||
    numericCols(ds).find((c) => !/^Q\d/.test(c)) ||
    numericCols(ds)[0];
  if (!group || !metric) return [];
  const { groups } = st.groupValues(ds.records, group, metric);
  return [...groups.entries()]
    .filter(([, v]) => v.length >= 2)
    .slice(0, 8)
    .map(([name, vals]) => {
      const n = vals.length;
      const mean = vals.reduce((s, v) => s + v, 0) / n;
      const sd = Math.sqrt(
        vals.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, n - 1),
      );
      return { name, n, mean, sd, se: sd / Math.sqrt(n) };
    });
}

function surveyActive() {
  const ds = activeDataset();
  if (ds?.kind === "survey") return ds;
  return surveyDatasets()[0] || ds;
}

function renderSurvey() {
  const ds = surveyActive();
  if (!ds || ds.kind !== "survey")
    return emptyPage(
      "还没有问卷数据",
      "导入问卷 Excel / CSV；每一列题项都会保留。",
      `<button class="btn btn-primary" data-act="openImport" data-kind="survey">导入问卷</button>`,
    );
  const nums = numericCols(ds).filter((c) => c !== "编号");
  const cats = categoricalCols(ds).filter((c) => c !== "编号");
  const tab = ui.survey.tab;
  const likert = surveyLikert(ds);
  const alpha = st.cronbachRecords(
    ds.records,
    likert.likert.map((it) => it.column),
  );
  return `<div class="page wide">
    <div class="page-head">
      <div><div class="eyebrow">Survey & Experiment</div><h1>问卷与实验</h1><p class="page-sub">描述统计、量表信度、t 检验 / 方差分析、卡方、相关与回归。结果能直接变成误差线图、森林图和三线表。</p></div>
      <div class="page-actions"><button class="btn" data-act="surveyChartLikert">${icon("chart")}Likert 图</button><button class="btn btn-primary" data-act="nav" data-page="report">${icon("report")}写入报告</button></div>
    </div>
    <div class="card tight" style="margin-bottom:14px"><div class="row wrap">
      <div class="field" style="min-width:240px"><label>问卷数据集</label><select class="select input-sm" data-act="selectSurveyDataset">${surveyDatasets()
        .map(
          (d) =>
            `<option value="${d.id}" ${d.id === ds.id ? "selected" : ""}>${esc(d.name)}（N=${d.records.length}）</option>`,
        )
        .join("")}</select></div>
      <div class="kpi"><span class="kpi-label">样本量</span><span style="font-weight:600">${ds.records.length}</span></div>
      <div class="kpi"><span class="kpi-label">数值变量</span><span style="font-weight:600">${nums.length}</span></div>
      <div class="kpi"><span class="kpi-label">量表 α</span><span style="font-weight:600">${Number.isFinite(alpha.alpha) ? alpha.alpha.toFixed(3) : "—"}</span></div>
      <span class="grow"></span><span class="badge green">用户数据</span>
    </div></div>
    <div class="tabs">${[
      ["desc", "描述与信度"],
      ["compare", "差异检验"],
      ["cross", "交叉表 / 卡方"],
      ["corr", "相关"],
      ["reg", "回归"],
    ]
      .map(
        ([id, n]) =>
          `<button class="${tab === id ? "active" : ""}" data-act="surveyTab" data-tab="${id}">${n}</button>`,
      )
      .join("")}</div>
    <div class="section">${tab === "desc" ? surveyDesc(ds, nums, likert, alpha) : tab === "compare" ? surveyCompare(ds, nums, cats) : tab === "cross" ? surveyCross(ds, cats) : tab === "corr" ? surveyCorr(ds, nums) : surveyReg(ds, nums)}</div>
  </div>`;
}

function surveyDesc(ds, nums, likert, alpha) {
  return `<div class="grid grid-2">
    <div class="card"><div class="card-head"><div><div class="card-title">描述统计</div><div class="card-desc">均值、标准差、极值与缺失。</div></div><button class="btn btn-xs" data-act="surveyChartMeans">${icon("chart", "ico-sm")}误差线</button></div>
      <div class="table-wrap"><table class="data"><thead><tr><th>变量</th><th class="num">有效 N</th><th class="num">缺失</th><th class="num">均值</th><th class="num">标准差</th><th class="num">最小</th><th class="num">最大</th></tr></thead><tbody>
        ${nums
          .map((c) => {
            /* Blank cells are missing values: they count in 缺失, never as 0. */
            const vals = st.columnValues(ds.records, c);
            const fix = (x, d) => (Number.isFinite(x) ? x.toFixed(d) : "—");
            const lo = vals.length ? Math.min(...vals) : NaN;
            const hi = vals.length ? Math.max(...vals) : NaN;
            return `<tr><td class="row-title">${esc(c)}</td><td class="num">${vals.length}</td><td class="num">${ds.records.length - vals.length}</td><td class="num">${fix(st.mean(vals), 2)}</td><td class="num">${fix(st.sd(vals), 2)}</td><td class="num">${fix(lo, 1)}</td><td class="num">${fix(hi, 1)}</td></tr>`;
          })
          .join("")}
      </tbody></table></div>
    </div>
    <div class="card"><div class="card-head"><div><div class="card-title">量表信度</div><div class="card-desc">Cronbach's α，≥ .70 可接受。</div></div><span class="badge ${alpha.alpha >= 0.7 ? "green" : "gold"}">${Number.isFinite(alpha.alpha) ? alpha.alpha.toFixed(3) : "—"}</span></div>
      <div class="three-line-wrap"><table class="three-line"><thead><tr><th>题项</th><th class="num">有效 n</th><th class="num">均值</th><th class="num">1–5 分布</th></tr></thead><tbody>
        ${(likert.likert || []).map((item) => `<tr><td>${esc(item.name)}</td><td class="num">${item.n}</td><td class="num">${item.mean.toFixed(2)}</td><td class="num">${[1, 2, 3, 4, 5].map((k) => item.dist[k] || 0).join(" / ")}</td></tr>`).join("") || `<tr><td colspan="4" class="table-empty">未识别到 1–5 量表题</td></tr>`}
      </tbody></table></div>
      <div class="row" style="margin-top:12px"><button class="btn btn-sm" data-act="surveyChartLikert">${icon("chart", "ico-sm")}Likert 堆叠图</button><span class="tiny faint">α 按全部题项都作答的 ${alpha.n} 份计算（有空白的整份剔除）</span><span class="tiny faint">α = k/(k−1) × (1 − Σσ²ᵢ/σ²ₜ)</span></div>
    </div>
  </div>`;
}

function surveyCompare(ds, nums, cats) {
  const group = ui.survey.group || cats[0] || "";
  const metric =
    ui.survey.metric || nums.find((n) => !/^Q\d/.test(n)) || nums[0] || "";
  /* A record with a blank group or a blank value is missing: it is left out, not read as 0. */
  const { groups, missing } = st.groupValues(ds.records, group, metric);
  const arr = [...groups.entries()].filter(([, v]) => v.length >= 2);
  const validN = arr.reduce((s, [, v]) => s + v.length, 0);
  const result =
    arr.length === 2
      ? st.tTest(arr[0][1], arr[1][1])
      : arr.length > 2
        ? st.anova(arr.map(([name, values]) => ({ name, values })))
        : { error: "需要至少两组、每组 2 个观测" };
  return `<div class="card">
    <div class="card-head"><div><div class="card-title">组间差异</div><div class="card-desc">两组用 Welch t 检验，三组及以上用单因素方差分析；报告效应量与置信区间。</div></div><button class="btn btn-sm" data-act="surveyChartSig">${icon("chart")}显著性图</button></div>
    <div class="grid grid-2" style="margin-bottom:14px">
      <div class="field"><label>分组变量</label><select class="select input-sm" data-act="surveyGroup">${cats.map((c) => `<option ${group === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
      <div class="field"><label>数值变量</label><select class="select input-sm" data-act="surveyMetric">${nums.map((c) => `<option ${metric === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
    </div>
    <p class="tiny faint" style="margin-bottom:10px">有效 N = ${validN}；分组或数值为空的 ${missing} 份按缺失剔除，不计为 0。</p>
    ${
      result.error
        ? `<div class="notice warn">${icon("alert")}<div>${esc(result.error)}</div></div>`
        : arr.length === 2
          ? `
      <div class="three-line-wrap"><table class="three-line"><thead><tr><th>组别</th><th class="num">n</th><th class="num">均值</th><th class="num">标准差</th></tr></thead><tbody>
        ${result.n1 ? `<tr><td>${esc(arr[0][0])}</td><td class="num">${result.n1}</td><td class="num">${result.mean1.toFixed(2)}</td><td class="num">${st.sd(arr[0][1]).toFixed(2)}</td></tr><tr><td>${esc(arr[1][0])}</td><td class="num">${result.n2}</td><td class="num">${result.mean2.toFixed(2)}</td><td class="num">${st.sd(arr[1][1]).toFixed(2)}</td></tr>` : ""}
      </tbody></table></div>
      <div class="grid grid-4" style="margin-top:14px">
        <div class="kpi"><span class="kpi-label">t</span><span style="font-size:22px;font-weight:600">${result.t.toFixed(2)}</span></div>
        <div class="kpi"><span class="kpi-label">df</span><span style="font-size:22px;font-weight:600">${result.df.toFixed(1)}</span></div>
        <div class="kpi"><span class="kpi-label">p</span><span style="font-size:22px;font-weight:600">${result.p.toFixed(4)} ${st.pStars(result.p)}</span></div>
        <div class="kpi"><span class="kpi-label">Cohen's d</span><span style="font-size:22px;font-weight:600">${result.cohenD.toFixed(2)}</span></div>
      </div>
      <p class="tiny faint" style="margin-top:10px">95% CI of mean difference：[${result.ci[0].toFixed(2)}, ${result.ci[1].toFixed(2)}]</p>`
          : `
      <div class="three-line-wrap"><table class="three-line"><thead><tr><th>组别</th><th class="num">n</th><th class="num">均值</th><th class="num">标准差</th></tr></thead><tbody>
        ${result.groups.map((g) => `<tr><td>${esc(g.name)}</td><td class="num">${g.n}</td><td class="num">${g.mean.toFixed(2)}</td><td class="num">${g.sd.toFixed(2)}</td></tr>`).join("")}
      </tbody></table></div>
      <div class="grid grid-4" style="margin-top:14px">
        <div class="kpi"><span class="kpi-label">F</span><span style="font-size:22px;font-weight:600">${result.F.toFixed(2)}</span></div>
        <div class="kpi"><span class="kpi-label">df</span><span style="font-size:22px;font-weight:600">${result.df1}, ${result.df2}</span></div>
        <div class="kpi"><span class="kpi-label">p</span><span style="font-size:22px;font-weight:600">${result.p.toFixed(4)} ${st.pStars(result.p)}</span></div>
        <div class="kpi"><span class="kpi-label">η²</span><span style="font-size:22px;font-weight:600">${result.eta2.toFixed(3)}</span></div>
      </div>`
    }
  </div>`;
}

function surveyCross(ds, cats) {
  const rowKey = ui.survey.crossRow || cats[0] || "";
  const colKey = ui.survey.crossCol || cats[1] || cats[0] || "";
  /* Every category that occurs is counted; a blank row or column value is missing, not a category. */
  const tab = st.crossTab(ds.records, rowKey, colKey);
  const { rowVals, colVals, matrix } = tab;
  const result = tab.tooMany
    ? {
        error: `行变量有 ${tab.tooMany.rows} 类、列变量有 ${tab.tooMany.cols} 类，超过每边 ${tab.tooMany.limit} 类的上限，没有计算卡方。请先筛选数据或合并类别。`,
      }
    : st.chiSquareTest(matrix);
  return `<div class="card">
    <div class="card-head"><div><div class="card-title">交叉表与卡方检验</div><div class="card-desc">用全部类别计算；期望频数 &lt;5 的格子会被标注，建议合并类别或使用精确检验。</div></div><button class="btn btn-sm" data-act="surveyChartHeat">${icon("chart")}交叉热力图</button></div>
    <div class="grid grid-2" style="margin-bottom:14px">
      <div class="field"><label>行变量</label><select class="select input-sm" data-act="surveyCrossRow">${cats.map((c) => `<option ${rowKey === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
      <div class="field"><label>列变量</label><select class="select input-sm" data-act="surveyCrossCol">${cats.map((c) => `<option ${colKey === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
    </div>
    <p class="tiny faint" style="margin-bottom:10px">有效 N = ${tab.n}；行或列为空的 ${tab.missing} 份按缺失剔除。</p>
    ${
      result.error
        ? `<div class="notice warn">${icon("alert")}<div>${esc(result.error)}</div></div>`
        : `
      <div class="table-wrap"><table class="data"><thead><tr><th>${esc(rowKey)} \\ ${esc(colKey)}</th>${colVals.map((c) => `<th class="num">${esc(c)}</th>`).join("")}<th class="num">合计</th></tr></thead><tbody>
        ${rowVals.map((r, i) => `<tr><td class="row-title">${esc(r)}</td>${colVals.map((c, j) => `<td class="num">${matrix[i][j]}${result.expected[i][j] < 5 ? `<span class="tiny" style="color:var(--gold)"> (E=${result.expected[i][j].toFixed(1)})</span>` : ""}</td>`).join("")}<td class="num">${matrix[i].reduce((s, v) => s + v, 0)}</td></tr>`).join("")}
      </tbody></table></div>
      <div class="grid grid-4" style="margin-top:14px">
        <div class="kpi"><span class="kpi-label">χ²</span><span style="font-size:22px;font-weight:600">${result.chi2.toFixed(2)}</span></div>
        <div class="kpi"><span class="kpi-label">df</span><span style="font-size:22px;font-weight:600">${result.df}</span></div>
        <div class="kpi"><span class="kpi-label">p</span><span style="font-size:22px;font-weight:600">${result.p.toFixed(4)} ${st.pStars(result.p)}</span></div>
        <div class="kpi"><span class="kpi-label">Cramér's V</span><span style="font-size:22px;font-weight:600">${result.cramersV.toFixed(3)}</span></div>
      </div>
      ${result.warning ? `<div class="notice warn" style="margin-top:12px">${icon("alert")}<div>${esc(result.warning)}</div></div>` : ""}`
    }
  </div>`;
}

function surveyCorr(ds, nums) {
  /* Values stay aligned by respondent (NaN where blank) so each pair uses the rows that answered both. */
  const cols = nums.slice(0, 8).map((c) => ({
    name: c,
    values: ds.records.map((r) => st.toNumber(r[c])),
  }));
  const cm = cols.length >= 2 ? st.correlationMatrix(cols) : null;
  const pairNs = cm
    ? cm.n.flatMap((row, i) => row.filter((_, j) => j !== i))
    : [];
  const nMin = pairNs.length ? Math.min(...pairNs) : 0;
  const nMax = pairNs.length ? Math.max(...pairNs) : 0;
  return `<div class="card">
    <div class="card-head"><div><div class="card-title">相关矩阵</div><div class="card-desc">Pearson r；数值变量最多显示 8 个。</div></div><button class="btn btn-sm" data-act="surveyChartCorr">${icon("chart")}相关矩阵图</button></div>
    ${
      cm
        ? `<div class="table-wrap"><table class="data"><thead><tr><th></th>${cm.names.map((n) => `<th class="num">${esc(n)}</th>`).join("")}</tr></thead><tbody>
      ${cm.names.map((n, i) => `<tr><td class="row-title">${esc(n)}</td>${cm.matrix[i].map((r, j) => `<td class="num">${Number.isFinite(r) ? r.toFixed(2) : "—"}${i !== j && cm.p[i][j] < 0.05 ? "*" : ""}</td>`).join("")}</tr>`).join("")}
    </tbody></table></div><p class="tiny faint" style="margin-top:8px">* p &lt; .05。缺失值成对剔除，每对变量的有效 N 为 ${nMin === nMax ? nMin : `${nMin}–${nMax}`}。相关不等于因果。</p>`
        : `<div class="notice warn">${icon("alert")}<div>至少需要 2 个数值变量。</div></div>`
    }
  </div>`;
}

/* Listwise deletion: only records with a number in Y and in every X; a blank is missing, not 0. */
function surveyRegression(ds, y, xs) {
  const [ys, ...xcols] = st.completeCases(ds.records, [y, ...xs]);
  return ys.length > xs.length + 2
    ? st.regression(ys, xcols, xs)
    : { error: `有效样本不足（有效 N = ${ys.length}）` };
}

function surveyReg(ds, nums) {
  const y = ui.survey.y || nums.find((n) => !/^Q\d/.test(n)) || nums[0] || "";
  const xs = (
    ui.survey.xs && ui.survey.xs.length
      ? ui.survey.xs
      : nums.filter((n) => n !== y)
  ).slice(0, 5);
  const res = surveyRegression(ds, y, xs);
  ui.survey.regression = res;
  return `<div class="card">
    <div class="card-head"><div><div class="card-title">多元线性回归</div><div class="card-desc">OLS 估计；Y 或任一 X 为空的记录整行剔除。检查 VIF、残差与样本量，不要把显著写成因果。</div></div><button class="btn btn-sm" data-act="surveyChartForest">${icon("chart")}森林图</button></div>
    <div class="grid grid-2" style="margin-bottom:14px">
      <div class="field"><label>因变量 Y</label><select class="select input-sm" data-act="surveyY">${nums.map((c) => `<option ${y === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
      <div class="field"><label>自变量 X（多选，最多 5）</label><select class="select input-sm" multiple size="3" data-act="surveyX">${nums
        .filter((n) => n !== y)
        .map(
          (c) =>
            `<option ${xs.includes(c) ? "selected" : ""}>${esc(c)}</option>`,
        )
        .join("")}</select></div>
    </div>
    ${
      res.error
        ? `<div class="notice warn">${icon("alert")}<div>${esc(res.error)}</div></div>`
        : `
      <div class="three-line-wrap"><table class="three-line"><thead><tr><th>变量</th><th class="num">b</th><th class="num">SE</th><th class="num">t</th><th class="num">p</th><th class="num">VIF</th></tr></thead><tbody>
        ${res.coefficients.map((c, i) => `<tr><td>${esc(c.name)}</td><td class="num">${c.b.toFixed(3)}</td><td class="num">${c.se.toFixed(3)}</td><td class="num">${c.t.toFixed(2)}</td><td class="num">${c.p.toFixed(4)} ${st.pStars(c.p)}</td><td class="num">${(res.vif[i] || 1).toFixed(2)}</td></tr>`).join("")}
      </tbody></table></div>
      <div class="row" style="margin-top:12px;gap:24px"><span class="small muted">R² = <strong>${res.r2.toFixed(3)}</strong></span><span class="small muted">调整 R² = <strong>${res.adjR2.toFixed(3)}</strong></span><span class="small muted">N = <strong>${res.n}</strong></span><span class="small muted">RMSE = <strong>${res.rmse.toFixed(3)}</strong></span></div>`
    }
  </div>`;
}

/* ================= qualitative ================= */
function renderQualitative() {
  const activeDs = activeDataset();
  const ds =
    activeDs && activeDs.kind === "qualitative"
      ? activeDs
      : projectDatasets().find((d) => d.kind === "qualitative") || activeDs;
  if (!ds || !ds.records.length)
    return emptyPage("还没有访谈转录", "导入访谈转录稿（TXT / CSV / Excel）。");
  const idx = Math.min(ui.qual.index || 0, ds.records.length - 1);
  const rec = ds.records[idx];
  const qc = doc.qualCoding[rec.id] || {
    open: [],
    axial: [],
    selective: "",
    memo: "",
    quotes: [],
  };
  const themes = new Map();
  Object.values(doc.qualCoding).forEach((q) =>
    (q.axial || []).forEach((a) => themes.set(a, (themes.get(a) || 0) + 1)),
  );
  return `<div class="page wide">
    <div class="page-head">
      <div><div class="eyebrow">Qualitative</div><h1>质性资料</h1><p class="page-sub">访谈与焦点小组转录稿：开放编码 → 轴心编码 → 选择性编码，配套备忘录与典型引语。个人信息请先化名。</p></div>
      <div class="page-actions">${pageDatasetSwitch(projectDatasets().filter((d) => d.kind === "qualitative"))}<button class="btn" data-act="qualMemos">${icon("qual")}备忘录</button><button class="btn btn-primary" data-act="qualExport">${icon("download")}导出主题表</button></div>
    </div>
    <div class="split">
      <div>
        <div class="card tight" style="margin-bottom:12px"><div class="row wrap">
          ${ds.records.map((r, i) => `<button class="chip ${i === idx ? "active" : ""}" data-act="qualIndex" data-i="${i}">${esc(r.title.slice(0, 18))}</button>`).join("")}
        </div></div>
        <div class="coding-unit">
          <div class="u-title">${esc(rec.title)}</div>
          <div class="u-meta">${qualMeta(rec, ds)}</div>
          ${qualBlocks(rec, ds)}
        </div>
        <div class="card" style="margin-top:12px">
          <div class="grid grid-3">
            <div class="field"><label>开放编码（逗号分隔）</label><input class="input input-sm" value="${esc((qc.open || []).join(", "))}" data-act="qualField" data-field="open" placeholder="如：算法不透明, 职业焦虑" /></div>
            <div class="field"><label>轴心编码（范畴）</label><input class="input input-sm" value="${esc((qc.axial || []).join(", "))}" data-act="qualField" data-field="axial" placeholder="如：平台依赖, 情感劳动" /></div>
            <div class="field"><label>选择性编码（核心范畴）</label><input class="input input-sm" value="${esc(qc.selective || "")}" data-act="qualField" data-field="selective" placeholder="如：在算法与专业之间" /></div>
          </div>
          <div class="field" style="margin-top:10px"><label>备忘录</label><textarea class="textarea" style="min-height:72px" data-act="qualField" data-field="memo" placeholder="记录分析思路、反例与理论灵感">${esc(qc.memo || "")}</textarea></div>
          <div class="row" style="margin-top:10px"><button class="btn btn-sm" data-act="addQuote">${icon("plus", "ico-sm")}添加典型引语</button><span class="tiny faint">引语会自动附上受访者编号与位置</span></div>
          ${(qc.quotes || []).length ? `<div class="divider"></div>${qc.quotes.map((q, i) => `<div class="quote" style="margin-bottom:8px">${esc(q.text)}<span class="src">${esc(rec.title)} · 引语 ${i + 1} <button class="btn btn-xs btn-ghost" data-act="removeQuote" data-i="${i}">删除</button></span></div>`).join("")}` : ""}
        </div>
      </div>
      <div>
        <div class="card">
          <div class="card-title" style="font-size:17px">主题归纳</div>
          <p class="tiny faint" style="margin:5px 0 12px">来自所有转录稿的轴心编码频次。</p>
          ${
            themes.size
              ? [...themes.entries()]
                  .sort((a, b) => b[1] - a[1])
                  .map(
                    ([t, n]) =>
                      `<div class="stat-line"><span>${esc(t)}</span><span class="v">${n}</span></div>`,
                  )
                  .join("")
              : `<div class="tiny faint">还没有轴心编码。</div>`
          }
        </div>
        <div class="card" style="margin-top:12px">
          <div class="card-title" style="font-size:17px">伦理提醒</div>
          <div class="notice" style="margin-top:8px">${icon("lock")}<div>转录稿只在本机处理。报告中引用时使用化名与去标识化机构；涉及敏感内容时，先取得受访者的引用授权。</div></div>
        </div>
      </div>
    </div>
  </div>`;
}

/* 质性资料：一条记录里除了问题，还要看到对应的输出结果 */
const QUAL_SKIP = new Set([
  "id",
  "title",
  "authors",
  "institutions",
  "journal",
  "year",
  "keywords",
  "abstract",
  "references",
  "doi",
  "source",
  "account",
  "publishedAt",
  "reposts",
  "comments",
  "likes",
  "tags",
  "region",
  "category",
  "工作表",
  "来源数据集",
  "importedAt",
  "demo",
  "sentimentLabel",
]);

function qualContentColumns(ds) {
  const cols = Object.keys(ds.records[0] || {});
  return cols.filter((c) => {
    if (QUAL_SKIP.has(c) || c.startsWith("_")) return false;
    const vals = ds.records
      .map((r) => String(r[c] ?? "").trim())
      .filter(Boolean);
    if (
      !vals.length ||
      vals.length < Math.max(1, Math.ceil(ds.records.length * 0.5))
    )
      return false;
    const lens = vals.map((v) => v.length).sort((x, y) => x - y);
    return lens[Math.floor(lens.length / 2)] >= 12;
  });
}

function qualBlockLabel(key, cols) {
  if (key !== "text") return key;
  return cols.some((c) => /输出结果|回答|答案|output|answer/i.test(c))
    ? "提问"
    : "转录内容";
}

function qualMeta(rec, ds) {
  const bits = [];
  const when = rec.publishedAt || rec.year;
  if (when) bits.push(esc(when));
  bits.push(esc(rec.source || "访谈转录"));
  const chars = qualContentColumns(ds).reduce(
    (n, c) => n + String(rec[c] ?? "").length,
    0,
  );
  bits.push(`${chars} 字符`);
  return bits.join(" · ");
}

function qualBlocks(rec, ds) {
  const cols = qualContentColumns(ds);
  const rows = cols
    .map((c) => ({
      key: c,
      label: qualBlockLabel(c, cols),
      text: String(rec[c] ?? "").trim(),
    }))
    .filter((x) => x.text);
  const chips = ["分类", "模型", "轮次", "工作表"]
    .filter((k) => String(rec[k] ?? "").trim())
    .map(
      (k) =>
        `<span class="chip">${esc(k)}：${esc(String(rec[k]).slice(0, 24))}</span>`,
    );
  if (!rows.length)
    return `<div class="u-text" style="white-space:pre-wrap">${esc(rec.text || "（这条记录没有正文）")}</div>`;
  return `${chips.length ? `<div class="row wrap" style="gap:6px;margin:0 0 10px">${chips.join("")}</div>` : ""}
    ${rows.map((r, i) => `<div class="u-block${i ? " u-block-sep" : ""}"><div class="u-label">${esc(r.label)}</div><div class="u-text" style="white-space:pre-wrap">${esc(r.text)}</div></div>`).join("")}`;
}

/* ================= report ================= */
function reportCharts() {
  const ids = doc.reportConfig?.chartIds?.length
    ? doc.reportConfig.chartIds
    : doc.charts.slice(0, 3).map((c) => c.id);
  return doc.charts.filter((c) => ids.includes(c.id));
}

function methodParagraph(ds) {
  if (!ds) return "尚未选择数据集。";
  const recs = ds.records;
  const p = profileDataset(ds);
  const years = recs.map((r) => Number(r.year)).filter(Boolean);
  const journals = [...new Set(recs.map((r) => r.journal).filter(Boolean))];
  const fieldNames = p.columns.map((c) => c.key);
  const stats = codingStats();
  const p1 =
    ds.kind === "platform"
      ? `本研究以用户在墨析工作台中导入的平台文本为分析对象，共纳入 ${recs.length} 条记录，来源包括 ${[...new Set(recs.map((r) => r.source).filter(Boolean))].join("、") || "用户导入的平台"}。文本时间范围为 ${years.length ? Math.min(...years) + "–" + Math.max(...years) : "未标注"}。研究对标题与正文进行中文分词、停用词过滤与词频统计，并以关键词共现识别议题结构。`
      : ds.kind === "survey"
        ? `本研究使用 ${recs.length} 份有效问卷，量表题项包括${p.scaleCols.length ? "「" + p.scaleCols.map((c) => c.key).join("」「") + "」" : "用户导入的题项"}。题项采用 1–5 点计分，信度与差异检验结果见表 1 与表 3。`
        : ds.kind === "qualitative"
          ? `本研究对 ${recs.length} 位受访者的访谈转录稿进行三级编码。转录稿在去标识化后于本机完成开放编码、轴心编码与选择性编码，并通过备忘录记录分析轨迹。`
          : ds.kind === "table"
            ? `本研究以用户在墨析工作台中导入的表格数据「${ds.name}」为分析对象，共 ${recs.length} 条记录、${p.columns.length} 个字段（${fieldNames.slice(0, 6).join("、")}${fieldNames.length > 6 ? " 等" : ""}）。原表所有列均保留，图表按列名直接选择字段，描述统计与可视化均在本机完成。`
            : `本研究以核心期刊文献为分析对象，共纳入 ${recs.length} 条文献记录，覆盖 ${years.length ? Math.min(...years) + "–" + Math.max(...years) : "多个年份"} 年、${journals.length} 种期刊。研究提取标题、摘要与关键词进行词频、共现与主题分析，以呈现议题分布与迁移。`;
  const p2 = `数据由用户在墨析工作台中导入，未通过爬虫获取全文，也未绕过任何数据库权限。分析参数（字段选择、聚合方式、筛选条件与配色主题）随图表快照保存，以保证可复现。`;
  const p3 = stats.units
    ? `内容分析部分采用双人独立编码，双编单元 ${stats.units} 个；Krippendorff's α = ${Number.isFinite(stats.alpha) ? stats.alpha.toFixed(3) : "—"}，Holsti 一致率 = ${Number.isFinite(stats.holsti) ? stats.holsti.toFixed(3) : "—"}。争议样本经协商后记录于编码日志。`
    : `本报告尚未包含双人编码信度结果；若论文涉及内容分析，应补充编码本、双人编码与 α 系数。`;
  return `<p>${esc(p1)}</p><p>${esc(p2)}</p><p>${esc(p3)}</p>`;
}

function sampleTable(ds) {
  const recs = ds.records;
  const p = profileDataset(ds);
  const years = recs.map((r) => Number(r.year)).filter(Boolean);
  const journals = [
    ...new Set(recs.map((r) => r.journal || r.source).filter(Boolean)),
  ];
  const hasBiblio = ["title", "journal", "keywords"].some((k) =>
    p.columns.some((c) => c.key === k),
  );
  const rows = [
    ["数据集", esc(ds.name)],
    ["记录数", recs.length],
    ["字段数", p.columns.length],
    ["数值 / 分类字段", `${p.numerics.length} / ${p.dims.length}`],
    [
      "时间范围",
      years.length ? Math.min(...years) + "–" + Math.max(...years) : "—",
    ],
  ];
  if (hasBiblio) {
    rows.push(["期刊 / 来源数", journals.length]);
    rows.push([
      "关键词数",
      new Set(recs.flatMap((r) => r.keywords || [])).size,
    ]);
  }
  rows.push(["数据来源", esc(ds.batch?.fileName || ds.source || "用户导入")]);
  return `<table class="three-line"><thead><tr><th>项目</th><th class="num">数值</th></tr></thead><tbody>
    ${rows.map(([k, v]) => `<tr><td>${k}</td><td class="num">${v}</td></tr>`).join("")}
  </tbody></table>`;
}

function fieldOverviewTable(ds) {
  const p = profileDataset(ds);
  const typeName = { time: "时间", num: "数值", dim: "分类", text: "文本" };
  return `<table class="three-line"><thead><tr><th>字段</th><th>类型</th><th class="num">非空</th><th class="num">不同取值</th></tr></thead><tbody>
    ${p.columns
      .slice(0, 12)
      .map(
        (c) =>
          `<tr><td>${esc(c.key)}</td><td>${typeName[c.type] || c.type}</td><td class="num">${c.values}</td><td class="num">${c.unique}</td></tr>`,
      )
      .join("")}
  </tbody></table>`;
}

function journalTable(ds) {
  const freq = new Map();
  ds.records.forEach((r) => {
    const j = r.journal || r.source;
    if (j) freq.set(j, (freq.get(j) || 0) + 1);
  });
  const rows = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const total = ds.records.length || 1;
  return `<table class="three-line"><thead><tr><th>期刊 / 来源</th><th class="num">频次</th><th class="num">占比</th></tr></thead><tbody>
    ${rows.map(([j, n]) => `<tr><td>${esc(j)}</td><td class="num">${n}</td><td class="num">${pct(n / total)}</td></tr>`).join("")}
  </tbody></table>`;
}

function codingTable() {
  const rows = (doc.codebook?.categories || [])
    .map((c) => ({
      name: c.name,
      n: Object.values(doc.codings || {}).filter((x) =>
        (x.coderA || []).includes(c.id),
      ).length,
    }))
    .filter((r) => r.n > 0);
  if (!rows.length) return "";
  const total = rows.reduce((s, r) => s + r.n, 0);
  return `<table class="three-line"><thead><tr><th>框架 / 编码类别</th><th class="num">频次</th><th class="num">占比</th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td>${esc(r.name)}</td><td class="num">${r.n}</td><td class="num">${pct(r.n / total)}</td></tr>`).join("")}
  </tbody></table>`;
}

function reportRefs(ds) {
  return (ds?.records || [])
    .slice(0, 12)
    .map((r, i) => `<li>[${i + 1}] ${esc(imp.formatGB(r))}</li>`)
    .join("");
}

function reportBody() {
  const ds = activeDataset();
  if (!ds) return `<p>尚无数据。请先导入 Excel / CSV。</p>`;
  const cfg = doc.reportConfig;
  const figs = reportCharts();
  const p = profileDataset(ds);
  const hasBiblio = ["title", "journal", "keywords"].some((k) =>
    p.columns.some((c) => c.key === k),
  );
  return `
    <h1>${esc(cfg.title)}</h1>
    <div class="r-sub">${esc(cfg.author)} · 墨析工作台生成 · ${new Date().toLocaleDateString("zh-CN")}</div>
    <div class="r-sub" style="margin-top:14px;text-align:left;color:var(--muted);font-size:14px">数据来源：${esc(ds.name)}｜记录数：${ds.records.length}｜生成参数随图注与快照保存</div>
    ${cfg.sections.method ? `<h2>一、研究设计与方法</h2>${methodParagraph(ds)}` : ""}
    ${cfg.sections.sample ? `<h2>二、样本与数据</h2><p>表 1 汇总了本次分析的样本构成。样本来自用户在墨析工作台中导入的 ${esc(kindName(ds.kind))}数据，未使用自动抓取。</p>${sampleTable(ds)}<p class="tiny" style="text-align:center;color:var(--faint)">表 1　样本构成</p>` : ""}
    ${
      cfg.sections.results
        ? `<h2>三、分析结果</h2>
      <h3>3.1 ${hasBiblio ? "来源分布" : "字段概览"}</h3>${hasBiblio ? journalTable(ds) : fieldOverviewTable(ds)}<p class="tiny" style="text-align:center;color:var(--faint)">表 2　${hasBiblio ? "期刊 / 来源分布" : "字段构成与完整度"}</p>
      ${codingTable() ? `<h3>3.2 编码类别</h3>${codingTable()}<p class="tiny" style="text-align:center;color:var(--faint)">表 3　编码类别分布</p>` : ""}
      <h3>3.3 图表结果</h3>
      ${figs.length ? figs.map((c, i) => `<figure><div data-report-chart="${c.id}" style="min-height:260px"></div><figcaption><span class="caption-no">图 ${i + 1}</span>　${esc(c.name)}。${esc(chartCaption(c, datasetById(c.datasetId) || ds))}</figcaption></figure>`).join("") : `<p>尚未选择图表。可在上方勾选要写入报告的图表。</p>`}
      <p>上述结果基于 ${ds.records.length} 条记录。图表参数、配色主题与数据版本见对应图表快照；解释时应区分描述性发现与推断性结论。</p>`
        : ""
    }
    ${cfg.sections.limitations ? `<h2>四、研究局限</h2><p>第一，数据来自用户自行导入的文件，抽样框与可获得性可能带来选择偏差。第二，描述统计与图表依赖字段类型判断与聚合方式，换一种分组或统计量可能改变结果，应结合原始数据核对。第三，若使用词频、共现、主题或情感分析，结果还依赖分词、停用词与词典参数，需做稳健性检验。第四，若涉及内容分析，编码者培训与类目边界仍可能影响信度；本研究已报告 α，但未覆盖全部编码情境。</p>` : ""}
    ${cfg.sections.references ? `<h2>五、参考文献</h2><ol class="refs">${reportRefs(ds)}</ol><p class="tiny faint">按 GB/T 7714 格式由记录字段自动生成；请核对卷期页码与作者信息后再投稿。</p>` : ""}
  `;
}

function renderReport() {
  const cfg = doc.reportConfig;
  return `<div class="page wide">
    <div class="page-head">
      <div><div class="eyebrow">Report</div><h1>报告</h1><p class="page-sub">把方法、样本、三线表、图表与参考文献组装成可直接修改的论文草稿。导出前请核对所有数字与引文。</p></div>
      <div class="page-actions"><button class="btn" data-act="reportSettings">${icon("settings")}报告设置</button><button class="btn" data-act="exportWord">${icon("download")}Word</button><button class="btn" data-act="printReport">打印 / PDF</button><button class="btn btn-primary" data-act="exportPpt">${icon("download")}答辩 PPT</button></div>
    </div>
    <div class="card" style="margin-bottom:16px">
      <div class="card-head"><div><div class="card-title" style="font-size:17px">报告组成</div><div class="card-desc">只勾选你核对过的图表与章节。</div></div><span class="badge">${reportCharts().length} 图</span></div>
      <div class="row wrap">
        ${[
          ["method", "研究设计与方法"],
          ["sample", "样本与数据"],
          ["results", "分析结果"],
          ["limitations", "研究局限"],
          ["references", "参考文献"],
        ]
          .map(
            ([k, n]) =>
              `<label class="check"><input type="checkbox" ${cfg.sections[k] ? "checked" : ""} data-act="toggleReportSection" data-key="${k}" />${n}</label>`,
          )
          .join("")}
      </div>
      <div class="divider soft"></div>
      <div class="row wrap">
        ${doc.charts.map((c) => `<label class="check tiny"><input type="checkbox" ${(cfg.chartIds?.length ? cfg.chartIds : doc.charts.slice(0, 3).map((x) => x.id)).includes(c.id) ? "checked" : ""} data-act="toggleReportChart" data-id="${c.id}" />${esc(c.name)}</label>`).join("") || `<span class="tiny faint">还没有图表。</span>`}
      </div>
    </div>
    <div class="report-paper">${reportBody()}</div>
  </div>`;
}

function mountReportCharts() {
  const ds = activeDataset();
  $$("[data-report-chart]").forEach((host) => {
    const chart = doc.charts.find((c) => c.id === host.dataset.reportChart);
    if (!chart) return;
    renderChart(host, chart, chartContext(chart));
  });
}

function reportHtmlDocument(paperHtml) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(doc.reportConfig.title)}</title>
  <style>
    body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#1D1D1F;max-width:820px;margin:40px auto;padding:0 32px;line-height:1.9}
    h1{font-family:"Songti SC",serif;font-size:28px;text-align:center;font-weight:600}
    h2{font-family:"Songti SC",serif;font-size:21px;margin:30px 0 10px;border-bottom:1px solid #ddd;padding-bottom:4px}
    h3{font-size:17.5px;margin:18px 0 8px}
    p{font-size:16.5px;text-align:justify;margin:8px 0}
    .r-sub{text-align:center;color:#6E6E73;font-size:14.5px;margin-top:8px}
    table{width:100%;border-collapse:collapse;font-family:"Songti SC",serif;font-size:16px;margin:12px 0}
    th{border-top:1.6px solid #111;border-bottom:1px solid #111;padding:8px;text-align:left}
    td{padding:7px 8px;border-bottom:1px solid #f0f0f0}
    tr:last-child td{border-bottom:1.6px solid #111}
    .num{text-align:right}
    figure{margin:18px 0;text-align:center}
    figcaption{font-size:14.5px;color:#555;margin-top:6px}
    img,svg{max-width:100%;height:auto}
    ol.refs{font-size:14.5px;line-height:1.9;padding-left:22px}
    .tiny{font-size:13px;color:#666}
  </style></head><body>${paperHtml}</body></html>`;
}

/* ================= spec page ================= */
function renderSpec() {
  const sec = ui.specSection;
  return `<div class="page wide">
    <div class="page-head"><div><div class="eyebrow">Specification</div><h1>设计与方法规范</h1><p class="page-sub">信息架构、数据模型、图表矩阵、视觉 Token、样式 schema、信度与伦理。照着这份文档可以复现整个工作台的设计。</p></div></div>
    <div class="spec-layout">
      <aside class="spec-nav">${SPEC_SECTIONS.map((s) => `<button class="${sec === s.id ? "active" : ""}" data-act="specSection" data-id="${s.id}"><span class="sn">${s.n}</span><span>${esc(s.title)}</span></button>`).join("")}</aside>
      <article class="spec-doc">${SPEC_HTML[sec] || "<p>请选择左侧章节。</p>"}</article>
    </div>
  </div>`;
}

/* ================= UI primitives ================= */
function toast(message, tone = "ok") {
  const box = $("#toasts");
  const el = document.createElement("div");
  el.className = `toast ${tone === "warn" ? "warn" : tone === "error" ? "error" : ""}`;
  el.innerHTML = `${icon(tone === "error" ? "alert" : tone === "warn" ? "alert" : "check")}<span>${esc(message)}</span>`;
  box.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(6px)";
  }, 3200);
  setTimeout(() => el.remove(), 3600);
}

/** 带一个动作按钮的提示（例如删除后 10 秒内撤销）。 */
function toastAction(message, label, action, ms = 8000) {
  const box = $("#toasts");
  if (!box) {
    action?.();
    return;
  }
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `${icon("check")}<span>${esc(message)}</span><button class="btn btn-sm" style="margin-left:10px">${esc(label)}</button>`;
  const btn = el.querySelector("button");
  btn.onclick = () => {
    el.remove();
    action?.();
  };
  box.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(6px)";
  }, ms);
  setTimeout(() => el.remove(), ms + 400);
}

function openModal({
  title,
  desc = "",
  body = "",
  footer = "",
  wide = false,
  onMount,
}) {
  const prev = document.activeElement;
  const d = document.createElement("dialog");
  d.className = `modal ${wide ? "wide" : ""}`;
  d.innerHTML = `<div class="modal-head"><div><h2>${esc(title)}</h2>${desc ? `<p>${esc(desc)}</p>` : ""}</div><button class="close-btn" data-act="closeModal" aria-label="关闭">${icon("close", "ico-sm")}</button></div>
    <div class="modal-body">${body}</div>${footer ? `<div class="modal-foot">${footer}</div>` : ""}`;
  $("#modal-root").appendChild(d);
  let down = false;
  d.addEventListener("pointerdown", (e) => {
    down = e.target === d;
  });
  d.addEventListener("pointerup", (e) => {
    if (down && e.target === d) d.close();
    down = false;
  });
  d.addEventListener("close", () => {
    d.remove();
    prev?.focus?.();
  });
  d.showModal();
  onMount?.(d);
  return d;
}

function closeModal(el) {
  const d = el?.closest?.("dialog") || $("dialog.modal");
  d?.close();
}

function confirmDialog(title, message, okText = "确认", danger = false) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => {
      if (!settled) {
        settled = true;
        resolve(v);
      }
    };
    const d = openModal({
      title,
      body: `<p class="muted" style="font-size:16px;line-height:1.8">${message}</p>`,
      footer: `<button class="btn" id="cf-cancel" autofocus>取消</button><button class="btn ${danger ? "btn-danger" : "btn-primary"}" id="cf-ok">${esc(okText)}</button>`,
    });
    d.querySelector("#cf-cancel").onclick = () => {
      done(false);
      d.close();
    };
    d.querySelector("#cf-ok").onclick = () => {
      done(true);
      d.close();
    };
    d.querySelector("#cf-cancel").focus();
    d.addEventListener("close", () => done(false));
  });
}

/* ================= import flow ================= */
function openImport(kind = "auto") {
  document.querySelectorAll("#modal-root dialog.modal").forEach((d) => {
    try {
      d.close();
    } catch {
      /* not open */
    }
    d.remove();
  });
  ui.import = {
    step: "choose",
    kind,
    name: "",
    parsed: [],
    mapping: {},
    warnings: [],
    busy: false,
    mergeAll: true,
  };
  const d = openModal({
    title: "导入数据",
    desc: "知网 RefWorks / EndNote / RIS / BibTeX / Excel / CSV / PDF / 粘贴文本。文件只在本机解析。",
    wide: true,
    body: `<div id="import-body"></div>`,
  });
  ui.import.dialog = d;
  refreshImport();
}

function refreshImport() {
  const box = $("#import-body");
  if (box) box.innerHTML = importBody();
}

function importBody() {
  const st = ui.import;
  if (!st) return "";
  if (st.busy)
    return `<div class="empty" style="padding:50px"><div class="empty-icon">${icon("upload-cloud")}</div><h3>正在解析文件…</h3><p>大文件可能需要几秒；数据不会上传。</p></div>`;
  if (st.step === "review") {
    const selected = st.selected || st.parsed.map((_, i) => i);
    const picked = st.parsed.filter((_, i) => selected.includes(i));
    const first = picked[0] || st.parsed[0];
    const totalRows = picked.reduce(
      (s, p) => s + (p.rows?.length || p.records?.length || 0),
      0,
    );
    const multi = st.parsed.length > 1;
    const firstKind = st.kinds?.[0] || st.kind;
    const needsMapping =
      !multi &&
      first.kind === "table" &&
      (firstKind === "literature" || firstKind === "platform");
    const files = [
      ...new Set(st.parsed.map((p) => p.fileName || "粘贴文本")),
    ].join(" · ");
    return `
      <div class="notice">${icon("check")}<div><strong>${multi ? `${st.parsed.length} 个工作表已解析` : "文件解析完成"}</strong><div class="tiny faint">${esc(files)} · 已选 ${picked.length} 个 · ${totalRows} 条</div></div></div>
      ${st.warnings.length ? `<div class="warn-list" style="margin-top:10px">${st.warnings.map((w) => `<div class="warn-item">${icon("alert")}<span>${esc(w)}</span></div>`).join("")}</div>` : ""}
      ${
        multi
          ? sheetListUi()
          : first.kind === "table"
            ? needsMapping
              ? importMappingUi(first)
              : importProfileUi(first)
            : `
        <div class="section"><div class="card-title" style="font-size:19px">识别到的记录</div>
          <div class="table-wrap" style="margin-top:8px"><table class="data"><thead><tr><th>标题</th><th>作者</th><th>年</th><th>来源</th></tr></thead><tbody>
            ${st.parsed
              .flatMap((p) => p.records || [])
              .slice(0, 6)
              .map(
                (r) =>
                  `<tr><td>${esc(r.title)}</td><td>${esc((r.authors || []).join("、"))}</td><td>${esc(r.year)}</td><td>${esc(r.journal || r.source)}</td></tr>`,
              )
              .join("")}
          </tbody></table></div></div>`
      }
      ${
        multi
          ? `<div class="card tight" style="margin-top:10px">
        <div class="row-between"><strong style="font-size:18px">读取方式</strong><span class="tiny faint">${picked.length} 个表 · 共 ${totalRows} 条</span></div>
        <div class="segmented" style="margin-top:8px">
          <button class="${st.mergeAll === false ? "" : "active"}" data-act="importMergeMode" data-mode="one">合成一个数据集（${totalRows} 条）</button>
          <button class="${st.mergeAll === false ? "active" : ""}" data-act="importMergeMode" data-mode="split">每个表一个数据集</button>
        </div>
        <div class="tiny faint" style="margin-top:6px">${st.mergeAll === false ? "每个工作表各成一个数据集，适合列结构完全不同的表。" : "所有工作表读进一个数据集：列取并集，另加一列「工作表」标明来源。"}</div>
      </div>`
          : ""
      }
      <div class="form-grid" style="margin-top:14px">
        <div class="field span-2"><label>数据集名称</label><input class="input" id="import-name" value="${esc(st.name)}" placeholder="如：中美元首会晤 · 媒体报道" data-act="importName" /></div>
        <div class="field"><label>数据类型</label><select class="select" data-act="importKind">${IMPORT_KINDS.map(([v, n]) => `<option value="${v}" ${st.kind === v ? "selected" : ""}>${n}</option>`).join("")}</select></div>
        <div class="field"><label>导入后</label><label class="check" style="min-height:46px"><input type="checkbox" data-act="importDedupe" ${st.dedupe === false ? "" : "checked"} />自动去重</label></div>
      </div>
      <div class="modal-foot" style="padding:16px 0 0;background:transparent;border:0"><button class="btn" data-act="importBack">重新选择</button><button class="btn btn-primary" data-act="importConfirm" ${picked.length ? "" : "disabled"}>${icon("check")}导入 ${totalRows} 条</button></div>`;
  }
  return `
    <label class="dropzone" id="import-drop" for="import-files">
      ${icon("upload-cloud")}
      <b>拖入文件，或点击选择</b>
      <span>Excel（.xlsx，多个工作表会一起导入）、CSV / TSV、PDF，以及知网 RefWorks / EndNote / RIS / BibTeX。文件只在本机解析。</span>
      <input id="import-files" type="file" multiple hidden accept=".txt,.csv,.tsv,.ris,.bib,.enw,.refworks,.xlsx,.pdf" />
    </label>
    <div class="form-grid" style="margin-top:16px">
      <div class="field"><label>数据类型</label><select class="select" data-act="importKind">${IMPORT_KINDS.map(([v, n]) => `<option value="${v}" ${st.kind === v ? "selected" : ""}>${n}</option>`).join("")}</select></div>
      <div class="field"><label>数据集名称（可选）</label><input class="input" value="${esc(st.name)}" placeholder="留空则用文件名" data-act="importName" /></div>
    </div>
    <div class="row" style="margin-top:14px"><button class="btn btn-sm" data-act="openPaste">${icon("plus", "ico-sm")}粘贴文本</button></div>
    <div class="notice" style="margin-top:14px">${icon("lock")}<div>只分析你自己导入的文件；访谈、问卷与编码数据只保存在本机。</div></div>
    ${st.warnings?.length ? `<div class="warn-list" style="margin-top:12px">${st.warnings.map((w) => `<div class="warn-item">${icon("alert")}<span>${esc(w)}</span></div>`).join("")}</div>` : ""}
    <div id="import-errors"></div>`;
}

function sheetListUi() {
  const st = ui.import;
  const all = st.selected.length === st.parsed.length;
  return `<div class="card tight" style="margin-top:10px">
    <div class="row-between"><strong style="font-size:18px">工作表</strong><span class="tiny faint">勾选要导入的表，默认全部</span></div>
    <div class="table-wrap" style="margin-top:8px;max-height:300px"><table class="mapping-table">
      <thead><tr><th style="width:38px"><input type="checkbox" data-act="importAllSheets" ${all ? "checked" : ""} aria-label="全选工作表" /></th><th>工作表</th><th class="num">行</th><th class="num">列</th><th>识别为</th></tr></thead>
      <tbody>${st.parsed
        .map(
          (t, i) => `<tr>
        <td><input type="checkbox" data-act="importSheet" data-index="${i}" ${st.selected.includes(i) ? "checked" : ""} aria-label="${esc(t.sheetName || t.fileName)}" /></td>
        <td><b>${esc(t.sheetName || t.fileName)}</b></td>
        <td class="num">${t.rows.length}</td>
        <td class="num">${t.columns.length}</td>
        <td><span class="badge neutral">${esc(kindName(st.kinds?.[i] || "table"))}</span></td>
      </tr>`,
        )
        .join("")}</tbody></table></div>
  </div>`;
}

function importProfileUi(table) {
  const st = ui.import;
  const kind = kindName(st.kinds?.[0] || st.kind);
  const cols = table.columns
    .map((col) => {
      const vals = table.rows
        .map((r) => r[col])
        .filter((v) => v !== undefined && v !== "");
      const nums = vals.filter((v) => Number.isFinite(Number(v))).length;
      const years = vals.filter((v) =>
        /^(19|20)\d{2}$/.test(String(v).trim()),
      ).length;
      const type =
        vals.length && years / vals.length >= 0.8
          ? "时间"
          : vals.length && nums / vals.length >= 0.8
            ? "数值"
            : vals.some((v) => String(v).length >= 60)
              ? "长文本"
              : "分类";
      return `<tr><td>${esc(col)}</td><td><span class="badge neutral">${type}</span></td><td class="tiny faint">${esc(String(vals[0] ?? "").slice(0, 42))}</td></tr>`;
    })
    .join("");
  return `<div class="card tight" style="margin-top:8px">
    <div class="row-between"><div><strong style="font-size:18px">已识别为：${esc(kind)}</strong><div class="tiny faint">${esc(table.fileName)} · ${table.rows.length} 行 · ${table.columns.length} 列；所有列都会保留，可在图表中直接选用。</div></div><span class="badge green">${icon("check", "ico-sm")}无需字段映射</span></div>
    <div class="table-wrap" style="margin-top:10px;max-height:300px"><table class="mapping-table"><thead><tr><th>列名</th><th>类型</th><th>示例</th></tr></thead><tbody>${cols}</tbody></table></div>
  </div>`;
}

function importMappingUi(table) {
  const st = ui.import;
  return `<div class="card tight" style="margin-top:8px">
    <div class="row-between"><div><strong style="font-size:18px">字段映射</strong><div class="tiny faint">${esc(table.fileName)} · ${table.rows.length} 行 · ${table.columns.length} 列</div></div><span class="badge">${Object.values(st.mapping || {}).filter(Boolean).length} 个字段已映射</span></div>
    <div class="table-wrap" style="margin-top:10px;max-height:340px"><table class="mapping-table">
      <thead><tr><th>原始列</th><th>映射到</th><th>示例值</th></tr></thead><tbody>
      ${table.columns
        .map(
          (
            col,
          ) => `<tr><td>${esc(col)}</td><td><select class="select" data-act="importMap" data-col="${esc(col)}">
        <option value="">— 忽略 —</option>
        ${imp.TARGET_FIELDS.map((f) => `<option value="${f.key}" ${st.mapping?.[col] === f.key ? "selected" : ""}>${esc(f.label)}</option>`).join("")}
      </select></td><td class="tiny faint">${esc(String(table.rows[0]?.[col] ?? "").slice(0, 46))}</td></tr>`,
        )
        .join("")}
    </tbody></table></div>
  </div>`;
}

async function handleImportFiles(files) {
  if (!files?.length) return;
  ui.import.busy = true;
  refreshImport();
  const parsed = [];
  const warnings = [];
  for (const file of files) {
    try {
      const res = await imp.parseFile(file, { kind: ui.import.kind });
      warnings.push(...(res.warnings || []));
      if (res.kind === "sheets") {
        parsed.push(...res.sheets);
        if (res.sheets.length > 1)
          warnings.push(
            `「${res.fileName}」有 ${res.sheets.length} 个工作表，已全部列出；取消勾选可只导入其中几张。`,
          );
      } else {
        parsed.push(res);
      }
    } catch (error) {
      warnings.push(`${file.name}：${error.message || error}`);
    }
  }
  ui.import.busy = false;
  if (!parsed.length) {
    ui.import.warnings = warnings;
    refreshImport();
    toast(warnings[0] || "文件解析失败", "error");
    return;
  }
  const tables = parsed.filter((p) => p.kind === "table");
  if (tables.length && tables.length !== parsed.length) {
    parsed.splice(0, parsed.length, ...tables);
    warnings.push("表格与文献记录不能混在一次导入里，已忽略非表格文件。");
  }
  ui.import.parsed = parsed;
  ui.import.warnings = warnings;
  if (!ui.import.name)
    ui.import.name =
      String(parsed[0].fileName || "").replace(/\.[^.]+$/, "") ||
      `数据集 ${projectDatasets().length + 1}`;
  const explicit = ui.import.kind !== "auto";
  ui.import.kinds = parsed.map((p) =>
    explicit
      ? ui.import.kind
      : p.kind === "table"
        ? imp.detectDatasetKind(p.columns, p.rows)
        : "literature",
  );
  ui.import.selected = parsed.map((_, i) => i);
  ui.import.dedupe = ui.import.dedupe !== false;
  if (parsed[0].kind === "table")
    ui.import.mapping = imp.detectMapping(
      parsed[0].columns,
      ui.import.kinds[0],
    );
  ui.import.step = "review";
  refreshImport();
}

/* 同名数据集会让人分不清哪张是哪张：重名时加序号 */
function uniqueDatasetName(name) {
  const base =
    String(name || "").trim() || `数据集 ${projectDatasets().length + 1}`;
  const taken = new Set(projectDatasets().map((d) => String(d.name || "")));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 100; i++) {
    const candidate = `${base}（${i}）`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}（${Date.now() % 1000}）`;
}

function makeDataset(records, kind, name, fileLabel) {
  return {
    id: uid("ds"),
    projectId: doc.activeProjectId,
    name: uniqueDatasetName(name),
    kind: kind || "table",
    note: "",
    source: "用户导入",
    createdAt: NOW(),
    batch: { source: "用户导入", fileName: fileLabel || "", importedAt: NOW() },
    records: records.map((r) => ({ ...r, demo: false })),
  };
}

async function confirmImport() {
  const st = ui.import;
  if (!st?.parsed?.length) return;
  const recordFiles = st.parsed.filter((p) => p.kind !== "table");
  const isTableFlow = !recordFiles.length;
  const explicitKind = st.kind !== "auto" ? st.kind : "";
  const doDedupe = st.dedupe !== false;
  const created = [];
  let removed = 0;

  if (!isTableFlow) {
    let records = recordFiles.flatMap((p) => p.records || []);
    if (!records.length) {
      toast("没有解析出可用记录，请检查文件格式", "error");
      return;
    }
    if (doDedupe) {
      /* 表格式来源（xlsx / csv）按整行去重；只有文献条目才按标题相似度合并 */
      const tabular = recordFiles.every(
        (f) => f.format === "xlsx" || f.format === "delimited",
      );
      const d = tabular
        ? imp.dedupeTableRecords(records)
        : imp.dedupeRecords(records);
      records = d.records;
      removed = d.removed;
    }
    created.push(
      makeDataset(
        records,
        explicitKind || "literature",
        st.name,
        recordFiles.map((f) => f.fileName).join("、"),
      ),
    );
  } else {
    const picked = st.parsed
      .map((t, i) => i)
      .filter((i) => st.selected.includes(i));
    if (!picked.length) {
      toast("请至少选择一个工作表", "warn");
      return;
    }
    const mergeAll = st.mergeAll !== false && picked.length > 1;
    const allCols = [];
    picked.forEach((i) =>
      (st.parsed[i].columns || []).forEach((c) => {
        if (!allCols.includes(c)) allCols.push(c);
      }),
    );
    if (mergeAll) {
      // 默认把勾选的表读成一个数据集：列取并集，另加「工作表」列标明来源
      const sample = picked.flatMap((i) =>
        (st.parsed[i].rows || []).slice(0, 30),
      );
      const kind = explicitKind || imp.detectDatasetKind(allCols, sample);
      const mapping =
        st.parsed.length === 1 && st.mapping
          ? st.mapping
          : imp.detectMapping(allCols, kind);
      if (
        (kind === "literature" || kind === "platform") &&
        !Object.values(mapping).includes("title")
      ) {
        toast(
          "没有可映射到「标题」的列，请把「数据类型」改成「通用表格」再导入",
          "warn",
        );
        return;
      }
      const wide =
        kind === "table" || kind === "survey" || kind === "qualitative";
      let records = [];
      picked.forEach((i) => {
        const t = st.parsed[i];
        const label = t.sheetName || t.fileName || `表 ${i + 1}`;
        const rows = imp.applyMapping(t, mapping, { kind });
        rows.forEach((r, k) => {
          const rec = { 工作表: label, ...r };
          if (wide)
            allCols.forEach((c) => {
              if (rec[c] !== undefined && rec[c] !== "") return;
              const raw = t.rows[k]?.[c];
              rec[c] =
                raw === undefined || raw === null ? "" : String(raw).trim();
            });
          rows[k] = rec;
        });
        records.push(...rows);
      });
      if (!records.length) {
        toast("没有解析出可用记录，请检查文件格式", "error");
        return;
      }
      if (doDedupe) {
        const d = imp.dedupeTableRecords(records);
        records = d.records;
        removed += d.removed;
      }
      const labels = picked.map((i) => st.parsed[i].sheetName).filter(Boolean);
      const ds = makeDataset(
        records,
        kind,
        st.name,
        labels.length ? labels.join("、") : st.parsed[picked[0]].fileName,
      );
      ds.categoryField = imp.detectCategoryColumn(allCols, records);
      created.push(ds);
    } else {
      /* 「每个表一个数据集」就真的每张表一个：以前按「列结构相同」悄悄合并，
         两张列结构一样但内容不同的附表会变成同一个数据集，还都叫文件名。 */
      for (const i of picked) {
        const t = st.parsed[i];
        const kind =
          explicitKind ||
          st.kinds?.[i] ||
          imp.detectDatasetKind(t.columns, t.rows);
        const mapping =
          st.parsed.length === 1 && st.mapping
            ? st.mapping
            : imp.detectMapping(t.columns, kind);
        if (
          (kind === "literature" || kind === "platform") &&
          !Object.values(mapping).includes("title")
        ) {
          toast(
            `「${t.sheetName || t.fileName}」没有可映射到「标题」的列，请改选「通用表格」`,
            "warn",
          );
          return;
        }
        let records = imp.applyMapping(t, mapping, { kind });
        if (!records.length) continue;
        if (doDedupe) {
          const d = imp.dedupeTableRecords(records);
          records = d.records;
          removed += d.removed;
        }
        const label = t.sheetName || t.fileName || "";
        const name = st.parsed.length === 1 ? st.name : `${st.name} · ${label}`;
        const ds = makeDataset(records, kind, name, label || t.fileName);
        ds.categoryField = imp.detectCategoryColumn(
          Object.keys(records[0] || {}),
          records,
        );
        created.push(ds);
      }
    }
  }

  if (!created.length) {
    toast("没有解析出可用记录，请检查文件格式", "error");
    return;
  }
  doc.datasets.push(...created);
  doc.activeDatasetId = created[0].id;
  doc.ui.page = "library";
  cache.clear();
  markDirty();
  closeModal($("dialog.modal"));
  location.hash = "#/library";
  render();
  const total = created.reduce((s, d) => s + d.records.length, 0);
  toast(
    `已导入 ${created.length > 1 ? created.length + " 个数据集 · " : ""}${total} 条${removed ? `，去重 ${removed} 条` : ""}`,
  );
  setTimeout(() => openRecommendationsModal(created[0]), 450);
}

function openPaste() {
  const d = openModal({
    title: "粘贴文本",
    desc: "支持知网 RefWorks 文本、CSV/TSV 表格，或按空行分隔的多条文本。",
    wide: true,
    body: `<div class="field"><label>文本内容</label><textarea class="textarea" id="paste-text" style="min-height:220px" placeholder="直接粘贴知网导出的 RefWorks 文本，或带表头的 CSV/TSV 数据…"></textarea></div>
      <div class="form-grid" style="margin-top:12px"><div class="field"><label>数据类型</label><select class="select" id="paste-kind">${IMPORT_KINDS.map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select></div>
      <div class="field"><label>数据集名称</label><input class="input" id="paste-name" placeholder="粘贴数据" /></div></div>`,
    footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="paste-run">解析并导入</button>`,
  });
  d.querySelector("#paste-run").onclick = () => {
    const text = d.querySelector("#paste-text").value.trim();
    const kind = d.querySelector("#paste-kind").value;
    const name = d.querySelector("#paste-name").value.trim() || "粘贴数据";
    if (!text) {
      toast("请先粘贴内容", "warn");
      return;
    }
    const table = parsePastedTable(text);
    if (table) {
      d.close();
      const resolved =
        kind === "auto"
          ? imp.detectDatasetKind(table.columns, table.rows)
          : kind;
      openImport(resolved);
      ui.import.name = name;
      ui.import.parsed = [table];
      ui.import.kinds = [resolved];
      ui.import.selected = [0];
      ui.import.dedupe = true;
      ui.import.detected = resolved;
      ui.import.mapping = imp.detectMapping(table.columns, resolved);
      ui.import.step = "review";
      ui.import.warnings = [`已识别为${kindName(resolved)}；所有列都会保留。`];
      refreshImport();
      return;
    }
    const ref = imp.parseRefWorks(text);
    let records;
    if (ref.length > 1) records = ref;
    else {
      records = text.split(/\r?\n\s*\r?\n/).map((p, i) => ({
        id: uid("r"),
        title: p.split(/\r?\n/)[0].slice(0, 60) || `文本 ${i + 1}`,
        authors: [],
        institutions: [],
        journal: "",
        year: "",
        keywords: [],
        abstract: "",
        references: "",
        text: p,
        source: "粘贴文本",
        tags: [],
        demo: false,
      }));
    }
    const ds = {
      id: uid("ds"),
      projectId: doc.activeProjectId,
      name,
      kind,
      source: "粘贴文本",
      note: "",
      createdAt: NOW(),
      batch: { source: "粘贴文本", fileName: "pasted.txt", importedAt: NOW() },
      records,
    };
    doc.datasets.push(ds);
    doc.activeDatasetId = ds.id;
    markDirty();
    cache.clear();
    d.close();
    location.hash = "#/library";
    render();
    toast(`已导入 ${records.length} 条文本`);
  };
}

function parsePastedTable(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 3) return null;
  const first = lines[0];
  const tabs = (first.match(/\t/g) || []).length;
  const commas = (first.match(/,/g) || []).length;
  if (tabs < 1 && commas < 2) return null;
  const delimiter = tabs >= commas ? "\t" : ",";
  const rows = imp.parseDelimited(text, delimiter);
  if (rows.length < 3) return null;
  const columns = rows[0].map((c, i) => c || `列${i + 1}`);
  return {
    kind: "table",
    columns,
    rows: rows
      .slice(1)
      .map((r) => Object.fromEntries(columns.map((c, i) => [c, r[i] || ""]))),
    fileName: "pasted-table",
  };
}

/* ================= preprocess modal ================= */
function openPreprocess() {
  const p = doc.settings.preprocess || {};
  const d = openModal({
    title: "文本预处理",
    desc: "参数会随图表与方法段落记录，改变后所有分析重新计算。",
    wide: true,
    body: `<div class="grid grid-2">
      <div class="field"><label>自定义词典（每行一个词，或用逗号/空格分隔）</label><textarea class="textarea" id="pp-terms" placeholder="如：算法审计&#10;生成式人工智能&#10;主流媒体系统性变革">${esc(p.customTerms || "")}</textarea>
        <span class="tiny faint">用于修正分词边界；词会被单独计数。</span></div>
      <div class="field"><label>额外停用词</label><textarea class="textarea" id="pp-stop" placeholder="每行一个">${esc(p.stopwords || "")}</textarea><span class="tiny faint">默认停用词已内置；这里补充你研究中的无信息词。</span></div>
    </div>
    <div class="grid grid-3" style="margin-top:12px">
      <div class="field"><label>最小词长</label><input class="input input-sm" type="number" id="pp-len" value="${p.minLen || 2}" min="1" max="4" /></div>
      <label class="check"><input type="checkbox" id="pp-syn" ${p.synonyms !== false ? "checked" : ""} />合并同义词</label>
      <label class="check"><input type="checkbox" id="pp-noun" ${p.nounsOnly ? "checked" : ""} />名词性筛选（规则）</label>
    </div>
    <div class="notice" style="margin-top:14px">${icon("alert")}<div>名词性筛选用后缀与词表规则判断，不等同于词性标注；论文中请如实说明预处理方法。</div></div>`,
    footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="pp-save">保存并重算</button>`,
  });
  d.querySelector("#pp-save").onclick = () => {
    doc.settings.preprocess = {
      customTerms: d.querySelector("#pp-terms").value,
      stopwords: d.querySelector("#pp-stop").value,
      minLen: Number(d.querySelector("#pp-len").value) || 2,
      synonyms: d.querySelector("#pp-syn").checked,
      nounsOnly: d.querySelector("#pp-noun").checked,
    };
    cache.clear();
    markDirty();
    d.close();
    render();
    toast("预处理参数已更新，分析已重新计算");
  };
}

/* ================= record / dataset / sampling ================= */
function openRecord(id) {
  const ds = activeDataset();
  const r = ds?.records.find((x) => x.id === id);
  if (!r) return;
  const c = doc.codings[r.id] || {};
  const generic = wideDataset(ds);
  const p = profileDataset(ds);
  const firstCol = p.columns[0]?.key;
  const title =
    r.title ||
    (firstCol ? cellText(r[firstCol]) : "") ||
    `${kindName(ds.kind)}记录`;
  const codingRow =
    (c.coderA || []).length || (c.coderB || []).length
      ? `<dt>编码 A</dt><dd>${esc((c.coderA || []).map(catName).join("、") || "—")}</dd><dt>编码 B</dt><dd>${esc((c.coderB || []).map(catName).join("、") || "—")}</dd>`
      : "";
  openModal({
    title,
    desc: generic
      ? `${kindName(ds.kind)} · ${p.columns.length} 个字段 · ${dateShort(ds.batch?.importedAt || ds.createdAt)}`
      : `${kindName(ds.kind)} · ${r.journal || r.source || "未知来源"} · ${r.year || "年份缺失"}`,
    wide: true,
    body: generic
      ? `<div class="grid grid-2" style="gap:18px">
          <div><dl class="kv">
            ${p.columns
              .slice(0, 14)
              .map(
                (col) =>
                  `<dt>${esc(col.key)}</dt><dd>${esc(cellText(r[col.key]))}</dd>`,
              )
              .join("")}
            ${codingRow}
          </dl></div>
          <div class="card flat" style="padding:14px;background:var(--accent-soft)"><div class="tiny faint">数据来源</div><div class="small">${esc(ds.batch?.fileName || ds.source || "用户导入")} · ${dateShort(ds.batch?.importedAt || ds.createdAt)}</div><div class="tiny faint" style="margin-top:10px">记录 ID</div><div class="small mono">${esc(r.id || "—")}</div></div>
        </div>
        <div class="row" style="margin-top:14px"><button class="btn btn-sm" data-act="recordToChart" data-id="${r.id}">${icon("chart", "ico-sm")}在图表中筛选此记录</button><span class="grow"></span><button class="btn btn-sm btn-danger" data-act="deleteRecord" data-id="${r.id}">删除记录</button></div>`
      : `<div class="grid grid-2" style="gap:18px">
      <div><dl class="kv">
        <dt>作者</dt><dd>${esc((r.authors || []).join("、") || "—")}</dd>
        <dt>机构</dt><dd>${esc((r.institutions || []).join("、") || "—")}</dd>
        <dt>期刊/来源</dt><dd>${esc(r.journal || r.source || "—")}</dd>
        <dt>年份</dt><dd>${esc(r.year || "—")}</dd>
        <dt>DOI</dt><dd>${esc(r.doi || "—")}</dd>
        <dt>关键词</dt><dd>${(r.keywords || []).map((k) => `<span class="chip" style="font-size:13px;padding:1px 7px">${esc(k)}</span>`).join(" ") || "—"}</dd>
        <dt>编码 A</dt><dd>${esc((c.coderA || []).map(catName).join("、") || "—")}</dd>
        <dt>编码 B</dt><dd>${esc((c.coderB || []).map(catName).join("、") || "—")}</dd>
      </dl>
      <div class="card flat" style="padding:14px;background:var(--accent-soft)"><div class="tiny faint">数据来源</div><div class="small">${esc(ds.batch?.fileName || ds.source || "用户导入")} · ${dateShort(ds.batch?.importedAt || ds.createdAt)}</div></div>
      </div>
      <div style="margin-top:16px"><div class="tiny faint" style="margin-bottom:6px">摘要 / 正文</div><div style="font-size:16px;line-height:1.9;max-height:340px;overflow:auto;padding-right:6px">${esc(r.abstract || r.text || "（无）")}</div></div>
      <div class="row" style="margin-top:14px"><button class="btn btn-sm" data-act="recordToChart" data-id="${r.id}">${icon("chart", "ico-sm")}在图表中筛选此记录</button><span class="grow"></span><button class="btn btn-sm btn-danger" data-act="deleteRecord" data-id="${r.id}">删除记录</button></div>`,
  });
}

function openDatasetForm() {
  const d = openModal({
    title: "新建数据集",
    body: `<div class="grid" style="gap:12px">
      <div class="field"><label>名称</label><input class="input" id="ds-name" placeholder="如：2025 年核心期刊文献" /></div>
      <div class="field"><label>类型</label><select class="select" id="ds-kind">${[
        ["literature", "文献"],
        ["platform", "平台文本"],
        ["survey", "问卷数据"],
        ["qualitative", "访谈转录"],
      ]
        .map(([v, n]) => `<option value="${v}">${n}</option>`)
        .join("")}</select></div>
      <div class="field"><label>说明</label><textarea class="textarea" id="ds-note" style="min-height:70px" placeholder="抽样口径、检索式或伦理说明"></textarea></div>
    </div>`,
    footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="ds-create">创建</button>`,
  });
  d.querySelector("#ds-create").onclick = () => {
    const name =
      d.querySelector("#ds-name").value.trim() ||
      `数据集 ${projectDatasets().length + 1}`;
    const ds = {
      id: uid("ds"),
      projectId: doc.activeProjectId,
      name,
      kind: d.querySelector("#ds-kind").value,
      note: d.querySelector("#ds-note").value.trim(),
      records: [],
      source: "手动创建",
      createdAt: NOW(),
      batch: { source: "手动创建", importedAt: NOW() },
    };
    doc.datasets.push(ds);
    doc.activeDatasetId = ds.id;
    markDirty();
    d.close();
    render();
    toast("数据集已创建，可以开始导入或粘贴记录");
  };
}

function openDatasetMenu() {
  const ds = activeDataset();
  if (!ds) return;
  openModal({
    title: "数据集设置",
    desc: ds.name,
    body: `<div class="field"><label>名称</label><input class="input" id="ds-rename" value="${esc(ds.name)}" /></div>
      <div class="field" style="margin-top:10px"><label>说明 / 抽样说明</label><textarea class="textarea" id="ds-note" style="min-height:110px">${esc(ds.note || "")}</textarea></div>
      <div class="kv tiny" style="margin-top:14px"><dt>类型</dt><dd>${esc(kindName(ds.kind))}</dd><dt>记录数</dt><dd>${ds.records.length}</dd><dt>批次</dt><dd>${esc(ds.batch?.fileName || "—")}</dd></div>
      <div class="divider"></div>
      <button class="btn btn-sm btn-danger" data-act="deleteDataset">删除整个数据集</button>
      <span class="tiny faint" style="margin-left:8px">删除后 10 秒内可以撤销。</span>`,
    footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="ds-save">保存</button>`,
    onMount: (d) => {
      d.querySelector("#ds-save").onclick = () => {
        ds.name = d.querySelector("#ds-rename").value.trim() || ds.name;
        ds.note = d.querySelector("#ds-note").value.trim();
        markDirty();
        d.close();
        render();
        toast("数据集已更新");
      };
    },
  });
}

function openMergeModal() {
  const dsets = projectDatasets();
  if (dsets.length < 2) {
    toast("只有一个数据集，不需要合并", "warn");
    return;
  }
  const chosen = new Set(dsets.map((d) => d.id));
  const picks = () => dsets.filter((d) => chosen.has(d.id));
  const total = () => picks().reduce((s, d) => s + d.records.length, 0);
  const rowsHtml = () =>
    dsets
      .map(
        (d) => `<tr>
      <td><input type="checkbox" data-merge-ds="${d.id}" ${chosen.has(d.id) ? "checked" : ""} aria-label="${esc(d.name)}" /></td>
      <td><b>${esc(d.name)}</b><div class="tiny faint">${esc(kindName(d.kind))} · ${esc(d.batch?.fileName || d.source || "用户导入")}</div></td>
      <td class="num">${d.records.length}</td>
    </tr>`,
      )
      .join("");
  const d = openModal({
    title: "合并数据集",
    desc: "把几个数据集读成一份：列取并集，另加一列「来源数据集」；原数据集保留不动",
    wide: true,
    body: `<div class="table-wrap" style="max-height:280px"><table class="mapping-table"><thead><tr><th style="width:40px"></th><th>数据集</th><th class="num">记录</th></tr></thead><tbody id="merge-rows">${rowsHtml()}</tbody></table></div>
      <div class="field" style="margin-top:12px"><label>合并后的数据集名称</label><input class="input" id="merge-name" value="${esc(`${dsets[0].name.replace(/ · .*$/, "")} · 合并`)}" /></div>
      <div class="notice" style="margin-top:12px">${icon("check")}<div id="merge-summary">已选 ${dsets.length} 个 · 共 ${total()} 条；不会去重，也不会删掉原来的数据集。</div></div>`,
    footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="merge-apply">合并成 ${total()} 条</button>`,
    onMount: (m) => {
      const box = m.querySelector("#merge-rows");
      const summary = m.querySelector("#merge-summary");
      const apply = m.querySelector("#merge-apply");
      const sync = () => {
        summary.textContent = `已选 ${picks().length} 个 · 共 ${total()} 条；不会去重，也不会删掉原来的数据集。`;
        apply.textContent = `合并成 ${total()} 条`;
      };
      box.addEventListener("change", (e) => {
        const t = e.target;
        if (!(t instanceof HTMLInputElement) || !t.dataset.mergeDs) return;
        if (t.checked) chosen.add(t.dataset.mergeDs);
        else chosen.delete(t.dataset.mergeDs);
        sync();
      });
      apply.onclick = () => {
        const list = picks();
        if (list.length < 2) {
          toast("至少选两个数据集", "warn");
          return;
        }
        const cols = [];
        list.forEach((x) =>
          x.records.forEach((r) =>
            Object.keys(r).forEach((k) => {
              if (
                k.startsWith("_") ||
                k === "id" ||
                k === "importedAt" ||
                cols.includes(k)
              )
                return;
              cols.push(k);
            }),
          ),
        );
        const records = list.flatMap((x) =>
          x.records.map((r) => {
            const rec = {};
            cols.forEach((c) => {
              rec[c] = Array.isArray(r[c])
                ? r[c].slice()
                : r[c] === undefined
                  ? ""
                  : r[c];
            });
            rec.来源数据集 = x.name;
            if (r.id) rec.id = r.id;
            rec.importedAt = r.importedAt || NOW();
            return rec;
          }),
        );
        const kind = list.every((x) => x.kind === list[0].kind)
          ? list[0].kind
          : "table";
        const name =
          m.querySelector("#merge-name").value.trim() ||
          `${list[0].name} · 合并`;
        const ds = makeDataset(
          records,
          kind,
          name,
          list.map((x) => x.name).join("、"),
        );
        ds.categoryField = imp.detectCategoryColumn(cols, records);
        doc.datasets.push(ds);
        doc.activeDatasetId = ds.id;
        doc.ui.page = "library";
        cache.clear();
        markDirty();
        d.close();
        location.hash = "#/library";
        render();
        toast(`已合并 ${list.length} 个数据集，共 ${records.length} 条`);
      };
    },
  });
}

function openFilterSettings() {
  const ds = activeDataset();
  if (!ds) return;
  const fields = filterableFields(ds);
  if (!fields.length) {
    toast("这个数据集没有可筛选的列", "warn");
    return;
  }
  const draft = (
    ui.library.filters.length
      ? ui.library.filters
      : [{ field: fields[0].key, op: "eq", value: "" }]
  ).map((f) => ({ ...f }));
  let d = null;
  const rowsHtml = () =>
    draft
      .map((f, i) => {
        const values = distinctValues(ds, f.field);
        const noValue = f.op === "empty" || f.op === "notempty";
        const valueCell = noValue
          ? `<span class="tiny faint" style="align-self:center">不需要填值</span>`
          : f.op === "contains"
            ? `<input class="input input-sm" data-v="${i}" value="${esc(f.value ?? "")}" placeholder="包含的文字" />`
            : `<select class="select input-sm" data-v="${i}"><option value="">（任选值）</option>${values.map((v) => `<option value="${esc(v)}" ${String(f.value ?? "") === v ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>`;
        return `<div class="filter-row" style="display:grid;grid-template-columns:minmax(120px,1.1fr) 104px minmax(140px,1.2fr) 36px;gap:8px;align-items:center;margin-bottom:8px">
      <select class="select input-sm" data-f="${i}">${fields.map((x) => `<option value="${esc(x.key)}" ${x.key === f.field ? "selected" : ""}>${esc(x.label)}</option>`).join("")}</select>
      <select class="select input-sm" data-o="${i}">${FILTER_OPS.map(([k, n]) => `<option value="${k}" ${(f.op || "eq") === k ? "selected" : ""}>${n}</option>`).join("")}</select>
      ${valueCell}
      <button class="btn btn-sm btn-ghost" data-remove="${i}" aria-label="删除这个条件" title="删除这个条件">${icon("trash", "ico-sm")}</button>
    </div>`;
      })
      .join("");
  d = openModal({
    title: "筛选设置",
    desc: `${ds.name} · 只影响列表显示，不改动数据`,
    wide: true,
    body: `<div id="filter-rows">${rowsHtml()}</div>
      <div class="row" style="margin-top:8px"><button class="btn btn-sm" id="filter-add">${icon("plus", "ico-sm")}添加条件</button><span class="grow"></span><button class="btn btn-sm btn-ghost" id="filter-clear">清除全部</button></div>
      <div class="notice" style="margin-top:12px">${icon("filter")}<div>多个条件之间是「同时满足」。类别列可以直接选值；需要模糊匹配时把条件改成「包含」，再填文字。</div></div>`,
    footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="filter-apply">应用筛选</button>`,
    onMount: (m) => {
      const box = m.querySelector("#filter-rows");
      const collect = () => {
        m.querySelectorAll("[data-f]").forEach((el, i) => {
          draft[i].field = el.value;
        });
        m.querySelectorAll("[data-o]").forEach((el, i) => {
          draft[i].op = el.value;
        });
        m.querySelectorAll("[data-v]").forEach((el, i) => {
          draft[i].value = el.value;
        });
      };
      const redraw = () => {
        box.innerHTML = rowsHtml();
      };
      box.addEventListener("change", (e) => {
        const t = e.target;
        if (!(t instanceof Element)) return;
        const fi = t.dataset.f,
          oi = t.dataset.o;
        if (fi === undefined && oi === undefined) return;
        const i = Number(fi ?? oi);
        collect();
        draft[i].value = "";
        redraw();
      });
      box.addEventListener("click", (e) => {
        const btn =
          e.target instanceof Element
            ? e.target.closest("[data-remove]")
            : null;
        if (!btn) return;
        collect();
        draft.splice(Number(btn.dataset.remove), 1);
        if (!draft.length)
          draft.push({ field: fields[0].key, op: "eq", value: "" });
        redraw();
      });
      m.querySelector("#filter-add").onclick = () => {
        collect();
        draft.push({ field: fields[0].key, op: "eq", value: "" });
        redraw();
      };
      m.querySelector("#filter-clear").onclick = () => {
        draft.length = 0;
        draft.push({ field: fields[0].key, op: "eq", value: "" });
        redraw();
      };
      m.querySelector("#filter-apply").onclick = () => {
        collect();
        const next = draft
          .filter(
            (f) =>
              f.field &&
              (f.op === "empty" ||
                f.op === "notempty" ||
                String(f.value ?? "").trim() !== ""),
          )
          .map((f) => ({
            field: f.field,
            op: f.op || "eq",
            value: String(f.value ?? ""),
          }));
        ui.library.filters = next;
        ui.library.page = 0;
        d.close();
        render();
        toast(
          next.length ? `已应用 ${next.length} 个筛选条件` : "已清除筛选条件",
        );
      };
    },
  });
}

function openDedupe() {
  const ds = activeDataset();
  if (!ds) return;
  const groups = imp.findDuplicates(ds.records);
  const d = openModal({
    title: "去重与抽样",
    desc: `${ds.name} · ${ds.records.length} 条记录`,
    wide: true,
    body: `<div class="tabs"><button class="active" data-act="dedupeTab" data-tab="dup">重复检测</button><button data-act="dedupeTab" data-tab="sample">抽样</button></div>
      <div id="dedupe-pane">
        <div class="section-head"><h2 style="font-size:18px">疑似重复</h2><span class="badge ${groups.length ? "gold" : "green"}">${groups.length} 组</span></div>
        ${
          groups.length
            ? `<div class="table-wrap" style="max-height:300px"><table class="data"><thead><tr><th>组</th><th>标题</th><th>年份</th></tr></thead><tbody>
          ${groups.map((g, gi) => g.map((idx, k) => `<tr><td>${k === 0 ? `#${gi + 1}` : ""}</td><td class="small">${esc(ds.records[idx]?.title)}</td><td class="num">${esc(ds.records[idx]?.year)}</td></tr>`).join("")).join("")}
        </tbody></table></div><button class="btn btn-primary btn-sm" style="margin-top:10px" data-act="applyDedupe">合并重复（保留字段最全）</button>`
            : `<div class="notice">${icon("check")}<div>没有发现 DOI 相同或标题高度相似的记录。</div></div>`
        }
      </div>
      <div id="sample-pane" hidden>
        <div class="form-grid">
          <div class="field"><label>抽样方法</label><select class="select" id="sample-method"><option value="random">简单随机</option><option value="systematic">系统抽样</option><option value="stratified">分层抽样</option></select></div>
          <div class="field"><label>样本量</label><input class="input" id="sample-n" type="number" value="${Math.min(30, ds.records.length)}" /></div>
          <div class="field"><label>随机种子</label><input class="input" id="sample-seed" type="number" value="42" /></div>
          <div class="field"><label>分层字段</label><input class="input" id="sample-strata" placeholder="如：journal" /></div>
        </div>
        <div class="preview-table" id="sample-preview">生成抽样说明后显示可复现参数。</div>
        <div class="row" style="margin-top:10px"><button class="btn btn-sm" id="sample-generate">生成抽样说明</button><button class="btn btn-sm btn-primary" data-act="sampleCopy">创建抽样副本</button><button class="btn btn-sm" data-act="sampleNote">只保存说明</button></div>
      </div>`,
    onMount: (m) => {
      m.querySelector("#sample-generate").onclick = () => {
        const method = m.querySelector("#sample-method").value;
        const n = Number(m.querySelector("#sample-n").value) || 30;
        const seed = Number(m.querySelector("#sample-seed").value) || 42;
        const strata = m.querySelector("#sample-strata").value.trim();
        const res = imp.sampleRecords(ds.records, {
          method,
          n,
          seed,
          strataField: strata,
        });
        ui.sample = res;
        m.querySelector("#sample-preview").textContent = res.statement;
      };
      $$("[data-act='dedupeTab']", m).forEach(
        (btn) =>
          (btn.onclick = () => {
            $$("[data-act='dedupeTab']", m).forEach((b) =>
              b.classList.toggle("active", b === btn),
            );
            m.querySelector("#dedupe-pane").hidden = btn.dataset.tab !== "dup";
            m.querySelector("#sample-pane").hidden =
              btn.dataset.tab !== "sample";
          }),
      );
    },
  });
}

function markDirty() {
  doc.revision = doc.revision || 0;
  dirty = true;
  scheduleSave();
}

/* ======================================================================
   Part 2C — export, palette, history, editing, actions, events, boot
   ====================================================================== */

let loading = true;
const history = new Map();
let paletteEl = null;
let lastRenderedPage = null;

/* ---------------- small utilities ---------------- */
function download(name, content, mime = "text/plain") {
  const blob =
    content instanceof Blob
      ? content
      : new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 6000);
}

function slug(s) {
  return (
    String(s || "inklens")
      .replace(/[\\/:*?"<>|\s]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 64) || "inklens"
  );
}

function toCsv(rows) {
  return rows
    .map((row) =>
      row
        .map((v) => {
          const s = String(v ?? "");
          return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\r\n");
}

function elNS(tag, attrs = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attrs).forEach(
    ([k, v]) =>
      v !== null && v !== undefined && node.setAttribute(k, String(v)),
  );
  return node;
}

function notifyExportError(error) {
  toast(String(error?.message || error || "导出失败"), "error");
  console.error("[InkLens export]", error);
}

/* ---------------- chart → SVG ---------------- */
function decodeEntities(s) {
  return String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function chartSvgMarkup(chart, { width = 1000, height = 560 } = {}) {
  if (!chart) throw new Error("没有可导出的图表");
  const ds = datasetById(chart.datasetId) || activeDataset();
  if (!ds) throw new Error("图表绑定的数据集不存在");
  const host = document.createElement("div");
  host.style.cssText =
    "position:fixed;left:-12000px;top:0;width:1000px;height:560px;pointer-events:none;opacity:0";
  document.body.appendChild(host);
  let svg = null;
  try {
    svg = renderChart(host, chart, chartContext(chart));
  } finally {
    host.remove();
  }
  if (!svg) throw new Error("图表渲染失败");
  const clone = svg.cloneNode(true);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.setAttribute("viewBox", `0 0 ${width} ${height}`);
  clone.setAttribute("role", "img");
  clone.removeAttribute("style");
  if ((chart.style?.bg || "theme") !== "transparent") {
    clone.setAttribute(
      "style",
      `background:${themeOf(chart).background || "#ffffff"}`,
    );
  }
  const title = elNS("title");
  title.textContent = chart.name || "图表";
  const desc = elNS("desc");
  desc.textContent = `${chart.name || "图表"}。${decodeEntities(chartCaption(chart, ds))}。视觉主题：${themeByName(chart.themeId).name}。`;
  clone.insertBefore(title, clone.firstChild);
  clone.insertBefore(desc, clone.firstChild);
  return new XMLSerializer().serializeToString(clone);
}

function loadSvgImage(markup) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error("SVG 转图片失败：图表可能包含浏览器不支持的内容"));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  });
}

function wrapCanvasText(g, text, maxWidth, maxLines = 2) {
  const chars = [...String(text || "")];
  const lines = [];
  let line = "";
  for (const ch of chars) {
    if (g.measureText(line + ch).width > maxWidth && line) {
      lines.push(line);
      line = ch;
      if (lines.length === maxLines - 1) break;
    } else {
      line += ch;
    }
  }
  if (lines.length < maxLines) {
    const consumed = lines.join("").length;
    const rest = chars.slice(consumed).join("");
    if (rest) {
      let tail = rest;
      while (tail && g.measureText(tail + "…").width > maxWidth)
        tail = tail.slice(0, -1);
      lines.push(tail ? tail + (tail.length < rest.length ? "…" : "") : "");
    }
  }
  return lines;
}

async function chartCanvas(chart, markup, scale = 3, withCaption = true) {
  const theme = themeOf(chart);
  const ds = datasetById(chart.datasetId) || activeDataset();
  const img = await loadSvgImage(markup);
  const band = withCaption ? 108 : 0;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(1000 * scale);
  canvas.height = Math.round((560 + band) * scale);
  const g = canvas.getContext("2d");
  g.fillStyle = theme.background || "#ffffff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(img, 0, 0, 1000 * scale, 560 * scale);
  if (withCaption) {
    g.fillStyle = theme.text || "#22262A";
    g.textBaseline = "top";
    g.font = `${Math.round(10.5 * scale)}px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;
    const lines = wrapCanvasText(
      g,
      `图　${chart.style?.subtitle || chart.name}　${decodeEntities(chartCaption(chart, ds))}`,
      canvas.width - 80 * scale,
      2,
    );
    let y = (560 + 20) * scale;
    lines.forEach((l) => {
      g.fillText(l, 40 * scale, y);
      y += 16 * scale;
    });
    g.fillStyle = theme.muted || "#6E6E73";
    g.font = `${Math.round(9 * scale)}px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;
    g.fillText(
      "InkLens Workbench · 出图参数与数据版本见工作台快照",
      40 * scale,
      (560 + 20 + lines.length * 16 + 6) * scale,
    );
  }
  return canvas;
}

async function chartPngDataUrl(chart, markup, scale = 2, withCaption = false) {
  const canvas = await chartCanvas(
    chart,
    markup || chartSvgMarkup(chart),
    scale,
    withCaption,
  );
  return canvas.toDataURL("image/png");
}

/* ---------------- chart exports ---------------- */
function exportSvg(chart = activeChart()) {
  try {
    download(`${slug(chart.name)}.svg`, chartSvgMarkup(chart), "image/svg+xml");
    toast("SVG 矢量图已导出");
  } catch (error) {
    notifyExportError(error);
  }
}

function exportPng(chart = activeChart()) {
  try {
    const markup = chartSvgMarkup(chart);
    chartCanvas(chart, markup, 3, true)
      .then((canvas) => {
        canvas.toBlob((blob) => {
          if (!blob) {
            toast("PNG 生成失败，请改用 SVG", "error");
            return;
          }
          download(`${slug(chart.name)}.png`, blob, "image/png");
          toast("PNG 已导出：3000×2004 px（含图注）");
        }, "image/png");
      })
      .catch(notifyExportError);
  } catch (error) {
    notifyExportError(error);
  }
}

function exportChartHtml(chart = activeChart()) {
  try {
    const ds = datasetById(chart.datasetId) || activeDataset();
    const markup = chartSvgMarkup(chart);
    const theme = themeByName(chart.themeId);
    const table = tableMarkup(chart, chartContext(chart));
    const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(chart.name)} · 墨析工作台</title>
<style>
:root{--ink:#1D1D1F;--muted:#6E6E73;--line:#E5E7EB}
*{box-sizing:border-box}
body{margin:0;padding:40px 28px 60px;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;color:var(--ink);background:#F5F5F7}
figure{max-width:1040px;margin:0 auto;background:#fff;border:1px solid var(--line);border-radius:16px;padding:26px;box-shadow:0 20px 50px rgba(0,0,0,.06)}
svg{width:100%;height:auto;display:block}
figcaption{margin-top:14px;font-size:14.5px;line-height:1.8;color:var(--muted)}
h1{font-size:20px;margin:0 0 6px}
table{width:100%;border-collapse:collapse;margin-top:22px;font-size:15px}
th{border-top:1.4px solid #111;border-bottom:1px solid #111;text-align:left;padding:7px 8px;font-weight:600}
td{padding:6px 8px;border-bottom:1px solid #f0f0f0}
tr:last-child td{border-bottom:1.4px solid #111}
.num{text-align:right;font-variant-numeric:tabular-nums}
.meta{margin-top:26px;font-size:13.5px;color:var(--muted);line-height:1.9}
</style></head><body>
<figure>
<h1>${esc(chart.name)}</h1>
${markup}
<figcaption>${esc(chartCaption(chart, ds))}。视觉主题：${esc(theme.name)}；图表类型：${esc(chartType(chart.type).name)}。</figcaption>
${table}
<div class="meta">由墨析工作台导出 · ${new Date().toLocaleString("zh-CN")} · 数据版本 v${ds?._ver || 0}；同一份数据与参数可重新生成此图。</div>
</figure>
</body></html>`;
    download(`${slug(chart.name)}.html`, html, "text/html");
    toast("交互 HTML 已导出（含数据表与图注）");
  } catch (error) {
    notifyExportError(error);
  }
}

function exportChartPdf(chart = activeChart()) {
  try {
    const ds = datasetById(chart.datasetId) || activeDataset();
    const markup = chartSvgMarkup(chart);
    const host = document.createElement("div");
    host.className = "print-only-chart";
    host.innerHTML = `<figure><div class="poc-canvas">${markup}</div><figcaption>图　${esc(chart.style?.subtitle || chart.name)}　${esc(chartCaption(chart, ds))}</figcaption></figure>`;
    document.body.appendChild(host);
    document.documentElement.classList.add("printing-chart");
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      host.remove();
      document.documentElement.classList.remove("printing-chart");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1500);
    }, 120);
    toast("已打开打印对话框：选择「另存为 PDF」即可");
  } catch (error) {
    notifyExportError(error);
  }
}

/* ---------------- report exports ---------------- */
async function reportExportBody({ raster = false, scale = 2 } = {}) {
  const paper = $(".report-paper");
  if (!paper) throw new Error("报告还没生成");
  const clone = paper.cloneNode(true);
  const hosts = [...clone.querySelectorAll("[data-report-chart]")];
  for (const host of hosts) {
    const chart = doc.charts.find(
      (c) => c.id === host.getAttribute("data-report-chart"),
    );
    if (!chart) {
      host.remove();
      continue;
    }
    try {
      const markup = chartSvgMarkup(chart);
      host.innerHTML = raster
        ? `<img alt="${esc(chart.name)}" src="${await chartPngDataUrl(chart, markup, scale, false)}" style="max-width:100%;height:auto" />`
        : markup;
      host.removeAttribute("style");
    } catch (error) {
      host.innerHTML = `<div style="padding:20px;border:1px dashed #ccc;color:#888;font-size:14px">图表「${esc(chart.name)}」导出失败：${esc(error.message || error)}</div>`;
    }
  }
  return clone.innerHTML;
}

async function exportWord() {
  try {
    toast("正在生成 Word 文稿，图表较多的报告需要几秒…");
    const body = await reportExportBody({ raster: true, scale: 2 });
    const html = `<!doctype html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="zh-CN"><head><meta charset="utf-8">
<title>${esc(doc.reportConfig.title)}</title>
<style>
@page{size:A4;margin:2.4cm 2.2cm}
body{font-family:"Songti SC","SimSun",serif;font-size:11pt;line-height:1.9;color:#111}
h1{font-size:17pt;text-align:center;font-weight:600}
h2{font-size:12.5pt;margin:18pt 0 6pt}
h3{font-size:11.5pt;margin:12pt 0 4pt}
p{text-align:justify}
table{border-collapse:collapse;width:100%;font-size:10pt;margin:8pt 0}
th{border-top:1.4pt solid #000;border-bottom:.8pt solid #000;padding:4pt;text-align:left}
td{padding:4pt;border-bottom:.4pt solid #ddd}
.num{text-align:right}
figure{margin:12pt 0;text-align:center}
figcaption{font-size:9pt;color:#444}
img{max-width:100%}
.refs{font-size:9.5pt}
.tiny{font-size:8.5pt;color:#666}
</style></head><body>${body}</body></html>`;
    download(`${slug(doc.reportConfig.title)}.doc`, html, "application/msword");
    toast("Word 文稿已导出（.doc，可用 Word / WPS 打开后另存为 .docx）");
  } catch (error) {
    notifyExportError(error);
  }
}

async function exportReportHtml() {
  try {
    const body = await reportExportBody({ raster: false });
    download(
      `${slug(doc.reportConfig.title)}.html`,
      reportHtmlDocument(body),
      "text/html",
    );
    toast("报告 HTML 已导出（图表为矢量 SVG）");
  } catch (error) {
    notifyExportError(error);
  }
}

function printReport() {
  if (!$(".report-paper")) {
    toast("报告还没生成", "warn");
    return;
  }
  document.documentElement.classList.add("printing-report");
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.documentElement.classList.remove("printing-report");
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  setTimeout(() => {
    window.print();
    setTimeout(cleanup, 1500);
  }, 120);
}

async function exportPpt() {
  try {
    toast("正在生成答辩放映稿…");
    const ds = activeDataset();
    const cfg = doc.reportConfig;
    const figs = reportCharts();
    const slides = [];
    slides.push(
      `<section class="slide active title"><p class="kicker">墨析工作台 · InkLens Workbench</p><h1>${esc(cfg.title)}</h1><p class="meta">${esc(cfg.author)} · ${new Date().toLocaleDateString("zh-CN")}</p><p class="note">数据：${esc(ds?.name || "—")}</p></section>`,
    );
    const method = methodParagraph(ds)
      .replace(/<\/p>/g, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .split(/(?<=。)/)
      .filter(Boolean);
    slides.push(
      `<section class="slide"><h2>研究设计与方法</h2><ul>${method.map((p) => `<li>${esc(p.trim())}</li>`).join("")}</ul></section>`,
    );
    if (figs.length) {
      slides.push(
        `<section class="slide"><h2>分析结果</h2><ol class="toc">${figs.map((c, i) => `<li><b>图 ${i + 1}</b> ${esc(c.name)}</li>`).join("")}</ol></section>`,
      );
      for (const [i, chart] of figs.entries()) {
        let img = "";
        try {
          img = await chartPngDataUrl(chart, chartSvgMarkup(chart), 2, false);
        } catch {
          /* keep caption-only slide */
        }
        slides.push(
          `<section class="slide figure"><h2>图 ${i + 1}　${esc(chart.name)}</h2>${img ? `<img src="${img}" alt="${esc(chart.name)}" />` : `<p class="note">图表渲染失败，请回到工作台重新导出。</p>`}<p class="cap">${esc(chartCaption(chart, datasetById(chart.datasetId) || ds))}</p></section>`,
        );
      }
    }
    slides.push(
      `<section class="slide"><h2>研究局限</h2><ul><li>样本来自用户导入的文献与平台文本，抽样框与可获得性可能带来选择偏差。</li><li>词频、共现与主题结果依赖分词、停用词与主题数参数，参数变化可能影响结果。</li><li>词典法情感分析只作为趋势参考，不宜单独作为效度依据。</li><li>内容分析信度覆盖双人编码单元，未覆盖全部编码情境。</li></ul></section>`,
    );
    slides.push(
      `<section class="slide end"><h1>谢谢</h1><p class="meta">由墨析工作台生成 · 图表参数与数据版本可溯源</p></section>`,
    );
    const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(cfg.title)} · 答辩放映</title>
<style>
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:#0C0E12;color:#F2F4F7;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;overflow:hidden}
.slide{position:absolute;inset:0;display:none;flex-direction:column;justify-content:center;padding:6vh 7vw;background:radial-gradient(120% 90% at 12% 0%,#1A2430 0%,#0C0E12 62%)}
.slide.active{display:flex;animation:fade .32s ease}
@keyframes fade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.kicker{margin:0 0 18px;color:#8FB3D9;font-size:16px;letter-spacing:.18em}
h1{font-size:clamp(30px,4.2vw,58px);line-height:1.25;margin:0 0 26px;font-weight:600}
h2{font-size:clamp(22px,2.4vw,34px);margin:0 0 28px;font-weight:600;color:#E8EEF6}
.meta{color:#A7B0B9;font-size:18px;margin:4px 0}
.note{color:#7F8A95;font-size:15px;margin-top:26px;line-height:1.8;max-width:70ch}
ul,p,ol{font-size:clamp(15px,1.35vw,20px);line-height:1.95;color:#D6DDE5;max-width:92ch}
li{margin-bottom:10px}
li::marker{color:#8FB3D9}
.toc{list-style:none;padding:0}
.toc b{color:#8FB3D9;font-weight:600;margin-right:10px}
.figure img{max-width:100%;max-height:60vh;object-fit:contain;border-radius:10px;background:#fff;padding:8px}
.figure h2{font-size:clamp(18px,1.8vw,24px);margin-bottom:16px}
.cap{font-size:14.5px;color:#8B959F;margin-top:14px;max-width:none}
.end{text-align:center;align-items:center}
.hud{position:fixed;right:22px;bottom:16px;font-size:14px;color:#5F6A75;display:flex;gap:16px;letter-spacing:.04em}
.bar{position:fixed;left:0;bottom:0;height:2px;background:#4A7FB5;transition:width .3s}
@media print{
  html,body{overflow:visible;background:#fff;color:#111}
  .slide{position:relative;display:flex;page-break-after:always;height:100vh;background:#fff}
  .hud,.bar{display:none}
  h1,h2{color:#111}
  ul,p,ol,.meta,.note{color:#333}
}
</style></head><body>
<div class="deck">${slides.join("")}</div>
<div class="hud"><span id="pn">1 / ${slides.length}</span><span>← → / 空格 翻页 · F 全屏 · P 打印</span></div>
<div class="bar" id="bar" style="width:${100 / slides.length}%"></div>
<script>
(function(){
  var slides=[].slice.call(document.querySelectorAll('.slide'));
  var i=0;
  function show(n){
    i=Math.max(0,Math.min(slides.length-1,n));
    slides.forEach(function(s,k){ s.classList.toggle('active',k===i); });
    document.getElementById('pn').textContent=(i+1)+' / '+slides.length;
    document.getElementById('bar').style.width=((i+1)/slides.length*100)+'%';
  }
  document.addEventListener('keydown',function(e){
    if(e.key==='ArrowRight'||e.key===' '||e.key==='PageDown'){ e.preventDefault(); show(i+1); }
    if(e.key==='ArrowLeft'||e.key==='PageUp'){ e.preventDefault(); show(i-1); }
    if(e.key==='Home'){ show(0); }
    if(e.key==='End'){ show(slides.length-1); }
    if(e.key==='f'||e.key==='F'){ if(document.fullscreenElement){document.exitFullscreen();}else{document.documentElement.requestFullscreen();} }
    if(e.key==='p'||e.key==='P'){ window.print(); }
  });
  document.addEventListener('click',function(e){
    if(e.target.closest('a')) return;
    show(e.clientX < window.innerWidth*0.22 ? i-1 : i+1);
  });
  show(0);
})();
</script>
</body></html>`;
    download(`${slug(cfg.title)}-答辩放映.html`, html, "text/html");
    toast(`答辩放映稿已导出：${slides.length} 页（HTML，可全屏放映或打印）`);
  } catch (error) {
    notifyExportError(error);
  }
}

/* ---------------- theme & template sharing ---------------- */
function currentThemePayload() {
  const chart = activeChart();
  const theme = themeByName(chart?.themeId);
  return {
    id: theme.id,
    name: theme.name,
    desc: theme.desc || "",
    colors: paletteOf(theme, chart?.style || {}).slice(0, 12),
    background: theme.background,
    text: theme.text,
    muted: theme.muted,
    grid: theme.grid,
    axis: theme.axis,
    font: theme.font,
    exportedAt: NOW(),
    app: "InkLens Workbench",
  };
}

function exportThemeJson() {
  const payload = currentThemePayload();
  download(
    `${slug(payload.name)}.theme.json`,
    JSON.stringify(payload, null, 2),
    "application/json",
  );
  toast("主题 JSON 已导出");
}

function exportThemeCss() {
  const t = currentThemePayload();
  const vars = t.colors
    .map((c, i) => `  --ink-chart-${i + 1}: ${c};`)
    .join("\n");
  const css = `/* ${t.name} — InkLens chart theme */\n:root {\n${vars}\n  --ink-chart-bg: ${t.background};\n  --ink-chart-text: ${t.text};\n  --ink-chart-muted: ${t.muted};\n  --ink-chart-grid: ${t.grid};\n  --ink-chart-axis: ${t.axis};\n  --ink-chart-font: ${t.font};\n}\n`;
  download(`${slug(t.name)}.theme.css`, css, "text/css");
  toast("CSS 变量已导出");
}

function importThemeFile() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const colors = (Array.isArray(data.colors) ? data.colors : [])
        .filter((c) => /^#[0-9a-f]{3,8}$/i.test(String(c)))
        .slice(0, 12);
      if (!colors.length) throw new Error("主题里没有可用的十六进制颜色");
      const theme = {
        id: uid("theme"),
        name: String(
          data.name || file.name.replace(/\.(json|theme)$/i, "") || "导入主题",
        ).slice(0, 40),
        desc: String(data.desc || "从主题文件导入").slice(0, 120),
        colors,
        background: /^#[0-9a-f]{3,8}$/i.test(data.background || "")
          ? data.background
          : "#FFFFFF",
        text: /^#[0-9a-f]{3,8}$/i.test(data.text || "") ? data.text : "#22262A",
        muted: /^#[0-9a-f]{3,8}$/i.test(data.muted || "")
          ? data.muted
          : "#6E6E73",
        grid: /^#[0-9a-f]{3,8}$/i.test(data.grid || "") ? data.grid : "#E5E7EB",
        axis: /^#[0-9a-f]{3,8}$/i.test(data.axis || "") ? data.axis : "#9AA0A6",
        font: String(
          data.font ||
            "-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif",
        ),
        custom: true,
      };
      doc.themes.push(theme);
      markDirty();
      applyCustomTheme(theme);
      toast(`主题「${theme.name}」已导入并应用`);
    } catch (error) {
      toast(`主题导入失败：${error.message || error}`, "error");
    }
  };
  input.click();
}

function applyCustomTheme(theme) {
  const chart = activeChart();
  if (!chart || !theme) return;
  const { id, name, desc, custom, ...rest } = theme;
  chart.themeId = theme.id;
  chart.themeOverride = clone(rest);
  chart.style.palette = theme.colors.slice();
  chart.style.colorOverride = false;
  chart.style.singleColor = theme.colors[0];
  chart.updatedAt = NOW();
  pushHistory(chart);
  markDirty();
  render();
  toast(`已应用自定义主题「${theme.name}」`);
}

/* ---------------- palette ---------------- */
function buildPaletteItems() {
  const items = PAGES.map((p) => ({
    label: `前往 · ${p.name}`,
    hint: p.group,
    icon: p.icon,
    run: () => navTo(p.id),
  }));
  items.push(
    {
      label: "导入数据",
      hint: "知网 / Excel / CSV / PDF",
      icon: "import",
      run: () => openImport("auto"),
    },
    {
      label: "粘贴文本",
      hint: "RefWorks 或表格",
      icon: "plus",
      run: () => openPaste(),
    },
    {
      label: "新建图表",
      hint: "50+ 科研图型",
      icon: "chart",
      run: () => openNewChartModal(),
    },
    {
      label: "图表样式面板",
      hint: "数据 / 样式 / 配色 / 坐标轴 / 导出",
      icon: "settings",
      run: () => {
        navTo("studio");
        $("#inspector")?.removeAttribute("hidden");
      },
    },
    {
      label: "报告设置",
      hint: "标题、作者与章节",
      icon: "report",
      run: () => openReportSettings(),
    },
    {
      label: "导出 Word 文稿",
      hint: "含三线表与图表",
      icon: "download",
      run: () => exportWord(),
    },
    {
      label: "导出报告 HTML",
      hint: "矢量图表",
      icon: "download",
      run: () => exportReportHtml(),
    },
    {
      label: "导出答辩放映稿",
      hint: "HTML 幻灯片",
      icon: "download",
      run: () => exportPpt(),
    },
    {
      label: "打印 / 另存 PDF",
      hint: "报告",
      icon: "download",
      run: () => printReport(),
    },
    {
      label: "切换深色 / 浅色",
      hint: "界面主题",
      icon: "moon",
      run: () => {
        const dark = document.documentElement.dataset.theme === "dark";
        doc.settings.theme = dark ? "light" : "dark";
        applyTheme();
        markDirty();
      },
    },
    {
      label: "切换字号",
      hint: "大 / 中 / 小",
      icon: "settings",
      run: () => {
        const order = ["large", "medium", "small"];
        doc.settings.fontScale =
          order[(order.indexOf(doc.settings.fontScale) + 1) % 3];
        applyFont();
        markDirty();
      },
    },
    {
      label: "设计与方法规范",
      hint: "12 个部分",
      icon: "spec",
      run: () => navTo("spec"),
    },
  );
  doc.charts.forEach((c) =>
    items.push({
      label: `打开图表 · ${c.name}`,
      hint: `${chartType(c.type).name} · ${themeByName(c.themeId).name}`,
      icon: "chart",
      run: () => openChartAction(c.id),
    }),
  );
  doc.datasets.forEach((d) =>
    items.push({
      label: `切换到数据集 · ${d.name}`,
      hint: `${kindName(d.kind)} · ${d.records.length} 条`,
      icon: "library",
      run: () => {
        doc.activeDatasetId = d.id;
        markDirty();
        navTo("library");
        render();
      },
    }),
  );
  return items;
}

function openPalette() {
  if (paletteEl) return;
  const all = buildPaletteItems();
  let filtered = all.slice(0, 40);
  let active = 0;
  const root = document.createElement("div");
  root.className = "palette";
  root.innerHTML = `<div class="palette-box" role="dialog" aria-modal="true" aria-label="命令面板">
    <input class="palette-input" id="palette-input" placeholder="搜索页面、图表、命令…" autocomplete="off" spellcheck="false" />
    <div class="palette-list" id="palette-list"></div>
  </div>`;
  document.body.appendChild(root);
  paletteEl = root;
  const input = root.querySelector("#palette-input");
  const list = root.querySelector("#palette-list");
  const draw = () => {
    list.innerHTML = filtered.length
      ? filtered
          .map(
            (it, i) =>
              `<div class="palette-item ${i === active ? "active" : ""}" data-index="${i}">${icon(it.icon || "chevron", "ico-sm")}<span>${esc(it.label)}</span><span class="k">${esc(it.hint || "")}</span></div>`,
          )
          .join("")
      : `<div class="palette-empty">没有匹配的命令</div>`;
    list
      .querySelector(".palette-item.active")
      ?.scrollIntoView({ block: "nearest" });
  };
  const submit = (index) => {
    const item = filtered[index];
    if (!item) return;
    closePalette();
    item.run();
  };
  const close = () => closePalette();
  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    filtered = (
      q
        ? all.filter((it) => `${it.label} ${it.hint}`.toLowerCase().includes(q))
        : all
    ).slice(0, 60);
    active = 0;
    draw();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      active = Math.min(filtered.length - 1, active + 1);
      draw();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      active = Math.max(0, active - 1);
      draw();
    } else if (e.key === "Enter") {
      e.preventDefault();
      submit(active);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  });
  list.addEventListener("mousemove", (e) => {
    const row = e.target.closest(".palette-item");
    if (!row) return;
    active = Number(row.dataset.index) || 0;
    list
      .querySelectorAll(".palette-item")
      .forEach((r, i) => r.classList.toggle("active", i === active));
  });
  list.addEventListener("click", (e) => {
    const row = e.target.closest(".palette-item");
    if (row) submit(Number(row.dataset.index) || 0);
  });
  root.addEventListener("mousedown", (e) => {
    if (e.target === root) close();
  });
  draw();
  input.focus();
}

function closePalette() {
  paletteEl?.remove();
  paletteEl = null;
}

function navTo(page) {
  if (!PAGES.some((p) => p.id === page)) return;
  if (location.hash === `#/${page}`) render();
  else location.hash = `#/${page}`;
}

/* ---------------- chart history ---------------- */
function chartState(chart) {
  return clone({
    name: chart.name,
    type: chart.type,
    themeId: chart.themeId,
    themeOverride: chart.themeOverride || null,
    mapping: chart.mapping,
    options: chart.options,
    filter: chart.filter,
    style: chart.style,
  });
}

function applyChartState(chart, state) {
  const next = clone(state);
  Object.assign(chart, next);
  chart.updatedAt = NOW();
}

function pushHistory(chart = activeChart()) {
  if (!chart) return;
  const key = JSON.stringify(chartState(chart));
  let h = history.get(chart.id);
  if (!h) {
    h = { stack: [], index: -1 };
    history.set(chart.id, h);
  }
  if (h.stack[h.index] === key) return;
  h.stack = h.stack.slice(0, h.index + 1);
  h.stack.push(key);
  if (h.stack.length > 60) h.stack.shift();
  h.index = h.stack.length - 1;
}

function stepHistory(delta) {
  const chart = activeChart();
  if (!chart) return;
  const h = history.get(chart.id);
  if (!h) {
    toast("还没有可撤销的编辑", "warn");
    return;
  }
  const next = h.index + delta;
  if (next < 0 || next >= h.stack.length) {
    toast(delta < 0 ? "已经到最早一步" : "已经是最新一步", "warn");
    return;
  }
  h.index = next;
  applyChartState(chart, JSON.parse(h.stack[next]));
  markDirty();
  render();
  toast(delta < 0 ? "已撤销一步" : "已重做一步");
}

function snapshotChart(note = "") {
  const chart = activeChart();
  if (!chart) return;
  chart.snapshots ||= [];
  chart.snapshots.push({
    id: uid("snap"),
    at: NOW(),
    note: note || "手动快照",
    dataVersion: datasetById(chart.datasetId)?._ver || 0,
    state: chartState(chart),
  });
  if (chart.snapshots.length > 24) chart.snapshots.shift();
  markDirty();
  renderInspector();
  toast("样式快照已保存，可在「导出」标签恢复");
}

function restoreSnapshot(id) {
  const chart = activeChart();
  const snap = chart?.snapshots?.find((s) => s.id === id);
  if (!snap) {
    toast("找不到这个快照", "error");
    return;
  }
  applyChartState(chart, snap.state);
  pushHistory(chart);
  markDirty();
  render();
  toast(`已恢复 ${dateShort(snap.at)} 的快照`);
}

/* ---------------- studio editing ---------------- */
function fieldUsed(chart, key) {
  if (!chart || !key) return false;
  if (Object.values(chart.mapping || {}).includes(key)) return true;
  return chart.filter?.field === key;
}

function setChartField(channel, field) {
  const chart = activeChart();
  if (!chart) return;
  if (!field) return;
  if (chart.locked) {
    toast("样式已锁定，先解锁再调整字段", "warn");
    return;
  }
  if (channel === "filter") chart.filter = { field, value: "" };
  else chart.mapping[channel] = field;
  chart.updatedAt = NOW();
  pushHistory(chart);
  markDirty();
  render();
  toast(
    channel === "filter"
      ? `筛选字段：${fieldLabelFor(field, datasetById(chart.datasetId))}`
      : `已把「${fieldLabelFor(field, datasetById(chart.datasetId))}」放到 ${channel.toUpperCase()} 通道`,
  );
}

function applyBind(el) {
  const chart = activeChart();
  if (!chart) return;
  const path = el.dataset.bind;
  if (!path) return;
  let value;
  if (el.type === "checkbox") value = el.checked;
  else if (el.type === "number" || el.type === "range")
    value = el.value === "" ? "" : Number(el.value);
  else value = el.value;
  if (path === "name") {
    chart.name = String(value || chart.name).slice(0, 80);
    chart.nameLocked = true;
  } else {
    if (chart.locked && path.startsWith("style.")) {
      toast("样式已锁定，先解锁再修改", "warn");
      renderInspector();
      return;
    }
    const parts = path.split(".");
    let obj = chart;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!obj[parts[i]] || typeof obj[parts[i]] !== "object")
        obj[parts[i]] = {};
      obj = obj[parts[i]];
    }
    obj[parts[parts.length - 1]] = value;
  }
  if (path === "style.bg" || path === "style.colorMode") {
    if (path === "style.bg" && value === "custom" && !chart.style.bgColor)
      chart.style.bgColor = themeByName(chart.themeId).background;
    chart.updatedAt = NOW();
    pushHistory(chart);
    markDirty();
    renderInspector();
    updateChartStage();
    return;
  }
  chart.updatedAt = NOW();
  pushHistory(chart);
  markDirty();
  updateChartStage();
}

function updateChartStage() {
  const chart = activeChart();
  const host = $("#chart-stage");
  if (!chart || !host) return;
  host.innerHTML = "";
  try {
    renderChart(host, chart, chartContext(chart));
  } catch (error) {
    host.innerHTML = `<div class="chart-empty">${esc(error.message || error)}</div>`;
  }
  const cap = $(".chart-caption .cap-title");
  if (cap)
    cap.textContent = `图 ${doc.charts.indexOf(chart) + 1}　${chart.style?.subtitle || chart.name}`;
  const caption = $(".chart-caption > span:nth-child(2)");
  if (caption)
    caption.textContent = chartCaption(
      chart,
      datasetById(chart.datasetId) || activeDataset(),
    );
  refreshFigureTable();
}

function createChart(type = "bar", opts = {}) {
  const ds = opts.datasetId ? datasetById(opts.datasetId) : activeDataset();
  if (!ds) {
    toast("请先导入数据，再新建图表", "warn");
    return null;
  }
  const theme = themeByName(doc.settings.chartTheme || "journal-blue");
  const chart = {
    id: uid("ch"),
    name: opts.name || `${chartType(type).name} ${doc.charts.length + 1}`,
    type,
    datasetId: ds.id,
    themeId: theme.id,
    mapping: opts.mapping || recommendedMapping(type, ds),
    filter: { field: "", value: "" },
    style: { ...clone(DEFAULT_STYLE), ...(opts.style || {}) },
    options: {
      aggregate: "count",
      topN: 12,
      sort: "desc",
      ...(opts.options || {}),
    },
    locked: false,
    nameLocked: false,
    version: 1,
    snapshots: [],
    createdAt: NOW(),
    updatedAt: NOW(),
  };
  chart.style.palette = appPalette();
  chart.style.colorOverride = false;
  chart.style.singleColor = chart.style.palette[0];
  doc.charts.push(chart);
  doc.activeChartId = chart.id;
  pushHistory(chart);
  markDirty();
  return chart;
}

function openChartAction(id) {
  const chart = doc.charts.find((c) => c.id === id);
  if (!chart) {
    toast("图表不存在", "warn");
    return;
  }
  doc.activeChartId = chart.id;
  if (!history.has(chart.id)) pushHistory(chart);
  markDirty();
  navTo("studio");
  if (pageFromHash() === "studio") render();
}

function goStudio(chart) {
  if (!chart) return;
  navTo("studio");
  render();
}

/* ---------------- modals used by actions ---------------- */
function openProjectModal() {
  const current = projectDatasets().length;
  const d = openModal({
    title: "项目",
    desc: "每个项目有自己的数据集、图表与报告；切换项目不会动数据。",
    body: `<div class="grid" style="gap:8px">
      ${doc.projects
        .map((p) => {
          const ds = doc.datasets.filter((x) => x.projectId === p.id);
          const n = ds.reduce((s, x) => s + (x.records || []).length, 0);
          const charts = doc.charts.filter((c) =>
            ds.some((x) => x.id === c.datasetId),
          ).length;
          return `<button class="card flat" style="padding:14px;text-align:left;cursor:pointer;border-color:${p.id === doc.activeProjectId ? "var(--accent)" : "var(--line)"}" data-act="useProject" data-id="${p.id}">
          <div class="row-between"><strong style="font-size:18px">${esc(p.name)}</strong>${p.id === doc.activeProjectId ? `<span class="badge green">当前</span>` : n ? `<span class="badge neutral">${n} 条</span>` : `<span class="badge neutral">空</span>`}</div>
          <div class="tiny faint" style="margin-top:6px">${ds.length} 个数据集 · ${n} 条记录 · ${charts} 张图表${p.desc ? " · " + esc(p.desc) : ""}</div>
        </button>`;
        })
        .join("")}
    </div>
    <div class="divider"></div>
    <div class="grid" style="gap:10px">
      <div class="field"><label>新建项目</label><input class="input" id="proj-name" placeholder="如：算法推荐与新闻回避" /></div>
      <div class="field"><label>说明（可选）</label><input class="input" id="proj-desc" placeholder="研究对象、材料与时间范围" /></div>
      ${current ? `<label class="check"><input type="checkbox" id="proj-move" checked />把当前项目的 ${current} 个数据集与图表移入新项目</label>` : ""}
    </div>`,
    footer: `<button class="btn" data-act="closeModal">关闭</button><button class="btn btn-primary" id="proj-create">新建项目</button>`,
    onMount: (m) => {
      m.querySelector("#proj-create").onclick = () => {
        const name = m.querySelector("#proj-name").value.trim();
        if (!name) {
          toast("请填写项目名称", "warn");
          return;
        }
        const move = m.querySelector("#proj-move")?.checked;
        const from = doc.activeProjectId;
        const p = {
          id: uid("proj"),
          name,
          desc: m.querySelector("#proj-desc").value.trim(),
          color: "#2F5D8A",
          createdAt: NOW(),
        };
        doc.projects.push(p);
        if (move)
          doc.datasets.forEach((x) => {
            if (x.projectId === from) x.projectId = p.id;
          });
        doc.activeProjectId = p.id;
        doc.activeDatasetId =
          doc.datasets.find((x) => x.projectId === p.id)?.id || "";
        doc.activeChartId =
          doc.charts.find((c) => datasetById(c.datasetId)?.projectId === p.id)
            ?.id || "";
        cache.clear();
        markDirty();
        m.close();
        render();
        toast(
          `项目「${name}」已创建${move ? `，已移入 ${current} 个数据集` : ""}`,
        );
      };
    },
  });
  return d;
}

function openNewChartModal() {
  const dsets = projectDatasets();
  if (!dsets.length) {
    toast("当前项目还没有数据集，先导入数据", "warn");
    return;
  }
  const groups = [...new Set(CHART_TYPES.map((t) => t.group))];
  openModal({
    title: "新建图表",
    desc: "先选数据类型，再在左侧切换图型；字段映射会自动给出推荐值。",
    wide: true,
    body: `<div class="form-grid">
      <div class="field"><label>数据集</label><select class="select" id="nc-ds">${dsets.map((d) => `<option value="${d.id}">${esc(d.name)}（${d.records.length} 条）</option>`).join("")}</select></div>
      <div class="field"><label>图表类型</label><select class="select" id="nc-type">${groups
        .map(
          (g) =>
            `<optgroup label="${esc(g)}">${CHART_TYPES.filter(
              (t) => t.group === g,
            )
              .map((t) => `<option value="${t.id}">${esc(t.name)}</option>`)
              .join("")}</optgroup>`,
        )
        .join("")}</select></div>
      <div class="field span-2"><label>图表名称（可选）</label><input class="input" id="nc-name" placeholder="留空自动命名，可随时修改" /></div>
    </div>`,
    footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="nc-create">创建图表</button>`,
    onMount: (m) => {
      m.querySelector("#nc-create").onclick = () => {
        const dsId = m.querySelector("#nc-ds").value;
        const type = m.querySelector("#nc-type").value;
        const name = m.querySelector("#nc-name").value.trim();
        m.close();
        createChart(type, { datasetId: dsId, name: name || undefined });
        navTo("studio");
        render();
        toast("图表已创建，拖动字段或切换类型开始调整");
      };
    },
  });
}

function openThemeSaveModal() {
  const chart = activeChart();
  if (!chart) return;
  openModal({
    title: "保存为我的主题",
    desc: "保存当前图表的色板、背景与字体，可复用到其他图表。",
    body: `<div class="grid" style="gap:12px">
      <div class="field"><label>主题名称</label><input class="input" id="th-name" value="${esc(themeByName(chart.themeId).name)} · 我的版本" /></div>
      <div class="field"><label>基于预设</label><select class="select" id="th-base">${CHART_THEMES.map((t) => `<option value="${t.id}" ${t.id === chart.themeId ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></div>
      <div class="tiny faint">当前色板：${paletteOf(themeOf(chart), chart.style)
        .slice(0, 8)
        .map(
          (c) =>
            `<span style="display:inline-block;width:16px;height:10px;border-radius:2px;background:${esc(c)};margin-right:3px"></span>`,
        )
        .join("")}</div>
    </div>`,
    footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="th-save">保存</button>`,
    onMount: (m) => {
      m.querySelector("#th-save").onclick = () => {
        const name = m.querySelector("#th-name").value.trim() || "我的主题";
        const base =
          CHART_THEMES.find(
            (t) => t.id === m.querySelector("#th-base").value,
          ) || CHART_THEMES[0];
        const theme = {
          ...clone(base),
          id: uid("theme"),
          name,
          desc: `自定义 · 基于「${base.name}」`,
          colors: (chart.style.palette || base.colors).slice(0, 12),
          custom: true,
        };
        doc.themes.push(theme);
        chart.themeId = theme.id;
        chart.themeOverride = {
          colors: theme.colors,
          background: theme.background,
          text: theme.text,
          muted: theme.muted,
          grid: theme.grid,
          axis: theme.axis,
          font: theme.font,
        };
        chart.style.palette = theme.colors.slice();
        chart.style.colorOverride = false;
        markDirty();
        m.close();
        render();
        toast(`主题「${name}」已保存并应用`);
      };
    },
  });
}

function openTemplateSaveModal() {
  const chart = activeChart();
  if (!chart) return;
  openModal({
    title: "保存图表模板",
    desc: "模板保存图表类型、字段映射与样式，换一个数据集也能套用。",
    body: `<div class="field"><label>模板名称</label><input class="input" id="tpl-name" value="${esc(chart.name)} 模板" /></div>
      <div class="notice" style="margin-top:12px">${icon("alert")}<div>套用模板时如果字段在新数据集中不存在，图表会显示空状态，需要重新映射。</div></div>`,
    footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="tpl-save">保存模板</button>`,
    onMount: (m) => {
      m.querySelector("#tpl-save").onclick = () => {
        const name =
          m.querySelector("#tpl-name").value.trim() || `${chart.name} 模板`;
        doc.templates.push({
          id: uid("tpl"),
          name,
          at: NOW(),
          type: chart.type,
          mapping: clone(chart.mapping),
          style: clone(chart.style),
          options: clone(chart.options),
          themeId: chart.themeId,
          themeOverride: clone(chart.themeOverride || null),
        });
        markDirty();
        m.close();
        renderInspector();
        toast(`模板「${name}」已保存`);
      };
    },
  });
}

function openSnapshotModal() {
  openModal({
    title: "保存样式快照",
    desc: "快照记录当前的字段映射、配色与坐标轴设置，随时可以恢复。",
    body: `<div class="field"><label>说明（可选）</label><input class="input" id="snap-note" placeholder="如：投稿版 · 双栏" /></div>`,
    footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="snap-save">保存快照</button>`,
    onMount: (m) => {
      m.querySelector("#snap-save").onclick = () => {
        const note = m.querySelector("#snap-note").value.trim();
        m.close();
        snapshotChart(note);
      };
    },
  });
}

function openReportSettings() {
  const cfg = doc.reportConfig;
  openModal({
    title: "报告设置",
    desc: "标题与作者会写入导出的 Word / HTML / 放映稿。",
    body: `<div class="grid" style="gap:12px">
      <div class="field"><label>报告标题</label><input class="input" id="rp-title" value="${esc(cfg.title)}" /></div>
      <div class="field"><label>作者 / 单位</label><input class="input" id="rp-author" value="${esc(cfg.author)}" /></div>
      <div class="field"><label>章节</label><div class="row wrap">${[
        ["method", "研究设计与方法"],
        ["sample", "样本与数据"],
        ["results", "分析结果"],
        ["limitations", "研究局限"],
        ["references", "参考文献"],
      ]
        .map(
          ([k, n]) =>
            `<label class="check"><input type="checkbox" data-rp-section="${k}" ${cfg.sections[k] ? "checked" : ""} />${n}</label>`,
        )
        .join("")}</div></div>
    </div>`,
    footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="rp-save">保存</button>`,
    onMount: (m) => {
      m.querySelector("#rp-save").onclick = () => {
        cfg.title = m.querySelector("#rp-title").value.trim() || cfg.title;
        cfg.author = m.querySelector("#rp-author").value.trim();
        $$("[data-rp-section]", m).forEach((c) => {
          cfg.sections[c.dataset.rpSection] = c.checked;
        });
        cfg.generatedAt = NOW();
        markDirty();
        m.close();
        render();
        toast("报告设置已保存");
      };
    },
  });
}

function analysisChart(type, opts = {}) {
  const ds = activeDataset();
  if (!ds) {
    toast("请先导入数据", "warn");
    return;
  }
  const chart = createChart(type, { datasetId: ds.id, ...opts });
  if (!chart) return;
  goStudio(chart);
  toast("图表已生成，可在工作室继续调整");
}

function hideInspector() {
  const insp = $("#inspector");
  if (insp) {
    insp.hidden = true;
    insp.innerHTML = "";
  }
  $(".app-shell")?.classList.remove("has-inspector");
}

/* ================= 「我的想法」：意图 → 自动配置 ================= */
const INTENT_EXAMPLES = [
  "我要做关键词共现分析",
  "看看每年的发文趋势",
  "按分类统计每类有多少条",
  "来源媒体分布",
  "情感倾向分布",
  "两两变量的相关矩阵",
];

/* 图表名：关键词 + 指标，一眼能认出是哪张图 */
function nlChartName(plan, meta) {
  const metric =
    {
      occurrences: "出现次数",
      chars: "平均字数",
      charsTotal: "总字数",
      sentiment: "情感得分",
      consistency: "跨轮一致性",
    }[plan.metric] || "整理结果";
  const subject =
    (plan.keywords.length
      ? plan.keywords.slice(0, 3).join("、")
      : (meta?.categories || []).slice(0, 2).join("、")) || "全部记录";
  return `${subject} · ${metric}${plan.per1k ? "（每千字）" : ""}`;
}

/* 标签名要短：tab 栏里一行一个，长名字会把整排撑爆 */
function nlTabName(plan, meta) {
  const subject = plan.keywords.length
    ? plan.keywords.slice(0, 2).join("·")
    : (meta?.categories || []).slice(0, 1).join("") || "全部";
  const metric =
    {
      occurrences: "频次",
      chars: "字数",
      charsTotal: "语料",
      sentiment: "情感",
      consistency: "一致性",
    }[plan.metric] || "";
  return `${subject}${metric ? "｜" + metric : ""}`.slice(0, 14);
}

/* 面板读哪张表：用户选的 → 当前数据集 */
function nlDataset() {
  return datasetById(ui.nl.dsId) || activeDataset();
}

function nlPanel(ds) {
  if (!ds?.records?.length) return "";
  const st = ui.nl;
  const preview = st.preview;
  /* 只列有长文本的表：图上用的长表（图/类别/系列/数值）没法统计词频 */
  const list = projectDatasets().filter(
    (d) =>
      d.id !== "ds_nl" &&
      d.records?.length &&
      d.records.some((r) =>
        Object.entries(r).some(
          ([k, v]) => k !== "id" && String(v ?? "").length > 60,
        ),
      ),
  );
  const cur = list.find((d) => d.id === st.dsId) || ds;
  return `<div class="nl-panel">
    ${list.length > 1 ? `<div class="nl-ds-row"><span class="nl-ds-label">整理哪张表</span><select class="select nl-ds" data-act="nlPickDs">${list.map((d) => `<option value="${d.id}" ${d.id === cur.id ? "selected" : ""}>${esc(d.name)}（${d.records.length} 行）</option>`).join("")}</select></div>` : ""}
    <div class="nl-input-row">
      <span class="nl-spark">${icon("spark")}</span>
      <input class="input nl-input" id="nl-input" type="text" autocomplete="off"
        value="${esc(st.text)}"
        aria-label="用一句话把表格整理成图表数据"
        placeholder="一句话整理数据：统计 V01–V18 里「合作」的出现次数，按模型分组，画百分比堆叠图" />
      <button class="btn btn-primary" data-act="nlRun">${icon("spark", "ico-sm")}整理</button>
    </div>
    <details class="nl-fold"><summary>怎么写 · 三个例子</summary>
      <div class="nl-examples">
        ${NL_EXAMPLES.slice(0, 3)
          .map(
            (e) =>
              `<button class="nl-example" data-act="nlExample" data-text="${esc(e)}">${esc(e)}</button>`,
          )
          .join("")}
      </div>
      <div class="nl-hint">范围：编号区间（V01–V18）或分类名　·　指标：出现次数 / 每千字 / 字数 / 情感 / 一致性　·　分组：按模型 / 分类 / 轮次　·　图型：柱 / 百分比 / 折线 / 雷达 / 三线表。先给你数据预览，确认后再出图；数字全部现算，不编。</div>
    </details>
    ${st.error ? `<div class="nl-note warn">${icon("alert", "ico-sm")}<span>${esc(st.error)}</span></div>` : ""}
    ${
      st.plan && preview
        ? `<div class="nl-result">
      <div class="nl-plan">
        <span class="nl-plan-label">我这样理解</span>
        <span>${esc(describePlan(st.plan))}</span>
        <span class="nl-plan-meta">命中 ${preview.meta.n} 条回答 · ${preview.meta.chars.toLocaleString()} 字 · ${preview.total} 行数据</span>
      </div>
      <div class="table-wrap nl-table">
        <table class="data"><thead><tr><th>类别</th><th>系列</th><th class="num">数值</th></tr></thead>
        <tbody>${preview.rows.map((r) => `<tr><td>${esc(r.类别)}</td><td>${esc(r.系列)}</td><td class="num">${Number(r.数值).toLocaleString()}</td></tr>`).join("")}
        ${preview.total > preview.rows.length ? `<tr><td colspan="3" class="nl-more">还有 ${preview.total - preview.rows.length} 行，出图后可在「聚合数据」里看全</td></tr>` : ""}
        </tbody></table>
      </div>
      <div class="row" style="gap:8px">
        <button class="btn btn-primary" data-act="nlGenerate">${icon("chart", "ico-sm")}生成图表</button>
        <button class="btn btn-sm btn-ghost" data-act="nlReset">重来</button>
      </div>
    </div>`
        : ""
    }
  </div>`;
}

/* ================= AI：一句话 → 图该怎么整理 ================= */
/* 只把「列名、类型、取值个数」发给 AI；勾「带例值」才附带几个例值。数值一律本地算。 */
function aiColumnSchema(ds, field, withSamples) {
  const raw = ds.records
    .map((r) => r[field.key])
    .filter(
      (v) =>
        v !== "" &&
        v !== null &&
        v !== undefined &&
        !(Array.isArray(v) && !v.length),
    );
  const nums = raw.map((v) => Number(v)).filter((v) => Number.isFinite(v));
  const isNum =
    field.type === "num" || (raw.length > 0 && nums.length === raw.length);
  const uniq = [...new Set(raw.map((v) => String(v)))];
  const col = {
    key: field.key,
    type: isNum ? "number" : "text",
    cardinality: Math.min(uniq.length, 9999),
  };
  if (isNum && nums.length)
    col.range = `${Math.min(...nums)}–${Math.max(...nums)}`;
  if (withSamples) col.sample = uniq.slice(0, 3).map((v) => v.slice(0, 12));
  return col;
}

function aiDatasetPayload(ds, withSamples) {
  const fields = fieldsFor(ds).filter((f) => f.key !== "__count__");
  return {
    name: ds.name,
    rows: ds.records.length,
    columns: fields.slice(0, 40).map((f) => aiColumnSchema(ds, f, withSamples)),
  };
}

/* 校验 + 落到当前这张图上。失败返回 ok:false，带回原因。 */
function applyAiPlan(plan, chart, ds) {
  const keys = new Set(fieldsFor(ds).map((f) => f.key));
  const pick = (k) =>
    typeof k === "string" && k !== "__count__" && keys.has(k) ? k : "";
  const wanted = CHART_TYPES.find((t) => t.id === plan.chart);
  if (!wanted)
    return {
      ok: false,
      msg: `AI 建议的图型「${String(plan.chart || "空")}」这里没有`,
    };
  const net = wanted.id === "network" ? networkFromEdges(ds.records) : null;
  if (wanted.id === "network" && !net)
    return {
      ok: false,
      msg: "这张表没有两列词（可选一列次数），网络图画不出来",
    };
  if (wanted.id !== "network" && plan.x && !pick(plan.x))
    return { ok: false, msg: `AI 说的列「${String(plan.x)}」不在表里` };
  pushHistory(chart);
  const notes = [];
  if (wanted.id === "network") {
    chart.type = "network";
    chart.mapping = defaultMapping("network");
    chart.options = {
      ...chart.options,
      inlineNetwork: net,
      colorBy: chart.options?.colorBy || "community",
    };
    notes.push(`${net.nodes.length} 个节点、${net.links.length} 条边`);
  } else {
    const x = pick(plan.x);
    const y = plan.y === "__count__" ? "__count__" : pick(plan.y);
    const group = pick(plan.group);
    chart.type = wanted.id;
    chart.mapping = { x, y, group, size: "", label: "" };
    const agg =
      y === "__count__" ? "count" : plan.aggregate === "mean" ? "mean" : "sum";
    chart.options = { ...chart.options, aggregate: agg };
    if (Number.isFinite(Number(plan.topN)) && Number(plan.topN) >= 0)
      chart.options.topN = Math.round(Number(plan.topN));
    if (["none", "desc", "asc", "alpha"].includes(plan.sort))
      chart.options.sort = plan.sort;
    notes.push(
      `${chartType(chart.type).name}｜X ${x || "—"}${y ? `｜Y ${y === "__count__" ? "记录数量" : y}` : ""}${group ? `｜分组 ${group}` : ""}｜${agg === "mean" ? "均值" : agg === "count" ? "计数" : "求和"}`,
    );
  }
  /* 没说筛选就保留原来的（表 3/4/10 靠「图 = 图N」各管各的行） */
  const f = plan.filter && typeof plan.filter === "object" ? plan.filter : null;
  if (f && pick(f.field) && String(f.value ?? "").trim() !== "") {
    const field = pick(f.field);
    const value = String(f.value).slice(0, 40);
    if (ds.records.some((r) => String(r[field] ?? "") === value)) {
      chart.filter = { field, value };
      notes.push(`只看 ${field} = ${value}`);
    } else {
      notes.push(`表里没有「${field} = ${value}」，筛选没加`);
    }
  }
  chart.filterAuto = false;
  chart.updatedAt = NOW();
  pushHistory(chart);
  markDirty();
  const note = String(plan.note || "").slice(0, 90);
  return {
    ok: true,
    text: [note, notes.join(" · ")].filter(Boolean).join("｜"),
  };
}

function setAiStatus(text) {
  const el = $("#ai-status");
  if (el) el.textContent = text;
}

async function aiRun() {
  const chart = activeChart();
  const ds = chart ? datasetById(chart.datasetId) : null;
  if (!chart || !ds) {
    toast("先打开一张图", "warn");
    return;
  }
  const text = ($("#ai-input")?.value || ui.ai.text || "").trim();
  ui.ai.open = true;
  if (!text) {
    ui.ai.error = "先写一句想怎么整理这张表";
    ui.ai.status = "";
    render();
    $("#ai-input")?.focus();
    return;
  }
  ui.ai.text = text;
  ui.ai.error = "";
  ui.ai.note = "";
  ui.ai.status = "running";
  const withSamples = ui.ai.samples;
  render();
  const started = Date.now();
  try {
    const job0 = await api("../api/ai/plan", {
      method: "POST",
      body: JSON.stringify({
        prompt: text,
        dataset: aiDatasetPayload(ds, withSamples),
        chart: { type: chart.type, name: chart.name, mapping: chart.mapping },
        samples: withSamples,
      }),
    });
    if (!job0?.jobId) throw new Error("服务端没有接上 AI（缺少 /ai/plan）");
    for (;;) {
      const job = await api(
        `../api/ai/plan?id=${encodeURIComponent(job0.jobId)}`,
      );
      if (job.status === "done") {
        if (!job.plan || typeof job.plan !== "object")
          throw new Error("AI 的回答不是可用的整理方案");
        const res = applyAiPlan(job.plan, chart, ds);
        if (!res.ok) throw new Error(res.msg);
        ui.ai.status = "done";
        ui.ai.note = res.text;
        render();
        toast(
          `AI 已照你的话整理这张表${ui.ai.samples ? "" : "（只发了列结构）"}`,
        );
        return;
      }
      if (job.status === "error")
        throw new Error(job.error || "AI 没有给出结果");
      if (Date.now() - started > 130000)
        throw new Error("等太久（130 秒），稍后再试");
      setAiStatus(
        `AI 正在读表… ${Math.round((Date.now() - started) / 1000)}s（只发了列结构，没有发记录）`,
      );
      await new Promise((r) => setTimeout(r, 1000));
    }
  } catch (error) {
    ui.ai.status = "error";
    ui.ai.error = String(error?.message || error);
    render();
    toast(`AI 没整理出来：${ui.ai.error}`, "error");
  }
}

/* 输入条：一行，出错和结果都在下面一行里说清楚 */
function aiBar() {
  const st = ui.ai;
  const running = st.status === "running";
  return `<div class="ai-bar">
    <span class="ai-spark">${icon("spark", "ico-sm")}</span>
    <input class="input ai-input" id="ai-input" type="text" autocomplete="off" value="${esc(st.text)}"
      data-act="aiText" aria-label="用一句话说明这张表该怎么整理"
      placeholder="一句话说明这张表该怎么整理：只看图 4，按类别分组比较两个模型的数值"${running ? " disabled" : ""} />
    <button class="btn btn-sm btn-primary" data-act="aiPlanRun"${running ? " disabled" : ""}>${running ? "读表中…" : "整理"}</button>
    <label class="ai-priv" title="默认只发表名、行数、列名、类型、取值个数与数值列的范围；勾上才另带每列至多 3 个例值（可能是真实数据）">
      <input type="checkbox" data-act="aiSamples"${st.samples ? " checked" : ""}${running ? " disabled" : ""} />带例值
    </label>
    <button class="btn btn-sm btn-ghost" data-act="aiClose" title="收起" aria-label="收起 AI 整理">×</button>
    ${running ? `<div class="ai-line"><span id="ai-status">AI 正在读表…（只发了列结构，没有发记录）</span></div>` : ""}
    ${st.error ? `<div class="ai-line warn">${icon("alert", "ico-sm")}<span>${esc(st.error)}</span></div>` : ""}
    ${st.status === "done" && st.note ? `<div class="ai-line">${icon("check", "ico-sm")}<span>AI 这样理解：${esc(st.note)}</span></div>` : ""}
  </div>`;
}

function intentBar(ds) {
  if (!ds || !ds.records?.length) return "";
  return `<div class="intent-bar">
    <span class="intent-icon">${icon("spark", "ico-sm")}</span>
    <input class="intent-input" id="intent-input" type="text" autocomplete="off" placeholder="说说你想做什么分析，例如：我要做关键词共现分析" aria-label="描述你想做的分析" />
    <button class="btn btn-sm btn-primary" data-act="runIntent">${icon("spark", "ico-sm")}帮我配置</button>
  </div>`;
}

function parseIntent(text, ds) {
  const q = String(text || "").trim();
  if (!q || !ds?.records?.length) return null;
  const p = profileDataset(ds);
  const dims = p.dims.map((c) => c.key);
  const nums = p.numerics.map((c) => c.key);
  // 用户点名的列优先当分类；否则用自动识别的分类字段
  const namedDim = p.columns.find(
    (c) => c.type !== "num" && c.key.length >= 2 && q.includes(c.key),
  );
  const cat =
    namedDim?.key || categoryColumn(ds) || p.group?.key || dims[0] || "";
  const srcDim =
    dims.find((k) =>
      /来源|媒体|平台|账号|渠道|信源|source|account|media/i.test(k),
    ) || cat;
  const sentDim =
    dims.find((k) => /情感|情绪|倾向|态度|sentiment/i.test(k)) ||
    (ds.records.some((r) => r.sentimentLabel) ? "sentimentLabel" : "");
  const timeDim =
    p.time?.key ||
    dims.find((k) => /^(year|年份|年度|时间|日期|date|月份|月)$/i.test(k)) ||
    "";
  const regionDim =
    dims.find((k) =>
      /地区|省份|城市|地域|区域|region|province|city/i.test(k),
    ) || "";
  const num = nums[0] || "";
  const num2 = nums[1] || num;
  // 分组列优先认「系列 / 模型 / 来源」这类名字，别随手拿「图号」凑数
  const groupDim =
    dims.find(
      (k) =>
        k !== cat &&
        /系列|模型|来源|媒体|平台|账号|组别|类型|分组|source|series|model|group/i.test(
          k,
        ),
    ) ||
    dims.find((k) => k !== cat && !/图|编号|序号|^id$|^ID$/i.test(k)) ||
    "";
  const textCols = wideTextColumns(ds);
  const hasKeywords = ds.records.some((r) => (r.keywords || []).length);
  const lens = p.columns.length
    ? `${p.records} 条记录、${p.columns.length} 列`
    : "";
  const base = { x: "", y: "", group: "", size: "", label: "" };
  const has = (re) => re.test(q);
  const plan = (type, o) => ({
    type,
    name: o.name || chartType(type).name,
    mapping: { ...base, ...(o.mapping || {}) },
    options: {
      aggregate: "count",
      topN: 12,
      sort: "desc",
      ...(o.options || {}),
    },
    reason: o.reason || "",
    network: !!o.network,
  });
  const mentioned = p.columns.filter(
    (c) => c.key.length >= 2 && q.includes(c.key),
  );
  const finish = (pl) => {
    if (
      pl &&
      !["network", "wordcloud", "correlation", "likert"].includes(pl.type)
    ) {
      const dimHit = mentioned.find((c) => c.type !== "num");
      const numHit = mentioned.find((c) => c.type === "num");
      if (dimHit) pl.mapping.x = dimHit.key;
      if (numHit) {
        pl.mapping.y = numHit.key;
        pl.options.aggregate = "mean";
      }
      if (dimHit || numHit)
        pl.reason += `我按你点名的列设好了字段${dimHit ? `（X：${dimHit.key}）` : ""}${numHit ? `（Y：${numHit.key}）` : ""}；不合适可以在右侧字段映射里拖。`;
    }
    return pl;
  };

  if (has(/共现|共词|关键词网络|网络分析|知识图谱|co-?occurrence/)) {
    const textTop = 24;
    const textPair = Math.max(
      2,
      Math.min(4, Math.round(ds.records.length / 30)),
    );
    return finish(
      plan("network", {
        name: "关键词共现网络",
        options: hasKeywords
          ? { topN: 40, minPair: 1, networkKind: "keyword" }
          : { topN: textTop, minPair: textPair, networkKind: "keyword" },
        network: true,
        reason: hasKeywords
          ? "同一记录里同时出现的关键词互相连线：节点越大出现越多，线越粗共现越多；点节点可以只看它的共现词。"
          : textCols.length
            ? `数据里没有关键词列，我改用正文共现：把「${textCols.join("、")}」分词，取高频前 ${textTop} 个词，同一行里出现 ≥ ${textPair} 次的词才连线，线条越粗共现越多。`
            : "数据里既没有关键词列也没有长文本列，这张网络会是空的；先导入带长文本或关键词列的数据。",
      }),
    );
  }
  if (has(/词云|词频|高频词|热词|关键词提取|tf-?idf|word ?cloud/)) {
    return finish(
      plan("wordcloud", {
        name: "高频词词云",
        options: { topN: 60 },
        reason: `${textCols.length ? `从「${textCols.join("、")}」分词统计词频，` : ""}按词频高低排版前 60 个词，字号越大出现越多。`,
      }),
    );
  }
  if (has(/相关|关联|回归|影响|显著|系数|correlation/)) {
    if (nums.length >= 2) {
      return finish(
        plan("correlation", {
          name: "相关矩阵",
          options: { numericFields: nums.slice(0, 8) },
          reason: `对 ${nums.slice(0, 8).join("、")} 两两计算 Pearson 相关系数：蓝色为正相关、金色为负相关，颜色越深关系越强，悬停看 r 与 p。`,
        }),
      );
    }
    return finish(
      plan("bar", {
        name: cat ? `按「${cat}」比较` : "分类计数",
        mapping: { x: cat, y: nums[0] || "__count__" },
        options: { topN: 15, aggregate: nums.length ? "mean" : "count" },
        reason: nums.length
          ? "数值列只有一个，做不成相关矩阵；先按分类比较这一列的均值。"
          : "数据里没有数值列，相关矩阵需要至少两列数字；先按分类看记录数量。",
      }),
    );
  }
  if (has(/情感|情绪|正负|倾向|态度|sentiment/)) {
    if (sentDim) {
      return finish(
        plan("bar", {
          name: `「${sentDim}」分布`,
          mapping: { x: sentDim, y: "__count__" },
          options: { topN: 0 },
          reason:
            "按情感标签统计每类的记录数；脚本对每行正文做情感判断并写入情感列，可以直接看正负比例。",
        }),
      );
    }
    return finish(
      plan("bar", {
        name: cat ? `按「${cat}」计数` : "分类计数",
        mapping: { x: cat, y: "__count__" },
        options: { topN: 0 },
        reason:
          "没有情感列（也不是平台文本数据），先按分类看分布；要情感分析可以到「文本分析」页看自动判断的正负情感。",
      }),
    );
  }
  if (has(/时间|年度|年份|趋势|演化|逐年|月度|变化|走势|timeline|trend/)) {
    return finish(
      plan("line", {
        name: timeDim ? `「${timeDim}」变化趋势` : "分类趋势",
        mapping: { x: timeDim || cat, y: "__count__" },
        options: { topN: 0, sort: "asc", aggregate: "count" },
        reason: timeDim
          ? `X 轴用时间列「${timeDim}」、Y 轴数记录数，按时间正序连成折线，能看出议题热度怎么变。`
          : "没有识别到时间列，先按分类列画趋势；把年份列改名成「年份 / 时间」就能按时间走。",
      }),
    );
  }
  if (has(/来源|媒体|平台|账号|渠道|信源|source|media/)) {
    return finish(
      plan("hbar", {
        name: `「${srcDim}」分布`,
        mapping: { x: srcDim, y: "__count__" },
        options: { topN: 15, sort: "desc" },
        reason: `按「${srcDim}」统计条数，取最多的 15 类横向排开；横向条形更适合看名字长的来源。`,
      }),
    );
  }
  if (has(/量表|likert|问卷|题项|信度/)) {
    const scale = p.scaleCols.map((c) => c.key);
    if (scale.length) {
      return finish(
        plan("likert", {
          name: "Likert 量表分布",
          options: { topN: 0 },
          reason: `把 ${scale.length} 个 1–5 分题项的作答分布堆成一条：右侧是均值，能直接比较各题项倾向。`,
        }),
      );
    }
    return finish(
      plan("bar", {
        name: cat ? `按「${cat}」计数` : "分类计数",
        mapping: { x: cat, y: "__count__" },
        options: { topN: 0 },
        reason:
          "没找到 1–5 分的量表题项（Likert 图需要问卷量表），先按分类统计条数。",
      }),
    );
  }
  if (has(/百分比堆叠|百分比|构成比|percent/i)) {
    return finish(
      plan("percent", {
        name: cat ? `「${cat}」的构成（百分比堆叠）` : "百分比堆叠",
        mapping: { x: cat, y: num || "__count__", group: groupDim },
        options: { topN: 12, aggregate: num ? "sum" : "count", sort: "desc" },
        reason: groupDim
          ? `每个「${cat}」内部按「${groupDim}」拆开，各自占满 100% 再比构成，组内差异比绝对数量更直观。`
          : "没有第二个分类列可分组，先按类别看构成；把分组列导进来就能拆成多色堆叠。",
      }),
    );
  }
  if (has(/堆叠|stacked/i)) {
    return finish(
      plan("stacked", {
        name: cat ? `「${cat}」的分组堆叠` : "堆叠条形图",
        mapping: { x: cat, y: num || "__count__", group: groupDim },
        options: { topN: 12, aggregate: num ? "sum" : "count", sort: "desc" },
        reason: groupDim
          ? `用堆叠条形图把「${cat}」按「${groupDim}」分段竖起来，一眼看到总量和各段比重。`
          : "没有第二个分类列可分组，先按类别堆总量。",
      }),
    );
  }
  if (has(/差异|比较|对比|组间|不同组|哪个|sort|box|箱线/)) {
    if (num) {
      return finish(
        plan("box", {
          name: `「${num}」的分组分布`,
          mapping: { x: cat, y: num },
          options: { topN: 12, aggregate: "mean" },
          reason: `用箱线图看「${num}」在不同「${cat}」下的中位数与离散程度，比均值更适合判断组间差异。`,
        }),
      );
    }
    return finish(
      plan("grouped", {
        name: cat ? `按「${cat}」分组计数` : "分组计数",
        mapping: { x: cat, y: "__count__", group: groupDim },
        options: { topN: 12 },
        reason: groupDim
          ? `没有数值列，改用分组条形图：X 轴「${cat}」、颜色「${groupDim}」，看两类交叉后的条数。`
          : "没有数值列，先按分类比较条数。",
      }),
    );
  }
  if (has(/占比|比例|构成|份额|饼图|环形/)) {
    return finish(
      plan("pie", {
        name: cat ? `「${cat}」构成` : "构成",
        mapping: { x: cat, y: "__count__" },
        options: { topN: 8 },
        reason:
          "饼图看构成占比：只保留最多的 8 类，其余合并，超过 8 类用条形图更清楚。",
      }),
    );
  }
  if (has(/地图|地区|省份|城市|地理|map/)) {
    if (regionDim) {
      return finish(
        plan("map", {
          name: `「${regionDim}」地域分布`,
          mapping: { x: regionDim },
          options: { topN: 0 },
          reason: `按「${regionDim}」给地图着色；地图需要 GeoJSON 边界数据，没导入时会提示，可以先导出这张图看字段。`,
        }),
      );
    }
    return finish(
      plan("bar", {
        name: "分类计数",
        mapping: { x: cat, y: "__count__" },
        options: { topN: 0 },
        reason: "没有地区列，地图画不出来；先按分类统计条数。",
      }),
    );
  }
  if (has(/聚类|主题模型|主题演化|lda|topic/)) {
    return finish(
      plan("river", {
        name: "主题河流图",
        mapping: { x: timeDim || cat, y: "__count__" },
        options: { topN: 0 },
        reason:
          "先对文本做 LDA 主题模型，再把各主题的占比按时间铺成河流；主题数可在图表选项里改。",
      }),
    );
  }
  if (has(/三线表|表格|table|描述统计|汇总/)) {
    return finish(
      plan("table", {
        name: "三线表",
        mapping: { x: cat, y: num || "__count__" },
        options: { topN: 20, aggregate: num ? "mean" : "count" },
        reason: `把「${cat}」与「${num || "记录数量"}」整理成论文可用的三线表，可直接打印进 PDF。`,
      }),
    );
  }
  if (has(/散点|scatter|预测|拟合/)) {
    return finish(
      plan("scatter", {
        name: num2 !== num ? `「${num}」与「${num2}」散点` : "散点图",
        mapping: { x: num, y: num2 },
        options: { topN: 0, aggregate: "mean" },
        reason:
          nums.length >= 2
            ? `一个点是一行记录，X「${num}」Y「${num2}」；看两列之间有没有同向或反向的趋势。`
            : "数值列不足两列，散点只能用一个轴；先补上数值列或改用分类计数。",
      }),
    );
  }
  if (has(/分类|类别|类型|各类|分布|统计|计数|多少|count|distribution/)) {
    return finish(
      plan("bar", {
        name: cat ? `「${cat}」各类记录数` : "分类计数",
        mapping: { x: cat, y: "__count__" },
        options: { topN: 0, sort: "desc" },
        reason: cat
          ? `按分类字段「${cat}」把每类的记录数排开，显示全部类别。`
          : "没有识别到分类列，先按第一列统计条数；也可以用「自动分类」指定一列。",
      }),
    );
  }
  return finish(
    plan("bar", {
      name: cat ? `「${cat}」各类记录数` : "分类计数",
      mapping: { x: cat, y: num ? num : "__count__" },
      options: { topN: 0, aggregate: num ? "mean" : "count" },
      reason: `这句话里没听出具体分析类型，先用最稳的一版：${cat ? `按「${cat}」` : "按第一列"}统计${num ? `「${num}」的均值` : "记录数量"}（${lens}）。换成「共现 / 趋势 / 相关 / 差异」这类说法我会换图型。`,
    }),
  );
}

function intentPlanUi(plan, ds) {
  const label = (k) =>
    k === "__count__" ? "记录数量" : fieldLabelFor(k, ds) || k;
  const slots = [
    ["X 轴 / 类别", plan.mapping.x],
    ["Y 轴 / 指标", plan.mapping.y],
    ["分组 / 颜色", plan.mapping.group],
    ["大小", plan.mapping.size],
    ["标签", plan.mapping.label],
  ]
    .filter(([, v]) => v)
    .map(
      ([n, v]) =>
        `<div><span class="tiny faint">${n}</span><div style="margin-top:2px">${esc(label(v))}</div></div>`,
    )
    .join("");
  const opts = [];
  if (plan.options.topN === 0) opts.push("显示全部");
  else if (plan.options.topN) opts.push(`前 ${plan.options.topN} 项`);
  if (plan.options.minPair) opts.push(`共现 ≥ ${plan.options.minPair} 次`);
  if (plan.options.sort === "asc") opts.push("按时间正序");
  if (plan.options.aggregate === "mean") opts.push("取均值");
  else if (plan.options.aggregate === "sum") opts.push("求和");
  return `<div class="card tight" style="margin:0">
    <div class="row-between"><strong style="font-size:17px">我这样理解</strong><span class="badge">${esc(chartType(plan.type).name)}</span></div>
    <div class="card-desc">${esc(plan.name)}</div>
    ${slots ? `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:10px">${slots}</div>` : `<div class="tiny faint" style="margin-top:8px">这张图不需要指定字段，全部由数据自动生成。</div>`}
    ${opts.length ? `<div class="row wrap" style="gap:6px;margin-top:10px">${opts.map((o) => `<span class="chip">${esc(o)}</span>`).join("")}</div>` : ""}
    <div class="notice" style="margin-top:10px">${icon("spark")}<div>${esc(plan.reason)}</div></div>
  </div>`;
}

function applyIntent(plan, ds, mode = "new") {
  if (!plan || !ds) return null;
  if (plan.network) {
    ui.network.limit = plan.options.topN || 40;
    ui.network.minPair = plan.options.minPair || 1;
    cache.clear();
  }
  const current = mode === "current" ? activeChart() : null;
  if (current && current.datasetId === ds.id) {
    current.type = plan.type;
    current.mapping = { ...plan.mapping };
    current.options = { ...current.options, ...plan.options };
    if (!current.nameLocked) current.name = plan.name;
    current.updatedAt = NOW();
    pushHistory(current);
    markDirty();
    goStudio(current);
    toast(`已把当前图改成「${chartType(plan.type).name}」`);
    return current;
  }
  const chart = createChart(plan.type, {
    datasetId: ds.id,
    name: plan.name,
    mapping: plan.mapping,
    options: plan.options,
  });
  if (!chart) return null;
  goStudio(chart);
  toast(`已按你的想法生成：${chartType(plan.type).name}`);
  return chart;
}

function openIntentModal(prefill = "") {
  const ds = activeDataset();
  if (!ds || !ds.records?.length) {
    return openModal({
      title: "我的想法",
      desc: "说一句你想做的分析，我来挑图型、字段和参数",
      body: `<div class="notice">${icon("spark")}<div><strong>现在还没有可用的数据。</strong><br>导入表格、问卷或文献后回到这里，说一句话，图型、字段和参数我会直接配好。</div></div>`,
      footer: `<button class="btn" data-act="closeModal">稍后</button><button class="btn btn-primary" data-act="openImportFromIntent">${icon("import")}导入数据</button>`,
    });
  }
  const hasCurrent = !!doc.charts.find((c) => c.datasetId === ds.id);
  let plan = null;
  let lastText = "";
  const d = openModal({
    title: "我的想法",
    desc: `说一句你想做的分析，我来挑图型、字段和参数 · 数据集「${ds.name}」`,
    wide: true,
    body: `<div class="field"><label>我想做什么</label><textarea class="textarea" id="intent-text" style="min-height:96px" placeholder="例如：我要做关键词共现分析；或：按分类看每类的数量；或：看看每年的发文趋势">${esc(prefill)}</textarea></div>
      <div class="row wrap" style="gap:8px;margin-top:10px">${INTENT_EXAMPLES.map((x) => `<button class="chip" data-intent-example="${esc(x)}">${esc(x)}</button>`).join("")}</div>
      <div id="intent-plan" style="margin-top:12px"></div>
      <label class="check" id="intent-replace-wrap" style="margin-top:12px;${hasCurrent ? "" : "display:none"}"><input type="checkbox" id="intent-replace" />直接改成当前这张图（不新建）</label>`,
    footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="intent-go">生成方案</button>`,
    onMount: (m) => {
      const box = m.querySelector("#intent-plan");
      const input = m.querySelector("#intent-text");
      const go = m.querySelector("#intent-go");
      const replace = m.querySelector("#intent-replace");
      const show = () => {
        const text = input.value.trim();
        lastText = text;
        if (!text) {
          plan = null;
          box.innerHTML = `<div class="notice">${icon("spark")}<div>写一句你打算做什么分析，或点上面的例子。生成前我会先把理解列出来，你可以先看再决定。</div></div>`;
          go.textContent = "生成方案";
          return;
        }
        plan = parseIntent(text, ds);
        box.innerHTML = plan
          ? intentPlanUi(plan, ds)
          : `<div class="warn-list"><div class="warn-item">${icon("alert")}<span>没读懂这句话，换一种说法试试。</span></div></div>`;
        go.textContent = plan ? "生成这张图" : "再试一次";
      };
      m.addEventListener("click", (e) => {
        const chip =
          e.target instanceof Element
            ? e.target.closest("[data-intent-example]")
            : null;
        if (!chip) return;
        input.value = chip.dataset.intentExample || "";
        show();
        input.focus();
      });
      go.onclick = () => {
        const text = input.value.trim();
        if (!text) {
          input.focus();
          return;
        }
        if (!plan || text !== lastText) {
          show();
          return;
        }
        const mode = replace && replace.checked ? "current" : "new";
        applyIntent(plan, ds, mode);
        d.close();
      };
      show();
    },
  });
}

const ACTIONS = {
  /* ---------- shell ---------- */
  nav(el) {
    const page = el?.dataset?.page;
    if (!PAGES.some((p) => p.id === page)) return;
    if (page !== "studio") hideInspector();
    navTo(page);
    if (pageFromHash() === page) render();
  },
  retryLoad: async () => {
    loadError = null;
    loading = true;
    render();
    await loadState();
    loading = false;
    render();
    if (!loadError) toast("已重新连接工作台数据");
  },
  closeModal(el) {
    closeModal(el);
  },
  closeInspector() {
    ui.studio.rail = false;
    hideInspector();
  },
  toggleInspector() {
    ui.studio.rail = !ui.studio.rail;
    ui.studio.railExplicit = ui.studio.rail;
    render();
  },
  cycleFont() {
    const order = ["large", "medium", "small"];
    doc.settings.fontScale =
      order[(order.indexOf(doc.settings.fontScale) + 1) % 3];
    applyFont();
    markDirty();
  },
  toggleTheme() {
    const dark = document.documentElement.dataset.theme === "dark";
    doc.settings.theme = dark ? "light" : "dark";
    applyTheme();
    markDirty();
  },
  openPalette: () => openPalette(),

  /* ---------- data & projects ---------- */
  switchProject: () => openProjectModal(),
  useProject(el) {
    const id = el.dataset.id;
    if (!doc.projects.some((p) => p.id === id)) return;
    doc.activeProjectId = id;
    doc.activeDatasetId =
      doc.datasets.find((d) => d.projectId === id)?.id || "";
    doc.activeChartId =
      doc.charts.find((c) => datasetById(c.datasetId)?.projectId === id)?.id ||
      "";
    cache.clear();
    markDirty();
    closeModal(el);
    navTo("dashboard");
    render();
    toast(`已切换到项目「${activeProject()?.name || ""}」`);
  },
  openImport(el) {
    openImport(el?.dataset?.kind || "auto");
  },
  openPaste: () => openPaste(),
  openDedupe: () => openDedupe(),
  openClassify: () => openClassifyModal(),
  openMergeDatasets: () => openMergeModal(),
  openIntent: () => openIntentModal(""),
  openImportFromIntent: () => openImport("auto"),
  runIntent() {
    const text = $("#intent-input")?.value?.trim() || "";
    openIntentModal(text);
  },
  aiToggle() {
    ui.ai.open = !ui.ai.open;
    if (!ui.ai.open) {
      ui.ai.status = "";
      ui.ai.error = "";
    }
    render();
    if (ui.ai.open) setTimeout(() => $("#ai-input")?.focus(), 0);
  },
  aiClose() {
    ui.ai.open = false;
    ui.ai.status = "";
    ui.ai.error = "";
    render();
  },
  aiSamples(el) {
    ui.ai.samples = !!el.checked;
  },
  aiPlanRun: () => aiRun(),
  nlPickDs(el) {
    ui.nl = {
      text: ui.nl.text || "",
      dsId: el.value,
      plan: null,
      keys: null,
      preview: null,
      error: "",
    };
    render();
  },
  nlExample(el) {
    ui.nl.text = el.dataset.text || "";
    const input = $("#nl-input");
    if (input) input.value = ui.nl.text;
    ACTIONS.nlRun();
  },
  nlRun() {
    const ds = nlDataset();
    const text = ($("#nl-input")?.value || ui.nl.text || "").trim();
    if (!text) {
      ui.nl = {
        ...ui.nl,
        text: "",
        plan: null,
        keys: null,
        preview: null,
        error: "先写一句你想怎么整理",
      };
      render();
      return;
    }
    const { plan, missing, keys } = parsePlan(text, ds);
    if (missing.length) {
      ui.nl = {
        ...ui.nl,
        text,
        plan: null,
        keys: null,
        preview: null,
        error: missing.join("；"),
      };
      render();
      return;
    }
    const { rows, meta } = executePlan(plan, ds, keys);
    if (!rows.length) {
      ui.nl = {
        ...ui.nl,
        text,
        plan: null,
        keys: null,
        preview: null,
        error: "这个范围里没有可统计的记录，检查编号范围或分类名",
      };
      render();
      return;
    }
    ui.nl = {
      ...ui.nl,
      text,
      plan,
      keys,
      preview: { rows: rows.slice(0, 8), meta, total: rows.length },
      error: "",
    };
    render();
  },
  nlReset() {
    ui.nl = { ...ui.nl, plan: null, keys: null, preview: null, error: "" };
    render();
  },
  nlGenerate() {
    const ds = nlDataset();
    const st = ui.nl;
    if (!st.plan || !st.preview) return;
    const { rows, meta } = executePlan(st.plan, ds, st.keys);
    if (!rows.length) {
      toast("没有可出图的数据", "warn");
      return;
    }
    const tag = `nl_${Date.now().toString(36)}`;
    let target = doc.datasets.find((d) => d.id === "ds_nl");
    if (!target) {
      target = {
        id: "ds_nl",
        projectId: doc.activeProjectId,
        name: "自然语言整理数据（长表）",
        kind: "table",
        source: "generated",
        note: "由「用一句话整理数据」生成：图 / 类别 / 系列 / 数值。每张图用「图」列筛选自己的行；原始记录改动后可重新整理。",
        records: [],
        batch: {
          source: "generated",
          fileName: "nlplan.js",
          importedAt: NOW(),
        },
        createdAt: NOW(),
      };
      doc.datasets.push(target);
    }
    rows.forEach((r, i) =>
      target.records.push({
        id: `${tag}_${i}`,
        图: tag,
        类别: r.类别,
        系列: r.系列,
        数值: r.数值,
      }),
    );
    const chart = {
      id: `ch_${tag}`,
      name: nlChartName(st.plan, meta),
      tab: nlTabName(st.plan, meta),
      section: "",
      type: st.plan.chart === "table" ? "table" : st.plan.chart,
      datasetId: "ds_nl",
      themeId: doc.settings.chartTheme || "journal-blue",
      mapping: { x: "类别", y: "数值", group: "系列", size: "", label: "" },
      filter: { field: "图", value: tag },
      style: {
        palette: appPalette(),
        colorOverride: false,
        subtitle: describePlan(st.plan),
        caption: `${describePlan(st.plan)}（命中 ${meta.n} 条回答，共 ${meta.chars.toLocaleString()} 字）`,
        showLabels: true,
        labelDecimals: 2,
      },
      options: { aggregate: "sum", topN: 0, sort: "none" },
      locked: false,
      nameLocked: true,
      version: 1,
      snapshots: [],
      createdAt: NOW(),
      updatedAt: NOW(),
    };
    doc.charts.push(chart);
    doc.activeChartId = chart.id;
    ui.nl = {
      ...ui.nl,
      text: "",
      plan: null,
      keys: null,
      preview: null,
      error: "",
    };
    markDirty();
    navTo("studio");
    render();
    toast(`已整理 ${rows.length} 行数据并出图`);
  },
  classChart() {
    const ds = activeDataset();
    if (!ds?.records?.length) {
      toast("先导入数据", "warn");
      return;
    }
    const col = categoryColumn(ds);
    if (!col) {
      openClassifyModal();
      return;
    }
    const chart = createChart("bar", {
      datasetId: ds.id,
      name: `${col} 各类记录数`,
      mapping: { x: col, y: "__count__", group: "", size: "", label: "" },
      options: { topN: 0, sort: "desc", aggregate: "count" },
    });
    if (!chart) return;
    goStudio(chart);
    toast(`已按「${col}」出图`);
  },
  openDatasetForm: () => openDatasetForm(),
  datasetMenu: () => openDatasetMenu(),
  openPreprocess: () => openPreprocess(),
  selectDataset(el) {
    doc.activeDatasetId = el.dataset.id;
    ui.library.page = 0;
    ui.library.filters = [];
    markDirty();
    render();
  },
  exportRecords() {
    const ds = activeDataset();
    if (!ds) {
      toast("没有可导出的数据集", "warn");
      return;
    }
    const generic = wideDataset(ds);
    const p = generic ? profileDataset(ds) : null;
    const csvVal = (v) =>
      Array.isArray(v) ? v.join("；") : v === null || v === undefined ? "" : v;
    const codeA = (r) =>
      (doc.codings[r.id]?.coderA || []).map(catName).join("；");
    const codeB = (r) =>
      (doc.codings[r.id]?.coderB || []).map(catName).join("；");
    const headers = generic
      ? [...p.columns.map((c) => c.key), "编码A", "编码B"]
      : [
          "标题",
          "作者",
          "机构",
          "期刊/来源",
          "年份",
          "关键词",
          "摘要",
          "DOI",
          "链接",
          "来源",
          "编码A",
          "编码B",
        ];
    const rows = ds.records.map((r) =>
      generic
        ? [...p.columns.map((c) => csvVal(r[c.key])), codeA(r), codeB(r)]
        : [
            r.title,
            (r.authors || []).join("；"),
            (r.institutions || []).join("；"),
            r.journal || r.source || "",
            r.year,
            (r.keywords || []).join("；"),
            r.abstract || "",
            r.doi || "",
            r.url || "",
            r.source || "",
            codeA(r),
            codeB(r),
          ],
    );
    download(
      `${slug(ds.name)}.csv`,
      `\ufeff${toCsv([headers, ...rows])}`,
      "text/csv",
    );
    toast(`已导出 ${ds.records.length} 条记录（CSV，含编码列）`);
  },

  /* ---------- library ---------- */
  libSearch(el) {
    ui.library.q = el.value;
    clearTimeout(ui.library.timer);
    ui.library.timer = setTimeout(() => {
      ui.library.page = 0;
      render();
      const box = $("[data-act='libSearch']");
      if (box) {
        box.focus();
        box.value = ui.library.q;
        box.setSelectionRange(box.value.length, box.value.length);
      }
    }, 260);
  },
  libYear(el) {
    ui.library.year = el.value;
    ui.library.page = 0;
    render();
  },
  libJournal(el) {
    ui.library.journal = el.value;
    ui.library.page = 0;
    render();
  },
  libSort(el) {
    ui.library.sort = el.value;
    render();
  },
  libPrev() {
    ui.library.page = Math.max(0, ui.library.page - 1);
    render();
  },
  libNext() {
    ui.library.page = ui.library.page + 1;
    render();
  },
  libClear() {
    Object.assign(ui.library, {
      q: "",
      year: "",
      journal: "",
      page: 0,
      filters: [],
    });
    render();
  },
  openFilterSettings: () => openFilterSettings(),
  removeFilter(el) {
    const i = Number(el.dataset.i);
    if (!Number.isInteger(i) || i < 0) return;
    ui.library.filters.splice(i, 1);
    ui.library.page = 0;
    render();
  },
  clearFilters() {
    ui.library.filters = [];
    ui.library.page = 0;
    render();
  },
  openRecord(el) {
    openRecord(el.dataset.id);
  },
  async deleteRecord(el) {
    const ds = activeDataset();
    const rec = ds?.records.find((r) => r.id === el.dataset.id);
    if (!rec) return;
    const ok = await confirmDialog(
      "删除记录",
      `「${esc(rec.title)}」会从当前数据集移除，相关编码也会一并删除。此操作不可撤销。`,
      "删除",
    );
    if (!ok) return;
    ds.records = ds.records.filter((r) => r.id !== rec.id);
    ds._ver = (ds._ver || 0) + 1;
    delete doc.codings[rec.id];
    cache.clear();
    markDirty();
    closeModal(el);
    render();
    toast("记录已删除");
  },
  recordToChart(el) {
    const ds = activeDataset();
    const rec = ds?.records.find((r) => r.id === el.dataset.id);
    if (!rec) return;
    let chart = activeChart();
    if (!chart) chart = createChart("bar", { datasetId: ds.id });
    chart.filter = { field: "title", value: rec.title };
    pushHistory(chart);
    markDirty();
    closeModal(el);
    navTo("studio");
    render();
    toast("已按这条记录筛选图表，清除筛选可看全量");
  },
  editCell(el) {
    const ds = activeDataset();
    const rec = ds?.records.find((r) => r.id === el.dataset.id);
    if (!rec) return;
    const field = el.dataset.field;
    const arrayFields = ["authors", "institutions", "keywords", "tags"];
    rec[field] = arrayFields.includes(field)
      ? el.value
          .split(/[;；,，|/]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : el.value;
    ds._ver = (ds._ver || 0) + 1;
    if (field === "year") rec.yearNum = Number(el.value) || 0;
    cache.clear();
    markDirty();
    updateChartStage();
  },
  async deleteDataset() {
    const ds = activeDataset();
    if (!ds) return;
    const ok = await confirmDialog(
      "删除数据集",
      `「${esc(ds.name)}」及其 ${ds.records.length} 条记录、关联图表会一并删除。删除后 10 秒内可以撤销。`,
      "删除数据集",
      true,
    );
    if (!ok) return;
    const at = doc.datasets.findIndex((d) => d.id === ds.id);
    const removedCharts = doc.charts.filter((c) => c.datasetId === ds.id);
    doc.datasets = doc.datasets.filter((d) => d.id !== ds.id);
    doc.charts = doc.charts.filter((c) => c.datasetId !== ds.id);
    doc.activeDatasetId = projectDatasets()[0]?.id || doc.datasets[0]?.id || "";
    if (!doc.charts.some((c) => c.id === doc.activeChartId))
      doc.activeChartId = doc.charts[0]?.id || "";
    cache.clear();
    markDirty();
    closeModal($("dialog.modal"));
    render();
    toastAction(
      "数据集已删除",
      "撤销",
      () => {
        if (datasetById(ds.id)) return;
        doc.datasets.splice(at < 0 ? doc.datasets.length : at, 0, ds);
        for (const c of removedCharts)
          if (!doc.charts.some((x) => x.id === c.id)) doc.charts.push(c);
        if (!doc.charts.some((c) => c.id === doc.activeChartId))
          doc.activeChartId = doc.charts[0]?.id || "";
        doc.activeDatasetId = ds.id;
        cache.clear();
        markDirty();
        render();
        toast("已恢复数据集");
      },
      10000,
    );
  },
  applyDedupe() {
    const ds = activeDataset();
    if (!ds) return;
    const res = imp.dedupeRecords(ds.records);
    ds.records = res.records;
    ds._ver = (ds._ver || 0) + 1;
    cache.clear();
    markDirty();
    closeModal($("dialog.modal"));
    render();
    toast(
      res.removed ? `已合并 ${res.removed} 条重复记录` : "没有需要合并的记录",
    );
  },
  sampleCopy() {
    const ds = activeDataset();
    if (!ds || !ui.sample?.sample?.length) {
      toast("先生成抽样说明", "warn");
      return;
    }
    const copy = {
      ...clone(ds),
      id: uid("ds"),
      name: `${ds.name}（抽样 n=${ui.sample.sample.length}）`,
      note: ui.sample.statement,
      source: "抽样副本",
      createdAt: NOW(),
      batch: {
        ...(ds.batch || {}),
        fileName: `${ds.batch?.fileName || ds.name} · 抽样`,
        importedAt: NOW(),
      },
      records: clone(ui.sample.sample),
    };
    doc.datasets.push(copy);
    doc.activeDatasetId = copy.id;
    cache.clear();
    markDirty();
    closeModal($("dialog.modal"));
    navTo("library");
    render();
    toast(`已创建抽样副本（${copy.records.length} 条），抽样说明随数据集保存`);
  },
  sampleNote() {
    const ds = activeDataset();
    if (!ds || !ui.sample?.statement) {
      toast("先生成抽样说明", "warn");
      return;
    }
    ds.note = ui.sample.statement;
    markDirty();
    toast("抽样说明已写入数据集备注");
  },

  /* ---------- analysis ---------- */
  ldaTopics(el) {
    ui.ldaK = Number(el.value) || 6;
    render();
    toast(`主题数已设为 K = ${ui.ldaK}，点击「重新训练」应用`);
  },
  runLda() {
    const sel = $("[data-act='ldaTopics']");
    ui.ldaK = Number(sel?.value) || 6;
    [...cache.keys()].forEach((k) => {
      if (k.startsWith("lda:")) cache.delete(k);
    });
    markDirty();
    render();
    toast(`主题模型已用 K = ${ui.ldaK} 重新训练`);
  },
  renameTopic(el) {
    const ds = activeDataset();
    if (!ds) return;
    const k = Number(el.dataset.k);
    doc.topicNames[ds.id] ||= {};
    const value = el.value.trim();
    if (value) doc.topicNames[ds.id][k] = value;
    else delete doc.topicNames[ds.id][k];
    [...cache.keys()].forEach((key) => {
      if (key.startsWith(`lda:${ds.id}`)) cache.delete(key);
    });
    markDirty();
  },
  newAnalysisChart() {
    analysisChart("wordcloud", {
      name: "词频词云",
      options: { wordSource: "text", topN: 60 },
      style: { showLegend: false },
    });
  },
  chartFromFreq() {
    analysisChart("wordcloud", {
      name: "词频词云",
      options: { wordSource: "text", topN: 60 },
      style: { showLegend: false },
    });
  },
  chartFromCooc() {
    const a = analyticsFor(activeDataset());
    if (!a.cooc?.terms?.length) {
      toast("关键词不足，先导入带关键词字段的文献", "warn");
      return;
    }
    analysisChart("network", {
      name: "关键词共现网络",
      mapping: {
        x: "keywords",
        y: "__count__",
        group: "",
        size: "",
        label: "",
      },
      options: { networkKind: "keyword", colorBy: "community" },
      style: { showLegend: false },
    });
  },
  chartSentiment() {
    const a = analyticsFor(activeDataset());
    if (!a.sentiments?.size) {
      toast("没有可用文本，无法计算情感", "warn");
      return;
    }
    analysisChart("hbar", {
      name: "情感倾向分布",
      mapping: {
        x: "sentimentLabel",
        y: "__count__",
        group: "",
        size: "",
        label: "",
      },
      options: { topN: 0, sort: "alpha" },
      style: { showLabels: true },
    });
  },
  chartBurst() {
    const a = analyticsFor(activeDataset());
    if (!a.burst?.rows?.length) {
      toast(a.burst?.note || "突现词需要至少 3 个年份切片", "warn");
      return;
    }
    analysisChart("burst", {
      name: "突现词",
      mapping: {
        x: "keywords",
        y: "__count__",
        group: "",
        size: "",
        label: "",
      },
      style: { showLegend: false },
    });
  },

  /* ---------- coding ---------- */
  codingTab(el) {
    ui.coding.tab = el.dataset.tab || "workspace";
    render();
  },
  codingCoder(el) {
    ui.coding.coder = el.dataset.coder || "coderA";
    render();
  },
  codingIndex(el) {
    const ds = activeDataset();
    ui.coding.index = Math.max(
      0,
      Math.min(
        (ds?.records.length || 1) - 1,
        (ui.coding.index || 0) + Number(el.dataset.delta || 0),
      ),
    );
    render();
  },
  codingJump(el) {
    ui.coding.index = Number(el.dataset.i) || 0;
    render();
  },
  toggleCode(el) {
    const ds = activeDataset();
    if (!ds?.records.length) {
      toast("没有可编码的记录", "warn");
      return;
    }
    const rec =
      ds.records[Math.min(ui.coding.index || 0, ds.records.length - 1)];
    const cat = el.dataset.cat;
    const coder = ui.coding.coder;
    doc.codings[rec.id] ||= { coderA: [], coderB: [] };
    const current = doc.codings[rec.id][coder] || [];
    const next = current.includes(cat) ? [] : [cat];
    doc.codings[rec.id][coder] = next;
    doc.codingLog ||= [];
    doc.codingLog.push({
      at: NOW(),
      actor: coder === "coderA" ? "编码员 A" : "编码员 B",
      recordId: rec.id,
      action: next.length ? "标注" : "取消标注",
      detail: next[0] || cat,
    });
    if (doc.codingLog.length > 500) doc.codingLog.shift();
    markDirty();
    render();
  },
  codebookFromColumn() {
    const ds = activeDataset();
    const col = codebookColumnName(ds);
    if (!col) {
      toast("这张表里没有可当类目的列，去编码本手动新建", "warn");
      return;
    }
    const values = [
      ...new Set(
        (ds.records || [])
          .map((r) => String(r[col] ?? "").trim())
          .filter(Boolean),
      ),
    ];
    if (!values.length) {
      toast("这一列没有取值", "warn");
      return;
    }
    if (values.length > 12) {
      toast(`「${col}」有 ${values.length} 种取值，先筛减再用`, "warn");
      return;
    }
    const palette = themeByName(doc.settings.paletteId).colors;
    values.forEach((v, i) =>
      doc.codebook.categories.push({
        id: uid("c"),
        name: v.slice(0, 24),
        desc: `按「${col}」列取值自动生成，可改写为操作性定义。`,
        color: palette[i % palette.length],
      }),
    );
    doc.codebook.version = (doc.codebook.version || 1) + 1;
    doc.codebook.note = [
      doc.codebook.note,
      `类目取自「${col}」列（${values.length} 个）。`,
    ]
      .filter(Boolean)
      .join(" ");
    markDirty();
    render();
    toast(`已按「${col}」建了 ${values.length} 个类目`);
  },
  addCategory() {
    openModal({
      title: "添加编码类目",
      desc: "类目之间应互斥，并给出可操作的定义与示例。",
      body: `<div class="grid" style="gap:12px">
        <div class="field"><label>类目名称</label><input class="input" id="cat-name" placeholder="如：平台责任" /></div>
        <div class="field"><label>操作性定义</label><textarea class="textarea" id="cat-desc" style="min-height:80px" placeholder="什么样的文本归入这一类？给出 1–2 个示例。"></textarea></div>
        <div class="field"><label>颜色</label><input type="color" id="cat-color" value="#2F5D8A" style="width:60px;height:34px;border:1px solid var(--line);border-radius:8px" /></div>
      </div>`,
      footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="cat-add">添加</button>`,
      onMount: (m) => {
        m.querySelector("#cat-add").onclick = () => {
          const name = m.querySelector("#cat-name").value.trim();
          if (!name) {
            toast("请填写类目名称", "warn");
            return;
          }
          doc.codebook.categories.push({
            id: uid("c"),
            name,
            desc: m.querySelector("#cat-desc").value.trim(),
            color: m.querySelector("#cat-color").value,
          });
          doc.codebook.version = (doc.codebook.version || 1) + 1;
          markDirty();
          m.close();
          render();
          toast(`类目「${name}」已添加`);
        };
      },
    });
  },
  editCat(el) {
    const cat = doc.codebook?.categories?.find((c) => c.id === el.dataset.id);
    if (!cat) return;
    cat[el.dataset.field] = el.value;
    markDirty();
  },
  async deleteCat(el) {
    const cat = doc.codebook?.categories?.find((c) => c.id === el.dataset.id);
    if (!cat) return;
    const ok = await confirmDialog(
      "删除类目",
      `「${esc(cat.name)}」会从编码本移除，已用它标注的单元需要重新编码。`,
      "删除",
    );
    if (!ok) return;
    doc.codebook.categories = doc.codebook.categories.filter(
      (c) => c.id !== cat.id,
    );
    doc.codebook.version = (doc.codebook.version || 1) + 1;
    Object.values(doc.codings).forEach((c) => {
      c.coderA = (c.coderA || []).filter((x) => x !== cat.id);
      c.coderB = (c.coderB || []).filter((x) => x !== cat.id);
    });
    markDirty();
    render();
    toast("类目已删除");
  },
  codebookMeta(el) {
    const field = el.dataset.field;
    doc.codebook[field] =
      field === "version" ? Number(el.value) || 1 : el.value;
    markDirty();
  },
  codingChart(el) {
    const type = el?.dataset?.kind === "reliability" ? "reliability" : "bar";
    const ds = activeDataset();
    if (!ds) {
      toast("请先导入数据", "warn");
      return;
    }
    const chart = createChart(type, {
      datasetId: ds.id,
      name: type === "reliability" ? "编码信度" : "编码类别分布",
      mapping:
        type === "reliability"
          ? { x: "", y: "", group: "", size: "", label: "" }
          : { x: "category", y: "__count__", group: "", size: "", label: "" },
      options: { topN: type === "reliability" ? 0 : 8 },
      style: { showLabels: true },
    });
    if (chart) goStudio(chart);
  },
  exportCodingLog() {
    const rows = [["时间", "编码员", "记录ID", "动作", "类目"]];
    (doc.codingLog || []).forEach((l) =>
      rows.push([
        dateShort(l.at),
        l.actor || "",
        l.recordId || "",
        l.action || "",
        catName(l.detail) || l.detail || "",
      ]),
    );
    if (rows.length === 1) {
      toast("还没有编码日志", "warn");
      return;
    }
    download("编码日志.csv", `\ufeff${toCsv(rows)}`, "text/csv");
    toast("编码日志已导出");
  },

  /* ---------- network ---------- */
  networkKind(el) {
    ui.network.kind = el.value;
    render();
  },
  networkIntake() {
    const intake = ui.network.intake;
    openDataIntake({
      title: "喂这张网络图一张表",
      desc: "粘一张共现边表（词 A / 词 B / 共现次数）直接画；粘普通表就换成本页的数据源，关键词共现、作者合作都按它重算。",
      modes: ["edges", "plain"],
      mode: "edges",
      name: intake?.name || "",
      namePlaceholder: "默认：共现边表",
      datasets: { list: projectDatasets(), currentId: activeDataset()?.id },
      onUse: (target) => {
        ui.network.intake = null;
        doc.activeDatasetId = target.id;
        markDirty();
        render();
        toast(`本页数据源换成「${target.name}」`);
        return true;
      },
      onTable: (table, { name, mode }) =>
        adoptNetworkIntake(table, name || "共现边表", mode),
    });
  },
  clearNetworkIntake() {
    ui.network.intake = null;
    render();
    toast("回到按当前数据集算的网络");
  },
  pasteNetwork() {
    openDataIntake({
      title: "粘一张共现边表",
      desc: "前两列是两个词，第三列（可选）是共现次数。粘完直接建成一张网络图放进工作室。",
      modes: ["edges"],
      mode: "edges",
      onTable: (table, { name }) => adoptIntakeChart(table, name || "共现网络"),
    });
  },
  networkLimit(el) {
    ui.network.limit = Math.max(4, Math.min(120, Number(el.value) || 26));
    render();
  },
  networkMinPair(el) {
    ui.network.minPair = Math.max(1, Number(el.value) || 1);
    render();
  },
  networkRefresh() {
    [...cache.keys()].forEach((k) => {
      if (k.startsWith("net:")) cache.delete(k);
    });
    render();
    toast("网络已重新计算");
  },
  createNetworkChart() {
    const intake = ui.network.intake;
    if (intake?.net?.nodes?.length) {
      const chart = createChart("network", {
        datasetId: intake.dsId,
        name: `${esc(intake.name)}`,
        mapping: defaultMapping("network"),
        options: { inlineNetwork: intake.net, colorBy: "community" },
        style: { showLegend: false },
      });
      if (chart) goStudio(chart);
      return;
    }
    const ds = activeDataset();
    if (!ds) {
      toast("请先导入数据", "warn");
      return;
    }
    const chart = createChart("network", {
      datasetId: ds.id,
      name: `${netKindName(ui.network.kind)}`,
      mapping: {
        x: "keywords",
        y: "__count__",
        group: "",
        size: "",
        label: "",
      },
      options: { networkKind: ui.network.kind, colorBy: "community" },
      style: { showLegend: false },
    });
    if (chart) goStudio(chart);
  },
  exportNetworkCsv() {
    const ds = activeDataset();
    const { net, intake } = pageNetwork();
    if (!net.metrics.length) {
      toast("网络为空，无法导出", "warn");
      return;
    }
    const rows = [["节点", "度", "加权度", "介数中心度", "社区"]];
    net.metrics.forEach((m) =>
      rows.push([
        m.id,
        m.degree,
        m.weighted,
        (m.betweenness || 0).toFixed(4),
        (m.community ?? 0) + 1,
      ]),
    );
    download(
      `${slug(intake?.name || ds?.name || "网络")}-网络指标.csv`,
      `\ufeff${toCsv(rows)}`,
      "text/csv",
    );
    toast(`已导出 ${net.metrics.length} 个节点的指标`);
  },

  /* ---------- survey ---------- */
  selectSurveyDataset(el) {
    doc.activeDatasetId = el.value;
    markDirty();
    render();
  },
  surveyTab(el) {
    ui.survey.tab = el.dataset.tab || "desc";
    render();
  },
  surveyGroup(el) {
    ui.survey.group = el.value;
    render();
  },
  surveyMetric(el) {
    ui.survey.metric = el.value;
    render();
  },
  surveyCrossRow(el) {
    ui.survey.crossRow = el.value;
    render();
  },
  surveyCrossCol(el) {
    ui.survey.crossCol = el.value;
    render();
  },
  surveyY(el) {
    ui.survey.y = el.value;
    ui.survey.xs = (ui.survey.xs || []).filter((x) => x !== el.value);
    render();
  },
  surveyX(el) {
    ui.survey.xs = [...el.selectedOptions]
      .map((o) => o.value)
      .filter((v) => v !== ui.survey.y)
      .slice(0, 5);
    render();
  },
  surveyChartLikert() {
    surveyChart("likert", {
      name: "Likert 量表分布",
      mapping: { x: "", y: "", group: "", size: "", label: "" },
      options: { topN: 0 },
      style: { showLegend: true },
    });
  },
  surveyChartMeans() {
    surveyChart("errorbar", {
      name: "组间均值与 95% CI",
      mapping: { x: "", y: "", group: "", size: "", label: "" },
      style: { showLegend: false },
    });
  },
  surveyChartSig() {
    surveyChart("significance", {
      name: "组间差异显著性",
      mapping: { x: "", y: "", group: "", size: "", label: "" },
      style: { showLegend: false },
    });
  },
  surveyChartHeat() {
    const ds = surveyActive();
    const cats = categoricalCols(ds);
    const row = ui.survey.crossRow || cats[0] || "";
    const col = ui.survey.crossCol || cats[1] || cats[0] || "";
    if (!row || !col) {
      toast("需要两个类别变量才能画交叉热力图", "warn");
      return;
    }
    surveyChart("heatmap", {
      name: "交叉表热力图",
      mapping: { x: row, y: "", group: col, size: "", label: "" },
      options: { topN: 0 },
    });
  },
  surveyChartCorr() {
    const ds = surveyActive();
    const nums = numericCols(ds)
      .filter((c) => c !== "编号")
      .slice(0, 8);
    if (nums.length < 2) {
      toast("需要至少两个数值变量", "warn");
      return;
    }
    surveyChart("correlation", {
      name: "相关矩阵",
      mapping: { x: "", y: "", group: "", size: "", label: "" },
      options: { topN: 0, numericFields: nums },
    });
  },
  surveyChartForest() {
    const ds = surveyActive();
    if (!ds || ds.kind !== "survey") {
      toast("先导入问卷数据", "warn");
      return;
    }
    const nums = numericCols(ds).filter((c) => c !== "编号");
    if (nums.length < 2) {
      toast("需要至少两个数值变量", "warn");
      return;
    }
    const y = ui.survey.y || nums.find((n) => !/^Q\d/.test(n)) || nums[0];
    const xs = (
      ui.survey.xs?.length ? ui.survey.xs : nums.filter((n) => n !== y)
    ).slice(0, 5);
    const res = surveyRegression(ds, y, xs);
    if (res.error) {
      toast(`无法估计回归：${res.error}`, "warn");
      return;
    }
    ui.survey.regression = res;
    surveyChart("forest", {
      name: "回归系数森林图",
      mapping: { x: "", y: "", group: "", size: "", label: "" },
      options: { topN: 0 },
    });
  },

  /* ---------- qualitative ---------- */
  qualIndex(el) {
    ui.qual.index = Number(el.dataset.i) || 0;
    render();
  },
  qualField(el) {
    const ds =
      projectDatasets().find((d) => d.kind === "qualitative") ||
      activeDataset();
    const rec =
      ds?.records[Math.min(ui.qual.index || 0, (ds.records.length || 1) - 1)];
    if (!rec) return;
    doc.qualCoding[rec.id] ||= {
      open: [],
      axial: [],
      selective: "",
      memo: "",
      quotes: [],
    };
    const field = el.dataset.field;
    if (field === "open" || field === "axial") {
      doc.qualCoding[rec.id][field] = el.value
        .split(/[,，;；、]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    } else {
      doc.qualCoding[rec.id][field] = el.value;
    }
    markDirty();
  },
  addQuote() {
    const ds =
      projectDatasets().find((d) => d.kind === "qualitative") ||
      activeDataset();
    const rec =
      ds?.records[Math.min(ui.qual.index || 0, (ds.records.length || 1) - 1)];
    if (!rec) return;
    const selected = String(window.getSelection?.()?.toString() || "")
      .trim()
      .slice(0, 600);
    openModal({
      title: "添加典型引语",
      desc: `${rec.title} · 引语会保留受访者编号与位置`,
      body: `<div class="field"><label>引语原文</label><textarea class="textarea" id="q-text" style="min-height:120px">${esc(selected)}</textarea></div>`,
      footer: `<button class="btn" data-act="closeModal">取消</button><button class="btn btn-primary" id="q-add">添加</button>`,
      onMount: (m) => {
        m.querySelector("#q-add").onclick = () => {
          const text = m.querySelector("#q-text").value.trim();
          if (!text) {
            toast("请填写引语", "warn");
            return;
          }
          doc.qualCoding[rec.id] ||= {
            open: [],
            axial: [],
            selective: "",
            memo: "",
            quotes: [],
          };
          doc.qualCoding[rec.id].quotes ||= [];
          doc.qualCoding[rec.id].quotes.push({ text, at: NOW() });
          markDirty();
          m.close();
          render();
          toast("引语已保存");
        };
      },
    });
  },
  removeQuote(el) {
    const ds =
      projectDatasets().find((d) => d.kind === "qualitative") ||
      activeDataset();
    const rec =
      ds?.records[Math.min(ui.qual.index || 0, (ds.records.length || 1) - 1)];
    if (!rec) return;
    doc.qualCoding[rec.id]?.quotes?.splice(Number(el.dataset.i), 1);
    markDirty();
    render();
  },
  qualMemos() {
    openModal({
      title: "分析备忘录",
      desc: "记录分析轨迹、反例与理论灵感；导出主题表时一并核对。",
      wide: true,
      body: `<div class="code-log" style="max-height:320px">${
        (doc.memos || [])
          .slice()
          .reverse()
          .map(
            (m) =>
              `<div class="log-row"><span class="t">${dateShort(m.at).slice(0, 10)}</span><span class="grow"><b>${esc(m.title)}</b><div class="tiny faint" style="white-space:pre-wrap">${esc(m.body)}</div></span></div>`,
          )
          .join("") || `<div class="tiny faint">还没有备忘录。</div>`
      }</div>
        <div class="divider"></div>
        <div class="field"><label>标题</label><input class="input" id="memo-title" placeholder="如：平台责任与制度责任的边界" /></div>
        <div class="field" style="margin-top:10px"><label>内容</label><textarea class="textarea" id="memo-body" style="min-height:100px"></textarea></div>`,
      footer: `<button class="btn" data-act="closeModal">关闭</button><button class="btn btn-primary" id="memo-add">保存备忘录</button>`,
      onMount: (m) => {
        m.querySelector("#memo-add").onclick = () => {
          const title = m.querySelector("#memo-title").value.trim();
          const body = m.querySelector("#memo-body").value.trim();
          if (!title && !body) {
            toast("写点什么再保存", "warn");
            return;
          }
          doc.memos.push({
            id: uid("m"),
            title: title || "未命名备忘录",
            body,
            at: NOW(),
          });
          markDirty();
          m.close();
          toast("备忘录已保存");
        };
      },
    });
  },
  qualExport() {
    const rows = [
      ["转录稿", "开放编码", "轴心编码", "选择性编码", "备忘录", "引语"],
    ];
    const sets = projectDatasets().filter((d) => d.kind === "qualitative");
    sets.forEach((ds) =>
      ds.records.forEach((r) => {
        const q = doc.qualCoding[r.id] || {};
        rows.push([
          r.title,
          (q.open || []).join("；"),
          (q.axial || []).join("；"),
          q.selective || "",
          q.memo || "",
          (q.quotes || []).map((x) => x.text).join(" / "),
        ]);
      }),
    );
    if (rows.length === 1) {
      toast("还没有质性编码", "warn");
      return;
    }
    download("质性编码主题表.csv", `\ufeff${toCsv(rows)}`, "text/csv");
    toast("质性编码主题表已导出");
  },

  /* ---------- report ---------- */
  reportSettings: () => openReportSettings(),
  toggleReportSection(el) {
    doc.reportConfig.sections[el.dataset.key] = el.checked;
    doc.reportConfig.generatedAt = NOW();
    markDirty();
    render();
  },
  toggleReportChart(el) {
    const cfg = doc.reportConfig;
    const current = cfg.chartIds?.length
      ? cfg.chartIds.slice()
      : doc.charts.slice(0, 3).map((c) => c.id);
    const id = el.dataset.id;
    cfg.chartIds = el.checked
      ? [...new Set([...current, id])]
      : current.filter((x) => x !== id);
    cfg.generatedAt = NOW();
    markDirty();
    render();
  },
  exportWord: async () => exportWord(),
  exportHtmlReport: async () => exportReportHtml(),
  printReport: () => printReport(),
  exportPpt: async () => exportPpt(),

  /* ---------- spec ---------- */
  specSection(el) {
    ui.specSection = el.dataset.id;
    render();
  },

  /* ---------- import ---------- */
  importKind(el) {
    const st = ui.import;
    if (!st) return;
    st.kind = el.value;
    const explicit = st.kind !== "auto";
    st.kinds = (st.parsed || []).map((p) =>
      explicit
        ? st.kind
        : p.kind === "table"
          ? imp.detectDatasetKind(p.columns, p.rows)
          : "literature",
    );
    if (st.parsed?.length === 1 && st.parsed[0].kind === "table")
      st.mapping = imp.detectMapping(st.parsed[0].columns, st.kinds[0]);
    refreshImport();
  },
  importSheet(el) {
    const st = ui.import;
    if (!st) return;
    const i = Number(el.dataset.index);
    st.selected = el.checked
      ? [...new Set([...st.selected, i])].sort((a, b) => a - b)
      : st.selected.filter((x) => x !== i);
    refreshImport();
  },
  importAllSheets(el) {
    const st = ui.import;
    if (!st) return;
    st.selected = el.checked ? st.parsed.map((_, i) => i) : [];
    refreshImport();
  },
  importDedupe(el) {
    if (ui.import) ui.import.dedupe = el.checked;
  },
  importMergeMode(el) {
    if (!ui.import) return;
    ui.import.mergeAll = el.dataset.mode !== "split";
    refreshImport();
  },
  importMap(el) {
    if (!ui.import) return;
    ui.import.mapping[el.dataset.col] = el.value;
    refreshImport();
  },
  importBack() {
    if (!ui.import) return;
    ui.import.step = "choose";
    ui.import.parsed = [];
    ui.import.warnings = [];
    refreshImport();
  },
  importConfirm: async () => confirmImport(),
  setActiveDataset(el) {
    const id = el.value;
    if (!projectDatasets().some((d) => d.id === id)) return;
    doc.activeDatasetId = id;
    ui.coding.index = 0;
    ui.qual.index = 0;
    cache.clear();
    markDirty();
    render();
  },
  dedupeTab: () => {},

  /* ---------- charts & studio ---------- */
  selectChart(el) {
    const chart = doc.charts.find((c) => c.id === (el.dataset.id || el.value));
    if (!chart) return;
    const prev = activeChart();
    if (prev && prev.id !== chart.id && prev.filterAuto) {
      prev.filter = { field: "", value: "" };
      prev.filterAuto = false;
      markDirty();
    }
    doc.activeChartId = chart.id;
    if (!history.has(chart.id)) pushHistory(chart);
    markDirty();
    render();
  },
  heroVizType(el) {
    ui.dash = { ...(ui.dash || {}), viz: el.dataset.type };
    document
      .querySelectorAll(".viz-tabs button")
      .forEach((b) => b.classList.toggle("on", b === el));
    drawHeroViz(el.dataset.type);
  },
  openChart(el) {
    openChartAction(el.dataset.id);
  },
  newChart: () => openNewChartModal(),
  newQuickChart() {
    const ds = activeDataset();
    if (!ds || !ds.records?.length) {
      openImport();
      return;
    }
    const best = recommendAnalyses(ds)[0];
    if (!best) {
      openImport();
      return;
    }
    const chart = createChart(best.type, {
      datasetId: ds.id,
      name: best.name,
      mapping: best.mapping,
      options: best.options,
    });
    if (chart) {
      navTo("studio");
      render();
      toast(`已生成推荐图表：${best.name}`);
    }
  },
  useRecommendation(el) {
    const ds = datasetById(el.dataset.ds) || activeDataset();
    if (!ds) return;
    const index = Number(el.dataset.index || 0);
    const r = recommendAnalyses(ds)[index];
    if (!r) return;
    document.querySelectorAll("#modal-root dialog.modal").forEach((d) => {
      try {
        d.close();
      } catch {
        /* not open */
      }
      d.remove();
    });
    const chart = createChart(r.type, {
      datasetId: ds.id,
      name: r.name,
      mapping: r.mapping,
      options: r.options,
    });
    if (!chart) return;
    navTo("studio");
    render();
    toast(`已生成：${r.name}`);
  },
  setType(el) {
    const chart = activeChart();
    const type = el.dataset.type;
    if (!chart || !CHART_TYPES.some((t) => t.id === type)) return;
    chart.type = type;
    chart.mapping = recommendedMapping(type, datasetById(chart.datasetId));
    if (!chart.nameLocked) chart.name = chartType(type).name;
    chart.updatedAt = NOW();
    pushHistory(chart);
    markDirty();
    render();
  },
  studioTable(el) {
    ui.studio.table = el.dataset.mode || "aggregate";
    render();
  },
  undoChart: () => stepHistory(-1),
  redoChart: () => stepHistory(1),
  copyChart() {
    const chart = activeChart();
    if (!chart) return;
    const copy = clone(chart);
    copy.id = uid("ch");
    copy.name = `${chart.name} 副本`;
    copy.createdAt = NOW();
    copy.updatedAt = NOW();
    copy.snapshots = [];
    doc.charts.push(copy);
    doc.activeChartId = copy.id;
    pushHistory(copy);
    markDirty();
    render();
    toast("图表已复制");
  },
  saveTemplate: () => openTemplateSaveModal(),
  useTemplate(el) {
    const chart = activeChart();
    const tpl = doc.templates.find((t) => t.id === el.dataset.id);
    if (!chart || !tpl) return;
    chart.type = tpl.type;
    chart.mapping = clone(tpl.mapping);
    chart.style = clone(tpl.style);
    chart.options = clone(tpl.options);
    chart.themeId = tpl.themeId;
    chart.themeOverride = clone(tpl.themeOverride || null);
    chart.updatedAt = NOW();
    pushHistory(chart);
    markDirty();
    render();
    toast(`已套用模板「${tpl.name}」，请检查字段映射`);
  },
  toggleLock() {
    const chart = activeChart();
    if (!chart) return;
    chart.locked = !chart.locked;
    markDirty();
    render();
    toast(chart.locked ? "样式已锁定：字段与样式修改会被拒绝" : "样式已解锁");
  },
  pickField(el) {
    if (!activeChart()) return;
    const key = el.dataset.field;
    ui.studio.pending = ui.studio.pending === key ? "" : key;
    document
      .querySelectorAll(".field-chip[data-field]")
      .forEach((n) =>
        n.classList.toggle("picked", n.dataset.field === ui.studio.pending),
      );
    if (ui.studio.pending)
      toast(
        `已选中「${fieldLabelFor(key, datasetById(activeChart().datasetId))}」，再点一个通道`,
      );
  },
  assignChannel(el) {
    const chart = activeChart();
    if (!chart) return;
    if (!ui.studio.pending) {
      toast("先点下面的字段，再点通道", "warn");
      return;
    }
    const field = ui.studio.pending;
    ui.studio.pending = "";
    setChartField(el.dataset.channel, field);
  },
  clearField(el) {
    const chart = activeChart();
    if (!chart) return;
    const channel = el.dataset.channel;
    if (channel === "filter") chart.filter = { field: "", value: "" };
    else chart.mapping[channel] = "";
    pushHistory(chart);
    markDirty();
    render();
  },
  resetMapping() {
    const chart = activeChart();
    if (!chart) return;
    chart.mapping = recommendedMapping(
      chart.type,
      datasetById(chart.datasetId),
    );
    chart.filter = { field: "", value: "" };
    pushHistory(chart);
    markDirty();
    render();
    toast("已恢复推荐映射");
  },
  clearChartFilter() {
    const chart = activeChart();
    if (!chart) return;
    chart.filter = { field: "", value: "" };
    pushHistory(chart);
    markDirty();
    render();
  },
  resetColors() {
    const chart = activeChart();
    if (!chart) return;
    if (chart.locked) {
      toast("样式已锁定，先解锁再修改", "warn");
      return;
    }
    Object.assign(chart.style, {
      titleColor: "",
      textColor: "",
      mutedColor: "",
      labelColor: "",
      gridColor: "",
      axisColor: "",
      bgColor: "",
      bg: "theme",
    });
    pushHistory(chart);
    markDirty();
    renderInspector();
    updateChartStage();
    toast("文字与网格颜色已恢复默认");
  },
  resetSeriesColors() {
    const chart = activeChart();
    if (!chart) return;
    if (chart.locked) {
      toast("样式已锁定，先解锁再修改", "warn");
      return;
    }
    chart.style.palette = appPalette();
    chart.style.colorOverride = false;
    chart.updatedAt = NOW();
    pushHistory(chart);
    markDirty();
    renderInspector();
    updateChartStage();
    toast("这张图已还原为整套配色");
  },
  inspectorTab(el) {
    ui.studio.tab = el.dataset.tab || "data";
    renderInspector();
    /* 换页签时回到顶部：以前会沿用上一页的滚动位置，把页签条顶到标题下面 */
    const box = $("#inspector")?.querySelector(".inspector-body");
    if (box) box.scrollTop = 0;
  },
  colorGroup(el) {
    ui.colorGroup = el.dataset.group || "mine";
    ui.colorOpen = -1;
    renderInspector();
  },
  applyPalette(el) {
    const theme = CHART_THEMES.find((t) => t.id === el.dataset.id);
    if (!theme) return;
    const colors = theme.colors.slice();
    doc.settings.paletteId = theme.id;
    doc.settings.chartTheme = theme.id;
    doc.settings.palette = colors;
    doc.charts.forEach((c) => {
      c.themeId = theme.id;
      c.themeOverride = null;
      c.style.palette = colors.slice();
      c.style.colorOverride = false;
      if (c.style.colorMode === "single" || !c.style.singleColor)
        c.style.singleColor = colors[0];
      c.updatedAt = NOW();
    });
    ui.colorOpen = -1;
    markDirty();
    render();
    toast(`整套配色已换成「${theme.name}」· ${doc.charts.length} 张图一起换`);
  },
  syncAllColors() {
    const chart = activeChart();
    if (!chart) return;
    chart.style.palette = appPalette();
    chart.style.colorOverride = false;
    chart.updatedAt = NOW();
    pushHistory(chart);
    markDirty();
    renderInspector();
    updateChartStage();
    toast("这张图已跟整套配色一致");
  },
  openSeries(el) {
    const i = Number(el.dataset.index);
    ui.colorOpen = Number(ui.colorOpen) === i ? -1 : i;
    renderInspector();
  },
  setSeriesColor(el) {
    setSeriesColorAt(activeChart(), Number(el.dataset.index), el.dataset.color);
  },
  seriesCustom(el) {
    if (el.value)
      setSeriesColorAt(activeChart(), Number(el.dataset.index), el.value);
  },
  seriesGradient(el) {
    const chart = activeChart();
    if (!chart) return;
    const i = Number(el.dataset.index);
    writeSeriesFx(chart, i, { grad: !!el.checked });
    chart.updatedAt = NOW();
    pushHistory(chart);
    markDirty();
    renderInspector();
    updateChartStage();
  },
  seriesAlpha(el) {
    const chart = activeChart();
    if (!chart) return;
    const i = Number(el.dataset.index);
    writeSeriesFx(chart, i, {
      alpha: Math.max(0.05, Math.min(1, Number(el.value) / 100)),
    });
    chart.updatedAt = NOW();
    markDirty();
    updateChartStage();
    const out = el.parentElement?.querySelector("em");
    if (out) out.textContent = `${el.value}%`;
    const sum = el.closest(".series-item")?.querySelector(".series-sum");
    if (sum) {
      const fx = seriesFxOf(chart, i);
      sum.textContent = `${fx.grad ? "渐变" : "实色"} · ${Math.round(fx.alpha * 100)}%`;
    }
  },
  allGradient(el) {
    const chart = activeChart();
    if (!chart) return;
    chart.style.gradient = !!el.checked;
    Object.values(chart.style.seriesFx || {}).forEach((f) => {
      delete f.grad;
    });
    chart.updatedAt = NOW();
    pushHistory(chart);
    markDirty();
    renderInspector();
    updateChartStage();
  },
  gradientStrength(el) {
    const chart = activeChart();
    if (!chart) return;
    chart.style.gradientStrength = el.dataset.v || "medium";
    chart.updatedAt = NOW();
    pushHistory(chart);
    markDirty();
    renderInspector();
    updateChartStage();
  },
  gradientDirection(el) {
    const chart = activeChart();
    if (!chart) return;
    chart.style.gradientDirection = el.dataset.v || "auto";
    chart.updatedAt = NOW();
    pushHistory(chart);
    markDirty();
    renderInspector();
    updateChartStage();
  },
  allAlpha(el) {
    const chart = activeChart();
    if (!chart) return;
    chart.style.opacity = Math.max(0.05, Math.min(1, Number(el.value) / 100));
    Object.values(chart.style.seriesFx || {}).forEach((f) => {
      delete f.alpha;
    });
    chart.updatedAt = NOW();
    markDirty();
    updateChartStage();
    const out = el.parentElement?.querySelector("em");
    if (out) out.textContent = `${el.value}%`;
    document.querySelectorAll(".series-item .series-sum").forEach((node, i) => {
      const fx = seriesFxOf(chart, i);
      node.textContent = `${fx.grad ? "渐变" : "实色"} · ${Math.round(fx.alpha * 100)}%`;
    });
  },
  setSingleColor(el) {
    const chart = activeChart();
    if (!chart) return;
    if (chart.locked) {
      toast("样式已锁定，先解锁再改颜色", "warn");
      return;
    }
    const hex = String(el.dataset.color || "").trim();
    if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return;
    chart.style.singleColor = hex;
    chart.updatedAt = NOW();
    pushHistory(chart);
    markDirty();
    renderInspector();
    updateChartStage();
  },
  useCustomTheme(el) {
    const theme = (doc.themes || []).find((t) => t.id === el.dataset.id);
    if (!theme) return;
    applyCustomTheme(theme);
  },
  saveTheme: () => openThemeSaveModal(),
  async deleteTheme(el) {
    const theme = (doc.themes || []).find((t) => t.id === el.dataset.id);
    if (!theme) return;
    const ok = await confirmDialog(
      "删除主题",
      `「${esc(theme.name)}」会从「我的主题」移除；已用它的图表保留当前颜色。`,
      "删除",
    );
    if (!ok) return;
    doc.themes = doc.themes.filter((t) => t.id !== theme.id);
    markDirty();
    renderInspector();
    toast("主题已删除");
  },
  exportThemeJson: () => exportThemeJson(),
  exportThemeCss: () => exportThemeCss(),
  importTheme: () => importThemeFile(),
  addRef() {
    const chart = activeChart();
    if (!chart) return;
    chart.style.referenceLines ||= [];
    chart.style.referenceLines.push({ value: 0, color: "" });
    pushHistory(chart);
    markDirty();
    renderInspector();
    updateChartStage();
  },
  removeRef(el) {
    const chart = activeChart();
    if (!chart) return;
    chart.style.referenceLines?.splice(Number(el.dataset.i), 1);
    pushHistory(chart);
    markDirty();
    renderInspector();
    updateChartStage();
  },
  refValue(el) {
    const chart = activeChart();
    if (!chart) return;
    const line = chart.style.referenceLines?.[Number(el.dataset.i)];
    if (!line) return;
    line.value = Number(el.value) || 0;
    pushHistory(chart);
    markDirty();
    updateChartStage();
  },
  snapshot: () => openSnapshotModal(),
  restoreSnapshot(el) {
    restoreSnapshot(el.dataset.id);
  },
  exportSvg: () => exportSvg(),
  exportPng: () => exportPng(),
  exportHtml: () => exportChartHtml(),
  exportPdf: () => exportChartPdf(),
  copyTable: () => copyTable(),
  chartData: () => openChartData(),
  tblColLabel(el) {
    const chart = activeChart();
    if (!chart) return;
    const t = tableSpec(chart);
    const i = Number(el.dataset.index);
    const src = tableSourceFor(chart, chartContext(chart));
    if (t.order.length !== src.columns.length)
      t.order = src.columns.map((_, k) => k);
    t.cols[i] = { ...(t.cols[i] || {}), label: el.value };
    chart.updatedAt = NOW();
    markDirty();
    refreshFigureTable();
  },
  tblColShow(el) {
    const chart = activeChart();
    if (!chart) return;
    const i = Number(el.dataset.index);
    if (i === 0) return;
    const t = tableSpec(chart);
    t.cols[i] = { ...(t.cols[i] || {}), hide: !(t.cols[i] || {}).hide };
    chart.updatedAt = NOW();
    markDirty();
    renderInspector();
    refreshFigureTable();
  },
  tblColMove(el) {
    const chart = activeChart();
    if (!chart) return;
    const t = tableSpec(chart);
    const src = tableSourceFor(chart, chartContext(chart));
    const order =
      t.order.length === src.columns.length
        ? t.order.slice()
        : src.columns.map((_, k) => k);
    const i = Number(el.dataset.index);
    const dir = Number(el.dataset.dir) || -1;
    const pos = order.indexOf(i);
    const to = pos + dir;
    if (i === 0 || pos < 0 || to < 0 || to >= order.length || order[to] === 0)
      return;
    [order[pos], order[to]] = [order[to], order[pos]];
    t.order = order;
    chart.updatedAt = NOW();
    markDirty();
    renderInspector();
    refreshFigureTable();
  },
  sizePreset() {
    toast(
      "导出基准固定为 1000×560：SVG 可无损缩放，PNG 以 3 倍输出（3000×1680）",
    );
  },
};

/* ---------------- survey chart helper ---------------- */
function surveyChart(type, opts = {}) {
  const ds = surveyActive();
  if (!ds || ds.kind !== "survey") {
    toast("先导入问卷数据", "warn");
    return;
  }
  const chart = createChart(type, { datasetId: ds.id, ...opts });
  if (!chart) return;
  goStudio(chart);
  toast("图表已生成，可在工作室调整样式与字段");
}

/* ---------------- global events ---------------- */
let eventsBound = false;

function isTyping(target) {
  return !!target?.closest?.(
    "input, textarea, select, [contenteditable='true']",
  );
}

function onClick(event) {
  if (paletteEl) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  const actEl = target.closest("[data-act]");
  if (actEl) {
    const act = actEl.dataset.act;
    const isControl = actEl.matches("input, select, textarea, option");
    if (!isControl && ACTIONS[act]) {
      event.preventDefault();
      try {
        ACTIONS[act](actEl, event);
      } catch (error) {
        console.error("[InkLens action]", act, error);
        toast(`操作失败：${error.message || error}`, "error");
      }
      return;
    }
  }
  const fig = target.closest("#chart-stage [data-dim][data-val]");
  if (fig) {
    const chart = activeChart();
    if (!chart) return;
    if (chart.locked) {
      toast("图表已锁定，先解锁再筛选", "warn");
      return;
    }
    const dim = fig.getAttribute("data-dim");
    const val = fig.getAttribute("data-val");
    if (!dim || val === null || val === "") return;
    const same = chart.filter?.field === dim && chart.filter?.value === val;
    chart.filter = same ? { field: "", value: "" } : { field: dim, value: val };
    /* 点图元的筛选是「看看这类数据」，不该粘在论文图上：换张图就自动清掉 */
    chart.filterAuto = !same;
    pushHistory(chart);
    markDirty();
    render();
    toast(
      same
        ? "已清除图表筛选"
        : `已筛选：${fieldLabelFor(dim, datasetById(chart.datasetId))} = ${val}`,
    );
    return;
  }
}

function onChange(event) {
  const el = event.target;
  if (!(el instanceof Element)) return;
  if (el.matches("[data-bind]")) {
    applyBind(el);
    return;
  }
  if (el.id === "import-files") {
    const files = [...(el.files || [])];
    el.value = "";
    if (files.length) handleImportFiles(files);
    return;
  }
  const act = el.dataset.act;
  if (act && el.matches("input, select, textarea") && ACTIONS[act]) {
    if (["libSearch", "qualField", "importName", "refValue"].includes(act))
      return;
    try {
      ACTIONS[act](el, event);
    } catch (error) {
      console.error("[InkLens action]", act, error);
      toast(`操作失败：${error.message || error}`, "error");
    }
  }
}

function onInput(event) {
  const el = event.target;
  if (!(el instanceof Element)) return;
  if (el.matches("[data-bind]")) {
    if (el.type === "range" || el.type === "color") applyBind(el);
    return;
  }
  const act = el.dataset.act;
  if (!act) return;
  if (act === "libSearch") ACTIONS.libSearch(el);
  else if (act === "qualField") ACTIONS.qualField(el);
  else if (act === "importName") {
    if (ui.import) ui.import.name = el.value;
  } else if (act === "refValue") ACTIONS.refValue(el);
  else if (act === "seriesAlpha" || act === "allAlpha") {
    ACTIONS[act](el);
  } else if (act === "aiText") ui.ai.text = el.value;
}

function onKey(event) {
  const mod = event.ctrlKey || event.metaKey;
  const key = String(event.key || "").toLowerCase();
  if (mod && key === "k") {
    event.preventDefault();
    openPalette();
    return;
  }
  if (mod && key === "s") {
    event.preventDefault();
    saveNow();
    toast("已保存到本机工作台");
    return;
  }
  if (mod && key === "z" && !isTyping(event.target)) {
    event.preventDefault();
    stepHistory(event.shiftKey ? 1 : -1);
    return;
  }
  if (
    event.key === "Enter" &&
    event.target instanceof Element &&
    event.target.id === "ai-input"
  ) {
    event.preventDefault();
    ACTIONS.aiPlanRun();
    return;
  }
  if (
    event.key === "Enter" &&
    event.target instanceof Element &&
    event.target.id === "intent-input"
  ) {
    event.preventDefault();
    ACTIONS.runIntent();
    return;
  }
  if (event.key === "Escape" && paletteEl) {
    event.preventDefault();
    closePalette();
  }
}

function onMove(event) {
  const box = $("#tooltip");
  if (!box) return;
  const tip =
    event.target instanceof Element ? event.target.closest("[data-tip]") : null;
  const text = tip?.getAttribute("data-tip");
  if (!text) {
    if (!box.hidden) box.hidden = true;
    return;
  }
  box.textContent = text;
  box.hidden = false;
  const pad = 14;
  const w = box.offsetWidth;
  const h = box.offsetHeight;
  let x = event.clientX + pad;
  let y = event.clientY + pad;
  if (x + w > window.innerWidth - 8) x = event.clientX - w - pad;
  if (y + h > window.innerHeight - 8) y = event.clientY - h - pad;
  box.style.left = `${Math.max(8, x)}px`;
  box.style.top = `${Math.max(8, y)}px`;
}

function onDragStart(event) {
  const chip =
    event.target instanceof Element
      ? event.target.closest(".field-chip[data-field]")
      : null;
  if (!chip || !event.dataTransfer) return;
  event.dataTransfer.setData("text/plain", chip.dataset.field);
  event.dataTransfer.effectAllowed = "copy";
  chip.classList.add("dragging");
}

function onDragEnd() {
  $$(".field-chip.dragging").forEach((n) => n.classList.remove("dragging"));
  $$(".drop-target").forEach((n) => n.classList.remove("drop-target"));
}

function onDragOver(event) {
  const zone =
    event.target instanceof Element
      ? event.target.closest(".field-zone, .dropzone")
      : null;
  if (!zone) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  zone.classList.add("drop-target");
}

function onDragLeave(event) {
  const zone =
    event.target instanceof Element
      ? event.target.closest(".field-zone, .dropzone")
      : null;
  if (!zone) return;
  if (
    !(event.relatedTarget instanceof Node) ||
    !zone.contains(event.relatedTarget)
  )
    zone.classList.remove("drop-target");
}

function onDrop(event) {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  const zone = target.closest(".field-zone");
  if (zone) {
    event.preventDefault();
    const key = event.dataTransfer?.getData("text/plain");
    if (key) setChartField(zone.dataset.channel, key);
    zone.classList.remove("drop-target");
    return;
  }
  const drop = target.closest(".dropzone");
  if (drop) {
    event.preventDefault();
    const files = [...(event.dataTransfer?.files || [])];
    if (files.length) {
      if (drop.id === "import-drop") handleImportFiles(files);
      else {
        openImport("literature");
        handleImportFiles(files);
      }
    }
    drop.classList.remove("drop-target");
  }
}

function bindGlobalEvents() {
  if (eventsBound) return;
  eventsBound = true;
  document.addEventListener("click", onClick);
  document.addEventListener("change", onChange);
  document.addEventListener("input", onInput);
  document.addEventListener("keydown", onKey);
  document.addEventListener("mousemove", onMove, { passive: true });
  document.addEventListener("dragstart", onDragStart);
  document.addEventListener("dragend", onDragEnd);
  document.addEventListener("dragover", onDragOver);
  document.addEventListener("dragleave", onDragLeave);
  document.addEventListener("drop", onDrop);
  window.addEventListener("hashchange", () => render());
  window.addEventListener("resize", () => {
    /* SVG 自适应，无需重绘 */
  });
  window.addEventListener("pagehide", () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
      saveNow();
    }
  });
  const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
  mq?.addEventListener?.("change", () => {
    if ((doc?.settings?.theme || "auto") === "auto") applyTheme();
  });
}

/* ---------------- boot ---------------- */
async function init() {
  bindGlobalEvents();
  if (window.matchMedia?.("(max-width: 900px)").matches) ui.studio.rail = false;
  const main = $("#main");
  if (main) main.innerHTML = skeletonPage();
  await loadState();
  loading = false;
  if (doc) {
    if (!doc.ui.page || !PAGES.some((p) => p.id === doc.ui.page))
      doc.ui.page = "dashboard";
    if (!location.hash) location.hash = `#/${doc.ui.page}`;
    render();
    const gs = $("#global-search");
    if (gs) {
      gs.readOnly = true;
      gs.title = "打开命令面板（⌘K）";
      gs.addEventListener("focus", () => openPalette());
      gs.addEventListener("click", () => openPalette());
    }
  } else {
    render();
  }
}

init().catch((error) => {
  console.error("[InkLens boot]", error);
  loadError = error;
  loading = false;
  try {
    render();
  } catch {
    /* keep skeleton */
  }
  try {
    toast("工作台初始化失败，请刷新页面重试", "error");
  } catch {
    /* ignore */
  }
});
