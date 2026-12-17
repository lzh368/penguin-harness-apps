// Design Style Library: a gallery of the style Skills this workbench carries. Pick styles, then
// choose the Agent of the Project to install them on in a confirmation dialog; uninstalling asks
// the same way. The handler does the copying.

import {
  planInstall,
  planUninstall,
  startupPrompt,
  uninstallTargets,
} from "./plan.js";

const API = "../api";

const zh = () => (document.documentElement.lang || "en").startsWith("zh");
const t = (en, cn) => (zh() ? cn : en);
const list = (names) => names.join(t(", ", "、"));

const node = (tag, attrs = {}, ...children) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on") && typeof v === "function")
      el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...children.filter((c) => c != null && c !== false));
  return el;
};

// Like replaceChildren, but skips the null and false a conditional child leaves behind.
const fill = (el, ...children) =>
  el.replaceChildren(...children.filter((c) => c != null && c !== false));

// 16px line icons, drawn on a 24 grid with the stroke the host uses.
const PATHS = {
  install: "M12 4v11M7 10l5 5 5-5M5 20h14",
  remove: "M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13",
  check: "M5 12.5l4.5 4.5L19 7.5",
  copy: "M9 9h10v11H9zM5 15V4h10",
  external:
    "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  close: "M6 6l12 12M18 6L6 18",
};
const icon = (name) => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "ds-glyph");
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", PATHS[name]);
  svg.append(p);
  return svg;
};

const STATE_LABEL = {
  installed: ["Installed", "已安装"],
  outdated: ["Update available", "有新版本"],
  edited: ["Changed on this Agent", "已在该 Agent 上修改"],
  foreign: ["Name taken by another Skill", "同名 Skill 已存在"],
  absent: ["Not installed", "未安装"],
};
const label = (state) => t(...STATE_LABEL[state]);

const data = { styles: [], agents: [], installs: {} };
const selected = new Set();
let message = null; // { tone, text }
let detail = null; // style name shown in the detail dialog
let flow = null; // the install or uninstall dialog's state

const styleOf = (name) => data.styles.find((s) => s.name === name);
const brandOf = (name) => styleOf(name)?.brand ?? name;
const agentOf = (agentId) => data.agents.find((a) => a.agentId === agentId);
const agentLabel = (agent) =>
  agent.self
    ? `${agent.name} ${t("(this Agent)", "（当前 Agent）")}`
    : agent.name;
const stateFor = (agentId, name) => data.installs[agentId]?.[name] ?? "absent";
const holders = (name) => uninstallTargets(data.agents, data.installs, name);
const previewUrl = (style) =>
  `${API}/styles/${style.name}/preview.webp?v=${encodeURIComponent(style.version)}`;
const exampleUrl = (style) =>
  `${API}/styles/${style.name}/example.html?v=${encodeURIComponent(style.version)}`;

// Images are made once so a redraw never reloads or flashes them.
const covers = new Map();
const coverOf = (style) => {
  if (!covers.has(style.name))
    covers.set(
      style.name,
      node("img", {
        src: previewUrl(style),
        alt: "",
        loading: "lazy",
        decoding: "async",
      }),
    );
  return covers.get(style.name);
};

async function call(path, body) {
  const res = await fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
  return json;
}

async function load() {
  try {
    Object.assign(data, await call("/overview"));
    message = null;
  } catch (err) {
    message = { tone: "danger", text: err.message };
  }
  render();
}

// --- copying a startup prompt ---

function selectText(el) {
  const range = document.createRange();
  range.selectNodeContents(el);
  const selection = getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

/** Copies `text`; inside a frame without clipboard access, selects it for the person to copy. */
async function copyPrompt(text, textEl, button) {
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    selectText(textEl);
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
  }
  const words = button.querySelector("span");
  if (copied) {
    words.textContent = t("Copied", "已复制");
    button.replaceChild(icon("check"), button.querySelector("svg"));
  } else {
    selectText(textEl);
    words.textContent = /Mac/.test(navigator.platform)
      ? t("Press ⌘C", "按 ⌘C 复制")
      : t("Press Ctrl+C", "按 Ctrl+C 复制");
  }
  clearTimeout(button.reset);
  button.reset = setTimeout(() => {
    words.textContent = t("Copy", "复制");
    button.replaceChild(icon("copy"), button.querySelector("svg"));
  }, 1800);
}

