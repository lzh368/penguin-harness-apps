// PyBot Self-Evolution Workbench — Split-pane Interactive UI.
// Left pane: millisecond local pure-Python multi-turn chat + bad-case repair trigger.
// Right pane: white-box trace & source inspector, module editor & test runner,
// and Agent-driven batch self-evolution dashboard with SVG progression chart.

const isZh = () =>
  (document.documentElement.lang || navigator.language || "zh")
    .toLowerCase()
    .startsWith("zh");
const t = (en, zh) => (isZh() ? zh : en);

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2), v);
    } else if (
      k === "value" &&
      (tag === "input" || tag === "textarea" || tag === "select")
    ) {
      node.value = String(v);
    } else if (k === "checked" && tag === "input") {
      node.checked = Boolean(v);
    } else {
      node.setAttribute(k, String(v));
    }
  }
  for (const ch of children.flat()) {
    if (ch == null || ch === false) continue;
    node.append(typeof ch === "string" ? document.createTextNode(ch) : ch);
  }
  return node;
}

async function api(path, opts = {}) {
  const res = await fetch("../api" + path, { cache: "no-store", ...opts });
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    const data = await res.json();
    if (!res.ok) {
      let msg = data.error || `HTTP ${res.status}`;
      if (Array.isArray(data.violations) && data.violations.length > 0) {
        const first = data.violations
          .slice(0, 3)
          .map((v) => `${v.file}:${v.line} ${v.message}`)
          .join("; ");
        msg += ` (${first})`;
      }
      throw new Error(msg);
    }
    return data;
  }
  if (!res.ok) throw new Error((await res.text()) || `HTTP ${res.status}`);
  return res;
}

// --- Client State ------------------------------------------------------------
let state = null;
let selectedTurnId = null;
let repairOpenTurnId = null;
let activeTab = "trace"; // "trace" | "modules" | "evolution"
let filesList = [];
let activeFilePath = null;
let activeFileContent = "";
let activeJob = null;
let pollTimer = null;
let pollGen = 0;
let toastTimer = null;

function showToast(msg) {
  const prev = document.querySelector(".pb-toast");
  if (prev) prev.remove();
  const box = el("div", { class: "pb-toast", role: "status" }, msg);
  document.body.append(box);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.remove(), 3200);
}

// --- Persistent Shell (never nukes chat input focus) -------------------------
const headerStats = el("div", { class: "pb-stats" });
const headerTitle = el("h1", {}, "PyBot Workbench");
const chatScroll = el("div", { class: "pb-chat-scroll" });
const rightTabsBar = el("div", { class: "pb-tabs" });
const rightPanel = el("div", { class: "pb-panel" });

const zipFileInput = el("input", {
  type: "file",
  accept: ".zip",
  style: "display:none",
  onchange: async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const name = file.name.replace(/\.zip$/i, "");
      await api(`/bot/import?name=${encodeURIComponent(name)}`, {
        method: "POST",
        headers: { "content-type": "application/zip" },
        body: buf,
      });
      selectedTurnId = null;
      showToast(t(`Imported ${name}`, `已导入规则包：${name}`));
      await refreshAll();
    } catch (err) {
      showToast(t(`Import failed: ${err.message}`, `导入失败：${err.message}`));
    } finally {
      e.target.value = "";
    }
  },
});

const evalFileInput = el("input", {
  type: "file",
  accept: ".json",
  style: "display:none",
  onchange: async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const cases = Array.isArray(parsed) ? parsed : parsed.cases;
      const name = parsed.name || file.name.replace(/\.json$/i, "");
      await api("/eval/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, cases }),
      });
      showToast(t(`Imported eval suite: ${name}`, `已导入评测集：${name}`));
      await refreshAll();
    } catch (err) {
      showToast(
        t(
          `Eval import failed: ${err.message}`,
          `评测集导入失败：${err.message}`,
        ),
      );
    } finally {
      e.target.value = "";
    }
  },
});

const chatInput = el("input", {
  class: "pb-input",
  type: "text",
  placeholder: t(
    "Chat locally with pure-Python rules (or type /reset)...",
    "与纯 Python 规则 Bot 本地对话（输入 /reset 重置会话）...",
  ),
  onkeydown: (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendChat();
    }
  },
});

const sendBtn = el(
  "button",
  { class: "pb-btn primary", onclick: () => void sendChat() },
  t("Send", "发送"),
);

