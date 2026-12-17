/**
 * Data profiling and analysis recommendations.
 * Everything is computed from the user's imported records; there is no sample data here.
 */

const META = new Set([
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

const clean = (v) => String(v ?? "").trim();
const isNum = (v) =>
  v !== "" &&
  v !== null &&
  v !== undefined &&
  !Array.isArray(v) &&
  Number.isFinite(Number(v));
const hasValue = (v) =>
  v !== "" && v !== null && v !== undefined && !(Array.isArray(v) && !v.length);
const LABELS = {
  title: "标题",
  journal: "期刊",
  year: "年份",
  authors: "作者",
  institutions: "机构",
  keywords: "关键词",
  abstract: "摘要",
  text: "正文",
  source: "来源",
  account: "账号",
  category: "类别",
  sentimentLabel: "情感",
  reposts: "转发",
  comments: "评论",
  likes: "点赞",
  publishedAt: "发布时间",
  doi: "DOI",
  region: "地区",
  tags: "标签",
};
const labelOf = (key) => LABELS[key] || key;

export function profileDataset(ds) {
  const records = ds?.records || [];
  const columns = Object.keys(records[0] || {}).filter((c) => {
    if (c.startsWith("_") || ["id", "importedAt", "demo"].includes(c))
      return false;
    if (c === "title" && (ds?.kind === "table" || ds?.kind === "survey"))
      return false;
    if (!records.some((r) => hasValue(r[c]))) return false;
    if (
      ["reposts", "comments", "likes"].includes(c) &&
      records.every((r) => !Number(r[c]))
    )
      return false;
    if (c === "sentimentLabel" && ds?.kind !== "platform") return false;
    return true;
  });
  const cols = columns.map((key) => {
    const values = records
      .map((r) => r[key])
      .filter((v) => v !== undefined && v !== null && clean(v) !== "");
    const numeric = values.filter(isNum).length;
    const years = values.filter((v) => /^(19|20)\d{2}$/.test(clean(v)));
    const dates = values.filter((v) =>
      /^(19|20)\d{2}([-/.]\d{1,2}){0,2}$/.test(clean(v)),
    );
    const long = values.filter((v) => clean(v).length >= 50).length;
    const unique = new Set(values.map((v) => clean(v))).size;
    const type =
      values.length && dates.length / values.length >= 0.8
        ? "time"
        : values.length && numeric / values.length >= 0.8
          ? "num"
          : long / Math.max(1, values.length) >= 0.4
            ? "text"
            : "dim";
    return {
      key,
      label: labelOf(key),
      type,
      values: values.length,
      unique,
      sample: clean(values[0]).slice(0, 60),
    };
  });
  const numerics = cols.filter(
    (c) =>
      c.type === "num" &&
      c.unique > 3 &&
      c.values >= Math.max(2, records.length * 0.5),
  );
  const dims = cols.filter((c) => c.type === "dim" && c.unique >= 2);
  const time = cols.find(
    (c) =>
      /^(year|年份|年度|时间|日期|date)$/i.test(c.key) || c.type === "time",
  );
  const textCols = cols.filter((c) => c.type === "text");
  const scaleCols = numerics.filter((c) => {
    const vals = records.map((r) => Number(r[c.key])).filter(Number.isFinite);
    return vals.length >= 2 && vals.every((v) => v >= 1 && v <= 5);
  });
  const group =
    dims
      .slice()
      .sort((a, b) => a.unique - b.unique || b.values - a.values)[0] || null;
  const bibliographic =
    ["title", "journal", "authors", "abstract", "keywords"].filter((k) =>
      columns.includes(k),
    ).length >= 2;
  return {
    records: records.length,
    columns: cols,
    numerics,
    dims,
    time,
    textCols,
    scaleCols,
    group,
    bibliographic,
    kind: ds?.kind || "table",
  };
}

export function profileSummary(ds) {
  const p = profileDataset(ds);
  if (!p.records) return "还没有记录";
  const bits = [`${p.records} 行`, `${p.columns.length} 列`];
  if (p.scaleCols.length >= 2)
    bits.push(`${p.scaleCols.length} 个 1–5 量表题项`);
  else if (p.numerics.length) bits.push(`${p.numerics.length} 个数值列`);
  if (p.dims.length) bits.push(`${p.dims.length} 个分类列`);
  if (p.textCols.length) bits.push(`${p.textCols.length} 个文本列`);
  if (p.time) bits.push(`时间列：${p.time.label}`);
  return bits.join(" · ");
}

function rec(id, type, name, reason, mapping, options = {}, score = 50) {
  return {
    id,
    type,
    name,
    reason,
    mapping: { x: "", y: "", group: "", size: "", label: "", ...mapping },
    options,
    score,
  };
}

const numOrCount = (p) => p.numerics[0]?.key || "__count__";
const countAgg = (p) => (p.numerics[0] ? "mean" : "count");

export function recommendAnalyses(ds) {
  const p = profileDataset(ds);
  if (!p.records || !p.columns.length) return [];
  const recs = [];
  const firstDim = p.group?.key || p.dims[0]?.key || "";
  const time = p.time?.key || "";
  const nums = p.numerics.map((c) => c.key);

  if (p.kind === "survey" || p.scaleCols.length >= 2) {
    const scales = p.scaleCols.map((c) => c.key);
    recs.push(
      rec(
        "likert",
        "likert",
        "Likert 量表分布",
        `${scales.length} 个 1–5 量表题项，适合展示各题项的选择分布与均值`,
        {},
        { topN: 0 },
        98,
      ),
    );
    if (scales.length >= 2)
      recs.push(
        rec(
          "corr",
          "correlation",
          "题项相关矩阵",
          "检查量表题项之间的相关结构，辅助判断维度与信度",
          {},
          { numericFields: scales },
          92,
        ),
      );
    if (p.group && nums.length)
      recs.push(
        rec(
          "errorbar",
          "errorbar",
          "分组均值与误差线",
          `按「${labelOf(p.group.key)}」比较「${labelOf(nums[0])}」的均值与 95% 置信区间`,
          { x: p.group.key, y: nums[0] },
          { topN: 8, aggregate: "mean" },
          88,
        ),
      );
  } else if (p.kind === "platform") {
    const sourceDim =
      p.dims.find((c) => /来源|媒体|平台|账号|source|account/i.test(c.key)) ||
      p.group;
    if (sourceDim)
      recs.push(
        rec(
          "source",
          "hbar",
          "来源 / 账号分布",
          `按「${labelOf(sourceDim.key)}」看内容来源结构`,
          { x: sourceDim.key, y: "__count__" },
          { topN: 12 },
          94,
        ),
      );
    if (nums.length && sourceDim)
      recs.push(
        rec(
          "engage",
          "hbar",
          "互动量对比",
          `按「${labelOf(sourceDim.key)}」比较「${labelOf(nums[0])}」的平均值`,
          { x: sourceDim.key, y: nums[0] },
          { topN: 12, aggregate: "mean", sort: "desc" },
          90,
        ),
      );
    if (time)
      recs.push(
        rec(
          "time",
          "line",
          "时间趋势",
          `按「${labelOf(time)}」看发布量随时间的变化`,
          { x: time, y: "__count__" },
          { topN: 0 },
          88,
        ),
      );
    if ((ds.records || []).some((r) => r.sentimentLabel))
      recs.push(
        rec(
          "sent",
          "bar",
          "情感分布",
          "按情感标签统计正面 / 中性 / 负面比例",
          { x: "sentimentLabel", y: "__count__" },
          { topN: 0 },
          82,
        ),
      );
    recs.push(
      rec(
        "network",
        "network",
        "账号 / 关键词网络",
        "从转发、提及或关键词关系看传播结构",
        {},
        { topN: 26 },
        76,
      ),
    );
  } else if (p.bibliographic || p.kind === "literature") {
    if (time)
      recs.push(
        rec(
          "year",
          "line",
          "年度发表趋势",
          `按「${labelOf(time)}」统计每年的文献数量，判断议题热度变化`,
          { x: time, y: "__count__" },
          { topN: 0 },
          96,
        ),
      );
    if (firstDim)
      recs.push(
        rec(
          "journal",
          "hbar",
          "来源 / 期刊分布",
          `按「${labelOf(firstDim)}」统计记录数量，定位主要来源`,
          { x: firstDim, y: "__count__" },
          { topN: 12, sort: "desc" },
          92,
        ),
      );
    if (p.textCols.length)
      recs.push(
        rec(
          "words",
          "wordcloud",
          "摘要 / 关键词词云",
          "从文本列提取高频词，快速看议题关键词",
          {},
          { topN: 60 },
          86,
        ),
      );
    recs.push(
      rec(
        "network",
        "network",
        "关键词共现网络",
        "把同时出现的关键词连成网络，看议题结构与中心概念",
        {},
        { topN: 26, minPair: 1 },
        84,
      ),
    );
  } else {
    if (p.numerics.length && firstDim) {
      recs.push(
        rec(
          "rank",
          "hbar",
          "分类均值 / 总量排序",
          `按「${labelOf(firstDim)}」比较「${labelOf(p.numerics[0].key)}」`,
          { x: firstDim, y: p.numerics[0].key },
          { topN: 15, aggregate: countAgg(p), sort: "desc" },
          96,
        ),
      );
      recs.push(
        rec(
          "box",
          "box",
          "分组分布箱线图",
          `看「${labelOf(p.numerics[0].key)}」在不同「${labelOf(firstDim)}」下的分布差异`,
          { x: firstDim, y: p.numerics[0].key },
          { topN: 10 },
          88,
        ),
      );
    }
    if (time && p.numerics.length)
      recs.push(
        rec(
          "line",
          "line",
          "时间趋势",
          `按「${labelOf(time)}」看「${labelOf(p.numerics[0].key)}」的变化`,
          { x: time, y: p.numerics[0].key },
          { topN: 0, aggregate: "sum" },
          92,
        ),
      );
    if (p.numerics.length >= 2)
      recs.push(
        rec(
          "scatter",
          "scatter",
          "两变量散点图",
          `看「${labelOf(p.numerics[0].key)}」与「${labelOf(p.numerics[1].key)}」的关系`,
          { x: p.numerics[0].key, y: p.numerics[1].key },
          { topN: 0 },
          90,
        ),
      );
    if (!p.numerics.length && firstDim)
      recs.push(
        rec(
          "count",
          "bar",
          "分类计数",
          `统计「${labelOf(firstDim)}」各类别的记录数`,
          { x: firstDim, y: "__count__" },
          { topN: 0 },
          92,
        ),
      );
    if (firstDim)
      recs.push(
        rec(
          "table",
          "table",
          "三线表",
          "把当前分类与数值整理成论文可用的三线表",
          { x: firstDim, y: numOrCount(p) },
          { topN: 20 },
          78,
        ),
      );
    else if (p.numerics.length)
      recs.push(
        rec(
          "table",
          "table",
          "数据概览三线表",
          "当前数据以数值列为主，先用三线表核对样本量、均值与缺失",
          { x: "", y: p.numerics[0].key },
          { topN: 20 },
          86,
        ),
      );
  }

  const seen = new Set();
  return recs
    .filter((r) => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

export function smartMapping(ds, type) {
  const p = profileDataset(ds);
  const dim = p.group?.key || p.dims[0]?.key || "";
  const num = p.numerics[0]?.key || "";
  const num2 = p.numerics[1]?.key || num;
  const time = p.time?.key || dim;
  const base = { x: "", y: "", group: "", size: "", label: "" };
  switch (type) {
    case "line":
    case "area":
    case "river":
    case "calendar":
      return { ...base, x: time || dim, y: num || "__count__" };
    case "scatter":
      return { ...base, x: num, y: num2 };
    case "bubble":
      return { ...base, x: num, y: num2, size: p.numerics[2]?.key || num };
    case "box":
    case "violin":
    case "swarm":
    case "ridge":
    case "errorbar":
    case "significance":
      return { ...base, x: dim, y: num };
    case "heatmap":
    case "crossHeat":
    case "frameMatrix":
      return {
        ...base,
        x: dim,
        group:
          p.dims[1]?.key || (p.time && p.time.key !== dim ? p.time.key : ""),
      };
    case "pie":
    case "treemap":
    case "sunburst":
    case "funnel":
    case "waterfall":
      return { ...base, x: dim, y: num || "__count__" };
    case "table":
      return { ...base, x: dim, y: num || "__count__" };
    case "likert":
      return base;
    case "wordcloud":
    case "zipf":
    case "network":
    case "burst":
    case "strategic":
      return base;
    default:
      return { ...base, x: dim, y: num || "__count__" };
  }
}