function promptBox(style) {
  const text = startupPrompt(style.name, zh());
  const textEl = node("p", { class: "ds-prompt-text" }, text);
  const button = node(
    "button",
    {
      type: "button",
      class: "ds-copy",
      "aria-label": t(
        `Copy the startup prompt for ${style.brand}`,
        `复制 ${style.brand} 的启动提示词`,
      ),
      onclick: () => copyPrompt(text, textEl, button),
    },
    icon("copy"),
    node("span", {}, t("Copy", "复制")),
  );
  return node("div", { class: "ds-prompt" }, textEl, button);
}

// --- the install and uninstall dialog ---

const flowDialog = node("dialog", { class: "ds-flow" });
// While a change is being sent the dialog stays open, so its outcome has somewhere to show.
flowDialog.addEventListener("cancel", (event) => {
  if (flow?.step === "busy") event.preventDefault();
});
flowDialog.addEventListener("close", () => {
  const done = flow?.step === "done";
  flow = null;
  if (done) render();
});

function openInstall(names) {
  flow = { kind: "install", names, agentId: null, step: "choose" };
  renderFlow();
  flowDialog.showModal();
}

function openUninstall(name) {
  flow = { kind: "uninstall", names: [name], agentId: null, step: "choose" };
  renderFlow();
  flowDialog.showModal();
}

/** One Agent's state of the chosen styles, in a few words. */
function summary(agentId, names) {
  if (names.length === 1) return label(stateFor(agentId, names[0]));
  const counts = new Map();
  for (const name of names) {
    const state = stateFor(agentId, name);
    counts.set(state, (counts.get(state) ?? 0) + 1);
  }
  if (counts.size === 1 && counts.has("absent")) return label("absent");
  return [...counts]
    .filter(([state]) => state !== "absent")
    .map(([state, n]) => `${n} ${label(state)}`)
    .join(" · ");
}

function flowPlan() {
  if (!flow.agentId) return null;
  const states = data.installs[flow.agentId];
  return flow.kind === "install"
    ? planInstall(states, flow.names)
    : planUninstall(states, flow.names[0]);
}

async function confirmFlow() {
  const plan = flowPlan();
  if (!plan?.request || flow.step !== "choose") return;
  const { kind, agentId } = flow;
  flow.step = "busy";
  renderFlow();
  try {
    const res = await call(`/${kind}`, { agentId, ...plan.request });
    data.installs[agentId] = res.installs;
    const refused = res.results
      .filter((r) => r.refused)
      .map((r) => brandOf(r.name));
    if (kind === "install") {
      for (const r of res.results) if (!r.refused) selected.delete(r.name);
      flow.step = "done";
      flow.installed = res.results.filter((r) => !r.refused).map((r) => r.name);
      flow.refused = refused;
      renderFlow();
    } else {
      message = refused.length
        ? {
            tone: "danger",
            text: t(
              `Not removed: ${list(refused)}`,
              `未移除：${list(refused)}`,
            ),
          }
        : {
            tone: "success",
            text: t(
              `Removed ${flow.names[0]} from ${agentOf(agentId).name}.`,
              `已从 ${agentOf(agentId).name} 移除 ${flow.names[0]}。`,
            ),
          };
      flowDialog.close();
    }
  } catch (err) {
    flow.step = "choose";
    flow.error = err.message;
    renderFlow();
  }
  render();
}

function flowTitle() {
  const { kind, names } = flow;
  if (kind === "uninstall")
    return t(`Uninstall ${brandOf(names[0])}`, `卸载 ${brandOf(names[0])}`);
  return names.length === 1
    ? t(`Install ${brandOf(names[0])}`, `安装 ${brandOf(names[0])}`)
    : t(`Install ${names.length} styles`, `安装 ${names.length} 种风格`);
}

