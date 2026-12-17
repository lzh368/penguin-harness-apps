import {
  restoreMemory,
  practiceList,
  beginPractice,
  activeQuestion,
  finishQuestion,
  advance,
  evaluatePuzzle,
} from "./play.js";
import { createCourse, sampleCourse, askTutor } from "./course.js";

function language() {
  try {
    const locale =
      new URLSearchParams(location.search).get("lang") ||
      (parent !== window && parent.document.documentElement.lang) ||
      navigator.language;
    return locale.startsWith("zh") ? "zh" : "en";
  } catch {
    return navigator.language.startsWith("zh") ? "zh" : "en";
  }
}
const lang = language();
const say = (zh, en) => (lang === "zh" ? zh : en);
const $ = (id) => document.getElementById(id);
const el = (tag, className = "", text = "") => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};
const button = (text, action, className = "") => {
  const node = el("button", className, text);
  node.type = "button";
  node.onclick = action;
  return node;
};
const tutor = () => {
  const img = el("img", "tutor");
  img.alt = "";
  img.src = "./art/tutor.svg";
  return img;
};
const fileHint = say(
  "选择论文，或将文件拖到这里",
  "Choose a paper or drop it here",
);
const startText = say("生成课程", "Create course");
const cancelText = say("取消", "Cancel");
const formats = say(
  "PDF 最大 20 MiB，Markdown 和 TXT 最大 2 MiB",
  "PDF up to 20 MiB · Markdown or TXT up to 2 MiB",
);
const libraryTitle = say("我的课程", "My courses");
const labels = {
  file: say("上传文件", "File"),
  url: say("输入链接", "Link"),
  topic: say("输入主题", "Topic"),
};
const sample = sampleCourse(lang);
document.documentElement.lang = lang;
document.title = say("企鹅小课堂", "Penguin Classroom");
$("home").querySelector("span").textContent = document.title;
$("home").title = say("返回课堂首页", "Back to classroom");
$("exit").textContent = say("退出课堂", "Leave lesson");
$("welcome").textContent = say("今天想学什么？", "What shall we learn?");
$("invitation").textContent = say(
  "让企鹅老师陪你读论文、解题和拼出关键句。遇到难题，随时回到错题特训。",
  "Learn with Professor Pip. Solve quizzes, rebuild key ideas and practice the questions you missed.",
);
$("sample").querySelector("span").textContent =
  say("体验课 · ", "Try a lesson · ") + sample.title;
$("create").textContent = say("创建新课程", "New course");
$("start").textContent = startText;
$("local-option").querySelector("span").textContent = say(
  "本地精读 · 不使用模型",
  "Local reading · No model",
);
$("local").onchange = refreshForm;
$("library-title").textContent = libraryTitle;
$("cancel").textContent = cancelText;
$("remove").textContent = say("删除", "Delete");
$("confirm").textContent = say(
  "删除课程及学习进度？",
  "Delete course and progress?",
);
$("path").setAttribute("aria-label", say("学习路线", "Learning path"));
$("topic").placeholder = say(
  "例如，神经网络为什么需要激活函数？",
  "For example, why do neural networks need activation functions?",
);
$("url").placeholder = say(
  "公开 HTTPS 链接或 arXiv 论文地址",
  "Public HTTPS or arXiv URL",
);
for (const k of ["url", "topic"]) $(k).setAttribute("aria-label", labels[k]);
$("storage-note").textContent = say(
  "此浏览器无法保存进度。关闭页面后，本次学习记录可能丢失。",
  "Your browser could not save progress. Leaving this page may lose your recent work.",
);

