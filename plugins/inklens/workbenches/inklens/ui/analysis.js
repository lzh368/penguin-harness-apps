/**
 * Text analysis engine — Chinese segmentation, frequencies, TF-IDF, LDA, burst detection,
 * sentiment, clustering, projection and network metrics. Everything runs locally.
 */

/* ---------------- normalisation ---------------- */
const T2S = (() => {
  const pairs =
    "與与學学傳传體体網网絡络數数據据資资訊讯應应論论報报導导記记編编輯辑內内時时間间關关係系認认識识語语號号義义會会現现別别權权規规則则臺台戶户參参動动達达憶忆敘叙話话轉转發发評评點点讚赞圖图視视頻频統统創创術术倫伦責责監监業业場场費费檔档閱阅獻献樣样變变設设檢检驗验顯显迴回歸归計计來来趨趋勢势熱热議议輿舆眾众聽听養养聞闻紙纸廣广電电態态產产隱隐風风險险機机實实虛虚級级革革構构場场緒绪極极薦荐審审釋释偽伪國国際际準准覺觉範范夢梦愛爱鄉乡親亲頭头長长開开閉闭師师麗丽華华龍龙鳳凤濤涛曉晓靜静偉伟軍军東东車车馬马門门陽阳雲云飛飞聲声讀读寫写書书筆笔畫画樂乐藝艺戲戏劇剧詩诗詞词譯译辭辞鑑鉴賞赏歡欢慶庆節节燈灯紅红綠绿藍蓝黃黄銀银鐵铁鉛铅銅铜錢钱銷销賣卖買买價价質质貨货購购輪轮轉转輸输適适選选遺遗鄉乡鄰邻醫医藥药農农漁渔獵猎蟲虫鳥鸟魚鱼獸兽";
  const m = {};
  for (let i = 0; i < pairs.length; i += 2) m[pairs[i]] = pairs[i + 1];
  return m;
})();

export function toSimplified(s) {
  let out = "";
  for (const ch of s) out += T2S[ch] || ch;
  return out;
}

