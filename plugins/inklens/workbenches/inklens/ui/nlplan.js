/**
 * nlplan.js — 自然语言 → 图表数据。
 * 只做两件事：把一句话解析成可核对的计划（范围 / 指标 / 分组 / 图型），再按计划从原始记录里算数。
 * 不编造数字：所有数值都来自 records，解析结果在界面上逐项展示，用户确认后才画图。
 */

const QUOTES = /[「『“"‘']([^」』”"’']{1,20})[」』”"’']/g;

const METRICS = [
  [
    "occurrences",
    /(出现次数|出现频次|词频|频次|出现几次|统计.{0,6}(次数|频次))/,
  ],
  ["chars", /(字数|字符数|长度|多长|平均字)/],
  ["sentiment", /(情感|情绪|正负|倾向得分)/],
  ["consistency", /(一致性|稳定|jaccard|重复度|三轮)/],
  ["charsTotal", /(总字数|语料规模|篇幅)/],
];

const CHARTS = [
  ["percent", /(百分比|占比|构成|百分比堆叠)/],
  ["radar", /(雷达)/],
  ["line", /(折线|趋势)/],
  ["table", /(表格|三线表|列表)/],
  ["grouped", /(柱|条形|对比)/],
];

const RANGE_RE =
  /([A-Za-z])\s*(\d{1,3})\s*(?:[-–—~～至到]\s*)?(?:([A-Za-z])\s*)?(\d{1,3})/g;

function columns(ds) {
  return Object.keys(ds.records[0] || {}).filter((k) => k !== "id");
}

function columnByName(ds, re) {
  return columns(ds).find((k) => re.test(k)) || null;
}

/** 回答（长文本）列：优先名字像回答的，否则取平均最长的一列 */
function textColumn(ds) {
  const named = columnByName(
    ds,
    /输出|回答|回复|答案|response|answer|transcript|全文/,
  );
  let best = null;
  for (const k of columns(ds)) {
    const vals = ds.records.map((r) => String(r[k] ?? ""));
    if (vals.every((v) => v.length < 30)) continue;
    const avg =
      vals.reduce((s, v) => s + v.length, 0) / Math.max(1, vals.length);
    if (!best || avg > best.avg) best = { key: k, avg };
  }
  if (named && best && String(named) !== best.key) {
    const avg =
      ds.records
        .map((r) => String(r[named] ?? ""))
        .reduce((s, v) => s + v.length, 0) / Math.max(1, ds.records.length);
    if (avg >= 30) return named;
  }
  return best?.key || null;
}

/** 编号列：找取值像 V01 / F06 / N18 的列（论文里常在 title 列），不是内部 id */
function codeColumn(ds) {
  let best = null;
  for (const k of columns(ds)) {
    const vals = ds.records.map((r) => String(r[k] ?? "").trim());
    const hits = vals.filter((v) => /^[A-Za-z]{0,2}\d{1,3}$/.test(v)).length;
    const share = hits / Math.max(1, vals.length);
    if (share >= 0.6 && (!best || share > best.share)) best = { key: k, share };
  }
  return best?.key || columnByName(ds, /编号|代码|序号|题号/) || null;
}

/** 提问列：取值多以问号结尾的那一列（用于跨轮一致性） */
function questionColumn(ds, answerKey) {
  for (const k of columns(ds)) {
    if (k === answerKey) continue;
    const vals = ds.records
      .map((r) => String(r[k] ?? "").trim())
      .filter(Boolean);
    if (!vals.length) continue;
    const share = vals.filter((v) => /[？?]$/.test(v)).length / vals.length;
    if (share >= 0.4) return k;
  }
  return columnByName(ds, /提问|问题|prompt|题目|question/) || null;
}

function uniqValues(ds, key) {
  if (!key) return [];
  return [
    ...new Set(
      ds.records.map((r) => String(r[key] ?? "").trim()).filter(Boolean),
    ),
  ];
}

