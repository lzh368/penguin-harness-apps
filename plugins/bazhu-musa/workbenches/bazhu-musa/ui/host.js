// The bar around one 粑猪游戏厅 work: its title and credit, the prompt that produced it, and
// where it came from. The work itself runs unchanged in the frame below the bar.
import work from "./game-config.js";

const byId = (id) => document.getElementById(id);
const issues = "https://github.com/Prism-Shadow/penguin-harness-apps/issues";

const words = {
  en: {
    title: work.name,
    byline: "By 白龙娘 · 粑猪游戏厅",
    prompt: "Prompt",
    about: "About",
    restart: "Restart",
    close: "Close",
    copy: "Copy",
    copied: "Copied",
    copyFailed: "Select the text to copy it",
    promptNote: "As the author published it, word for word.",
    meta: () =>
      [
        `${work.model} (gray-release test)`,
        `reasoning effort ${work.effort}`,
        `${work.rounds} ${work.rounds === 1 ? "round" : "rounds"}`,
        `${work.totalTimeEn} in total`,
      ].join(" · "),
    heading: (round) => `${round.headingEn} · ${round.durationEn}`,
    aboutTitle: "About the original",
    credit: () =>
      `${work.titleOriginal} was made by 白龙娘 with ${work.model} and first published on 粑猪游戏厅 (play.gros-michel.com) on ${work.firstIngest}.`,
    details: "Original page ↗",
    source: "Original HTML ↗",
    licenceTitle: "Licence",
    licence: () =>
      "This is the author’s HTML file, unchanged. It is redistributed with credit to the author. The site publishes no licence for it, so it is not covered by this plugin’s Apache-2.0 licence, which applies only to the workbench around it." +
      (work.three
        ? ` The file bundles Three.js r${work.three.revision} (MIT licence).`
        : ""),
    genre:
      "This is an original game. It is not affiliated with or endorsed by the makers of any game named in the author’s prompt; any resemblance is limited to the genre that prompt names.",
    playingTitle: "Playing here",
    controls: work.controls,
    offline: () =>
      [
        "It runs offline in this workbench.",
        work.language === "zh" ? "Its own interface is in Chinese." : "",
        work.kind === "games"
          ? "Best scores and settings are not kept after you leave."
          : "",
      ]
        .filter(Boolean)
        .join(" "),
    // Verbatim: the takedown sentence every plugin of this collection carries, and its link.
    takedown: [
      "If the original author or a rights holder objects, open an issue at https://github.com/Prism-Shadow/penguin-harness-apps/issues or contact us, and this plugin will be removed.",
      issues,
    ],
  },
  zh: {
    title: work.zh,
    byline: "白龙娘 · 粑猪游戏厅",
    prompt: "提示词",
    about: "关于原作",
    restart: "重新开始",
    close: "关闭",
    copy: "复制",
    copied: "已复制",
    copyFailed: "请选中文字复制",
    promptNote: "按作者发布的原文逐字收录。",
    meta: () =>
      [
        `${work.model} 灰测`,
        `推理强度 ${work.effort}`,
        `共 ${work.rounds} 轮`,
        `总耗时 ${work.totalTime}`,
      ].join(" · "),
    heading: (round) => `${round.heading} · ${round.duration}`,
    aboutTitle: "关于原作",
    credit: () =>
      `「${work.titleOriginal}」由白龙娘使用 ${work.model} 创作，于 ${work.firstIngest} 首次发布在粑猪游戏厅（play.gros-michel.com）。`,
    details: "作品页面 ↗",
    source: "原始 HTML ↗",
    licenceTitle: "授权",
    licence: () =>
      "这里运行的是原作者的 HTML 文件，未作任何改动，注明作者后再分发。原站未发布许可，因此它不适用本插件的 Apache-2.0 许可；该许可仅涵盖外层工作台。" +
      (work.three
        ? `文件内含 Three.js r${work.three.revision}（MIT 许可）。`
        : ""),
    genre:
      "本作为原创游戏，与作者提示词中提到的任何游戏及其厂商均无关联，也未获其认可；相似之处仅限于提示词所指的游戏类型。",
    playingTitle: "在这里游玩",
    controls: work.controlsZh,
    offline: () =>
      [
        "作品在本工作台内离线运行。",
        work.language === "en" ? "作品自身的界面为英文。" : "",
        work.kind === "games" ? "离开后不会保留最高分和设置。" : "",
      ].join(""),
    // Verbatim: the takedown sentence every plugin of this collection carries, and its link.
    takedown: [
      "如原作者或权利人认为侵权，请提交 issue 或联系我们，我们会删除本插件。",
      "提交 issue",
    ],
  },
};

let parentRoot;
try {
  if (window.parent !== window)
    parentRoot = window.parent.document.documentElement;
} catch {}
const language = () =>
  /^(zh|cmn)/i.test(parentRoot?.lang || navigator.language) ? "zh" : "en";
let lang = language();

const text = (id, value) => (byId(id).textContent = value);

function label(button, value) {
  const span = button.querySelector("span");
  if (span) span.textContent = value;
  button.title = value;
  button.setAttribute("aria-label", value);
}