export function normalizeText(s) {
  return toSimplified(String(s || ""))
    .replace(/\u3000/g, " ")
    .replace(/[\u00a0\u200b-\u200f]/g, "")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[＃#]\S+/g, " ")
    .replace(/@\S+/g, " ");
}

const DEFAULT_STOPWORDS = `的 了 和 与 及 或 而 在 是 也 都 就 被 把 让 对 从 到 由 于 为 以 之 其 此 这 那 有 无 不 很 更 最 还 又 即 则 并 且 但 却 若 如 所 者 等 上 下 中 前 后 内 外 间 时 年 月 日 一 二 三 四 五 六 七 八 九 十 个 种 些 多 少 大 小 高 低 新 我 你 他 她 它 我们 你们 他们 她们 自己 什么 怎么 为什么 如何 可以 能够 应该 需要 可能 已经 正在 通过 关于 对于 由于 根据 按照 以及 但是 因此 所以 如果 虽然 然而 并且 或者 一个 一种 一些 这些 那些 这个 那个 这样 那样 其中 以上 以下 方面 情况 问题 研究 分析 本文 文章 作者 认为 指出 提出 发现 表明 显示 给出 进行 具有 存在 成为 作为 属于 包括 涉及 影响 关系 作用 意义 价值 内容 过程 结果 数据 方法 理论 视角 层面 维度 路径 机制 逻辑 实践 现实 发展 变化 出现 提高 促进 推动 加强 实现 构建 形成 产生 导致 需要 应当 必须 主要 重要 关键 核心 基本 具体 不同 相关 有效 明显 一般 往往 通常 同时 此外 首先 其次 最后 例如 比如 一方面 另一方面 不仅 而且 无论 尽管 即使 因为 所以 于是 因而 从而 以便 以免 除了 之外 之间 之中 之后 之前 以来 目前 当前 近年来 中国 我国 社会 国家 the of and to in a is for on that with as by from this be are at or an it its not but we you they he she his her their our has have had was were been which who whom whose what when where why how all any each more most other some such no nor only own same so than too very can will just don should now`;
export const STOPWORDS = new Set(
  DEFAULT_STOPWORDS.split(/\s+/).filter(Boolean),
);

export const DEFAULT_SYNONYMS = [
  ["生成式人工智能", "生成式AI", "AIGC", "生成式 AI"],
  ["人工智能", "AI"],
  ["算法推荐", "推荐算法"],
  ["国际传播", "对外传播"],
  ["社交媒体", "社会化媒体"],
  ["短视频", "短视频平台"],
];

const NOUN_SUFFIX =
  /(性|化|主义|系统|机制|模式|效应|理论|模型|关系|影响|研究|分析|话语|框架|算法|平台|用户|受众|舆论|新闻|内容|数据|技术|治理|伦理|政策|传播|媒介|媒体|文化|社会|网络|信息|认知|情感|叙事|符号|实践|空间|时间|产业|市场|制度|组织|群体|身份|记忆|权力|资本|劳动|价值|规范|风险|危机|信任|素养|教育|健康|环境|城市|乡村|国家|国际|全球|数字|智能|虚拟|平台化|商品化|制度化|媒介化|可视化|计算|量化|质化)$/;

/* ---------------- segmentation ---------------- */
let segmenter = null;
try {
  segmenter = new Intl.Segmenter("zh", { granularity: "word" });
} catch {
  segmenter = null;
}

function englishLemma(w) {
  const irregular = {
    children: "child",
    people: "person",
    media: "medium",
    analyses: "analysis",
    data: "data",
    women: "woman",
    men: "man",
    studies: "study",
    policies: "policy",
    crises: "crisis",
    news: "news",
  };
  if (irregular[w]) return irregular[w];
  if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + "y";
  if (/(ses|xes|zes|ches|shes)$/.test(w)) return w.slice(0, -2);
  if (/s$/.test(w) && !/ss$/.test(w) && w.length > 3) return w.slice(0, -1);
  if (/ing$/.test(w) && w.length > 5) return w.slice(0, -3);
  if (/ed$/.test(w) && w.length > 4) return w.slice(0, -2);
  return w;
}

function isCJK(token) {
  return /[\u3400-\u9fff]/.test(token);
}

export function tokenize(text, options = {}) {
  const {
    stopwords = STOPWORDS,
    customTerms = [],
    minLen = 2,
    nounsOnly = false,
    keepEnglish = true,
    keepNumbers = false,
    synonymMap = null,
    lower = true,
  } = options;
  let src = normalizeText(text);
  const counts = new Map();
  const bump = (w, n = 1) => {
    if (!w) return;
    counts.set(w, (counts.get(w) || 0) + n);
  };

  // custom dictionary: lift terms out before segmentation, count occurrences, then restore
  const customHits = [];
  const sortedTerms = [...customTerms]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  for (const term of sortedTerms) {
    const t = normalizeText(term);
    if (!t) continue;
    const re = new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");
    const hits = src.match(re);
    if (hits) {
      customHits.push([t, hits.length]);
      src = src.replace(re, " ");
    }
  }

  const raw = [];
  if (segmenter) {
    for (const seg of segmenter.segment(src)) {
      if (!seg.isWordLike) continue;
      raw.push(seg.segment);
    }
  } else {
    const parts = src.split(/[^\u3400-\u9fffa-zA-Z0-9]+/);
    for (const p of parts) {
      if (!p) continue;
      if (isCJK(p)) {
        if (p.length <= 2) raw.push(p);
        else for (let i = 0; i < p.length - 1; i++) raw.push(p.slice(i, i + 2));
      } else raw.push(p);
    }
  }

  for (let w of raw) {
    w = w.trim();
    if (!w) continue;
    if (/^[\d.]+$/.test(w)) {
      if (!keepNumbers) continue;
    }
    if (isCJK(w)) {
      if (w.length < minLen) continue;
    } else {
      if (!keepEnglish) continue;
      if (w.length < 2) continue;
      w = lower ? w.toLowerCase() : w;
      w = englishLemma(w);
    }
    if (stopwords.has(w)) continue;
    if (nounsOnly && isCJK(w) && !NOUN_SUFFIX.test(w) && w.length < 4) continue;
    bump(w);
  }
  for (const [t, n] of customHits) bump(t, n);

  if (synonymMap) {
    for (const [canonical, variants] of synonymMap) {
      let total = counts.get(canonical) || 0;
      for (const v of variants) {
        if (v === canonical) continue;
        total += counts.get(v) || 0;
        counts.delete(v);
      }
      if (total) counts.set(canonical, total);
    }
  }
  return counts;
}

export function corpusTokens(records, options = {}) {
  const synonymMap = options.synonyms
    ? new Map(DEFAULT_SYNONYMS.map((g) => [g[0], g]))
    : null;
  return records.map((r) => {
    const text = [r.title, r.abstract, r.keywords?.join(" "), r.text]
      .filter(Boolean)
      .join("。");
    const counts = tokenize(text, { ...options, synonymMap });
    return {
      record: r,
      counts,
      tokens: [...counts.entries()].flatMap(([w, n]) => Array(n).fill(w)),
    };
  });
}

/* ---------------- frequency / tf-idf ---------------- */
export function wordFrequency(docs, limit = 80) {
  const freq = new Map();
  const df = new Map();
  let total = 0;
  for (const d of docs) {
    for (const [w, n] of d.counts) {
      freq.set(w, (freq.get(w) || 0) + n);
      total += n;
    }
    for (const w of d.counts.keys()) df.set(w, (df.get(w) || 0) + 1);
  }
  const rows = [...freq.entries()]
    .map(([w, n]) => ({
      word: w,
      freq: n,
      share: total ? n / total : 0,
      df: df.get(w) || 0,
      idf: Math.log(docs.length / ((df.get(w) || 1) + 1)) + 1,
    }))
    .sort((a, b) => b.freq - a.freq);
  return { rows: rows.slice(0, limit), all: rows, total };
}

export function tfidf(docs, topTerms = 60) {
  const { all } = wordFrequency(docs, Infinity);
  const vocab = all.slice(0, topTerms).map((r) => r.word);
  const idf = new Map(all.map((r) => [r.word, r.idf]));
  return vocab.map((w) => ({
    word: w,
    scores: docs.map((d) => {
      const n = d.counts.get(w) || 0;
      const len = [...d.counts.values()].reduce((s, v) => s + v, 0) || 1;
      return (n / len) * (idf.get(w) || 1);
    }),
  }));
}

/* ---------------- co-occurrence ---------------- */
export function cooccurrence(docs, limit = 24, minPair = 2) {
  const freq = new Map();
  docs.forEach((d) => {
    for (const [w, n] of d.counts) freq.set(w, (freq.get(w) || 0) + n);
  });
  const top = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map((e) => e[0]);
  const index = new Map(top.map((w, i) => [w, i]));
  const matrix = top.map(() => top.map(() => 0));
  const pairs = new Map();
  docs.forEach((d) => {
    const present = top.filter((w) => d.counts.has(w));
    for (let i = 0; i < present.length; i++)
      for (let j = i + 1; j < present.length; j++) {
        const a = index.get(present[i]),
          b = index.get(present[j]);
        matrix[a][b]++;
        matrix[b][a]++;
        const key = a < b ? `${a}|${b}` : `${b}|${a}`;
        pairs.set(key, (pairs.get(key) || 0) + 1);
      }
  });
  const links = [...pairs.entries()]
    .filter(([, v]) => v >= minPair)
    .map(([k, v]) => {
      const [a, b] = k.split("|").map(Number);
      return { source: top[a], target: top[b], value: v };
    });
  return { terms: top, matrix, links, pairs };
}

/* ---------------- LDA ---------------- */
export function lda(
  docs,
  { topics = 6, iterations = 120, alpha = 0.1, beta = 0.01, seed = 7 } = {},
) {
  const docsTokens = docs
    .map((d) => d.tokens.filter((t) => t.length > 1))
    .filter((d) => d.length > 2);
  if (docsTokens.length < 3)
    return { error: "语料不足，至少需要 3 篇有效文本" };
  const vocab = new Map();
  docsTokens.flat().forEach((w) => {
    if (!vocab.has(w)) vocab.set(w, vocab.size);
  });
  if (vocab.size < topics * 2) return { error: "词表过小，无法形成稳定主题" };
  const V = vocab.size,
    D = docsTokens.length,
    K = Math.min(topics, Math.max(2, Math.floor(D / 3)));
  let rng = seed >>> 0;
  const rand = () => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return rng / 4294967296;
  };
  const nzw = Array.from({ length: K }, () => new Float64Array(V));
  const ndk = Array.from({ length: D }, () => new Float64Array(K));
  const nk = new Float64Array(K);
  const words = [];
  const docIdx = [];
  const z = [];
  docsTokens.forEach((tokens, d) => {
    tokens.forEach((t) => {
      const w = vocab.get(t);
      const k = Math.floor(rand() * K);
      words.push(w);
      docIdx.push(d);
      z.push(k);
      nzw[k][w]++;
      ndk[d][k]++;
      nk[k]++;
    });
  });
  const N = words.length;
  for (let it = 0; it < iterations; it++) {
    for (let i = 0; i < N; i++) {
      const w = words[i],
        d = docIdx[i],
        kOld = z[i];
      nzw[kOld][w]--;
      ndk[d][kOld]--;
      nk[kOld]--;
      const probs = new Float64Array(K);
      let total = 0;
      for (let k = 0; k < K; k++) {
        const p =
          ((ndk[d][k] + alpha) / (nk[k] + alpha * K)) *
          ((nzw[k][w] + beta) / (nk[k] + beta * V));
        probs[k] = p;
        total += p;
      }
      let r = rand() * total,
        kNew = K - 1;
      for (let k = 0; k < K; k++) {
        r -= probs[k];
        if (r <= 0) {
          kNew = k;
          break;
        }
      }
      z[i] = kNew;
      nzw[kNew][w]++;
      ndk[d][kNew]++;
      nk[kNew]++;
    }
  }
  const invVocab = [...vocab.keys()];
  const topicTerms = nzw.map((row, k) => {
    const total = [...row].reduce((s, v) => s + v, 0) + beta * V;
    return [...row]
      .map((v, w) => ({ word: invVocab[w], p: (v + beta) / total }))
      .sort((a, b) => b.p - a.p)
      .slice(0, 12);
  });
  const docTopic = ndk.map((row) => {
    const total = [...row].reduce((s, v) => s + v, 0) + alpha * K;
    return [...row].map((v) => (v + alpha) / total);
  });
  return {
    topics: topicTerms.map((terms, k) => ({
      id: k,
      terms,
      name: terms
        .slice(0, 3)
        .map((t) => t.word)
        .join(" · "),
      weight: [...ndk].reduce((s, row) => s + row[k], 0) / N,
    })),
    docTopic,
    vocabSize: V,
    tokens: N,
  };
}