/** 解析自然语言，返回 { plan, missing, notes } */
export function parsePlan(text, ds) {
  const q = String(text || "").trim();
  const plan = {
    text: q,
    idRanges: [],
    categories: [],
    models: [],
    rounds: [],
    keywords: [],
    metric: "occurrences",
    group: "模型",
    chart: "grouped",
    per1k: false,
    textKey: textColumn(ds),
  };
  const notes = [];
  const idKey = codeColumn(ds);
  const catKey = columnByName(ds, /分类|类别|维度|主题/) || null;
  const modelKey = columnByName(ds, /模型|来源|平台|系统/) || null;
  const roundKey = columnByName(ds, /轮次|轮|回合/) || null;
  plan.questionKey = questionColumn(ds, plan.textKey);

  if (!plan.textKey)
    return {
      plan,
      missing: ["这份数据里没有可统计的长文本列（需要一列回答或转录稿）"],
      notes,
    };
  if (!idKey && !catKey && !modelKey)
    return {
      plan,
      missing: ["没有识别到编号 / 分类 / 模型列，无法确定取数范围"],
      notes,
    };

  /* 1. 编号范围：V01–V18、P07-P12、F01 到 F06 */
  RANGE_RE.lastIndex = 0;
  let m;
  while ((m = RANGE_RE.exec(q))) {
    const [, l1, n1, l2, n2] = m;
    const from = Number(n1),
      to = Number(n2);
    plan.idRanges.push({
      letter: (l2 || l1).toUpperCase(),
      from: Math.min(from, to),
      to: Math.max(from, to),
    });
  }
  /* 2. 分类 / 模型 / 轮次：直接匹配数据里的取值 */
  const cats = uniqValues(ds, catKey),
    models = uniqValues(ds, modelKey),
    rounds = uniqValues(ds, roundKey);
  plan.categories = cats.filter((v) => v.length <= 8 && q.includes(v));
  plan.models = models.filter((v) => q.toLowerCase().includes(v.toLowerCase()));
  plan.rounds = rounds.filter((v) =>
    new RegExp(
      `(第\\s*)?${String(v).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*轮|轮次\\s*${String(v)}`,
    ).test(q),
  );
  /* 3. 指标与图型 */
  for (const [id, re] of METRICS)
    if (re.test(q)) {
      plan.metric = id;
      break;
    }
  for (const [id, re] of CHARTS)
    if (re.test(q)) {
      plan.chart = id;
      break;
    }
  plan.per1k = /每千字|标准化|千字/.test(q);
  if (/按\s*(分类|维度)/.test(q)) plan.group = "分类";
  if (/按\s*轮次/.test(q)) plan.group = "轮次";
  if (/按\s*(模型|来源)/.test(q)) plan.group = "模型";

  /* 4. 关键词：引号优先，其次「统计 X、Y 的…」 */
  const quoted = [];
  let qm;
  QUOTES.lastIndex = 0;
  while ((qm = QUOTES.exec(q))) quoted.push(qm[1].trim());
  if (quoted.length) plan.keywords = [...new Set(quoted)];
  else if (plan.metric === "occurrences") {
    const after = q.match(
      /(?:统计|计算|数一数|看看|分析)\s*([^，。；;,]{2,80}?)\s*(?:的)?(?:出现|词频|频次|次数)/,
    );
    if (after) {
      plan.keywords = after[1]
        .split(/[、,，/／和与及]/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 1 && s.length <= 12);
    }
  }
  plan.keywords = [...new Set(plan.keywords)].slice(0, 40);

  const missing = [];
  if (plan.metric === "occurrences" && !plan.keywords.length)
    missing.push("要统计哪些词？用「」把词括起来，例如：「合作」「竞争」");
  /* 没说范围就按全部记录算——预览里的「范围」会写清楚，用户看得到 */
  if (!plan.idRanges.length && !plan.categories.length && !plan.models.length)
    plan.scopeAll = true;

  if (plan.idRanges.length)
    notes.push(
      `编号 ${plan.idRanges.map((r) => `${r.letter}${String(r.from).padStart(2, "0")}–${r.letter}${String(r.to).padStart(2, "0")}`).join("、")}`,
    );
  if (!plan.idRanges.length && plan.categories.length)
    notes.push(`分类 ${plan.categories.join("、")}`);
  if (plan.scopeAll) notes.push("全部记录");
  if (plan.models.length) notes.push(`模型 ${plan.models.join("、")}`);
  if (plan.rounds.length) notes.push(`轮次 ${plan.rounds.join("、")}`);
  return {
    plan,
    missing,
    notes,
    keys: { idKey, catKey, modelKey, roundKey, qKey: plan.questionKey },
  };
}