/** Shows a sentence with one phrase of it linked. */
function linked(id, [sentence, phrase], href) {
  const at = sentence.indexOf(phrase);
  const link = document.createElement("a");
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = phrase;
  byId(id).replaceChildren(
    sentence.slice(0, at),
    link,
    sentence.slice(at + phrase.length),
  );
}

async function copy(textToCopy, button) {
  const w = words[lang];
  let done = false;
  try {
    await navigator.clipboard.writeText(textToCopy);
    done = true;
  } catch {
    // The app may not delegate clipboard access to its frames; fall back to a selection.
    const area = document.createElement("textarea");
    area.value = textToCopy;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    try {
      done = document.execCommand("copy");
    } catch {}
    area.remove();
  }
  button.textContent = done ? w.copied : w.copyFailed;
  setTimeout(() => (button.textContent = words[lang].copy), 1600);
}

function renderRounds() {
  const w = words[lang];
  byId("rounds").replaceChildren(
    ...work.prompts.map((round) => {
      const section = document.createElement("section");
      const head = document.createElement("div");
      head.className = "round-head";
      const title = document.createElement("h3");
      title.textContent = w.heading(round);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "copy";
      button.textContent = w.copy;
      button.onclick = () => copy(round.prompt, button);
      head.append(title, button);
      const body = document.createElement("pre");
      body.lang = /[一-鿿]/.test(round.prompt) ? "zh-CN" : "en";
      body.textContent = round.prompt;
      section.append(head, body);
      return section;
    }),
  );
}

function update() {
  const w = words[lang];
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  document.title = w.title;
  text("name", w.title);
  text("byline", w.byline);
  label(byId("open-prompt"), w.prompt);
  label(byId("open-about"), w.about);
  label(byId("restart"), w.restart);
  for (const button of document.querySelectorAll("[data-close]"))
    label(button, w.close);
  byId("work").title = w.title;

  text("prompt-title", w.prompt);
  text("prompt-meta", w.meta());
  text("prompt-note", w.promptNote);
  renderRounds();

  text("about-title", w.aboutTitle);
  text("credit", w.credit());
  text("details", w.details);
  text("source", w.source);
  text("licence-title", w.licenceTitle);
  text("licence", w.licence());
  byId("genre").hidden = !work.genre;
  text("genre", w.genre);
  text("playing-title", w.playingTitle);
  text("controls", w.controls);
  text("offline", w.offline());
  linked("takedown", w.takedown, issues);
}

byId("details").href = work.urls.details;
byId("source").href = work.urls.source;

function open(id) {
  const dialog = byId(id);
  if (!dialog.open) dialog.showModal();
}
byId("open-prompt").onclick = () => open("prompt");
byId("open-about").onclick = () => open("about");
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("click", (event) => {
    // A click on the backdrop lands on the dialog itself, outside its sheet.
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", giveKeys);
}
for (const button of document.querySelectorAll("[data-close]"))
  button.onclick = () => button.closest("dialog").close();

// The keyboard. A work reads keys on its own window, which gets them only while its frame has
// the focus. Opened on its own, this page has the focus, and focusing the work's frame is enough.
// In PenguinHarness this page is itself a frame that the browser has not focused, and focusing
// the work from here does nothing until this page's own frame has the focus. The app serves this
// page from its own origin, so the bar focuses its frame element in the app first.
// A click cannot be relied on either: many works cancel `pointerdown` on their canvas, and that
// also cancels the focus a click would move into their frame. So while the work does not have
// the keys, a clear layer covers it, and the first click on the layer gives them to the work.
const shield = byId("shield");

function workHasKeys() {
  return document.hasFocus() && document.activeElement === byId("work");
}

function syncShield() {
  shield.hidden = workHasKeys();
}

// `frameElement` is null on its own and in a page of another origin: there is nothing above to
// focus, and nothing to check.
function giveKeys() {
  window.frameElement?.focus({ preventScroll: true });
  byId("work").focus({ preventScroll: true });
  syncShield();
}

/** Whether this page is on screen, not in a hidden tab or a minimized window of the app. */
function shown() {
  return (
    window.frameElement?.checkVisibility?.({ visibilityProperty: true }) ?? true
  );
}

// On the click, not the press: the browser settles its own focus for a press after the press's
// handlers have run, which would take the keys back from the work.
shield.addEventListener("click", giveKeys);
// Nothing tells this page when the focus leaves the work for the app around it.
setInterval(syncShield, 250);

// Keys go to the work as soon as it opens, as they would in its own tab. A page that opens out of
// sight leaves the focus where it is.
const openKeys = () => (shown() ? giveKeys() : syncShield());

function watchFrame(frame) {
  frame.addEventListener("load", openKeys);
}
watchFrame(byId("work"));
// The work may have loaded before this module ran, and its load event with it.
openKeys();
byId("restart").onclick = () => {
  const old = byId("work");
  const fresh = old.cloneNode(false);
  watchFrame(fresh);
  old.replaceWith(fresh);
};

function refreshLanguage() {
  const next = language();
  if (next === lang) return;
  lang = next;
  update();
}
if (parentRoot)
  new MutationObserver(refreshLanguage).observe(parentRoot, {
    attributes: true,
    attributeFilter: ["lang"],
  });
window.addEventListener("languagechange", refreshLanguage);
update();