// The workbench path includes its project and Agent. Never keep the uploaded file.
const storageKey = "penguin.classroom/v1/" + location.pathname;
let library = [];
try {
  const entries = JSON.parse(localStorage.getItem(storageKey) || "[]");
  library = entries.filter(
    ({ course, queue, misses, lesson }) =>
      Array.isArray(course?.lessons) &&
      course.lessons[lesson]?.questions?.length &&
      Array.isArray(queue) &&
      Array.isArray(misses),
  );
} catch {
  $("storage-note").hidden = false;
}
library.forEach(restoreMemory);
let current = null,
  kind = "file",
  upload = null,
  loading = null,
  choice = null,
  peek = null;
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(library));
  } catch {
    $("storage-note").hidden = false;
  }
}
function score() {
  const xp = library.reduce((n, c) => n + c.xp, 0);
  $("xp").textContent = xp + " XP";
}
function progress(entry) {
  const total = entry.course.lessons.length;
  if (entry.phase === "done") return say("已完成", "Completed");
  if (entry.round)
    return entry.round.weakOnly
      ? say("错题特训", "Focus practice")
      : say("随机再练", "Mixed practice");
  if (entry.phase === "puzzle") return say("关键句拼图", "Sentence puzzle");
  if (entry.review) return say("错题复习", "Practice");
  return say(
    "第 " + (entry.lesson + 1) + " / " + total + " 课",
    "Lesson " + (entry.lesson + 1) + " of " + total,
  );
}
function home() {
  stopTutor();
  if (loading) stopLoading();
  current = null;
  $("lobby").hidden = false;
  $("room").hidden = true;
  $("exit").hidden = true;
  $("saved").hidden = !library.length;
  $("stage").replaceChildren();
  $("library").replaceChildren(
    ...library.map((entry) => {
      const li = el("li");
      const open = button("", () => start(entry.course), "resume");
      open.append(
        el("span", "", entry.course.title),
        el("small", "", progress(entry) + " · " + entry.xp + " XP"),
      );
      const remove = button(
        "×",
        () => {
          const dialog = document.querySelector("dialog");
          dialog.returnValue = "";
          $("deleting").textContent = entry.course.title;
          dialog.onclose = () => {
            if (dialog.returnValue !== "delete") return;
            library = library.filter((c) => c !== entry);
            save();
            home();
          };
          dialog.showModal();
        },
        "delete",
      );
      remove.setAttribute(
        "aria-label",
        say("删除课程 ", "Delete course ") + entry.course.title,
      );
      li.append(open);
      if (entry.phase === "done") {
        const weak = practiceList(entry, true).length;
        li.append(
          button(
            weak
              ? say("错题特训 · ", "Focus · ") + weak
              : say("再练一次", "Play again"),
            () => {
              beginPractice(entry, !!weak);
              start(entry.course);
            },
            "rematch",
          ),
        );
      }
      li.append(remove);
      return li;
    }),
  );
  score();
  window.scrollTo(0, 0);
}
$("exit").onclick = $("home").onclick = home;
function refreshForm() {
  const file = kind === "file";
  $("local-option").hidden = kind === "topic";
  $("browse").textContent = upload
    ? say("更换文件", "Change file")
    : say("选择文件", "Browse");
  $("file-label").textContent = upload?.name || fileHint;
  $("file-types").textContent = upload
    ? (upload.size / 1024).toFixed(1) + " KB"
    : formats;
  $("privacy").textContent =
    (kind === "url"
      ? say("链接须允许浏览器读取。", "The link must allow browser access. ")
      : "") +
    (kind === "topic"
      ? say(
          "主题将发送给智能体的模型。",
          "Your topic goes to the Agent’s model.",
        )
      : $("local").checked
        ? say(
            "只在浏览器中生成练习。",
            "Practice is generated in this browser.",
          )
        : say(
            "所选材料的摘录将发送给智能体的模型。",
            "Excerpts go to the Agent’s model.",
          )) +
    say(
      "课程及进度保存在此浏览器。",
      " Courses and progress stay in this browser.",
    );
  $("start").disabled = !loading && !(file ? upload : $(kind).value.trim());
  $("error").hidden = true;
}
function switchTo(k) {
  kind = k;
  for (const tab of document.querySelectorAll("[data-kind]")) {
    const key = tab.dataset.kind;
    tab.setAttribute("aria-pressed", String(key === k));
    $(key === "file" ? "drop" : key).hidden = key !== k;
    $(key).disabled = key !== k;
  }
  refreshForm();
}
for (const tab of document.querySelectorAll("[data-kind]")) {
  tab.textContent = labels[tab.dataset.kind];
  tab.onclick = () => {
    switchTo(tab.dataset.kind);
    if (kind !== "file") $(kind).focus();
  };
}
$("browse").onclick = () => $("file").click();
$("file").onchange = () => {
  if ($("file").files.length) upload = $("file").files[0];
  refreshForm();
};
$("drop").ondragover = (e) => {
  e.preventDefault();
  if (!loading) $("drop").classList.add("dragging");
};
$("drop").ondragleave = () => $("drop").classList.remove("dragging");
$("drop").ondrop = (e) => {
  e.preventDefault();
  $("drop").classList.remove("dragging");
  if (loading || !e.dataTransfer.files.length) return;
  upload = e.dataTransfer.files[0];
  refreshForm();
};
$("topic").oninput = $("url").oninput = refreshForm;
$("topic").onkeydown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.isComposing)
    $("composer").requestSubmit();
};
function resetLoading() {
  loading = null;
  $("status").textContent = "";
  $("composer").querySelector("fieldset").disabled = false;
  $("sample").disabled = false;
  $("start").textContent = startText;
  refreshForm();
}
function stopLoading() {
  loading.abort();
  resetLoading();
}
$("composer").onsubmit = async (e) => {
  e.preventDefault();
  if (loading) {
    stopLoading();
    return;
  }
  if ($("start").disabled) return;
  const controller = new AbortController();
  loading = controller;
  $("error").hidden = true;
  $("sample").disabled = true;
  $("composer").querySelector("fieldset").disabled = true;
  $("start").textContent = say("停止等待", "Stop waiting");
  $("status").textContent = say("正在备课…", "Preparing your course…");
  try {
    const course = await createCourse({
      kind,
      value: kind === "file" ? upload : $(kind).value.trim(),
      local: kind !== "topic" && $("local").checked,
      lang,
      signal: controller.signal,
      onProgress: (message) => {
        if (loading === controller) $("status").textContent = message;
      },
    });
    if (loading !== controller) return;
    upload = null;
    $("composer").reset();
    resetLoading();
    start(course);
  } catch (err) {
    if (controller.signal.aborted) return;
    resetLoading();
    $("error").textContent = err.message;
    $("error").hidden = false;
  }
};