async function sendChat(overrideText) {
  const text = (overrideText ?? chatInput.value).trim();
  if (!text) return;
  if (overrideText == null) chatInput.value = "";
  sendBtn.disabled = true;
  try {
    const res = await api("/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (res.reset) {
      selectedTurnId = null;
      showToast(t("Session reset", "会话与记忆已重置"));
    } else if (res.entry) {
      selectedTurnId = res.entry.id;
      activeTab = "trace";
    }
    await refreshStateOnly();
    renderTabs();
    renderRight();
    chatScroll.scrollTop = chatScroll.scrollHeight;
  } catch (err) {
    showToast(err.message);
  } finally {
    sendBtn.disabled = false;
  }
}

async function startRepair(turnEntry, feedback) {
  try {
    const { jobId } = await api("/evolve/repair", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        turnId: turnEntry.id,
        userText: turnEntry.user,
        feedback,
        useJudge: true,
      }),
    });
    repairOpenTurnId = null;
    activeTab = "evolution";
    showToast(t("Agent repair started", "已启动 Agent 单点规则进化"));
    startJobPoll(jobId);
    renderAll();
  } catch (err) {
    showToast(err.message);
  }
}

async function startBatchEvolution(
  rounds,
  batchSize,
  targetCategory,
  useJudge,
) {
  try {
    const { jobId } = await api("/evolve/batch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        rounds,
        batchSize,
        targetCategory: targetCategory || undefined,
        useJudge,
      }),
    });
    showToast(
      t(`Started ${rounds}-round evolution`, `已启动 ${rounds} 轮批量自进化`),
    );
    startJobPoll(jobId);
  } catch (err) {
    showToast(err.message);
  }
}

function startJobPoll(jobId) {
  clearTimeout(pollTimer);
  pollTimer = null;
  const gen = ++pollGen;
  const tick = async () => {
    if (gen !== pollGen) return;
    try {
      const job = await api(`/jobs/${jobId}`);
      if (gen !== pollGen) return;
      activeJob = job;
      const latest = await api("/state");
      if (gen !== pollGen) return;
      state = latest;
      renderHeader();
      // Only refresh right pane while watching Evolution so we never clobber code editor or repair inputs.
      if (activeTab === "evolution") {
        renderRight();
      }
      if (job.status !== "running") {
        await refreshFiles();
        if (activeTab !== "modules") renderRight();
        showToast(
          job.status === "done"
            ? t(
                `Evolution finished: ${job.acceptedRounds}/${job.completedRounds} accepted`,
                `进化完成：接受 ${job.acceptedRounds}/${job.completedRounds} 轮`,
              )
            : t(`Evolution failed: ${job.error}`, `进化失败：${job.error}`),
        );
        return;
      }
      pollTimer = setTimeout(() => void tick(), 1500);
    } catch {
      // stop polling on error
    }
  };
  void tick();
}

// --- Renderers ---------------------------------------------------------------
function renderHeader() {
  headerTitle.textContent = `${state?.botName || "PyBot"} · ${t("Pure-Python RSI Workbench", "纯 Python 规则自进化工作台")}`;
  headerStats.replaceChildren();
  if (!state) return;
  const ins = state.inspect;
  if (ins) {
    headerStats.append(
      el("span", { class: "pb-pill" }, `${ins.layout}`),
      el(
        "span",
        { class: "pb-pill" },
        `${t("Modules", "模块")}: ${ins.module_count}`,
      ),
      el(
        "span",
        { class: "pb-pill" },
        `${t("Rules", "规则")}: ${ins.rule_count}`,
      ),
    );
  }
  if (state.lastTests) {
    const ok = state.lastTests.ok;
    headerStats.append(
      el(
        "span",
        { class: `pb-pill ${ok ? "ok" : "err"}` },
        `${t("Tests", "单测")}: ${state.lastTests.passed}/${state.lastTests.total}`,
      ),
    );
  }
  if (state.lastEval) {
    const pct = (state.lastEval.deterministic_rate * 100).toFixed(1);
    headerStats.append(
      el(
        "span",
        {
          class: `pb-pill ${state.lastEval.deterministic_rate >= 0.7 ? "ok" : "warn"}`,
        },
        `${t("Eval", "评测")}: ${state.lastEval.deterministic_passed}/${state.lastEval.total} (${pct}%)`,
      ),
    );
  }
}

