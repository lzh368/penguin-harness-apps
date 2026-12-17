/**
 * A learner can build a course from a topic, paper or link and ask about the current lesson.
 * A host that cannot enforce tool restrictions must never receive material. If generation
 * fails or returns invented evidence, a document still supports verifiable reading exercises.
 */
import { afterEach, expect, it, vi } from "vitest";
import workbench from "../workbenches/penguin-classroom/index.ts";
import {
  askTutor,
  createCourse,
  parseCourse,
  sampleCourse,
} from "../workbenches/penguin-classroom/ui/course.js";

const quote = "The Moon pulls more strongly";
const article =
  quote + " on the near side of Earth. The far side feels a weaker pull.";
const file = new File([article], "moon.md");
const sample = sampleCourse("en");
const lesson = sample.lessons[0];

function setup({ mode = "deny-all", text = JSON.stringify(sample) } = {}) {
  let state;
  const host = {
    getState: () => state,
    setState: async (v) => {
      state = v;
    },
    createSession: vi.fn(async () => ({
      sessionId: crypto.randomUUID(),
      approvalMode: mode,
    })),
    run: vi.fn(),
    sessionResult: vi.fn(async () => ({ status: "completed", text })),
  };
  const api = workbench.modules.Workbench.create({ use: { host } }).api.main;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options = {}) => {
      const result = await api.handle({
        method: options.method || "GET",
        path: url.replace("../api", ""),
        body: options.body && JSON.parse(options.body),
      });
      return Response.json(result.body, { status: result.status });
    }),
  );
  return { host, api, instruction: () => host.run.mock.calls[0][1][0].text };
}
afterEach(() => vi.unstubAllGlobals());

it("creates a localized topic quiz without trusting the model's source claims", async () => {
  const { host, instruction } = setup();
  const course = await createCourse({
    kind: "topic",
    value: "潮汐",
    lang: "zh",
  });
  expect(host.createSession).toHaveBeenCalledWith({ approvalMode: "deny-all" });
  expect(instruction()).toContain("Simplified Chinese");
  expect(instruction()).toContain("潮汐");
  expect(course.mode).toBe("ai");
  expect(course.lessons[0].questions).toEqual(lesson.questions);
  expect(course.lessons[0].sourceUrl).toBeUndefined();
  expect(course.lessons[0].evidence).toBe("");
  expect(JSON.stringify(host.getState())).not.toContain("潮汐");
});