function start(course) {
  if (loading) stopLoading();
  current = library.find((entry) => entry.course.id === course.id);
  if (!current)
    current = {
      course,
      lesson: 0,
      phase: "talk",
      question: 0,
      queue: [],
      misses: [],
      review: false,
      xp: 0,
      streak: 0,
      best: 0,
      choice: null,
    };
  restoreMemory(current);
  library = [current, ...library.filter((entry) => entry !== current)];
  $("lobby").hidden = true;
  $("room").hidden = false;
  $("exit").hidden = false;
  $("title").textContent = current.course.title;
  $("source").textContent = current.course.source;
  peek = null;
  render();
}
$("sample").onclick = () => start(sample);

function renderPath() {
  const { course, phase, review, round } = current;
  const { lesson } = activeQuestion(current);
  const cleared = review || round || phase === "done";
  const passed = cleared ? course.lessons.length : lesson;
  $("milestones").textContent = say(
    "已完成 " + passed + " / " + course.lessons.length + " 站",
    passed + " / " + course.lessons.length + " stops cleared",
  );
  $("path").replaceChildren(
    ...course.lessons.map((unit, index) => {
      const complete = cleared || index < lesson;
      const selected =
        peek === index ||
        (peek === null && index === lesson && phase !== "done");
      const node = button("", () => {
        peek = index;
        render();
      });
      node.append(
        el(
          "b",
          "",
          current.stars?.[index] ? "★" : complete ? "✓" : String(index + 1),
        ),
        el("span", "", unit.title),
      );
      node.disabled = !complete && index > lesson;
      if (selected) node.setAttribute("aria-current", "step");
      if (node.disabled)
        node.title = say(
          "完成上一课解锁",
          "Finish the previous lesson to unlock",
        );
      node.classList.toggle("passed", complete);
      return node;
    }),
  );
}
function highlighted(excerpt) {
  const { text, quote } = excerpt;
  const start = text.indexOf(quote);
  const block = el("blockquote", "context");
  if (start < 0) block.textContent = text;
  else
    block.append(
      text.slice(0, start),
      el("mark", "", quote),
      text.slice(start + quote.length),
    );
  // Keep the cited sentence in view even at the end of a long excerpt.
  const center = () => {
    const mark = block.querySelector("mark");
    if (mark)
      block.scrollTop =
        mark.offsetTop - (block.clientHeight - mark.offsetHeight) / 2;
  };
  requestAnimationFrame(() => {
    center();
    block.closest("details")?.addEventListener("toggle", center);
  });
  return block;
}