function renderChat() {
  chatScroll.replaceChildren();
  const turns = state?.chat || [];
  if (turns.length === 0) {
    chatScroll.append(
      el(
        "div",
        { class: "pb-empty" },
        t(
          "Send a message below to chat locally in milliseconds. Click any bot reply to inspect its white-box observe → respond → arbiter trace.",
          "在下方发一句话即可毫秒级本地对话。点击任意一条 Bot 回复，可在右侧透视完整的记忆更新、候选竞争、仲裁理由与 Python 源码。",
        ),
      ),
    );
    return;
  }

  for (const entry of turns) {
    chatScroll.append(
      el(
        "div",
        { class: "pb-msg user" },
        el("div", { class: "pb-bubble" }, entry.user),
      ),
    );

    const w = entry.trace?.winner || {};
    const ms = entry.trace?.timing?.total_ms ?? 0;
    const isSel = entry.id === selectedTurnId;

    const botWrap = el(
      "div",
      { class: `pb-msg bot ${isSel ? "selected" : ""}` },
      el(
        "div",
        {
          class: "pb-bubble",
          onclick: () => {
            selectedTurnId = entry.id;
            activeTab = "trace";
            renderChat();
            renderRight();
          },
        },
        entry.reply,
      ),
      el(
        "div",
        { class: "pb-msg-meta" },
        el(
          "span",
          { class: "pb-pill" },
          `${w.module || "?"}.${w.rule || "?"} · p=${w.priority ?? 0}`,
        ),
        el("span", {}, `${ms} ms`),
        el(
          "button",
          {
            class: "pb-btn sm",
            onclick: (e) => {
              e.stopPropagation();
              repairOpenTurnId =
                repairOpenTurnId === entry.id ? null : entry.id;
              renderChat();
            },
          },
          t("Evolve this rule", "让 Agent 进化此规则"),
        ),
      ),
    );

    if (repairOpenTurnId === entry.id) {
      const fbInput = el("input", {
        class: "pb-input",
        type: "text",
        placeholder: t(
          "Describe what went wrong or the expected rule behavior...",
          "描述哪里答得不好，或希望新增什么通用规则...",
        ),
      });
      botWrap.append(
        el(
          "div",
          { class: "pb-repair-box" },
          fbInput,
          el(
            "div",
            { class: "pb-form-row" },
            el(
              "button",
              {
                class: "pb-btn primary sm",
                onclick: () => void startRepair(entry, fbInput.value),
              },
              t("Run Agent Repair", "提交 Agent 修复并热加载"),
            ),
            el(
              "button",
              {
                class: "pb-btn sm",
                onclick: () => {
                  repairOpenTurnId = null;
                  renderChat();
                },
              },
              t("Cancel", "取消"),
            ),
          ),
        ),
      );
    }

    chatScroll.append(botWrap);
  }
}

function renderTabs() {
  rightTabsBar.replaceChildren();
  const defs = [
    ["trace", t("Rule Trace", "决策链路")],
    ["modules", t("Modules & Tests", "模块源码与单测")],
    ["evolution", t("Self-Evolution", "自进化闭环")],
  ];
  for (const [key, label] of defs) {
    rightTabsBar.append(
      el(
        "button",
        {
          class: `pb-tab ${activeTab === key ? "active" : ""}`,
          onclick: async () => {
            activeTab = key;
            if (key === "modules" && filesList.length === 0)
              await refreshFiles();
            renderTabs();
            renderRight();
          },
        },
        label,
      ),
    );
  }
}