/* ---------------- burst ---------------- */
export function burstTerms(docs, limit = 18, timeKey = "year") {
  const years = [];
  const perYear = new Map();
  docs.forEach((d) => {
    const y = Number(d.record[timeKey]);
    if (!y) return;
    if (!perYear.has(y)) perYear.set(y, new Map());
    years.push(y);
    const m = perYear.get(y);
    for (const [w, n] of d.counts) m.set(w, (m.get(w) || 0) + n);
  });
  const ys = [...new Set(years)].sort((a, b) => a - b);
  if (ys.length < 3)
    return {
      years: ys,
      rows: [],
      slot: timeKey === "year" ? "年份" : timeKey,
      note: `少于 3 个${timeKey === "year" ? "年份" : timeKey}切片，突现词检测不适用`,
    };
  const recent = ys.slice(-2);
  const rows = [];
  const freq = new Map();
  docs.forEach((d) => {
    for (const [w, n] of d.counts) freq.set(w, (freq.get(w) || 0) + n);
  });
  for (const [w, total] of freq) {
    if (total < 4) continue;
    const series = ys.map((y) => perYear.get(y)?.get(w) || 0);
    const overall = total / docs.length;
    const recentCount = recent.reduce(
      (s, y) => s + (perYear.get(y)?.get(w) || 0),
      0,
    );
    const recentRate =
      recentCount /
      Math.max(
        1,
        docs.filter((d) => recent.includes(Number(d.record[timeKey]))).length,
      );
    const burst = recentRate / Math.max(overall, 1e-9);
    if (burst > 1.15)
      rows.push({
        word: w,
        total,
        series,
        burst,
        peakYear: ys[series.indexOf(Math.max(...series))],
      });
  }
  rows.sort((a, b) => b.burst - a.burst);
  return {
    years: ys,
    slot: timeKey === "year" ? "年份" : timeKey,
    rows: rows.slice(0, limit),
  };
}