function sourceHunt(unit, index, explanation) {
  const { label, choices, quote } = unit.excerpt;
  if (current.course.mode === "reading") explanation.textContent = unit.example;
  const host = el("section", "hunt");
  const title = el("h2", "", say("找出原文依据", "Find the evidence"));
  const line = el("div", "hunt-heading");
  line.append(title, el("span", "", label));
  const status = el(
    "div",
    "hunt-note",
    say("点选本课引用的那一句。", "Tap the sentence this lesson quotes."),
  );
  status.setAttribute("role", "status");
  const tray = el("div", "source-lines");
  function found() {
    explanation.textContent = unit.explanation;
    host.classList.add("found");
    title.textContent = say("✓ 已核对原文", "✓ Evidence found");
    status.textContent = say(
      "对照前后文，想一想作者为什么这样说。",
      "Read the surrounding text. How does it support the claim?",
    );
    tray.replaceChildren(highlighted(unit.excerpt));
  }
  for (const [i, sentence] of choices.entries()) {
    const option = button("", () => {
      if (sentence.includes(quote)) {
        current.traced ??= {};
        current.traced[index] = true;
        save();
        found();
        title.tabIndex = -1;
        title.focus({ preventScroll: true });
        celebrate(host);
      } else {
        option.disabled = true;
        const clue = Array.from(quote)
          .slice(0, lang === "zh" ? 6 : 18)
          .join("");
        status.textContent = say(
          "再找找，注意“" + clue + "…”",
          "Try again. Look for “" + clue + "…”",
        );
      }
    });
    option.append(el("b", "", String(i + 1)), el("span", "", sentence));
    tray.append(option);
  }
  host.append(line, status, tray);
  if (current.traced?.[index]) found();
  return host;
}
function evidence(lesson) {
  const details = el("details", "evidence");
  details.append(
    el("summary", "", say("核对原文", "Check the source")),
    el("p", "", lesson.evidence),
  );
  if (lesson.excerpt && lesson.excerpt.text !== lesson.excerpt.quote)
    details.append(highlighted(lesson.excerpt));
  const address = lesson.sourceUrl || current.course.sourceUrl;
  if (address?.startsWith("https://")) {
    const link = el("a", "", say("打开来源 ↗", "Open source ↗"));
    link.href = address;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    details.append(link);
  }
  details.hidden = !lesson.evidence && !address;
  return details;
}
function action(text, fn) {
  return button(text, fn, "primary advance");
}
// A turn only sends this lesson and the learner's new question. Keep a short local transcript.
let tutorRequest;
function stopTutor() {
  tutorRequest?.abort();
  tutorRequest = null;
}
function questions(unit, index) {
  const area = el("details", "ask");
  const label = say("向老师提问", "Ask the tutor");
  const transcript = el("div", "turns");
  const form = el("form");
  const field = el("textarea");
  field.rows = 2;
  field.maxLength = 500;
  field.placeholder = say(
    "这一课还有哪里不明白？",
    "What would you like to clarify?",
  );
  field.setAttribute("aria-label", label);
  const ask = button(say("发送问题", "Send question"), null, "send");
  ask.type = "submit";
  const status = el("p", "ask-status");
  status.setAttribute("role", "status");
  const note = el(
    "small",
    "",
    say(
      "提问和本节课内容将发送给智能体的模型。",
      "Your question and this lesson go to the Agent’s model.",
    ),
  );
  const row = el("div", "form-bottom");
  row.append(note, ask);
  form.append(field, row, status);
  area.append(el("summary", "", label), transcript, form);
  const entry = current;
  const turns = ((entry.turns ??= {})[index] ??= []);
  const add = ({ question, answer }) => {
    const turn = el("div");
    turn.append(el("strong", "", question), el("p", "", answer));
    transcript.append(turn);
  };
  turns.forEach(add);
  const reset = () => {
    field.readOnly = false;
    ask.textContent = say("发送问题", "Send question");
    ask.disabled = !field.value.trim();
    status.textContent = "";
  };
  field.oninput = reset;
  field.onkeydown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.isComposing)
      form.requestSubmit();
  };
  reset();
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (tutorRequest) {
      stopTutor();
      reset();
      field.focus();
      return;
    }
    const question = field.value.trim();
    if (!question) return;
    const controller = new AbortController();
    tutorRequest = controller;
    field.readOnly = true;
    ask.textContent = say("停止等待", "Stop waiting");
    status.textContent = say("老师正在解答…", "The tutor is thinking…");
    try {
      const answer = await askTutor({
        lesson: unit,
        question,
        lang,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      const turn = { question, answer };
      turns.push(turn);
      add(turn);
      if (turns.length > 3) {
        turns.shift();
        transcript.firstChild.remove();
      }
      save();
      field.value = "";
      reset();
      transcript.lastChild.scrollIntoView({ block: "nearest" });
    } catch (error) {
      if (controller.signal.aborted) return;
      reset();
      status.textContent = error.message;
      ask.textContent = say("重试", "Retry");
    } finally {
      if (tutorRequest === controller) tutorRequest = null;
    }
  };
  return area;
}

// A live tide gauge for the built-in lesson. Adjacent readings share a fixed reference height.
function tideGauge() {
  const lab = el("details", "example");
  lab.append(
    el(
      "summary",
      "",
      say("动手试一试 · 移动水尺", "Try it · Adjust the water level"),
    ),
  );
  const row = el("div", "lab");
  const gauge = el("div", "gauge");
  const high = el("div", "high"),
    low = el("div", "low");
  gauge.append(high, low);
  const panel = el("div");
  const slider = (title, value, min, max) => {
    const label = el("label");
    const text = el("span", "", title);
    const input = el("input");
    input.setAttribute("aria-label", title);
    Object.assign(input, { type: "range", min, max, step: ".1", value });
    label.append(text, input);
    panel.append(label);
    return input;
  };
  const top = slider(say("高潮", "High tide"), 3.2, 2.1, 5),
    bottom = slider(say("低潮", "Low tide"), 0.7, 0, 2);
  const range = el("output");
  function draw() {
    const a = top.valueAsNumber,
      b = bottom.valueAsNumber;
    high.style.height = 20 * a + "%";
    low.style.height = 20 * b + "%";
    range.textContent =
      say("潮差 ", "Range ") +
      a.toFixed(1) +
      " − " +
      b.toFixed(1) +
      " = " +
      (a - b).toFixed(1) +
      " m";
  }
  top.oninput = bottom.oninput = draw;
  draw();
  panel.append(range);
  row.append(gauge, panel);
  lab.append(row);
  return lab;
}