it("uses a verified excerpt and binds evidence to the original public URL", async () => {
  const { instruction } = setup({
    text: JSON.stringify({
      title: "Moon",
      lessons: [{ ...lesson, passage: 1, quote }],
    }),
  });
  vi.mocked(fetch).mockResolvedValueOnce(new Response(article));
  const url = "https://example.org/moon";
  const course = await createCourse({ kind: "url", value: url });
  expect(String(fetch.mock.calls[0][0])).toBe(url);
  expect(fetch.mock.calls[0][1]).toMatchObject({
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  expect(instruction()).toContain(article);
  expect(instruction()).not.toContain(url);
  expect(course.lessons[0]).toMatchObject({
    sourceUrl: url,
    evidence: "Passage 1 · " + quote,
  });
});

it("falls back to playable reading practice if the model invents a quote", async () => {
  setup({
    text: JSON.stringify({
      title: "Moon",
      lessons: [{ ...lesson, passage: 1, quote: "Not in this article" }],
    }),
  });
  const course = await createCourse({ kind: "file", value: file });
  expect(course.mode).toBe("reading");
  expect(course.notice).toContain("reading exercises");
  expect(course.lessons.length).toBeGreaterThan(0);
  for (const unit of course.lessons) {
    const { prompt, options, answer } = unit.questions[0];
    const solution = prompt.split("\n").at(-1).replace("____", options[answer]);
    expect(article).toContain(solution);
    expect(unit.title).not.toContain(options[answer]);
    expect(new Set(options).size).toBe(options.length);
  }
});

it("rejects duplicate options, invalid answer indexes and absent source passages", () => {
  const question = lesson.questions[0];
  for (const bad of [
    { options: ["Moon", " moon "] },
    { answer: -1 },
    { answer: 3 },
    { answer: "0" },
    { feedback: " " },
  ]) {
    const unit = { ...lesson, questions: [{ ...question, ...bad }] };
    expect(() =>
      parseCourse(JSON.stringify({ title: "Moon", lessons: [unit] })),
    ).toThrow();
  }
  const unit = { ...lesson, passage: 2, quote };
  expect(() =>
    parseCourse(JSON.stringify({ title: "Moon", lessons: [unit] }), [
      { text: article },
    ]),
  ).toThrow();
});

it("does not send learner text to hosts that ignore deny-all", async () => {
  const { host } = setup({ mode: "allow-all" });
  const course = await createCourse({ kind: "file", value: file });
  expect(course.mode).toBe("reading");
  await expect(createCourse({ kind: "topic", value: "moon" })).rejects.toThrow(
    /model/,
  );
  await expect(askTutor({ lesson, question: "Why?" })).rejects.toThrow(/retry/);
  expect(host.run).not.toHaveBeenCalled();
});

it("limits the transmitted passages and samples across the whole document", async () => {
  const { instruction } = setup({ mode: "deny-all" });
  const longFile = new File(
    [article.repeat(1300), " A final note."],
    "long.txt",
  );
  const course = await createCourse({ kind: "file", value: longFile });
  const excerpts = JSON.parse(instruction().split("\n").at(-1));
  expect(excerpts.length).toBe(30);
  expect(excerpts.every(({ text }) => text.length <= 800)).toBe(true);
  expect(excerpts.at(-1).text).toContain("final note.");
  expect(course.notice).toContain("selected passages");
});

it("rejects oversized and mixed requests before creating a session and deduplicates simultaneous retries", async () => {
  const { host, api } = setup();
  const key = "classroom-job-123";
  const post = (input) =>
    api.handle({
      method: "POST",
      path: "/courses",
      body: { key, lang: "en", ...input },
    });
  for (const invalid of [
    { topic: " " },
    { passages: [article], topic: "test" },
    { passages: Array(31).fill(article) },
    { passages: ["a".repeat(801)] },
    { lesson, question: "x".repeat(501) },
  ]) {
    expect((await post(invalid)).status).toBe(400);
  }
  expect(host.createSession).not.toHaveBeenCalled();
  await Promise.all([post({ topic: "moon" }), post({ topic: "moon" })]);
  expect(host.run).toHaveBeenCalledTimes(1);
  expect(
    (await api.handle({ method: "GET", path: "/courses/unknown-lesson-id" }))
      .status,
  ).toBe(404);
});

it("limits tutor context to the current explanation, example and evidence", async () => {
  const { instruction } = setup({ text: "  A difference in pull. " });
  const question = "What produces tides?";
  const reply = await askTutor({ lesson, question });
  expect(reply).toBe("A difference in pull.");
  const { title, explanation, example, evidence } = lesson;
  const data = { lesson: { title, explanation, example, evidence }, question };
  expect(JSON.parse(fetch.mock.calls[0][1].body).lesson).toEqual(data.lesson);
  expect(JSON.parse(instruction().split("\n").at(-1))).toEqual(data);
});

it("stops waiting on cancellation and lets a later question succeed after a failure", async () => {
  const { host } = setup({ text: "A difference in pull." });
  const abort = new AbortController();
  const input = { lesson, question: "How?" };
  host.sessionResult
    .mockResolvedValueOnce({ status: "running" })
    .mockResolvedValueOnce({ status: "failed" });
  const reply = askTutor({ ...input, signal: abort.signal });
  await vi.waitFor(() => expect(host.sessionResult).toHaveBeenCalledTimes(1));
  abort.abort();
  await expect(reply).rejects.toMatchObject({ name: "AbortError" });
  await expect(askTutor(input)).rejects.toThrow(/retry/);
  await expect(askTutor(input)).resolves.toBe("A difference in pull.");
  expect(host.sessionResult).toHaveBeenCalledTimes(3);
});

it("rejects non-public inputs and offers an upload fallback on blocked arXiv PDF requests", async () => {
  setup();
  for (const value of [
    "file:///paper.pdf",
    "http://example.org",
    "https://127.0.0.1",
    "https://user@example.org",
    "https://test.local",
    "https://[::1]",
  ]) {
    await expect(createCourse({ kind: "url", value })).rejects.toThrow(/HTTPS/);
  }
  expect(fetch).not.toHaveBeenCalled();
  vi.mocked(fetch).mockRejectedValueOnce(new TypeError("CORS"));
  await expect(
    createCourse({ kind: "url", value: "https://arxiv.org/abs/1706.03762v3" }),
  ).rejects.toThrow(/upload the PDF/);
  expect(String(fetch.mock.calls[0][0])).toBe(
    "https://arxiv.org/pdf/1706.03762v3",
  );
});

it("rejects reference-only exercises and keeps decimal results and actual context", async () => {
  const input = (value) =>
    createCourse({
      kind: "file",
      value: new File([value], "result.txt"),
      local: true,
    });
  await expect(
    input("Copyright 2026. DOI: 10.2201/2025. [1] Smith et al."),
  ).rejects.toThrow(/suitable sentences/);
  const fact = "The average height increased by 1.25 metres.";
  const context = fact + " The growth was seasonal. " + fact;
  const course = await input(context);
  expect(course.lessons.filter((l) => l.explanation === fact)).toHaveLength(1);
  const cited = course.lessons.find((l) => l.explanation === fact);
  expect(cited.excerpt).toEqual({
    text: context,
    label: "Passage 1",
    quote: fact,
    choices: [],
  });
});