function renderTraceTab() {
  const turns = state?.chat || [];
  const entry =
    turns.find((x) => x.id === selectedTurnId) ||
    turns[turns.length - 1] ||
    null;
  if (!entry) {
    rightPanel.append(
      el(
        "div",
        { class: "pb-empty" },
        t(
          "No conversation turn selected yet. Chat on the left to inspect observe / respond / arbiter traces.",
          "尚未选中对话轮次。在左侧发一条消息即可查看完整的三阶段白盒链路。",
        ),
      ),
    );
    return;
  }

  const tr = entry.trace;
  const tm = tr.timing || {};

  // 1. Timing Strip
  rightPanel.append(
    el(
      "div",
      { class: "pb-card" },
      el(
        "h3",
        {},
        t(
          `Turn #${entry.turn} · Execution Latency`,
          `第 ${entry.turn} 轮 · 三阶段执行耗时`,
        ),
      ),
      el(
        "div",
        { class: "pb-timing" },
        el(
          "div",
          { class: "pb-metric" },
          el("div", { class: "val" }, `${tm.observe_ms ?? 0}ms`),
          el("div", { class: "lbl" }, "observe"),
        ),
        el(
          "div",
          { class: "pb-metric" },
          el("div", { class: "val" }, `${tm.respond_ms ?? 0}ms`),
          el("div", { class: "lbl" }, "respond"),
        ),
        el(
          "div",
          { class: "pb-metric" },
          el("div", { class: "val" }, `${tm.arbiter_ms ?? 0}ms`),
          el("div", { class: "lbl" }, "arbiter"),
        ),
        el(
          "div",
          { class: "pb-metric" },
          el("div", { class: "val" }, `${tm.total_ms ?? 0}ms`),
          el("div", { class: "lbl" }, "total"),
        ),
      ),
    ),
  );

  // 2. Arbiter Winner & Source Code Snippet
  const snip = tr.winner_snippet || {
    start_line: 1,
    highlight_line: 1,
    code: "",
  };
  const codeBlock = el("div", { class: "pb-code" });
  const lines = (snip.code || "").split("\n");
  lines.forEach((line, idx) => {
    const ln = (snip.start_line || 1) + idx;
    codeBlock.append(
      el(
        "div",
        { class: `pb-code-line ${ln === snip.highlight_line ? "hl" : ""}` },
        el("span", { class: "pb-code-ln" }, String(ln)),
        el("span", {}, line || " "),
      ),
    );
  });

  rightPanel.append(
    el(
      "div",
      { class: "pb-card" },
      el(
        "h3",
        {},
        el(
          "span",
          {},
          t("Arbiter Decision & Matched Source", "仲裁胜出与命中源码"),
        ),
        tr.winner?.source_file
          ? el(
              "button",
              {
                class: "pb-btn sm",
                onclick: async () => {
                  activeTab = "modules";
                  await openFileInEditor(tr.winner.source_file);
                  renderTabs();
                  renderRight();
                },
              },
              `${tr.winner.source_file}:${tr.winner.source_line}`,
            )
          : null,
      ),
      el(
        "div",
        { style: "margin-bottom:8px;color:var(--pb-muted)" },
        tr.arbiter_reason || "",
      ),
      snip.code
        ? codeBlock
        : el(
            "div",
            { class: "pb-empty" },
            t("Built-in fallback", "内置兜底规则"),
          ),
    ),
  );

  // 3. Competing Candidates Table
  const candRows = (tr.candidates || []).map((c) =>
    el(
      "tr",
      { class: c.selected ? "winner" : "" },
      el(
        "td",
        {},
        c.selected ? el("span", { class: "pb-pill ok" }, "WIN") : "",
        ` ${c.module}.${c.rule}`,
      ),
      el("td", {}, `p=${c.priority} / c=${c.confidence}`),
      el("td", {}, c.reply),
      el("td", {}, `${c.latency_ms}ms`),
    ),
  );
  rightPanel.append(
    el(
      "div",
      { class: "pb-card" },
      el(
        "h3",
        {},
        t(
          `Module Candidates (${candRows.length})`,
          `候选模块竞选列表（${candRows.length} 条）`,
        ),
      ),
      candRows.length
        ? el(
            "table",
            { class: "pb-table" },
            el(
              "thead",
              {},
              el(
                "tr",
                {},
                el("th", {}, t("Module.Rule", "模块与规则")),
                el("th", {}, t("Score", "权重")),
                el("th", {}, t("Candidate Reply", "候选回复")),
                el("th", {}, t("Time", "耗时")),
              ),
            ),
            el("tbody", {}, ...candRows),
          )
        : el(
            "div",
            { class: "pb-empty" },
            t("No candidates proposed", "无模块提出候选"),
          ),
    ),
  );

  // 4. Memory Diff & Snapshot
  const diffs = tr.memory_diff || [];
  rightPanel.append(
    el(
      "div",
      { class: "pb-card" },
      el(
        "h3",
        {},
        t("Memory Observe Diff & State", "记忆槽位更新（observe 阶段）"),
      ),
      diffs.length
        ? el(
            "table",
            { class: "pb-table" },
            el(
              "thead",
              {},
              el(
                "tr",
                {},
                el("th", {}, t("Slot", "槽位")),
                el("th", {}, t("Op", "变更")),
                el("th", {}, t("Before → After", "变更前后")),
              ),
            ),
            el(
              "tbody",
              {},
              ...diffs.map((d) =>
                el(
                  "tr",
                  {},
                  el("td", { style: "font-family:var(--pb-mono)" }, d.key),
                  el("td", {}, el("span", { class: "pb-pill ok" }, d.op)),
                  el(
                    "td",
                    { style: "font-family:var(--pb-mono)" },
                    `${JSON.stringify(d.before)} → ${JSON.stringify(d.after)}`,
                  ),
                ),
              ),
            ),
          )
        : el(
            "div",
            { style: "color:var(--pb-muted);margin-bottom:6px" },
            t(
              "No memory slot changed this turn.",
              "本轮未新增或修改记忆槽位。",
            ),
          ),
      el("pre", { class: "pb-code" }, JSON.stringify(tr.memory_after, null, 2)),
    ),
  );

  if (tr.errors && tr.errors.length > 0) {
    rightPanel.append(
      el(
        "div",
        { class: "pb-card" },
        el("h3", {}, t("Isolated Module Errors", "已隔离的模块异常")),
        el("pre", { class: "pb-code" }, JSON.stringify(tr.errors, null, 2)),
      ),
    );
  }
}