/* ---------------- sentiment ---------------- */
const POS =
  "支持 赞同 认可 信任 希望 提升 改善 创新 突破 成功 有效 积极 正面 优质 公平 透明 负责 可靠 便利 高效 温暖 感动 鼓舞 进步 发展 活力 机遇 优势 合作 共赢 开放 包容 理性 建设性 合理 稳定 安全 保障 尊重 理解 共识 团结 正义 真实 准确 清晰 有力 丰富 繁荣 幸福 满意 喜爱 点赞 优秀 精彩 出色 信心 期待 乐观 友好 和谐 公益 关怀 保护 共享 普惠 赋能 便利 自由 平等 信任 诚信 责任 担当 透明 规范 有序 可持续 韧性 恢复 增长 受益 获得 成功 胜利 欢迎 称赞 表扬 推荐 肯定 促进 推动 提升 增强 优化 完善 保障 维护 支持 鼓励 帮助 改善 进步 文明 理性 平和 温暖 善良 美好 希望 未来";
const NEG =
  "反对 质疑 批评 抵制 担忧 焦虑 恐惧 愤怒 失望 悲观 失败 无效 负面 消极 不公 腐败 欺骗 虚假 谣言 误导 歧视 偏见 排斥 冲突 对立 极化 撕裂 暴力 攻击 谩骂 侮辱 伤害 危险 风险 危机 失控 混乱 崩溃 衰退 下滑 损失 损害 侵犯 泄露 滥用 垄断 剥削 压迫 不信任 怀疑 不满 抱怨 抗议 争议 矛盾 问题 困境 障碍 限制 封锁 审查 操控 操纵 算法黑箱 不透明 不负责任 不可靠 不便 低效 冷漠 麻木 无聊 糟糕 恶劣 严重 恶化 加剧 蔓延 泛滥 污染 浪费 浪费 崩溃 灾难 悲剧 痛苦 压力 疲惫 内卷 躺平 无奈 失望 绝望 脆弱 动荡 不确定 不安全 不公平 不合理 不透明 不规范 失序 失灵 失真 失误 失败 停滞 萎缩 亏损 下降 减少 削弱 破坏 阻碍 妨碍 干扰 误导 欺骗 造假 抄袭 侵权 违规 违法 犯罪 诈骗 网暴 霸凌 仇恨 极端 激进 煽动 恐慌 危机 风险 隐患 威胁 挑战 困局 僵局 死结 恶性 循环";
