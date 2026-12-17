/** Import parsers: CNKI RefWorks/EndNote/RIS/BibTeX, CSV/TSV, XLSX and text-based PDF. */
import { toSimplified } from "./analysis.js";

/* ---------------- CSV ---------------- */
export function parseDelimited(text, delimiter = ",") {
  const rows = [];
  let row = [],
    cell = "",
    quote = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quote = false;
      } else cell += ch;
    } else if (ch === '"') quote = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch === "\r") {
      /* skip */
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export function detectDelimiter(text) {
  const line = text.split(/\r?\n/).find((l) => l.trim()) || "";
  const counts = [",", "\t", ";", "|"].map((d) => [
    d,
    (line.match(new RegExp(`\\${d}`, "g")) || []).length,
  ]);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ",";
}

function uniqueColumns(headers) {
  const seen = new Map();
  return headers.map((c, i) => {
    const base = String(c || `列${i + 1}`).trim() || `列${i + 1}`;
    const n = seen.get(base) || 0;
    seen.set(base, n + 1);
    return n ? `${base}（${n + 1}）` : base;
  });
}

function rowsToTable(rows, meta) {
  const clean = rows.filter((r) =>
    r.some((c) => String(c ?? "").trim() !== ""),
  );
  if (clean.length < 2) return null;
  const filled = (r) => r.filter((c) => String(c ?? "").trim() !== "").length;
  /* 表格上方常有一行通栏标题（「表 5.1 …（单位：次）」），有时还跟着「（一）…」这种小标题：
     开头这些只有一格有字的行都跳过，第一行填了两格以上的才是真表头。 */
  let head = 0;
  while (
    head < clean.length - 1 &&
    filled(clean[head]) <= 1 &&
    clean.slice(head + 1).some((r) => filled(r) > filled(clean[head]))
  )
    head++;
  const title =
    head > 0
      ? clean
          .slice(0, head)
          .map((r) =>
            String(r.find((c) => String(c ?? "").trim() !== "") ?? "").trim(),
          )
          .filter(Boolean)
          .join(" ")
      : "";
  const columns = uniqueColumns(clean[head]);
  const data = clean
    .slice(head + 1)
    .map((r) => {
      const obj = {};
      columns.forEach((c, i) => {
        obj[c] = (r[i] ?? "").trim();
      });
      return obj;
    })
    .filter((o) => Object.values(o).some((v) => v !== ""))
    /* 表尾「注：…」与分段标号「（二）…」这类只有一格的脚注/分隔行不算数据行 */
    .filter((o) => {
      const values = Object.values(o).filter((v) => v !== "");
      if (values.length > 1 || columns.length < 3) return true;
      const text = String(values[0] || "");
      return (
        !/^(注|备注|说明|数据来源|资料来源)[：:]?/.test(text) &&
        !/^[（(][一二三四五六七八九十\d]+[）)]/.test(text)
      );
    });
  if (!data.length) return null;
  return {
    kind: "table",
    columns,
    rows: data,
    ...(title ? { title } : {}),
    ...meta,
  };
}

export function tableFromRows(rows, fileName) {
  if (rows.length < 2) throw new Error("文件只有一行，无法识别表头");
  return rowsToTable(rows, { fileName });
}

/** 一行里 ≥3 格全是文字（没有数字）且不像数据行：多半是同一张表的第二段表头（如「（二）共现关系明细」）。 */
function looksLikeHeader(row) {
  const cells = row.filter((c) => String(c ?? "").trim() !== "");
  if (cells.length < 3) return false;
  return cells.every(
    (c) => !Number.isFinite(Number(String(c).replace(/[,，\s]/g, ""))),
  );
}

/** 一个工作表按「分段表头」切成 1–n 张表；标题行（只有一格）会被当作表名后缀。 */
export function tablesFromSheet(sheetName, rows, fileName) {
  if (!rows || rows.length < 2) return [];
  const clean = rows.filter((r) =>
    r.some((c) => String(c ?? "").trim() !== ""),
  );
  if (clean.length < 2) return [];
  /* 先在数据行中间找分段表头，再按段切 */
  const labelLike = (r) => {
    const cells = r.filter((c) => String(c ?? "").trim() !== "");
    return (
      cells.length === 1 &&
      /^[（(][一二三四五六七八九十\d]+[）)]/.test(String(cells[0]).trim())
    );
  };
  const cuts = [];
  const numericLike = (v) =>
    Number.isFinite(Number(String(v ?? "").replace(/[,，%％\s]/g, "")));
  let seenData = false;
  for (let i = 1; i < clean.length - 1; i++) {
    const prev = clean[i - 1];
    const prevCells = prev.filter((c) => String(c ?? "").trim() !== "");
    /* 已经出现过真正的数据行，后面再冒出表头才算分段；开头的标题行前面不会再切 */
    if (prevCells.length >= 2 && prevCells.some(numericLike)) seenData = true;
    if (!seenData || !looksLikeHeader(clean[i])) continue;
    /* 上一行是数据行（≥2 格）或「（二）…」这种小标题，才算下一段开始 */
    if (prevCells.length >= 2 || labelLike(prev)) cuts.push(i);
  }
  const parts = [];
  let start = 0;
  for (const c of cuts.concat([clean.length])) {
    parts.push(clean.slice(start, c));
    start = c;
  }
  const tables = [];
  parts.forEach((part, i) => {
    /* 分段表头的上一行若是「（二）共现关系明细」这种只有一格的标号，就拿它当这一段的名字 */
    const before =
      i > 0
        ? clean
            .slice(
              0,
              parts.slice(0, i).reduce((n, p) => n + p.length, 0),
            )
            .slice(-1)[0]
        : null;
    const label = before
      ? String(before.find((c) => String(c ?? "").trim() !== "") ?? "").trim()
      : "";
    const name =
      label && label.length <= 24 ? `${sheetName} · ${label}` : sheetName;
    const t = rowsToTable(part, { fileName, sheetName: name });
    if (t) tables.push(t);
  });
  return tables;
}

/** One worksheet → one table; null when the sheet has no header or no data rows. */
export function tableFromSheet(sheetName, rows, fileName) {
  const tables = tablesFromSheet(sheetName, rows, fileName);
  return tables[0] || null;
}

/* ---------------- XLSX ---------------- */
async function inflate(bytes, raw) {
  if (raw) {
    try {
      return new Uint8Array(
        await new Response(
          new Blob([bytes])
            .stream()
            .pipeThrough(new DecompressionStream("deflate-raw")),
        ).arrayBuffer(),
      );
    } catch {
      return bytes;
    }
  }
  try {
    return new Uint8Array(
      await new Response(
        new Blob([bytes])
          .stream()
          .pipeThrough(new DecompressionStream("deflate")),
      ).arrayBuffer(),
    );
  } catch {
    try {
      return new Uint8Array(
        await new Response(
          new Blob([bytes])
            .stream()
            .pipeThrough(new DecompressionStream("deflate-raw")),
        ).arrayBuffer(),
      );
    } catch {
      return bytes;
    }
  }
}

async function unzip(buffer) {
  const dv = new DataView(buffer);
  const u8 = new Uint8Array(buffer);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("不是有效的 XLSX（ZIP）文件");
  const count = dv.getUint16(eocd + 10, true);
  let offset = dv.getUint32(eocd + 16, true);
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (dv.getUint32(offset, true) !== 0x02014b50) break;
    const method = dv.getUint16(offset + 10, true);
    const compSize = dv.getUint32(offset + 20, true);
    const nameLen = dv.getUint16(offset + 28, true);
    const extraLen = dv.getUint16(offset + 30, true);
    const commentLen = dv.getUint16(offset + 32, true);
    const localOffset = dv.getUint32(offset + 42, true);
    const name = new TextDecoder("utf-8").decode(
      u8.subarray(offset + 46, offset + 46 + nameLen),
    );
    const lNameLen = dv.getUint16(localOffset + 26, true);
    const lExtra = dv.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + lNameLen + lExtra;
    const compressed = u8.slice(start, start + compSize);
    entries.set(name, { method, bytes: compressed });
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

/* Excel / WPS 会把中文写成数字实体（&#20851;）而不是原字符，这里先解数字实体再解命名实体，
   否则整张表的列名与取值都会变成「&#20851;&#38190;」这样的乱码。 */
function xmlText(xml) {
  return xml
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, d) => {
      const n = Number(d);
      try {
        return String.fromCodePoint(n);
      } catch {
        return "";
      }
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => {
      try {
        return String.fromCodePoint(parseInt(h, 16));
      } catch {
        return "";
      }
    })
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

async function sheetRowsFromXml(xml, shared) {
  const rows = [];
  for (const rm of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = [];
    for (const cm of rm[1].matchAll(/<c([^>]*)>([\s\S]*?)<\/c>/g)) {
      const attrs = cm[1];
      const ref = (attrs.match(/r="([A-Z]+)(\d+)"/) || [])[1];
      const type = (attrs.match(/t="([^"]+)"/) || [])[1];
      const inner = cm[2];
      let value = "";
      if (type === "s") {
        const v = (inner.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        value = shared[Number(v)] ?? "";
      } else if (type === "inlineStr") {
        value = [...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)]
          .map((t) => xmlText(t[1]))
          .join("");
      } else {
        const v = (inner.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        value = v !== undefined ? xmlText(v) : "";
      }
      const col = ref
        ? ref.split("").reduce((s, ch) => s * 26 + (ch.charCodeAt(0) - 64), 0) -
          1
        : cells.length;
      cells[col] = value;
    }
    if (cells.some((c) => c !== undefined && c !== ""))
      rows.push(Array.from(cells, (c) => c ?? ""));
  }
  return rows;
}

async function readXlsxSheets(buffer) {
  const entries = await unzip(buffer);
  const sharedEntry = entries.get("xl/sharedStrings.xml");
  let shared = [];
  if (sharedEntry) {
    const stream = new Uint8Array(
      await inflate(sharedEntry.bytes, sharedEntry.method === 8),
    );
    const xml = new TextDecoder("utf-8").decode(stream);
    shared = [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
      [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)]
        .map((t) => xmlText(t[1]))
        .join(""),
    );
  }

  /* Sheet names and order come from workbook.xml + its rels; fall back to file order. */
  const order = [];
  const nameById = new Map();
  try {
    const wbEntry = entries.get("xl/workbook.xml");
    const relEntry = entries.get("xl/_rels/workbook.xml.rels");
    if (wbEntry && relEntry) {
      const wbXml = new TextDecoder("utf-8").decode(
        new Uint8Array(await inflate(wbEntry.bytes, wbEntry.method === 8)),
      );
      const relXml = new TextDecoder("utf-8").decode(
        new Uint8Array(await inflate(relEntry.bytes, relEntry.method === 8)),
      );
      const rels = new Map();
      /* 属性顺序各家不同（Excel 写 Target 在前、WPS 写 Id 在前），按属性名取值而不是按顺序匹配 */
      const attr = (tag, name) => {
        const m = tag.match(new RegExp(`\\b${name}="([^"]*)"`));
        return m ? m[1] : "";
      };
      for (const m of relXml.matchAll(/<Relationship\b[^>]*>/g)) {
        const target0 = attr(m[0], "Target");
        if (!target0) continue;
        let target = target0.replace(/^\//, "");
        if (!target.startsWith("xl/"))
          target = "xl/" + target.replace(/^xl\//, "");
        rels.set(attr(m[0], "Id"), target);
      }
      for (const m of wbXml.matchAll(/<sheet\b[^>]*>/g)) {
        const rid = attr(m[0], "r:id");
        const target = rels.get(rid);
        const name = attr(m[0], "name");
        if (target && name) {
          nameById.set(target, name);
          order.push(target);
        }
      }
    }
  } catch {
    /* fall back to raw sheet order */
  }

  const sheetFiles = [...entries.keys()].filter((n) =>
    /^xl\/worksheets\/sheet\d+\.xml$/.test(n),
  );
  sheetFiles.sort(
    (a, b) =>
      Number(a.match(/sheet(\d+)\.xml/)[1]) -
      Number(b.match(/sheet(\d+)\.xml/)[1]),
  );
  if (!sheetFiles.length) throw new Error("XLSX 中没有工作表");
  const ordered = [
    ...order.filter((f) => entries.has(f)),
    ...sheetFiles.filter((f) => !order.includes(f)),
  ];
  const sheets = [];
  for (const [i, file] of ordered.entries()) {
    const entry = entries.get(file);
    const xml = new TextDecoder("utf-8").decode(
      new Uint8Array(await inflate(entry.bytes, entry.method === 8)),
    );
    const rows = await sheetRowsFromXml(xml, shared);
    if (!rows.length) continue;
    sheets.push({ name: nameById.get(file) || `Sheet${i + 1}`, rows });
  }
  return sheets;
}

/* ---------------- reference formats ---------------- */
function splitRecords(text) {
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function refFromFields(fields) {
  const get = (...keys) => {
    for (const k of keys) {
      if (fields[k] && fields[k].trim()) return fields[k].trim();
    }
    return "";
  };
  const all = (...keys) => {
    const out = [];
    keys.forEach((k) => {
      const v = fields[k];
      if (!v) return;
      if (Array.isArray(v)) out.push(...v);
      else out.push(...String(v).split(/\s*[;；]\s*/));
    });
    return out.filter(Boolean);
  };
  const title = get("T1", "TI", "title", "题名", "标题");
  if (!title) return null;
  return {
    id: `r_${Math.random().toString(36).slice(2, 10)}`,
    title,
    authors: all("A1", "AU", "author", "作者")
      .flatMap((a) => a.split(/\s+and\s+|，|,/))
      .map((s) => s.trim())
      .filter(Boolean),
    institutions: all("AD", "affiliation", "机构", "单位"),
    journal: get("JF", "JO", "T2", "JA", "journal", "刊名", "期刊", "来源"),
    year: (get("YR", "PY", "DA", "year", "年", "年份").match(/\d{4}/) || [
      "",
    ])[0],
    keywords: all("K1", "KW", "keyword", "关键词", "关键字")
      .flatMap((k) => k.split(/[，,；;]/))
      .map((s) => s.trim())
      .filter(Boolean),
    abstract: get("AB", "N2", "abstract", "摘要", "X"),
    references: get("LK", "references", "参考文献"),
    doi: get("DO", "DOI", "doi"),
    volume: get("VO", "VL", "volume"),
    issue: get("IS", "issue"),
    pages: get("SP", "OP", "pages"),
    type: get("RT", "TY", "type"),
    source: "",
    text: "",
    tags: [],
  };
}

export function parseRefWorks(text) {
  return splitRecords(text)
    .map((rec) => {
      const fields = {};
      rec.split(/\r?\n/).forEach((line) => {
        const m =
          line.match(/^([A-Z][A-Z0-9])\s+(.*)$/) ||
          line.match(/^%([A-Z0-9])\s+(.*)$/) ||
          line.match(/^(.+?):\s*(.*)$/);
        if (!m) return;
        const key = m[1];
        const val = m[2].trim();
        if (fields[key]) fields[key] = [].concat(fields[key], val);
        else fields[key] = val;
      });
      return refFromFields(fields);
    })
    .filter(Boolean);
}

export function parseEndNote(text) {
  return splitRecords(text)
    .map((rec) => {
      const fields = {};
      rec.split(/\r?\n/).forEach((line) => {
        const m = line.match(/^%([A-Z0-9@])\s+(.*)$/);
        if (!m) return;
        const key = m[1] === "@" ? "author" : m[1];
        if (fields[key]) fields[key] = [].concat(fields[key], m[2].trim());
        else fields[key] = m[2].trim();
      });
      return refFromFields(fields);
    })
    .filter(Boolean);
}

export function parseRIS(text) {
  return splitRecords(text)
    .map((rec) => {
      const fields = {};
      rec.split(/\r?\n/).forEach((line) => {
        const m = line.match(/^([A-Z][A-Z0-9])\s{2}-\s?(.*)$/);
        if (!m) return;
        const key = m[1];
        if (fields[key]) fields[key] = [].concat(fields[key], m[2].trim());
        else fields[key] = m[2].trim();
      });
      return refFromFields(fields);
    })
    .filter(Boolean);
}

export function parseBibTeX(text) {
  const records = [];
  const re = /@(\w+)\s*\{([^,]*),([\s\S]*?)\n\}/g;
  let m;
  while ((m = re.exec(text))) {
    const type = m[1].toLowerCase();
    const body = m[3];
    const fields = {};
    const fieldRe =
      /(\w+)\s*=\s*(\{(?:[^{}]|\{[^{}]*\})*\}|"[^"]*"|[^,]+)\s*,?/g;
    let f;
    while ((f = fieldRe.exec(body))) {
      let v = f[2].trim().replace(/^[{"']|[}"']$/g, "");
      v = v.replace(/[{}]/g, "").trim();
      fields[f[1].toLowerCase()] = v;
    }
    const rec = refFromFields({
      T1: fields.title,
      A1: (fields.author || "").split(/\s+and\s+/).join("; "),
      JF: fields.journal || fields.booktitle,
      YR: fields.year,
      K1: fields.keywords,
      AB: fields.abstract,
      DO: fields.doi,
      VO: fields.volume,
      IS: fields.number,
      SP: fields.pages,
      RT: type,
    });
    if (rec) records.push(rec);
  }
  return records;
}

/* ---------------- PDF ---------------- */
function latin1(bytes) {
  let s = "";
  const chunk = 8000;
  for (let i = 0; i < bytes.length; i += chunk)
    s += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return s;
}

export async function parsePDF(buffer) {
  const u8 = new Uint8Array(buffer);
  const raw = latin1(u8);
  const streams = [];
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(raw))) {
    const start = m.index + m[0].length;
    const end = raw.indexOf("endstream", start);
    if (end < 0) break;
    const header = raw.slice(Math.max(0, m.index - 600), m.index);
    const compressed = /\/FlateDecode/.test(header);
    let bytes = u8.subarray(start, end);
    if (compressed) {
      try {
        bytes = new Uint8Array(
          await new Response(
            new Blob([bytes])
              .stream()
              .pipeThrough(new DecompressionStream("deflate")),
          ).arrayBuffer(),
        );
      } catch {
        try {
          bytes = new Uint8Array(
            await new Response(
              new Blob([bytes])
                .stream()
                .pipeThrough(new DecompressionStream("deflate-raw")),
            ).arrayBuffer(),
          );
        } catch {
          bytes = null;
        }
      }
    }
    if (bytes) streams.push(latin1(bytes));
    re.lastIndex = end + 9;
  }
  const textParts = [];
  for (const s of streams) {
    if (!/BT[\s\S]*ET/.test(s)) continue;
    for (const tm of s.matchAll(/BT([\s\S]*?)ET/g)) {
      const block = tm[1];
      for (const op of block.matchAll(
        /\((?:\\.|[^\\()])*\)\s*Tj|\[(?:[^\]]*)\]\s*TJ|\bT\*|\bTd|\bTD/g,
      )) {
        const token = op[0];
        if (/Tj|TJ/.test(token)) {
          const strings = [...token.matchAll(/\(((?:\\.|[^\\()])*)\)/g)].map(
            (sm) => decodePdfString(sm[1]),
          );
          const hex = [...token.matchAll(/<([0-9A-Fa-f]+)>/g)].map((hm) =>
            decodeHex(hm[1]),
          );
          const line = [...strings, ...hex].join("");
          if (line.trim()) textParts.push(line);
        } else textParts.push("\n");
      }
      textParts.push("\n");
    }
  }
  let text = textParts
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const printable = text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "");
  const cjk = (printable.match(/[\u3400-\u9fff]/g) || []).length;
  const warnings = [];
  if (printable.length < 60)
    warnings.push(
      "未能从 PDF 提取到足够文字（可能是扫描件或 CID 字体），请使用可复制文本的 PDF 或先做 OCR。",
    );
  else if (cjk < printable.length * 0.05)
    warnings.push(
      "提取文本的中文字符较少，PDF 可能使用 CID 编码；结果仅供预览，建议用知网导出的 RefWorks 再导入一次。",
    );
  const paragraphs = printable
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const records = [];
  if (!printable)
    return { kind: "records", records: [], fileName: "PDF", warnings };
  records.push({
    id: `r_${Math.random().toString(36).slice(2, 10)}`,
    title: (paragraphs[0] || "PDF 文档").slice(0, 120),
    authors: [],
    institutions: [],
    journal: "",
    year: "",
    keywords: [],
    abstract: "",
    references: "",
    text: printable,
    source: "PDF",
    tags: [],
  });
  return {
    kind: "records",
    records,
    fileName: "PDF",
    warnings,
    rawText: printable,
  };
}

function decodePdfString(s) {
  return s
    .replace(
      /\\([nrtbf()\\])/g,
      (_, c) =>
        ({
          n: "\n",
          r: "\r",
          t: "\t",
          b: "\b",
          f: "\f",
          "(": "(",
          ")": ")",
          "\\": "\\",
        })[c] || c,
    )
    .replace(/\\([0-7]{1,3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)));
}
function decodeHex(h) {
  if (h.length % 4 === 0 && /^(FEFF|FFFE)/i.test(h)) {
    const bytes = h.match(/.{2}/g).map((x) => parseInt(x, 16));
    return new TextDecoder("utf-16be").decode(new Uint8Array(bytes));
  }
  if (h.length % 4 === 0) {
    const bytes = h.match(/.{2}/g).map((x) => parseInt(x, 16));
    const decoded = new TextDecoder("utf-16be").decode(new Uint8Array(bytes));
    if (/[\u3400-\u9fff]/.test(decoded)) return decoded;
  }
  return latin1(new Uint8Array(h.match(/.{2}/g).map((x) => parseInt(x, 16))));
}

/* ---------------- mapping ---------------- */
export const TARGET_FIELDS = [
  { key: "title", label: "标题 / 篇名", required: true },
  { key: "authors", label: "作者", multi: true },
  { key: "institutions", label: "机构 / 单位", multi: true },
  { key: "journal", label: "期刊 / 刊名" },
  { key: "year", label: "年份" },
  { key: "keywords", label: "关键词", multi: true },
  { key: "abstract", label: "摘要" },
  { key: "references", label: "参考文献" },
  { key: "doi", label: "DOI" },
  { key: "text", label: "正文 / 文本" },
  { key: "source", label: "来源媒体 / 平台" },
  { key: "account", label: "账号" },
  { key: "publishedAt", label: "发布时间" },
  { key: "reposts", label: "转发数", num: true },
  { key: "comments", label: "评论数", num: true },
  { key: "likes", label: "点赞数", num: true },
  { key: "category", label: "编码类别" },
  { key: "region", label: "地区 / 省份" },
  { key: "tags", label: "标签", multi: true },
];

const ALIASES = {
  title: ["标题", "篇名", "题名", "题目", "title", "ti", "t1", "文章标题"],
  authors: ["作者", "author", "authors", "au", "a1", "作者姓名"],
  institutions: [
    "机构",
    "单位",
    "作者单位",
    "机构名称",
    "affiliation",
    "organization",
    "ad",
    "institution",
  ],
  journal: [
    "期刊",
    "刊名",
    "期刊名称",
    "来源期刊",
    "journal",
    "jf",
    "jo",
    "t2",
    "来源",
  ],
  year: ["年份", "年", "发表年份", "出版年", "year", "py", "yr", "发表时间"],
  keywords: ["关键词", "关键字", "keyword", "keywords", "kw", "k1"],
  abstract: ["摘要", "abstract", "ab", "n2", "内容摘要"],
  references: ["参考文献", "references", "ref", "lk", "引文"],
  doi: ["doi", "doi号", "数字对象标识"],
  text: ["正文", "文本", "内容", "text", "content", "body"],
  source: [
    "来源媒体",
    "平台",
    "媒体",
    "来源平台",
    "source",
    "platform",
    "channel",
  ],
  account: [
    "账号",
    "用户名",
    "博主",
    "作者账号",
    "account",
    "user",
    "username",
    "昵称",
  ],
  publishedAt: [
    "发布时间",
    "发布日期",
    "日期",
    "publish",
    "publishedat",
    "date",
    "time",
    "时间",
  ],
  reposts: ["转发", "转发数", "分享", "reposts", "shares", "repost"],
  comments: ["评论", "评论数", "comments", "comment"],
  likes: ["点赞", "点赞数", "赞", "likes", "like", "favorites"],
  category: ["编码类别", "类别", "分类", "category", "code", "编码"],
  region: ["地区", "省份", "城市", "region", "province", "city", "地域"],
  tags: ["标签", "tags", "tag", "主题标签"],
};

export function detectDatasetKind(columns = [], rows = []) {
  const names = columns.map((c) =>
    toSimplified(String(c)).toLowerCase().replace(/\s+/g, ""),
  );
  const has = (arr) =>
    arr.some((k) => names.some((n) => n === k || n.includes(k)));
  const values = (col) =>
    rows.map((r) => r[col]).filter((v) => v !== undefined && v !== "");
  const numericShare = (col) => {
    const vs = values(col);
    if (!vs.length) return 0;
    return vs.filter((v) => Number.isFinite(Number(v))).length / vs.length;
  };
  const scaleCount = columns.filter((col) => {
    const vs = values(col);
    return (
      vs.length >= 2 &&
      numericShare(col) >= 0.8 &&
      vs.every((v) => {
        const n = Number(v);
        return n >= 1 && n <= 5;
      })
    );
  }).length;
  const longText = columns.filter((col) =>
    values(col).some((v) => String(v).length >= 60),
  ).length;
  const hasTitle = has(["标题", "篇名", "题名", "title"]);
  const biblio =
    hasTitle &&
    has(["作者", "期刊", "刊名", "关键词", "摘要", "doi", "author"]);
  const platform =
    has(["转发", "评论", "点赞", "账号", "reposts", "comments", "likes"]) ||
    (has(["来源", "平台", "source"]) && has(["发布时间", "发布日期", "日期"]));
  const surveyHeaders = has([
    "问卷",
    "题项",
    "量表",
    "q1",
    "q2",
    "q3",
    "性别",
    "年龄",
    "学历",
  ]);
  if (scaleCount >= 2 || (surveyHeaders && scaleCount >= 1)) return "survey";
  if (platform) return "platform";
  if (biblio) return "literature";
  if (
    longText >= 1 &&
    columns.length <= 8 &&
    (has(["访谈", "转录", "受访", "txt", "文本", "内容"]) ||
      columns.length <= 3)
  )
    return "qualitative";
  return "table";
}

export function detectMapping(columns, kind = "literature") {
  const mapping = {};
  if (kind === "table") return mapping;
  if (kind === "survey") {
    if (columns[0]) mapping[columns[0]] = "title";
    return mapping;
  }
  if (kind === "qualitative") {
    if (columns[0]) mapping[columns[0]] = "title";
    const textCol = columns.find((c) =>
      /正文|文本|内容|转录|transcript/i.test(String(c)),
    );
    if (textCol && textCol !== columns[0]) mapping[textCol] = "text";
    return mapping;
  }
  const used = new Set();
  const isSourceish = (norm) =>
    /来源|媒体|平台|账号|channel|source|platform|account/.test(norm);
  for (const field of TARGET_FIELDS) {
    const aliases = ALIASES[field.key] || [];
    let found = "";
    for (const col of columns) {
      const norm = toSimplified(String(col)).toLowerCase().replace(/\s+/g, "");
      if (used.has(col)) continue;
      // 平台数据里的「来源 / 媒体 / 账号」列属于来源，不要被「期刊」抢走
      if (field.key === "journal" && kind === "platform" && isSourceish(norm))
        continue;
      if (
        norm === field.key.toLowerCase() ||
        aliases.some(
          (a) => norm === a.toLowerCase() || norm.includes(a.toLowerCase()),
        )
      ) {
        found = col;
        break;
      }
      if (field.key === "source" && kind === "platform" && /来源/.test(norm)) {
        found = col;
        break;
      }
    }
    if (found) {
      mapping[found] = field.key;
      used.add(found);
    }
  }
  if (
    !Object.values(mapping).includes("title") &&
    (kind === "survey" || kind === "qualitative") &&
    columns[0]
  ) {
    mapping[columns[0]] = "title";
  }
  return mapping;
}

const CATEGORY_HINTS = [
  "分类",
  "类别",
  "类型",
  "主题",
  "标签",
  "分组",
  "工作表",
  "category",
  "group",
  "type",
  "label",
];

// 这些是导入时自动生成的元数据列，不能当分类字段
const CATEGORY_SKIP = new Set([
  "id",
  "importedat",
  "imported_at",
  "demo",
  "sentimentlabel",
]);

/** Pick the column that best acts as a category for the dataset (category-ish name, 2–50 groups). */
export function detectCategoryColumn(columns = [], rows = []) {
  const norm = (c) => toSimplified(String(c)).toLowerCase().replace(/\s+/g, "");
  const stats = columns
    .filter((c) => !CATEGORY_SKIP.has(norm(c)))
    .map((c) => {
      const vals = rows
        .map((r) => String(r[c] ?? "").trim())
        .filter((v) => v !== "");
      return { key: c, unique: new Set(vals).size, filled: vals.length, vals };
    })
    .filter((d) => d.filled >= Math.max(1, Math.ceil(rows.length * 0.5)));
  const hintIndex = (key) =>
    CATEGORY_HINTS.findIndex((h) => norm(key).includes(norm(h)));
  const named = stats
    .filter((d) => hintIndex(d.key) >= 0)
    .filter((d) => d.unique >= 2 && d.unique <= 60)
    .sort(
      (a, b) => hintIndex(a.key) - hintIndex(b.key) || a.unique - b.unique,
    )[0];
  if (named) return named.key;
  const fallback = stats
    .filter(
      (d) => d.unique >= 2 && d.unique <= 24 && d.unique < rows.length * 0.6,
    )
    .filter((d) => {
      const dateRatio =
        d.vals.filter((v) => /^(19|20)\d{2}([-/.]\d{1,2}){0,2}$/.test(v))
          .length / d.vals.length;
      const numRatio =
        d.vals.filter((v) => Number.isFinite(Number(v))).length / d.vals.length;
      return dateRatio < 0.8 && numRatio < 0.8;
    })
    .sort((a, b) => a.unique - b.unique)[0];
  return fallback ? fallback.key : "";
}

export function applyMapping(table, mapping, meta = {}) {
  const records = [];
  for (const row of table.rows) {
    const rec = {
      id: `r_${Math.random().toString(36).slice(2, 10)}`,
      title: "",
      authors: [],
      institutions: [],
      journal: "",
      year: "",
      keywords: [],
      abstract: "",
      references: "",
      doi: "",
      text: "",
      source: "",
      account: "",
      publishedAt: "",
      reposts: 0,
      comments: 0,
      likes: 0,
      category: "",
      region: "",
      tags: [],
      importedAt: new Date().toISOString(),
    };
    for (const [col, target] of Object.entries(mapping)) {
      if (!target) continue;
      const value = row[col];
      if (value === undefined || value === "") continue;
      if (["authors", "institutions", "keywords", "tags"].includes(target)) {
        rec[target] = String(value)
          .split(/[;；,，|/]+/)
          .map((s) => s.trim())
          .filter(Boolean);
      } else if (["reposts", "comments", "likes"].includes(target)) {
        const n = Number(String(value).replace(/[^\d.]/g, ""));
        rec[target] = Number.isFinite(n) ? n : 0;
      } else if (target === "year") {
        const y = String(value).match(/\d{4}/);
        rec[target] = y ? y[0] : String(value);
      } else {
        rec[target] = String(value).trim();
      }
    }
    if (!rec.title)
      rec.title = rec.text
        ? rec.text.slice(0, 40)
        : row[table.columns[0]] || "未命名记录";
    if (!rec.year) {
      const fromDate = String(rec.publishedAt || "").match(/(\d{4})/);
      if (fromDate) rec.year = fromDate[1];
    }
    if (
      meta.kind === "survey" ||
      meta.kind === "qualitative" ||
      meta.kind === "table"
    ) {
      for (const [col, raw] of Object.entries(row)) {
        if (
          !Object.prototype.hasOwnProperty.call(mapping, col) &&
          !(col in rec) &&
          raw !== undefined &&
          raw !== ""
        ) {
          rec[col] = String(raw).trim();
        }
      }
    }
    if (!rec.sentimentLabel) rec.sentimentLabel = "";
    records.push(rec);
  }
  return records;
}

export function normalizeTitle(t) {
  return toSimplified(String(t || ""))
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, "");
}

function similarity(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const longer = a.length > b.length ? a : b,
    shorter = a.length > b.length ? b : a;
  if (!longer.length) return 1;
  const max = Math.floor(longer.length / 2);
  let matches = 0;
  let start = 0;
  for (let i = 0; i < shorter.length; i++) {
    const at = longer.indexOf(shorter[i], start);
    if (at >= 0) {
      matches++;
      start = at + 1;
    }
  }
  return matches / longer.length;
}

export function findDuplicates(records) {
  const groups = [];
  const assigned = new Set();
  records.forEach((r, i) => {
    if (assigned.has(i)) return;
    const norm = normalizeTitle(r.title);
    if (!norm) return;
    const group = [i];
    for (let j = i + 1; j < records.length; j++) {
      if (assigned.has(j)) continue;
      const other = normalizeTitle(records[j].title);
      const sameDoi = r.doi && records[j].doi && r.doi === records[j].doi;
      const sameSheet =
        String(r["工作表"] || "") === String(records[j]["工作表"] || "");
      if (
        sameSheet &&
        (sameDoi ||
          (norm.length > 6 &&
            (norm === other || similarity(norm, other) > 0.94)))
      ) {
        group.push(j);
        assigned.add(j);
      }
    }
    if (group.length > 1) {
      assigned.add(i);
      groups.push(group);
    }
  });
  return groups;
}

export function dedupeRecords(records) {
  const groups = findDuplicates(records);
  const remove = new Set();
  groups.forEach((group) => {
    const items = group.map((i) => records[i]);
    const best = items.reduce((a, b) => {
      const score = (r) =>
        ["abstract", "keywords", "text", "references", "doi"].reduce(
          (s, k) =>
            s +
            (Array.isArray(r[k])
              ? r[k].length
              : String(r[k] || "").length > 0
                ? 1
                : 0),
          0,
        );
      return score(b) > score(a) ? b : a;
    });
    items.forEach((r) => {
      if (r !== best) remove.add(r.id);
    });
    best.mergedFrom = items.length;
  });
  return {
    records: records.filter((r) => !remove.has(r.id)),
    removed: remove.size,
    groups: groups.length,
  };
}

/* 表格导入用的去重：只合并整行完全相同的记录（重复导入同一份文件才会出现）。
   按「标题」相似度合并是文献记录的道理；表格里「标题」只是某一列，同一个标题下
   模型 / 轮次 / 时间不同的行是不同的数据，不能合并（曾把 90 行合并成 30 行）。 */
const TABLE_INTERNAL_KEYS = new Set([
  "id",
  "importedAt",
  "sentimentLabel",
  "_sentVer",
  "mergedFrom",
]);

export function dedupeTableRecords(records) {
  const seen = new Set();
  const keep = [];
  let removed = 0;
  for (const r of records) {
    const key = Object.keys(r)
      .filter((k) => !TABLE_INTERNAL_KEYS.has(k))
      .sort()
      .map((k) => `${k}\u0001${String(r[k] ?? "").trim()}`)
      .join("\u0002");
    if (seen.has(key)) {
      removed++;
      continue;
    }
    seen.add(key);
    keep.push(r);
  }
  return { records: keep, removed, groups: 0 };
}

export function sampleRecords(
  records,
  { method = "random", n = 30, seed = 42, strataField = "" } = {},
) {
  const total = records.length;
  const count = Math.min(total, Math.max(1, Number(n) || 1));
  let rng = Number(seed) >>> 0 || 42;
  const rand = () => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return rng / 4294967296;
  };
  let sample = [];
  let detail = "";
  if (method === "systematic") {
    const k = Math.max(1, Math.floor(total / count));
    const start = Math.floor(rand() * k) + 1;
    for (let i = start; i <= total && sample.length < count; i += k)
      sample.push(records[i - 1]);
    detail = `按总体排序后以 k=${k} 系统抽样，随机起点 ${start}`;
  } else if (method === "stratified" && strataField) {
    const groups = new Map();
    records.forEach((r) => {
      const key = String(r[strataField] || "未标注");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    });
    const quota = Math.max(1, Math.round(count / groups.size));
    groups.forEach((items, key) => {
      sample.push(...items.slice(0, quota));
    });
    sample = sample.slice(0, count);
    detail = `按「${strataField}」分层，每层配额约 ${quota}，共 ${groups.size} 层`;
  } else {
    const pool = [...records];
    for (let i = 0; i < count && pool.length; i++) {
      const at = Math.floor(rand() * pool.length);
      sample.push(pool.splice(at, 1)[0]);
    }
    detail = `简单随机抽样，种子 ${seed}，可复现`;
  }
  const statement = `研究样本自 ${total} 条记录中按${methodLabel(method)}抽取 ${sample.length} 条（抽样比 ${((sample.length / total) * 100).toFixed(1)}%）；${detail}。抽样日期：${new Date().toLocaleDateString("zh-CN")}。该抽样说明可复现，参数请随论文附录保留。`;
  return { sample, statement, method };
}
function methodLabel(m) {
  return m === "systematic"
    ? "系统抽样"
    : m === "stratified"
      ? "分层抽样"
      : "简单随机抽样";
}

/* ---------------- citation ---------------- */
export function formatGB(ref) {
  const authors = (ref.authors || []).map((a) => formatAuthor(a));
  const a =
    authors.length > 3
      ? `${authors.slice(0, 3).join(", ")}, 等`
      : authors.join(", ");
  const title = ref.title || "（题名缺失）";
  const year = ref.year || "（年份缺失）";
  if (ref.journal) {
    const vol = ref.volume ? `, ${ref.volume}` : "";
    const issue = ref.issue ? `(${ref.issue})` : "";
    const pages = ref.pages ? `: ${ref.pages}` : "";
    return `${a ? a + ". " : ""}${title}[J]. ${ref.journal}, ${year}${vol}${issue}${pages}.`;
  }
  if (ref.source)
    return `${a ? a + ". " : ""}${title}[EB/OL]. ${ref.source}, ${year}.`;
  if (ref.doi)
    return `${a ? a + ". " : ""}${title}[J/OL]. DOI: ${ref.doi}, ${year}.`;
  return `${a ? a + ". " : ""}${title}[Z]. ${year}.`;
}
function formatAuthor(name) {
  const s = String(name).trim();
  if (!s) return "";
  if (/^[A-Za-z\s.]+$/.test(s)) {
    const parts = s.split(/\s+/);
    if (parts.length > 1)
      return `${parts[parts.length - 1].toUpperCase()} ${parts
        .slice(0, -1)
        .map((p) => p[0].toUpperCase())
        .join("")}`;
    return s.toUpperCase();
  }
  return s;
}

export function citeInText(ref, index) {
  const author = (ref.authors || [])[0] || "佚名";
  const short =
    author.length > 2 && /^[\u3400-\u9fff]+$/.test(author)
      ? author.slice(0, 1) + "等"
      : author;
  return `${short}，${ref.year || "n.d."}`;
}

/* ---------------- entry ---------------- */
export async function parseFile(file, options = {}) {
  const name = file.name || "未命名";
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (["csv", "tsv", "txt"].includes(ext)) {
    const text = await file.text();
    if (ext === "txt") {
      if (/^RT\s|^%0\s|^TY\s{2}-/m.test(text)) {
        const records = /^RT\s/m.test(text)
          ? parseRefWorks(text)
          : /^%0\s/m.test(text)
            ? parseEndNote(text)
            : parseRIS(text);
        return { kind: "records", records, fileName: name };
      }
    }
    const delimiter = ext === "tsv" ? "\t" : detectDelimiter(text);
    if (
      delimiter === "\t" ||
      ext === "csv" ||
      /,/.test(text.split(/\r?\n/)[0] || "")
    ) {
      const table = tableFromRows(parseDelimited(text, delimiter), name);
      return { ...table, format: "delimited" };
    }
    const paragraphs = text
      .split(/\r?\n\s*\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const records = paragraphs.map((p, i) => ({
      id: `r_${Math.random().toString(36).slice(2, 10)}`,
      title: p.split(/\r?\n/)[0].slice(0, 60) || `文本 ${i + 1}`,
      authors: [],
      institutions: [],
      journal: "",
      year: "",
      keywords: [],
      abstract: "",
      references: "",
      text: p,
      source: options.kind === "qualitative" ? "访谈转录" : "文本",
      tags: [],
    }));
    return { kind: "records", records, fileName: name, format: "text" };
  }
  if (ext === "ris")
    return {
      kind: "records",
      records: parseRIS(await file.text()),
      fileName: name,
    };
  if (ext === "bib")
    return {
      kind: "records",
      records: parseBibTeX(await file.text()),
      fileName: name,
    };
  if (ext === "enw")
    return {
      kind: "records",
      records: parseEndNote(await file.text()),
      fileName: name,
    };
  if (ext === "refworks")
    return {
      kind: "records",
      records: parseRefWorks(await file.text()),
      fileName: name,
    };
  if (ext === "xlsx" || ext === "xls") {
    if (ext === "xls")
      throw new Error(
        ".xls 是旧版 Excel 格式，请先在 Excel / WPS 里「另存为 .xlsx」再导入",
      );
    const sheets = await readXlsxSheets(await file.arrayBuffer());
    const warnings = [];
    const tables = [];
    sheets.forEach((s) => {
      const parts = tablesFromSheet(s.name, s.rows, name);
      parts.forEach((t) => tables.push(t));
      if (!parts.length)
        warnings.push(`工作表「${s.name}」没有表头或数据，已跳过。`);
    });
    if (!tables.length)
      throw new Error("没有可导入的工作表：每个工作表的第一行需要是表头");
    if (tables.length === 1) return { ...tables[0], format: "xlsx", warnings };
    return {
      kind: "sheets",
      sheets: tables,
      fileName: name,
      format: "xlsx",
      warnings,
    };
  }
  if (ext === "pdf") return parsePDF(await file.arrayBuffer());
  throw new Error(
    `暂不支持 .${ext} 格式，请导出为 CSV、RefWorks、EndNote、RIS、BibTeX 或 XLSX`,
  );
}