async function openFileInEditor(filePath) {
  const res = await api(`/file?path=${encodeURIComponent(filePath)}`);
  activeFilePath = res.path;
  activeFileContent = res.content;
}

function renderModulesTab() {
  const listEl = el("div", { class: "pb-file-list" });
  for (const f of filesList) {
    listEl.append(
      el(
        "button",
        {
          class: `pb-file-item ${f.path === activeFilePath ? "active" : ""}`,
          onclick: async () => {
            try {
              await openFileInEditor(f.path);
              renderRight();
            } catch (err) {
              showToast(err.message);
            }
          },
        },
        `${f.path} (${f.lines}L)`,
      ),
    );
  }

  const editorArea = el("textarea", {
    class: "pb-textarea",
    rows: "18",
    value: activeFileContent,
    oninput: (e) => {
      activeFileContent = e.target.value;
    },
  });

  const editorPane = el(
    "div",
    { style: "display:flex;flex-direction:column;gap:8px" },
    el(
      "div",
      { class: "pb-form-row", style: "justify-content:space-between" },
      el(
        "strong",
        { style: "font-family:var(--pb-mono)" },
        activeFilePath || t("Select a Python file", "选择左侧 Python 文件"),
      ),
      el(
        "div",
        { class: "pb-form-row" },
        el(
          "button",
          {
            class: "pb-btn primary sm",
            disabled: !activeFilePath,
            onclick: async () => {
              try {
                await api("/file", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({
                    path: activeFilePath,
                    content: activeFileContent,
                  }),
                });
                showToast(
                  t(
                    "Saved & hot-reloaded (AST verified)",
                    "已通过纯标准库校验并热加载",
                  ),
                );
                await refreshAll();
              } catch (err) {
                showToast(err.message);
              }
            },
          },
          t("Save & Hot-Reload", "校验并保存热加载"),
        ),
        el(
          "button",
          {
            class: "pb-btn sm",
            onclick: async () => {
              try {
                const res = await api("/tests", { method: "POST" });
                state.lastTests = res;
                showToast(
                  res.ok
                    ? t(
                        `All ${res.passed} tests passed`,
                        `全部 ${res.passed} 项单测通过`,
                      )
                    : t(
                        `Tests failed: ${res.passed}/${res.total}`,
                        `单测失败：${res.passed}/${res.total}`,
                      ),
                );
                renderHeader();
                renderRight();
              } catch (err) {
                showToast(err.message);
              }
            },
          },
          t("Run Unit Tests", "运行单元测试"),
        ),
      ),
    ),
    editorArea,
  );

  rightPanel.append(
    el(
      "div",
      { class: "pb-card" },
      el(
        "h3",
        {},
        t(
          "Pure-Python Rule Package Explorer",
          "纯 Python 规则包浏览器与编辑器",
        ),
      ),
      el("div", { class: "pb-files-grid" }, listEl, editorPane),
    ),
  );

  if (state?.lastTests) {
    rightPanel.append(
      el(
        "div",
        { class: "pb-card" },
        el(
          "h3",
          {},
          t(
            `Latest Unittest Run (${state.lastTests.passed}/${state.lastTests.total} · ${state.lastTests.duration_ms}ms)`,
            `最近单测结果（${state.lastTests.passed}/${state.lastTests.total} · ${state.lastTests.duration_ms}ms）`,
          ),
        ),
        el("pre", { class: "pb-code" }, state.lastTests.output || ""),
      ),
    );
  }
}