/** What confirming will do, said before it is done. */
function flowSummary(plan) {
  const agent = agentOf(flow.agentId)?.name ?? "";
  const lines = [];
  const line = (text, tone) =>
    lines.push(node("p", { "data-tone": tone }, text));
  if (flow.kind === "uninstall") {
    line(
      t(
        `Remove ${flow.names[0]} from ${agent}.`,
        `从 ${agent} 移除 ${flow.names[0]}。`,
      ),
    );
    if (plan.losesEdits)
      line(
        t(
          "Its files were changed on this Agent; those changes are lost.",
          "它的文件在该 Agent 上被修改过，这些修改会丢失。",
        ),
        "attention",
      );
    return lines;
  }
  const n = plan.copy.length;
  if (n === 0) {
    line(
      t(
        `Already installed on ${agent}. Nothing to do.`,
        `已安装在 ${agent} 上，无需操作。`,
      ),
    );
    return lines;
  }
  line(
    n === 1
      ? t(
          `Install ${brandOf(plan.copy[0])} on ${agent}: it takes effect from its next new Session.`,
          `把 ${brandOf(plan.copy[0])} 安装到 ${agent}，从它的下一个新会话起生效。`,
        )
      : t(
          `Install ${n} styles on ${agent}: they take effect from its next new Session.`,
          `把 ${n} 种风格安装到 ${agent}，从它的下一个新会话起生效。`,
        ),
  );
  const names = (list_) => list(list_.map(brandOf));
  if (plan.updates.length)
    line(
      t(
        `Updated to this version: ${names(plan.updates)}`,
        `更新到当前版本：${names(plan.updates)}`,
      ),
      "muted",
    );
  if (plan.already.length)
    line(
      t(
        `Already installed, left as is: ${names(plan.already)}`,
        `已安装，保持不变：${names(plan.already)}`,
      ),
      "muted",
    );
  if (plan.taken.length)
    line(
      t(
        `Replaces a Skill of the same name that this app did not install: ${names(plan.taken)}`,
        `替换并非本应用安装的同名 Skill：${names(plan.taken)}`,
      ),
      "attention",
    );
  if (plan.edited.length)
    line(
      t(
        `Overwrites changes made on this Agent: ${names(plan.edited)}`,
        `覆盖在该 Agent 上做的修改：${names(plan.edited)}`,
      ),
      "attention",
    );
  return lines;
}

function renderFlow() {
  if (!flow) return;
  const closeButton = node(
    "button",
    {
      type: "button",
      class: "ds-icon",
      title: t("Close", "关闭"),
      "aria-label": t("Close", "关闭"),
      disabled: flow.step === "busy",
      onclick: () => flowDialog.close(),
    },
    icon("close"),
  );
  if (flow.step === "done") {
    const agent = agentOf(flow.agentId)?.name ?? "";
    fill(
      flowDialog,
      node(
        "header",
        { class: "ds-flow-head" },
        node("h2", {}, t(`Installed on ${agent}`, `已安装到 ${agent}`)),
        closeButton,
      ),
      node(
        "p",
        {},
        t(
          `Next: copy the startup prompt and send it in a new Session of ${agent}.`,
          `下一步：复制启动提示词，在 ${agent} 的新会话中发送。`,
        ),
      ),
      ...flow.installed.map((name) => {
        const style = styleOf(name);
        return node(
          "section",
          { class: "ds-next" },
          node("h3", {}, style.brand),
          promptBox(style),
        );
      }),
      flow.refused.length
        ? node(
            "p",
            { "data-tone": "danger" },
            t(
              `Not installed: ${list(flow.refused)}`,
              `未安装：${list(flow.refused)}`,
            ),
          )
        : null,
      node(
        "div",
        { class: "ds-actions" },
        node(
          "button",
          {
            type: "button",
            class: "wb-primary",
            onclick: () => flowDialog.close(),
          },
          t("Done", "完成"),
        ),
      ),
    );
    return;
  }
  const uninstall = flow.kind === "uninstall";
  const agents = uninstall ? holders(flow.names[0]) : data.agents;
  const busy = flow.step === "busy";
  const plan = flowPlan();
  const choices = agents.map((agent) =>
    node(
      "li",
      {},
      node(
        "label",
        { class: "ds-choice" },
        node("input", {
          type: "radio",
          name: "agent",
          value: agent.agentId,
          checked: flow.agentId === agent.agentId,
          disabled: busy,
          onchange: () => {
            flow.agentId = agent.agentId;
            flow.error = null;
            renderFlow();
          },
        }),
        node(
          "span",
          { class: "ds-choice-name", title: agentLabel(agent) },
          agentLabel(agent),
        ),
        node(
          "span",
          { class: "ds-choice-state" },
          summary(agent.agentId, flow.names),
        ),
      ),
    ),
  );
  fill(
    flowDialog,
    node(
      "header",
      { class: "ds-flow-head" },
      node("h2", {}, flowTitle()),
      closeButton,
    ),
    node(
      "p",
      { class: "ds-muted" },
      uninstall
        ? t(
            "Choose the Agent to remove it from.",
            "选择要从哪个 Agent 上移除。",
          )
        : t("Choose the Agent to install on.", "选择要安装到的 Agent。"),
    ),
    node("ul", { class: "wb-rows ds-choices" }, ...choices),
    node(
      "div",
      { class: "ds-summary", "aria-live": "polite" },
      ...(plan ? flowSummary(plan) : []),
    ),
    flow.error ? node("p", { "data-tone": "danger" }, flow.error) : null,
    node(
      "div",
      { class: "ds-actions" },
      node(
        "button",
        { type: "button", disabled: busy, onclick: () => flowDialog.close() },
        t("Cancel", "取消"),
      ),
      node(
        "button",
        {
          type: "button",
          class: uninstall ? "ds-danger" : "wb-primary",
          disabled: busy || !plan?.request,
          onclick: confirmFlow,
        },
        uninstall ? t("Uninstall", "卸载") : t("Install", "安装"),
      ),
    ),
  );
}