function inRange(value, ranges) {
  const m = /^([A-Za-z])(\d+)$/.exec(String(value).trim());
  if (!m) return false;
  const letter = m[1].toUpperCase(),
    num = Number(m[2]);
  return ranges.some(
    (r) => r.letter === letter && num >= r.from && num <= r.to,
  );
}

const POS = [
  "积极",
  "稳定",
  "合作",
  "共识",
  "建设",
  "共赢",
  "务实",
  "主动",
  "推动",
  "重要",
  "成果",
  "成功",
  "信心",
  "机遇",
  "改善",
  "缓和",
  "确定",
];
const NEG = [
  "竞争",
  "冲突",
  "对抗",
  "分歧",
  "风险",
  "不确定",
  "摩擦",
  "紧张",
  "谨慎",
  "挑战",
  "压力",
  "矛盾",
  "遏制",
  "打压",
  "脱钩",
  "担忧",
  "警惕",
];

function sentimentOf(t) {
  const p = POS.reduce((s, w) => s + t.split(w).length - 1, 0);
  const n = NEG.reduce((s, w) => s + t.split(w).length - 1, 0);
  return (p - n) / (p + n + 1);
}

function bigrams(t) {
  const s = t.replace(/\s+/g, "");
  const set = new Set();
  for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2));
  return set;
}
function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

/** 按计划算数，返回 { rows, meta }；rows 为长表 [{类别, 系列, 数值}] */
export function executePlan(plan, ds, keys) {
  const { idKey, catKey, modelKey, roundKey } = keys;
  const records = ds.records.filter((r) => {
    const idv = idKey ? String(r[idKey]) : "";
    if (plan.idRanges.length && !inRange(idv, plan.idRanges)) return false;
    if (
      plan.categories.length &&
      catKey &&
      !plan.categories.includes(String(r[catKey]))
    )
      return false;
    if (
      plan.models.length &&
      modelKey &&
      !plan.models.includes(String(r[modelKey]))
    )
      return false;
    if (
      plan.rounds.length &&
      roundKey &&
      !plan.rounds.includes(String(r[roundKey]))
    )
      return false;
    return true;
  });

  const groupKey =
    plan.group === "分类"
      ? catKey
      : plan.group === "轮次"
        ? roundKey
        : modelKey;
  const groupName = plan.group;
  const textOf = (r) => String(r[plan.textKey] ?? "");
  const charsBy = new Map();
  for (const r of records) {
    const g = String(r[groupKey] ?? "");
    charsBy.set(g, (charsBy.get(g) || 0) + textOf(r).length);
  }

  const rows = [];
  const push = (cat, series, value) =>
    rows.push({
      类别: cat,
      系列: series,
      数值: Math.round(value * 1000) / 1000,
    });

  if (plan.metric === "occurrences") {
    for (const kw of plan.keywords) {
      const byGroup = new Map();
      for (const r of records) {
        const g = String(r[groupKey] ?? "");
        const n = textOf(r).split(kw).length - 1;
        byGroup.set(g, (byGroup.get(g) || 0) + n);
      }
      for (const [g, v] of byGroup) {
        const value = plan.per1k
          ? (v / Math.max(1, charsBy.get(g) || 1)) * 1000
          : v;
        push(kw, g || groupName, value);
      }
    }
  } else if (plan.metric === "sentiment") {
    const cats = [...new Set(records.map((r) => String(r[catKey] ?? "")))];
    for (const c of cats) {
      const byGroup = new Map();
      for (const r of records.filter((x) => String(x[catKey] ?? "") === c)) {
        const g = String(r[groupKey] ?? "");
        const arr = byGroup.get(g) || [];
        arr.push(sentimentOf(textOf(r)));
        byGroup.set(g, arr);
      }
      for (const [g, arr] of byGroup)
        push(
          c || "全部",
          g || groupName,
          arr.reduce((s, v) => s + v, 0) / arr.length,
        );
    }
  } else if (plan.metric === "consistency") {
    const qKey = keys.qKey || columnByName(ds, /提问|问题|prompt|题目/) || null;
    const buckets = new Map();
    for (const r of records) {
      const k = `${r[catKey] ?? ""}\u0001${r[groupKey] ?? ""}\u0001${qKey ? r[qKey] : r[plan.textKey]}`;
      const arr = buckets.get(k) || [];
      arr.push(bigrams(textOf(r)));
      buckets.set(k, arr);
    }
    const agg = new Map();
    for (const [k, sets] of buckets) {
      if (sets.length < 2) continue;
      const [cat, g] = k.split("\u0001");
      let sum = 0,
        n = 0;
      for (let i = 0; i < sets.length; i++)
        for (let j = i + 1; j < sets.length; j++) {
          sum += jaccard(sets[i], sets[j]);
          n++;
        }
      const key = `${cat}\u0001${g}`;
      const cur = agg.get(key) || { sum: 0, n: 0 };
      cur.sum += sum / Math.max(1, n);
      cur.n++;
      agg.set(key, cur);
    }
    for (const [k, v] of agg) {
      const [cat, g] = k.split("\u0001");
      push(cat || "全部", g || groupName, v.sum / v.n);
    }
  } else {
    const byCat = new Map();
    for (const r of records) {
      const c = String(r[catKey] ?? "全部") || "全部";
      const g = String(r[groupKey] ?? "");
      const key = `${c}\u0001${g}`;
      const cur = byCat.get(key) || { sum: 0, n: 0 };
      cur.sum += textOf(r).length;
      cur.n++;
      byCat.set(key, cur);
    }
    for (const [k, v] of byCat) {
      const [c, g] = k.split("\u0001");
      push(c, g || groupName, plan.metric === "chars" ? v.sum / v.n : v.sum);
    }
  }

  const meta = {
    n: records.length,
    chars: records.reduce((s, r) => s + textOf(r).length, 0),
    scope: describePlan(plan),
    groups: [...new Set(rows.map((r) => r.系列))],
    categories: [...new Set(rows.map((r) => r.类别))],
  };
  return { rows, meta };
}

