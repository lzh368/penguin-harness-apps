import { excerpt, readingLines } from "./passage.js";
import { readMaterial } from "./sources.js";
export { sampleCourse } from "./tides.js";

const words = {
  en: {
    read: "Reading your material…",
    write: "Preparing lessons and questions…",
    topic: "Enter a topic of up to 800 characters.",
    topicSource: "AI lesson on your topic",
    invalid:
      "The answer was missing a lesson or a valid quiz. Please try again.",
    offline:
      "Could not create an AI course. Check the Agent’s model and try again, or upload a document for reading practice.",
    reading:
      "An AI course was unavailable. These reading exercises use the original text.",
    sampled: "This course covers selected passages from the document.",
    short:
      "No suitable sentences for a quiz. Try a passage of continuous text without page headers, reference lists or tables.",
    exercise: "Complete the sentence using the original wording.",
    feedback: (term) => "The missing term is “" + term + "”.",
    practice: "Reading practice",
    unit: (n) => "Reading " + n,
  },
  zh: {
    read: "正在读取材料…",
    write: "正在编排讲解和随堂题…",
    topic: "请输入不超过 800 字的主题。",
    topicSource: "根据主题生成的 AI 课程",
    invalid: "生成的讲解或题目不完整，请重试。",
    offline:
      "暂时无法生成 AI 课程。请检查智能体的模型配置，或上传文档进行原文精读。",
    reading: "本次未能生成 AI 课程，已改为根据原文生成的精读练习。",
    sampled: "本次课程选用了材料中的部分段落。",
    short:
      "没有找到合适的练习句。请试试连续的正文段落，去掉页眉、参考文献和表格。",
    exercise: "根据原文，选出空缺处的词语。",
    feedback: (term) => "原文这里用的是“" + term + "”。",
    practice: "原文精读",
    unit: (n) => "精读 " + n,
  },
};

function cite(part, quote) {
  return {
    excerpt: excerpt(part, quote),
    sourceUrl: part.sourceUrl,
    evidence: part.label + " · " + quote,
  };
}

// Only map validated fields to the UI. In particular, never take links from model output.
export function parseCourse(text, passages) {
  function requireValue(ok) {
    if (!ok) throw Error("invalid");
  }
  function field(s, max = 800) {
    requireValue(
      typeof s === "string" && s.trim().length > 0 && s.length <= max,
    );
    return s.trim();
  }
  function list(items, min, max) {
    requireValue(
      Array.isArray(items) && items.length >= min && items.length <= max,
    );
    return items;
  }
  const raw = field(text, 60000).replace(/^```(?:json)?\s*|\s*```$/gi, "");
  const data = JSON.parse(raw);
  return {
    title: field(data.title, 160),
    mode: "ai",
    lessons: list(data.lessons, 1, 6).map((unit) => {
      let evidence = { evidence: "" };
      if (passages) {
        requireValue(Number.isInteger(unit.passage));
        const part = passages[unit.passage - 1];
        const quote = field(unit.quote, 240).replace(/\s+/g, " ");
        requireValue(quote.length >= 8 && part?.text.includes(quote));
        evidence = cite(part, quote);
      }
      return {
        title: field(unit.title, 160),
        explanation: field(unit.explanation, 2000),
        example: field(unit.example, 1000),
        ...evidence,
        questions: list(unit.questions, 1, 4).map((q) => {
          const options = list(q.options, 2, 5).map((s) => field(s, 300));
          requireValue(
            new Set(options.map((s) => s.toLowerCase())).size ===
              options.length,
          );
          requireValue(
            Number.isInteger(q.answer) &&
              q.answer >= 0 &&
              q.answer < options.length,
          );
          return {
            prompt: field(q.prompt),
            options,
            answer: q.answer,
            feedback: field(q.feedback),
          };
        }),
      };
    }),
  };
}