// --- gallery and detail ---

function installedMark(style) {
  const on = holders(style.name);
  if (on.length === 0) return null;
  const text = t(
    `Installed on ${list(on.map((a) => a.name))}`,
    `已安装到 ${list(on.map((a) => a.name))}`,
  );
  return node(
    "span",
    {
      class: "ds-state",
      "data-tone": "success",
      title: text,
      role: "img",
      "aria-label": text,
    },
    icon("check"),
  );
}

function actionButtons(style) {
  const button = (glyph, text, onclick) =>
    node(
      "button",
      {
        type: "button",
        class: "ds-icon",
        title: text,
        "aria-label": `${text} ${style.brand}`,
        onclick: (event) => {
          event.stopPropagation();
          onclick();
        },
      },
      icon(glyph),
    );
  return [
    holders(style.name).length
      ? button("remove", t("Uninstall…", "卸载…"), () =>
          openUninstall(style.name),
        )
      : null,
    button("install", t("Install…", "安装…"), () => openInstall([style.name])),
  ];
}

function card(style) {
  const checked = selected.has(style.name);
  return node(
    "article",
    { class: "ds-card" + (checked ? " is-selected" : "") },
    node(
      "button",
      {
        type: "button",
        class: "ds-cover",
        "aria-label": t(`Open ${style.brand}`, `查看 ${style.brand}`),
        onclick: () => openDetail(style.name),
      },
      coverOf(style),
    ),
    node(
      "div",
      { class: "ds-row" },
      node("input", {
        type: "checkbox",
        checked,
        "aria-label": t(`Select ${style.brand}`, `选择 ${style.brand}`),
        onchange: (event) => {
          if (event.target.checked) selected.add(style.name);
          else selected.delete(style.name);
          render();
        },
      }),
      node(
        "span",
        {
          class: "ds-name",
          title: `${style.brand} · ${zh() ? style.zh : style.en}`,
        },
        node("strong", {}, style.brand),
        node("span", { class: "ds-tag" }, zh() ? style.zh : style.en),
      ),
      installedMark(style),
      ...actionButtons(style),
    ),
  );
}

const detailDialog = node("dialog", { class: "ds-detail" });
detailDialog.addEventListener("close", () => {
  detail = null;
});
detailDialog.addEventListener("click", (event) => {
  if (event.target === detailDialog) detailDialog.close();
});
function openDetail(name) {
  detail = name;
  renderDetail();
  detailDialog.showModal();
  detailDialog.querySelector(".ds-full")?.scrollTo(0, 0);
}