const POS_SET = new Set(POS.split(/\s+/));
const NEG_SET = new Set(NEG.split(/\s+/));
const NEGATORS = new Set([
  "不",
  "没",
  "没有",
  "未",
  "无",
  "非",
  "并非",
  "不是",
  "难以",
  "缺乏",
  "避免",
]);
const INTENSIFIERS = new Set([
  "非常",
  "十分",
  "极其",
  "特别",
  "尤其",
  "格外",
  "更加",
  "越来越",
  "极度",
  "严重",
]);

export function sentiment(text, options = {}) {
  const counts = tokenize(text, {
    minLen: 1,
    stopwords: new Set(),
    keepEnglish: false,
    ...options,
  });
  const raw = String(text || "");
  let score = 0,
    pos = 0,
    neg = 0;
  const hits = [];
  for (const [w, n] of counts) {
    if (POS_SET.has(w)) {
      score += n;
      pos += n;
      hits.push([w, 1]);
    }
    if (NEG_SET.has(w)) {
      score -= n;
      neg += n;
      hits.push([w, -1]);
    }
  }
  for (const w of POS_SET)
    if (w.length > 1 && raw.includes(w) && !counts.has(w)) {
      score += 1;
      pos++;
      hits.push([w, 1]);
    }
  for (const w of NEG_SET)
    if (w.length > 1 && raw.includes(w) && !counts.has(w)) {
      score -= 1;
      neg++;
      hits.push([w, -1]);
    }
  // negation window: look at two characters before a hit
  let adjusted = score;
  for (const [w, dir] of hits) {
    const at = raw.indexOf(w);
    if (at > 0) {
      const before = raw.slice(Math.max(0, at - 3), at);
      if ([...NEGATORS].some((n) => before.includes(n))) adjusted -= dir * 2;
    }
  }
  const len = Math.max(8, raw.length / 30);
  const norm = adjusted / Math.sqrt(len);
  const label = norm > 0.35 ? "正面" : norm < -0.35 ? "负面" : "中性";
  return {
    score: adjusted,
    pos,
    neg,
    norm: Number(norm.toFixed(3)),
    label,
    hits: hits.slice(0, 12),
  };
}