function renderProgressionSvg(history) {
  const ns = "http://www.w3.org/2000/svg";
  const w = 520;
  const h = 150;
  const padL = 38;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.style.width = "100%";
  svg.style.height = "auto";

  const pts = [
    {
      round: 0,
      rate: history[0].evalBefore.rate * 100,
      modules: history[0].moduleCountBefore,
    },
    ...history.map((r) => ({
      round: r.round,
      rate: r.evalAfter.rate * 100,
      modules: r.moduleCountAfter,
    })),
  ];

  const xScale = (i) =>
    padL + ((w - padL - padR) * i) / Math.max(1, pts.length - 1);
  const yScale = (pct) => padT + ((100 - pct) / 100) * (h - padT - padB);

  for (const pct of [0, 25, 50, 75, 100]) {
    const y = yScale(pct);
    const line = document.createElementNS(ns, "line");
    line.setAttribute("x1", String(padL));
    line.setAttribute("x2", String(w - padR));
    line.setAttribute("y1", String(y));
    line.setAttribute("y2", String(y));
    line.setAttribute("stroke", "currentColor");
    line.setAttribute("stroke-opacity", "0.14");
    svg.append(line);
    const label = document.createElementNS(ns, "text");
    label.setAttribute("x", String(padL - 6));
    label.setAttribute("y", String(y + 3));
    label.setAttribute("text-anchor", "end");
    label.setAttribute("font-size", "9");
    label.setAttribute("fill", "currentColor");
    label.setAttribute("opacity", "0.65");
    label.textContent = `${pct}%`;
    svg.append(label);
  }

  const poly = document.createElementNS(ns, "polyline");
  poly.setAttribute("fill", "none");
  poly.setAttribute("stroke", "#059669");
  poly.setAttribute("stroke-width", "2.2");
  poly.setAttribute(
    "points",
    pts
      .map((p, i) => `${xScale(i).toFixed(1)},${yScale(p.rate).toFixed(1)}`)
      .join(" "),
  );
  svg.append(poly);

  pts.forEach((p, i) => {
    const c = document.createElementNS(ns, "circle");
    c.setAttribute("cx", xScale(i).toFixed(1));
    c.setAttribute("cy", yScale(p.rate).toFixed(1));
    c.setAttribute("r", "3.5");
    c.setAttribute("fill", "#059669");
    svg.append(c);
    const xLbl = document.createElementNS(ns, "text");
    xLbl.setAttribute("x", xScale(i).toFixed(1));
    xLbl.setAttribute("y", String(h - 6));
    xLbl.setAttribute("text-anchor", "middle");
    xLbl.setAttribute("font-size", "9");
    xLbl.setAttribute("fill", "currentColor");
    xLbl.setAttribute("opacity", "0.65");
    xLbl.textContent = `R${p.round}`;
    svg.append(xLbl);
  });

  return svg;
}