function talk(stage) {
  const { course, lesson } = current;
  const index = peek ?? lesson;
  const unit = course.lessons[index];
  const board = el("div", "board lesson");
  const text = el("div");
  text.append(
    el(
      "small",
      "",
      say("第 " + (index + 1) + " 课", "Lesson " + (index + 1)) +
        " / " +
        course.lessons.length,
    ),
    el("h1", "", unit.title),
  );
  board.append(text, tutor());
  const explanation = el("section", "explanation");
  explanation.append(
    el("h2", "", say("企鹅老师", "Professor Pip")),
    el("p", "", unit.explanation),
  );
  const example = el("details", "example");
  example.append(
    el(
      "summary",
      "",
      course.mode === "reading"
        ? say("预览练习", "Preview this exercise")
        : say("老师，能举个例子吗？", "Can you give me an example?"),
    ),
    el("p", "", unit.example),
  );
  example.hidden =
    !unit.example ||
    (course.mode === "reading" && Boolean(unit.excerpt?.choices?.length));
  stage.append(board);
  if (course.notice && index === 0)
    stage.append(el("p", "notice", course.notice));
  stage.append(explanation);
  if (unit.excerpt?.choices?.length)
    stage.append(sourceHunt(unit, index, explanation.querySelector("p")));
  stage.append(example);
  if (course.mode === "sample" && index === 1) stage.append(tideGauge());
  if (!course.local) stage.append(questions(unit, index));
  stage.append(evidence(unit));
  const continuing =
    peek === null || (peek === lesson && current.phase === "talk");
  stage.append(
    action(
      continuing
        ? say("开始答题", "Try the quiz")
        : say("返回学习进度", "Back to my progress"),
      () => {
        if (continuing) current.phase = "quiz";
        peek = null;
        render();
      },
    ),
  );
}

function check() {
  if (choice === null || current.choice !== null) return;
  finishQuestion(current, choice);
  render(true);
}

function step() {
  advance(current, lang);
  render();
}

function quiz(stage, feedback) {
  const { course, review, streak, round } = current;
  const { lesson, question, order } = activeQuestion(current);
  const unit = course.lessons[lesson];
  const q = unit.questions[question];
  const answered = current.choice !== null;
  const top = el("div", "quiz-top");
  top.append(tutor(), el("span", "", progress(current) + " · " + unit.title));
  const streakText = el(
    "strong",
    "",
    round
      ? round.position + 1 + " / " + round.items.length
      : say("连对 " + streak, streak + " in a row"),
  );
  top.append(streakText);
  const bar = el("progress");
  bar.max = round
    ? round.items.length
    : review
      ? current.misses.length
      : unit.questions.length;
  bar.value = round
    ? round.position + Number(answered)
    : review
      ? bar.max - current.queue.length - (answered ? 0 : 1)
      : question + Number(answered);
  bar.setAttribute("aria-label", progress(current));
  const options = el("div", "options");
  const primary = action(
    answered ? say("继续", "Continue") : say("确认答案", "Check answer"),
    () => (answered ? step() : check()),
  );
  primary.disabled = !answered;
  const cells = (order ?? [...q.options.keys()]).map((index, position) => {
    const label = q.options[index];
    const cell = button("", () => {
      choice = index;
      cells.forEach((b, i) =>
        b.setAttribute("aria-pressed", String(position === i)),
      );
      primary.disabled = false;
    });
    cell.append(el("kbd", "", String(position + 1)), el("span", "", label));
    cell.setAttribute("aria-pressed", String(current.choice === index));
    cell.disabled = answered;
    if (answered && index === q.answer) cell.classList.add("correct");
    if (answered && index === current.choice && index !== q.answer)
      cell.classList.add("missed");
    return cell;
  });
  options.append(...cells);
  stage.append(top, bar, el("h1", "", q.prompt), options);
  if (answered) {
    const right = current.choice === q.answer;
    const response = el("div", "feedback " + (right ? "success" : "retry"));
    response.setAttribute("role", "status");
    const heading = el(
      "h2",
      "",
      right
        ? round
          ? say("答对了！", "Correct!")
          : say("答对了！", "Correct! ") + (review ? "+5 XP" : "+10 XP")
        : say("再想一想，稍后重试。", "Let’s try this one again later."),
    );
    response.append(tutor(), heading);
    if (!right)
      response.append(
        el(
          "strong",
          "",
          say("正确答案是 ", "The answer is ") + q.options[q.answer],
        ),
      );
    response.append(el("p", "", q.feedback));
    const memory = current.memory[lesson + "-" + question];
    if (memory)
      response.append(
        el(
          "small",
          "memory",
          memory.streak === 2
            ? say(
                "连续答对两次，已移出薄弱项。",
                "Two correct in a row. This question is out of focus practice.",
              )
            : say(
                "薄弱项 · 连续答对 " + memory.streak + " / 2 次",
                "Focus practice · " + memory.streak + " / 2 correct in a row",
              ),
        ),
      );
    const source = evidence(unit);
    if (!right && unit.excerpt) source.open = true;
    stage.append(response, source);
    if (feedback && right) celebrate(response);
  }
  stage.append(primary);
  if (feedback) {
    primary.focus({ preventScroll: true });
    primary.scrollIntoView({ block: "nearest" });
  }
}