/* ---------------- clustering / projection ---------------- */
export function distanceMatrix(docs, terms = 40) {
  const { all } = wordFrequency(docs, Infinity);
  const vocab = all.slice(0, terms).map((r) => r.word);
  const vectors = docs.map((d) => {
    const len =
      Math.sqrt([...d.counts.values()].reduce((s, v) => s + v * v, 0)) || 1;
    return vocab.map((w) => (d.counts.get(w) || 0) / len);
  });
  return { vocab, vectors };
}

export function hierarchical(docs, terms = 30) {
  const { vocab, vectors } = distanceMatrix(docs, terms);
  const n = vectors.length;
  if (n < 3) return { error: "样本不足" };
  const dist = (a, b) => {
    let d = 0;
    for (let i = 0; i < a.length; i++) d += (a[i] - b[i]) ** 2;
    return Math.sqrt(d);
  };
  let clusters = vectors.map((v, i) => ({
    id: i,
    members: [i],
    vec: v,
    label: docs[i].record.title?.slice(0, 12) || `文本${i + 1}`,
    height: 0,
  }));
  const merges = [];
  while (clusters.length > 1) {
    let best = null;
    for (let i = 0; i < clusters.length; i++)
      for (let j = i + 1; j < clusters.length; j++) {
        // average linkage
        let s = 0,
          c = 0;
        for (const a of clusters[i].members)
          for (const b of clusters[j].members) {
            s += dist(vectors[a], vectors[b]);
            c++;
          }
        const d = s / c;
        if (!best || d < best.d) best = { i, j, d };
      }
    const A = clusters[best.i],
      B = clusters[best.j];
    const vec = A.vec.map(
      (v, k) =>
        (v * A.members.length + B.vec[k] * B.members.length) /
        (A.members.length + B.members.length),
    );
    const merged = {
      id: n + merges.length,
      members: [...A.members, ...B.members],
      vec,
      label: "",
      height: best.d,
    };
    merges.push({
      a: A.id,
      b: B.id,
      height: best.d,
      size: merged.members.length,
    });
    clusters = clusters
      .filter((_, k) => k !== best.i && k !== best.j)
      .concat(merged);
  }
  return {
    leaves: docs.map((d, i) => ({
      id: i,
      label: (d.record.title || "").slice(0, 16),
    })),
    merges,
    vocab,
  };
}

export function pcaProjection(docs, terms = 40) {
  const { vectors } = distanceMatrix(docs, terms);
  const n = vectors.length;
  if (n < 3) return { error: "样本不足" };
  const dim = vectors[0].length;
  const center = Array.from(
    { length: dim },
    (_, j) => vectors.reduce((s, v) => s + v[j], 0) / n,
  );
  const X = vectors.map((v) => v.map((x, j) => x - center[j]));
  const power = (M) => {
    let v = Array.from({ length: dim }, (_, i) => Math.sin(i + 1));
    for (let it = 0; it < 80; it++) {
      const next = Array(dim).fill(0);
      X.forEach((row) => {
        const dot = row.reduce((s, x, i) => s + x * v[i], 0);
        for (let i = 0; i < dim; i++) next[i] += dot * row[i];
      });
      const norm = Math.sqrt(next.reduce((s, x) => s + x * x, 0)) || 1;
      v = next.map((x) => x / norm);
    }
    return v;
  };
  const pc1 = power(X);
  const proj1 = X.map((row) => row.reduce((s, x, i) => s + x * pc1[i], 0));
  const X2 = X.map((row, k) => row.map((x, i) => x - proj1[k] * pc1[i]));
  const X2backup = X2;
  let pc2 = Array.from({ length: dim }, (_, i) => Math.cos(i + 1));
  for (let it = 0; it < 80; it++) {
    const next = Array(dim).fill(0);
    X2backup.forEach((row) => {
      const dot = row.reduce((s, x, i) => s + x * pc2[i], 0);
      for (let i = 0; i < dim; i++) next[i] += dot * row[i];
    });
    const norm = Math.sqrt(next.reduce((s, x) => s + x * x, 0)) || 1;
    pc2 = next.map((x) => x / norm);
  }
  const proj2 = X2backup.map((row) =>
    row.reduce((s, x, i) => s + x * pc2[i], 0),
  );
  const totalVar =
    X.reduce((s, row) => s + row.reduce((a, x) => a + x * x, 0), 0) || 1;
  const v1 = proj1.reduce((s, x) => s + x * x, 0) / totalVar;
  const v2 = proj2.reduce((s, x) => s + x * x, 0) / totalVar;
  return {
    points: docs.map((d, i) => ({
      x: proj1[i],
      y: proj2[i],
      record: d.record,
    })),
    explained: [v1, v2],
  };
}

