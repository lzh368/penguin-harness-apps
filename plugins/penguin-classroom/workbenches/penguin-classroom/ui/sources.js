// Direct browser reads only. The workbench server never acts as an arbitrary URL proxy.
const PDF_LIMIT = 20 * 1024 * 1024;
const TEXT_LIMIT = 2 * 1024 * 1024;
const messages = {
  en: {
    invalid: "Choose a text PDF, Markdown or UTF-8 text file.",
    link: "Enter a public HTTPS address without credentials.",
    download:
      "The browser could not read this link. Download the paper and upload the PDF, or save the article as a text file.",
    size: "Choose a PDF up to 20 MiB or a text document up to 2 MiB.",
    pdf: "This PDF could not be read. Upload an unlocked PDF with selectable text.",
    empty: "No readable passage found. For scans, extract the text first.",
    page: (n) => "Page " + n,
    part: (n) => "Passage " + n,
  },
  zh: {
    invalid: "请选择可提取文字的 PDF、Markdown 或 UTF-8 文本文件。",
    link: "请输入不含账号和密码的公开 HTTPS 地址。",
    download:
      "浏览器无法读取该链接。请下载论文后上传 PDF，或将文章另存为文本文件上传。",
    size: "PDF 最大 20 MiB，文本文件最大 2 MiB。",
    pdf: "无法读取这份 PDF。请上传可选中文字、未加密的 PDF。",
    empty: "没有找到可读的段落。如果是扫描件，请先提取文字。",
    page: (n) => "第 " + n + " 页",
    part: (n) => "摘录 " + n,
  },
};

function normalizeUrl(value, words) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw Error(words.link);
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    !url.hostname.includes(".") ||
    /(?:\.local|\.localhost|\.internal|\.\d+)\.?$/i.test(url.hostname) ||
    url.hostname.endsWith(".") ||
    url.port
  )
    throw Error(words.link);
  if (
    ["arxiv.org", "www.arxiv.org", "export.arxiv.org"].includes(url.hostname)
  ) {
    const paper = url.pathname.match(
      /^\/(?:abs|pdf)\/((?:\d{4}\.\d{4,5}|[\w.-]+\/\d{7})(?:v\d+)?)(?:\.pdf)?\/?$/i,
    );
    if (paper) return new URL("https://arxiv.org/pdf/" + paper[1]);
  }
  url.hash = "";
  return url;
}

async function download(url, signal, w) {
  const controller = new AbortController();
  try {
    const response = await fetch(url, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.any([
        signal,
        controller.signal,
        AbortSignal.timeout(30000),
      ]),
    });
    if (!response.ok || !response.body) throw Error(w.download);
    const type =
      response.headers.get("content-type")?.split(";")[0].toLowerCase() ?? "";
    const limit = type.startsWith("text/") ? TEXT_LIMIT : PDF_LIMIT;
    if (Number(response.headers.get("content-length")) > limit)
      throw Error(w.size);
    const reader = response.body.getReader();
    let count = 0;
    const chunks = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      count += value.length;
      if (count > limit) throw Error(w.size);
      chunks.push(value);
    }
    return new Blob(chunks, { type });
  } catch (err) {
    signal.throwIfAborted();
    throw Error(err.message === w.size ? w.size : w.download);
  } finally {
    controller.abort();
  }
}

// Bound work before allocating the array, even for PDFs that declare very large page counts.
function sampleIndices(length) {
  const count = Math.min(length, 30);
  return Array.from({ length: count }, (_, i) =>
    count < 2 ? 0 : Math.round((i * (length - 1)) / (count - 1)),
  );
}