function renderEvolutionTab() {
  const categories = state?.evalSuite?.categories || [];
  const roundsInput = el("input", {
    class: "pb-input",
    type: "number",
    min: "1",
    max: "20",
    value: "3",
    style: "width:70px",
  });
  const batchInput = el("input", {
    class: "pb-input",
    type: "number",
    min: "1",
    max: "10",
    value: "6",
    style: "width:70px",
  });
  const catSelect = el(
    "select",
    { class: "pb-select", style: "width:170px" },
    el(
      "option",
      { value: "" },
      t("Auto (weakest category)", "自动选择最弱类别"),
    ),
    ...categories.map((c) => el("option", { value: c }, c)),
  );
  const judgeCheck = el("input", { type: "checkbox", checked: true });

  rightPanel.append(
    el(
      "div",
      { class: "pb-card" },
      el(
        "h3",
        {},
        el(
          "span",
          {},
          t(
            "Agent Batch Self-Evolution Loop",
            "PenguinHarness Agent 批量自进化闭环",
          ),
        ),
        el(
          "span",
          { class: "pb-pill" },
          `${state?.evalSuite?.name || ""} (${state?.evalSuite?.count || 0})`,
        ),
      ),
      el(
        "div",
        { class: "pb-form-row", style: "margin-bottom:8px" },
        el("label", {}, t("Rounds:", "轮数:"), " ", roundsInput),
        el("label", {}, t("Batch:", "每轮题数:"), " ", batchInput),
        catSelect,
        el(
          "label",
          { style: "display:inline-flex;align-items:center;gap:4px" },
          judgeCheck,
          t("LLM Judge", "启用 LLM Judge"),
        ),
      ),
      el(
        "div",
        { class: "pb-form-row" },
        el(
          "button",
          {
            class: "pb-btn primary",
            disabled: activeJob?.status === "running",
            onclick: () =>
              void startBatchEvolution(
                Number(roundsInput.value || 3),
                Number(batchInput.value || 6),
                catSelect.value,
                judgeCheck.checked,
              ),
          },
          activeJob?.status === "running"
            ? t("Evolution running...", "进化进行中...")
            : t("Start Batch Evolution", "启动批量自进化"),
        ),
        el(
          "button",
          {
            class: "pb-btn",
            onclick: async () => {
              try {
                const res = await api("/eval/run", { method: "POST" });
                state.lastEval = res;
                showToast(
                  t(
                    `Eval: ${res.deterministic_passed}/${res.total}`,
                    `评测完成：${res.deterministic_passed}/${res.total}`,
                  ),
                );
                renderHeader();
                renderRight();
              } catch (err) {
                showToast(err.message);
              }
            },
          },
          t("Run Eval Now", "立即跑全量评测"),
        ),
        el(
          "button",
          { class: "pb-btn", onclick: () => evalFileInput.click() },
          t("Import Eval JSON", "导入评测集 JSON"),
        ),
        el(
          "a",
          {
            class: "pb-btn",
            href: "../api/evolution/export?format=md",
            download: "pybot-evolution-report.md",
            style: "text-decoration:none",
          },
          t("Export MD Report", "导出进化报告"),
        ),
      ),
    ),
  );

  if (activeJob) {
    rightPanel.append(
      el(
        "div",
        { class: "pb-card" },
        el(
          "h3",
          {},
          el(
            "span",
            {},
            t(
              `Active Job (${activeJob.mode}) · ${activeJob.status}`,
              `当前进化任务（${activeJob.mode}）· ${activeJob.status}`,
            ),
          ),
          el(
            "span",
            {
              class: `pb-pill ${activeJob.status === "done" ? "ok" : activeJob.status === "failed" ? "err" : "warn"}`,
            },
            `${activeJob.completedRounds}/${activeJob.totalRounds} · +${activeJob.acceptedRounds}`,
          ),
        ),
        el(
          "div",
          { class: "pb-log-box" },
          ...(activeJob.logs || []).map((l) =>
            el("div", {}, `[${l.at.slice(11, 19)}] ${l.message}`),
          ),
        ),
      ),
    );
  }

  const history = state?.evolutionHistory || [];
  if (history.length > 0) {
    rightPanel.append(
      el(
        "div",
        { class: "pb-card" },
        el(
          "h3",
          {},
          t(
            "Evolution Progression (Eval Pass Rate)",
            "演进曲线（评测通过率随轮次变化）",
          ),
        ),
        renderProgressionSvg(history),
        el(
          "table",
          { class: "pb-table", style: "margin-top:8px" },
          el(
            "thead",
            {},
            el(
              "tr",
              {},
              el("th", {}, "#"),
              el("th", {}, t("Target", "目标")),
              el("th", {}, t("Gate", "门控")),
              el("th", {}, t("Mods", "模块")),
              el("th", {}, t("Tests", "单测")),
              el("th", {}, t("Eval", "评测")),
              el("th", {}, t("Judge", "胜率")),
              el("th", {}, t("Summary", "说明")),
            ),
          ),
          el(
            "tbody",
            {},
            ...history.map((r) =>
              el(
                "tr",
                { class: r.accepted ? "winner" : "" },
                el("td", {}, `R${r.round}`),
                el("td", {}, r.targetCategory),
                el(
                  "td",
                  {},
                  el(
                    "span",
                    { class: `pb-pill ${r.accepted ? "ok" : "err"}` },
                    r.accepted ? "PASS" : "ROLLBACK",
                  ),
                ),
                el("td", {}, `${r.moduleCountBefore}→${r.moduleCountAfter}`),
                el("td", {}, `${r.testsAfter.passed}/${r.testsAfter.total}`),
                el(
                  "td",
                  {},
                  `${r.evalBefore.passed}→${r.evalAfter.passed}/${r.evalAfter.total}`,
                ),
                el(
                  "td",
                  {},
                  r.judgeWinRate == null
                    ? "—"
                    : `${(r.judgeWinRate * 100).toFixed(0)}%`,
                ),
                el(
                  "td",
                  {},
                  r.accepted
                    ? r.summary
                    : `${r.summary} (${r.rejectReason || ""})`,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  // Category Breakdown of current Eval
  const evalResults = state?.lastEval?.results || [];
  if (evalResults.length > 0) {
    const byCat = new Map();
    for (const r of evalResults) {
      const entry = byCat.get(r.category) || { pass: 0, total: 0 };
      entry.total++;
      if (r.deterministic_pass) entry.pass++;
      byCat.set(r.category, entry);
    }
    rightPanel.append(
      el(
        "div",
        { class: "pb-card" },
        el(
          "h3",
          {},
          t("Evaluation Breakdown by Category", "各能力类别当前覆盖率"),
        ),
        el(
          "table",
          { class: "pb-table" },
          el(
            "thead",
            {},
            el(
              "tr",
              {},
              el("th", {}, t("Category", "类别")),
              el("th", {}, t("Passed", "通过")),
              el("th", {}, t("Rate", "通过率")),
            ),
          ),
          el(
            "tbody",
            {},
            ...[...byCat.entries()].map(([cat, stat]) =>
              el(
                "tr",
                {},
                el("td", { style: "font-family:var(--pb-mono)" }, cat),
                el("td", {}, `${stat.pass}/${stat.total}`),
                el("td", {}, `${((stat.pass / stat.total) * 100).toFixed(0)}%`),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

function renderRight() {
  rightPanel.replaceChildren();
  if (state && state.pythonAvailable === false) {
    rightPanel.append(
      el(
        "div",
        { class: "pb-card" },
        el(
          "h3",
          {},
          t("Python 3 Not Found on Host", "宿主机未检测到 Python 3"),
        ),
        el(
          "div",
          { class: "pb-empty" },
          t(
            "Install Python 3.8+ on the PenguinHarness host machine and ensure python3 is on PATH, then reload this workbench.",
            "请在 PenguinHarness 宿主机安装 Python 3.8+ 并确保 python3 在 PATH 中，然后刷新页面。",
          ),
        ),
      ),
    );
    return;
  }
  if (activeTab === "trace") renderTraceTab();
  else if (activeTab === "modules") renderModulesTab();
  else renderEvolutionTab();
}

function renderAll() {
  renderHeader();
  renderChat();
  renderTabs();
  renderRight();
}

async function refreshStateOnly() {
  state = await api("/state");
  if (!selectedTurnId && state.chat?.length) {
    selectedTurnId = state.chat[state.chat.length - 1].id;
  }
  const runningJob = (state.jobs || []).find((j) => j.status === "running");
  if (runningJob && activeJob?.id !== runningJob.id) {
    activeJob = runningJob;
    startJobPoll(runningJob.id);
  }
  renderHeader();
  renderChat();
}

async function refreshFiles() {
  if (state && state.pythonAvailable === false) return;
  const res = await api("/files");
  filesList = res.files || [];
  if (!activeFilePath && filesList.length > 0) {
    const firstMod =
      filesList.find(
        (f) =>
          f.path.startsWith("modules/") || f.path.startsWith("bot/modules/"),
      ) || filesList[0];
    await openFileInEditor(firstMod.path);
  } else if (activeFilePath) {
    try {
      await openFileInEditor(activeFilePath);
    } catch {
      activeFilePath = null;
    }
  }
}

async function refreshAll() {
  try {
    await refreshStateOnly();
    if (state?.pythonAvailable !== false) {
      await refreshFiles();
    }
    renderAll();
  } catch (err) {
    showToast(err.message || String(err));
  }
}

// --- Mount Shell -------------------------------------------------------------
const quickPrompts = [
  "你好！",
  "我叫林明",
  "你还记得我叫什么名字吗？",
  "计算 (18 + 24) * 3 - 6",
  "把 37 摄氏度换算成华氏度",
  "2026-10-01 是星期几？",
];

const shell = el(
  "div",
  { class: "pb-shell" },
  zipFileInput,
  evalFileInput,
  el(
    "header",
    { class: "pb-header" },
    el("div", { class: "pb-brand" }, headerTitle, headerStats),
    el(
      "div",
      { class: "pb-actions" },
      el(
        "button",
        {
          class: "pb-btn",
          onclick: async () => {
            try {
              await api("/bot/init", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                  name: "PyBot Starter",
                  lang: "bilingual",
                }),
              });
              selectedTurnId = null;
              showToast(
                t("Initialized starter bot", "已重新初始化双语模板 Bot"),
              );
              await refreshAll();
            } catch (err) {
              showToast(err.message);
            }
          },
        },
        t("New Starter Bot", "初始化模板 Bot"),
      ),
      el(
        "button",
        { class: "pb-btn", onclick: () => zipFileInput.click() },
        t("Import ZIP", "导入规则包 ZIP"),
      ),
      el(
        "a",
        {
          class: "pb-btn",
          href: "../api/bot/export",
          download: "pybot-package.zip",
          style: "text-decoration:none",
        },
        t("Export ZIP", "导出规则包"),
      ),
      el(
        "button",
        {
          class: "pb-btn",
          onclick: () => void sendChat("/reset"),
        },
        "/reset",
      ),
    ),
  ),
  el(
    "main",
    { class: "pb-main" },
    el(
      "section",
      { class: "pb-pane pb-pane-left" },
      el(
        "div",
        { class: "pb-pane-head" },
        el(
          "span",
          {},
          t(
            "Live Local Chat (Zero-LLM Python Rules)",
            "纯 Python 实时对话（零大模型推理）",
          ),
        ),
      ),
      chatScroll,
      el(
        "div",
        { class: "pb-quick-chips" },
        ...quickPrompts.map((p) =>
          el(
            "button",
            { class: "pb-chip", onclick: () => void sendChat(p) },
            p,
          ),
        ),
      ),
      el("div", { class: "pb-composer" }, chatInput, sendBtn),
    ),
    el("section", { class: "pb-pane pb-pane-right" }, rightTabsBar, rightPanel),
  ),
);

document.body.replaceChildren(shell);
void refreshAll();