// Reading mode never invents facts. Distractors and the answer come from the document.
function drills(material, lang, w) {
  const segmenter = new Intl.Segmenter(lang, { granularity: "word" });
  const sections = [];
  const terms = new Set();
  const seen = new Set();
  for (const part of material.passages) {
    for (const sentence of readingLines(part.text)) {
      if (seen.has(sentence)) continue;
      seen.add(sentence);
      const tokens = Array.from(segmenter.segment(sentence))
        .filter(
          ({ segment, isWordLike }) =>
            isWordLike &&
            segment.length >= 2 &&
            segment.length <= 28 &&
            /\p{L}/u.test(segment),
        )
        .sort((a, b) => b.segment.length - a.segment.length);
      if (!tokens.length) continue;
      sections.push({ part, sentence, tokens });
      for (const { segment } of tokens) terms.add(segment);
    }
  }
  const prose = sections.filter(
    ({ sentence, tokens }) =>
      tokens.length >= 4 &&
      sentence.length >= 14 &&
      /[。！？.!?]$/u.test(sentence),
  );
  const usable = prose.length >= 3 ? prose : sections;
  const pool = [
    ...new Map([...terms].map((word) => [word.toLowerCase(), word])).values(),
  ];
  if (!sections.length || pool.length < 2) throw Error(w.short);
  const count = Math.min(5, usable.length);
  const lessons = [];
  for (let i = 0; i < count; i++) {
    const { part, sentence, tokens } =
      usable[Math.floor(((i + 0.5) * usable.length) / count)];
    const { segment: term, index } = tokens[0];
    const options = pool
      .filter((word) => word.toLowerCase() !== term.toLowerCase())
      .sort(
        (a, b) =>
          Math.abs(a.length - term.length) - Math.abs(b.length - term.length),
      )
      .slice(0, 2);
    if (!options.length) continue;
    const answer = (i + 1) % (options.length + 1);
    options.splice(answer, 0, term);
    const gap =
      sentence.slice(0, index) + "____" + sentence.slice(index + term.length);
    lessons.push({
      title: w.unit(i + 1) + " · " + part.label,
      explanation: sentence,
      example: gap,
      ...cite(part, sentence),
      questions: [
        {
          prompt: w.exercise + "\n" + gap,
          options,
          answer,
          feedback: w.feedback(term) + " " + sentence,
        },
      ],
    });
  }
  if (!lessons.length) throw Error(w.short);
  const title =
    material.title ||
    (material.sourceUrl
      ? w.practice + " · " + material.source.split("/").filter(Boolean).at(-1)
      : material.source.replace(/\.(txt|pdf|md|markdown)$/i, ""));
  return { title: title.trim() || w.practice, mode: "reading", lessons };
}

// Non-local HTTP workbenches may lack randomUUID, but still expose getRandomValues.
function jobKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function wait(signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve();
    }, 1200);
    const cancel = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    signal.addEventListener("abort", cancel, { once: true });
  });
}

async function generate(payload, abort) {
  const signal = AbortSignal.any([abort, AbortSignal.timeout(180000)]);
  async function request(path, options) {
    const res = await fetch("../api/courses" + path, {
      ...options,
      signal: AbortSignal.any([signal, AbortSignal.timeout(24000)]),
    });
    if (!res.ok) throw Error("unavailable");
    return res.json();
  }
  await request("", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  for (;;) {
    const response = await request("/" + payload.key);
    if (response.status === "completed") return response.text;
    if (response.status !== "running") throw Error("unavailable");
    await wait(signal);
  }
}

export async function createCourse({
  kind,
  value,
  local = false,
  lang = "en",
  signal = new AbortController().signal,
  onProgress = () => {},
}) {
  signal.throwIfAborted();
  const w = words[lang];
  const id = jobKey();
  const payload = { key: id, lang };
  let material;
  if (kind === "topic") {
    if (typeof value !== "string" || !value.trim() || value.length > 800)
      throw Error(w.topic);
    payload.topic = value.trim();
  } else {
    onProgress(w.read);
    material = await readMaterial({ kind, value, lang, signal, onProgress });
    payload.passages = material.passages.map((p) => p.text);
  }
  signal.throwIfAborted();
  onProgress(w.write);
  let course,
    received = false;
  if (local && material) course = drills(material, lang, w);
  else
    try {
      const text = await generate(payload, signal);
      signal.throwIfAborted();
      received = true;
      course = parseCourse(text, material?.passages);
    } catch {
      signal.throwIfAborted();
      if (!material) throw Error(received ? w.invalid : w.offline);
      course = drills(material, lang, w);
    }
  const notice = [
    course.mode === "reading" && !local && w.reading,
    material?.sampled && w.sampled,
  ]
    .filter(Boolean)
    .join(" ");
  return {
    ...course,
    local: Boolean(local && material),
    id,
    notice,
    source: material?.source ?? w.topicSource,
    sourceUrl: material?.sourceUrl,
  };
}

export async function askTutor({
  lesson,
  question,
  lang = "en",
  signal = new AbortController().signal,
}) {
  signal.throwIfAborted();
  if (typeof question !== "string" || !question.trim() || question.length > 500)
    throw Error(
      lang === "zh"
        ? "请输入不超过 500 字的问题。"
        : "Ask a question of up to 500 characters.",
    );
  const { title, explanation, example, evidence } = lesson;
  try {
    const reply = await generate(
      {
        key: jobKey(),
        lang,
        question: question.trim(),
        lesson: { title, explanation, example, evidence },
      },
      signal,
    );
    signal.throwIfAborted();
    if (typeof reply !== "string" || !reply.trim() || reply.length > 6000)
      throw Error("invalid");
    return reply.trim();
  } catch {
    signal.throwIfAborted();
    throw Error(
      lang === "zh"
        ? "未能获取答复。请检查智能体的模型配置后重试。"
        : "Could not get a reply. Check the Agent’s model and retry.",
    );
  }
}