export function describePlan(plan) {
  const bits = [];
  bits.push(
    plan.idRanges.length
      ? `编号 ${plan.idRanges.map((r) => `${r.letter}${String(r.from).padStart(2, "0")}–${r.letter}${String(r.to).padStart(2, "0")}`).join("、")}`
      : plan.categories.length
        ? `分类 ${plan.categories.join("、")}`
        : "全部记录",
  );
  if (plan.categories.length && plan.idRanges.length)
    bits.push(`分类 ${plan.categories.join("、")}`);
  if (plan.models.length) bits.push(`模型 ${plan.models.join("、")}`);
  if (plan.rounds.length) bits.push(`轮次 ${plan.rounds.join("、")}`);
  const metric = {
    occurrences: `关键词出现次数${plan.per1k ? "（每千字）" : ""}`,
    chars: "平均字数",
    charsTotal: "总字数",
    sentiment: "情感得分",
    consistency: "跨轮一致性",
  }[plan.metric];
  bits.push(metric);
  if (plan.keywords.length) bits.push(`词：${plan.keywords.join("、")}`);
  bits.push(`按${plan.group}`);
  bits.push(
    {
      grouped: "分组条形",
      percent: "百分比堆叠",
      radar: "雷达",
      line: "折线",
      table: "三线表",
    }[plan.chart],
  );
  return bits.join("｜");
}

export const EXAMPLES = [
  "统计 V01–V18 和 P07–P12 里「合作」「竞争」的出现次数，按模型分组，画百分比堆叠图",
  "统计 F01–F18 中「合作」「台湾问题」「经贸合作」的出现次数，按模型分组",
  "国家角色和权力关系里「中国」「美国」出现多少次，按模型对比",
  "各分类的情感得分，按模型对比",
  "同一问题三轮回答的一致性，按模型和分类算",
  "V01–V18 每千字里「合作」「竞争」的密度，按模型分组",
];
