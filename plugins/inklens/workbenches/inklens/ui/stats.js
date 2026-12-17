/** Statistics used by InkLens — all local, no service call. */

/* ---------- missing values ---------- */
/**
 * Whether a cell holds no answer: absent, null, an empty or whitespace-only string, or an empty
 * list. A missing cell is left out of every statistic; it is never read as 0.
 */
export function isMissing(v) {
  return (
    v === null ||
    v === undefined ||
    (typeof v === "string" && v.trim() === "") ||
    (Array.isArray(v) && !v.length)
  );
}

/** A cell's numeric value, or NaN when it is missing or not a number. */
export function toNumber(v) {
  if (isMissing(v) || Array.isArray(v)) return NaN;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

/** The numeric values of one column across records, missing and non-numeric cells left out. */
export function columnValues(records, key) {
  return records.map((r) => toNumber(r[key])).filter(Number.isFinite);
}

/**
 * A metric's values per group. A record whose group or metric is missing is left out and counted
 * in `missing`; groups keep the order they first appear in.
 */
export function groupValues(records, groupKey, metricKey) {
  const groups = new Map();
  let missing = 0;
  for (const r of records) {
    const v = toNumber(r[metricKey]);
    if (isMissing(r[groupKey]) || !Number.isFinite(v)) {
      missing++;
      continue;
    }
    const g = String(r[groupKey]).trim();
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(v);
  }
  return { groups, missing };
}

/** The most categories a cross-tab takes on either side before it asks the user to filter. */
export const CROSS_TAB_LIMIT = 30;

/**
 * Count a cross-tab of two categorical columns over every category that occurs. A record whose
 * row or column value is missing is left out and counted in `missing`. When either side has more
 * than `limit` categories the matrix is not built and `tooMany` says how many each side has.
 */
export function crossTab(records, rowKey, colKey, limit = CROSS_TAB_LIMIT) {
  const valid = records.filter(
    (r) => !isMissing(r[rowKey]) && !isMissing(r[colKey]),
  );
  const missing = records.length - valid.length;
  const rowVals = [...new Set(valid.map((r) => String(r[rowKey]).trim()))];
  const colVals = [...new Set(valid.map((r) => String(r[colKey]).trim()))];
  if (rowVals.length > limit || colVals.length > limit)
    return {
      rowVals,
      colVals,
      matrix: null,
      n: valid.length,
      missing,
      tooMany: { rows: rowVals.length, cols: colVals.length, limit },
    };
  const rowIndex = new Map(rowVals.map((v, i) => [v, i]));
  const colIndex = new Map(colVals.map((v, i) => [v, i]));
  const matrix = rowVals.map(() => colVals.map(() => 0));
  for (const r of valid)
    matrix[rowIndex.get(String(r[rowKey]).trim())][
      colIndex.get(String(r[colKey]).trim())
    ]++;
  return { rowVals, colVals, matrix, n: valid.length, missing, tooMany: null };
}

export function mean(a) {
  if (!a.length) return NaN;
  return a.reduce((s, v) => s + v, 0) / a.length;
}
export function variance(a, sample = true) {
  if (a.length < 2) return NaN;
  const m = mean(a);
  return (
    a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - (sample ? 1 : 0))
  );
}
export function sd(a, sample = true) {
  return Math.sqrt(variance(a, sample));
}
export function quantile(a, q) {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos),
    hi = Math.ceil(pos);
  return lo === hi ? s[lo] : s[lo] + (s[hi] - s[lo]) * (pos - lo);
}
export function median(a) {
  return quantile(a, 0.5);
}
export function sum(a) {
  return a.reduce((s, v) => s + v, 0);
}
export function round(x, d = 2) {
  if (!Number.isFinite(x)) return "—";
  return Number(x.toFixed(d));
}

/* ---------- distributions ---------- */
const LANCZOS = [
  676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012,
  9.9843695780195716e-6, 1.5056327351493116e-7,
];

export function logGamma(z) {
  if (z < 0.5)
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let x = 0.99999999999980993;
  for (let i = 0; i < LANCZOS.length; i++) x += LANCZOS[i] / (z + i + 1);
  const t = z + LANCZOS.length - 0.5;
  return (
    0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x)
  );
}
function betacf(a, b, x) {
  const MAX = 200,
    EPS = 3e-12,
    FPMIN = 1e-300;
  let qab = a + b,
    qap = a + 1,
    qam = a - 1;
  let c = 1,
    d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAX; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}