function celebrate(host) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 15; i++) {
    const confetti = el("i", "confetti");
    host.append(confetti);
    const theta = (i * 2 * Math.PI) / 15;
    const radius = 40 + 28 * (i % 3);
    const a = confetti.animate(
      [
        { transform: "translate(0,0)" },
        {
          transform:
            "translate(" +
            radius * Math.cos(theta) +
            "px," +
            (radius * Math.sin(theta) - 45) +
            "px) rotate(215deg)",
          opacity: 0,
        },
      ],
      { duration: 670, easing: "ease-out" },
    );
    a.onfinish = () => confetti.remove();
  }
}
function summary(stage) {
  const { course, misses, xp, best } = current;
  const count = course.lessons.reduce((n, l) => n + l.questions.length, 0);
  const board = el("div", "board lesson finish");
  const title = el("div");
  title.append(
    el("small", "", course.title),
    el("h1", "", say("课程完成！", "Course complete!")),
  );
  board.append(title, tutor());
  const stats = el("div", "stats");
  for (const [number, label] of [
    [xp, "XP"],
    [count - misses.length + " / " + count, say("首次答对", "First try")],
    [best, say("最长连对", "Best streak")],
  ]) {
    const stat = el("div");
    stat.append(el("strong", "", String(number)), el("span", "", label));
    stats.append(stat);
  }
  stage.append(board, stats);
  stage.append(practicePanel());
  const visited = course.lessons.flatMap((unit, index) =>
    unit.excerpt?.choices?.length ? [index] : [],
  );
  if (visited.length) {
    const n = visited.filter((i) => current.traced?.[i]).length;
    const journal = el("section", "hunt");
    journal.append(
      el(
        "h2",
        "",
        say("原文核对", "Evidence found") + " · " + n + " / " + visited.length,
      ),
    );
    for (const i of visited) {
      const unit = course.lessons[i];
      journal.append(
        button(
          (current.traced?.[i] ? "✓ " : "○ ") + unit.title,
          () => {
            peek = i;
            render();
          },
          "jump-source",
        ),
      );
    }
    stage.append(journal);
  }
  if (misses.length) {
    stage.append(el("h2", "", say("已订正的题目", "Questions you corrected")));
    for (const [l, q] of misses) {
      const item = course.lessons[l].questions[q];
      const details = el("details", "evidence");
      details.append(
        el("summary", "", item.prompt),
        el("p", "", item.options[item.answer]),
        el("p", "", item.feedback),
      );
      stage.append(details);
    }
  }
  stage.append(action(say("返回课堂首页", "Back to classroom"), home));
  if (!current.celebrated) {
    celebrate(board);
    current.celebrated = true;
    save();
  }
}
function render(feedback = false) {
  stopTutor();
  choice = null;
  save();
  score();
  renderPath();
  const stage = $("stage");
  stage.replaceChildren();
  if (current.phase === "talk" || peek !== null) talk(stage);
  else if (current.phase === "puzzle") puzzle(stage);
  else if (current.phase === "quiz" || current.phase === "practice")
    quiz(stage, feedback);
  else summary(stage);
  if (!feedback) {
    const title = stage.querySelector("h1");
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}
document.addEventListener("keydown", (event) => {
  if (
    !current ||
    event.repeat ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.isComposing
  )
    return;
  if (event.target.closest("textarea,input,form")) return;
  if (current.phase === "puzzle" && peek === null && !current.game.solved) {
    if (event.key === "Backspace") {
      event.preventDefault();
      document.querySelector(".undo")?.click();
      return;
    }
    if (/^[1-6]$/.test(event.key)) {
      event.preventDefault();
      document
        .querySelectorAll(".pieces button")
        [Number(event.key) - 1]?.click();
      return;
    }
  }
  if (event.key === "Escape") {
    if (peek !== null) {
      peek = null;
      render();
    } else home();
    return;
  }
  if (
    (current.phase === "quiz" || current.phase === "practice") &&
    current.choice === null &&
    peek === null &&
    /^[1-9]$/.test(event.key)
  ) {
    const cell =
      document.querySelectorAll(".options button")[Number(event.key) - 1];
    if (cell) {
      event.preventDefault();
      cell.click();
    }
  }
  if (
    event.key === "Enter" &&
    (!event.target.closest("button,summary,a") ||
      event.target.closest(".options,.pieces"))
  ) {
    event.preventDefault();
    document.querySelector(".advance")?.click();
  }
});
switchTo("file");
home();

// One board per lesson. Pointer users can drag to a position, and every operation also
// works by tapping a tile or using the number row. Save after each move, including hints.
function puzzle(stage) {
  const { course, lesson, game } = current;
  const unit = course.lessons[lesson];
  const heading = el("div", "puzzle-title");
  heading.append(
    el("small", "", unit.title),
    el("h1", "", say("关键句拼图", "Sentence puzzle")),
  );
  const guide = el("div", "coach");
  const speech = el("p");
  speech.setAttribute("role", "status");
  guide.append(tutor(), speech);
  const desk = el("div", "puzzle");
  const line = el("div", "line");
  const parts = el("div", "pieces");
  const progress = el("strong");
  const caption = el("div", "puzzle-label");
  caption.append(el("span", "", say("你的句子", "Your sentence")), progress);
  line.setAttribute("role", "group");
  line.setAttribute("aria-label", say("拼句区", "Sentence area"));
  const controls = el("div", "puzzle-actions");
  const undo = button(
    say("撤销", "Undo"),
    () => change(() => game.placed.pop()),
    "undo",
  );
  const reset = button(say("清空", "Clear"), () =>
    change(() => {
      game.placed = [];
    }),
  );
  const hint = button(
    say("提示下一块", "Hint · Next piece"),
    () => change(() => evaluatePuzzle(game, true)),
    "hint",
  );
  controls.append(undo, reset, hint);
  const checkOrder = action(say("检查顺序", "Check order"), () => {
    if (game.solved) {
      step();
      return;
    }
    evaluatePuzzle(game);
    draw();
    if (game.solved) celebrate(desk);
    speech.scrollIntoView({ block: "nearest" });
  });
  desk.append(caption, line, parts, controls);
  const source = evidence(unit);
  stage.append(heading, guide, desk, source, checkOrder);
  let dragged = null;
  function change(update, focus) {
    if (game.solved) return;
    game.note = "";
    update();
    draw();
    focus?.();
  }
  function place(id, before) {
    if (id === before) return;
    change(
      () => {
        const list = game.placed.filter((i) => i !== id);
        list.splice(
          before === undefined ? list.length : list.indexOf(before),
          0,
          id,
        );
        game.placed = list;
      },
      () => {
        const next = parts.querySelector("button:not(:disabled)") ?? checkOrder;
        next.focus({ preventScroll: true });
      },
    );
  }
  function draggable(tile, id) {
    tile.draggable = true;
    tile.dataset.piece = String(id);
    tile.ondragstart = (e) => {
      dragged = id;
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", game.parts[id]);
    };
    tile.ondragend = () => {
      dragged = null;
      line.classList.remove("over");
    };
  }
  line.ondragover = (e) => {
    if (dragged === null) return;
    e.preventDefault();
    line.classList.add("over");
  };
  line.ondragleave = (e) => {
    if (!line.contains(e.relatedTarget)) line.classList.remove("over");
  };
  line.ondrop = (e) => {
    e.preventDefault();
    if (dragged === null) return;
    line.classList.remove("over");
    const before = e.target.closest("button")?.dataset.piece;
    place(dragged, before === undefined ? undefined : Number(before));
    dragged = null;
  };
  function draw() {
    const { parts: tiles, placed, order, solved, note } = game;
    progress.textContent = placed.length + " / " + tiles.length;
    line.replaceChildren();
    parts.replaceChildren();
    desk.classList.toggle("solved", solved);
    guide.className = "coach " + note;
    controls.hidden = parts.hidden = solved;
    source.hidden =
      !solved || (!unit.evidence && !unit.sourceUrl && !course.sourceUrl);
    if (solved) {
      const message =
        game.hints || game.attempts
          ? say(
              "拼对啦！读一遍完整的句子，这一站的星星归你了。",
              "You got it! Read the whole idea once more. You’ve earned a star.",
            )
          : say(
              "一次拼对！拿下这颗星，继续前进。",
              "First try! You’ve earned this star.",
            );
      speech.textContent = message;
      line.append(el("span", "medal", "★"), el("p", "", tiles.join("")));
      checkOrder.textContent = say(
        "收下星星，继续",
        "Collect star and continue",
      );
    } else {
      speech.textContent =
        note === "retry"
          ? placed.length
            ? say(
                "前 " +
                  placed.length +
                  " 块顺序正确。我留住了它们，再试试剩下的。",
                "The first " +
                  placed.length +
                  " stayed in place. Try the remaining pieces again.",
              )
            : say(
                "开头还不对。回想刚才讲解的第一句，或者试试提示。",
                "Try a different opening. Think back to the lesson or ask for a hint.",
              )
          : note === "hint"
            ? say(
                "我帮你对齐了开头。从这里接下去吧！",
                "I’ve lined up the beginning. Pick up from here.",
              )
            : say(
                "按讲解的原句顺序，点按或拖入词块。点已放好的词块可取回。",
                "Tap or drag the pieces into the order used in the lesson. Tap a placed piece to take it back.",
              );
      for (const id of placed) {
        const tile = button(tiles[id].trim(), () =>
          change(
            () => {
              game.placed = placed.filter((i) => i !== id);
            },
            () =>
              parts.children[order.indexOf(id)]?.focus({ preventScroll: true }),
          ),
        );
        tile.setAttribute(
          "aria-label",
          say("取回 ", "Take back ") + tile.textContent,
        );
        draggable(tile, id);
        line.append(tile);
      }
      if (!placed.length)
        line.append(
          el(
            "span",
            "empty",
            say("从下面挑出第一块", "Pick the opening piece below"),
          ),
        );
      else if (placed.length < tiles.length)
        line.append(el("span", "slot", "+"));
      order.forEach((id, i) => {
        const tile = button("", () => place(id));
        tile.append(
          el("kbd", "", String(i + 1)),
          el("span", "", tiles[id].trim()),
        );
        tile.disabled = placed.includes(id);
        if (!tile.disabled) draggable(tile, id);
        parts.append(tile);
      });
    }
    undo.disabled = reset.disabled = !placed.length;
    hint.disabled = checkOrder.disabled = false;
    if (!solved) checkOrder.disabled = placed.length !== tiles.length;
    save();
  }
  draw();
}

function practicePanel() {
  const weak = practiceList(current, true);
  const { lastRound, stars = {} } = current;
  const section = el("section", "replay");
  const summary = el("div", "replay-header");
  summary.append(
    tutor(),
    el(
      "h2",
      "",
      weak.length
        ? say(
            "还有 " + weak.length + " 道题值得再练",
            weak.length === 1
              ? "One question needs practice"
              : weak.length + " questions need practice",
          )
        : say("知识点都过关了！", "All caught up!"),
    ),
  );
  section.append(summary);
  if (lastRound)
    section.append(
      el(
        "p",
        "last-round",
        say("上轮答对 ", "Last round · ") +
          lastRound.correct +
          " / " +
          lastRound.total,
      ),
    );
  if (Object.keys(stars).length)
    section.append(
      el(
        "p",
        "star-record",
        say("拼图星星 ", "Puzzle stars ") +
          "★ ".repeat(Object.keys(stars).length),
      ),
    );
  if (weak.length) {
    const topics = [
      ...new Set(
        weak.map(({ lesson }) => current.course.lessons[lesson].title),
      ),
    ];
    section.append(el("p", "topics", topics.join(" · ")));
  }
  section.append(
    el(
      "p",
      "",
      weak.length
        ? say(
            "连续答对两次就能移出薄弱项。再练时选项会打乱，不重复加分。",
            "Answer each missed question correctly twice in a row to clear it. Practice shuffles the choices and awards no extra XP.",
          )
        : say(
            "打乱题序和选项，看看你还能记住多少。再练不重复加分。",
            "Try again with shuffled questions and choices. Your original XP stays the same.",
          ),
    ),
  );
  const buttons = el("div", "practice-actions");
  const practice = (weakOnly) => {
    beginPractice(current, weakOnly);
    render();
  };
  if (weak.length)
    buttons.append(
      button(
        say("错题特训", "Focus practice"),
        () => practice(true),
        "focus-practice",
      ),
    );
  buttons.append(
    button(
      say("随机再练", "Mixed practice"),
      () => practice(false),
      "mixed-practice",
    ),
  );
  section.append(buttons);
  return section;
}