function renderDetail() {
  const style = styleOf(detail);
  if (!style) return;
  const scroll = detailDialog.querySelector(".ds-full")?.scrollTop ?? 0;
  const rows = data.agents.map((agent) => {
    const state = stateFor(agent.agentId, style.name);
    return node(
      "li",
      { class: "ds-agent" },
      node(
        "span",
        { class: "ds-agent-name", title: agentLabel(agent) },
        agentLabel(agent),
      ),
      node(
        "span",
        { class: "ds-agent-state", "data-state": state },
        label(state),
      ),
    );
  });
  fill(
    detailDialog,
    node(
      "div",
      {
        class: "ds-full",
        tabindex: "0",
        "aria-label": t("Reference card", "参考卡片"),
      },
      node("img", {
        src: previewUrl(style),
        alt: t(`${style.brand} reference card`, `${style.brand} 参考卡片`),
      }),
    ),
    node(
      "section",
      { class: "ds-info" },
      node(
        "header",
        { class: "ds-info-head" },
        node(
          "h2",
          {},
          style.brand,
          node("span", { class: "ds-tag" }, zh() ? style.zh : style.en),
        ),
        node(
          "button",
          {
            type: "button",
            class: "ds-icon",
            title: t("Close", "关闭"),
            "aria-label": t("Close", "关闭"),
            onclick: () => detailDialog.close(),
          },
          icon("close"),
        ),
      ),
      node("p", {}, zh() ? style.descriptionZh : style.description),
      node(
        "div",
        { class: "ds-detail-actions" },
        node(
          "button",
          {
            type: "button",
            class: "wb-primary",
            onclick: () => openInstall([style.name]),
          },
          t("Install…", "安装…"),
        ),
        holders(style.name).length
          ? node(
              "button",
              { type: "button", onclick: () => openUninstall(style.name) },
              t("Uninstall…", "卸载…"),
            )
          : null,
        node(
          "a",
          {
            href: exampleUrl(style),
            target: "_blank",
            rel: "noopener",
            class: "ds-link",
          },
          t("Open the example page", "打开示例页"),
          icon("external"),
        ),
      ),
      node("h3", {}, t("Startup prompt", "启动提示词")),
      promptBox(style),
      node("h3", {}, t("Agents", "Agent")),
      node("ul", { class: "wb-rows ds-agents" }, ...rows),
      node(
        "p",
        { class: "wb-muted ds-note" },
        t(
          `Skill ${style.name}. Inspired by the public design language of ${style.brand}; trademarks belong to their owners.`,
          `Skill 名称 ${style.name}。灵感来自 ${style.brand} 公开的设计语言，商标归其所有者。`,
        ),
      ),
    ),
  );
  const full = detailDialog.querySelector(".ds-full");
  if (full) full.scrollTop = scroll;
}

function render() {
  document.title = t("Design Style Library", "设计风格库");
  const count = selected.size;
  fill(
    page,
    node(
      "header",
      { class: "ds-head" },
      node("span", { class: "ds-logo", "aria-hidden": "true" }),
      node("h1", {}, t("Design Style Library", "设计风格库")),
      node(
        "button",
        {
          type: "button",
          class: "wb-primary",
          disabled: count === 0,
          onclick: () =>
            openInstall(
              data.styles.map((s) => s.name).filter((n) => selected.has(n)),
            ),
        },
        count
          ? t(`Install selected (${count})…`, `安装所选（${count}）…`)
          : t("Install selected…", "安装所选…"),
      ),
    ),
    node(
      "p",
      { class: "ds-hint", role: "status", "data-tone": message?.tone },
      message
        ? message.text
        : t(
            "Select styles, then choose the Agent to install them on. Each style is a Skill copied into that Agent.",
            "勾选风格后再选择要安装到的 Agent。每种风格是一个复制到该 Agent 里的 Skill。",
          ),
    ),
    node("div", { class: "ds-grid" }, ...data.styles.map(card)),
  );
  if (detail) renderDetail();
  if (flow && flow.step !== "busy") renderFlow();
}

// The dialogs stay in place across redraws: taking an open modal out of the document closes it.
const page = node("main", { class: "ds-page" });
document.body.append(page, detailDialog, flowDialog);
new MutationObserver(render).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["lang"],
});
render();
load();