export function incompleteBeta(a, b, x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) -
      logGamma(a) -
      logGamma(b) +
      a * Math.log(x) +
      b * Math.log(1 - x),
  );
  if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a;
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}
function lowerGamma(s, x) {
  if (x <= 0) return 0;
  if (x < s + 1) {
    // series
    let ap = s,
      sum = 1 / s,
      del = sum;
    for (let n = 1; n < 300; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-14) break;
    }
    return sum * Math.exp(-x + s * Math.log(x) - logGamma(s));
  }
  // continued fraction for upper
  let b = x + 1 - s,
    c = 1e300,
    d = 1 / b,
    h = d;
  for (let i = 1; i < 300; i++) {
    const an = -i * (i - s);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return Math.exp(-x + s * Math.log(x) - logGamma(s)) * h;
}
export function gammaP(a, x) {
  if (x <= 0) return 0;
  return lowerGamma(a, x) / Math.exp(logGamma(a));
}
export function chiSquareP(x, df) {
  return 1 - gammaP(df / 2, x / 2);
}
export function fP(F, df1, df2) {
  if (!Number.isFinite(F) || F <= 0) return 1;
  return incompleteBeta(df2 / 2, df1 / 2, df2 / (df2 + df1 * F));
}
export function tP(t, df) {
  return incompleteBeta(df / 2, 0.5, df / (df + t * t));
}
export function normalP(z) {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}
export function erf(x) {
  const s = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
      t *
      Math.exp(-x * x);
  return s * y;
}
export function tQuantile(p, df) {
  // bisection on tP
  let lo = 0,
    hi = 20;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (tP(mid, df) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/* ---------- tests ---------- */
export function chiSquareTest(matrix) {
  const rows = matrix.length,
    cols = matrix[0]?.length || 0;
  const rowTot = matrix.map((r) => sum(r));
  const colTot = Array.from({ length: cols }, (_, j) =>
    sum(matrix.map((r) => r[j])),
  );
  const total = sum(rowTot);
  if (!total || rows < 2 || cols < 2)
    return { error: "需要至少 2×2 且非空的交叉表" };
  let chi2 = 0,
    low = 0;
  const expected = matrix.map((r, i) =>
    r.map((v, j) => {
      const e = (rowTot[i] * colTot[j]) / total;
      if (e < 5) low++;
      return e;
    }),
  );
  matrix.forEach((r, i) =>
    r.forEach((v, j) => {
      const e = expected[i][j];
      if (e > 0) chi2 += (v - e) ** 2 / e;
    }),
  );
  const df = (rows - 1) * (cols - 1);
  const p = chiSquareP(chi2, df);
  const v = Math.sqrt(chi2 / (total * Math.min(rows - 1, cols - 1)));
  return {
    chi2,
    df,
    p,
    cramersV: v,
    total,
    expected,
    lowCells: low,
    warning: low
      ? `${low} 个格子的期望频数 < 5，建议合并类别或使用精确检验`
      : "",
  };
}

export function tTest(a, b) {
  const n1 = a.length,
    n2 = b.length;
  if (n1 < 2 || n2 < 2) return { error: "每组至少需要 2 个观测" };
  const m1 = mean(a),
    m2 = mean(b),
    v1 = variance(a),
    v2 = variance(b);
  const se = Math.sqrt(v1 / n1 + v2 / n2);
  const t = (m1 - m2) / se;
  const df =
    (v1 / n1 + v2 / n2) ** 2 /
    ((v1 / n1) ** 2 / (n1 - 1) + (v2 / n2) ** 2 / (n2 - 1));
  const p = tP(t, df);
  const sp = Math.sqrt(((n1 - 1) * v1 + (n2 - 1) * v2) / (n1 + n2 - 2));
  const d = (m1 - m2) / sp;
  const crit = tQuantile(0.975, df);
  return {
    t,
    df,
    p,
    mean1: m1,
    mean2: m2,
    diff: m1 - m2,
    ci: [m1 - m2 - crit * se, m1 - m2 + crit * se],
    cohenD: d,
    n1,
    n2,
  };
}

export function anova(groups) {
  const valid = groups.filter((g) => g.values.length > 1);
  if (valid.length < 2) return { error: "至少需要两组、每组 2 个观测" };
  const all = valid.flatMap((g) => g.values);
  const grand = mean(all);
  let ssb = 0,
    ssw = 0;
  valid.forEach((g) => {
    ssb += g.values.length * (mean(g.values) - grand) ** 2;
    ssw += g.values.reduce((s, v) => s + (v - mean(g.values)) ** 2, 0);
  });
  const df1 = valid.length - 1,
    df2 = all.length - valid.length;
  const F = ssb / df1 / (ssw / df2);
  return {
    F,
    df1,
    df2,
    p: fP(F, df1, df2),
    eta2: ssb / (ssb + ssw),
    groups: valid.map((g) => ({
      name: g.name,
      n: g.values.length,
      mean: mean(g.values),
      sd: sd(g.values),
    })),
  };
}

/**
 * Pearson r over the positions where both x and y hold a number (pairwise deletion): x[i] and
 * y[i] are one respondent's answers, NaN where one is missing.
 */
export function pearson(xIn, yIn) {
  const x = [],
    y = [];
  for (let i = 0; i < Math.min(xIn.length, yIn.length); i++)
    if (Number.isFinite(xIn[i]) && Number.isFinite(yIn[i])) {
      x.push(xIn[i]);
      y.push(yIn[i]);
    }
  const n = x.length;
  if (n < 3) return { r: NaN, p: NaN, n };
  const mx = mean(x),
    my = mean(y);
  let sxy = 0,
    sxx = 0,
    syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  const r = sxy / Math.sqrt(sxx * syy);
  const t = r * Math.sqrt((n - 2) / (1 - r * r));
  return { r, p: tP(t, n - 2), n };
}

/** columns: [{ name, values }], values aligned by respondent with NaN where a cell is missing. */
export function correlationMatrix(columns) {
  const names = columns.map((c) => c.name);
  const cells = columns.map((a) =>
    columns.map((b) => pearson(a.values, b.values)),
  );
  return {
    names,
    matrix: cells.map((row) => row.map((c) => c.r)),
    p: cells.map((row) => row.map((c) => c.p)),
    n: cells.map((row) => row.map((c) => c.n)),
  };
}

function invert(m) {
  const n = m.length;
  const a = m.map((r, i) => [
    ...r,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++)
      if (Math.abs(a[k][i]) > Math.abs(a[p][i])) p = k;
    if (Math.abs(a[p][i]) < 1e-12) return null;
    [a[i], a[p]] = [a[p], a[i]];
    const piv = a[i][i];
    for (let j = i; j < 2 * n; j++) a[i][j] /= piv;
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const f = a[k][i];
      for (let j = i; j < 2 * n; j++) a[k][j] -= f * a[i][j];
    }
  }
  return a.map((r) => r.slice(n));
}

export function regression(y, xs, names) {
  const n = y.length;
  if (n < xs.length + 2) return { error: "样本量不足" };
  const X = y.map((_, i) => [1, ...xs.map((x) => x[i])]);
  const p = X[0].length;
  const XtX = Array.from({ length: p }, (_, i) =>
    Array.from({ length: p }, (_, j) => sum(X.map((r) => r[i] * r[j]))),
  );
  const inv = invert(XtX);
  if (!inv) return { error: "自变量存在完全共线性，无法估计" };
  const Xty = Array.from({ length: p }, (_, i) =>
    sum(X.map((r, k) => r[i] * y[k])),
  );
  const beta = inv.map((row) => sum(row.map((v, j) => v * Xty[j])));
  const fitted = X.map((r) => sum(r.map((v, j) => v * beta[j])));
  const resid = y.map((v, i) => v - fitted[i]);
  const sse = sum(resid.map((r) => r * r));
  const ybar = mean(y);
  const sst = sum(y.map((v) => (v - ybar) ** 2));
  const df = n - p;
  const mse = sse / df;
  const se = beta.map((_, j) => Math.sqrt(mse * inv[j][j]));
  const t = beta.map((b, j) => b / se[j]);
  const pv = t.map((tv, j) => tP(tv, df));
  const vif = [];
  for (let j = 1; j < p; j++) {
    const others = xs.filter((_, k) => k !== j - 1).map((v, k) => v);
    if (!others.length) {
      vif.push(1);
      continue;
    }
    const r2 = regression(xs[j - 1], others, []).r2 || 0;
    vif.push(1 / (1 - r2));
  }
  return {
    coefficients: [
      { name: "（常量）", b: beta[0], se: se[0], t: t[0], p: pv[0] },
      ...beta.slice(1).map((b, j) => ({
        name: names[j] || `X${j + 1}`,
        b,
        se: se[j + 1],
        t: t[j + 1],
        p: pv[j + 1],
      })),
    ],
    r2: 1 - sse / sst,
    adjR2: 1 - ((1 - 1 + sse / sst) * (n - 1)) / df,
    n,
    df,
    vif: [1, ...vif],
    rmse: Math.sqrt(mse),
  };
}

export function cronbach(items) {
  const k = items.length;
  if (k < 2) return { alpha: NaN };
  const total = items[0].map((_, i) => sum(items.map((it) => it[i])));
  const varSum = sum(items.map((it) => variance(it)));
  const varTotal = variance(total);
  return { alpha: (k / (k - 1)) * (1 - varSum / varTotal), k };
}

/**
 * Cronbach's α over the records that answered every item (listwise deletion); `n` is how many
 * records that is.
 */
export function cronbachRecords(records, keys) {
  const complete = records.filter((r) =>
    keys.every((k) => Number.isFinite(toNumber(r[k]))),
  );
  if (keys.length < 2 || complete.length < 3)
    return { alpha: NaN, k: keys.length, n: complete.length };
  return {
    ...cronbach(keys.map((k) => complete.map((r) => toNumber(r[k])))),
    n: complete.length,
  };
}

/**
 * The records with a number in every one of `keys` (listwise deletion), as aligned columns:
 * what a regression needs.
 */
export function completeCases(records, keys) {
  const rows = records.filter((r) =>
    keys.every((k) => Number.isFinite(toNumber(r[k]))),
  );
  return keys.map((k) => rows.map((r) => toNumber(r[k])));
}

/* ---------- reliability ---------- */
function pairAgree(a, b) {
  return a === b ? 1 : 0;
}

/** units: [{ coders: [value|null, ...] }] — values are category labels. */
export function krippendorffNominal(units) {
  const clean = units
    .map((u) =>
      u.coders.filter((v) => v !== null && v !== undefined && v !== ""),
    )
    .filter((v) => v.length >= 2);
  const pairs = clean.reduce((s, v) => s + (v.length * (v.length - 1)) / 2, 0);
  if (!pairs) return { alpha: NaN, units: 0, pairs: 0 };
  let doSum = 0;
  clean.forEach((v) => {
    const counts = {};
    v.forEach((c) => {
      counts[c] = (counts[c] || 0) + 1;
    });
    let disagree = 0;
    Object.values(counts).forEach((c) => {
      disagree += (c * (c - 1)) / 2;
    });
    doSum += (v.length * (v.length - 1)) / 2 - disagree;
  });
  const all = clean.flat();
  const N = all.length;
  const n = {};
  all.forEach((c) => {
    n[c] = (n[c] || 0) + 1;
  });
  let agreePairs = 0;
  Object.values(n).forEach((c) => {
    agreePairs += (c * (c - 1)) / 2;
  });
  const de = 1 - agreePairs / ((N * (N - 1)) / 2);
  const dObs = doSum / pairs;
  return {
    alpha: de === 0 ? 1 : 1 - dObs / de,
    units: clean.length,
    pairs,
    do: dObs,
    de,
  };
}

export function krippendorffOrdinal(units) {
  const clean = units
    .map((u) =>
      u.coders.filter((v) => v !== null && v !== undefined && v !== ""),
    )
    .filter((v) => v.length >= 2);
  const all = clean.flat();
  const values = [...new Set(all)];
  if (values.length < 2)
    return { alpha: values.length ? 1 : NaN, units: clean.length };
  const idx = new Map(values.map((v, i) => [v, i]));
  const K = values.length;
  const counts = new Array(K).fill(0);
  all.forEach((v) => counts[idx.get(v)]++);
  const N = all.length;
  // cumulative counts for delta
  const cum = [];
  let acc = 0;
  for (let i = 0; i < K; i++) {
    acc += counts[i];
    cum.push(acc);
  }
  const delta = (c, k) => {
    const lo = Math.min(c, k),
      hi = Math.max(c, k);
    // ordered distance: codings between c and k inclusive, minus half of both endpoints
    const between = cum[hi] - (lo > 0 ? cum[lo - 1] : 0);
    return (between - (counts[lo] + counts[hi]) / 2) ** 2;
  };
  let doSum = 0,
    pairs = 0;
  clean.forEach((u) => {
    const vs = u.filter((v) => v !== null && v !== undefined && v !== "");
    pairs += (vs.length * (vs.length - 1)) / 2;
    for (let i = 0; i < vs.length; i++)
      for (let j = i + 1; j < vs.length; j++)
        doSum += delta(idx.get(vs[i]), idx.get(vs[j]));
  });
  let deSum = 0;
  for (let i = 0; i < K; i++)
    for (let j = 0; j < K; j++)
      if (i !== j) deSum += counts[i] * counts[j] * delta(i, j);
  const dObs = pairs ? doSum / pairs : NaN;
  const dExp = N > 1 ? deSum / (N * (N - 1)) : NaN;
  return {
    alpha: dExp === 0 ? 1 : 1 - dObs / dExp,
    units: clean.length,
    do: dObs,
    de: dExp,
  };
}

export function holsti(a, b) {
  const n = Math.min(a.length, b.length);
  let agree = 0;
  for (let i = 0; i < n; i++) agree += pairAgree(a[i], b[i]);
  return { holsti: n ? (2 * agree) / (a.length + b.length) : NaN, agree, n };
}

export function pStars(p) {
  if (!Number.isFinite(p)) return "";
  if (p < 0.001) return "***";
  if (p < 0.01) return "**";
  if (p < 0.05) return "*";
  return "ns";
}