async function pages(data, w, signal, onProgress) {
  let task, cleanup;
  try {
    const { getDocument, GlobalWorkerOptions } =
      await import("./vendor/pdf.min.mjs");
    GlobalWorkerOptions.workerSrc = new URL(
      "./vendor/pdf.worker.min.mjs",
      import.meta.url,
    ).href;
    signal.throwIfAborted();
    task = getDocument({
      data,
      disableFontFace: true,
      useWorkerFetch: false,
      isEvalSupported: false,
    });
    signal.addEventListener("abort", cancel, { once: true });
    const pdf = await task.promise;
    const indices = sampleIndices(pdf.numPages);
    const result = [];
    let sampled = indices.length < pdf.numPages;
    for (const i of indices) {
      const n = i + 1;
      signal.throwIfAborted();
      onProgress(w.page(n) + " / " + pdf.numPages);
      const page = await pdf.getPage(n);
      const { items } = await page.getTextContent();
      // PDF.js emits spaces and line boundaries. Inserting a space at every
      // font-run boundary would split words containing ligatures such as “fl”.
      const text = items
        .map((item) => (item.str ?? "") + (item.hasEOL ? "\n" : ""))
        .join("");
      page.cleanup();
      result.push({ page: n, text: text.slice(0, 64000) });
      if (text.length > 64000) sampled = true;
    }
    const metadata = await pdf.getMetadata().catch(() => null);
    return { sections: result, sampled, title: metadata?.info?.Title };
  } catch {
    signal.throwIfAborted();
    throw Error(w.pdf);
  } finally {
    signal.removeEventListener("abort", cancel);
    if (task) await cancel();
  }
  function cancel() {
    return (cleanup ??= task.destroy().catch(() => {}));
  }
}

function htmlText(text) {
  // A detached template keeps images, embeds and scripts inert.
  const template = document.createElement("template");
  template.innerHTML = text;
  const root = template.content;
  root
    .querySelectorAll(
      "script,style,nav,aside,iframe,noscript,footer,form,svg,template",
    )
    .forEach((n) => n.remove());
  const article =
    root.querySelector("article") ?? root.querySelector("main") ?? root;
  for (const el of article.querySelectorAll("h1,h2,h3,h4,p,pre,li,br,div"))
    el.after("\n");
  return article.textContent;
}

function splitText(input) {
  const text = input.replace(/\s+/gu, " ").trim();
  const chunks = [];
  for (let start = 0; start < text.length;) {
    let part = text.slice(start, start + 800);
    if (start + 800 < text.length) {
      const punctuation = /[。！？.!?](?:\s|$)|[。！？]/gu;
      const end = Array.from(part.matchAll(punctuation)).at(-1)?.index ?? -1;
      const cut = end > 360 ? end + 1 : part.lastIndexOf(" ");
      if (cut > 360) part = part.slice(0, cut);
    }
    if (part.trim().length >= 8) chunks.push(part.trim());
    start += part.length;
  }
  return chunks;
}

export async function readMaterial({ kind, value, lang, signal, onProgress }) {
  const w = messages[lang];
  const url = kind === "url" ? normalizeUrl(value, w) : null;
  if (
    !url &&
    (!(value instanceof Blob) ||
      !/\.(?:txt|md|markdown|pdf)$/i.test(value.name))
  )
    throw Error(w.invalid);
  const blob = url ? await download(url, signal, w) : value;
  if (blob.size > PDF_LIMIT) throw Error(w.size);
  const pdf = (await blob.slice(0, 5).text()) === "%PDF-";
  if (
    !pdf &&
    (blob.type === "application/pdf" ||
      /\.pdf$/i.test(url?.pathname ?? value.name))
  )
    throw Error(w.pdf);
  if (!pdf && blob.size > TEXT_LIMIT) throw Error(w.size);
  signal.throwIfAborted();
  let document;
  if (pdf) {
    document = await pages(
      new Uint8Array(await blob.arrayBuffer()),
      w,
      signal,
      onProgress,
    );
  } else {
    let text;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(
        await blob.arrayBuffer(),
      );
    } catch {
      throw Error(w.invalid);
    }
    if (text.includes("\0")) throw Error(w.invalid);
    if (
      url &&
      (blob.type === "text/html" || /^\s*<(?:!doctype\s+html|html)/i.test(text))
    )
      text = htmlText(text);
    document = { sections: [{ text }], sampled: false };
  }
  signal.throwIfAborted();
  const chunks = document.sections.flatMap(({ page, text }) =>
    splitText(text).map((text) => ({ text, page })),
  );
  if (!chunks.length) throw Error(w.empty);
  const passages = sampleIndices(chunks.length).map((index) => {
    const part = chunks[index];
    return {
      ...part,
      label: part.page ? w.page(part.page) : w.part(index + 1),
      sourceUrl: url
        ? url.href + (part.page ? "#page=" + part.page : "")
        : undefined,
    };
  });
  return {
    title:
      typeof document.title === "string"
        ? document.title.trim().slice(0, 160)
        : "",
    source: url ? url.hostname + url.pathname : value.name,
    sourceUrl: url?.href,
    sampled: document.sampled || chunks.length > passages.length,
    passages,
  };
}