/* ---------------- network ---------------- */
export function centrality(nodes, links) {
  const adj = new Map(nodes.map((n) => [n.id, []]));
  const undirected = new Map(nodes.map((n) => [n.id, new Set()]));
  for (const l of links) {
    if (adj.has(l.source) && adj.has(l.target)) {
      adj.get(l.source).push(l.target);
      adj.get(l.target).push(l.source);
      undirected.get(l.source).add(l.target);
      undirected.get(l.target).add(l.source);
    }
  }
  // Brandes betweenness (unweighted)
  const bc = new Map(nodes.map((n) => [n.id, 0]));
  for (const s of nodes) {
    const S = [],
      P = new Map(nodes.map((n) => [n.id, []]));
    const sigma = new Map(nodes.map((n) => [n.id, 0])),
      d = new Map(nodes.map((n) => [n.id, -1]));
    sigma.set(s.id, 1);
    d.set(s.id, 0);
    const Q = [s.id];
    while (Q.length) {
      const v = Q.shift();
      S.push(v);
      for (const w of undirected.get(v)) {
        if (d.get(w) < 0) {
          d.set(w, d.get(v) + 1);
          Q.push(w);
        }
        if (d.get(w) === d.get(v) + 1) {
          sigma.set(w, sigma.get(w) + sigma.get(v));
          P.get(w).push(v);
        }
      }
    }
    const delta = new Map(nodes.map((n) => [n.id, 0]));
    while (S.length) {
      const w = S.pop();
      for (const v of P.get(w))
        delta.set(
          v,
          delta.get(v) + (sigma.get(v) / sigma.get(w)) * (1 + delta.get(w)),
        );
      if (w !== s.id) bc.set(w, bc.get(w) + delta.get(w));
    }
  }
  const n = nodes.length;
  const norm = ((n - 1) * (n - 2)) / 2 || 1;
  // label propagation communities
  const label = new Map(nodes.map((n) => [n.id, n.id]));
  for (let it = 0; it < 25; it++) {
    let changed = false;
    for (const node of nodes) {
      const counts = new Map();
      for (const w of undirected.get(node.id))
        counts.set(label.get(w), (counts.get(label.get(w)) || 0) + 1);
      if (counts.size) {
        const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
        if (best !== label.get(node.id)) {
          label.set(node.id, best);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  const communities = [...new Set(label.values())];
  const communityIds = new Map(communities.map((c, i) => [c, i]));
  return {
    metrics: nodes
      .map((node) => {
        const deg = undirected.get(node.id).size;
        return {
          id: node.id,
          degree: deg,
          betweenness: bc.get(node.id) / norm,
          community: communityIds.get(label.get(node.id)),
          weighted: links
            .filter((l) => l.source === node.id || l.target === node.id)
            .reduce((s, l) => s + l.value, 0),
        };
      })
      .sort((a, b) => b.degree - a.degree),
    communities: communities.length,
    labels: new Map(
      nodes.map((n) => [n.id, communityIds.get(label.get(n.id))]),
    ),
  };
}

export function networkFrom(records, kind, options = {}) {
  const nodes = new Map();
  const links = new Map();
  const addNode = (id, extra = {}) => {
    if (!nodes.has(id)) nodes.set(id, { id, value: 0, ...extra });
    nodes.get(id).value++;
  };
  const addLink = (a, b, w = 1) => {
    if (!a || !b || a === b) return;
    const key = a < b ? `${a}||${b}` : `${b}||${a}`;
    links.set(key, (links.get(key) || 0) + w);
  };
  if (kind === "keyword") {
    const { links: coLinks, terms } = cooccurrence(
      records.map((r) => ({
        record: r,
        counts: new Map((r.keywords || []).map((k) => [k, 1])),
        tokens: [],
      })),
      options.limit || 28,
      options.minPair || 1,
    );
    terms.forEach((t) => addNode(t));
    coLinks.forEach((l) => addLink(l.source, l.target, l.value));
  } else if (kind === "author") {
    records.forEach((r) => {
      const authors = (r.authors || []).filter(Boolean);
      authors.forEach((a) => addNode(a));
      for (let i = 0; i < authors.length; i++)
        for (let j = i + 1; j < authors.length; j++)
          addLink(authors[i], authors[j]);
    });
  } else if (kind === "account") {
    records.forEach((r) => {
      const account = r.account || r.source;
      if (!account) return;
      addNode(account, { group: r.source });
      (r.keywords || []).slice(0, 3).forEach((k) => {
        addNode(k, { kind: "keyword" });
        addLink(account, k);
      });
    });
  } else if (kind === "bipartite") {
    records.forEach((r) => {
      if (!r.account || !r.source) return;
      addNode(`账号 · ${r.account}`, { part: 0 });
      addNode(`平台 · ${r.source}`, { part: 1 });
      addLink(`账号 · ${r.account}`, `平台 · ${r.source}`);
    });
  } else if (kind === "cooccurrence-text") {
    const docs = records.map((r) => {
      const counts = tokenize(
        [r.title, r.abstract, r.text].filter(Boolean).join("。"),
        { minLen: 2 },
      );
      return {
        record: r,
        counts,
        tokens: [...counts.entries()].flatMap(([w, n]) => Array(n).fill(w)),
      };
    });
    const co = cooccurrence(docs, options.limit || 28, options.minPair || 2);
    co.terms.forEach((t) => addNode(t));
    co.links.forEach((l) => addLink(l.source, l.target, l.value));
  }
  const nodeList = [...nodes.values()].map((n) => ({
    ...n,
    value: n.value || 1,
  }));
  const linkList = [...links.entries()]
    .map(([k, v]) => {
      const [source, target] = k.split("||");
      return { source, target, value: v };
    })
    .filter((l) => nodes.has(l.source) && nodes.has(l.target));
  if (!nodeList.length)
    return { nodes: [], links: [], metrics: [], communities: 0 };
  const c = centrality(nodeList, linkList);
  const metrics = c.metrics.map((m) => ({ ...m, label: m.id }));
  return {
    nodes: nodeList,
    links: linkList,
    metrics,
    communities: c.communities,
  };
}

/* ---------------- keyword / topic helpers ---------------- */
export function keywordsOf(records) {
  const freq = new Map();
  records.forEach((r) =>
    (r.keywords || []).forEach((k) => {
      const key = String(k).trim();
      if (key) freq.set(key, (freq.get(key) || 0) + 1);
    }),
  );
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([word, count]) => ({ word, count }));
}

export function topicRiver(docs, ldaResult, years) {
  if (ldaResult.error) return { years, series: [] };
  return {
    years,
    series: ldaResult.topics.map((t, k) => ({
      name: t.name,
      values: years.map((y) => {
        const idx = docs
          .map((d, i) => (d.record.year === y ? i : -1))
          .filter((i) => i >= 0);
        if (!idx.length) return 0;
        return (
          idx.reduce((s, i) => s + ldaResult.docTopic[i][k], 0) / idx.length
        );
      }),
    })),
  };
}

export function likertDistribution(rows, columns) {
  return columns.map((c) => {
    const dist = {};
    rows.forEach((r) => {
      const v = Number(r[c]);
      if (Number.isFinite(v)) dist[v] = (dist[v] || 0) + 1;
    });
    return {
      name: c,
      dist,
      mean: (() => {
        const vals = rows.map((r) => Number(r[c])).filter(Number.isFinite);
        return vals.length ? mean(vals) : NaN;
      })(),
    };
  });
}
function mean(a) {
  return a.reduce((s, v) => s + v, 0) / (a.length || 1);
}
