import { mapDiagram } from "./diagram.js";
import { prose } from "./words.js";

// The source pane listens to selection in the native Archify passport, including
// selections from its finder, outline, keyboard, guided views and route tools.
function connectArchify(channel, theme) {
  // Archify's presentation stage fits the full graph vertically. In an embedded
  // phone-sized pane, also let its SVG shrink below the standalone 720px floor.
  const sizing = document.createElement("style");
  sizing.textContent =
    "@media(max-width:560px){.diagram-nav{max-width:calc(100% - 12px);overflow-x:auto;scrollbar-width:none}.diagram-nav button{white-space:nowrap;flex:none}html[data-present] .diagram-container>svg{min-width:0!important;max-width:100%!important;width:100%!important}html[data-present] .toolbar{left:0;right:0;width:100%;justify-content:center;gap:2px;transform:scale(.88);transform-origin:top center}html[data-present] .toolbar button{padding-inline:5px;min-width:0}.header .subtitle{display:none}}";
  // Keep a jump from hiding the node it just selected. The full native
  // relationship lens remains available alongside the source shortcut.
  sizing.textContent += `
    html[data-preset="classic"] svg[data-focus-active] [data-node-id]:not([data-focus-match]) {opacity:.68}
    html[data-preset="classic"] svg[data-focus-active] [data-focus-selected] {filter:none}
    html[data-preset="classic"] svg[data-focus-active] [data-focus-selected] > rect:first-of-type {
      stroke:var(--frontend-stroke);stroke-width:2.5px;
    }
    #focus-chip[data-compact] {
      position:fixed!important; inset:auto 10px 72px auto!important;
      width:auto!important; max-width:calc(100% - 20px)!important;
      padding:0!important; transform:none!important; box-shadow:none!important;
    }
    #focus-chip[data-compact] > :not(.study-link),
    #focus-chip[data-compact] .study-link p {display:none!important}
    .study-link:not([hidden]) {display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px}
    .study-link p {flex-basis:100%}
    .study-link button{color:inherit;background:none;cursor:pointer;font:inherit;
      border:0;max-width:100%;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
    #focus-chip[data-compact] .study-link {padding:4px 12px!important;flex-wrap:nowrap}
    #focus-chip[data-compact] .study-link button:last-child {flex:none;font-weight:650}
  `;
  document.head.append(sizing);
  const tell = (action, id) => parent.postMessage({ channel, action, id }, "*");
  // Follow the workbench's light or dark look; Archify's own switch still works.
  const follow = (want) => {
    if (
      (want === "light" || want === "dark") &&
      document.documentElement.getAttribute("data-theme") !== want
    )
      document.getElementById("btn-theme")?.click();
  };
  follow(theme);
  const svg = document.querySelector(".diagram-container svg");
  if (!svg) return;
  window.Archify?.presentation?.enter();
  let active = null;
  const emit = () => {
    const id = window.Archify?.focus?.active();
    if (id !== active) {
      passage.hidden = true;
      setCompact(true);
    }
    if (typeof id === "string" && id !== active) tell("select", id);
    active = id;
  };
  new MutationObserver(emit).observe(svg, {
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-pressed"],
  });
  // Append the source-backed explanation to the original Archify passport.
  const passage = document.createElement("div");
  const description = document.createElement("p"),
    citation = document.createElement("button");
  const lens = document.getElementById("focus-chip");
  const more = document.createElement("button");
  const zh = document.documentElement.lang.startsWith("zh");
  function setCompact(compact) {
    lens?.toggleAttribute("data-compact", compact);
    more.textContent = compact
      ? zh
        ? "查看关系"
        : "Relations"
      : zh
        ? "收起"
        : "Collapse";
    more.setAttribute("aria-expanded", String(!compact));
  }
  more.onclick = () => setCompact(!lens.hasAttribute("data-compact"));
  passage.className = "study-link";
  passage.append(description, citation, more);
  passage.hidden = true;
  // Keep an interaction with the passport from becoming a tap on the canvas.
  for (const type of ["touchstart", "touchend", "pointerdown", "pointerup"]) {
    passage.addEventListener(type, (e) => e.stopPropagation());
  }
  // A native synthetic click may otherwise land on the diagram after a
  // touch changes the chip's position. Keep keyboard and mouse clicks native.
  passage.addEventListener(
    "touchend",
    (e) => {
      const target = e.target.closest("button");
      if (!target || e.touches.length || !e.cancelable) return;
      e.preventDefault();
      target.click();
    },
    { passive: false },
  );
  lens?.append(passage);
  Object.assign(passage.style, {
    padding: "4px 12px 12px",
    fontSize: "12px",
    overflowWrap: "anywhere",
    lineHeight: "1.5",
    maxHeight: "10rem",
    overflow: "auto",
  });
  Object.assign(citation.style, {
    cursor: "pointer",
    color: "inherit",
    font: "inherit",
    background: "transparent",
    border: "none",
    padding: "4px 0",
    textDecoration: "underline",
  });
  citation.onclick = () => tell("source", active);
  addEventListener("message", (e) => {
    if (e.source !== parent || e.data?.channel !== channel) return;
    if (e.data.action === "theme") {
      follow(e.data.theme);
      return;
    }
    if (e.data.action === "evidence") {
      if (e.data.id !== window.Archify?.focus?.active()) return;
      description.textContent = e.data.text;
      citation.textContent = e.data.citation;
      passage.hidden = false;
      return;
    }
    if (e.data.action !== "focus") return;
    const target = document.getElementById("node-" + e.data.id);
    if (!target) return;
    window.Archify.focus.set(e.data.id, { toggle: false, updateUrl: false });
  });
  tell("ready");
}

// Widths are fractions of the available space so a study can move between screens.
// Resize the live iframe, keeping Archify's focus, zoom and pan in place.
function installSplitters(
  root,
  region,
  source,
  atlas,
  compact,
  zh,
  layout,
  saveLayout,
) {
  const win = root.ownerDocument.defaultView;
  const gripWidth = 14;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const ratio = (value, fallback) =>
    Number.isFinite(value) ? value : fallback;
  const names = zh
    ? ["调整目录宽度", "调整原文宽度"]
    : ["Resize outline", "Resize source"];
  const tip = zh
    ? "拖动或按左右方向键调整宽度，双击或按回车重置分栏。"
    : "Drag or use the arrow keys to resize. Double-click or press Enter to reset the panes.";
  source.id = "study-source";
  const grips = names.map((name, i) => {
    const grip = root.ownerDocument.createElement("div");
    grip.className = "splitter " + (i ? "split-source" : "split-outline");
    grip.setAttribute("role", "separator");
    grip.setAttribute("aria-orientation", "vertical");
    grip.setAttribute("aria-label", name);
    grip.setAttribute("aria-controls", i ? source.id : "study-outline");
    grip.setAttribute(
      "aria-keyshortcuts",
      "ArrowLeft ArrowRight Home End Enter",
    );
    grip.title = tip;
    grip.tabIndex = 0;
    (i ? atlas : source).before(grip);
    return grip;
  });
  let preferences = { ...layout };
  function measure() {
    const hasOutline = region.classList.contains("with-outline");
    const hasSource = !root.classList.contains("diagram-wide");
    const width = region.clientWidth;
    const free = width - gripWidth * (Number(hasOutline) + Number(hasSource));
    const minOutline = 166,
      minSource = 220,
      minAtlas = 360;
    const outlineMax = Math.min(
      free * 0.4,
      free - minAtlas - (hasSource ? minSource : 0),
    );
    const outline = hasOutline
      ? clamp(ratio(preferences.outline, 0.19) * free, minOutline, outlineMax)
      : 0;
    const sourceMax = free - outline - minAtlas;
    const sourceWidth = hasSource
      ? clamp(
          ratio(preferences.source, hasOutline ? 0.33 : 0.28) *
            (free - outline),
          minSource,
          sourceMax,
        )
      : 0;
    return {
      free,
      outline,
      sourceWidth,
      hasSource,
      ranges: [
        { value: outline, min: minOutline, max: outlineMax },
        { value: sourceWidth, min: minSource, max: sourceMax },
      ],
    };
  }
  function apply() {
    if (compact.matches || !region.clientWidth) return;
    const { outline, sourceWidth, ranges } = measure();
    region.style.setProperty("--outline-width", outline + "px");
    region.style.setProperty("--source-width", sourceWidth + "px");
    grips.forEach((grip, i) => {
      const { value, min, max } = ranges[i];
      grip.setAttribute("aria-valuenow", String(Math.round(value)));
      grip.setAttribute("aria-valuemin", String(min));
      grip.setAttribute("aria-valuemax", String(Math.round(max)));
      grip.setAttribute(
        "aria-valuetext",
        Math.round(value) + (zh ? " 像素" : " pixels"),
      );
    });
  }
  function resize(i, base, position) {
    const { free, outline, sourceWidth, hasSource, ranges } = base;
    const next = clamp(position, ranges[i].min, ranges[i].max);
    if (i === 0) {
      preferences.outline = next / free;
      // Keep the second seam steady until the source reaches its minimum width.
      if (hasSource)
        preferences.source =
          Math.max(ranges[1].min, sourceWidth + outline - next) / (free - next);
    } else preferences.source = next / (free - outline);
    apply();
  }
  function reset() {
    preferences = {};
    apply();
    saveLayout?.({ ...preferences });
  }
  let drag = null;
  function stop(cancel) {
    if (!drag) return;
    const { grip, pointerId, initial } = drag;
    drag = null;
    if (grip.hasPointerCapture(pointerId))
      grip.releasePointerCapture(pointerId);
    region.classList.remove("resizing");
    if (cancel) {
      preferences = initial;
      apply();
    } else saveLayout?.({ ...preferences });
  }
  grips.forEach((grip, i) => {
    grip.ondblclick = reset;
    grip.onkeydown = (e) => {
      if (e.key === "Escape" && drag) {
        stop(true);
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        reset();
        return;
      }
      const base = measure(),
        { value, min, max } = base.ranges[i];
      const step = e.shiftKey ? 64 : 16;
      const keys = {
        ArrowLeft: value - step,
        ArrowRight: value + step,
        Home: min,
        End: max,
      };
      if (!Object.hasOwn(keys, e.key)) return;
      e.preventDefault();
      resize(i, base, keys[e.key]);
      saveLayout?.({ ...preferences });
    };
    grip.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary || drag) return;
      e.preventDefault();
      grip.focus({ preventScroll: true });
      grip.setPointerCapture(e.pointerId);
      drag = {
        grip,
        pointerId: e.pointerId,
        start: e.clientX,
        base: measure(),
        initial: { ...preferences },
      };
      region.classList.add("resizing");
    };
    grip.onpointermove = (e) => {
      if (!drag || drag.pointerId !== e.pointerId) return;
      resize(i, drag.base, drag.base.ranges[i].value + e.clientX - drag.start);
    };
    grip.onpointerup = (e) => {
      if (drag?.pointerId === e.pointerId) stop(false);
    };
    grip.onpointercancel = grip.onlostpointercapture = (e) => {
      if (drag?.pointerId === e.pointerId) stop(true);
    };
  });
  const observer = new win.ResizeObserver(apply);
  observer.observe(region);
  region.style.setProperty("--grip", gripWidth + "px");
  return {
    apply,
    preferences: () => ({ ...preferences }),
    dispose() {
      stop(true);
      observer.disconnect();
    },
  };
}

// Search the source files, independently of the excerpt budget and the
// 153-line display window. A literal matcher preserves Unicode offsets.
export function findLines(files, query) {
  const text = query.trim();
  const hits = [];
  if (!text) return { hits, truncated: false };
  const escaped = Array.from(text, (c) =>
    "^$.*+?()[]{}|\\".includes(c) ? "\\" + c : c,
  ).join("");
  const match = new RegExp(escaped, "iu");
  for (const file of files) {
    const lines = file.text.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const found = match.exec(lines[i]);
      if (!found) continue;
      if (hits.length === 500) return { hits, truncated: true };
      hits.push({
        path: file.path,
        line: i + 1,
        offset: found.index,
        term: found[0],
        text: lines[i],
      });
    }
  }
  return { hits, truncated: false };
}

export function mountReader(
  root,
  {
    study,
    graph,
    words: w,
    sourceUrl,
    remember,
    selected,
    layout,
    saveLayout,
    bookmarks = [],
    saveBookmarks,
  },
) {
  root.disposeReader?.();
  const d = root.ownerDocument,
    win = d.defaultView;
  const zh = d.documentElement.lang.startsWith("zh");
  // The app marks its frame light or dark; opened on its own, the system decides.
  const themeOf = () =>
    d.documentElement.classList.contains("dark")
      ? "dark"
      : d.documentElement.classList.contains("light")
        ? "light"
        : win.matchMedia?.("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
  const lang = zh ? "zh" : "en";
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const files = new Map(study.files.map((f) => [f.path, f]));
  let current = byId.get(selected) ?? graph.nodes[0],
    lastFile = "",
    lineList = [],
    lines = [];
  let scope = null,
    moduleGroups = new Map(),
    binding,
    frameChannel,
    ready = false,
    pending,
    indexOnly;
  const el = (tag, cls, text) => {
    const e = d.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const btn = (text, fn) => {
    const b = el("button", "", text);
    b.type = "button";
    b.onclick = fn;
    return b;
  };
  const option = (value, text) => {
    const o = el("option", "", text);
    o.value = value;
    return o;
  };
  const region = el("div", "reader"),
    source = el("section", "source"),
    atlas = el("section", "atlas");
  const head = el("div", "head"),
    filePick = el("select"),
    range = el("span", "range");
  filePick.setAttribute("aria-label", w.source);
  for (const f of study.files) filePick.append(option(f.path, f.path));
  head.append(el("span", "caption", w.source), filePick, range);
  const code = el("div", "code");
  code.tabIndex = 0;
  code.setAttribute("aria-label", w.source);
  const detail = el("article", "detail");
  source.append(head, code, detail);
  const frame = el("iframe", "native-reader");
  frame.title = "Archify";
  frame.setAttribute("sandbox", "allow-scripts allow-downloads");
  frame.setAttribute("allow", "fullscreen");
  const bar = el("div", "head"),
    picker = el("select");
  picker.setAttribute("aria-label", w.jump);
  for (const n of graph.nodes)
    picker.append(option(n.id, n.label + " · " + n.path + ":" + n.start));
  const back = btn(w.overview, () => {
    scope = null;
    render();
  });
  const expand = btn(zh ? "专注看图" : "Expand diagram", () => {
    mobile("map");
    root.classList.toggle("diagram-wide");
    panes.apply();
    expand.textContent = root.classList.contains("diagram-wide")
      ? zh
        ? "分栏阅读"
        : "Split view"
      : zh
        ? "专注看图"
        : "Expand diagram";
  });
  const indexNotice = el(
    "p",
    "index-notice",
    zh
      ? "每个分支列出一项依赖或引用，每个节点都可以定位到原文。"
      : "Each branch lists a dependency or reference. Select a node to read its source.",
  );
  const steps = el("nav", "steps");
  steps.setAttribute("aria-label", zh ? "逐个阅读节点" : "Read by node");
  const previous = btn("←", () => moveNode(-1));
  const next = btn("→", () => moveNode(1));
  previous.title = zh ? "上一个节点" : "Previous node";
  next.title = zh ? "下一个节点" : "Next node";
  for (const b of [previous, next]) b.setAttribute("aria-label", b.title);
  const progress = el("output");
  function moveNode(delta) {
    const node = graph.nodes[picker.selectedIndex + delta];
    if (node) select(node, true);
  }
  steps.append(previous, progress, next);
  bar.append(back, picker, steps, expand);
  atlas.append(bar, indexNotice, frame);
  region.append(source, atlas);
  const switcher = el("div", "mobile-tabs"),
    showMap = btn(w.map, () => mobile("map")),
    showSrc = btn(w.source, () => mobile("source"));
  switcher.append(showMap, showSrc);
  root.classList.remove("diagram-wide");
  // Keep navigation outside Archify's sandbox. Every entry points to a verified source node,
  // including headings outside the current overview and AI concepts in the same file.
  const outline = el("nav", "outline-nav");
  const outlineTitle = zh ? "目录" : "Outline";
  outline.setAttribute("aria-label", outlineTitle);
  outline.id = "study-outline";
  const toolbar = el("div", "outline-controls");
  const toggle = btn(outlineTitle, () => setOutline(outline.hidden));
  toggle.className = "outline-toggle";
  toggle.setAttribute("aria-controls", outline.id);
  const search = el("input");
  search.type = "search";
  search.placeholder = zh ? "查找文件或章节" : "Find a file or section";
  search.setAttribute("aria-label", search.placeholder);
  const marked = new Set(bookmarks.filter((id) => byId.has(id)));
  const bookmark = btn("", () => {
    const id = current.id;
    if (marked.has(id)) marked.delete(id);
    else marked.add(id);
    refreshMarks();
    if (onlyMarked) search.oninput();
    saveBookmarks?.([...marked]);
  });
  bookmark.className = "bookmark-current";
  let onlyMarked = false;
  const showMarked = btn("", () => {
    onlyMarked = !onlyMarked;
    refreshMarks();
    search.oninput();
  });
  showMarked.className = "bookmark-filter";
  const tree = el("div", "outline-tree");
  const empty = el(
    "p",
    "no-result",
    zh ? "没有匹配的章节" : "No matching sections",
  );
  empty.hidden = true;
  const drawer = el("dialog", "outline-drawer");
  drawer.setAttribute("aria-label", outlineTitle);
  const close = btn(zh ? "关闭目录" : "Close outline", () => setOutline(false));
  const title = el("div", "outline-heading");
  title.append(
    el("strong", "", zh ? "文件与章节" : "Files and sections"),
    close,
  );
  const modes = el("div", "find-modes");
  const sections = btn(zh ? "章节" : "Sections", () => changeMode(false));
  const contents = btn(zh ? "全文" : "Full text", () => changeMode(true));
  modes.append(sections, contents);
  const field = el("input", "find-text");
  field.type = "search";
  field.maxLength = 200;
  field.placeholder = zh ? "搜索所有原文" : "Search all files";
  field.setAttribute("aria-label", field.placeholder);
  const results = el("div", "find-results");
  const controls = el("div", "find-tools");
  const status = el("output");
  status.setAttribute("aria-live", "polite");
  const prevHit = btn("↑", () => stepHit(-1)),
    nextHit = btn("↓", () => stepHit(1));
  prevHit.setAttribute("aria-label", zh ? "上一处" : "Previous match");
  nextHit.setAttribute("aria-label", zh ? "下一处" : "Next match");
  controls.append(status, prevHit, nextHit);
  const hint = el("p", "find-hint");
  const matches = el("div", "find-list");
  results.append(controls, hint, matches);
  outline.append(title, modes, search, field, showMarked, tree, empty, results);
  let fullText = false,
    activeHit = null,
    hits = [],
    cursor = -1,
    truncated = false;
  function changeMode(full, focus = true) {
    fullText = full;
    sections.setAttribute("aria-pressed", String(!full));
    contents.setAttribute("aria-pressed", String(full));
    search.hidden = showMarked.hidden = tree.hidden = full;
    results.hidden = field.hidden = !full;
    if (full) empty.hidden = true;
    else search.oninput();
    if (focus) (full ? field : search).focus();
  }
  function showHits() {
    controls.hidden = !hits.length;
    hint.hidden = !!hits.length;
    hint.textContent = field.value.trim()
      ? zh
        ? "没有匹配的原文。"
        : "No matching lines."
      : zh
        ? "输入词语即可搜索全部文件。回车跳到下一处，Shift + 回车返回上一处。"
        : "Search the text of every file. Enter jumps to the next match, Shift + Enter to the previous one.";
    status.textContent =
      (cursor < 0 ? "" : cursor + 1 + " / ") +
      hits.length +
      (truncated ? "+" : "") +
      (zh ? " 行" : " lines");
    matches.replaceChildren();
    const addPage = (start) => {
      for (const [i, hit] of hits.entries()) {
        if (i < start || i >= start + 30) continue;
        const row = btn("", () => jumpTo(i));
        row.className = "find-hit";
        row.dataset.index = i;
        row.title = hit.path + " · L" + hit.line;
        const label = el("span", "find-location");
        label.append(el("span", "", hit.path), el("b", "", "L" + hit.line));
        const preview = el("span", "find-preview");
        const end = hit.offset + hit.term.length;
        preview.append(
          (hit.offset > 28 ? "…" : "") +
            hit.text.slice(Math.max(0, hit.offset - 28), hit.offset),
          el("mark", "", hit.term),
          hit.text.slice(end, end + 48) +
            (hit.text.length > end + 48 ? "…" : ""),
        );
        row.append(label, preview);
        matches.append(row);
      }
      if (hits.length > start + 30) {
        const more = btn(zh ? "更多结果" : "More results", () => {
          more.remove();
          addPage(start + 30);
        });
        more.className = "find-more";
        matches.append(more);
      }
    };
    addPage(0);
  }
  function stepHit(delta) {
    if (!hits.length) return;
    jumpTo(
      (cursor < 0
        ? delta > 0
          ? 0
          : hits.length - 1
        : cursor + delta + hits.length) % hits.length,
    );
  }
  function jumpTo(index) {
    cursor = index;
    const hit = hits[index];
    if (!hit) return;
    status.textContent =
      index +
      1 +
      " / " +
      hits.length +
      (truncated ? "+" : "") +
      (zh ? " 行" : " lines");
    while (matches.querySelectorAll(".find-hit").length <= index) {
      const more = matches.querySelector(".find-more");
      if (!more) break;
      more.click();
    }
    matches.querySelector("[aria-current]")?.removeAttribute("aria-current");
    const target = matches.children[index];
    target.setAttribute("aria-current", "location");
    target.scrollIntoView({ block: "nearest" });
    if (compact.matches) setOutline(false);
    mobile("source");
    root.classList.remove("diagram-wide");
    expand.textContent = zh ? "专注看图" : "Expand diagram";
    panes.apply();
    const node = nodeAt(hit.path, hit.line);
    if (node) select(node, true);
    activeHit = hit;
    fileView(hit.path, hit.line);
    range.textContent = "L" + hit.line;
  }
  field.oninput = () => {
    cursor = -1;
    if (activeHit) {
      activeHit = null;
      code.querySelector(".find-line")?.classList.remove("find-line");
      const mark = code.querySelector("mark");
      if (mark) mark.replaceWith(mark.textContent);
    }
    ({ hits, truncated } = findLines(study.files, field.value));
    showHits();
  };
  field.onkeydown = (e) => {
    if (e.isComposing) return;
    if (["Enter", "ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      stepHit(e.shiftKey || e.key === "ArrowUp" ? -1 : 1);
    }
  };
  const findShortcut = (e) => {
    if (
      (e.ctrlKey || e.metaKey) &&
      e.shiftKey &&
      e.key.toLowerCase() === "f" &&
      !e.altKey &&
      !e.isComposing
    ) {
      if (
        !root.isConnected ||
        root.closest("[hidden]") ||
        d.querySelector("dialog[open]:not(.outline-drawer)")
      )
        return;
      e.preventDefault();
      setOutline(true);
      changeMode(true);
      field.select();
    }
  };
  win.addEventListener("keydown", findShortcut);
  showHits();
  const compact = win.matchMedia("(max-width:959px)");
  const panes = installSplitters(
    root,
    region,
    source,
    atlas,
    compact,
    zh,
    layout,
    saveLayout,
  );
  const nodeButtons = new Map(),
    branchButtons = new Map(),
    parents = new Map(),
    subtrees = new Map();
  const children = new Map();
  for (const edge of graph.edges) {
    if (edge.kind !== "contains") continue;
    parents.set(edge.to, edge.from);
    if (!children.has(edge.from)) children.set(edge.from, []);
    children.get(edge.from).push(edge.to);
  }
  let selectedRow;
  function unfold(id, expanded) {
    const branch = branchButtons.get(id);
    if (!branch) return;
    branch.setAttribute("aria-expanded", String(expanded));
    subtrees.get(id).hidden = !expanded;
  }
  function updateBookmark() {
    const active = marked.has(current.id);
    const label = active
      ? zh
        ? "移除书签"
        : "Remove bookmark"
      : zh
        ? "添加书签"
        : "Add bookmark";
    bookmark.setAttribute("aria-pressed", String(active));
    bookmark.setAttribute("aria-label", label);
    bookmark.title = label + " · " + current.label;
  }
  function refreshMarks() {
    updateBookmark();
    showMarked.setAttribute("aria-pressed", String(onlyMarked));
    showMarked.textContent = (zh ? "书签" : "Bookmarks") + " · " + marked.size;
    for (const [id, target] of nodeButtons)
      target.toggleAttribute("data-bookmarked", marked.has(id));
  }
  function highlight(n) {
    updateBookmark();
    if (selectedRow) selectedRow.removeAttribute("aria-current");
    selectedRow = nodeButtons.get(n.id);
    if (!selectedRow) return;
    selectedRow.setAttribute("aria-current", "location");
    let id = n.id;
    while (parents.has(id)) {
      id = parents.get(id);
      unfold(id, true);
    }
    if (!outline.hidden) {
      const row = selectedRow.getBoundingClientRect(),
        box = tree.getBoundingClientRect();
      if (row.top < box.top || row.bottom > box.bottom)
        tree.scrollTop += row.top - box.top - box.height * 0.34;
    }
  }
  function addEntry(node, list, depth) {
    const item = el("li"),
      row = el("div", "outline-row");
    row.style.setProperty("--depth", String(Math.min(depth, 6)));
    const leaf = node.kind === "file" ? node.path : node.label;
    const target = btn("", () => {
      if (compact.matches) setOutline(false);
      select(node, true);
    });
    target.className = "outline-node";
    target.dataset.kind = node.kind;
    target.title = node.path + " · L" + node.start + " · " + node.label;
    target.setAttribute("aria-label", leaf);
    target.append(
      el("span", "", leaf),
      el("small", "", node.kind === "file" ? "" : "L" + node.start),
    );
    nodeButtons.set(node.id, target);
    item.append(row);
    const ids = children.get(node.id);
    if (ids?.length) {
      const group = el("ul");
      const expandBranch = btn("›", () => unfold(node.id, group.hidden));
      expandBranch.className = "outline-branch";
      expandBranch.setAttribute(
        "aria-label",
        (zh ? "展开或收起 " : "Toggle ") + leaf,
      );
      branchButtons.set(node.id, expandBranch);
      subtrees.set(node.id, group);
      row.append(expandBranch);
      for (const id of ids) addEntry(byId.get(id), group, depth + 1);
      item.append(group);
      unfold(node.id, graph.nodes.length <= 56 || node.path === current.path);
    } else row.append(el("span", "outline-stem"));
    row.append(target);
    list.append(item);
  }
  const list = el("ul");
  for (const n of graph.nodes) if (!parents.has(n.id)) addEntry(n, list, 0);
  tree.append(list);
  refreshMarks();
  let beforeSearch;
  search.oninput = () => {
    const term = search.value.trim().toLocaleLowerCase();
    const keep = new Set();
    const filtering = !!term || onlyMarked;
    if (filtering) {
      beforeSearch ??= new Map([...subtrees].map(([id, g]) => [id, !g.hidden]));
      for (const n of graph.nodes) {
        if (onlyMarked && !marked.has(n.id)) continue;
        if (!(n.path + " " + n.label).toLocaleLowerCase().includes(term))
          continue;
        let id = n.id;
        keep.add(id);
        while (parents.has(id)) {
          id = parents.get(id);
          keep.add(id);
          unfold(id, true);
        }
      }
    }
    for (const [id, target] of nodeButtons)
      target.closest("li").hidden = filtering && !keep.has(id);
    empty.hidden = !filtering || keep.size > 0;
    empty.textContent =
      onlyMarked && !marked.size
        ? zh
          ? "选择章节后，点目录旁的书签图标即可收藏。"
          : "Use the bookmark icon beside Outline to save a section."
        : zh
          ? "没有匹配的章节"
          : "No matching sections";
    if (!filtering && beforeSearch) {
      for (const [id, visible] of beforeSearch) unfold(id, visible);
      beforeSearch = null;
      highlight(current);
    }
  };
  changeMode(false, false);
  function setOutline(open) {
    outline.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    region.classList.toggle("with-outline", open && !compact.matches);
    if (compact.matches && open) {
      drawer.showModal();
      (fullText ? field : search).focus();
    } else if (drawer.open) drawer.close();
    panes.apply();
    if (open) highlight(current);
  }
  drawer.oncancel = (e) => {
    e.preventDefault();
    setOutline(false);
  };
  drawer.onclick = (e) => {
    if (e.target === drawer) setOutline(false);
  };
  function placeOutline() {
    if (compact.matches) drawer.append(outline);
    else region.prepend(outline);
    close.hidden = !compact.matches;
    setOutline(!compact.matches);
  }
  compact.addEventListener("change", placeOutline);
  toolbar.append(toggle, bookmark, switcher);
  root.replaceChildren(toolbar, region, drawer);
  // Align the desktop outline switch with the study selector.
  const intro = d.querySelector("#reading .intro");
  if (intro) intro.prepend(toolbar);
  placeOutline();

  function mobile(side) {
    root.dataset.side = side;
    showMap.setAttribute("aria-pressed", String(side === "map"));
    showSrc.setAttribute("aria-pressed", String(side === "source"));
  }
  mobile("map");
  function fileView(path, focusLine) {
    const f = files.get(path);
    if (!f) return;
    filePick.value = path;
    code.classList.toggle("prose", prose(path));
    if (lastFile !== path) {
      lastFile = path;
      lines = f.text.split("\n");
    }
    // Bounded windows leave large source files responsive without losing a cited line.
    const first = Math.max(1, Math.min(focusLine - 36, lines.length - 153)),
      last = Math.min(lines.length, first + 152);
    const fragment = d.createDocumentFragment();
    lineList = [];
    const move = (line) => {
      fileView(path, line);
      code
        .querySelector('[data-line="' + line + '"]')
        ?.scrollIntoView({ block: "nearest" });
    };
    if (first > 1)
      fragment.append(btn(w.earlier, () => move(Math.max(1, first - 55))));
    for (let i = first; i <= last; i++) {
      const row = el("div", "line");
      row.dataset.line = i;
      if (current.path === path && i >= current.start && i <= current.end)
        row.classList.add("marked");
      const number = btn(String(i), () => fromLine(i));
      number.tabIndex = i === focusLine ? 0 : -1;
      number.setAttribute("aria-label", w.line + " " + i);
      const content = el("code", "", lines[i - 1] || " ");
      if (activeHit?.path === path && activeHit.line === i) {
        const { offset, term, text } = activeHit;
        row.classList.add("find-line");
        content.replaceChildren(
          text.slice(0, offset),
          el("mark", "", term),
          text.slice(offset + term.length),
        );
      }
      row.append(number, content);
      row.onclick = (e) => {
        if (e.target !== number) fromLine(i);
      };
      row.onkeydown = (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const next = Math.min(
            lines.length,
            Math.max(1, i + (e.key === "ArrowDown" ? 1 : -1)),
          );
          move(next);
          code.querySelector('[data-line="' + next + '"] button')?.focus();
        }
      };
      fragment.append(row);
      lineList.push(row);
    }
    if (last < lines.length)
      fragment.append(btn(w.later, () => move(last + 1)));
    code.replaceChildren(fragment);
    const row = lineList.find((r) => +r.dataset.line === focusLine);
    if (row) {
      const mark = row.querySelector("mark");
      code.scrollTop = Math.max(
        0,
        (mark || row).offsetTop - code.clientHeight * 0.33,
      );
      code.scrollLeft = mark
        ? Math.max(0, mark.offsetLeft - code.clientWidth * 0.25)
        : 0;
    }
  }
  function showSource(n, persist = true) {
    if (!n) return;
    current = n;
    highlight(n);
    picker.value = n.id;
    const index = picker.selectedIndex;
    progress.textContent = index + 1 + " / " + graph.nodes.length;
    previous.disabled = index === 0;
    next.disabled = index === graph.nodes.length - 1;
    steps.hidden = graph.nodes.length <= 1;
    range.textContent = "L" + n.start + (n.end > n.start ? "–" + n.end : "");
    if (activeHit && nodeAt(activeHit.path, activeHit.line)?.id !== n.id)
      activeHit = null;
    fileView(n.path, activeHit?.line ?? n.start);
    if (activeHit) range.textContent = "L" + activeHit.line;
    const about =
      n.explanation ??
      w.describe(
        n.kind,
        n.path,
        n.start,
        n.end,
        graph.edges.filter((e) => e.from === n.id || e.to === n.id).length,
      );
    if (!win.matchMedia("(prefers-reduced-motion: reduce)").matches && persist)
      detail.animate(
        [
          { opacity: 0.25, transform: "translateY(6px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 175 },
      );
    detail.replaceChildren(
      el("h2", "", n.label),
      el("p", "explanation", about),
    );
    const actions = el("div", "source-actions");
    if (
      n.id !== scope &&
      graph.edges.some((e) => e.from === n.id || e.to === n.id)
    )
      actions.append(
        btn(zh ? "查看直接关系" : "Inspect connections", () => {
          scope = n.id;
          mobile("map");
          render();
        }),
      );
    const href = sourceUrl?.(n);
    if (href) {
      const a = el("a", "original", w.original + " ↗");
      a.href = href;
      a.target = "_blank";
      a.rel = "noreferrer noopener";
      actions.append(a);
    }
    detail.append(actions);
    const related = graph.edges.filter((e) => e.from === n.id || e.to === n.id);
    if (related.length) {
      const fold = el("details", "relations");
      fold.append(
        el("summary", "", w.connections + " (" + related.length + ")"),
      );
      for (const e of related) {
        const from = byId.get(e.from),
          to = byId.get(e.to);
        fold.append(
          btn(
            from.label + " → " + to.label + (e.label ? " · " + e.label : ""),
            () => select(n.id === from.id ? to : from, true),
          ),
        );
        if (e.kind === "imports" && e.line)
          fold.append(
            btn(w.importLine + " · " + from.path + ":" + e.line, () => {
              mobile("source");
              fileView(from.path, e.line);
              range.textContent = "L" + e.line;
              for (const row of lineList)
                row.classList.toggle("marked", +row.dataset.line === e.line);
            }),
          );
      }
      detail.append(fold);
    }
    if (persist) remember?.(n.id);
  }
  function nodeAt(path, line) {
    return graph.nodes
      .filter((n) => n.path === path && n.start <= line && n.end >= line)
      .sort(
        (a, b) =>
          Number(a.kind === "file") - Number(b.kind === "file") ||
          a.end - a.start - (b.end - b.start),
      )[0];
  }
  function fromLine(line) {
    const n = nodeAt(lastFile, line);
    if (n) select(n, true);
    else {
      range.textContent = w.noNode;
      for (const row of lineList)
        row.classList.toggle("marked", +row.dataset.line === line);
    }
  }
  function focusFrame(id) {
    if (!ready) {
      pending = id;
      return;
    }
    const key = [...binding].find(([, sourceId]) => sourceId === id)?.[0];
    if (key)
      frame.contentWindow?.postMessage(
        { channel: frameChannel, action: "focus", id: key },
        "*",
      );
  }
  function scopeFor(n) {
    return (
      graph.nodes.find(
        (node) =>
          node.path === n.path &&
          node.kind === "file" &&
          graph.edges.some((e) => e.from === node.id && e.to === n.id),
      )?.id ?? n.id
    );
  }
  function select(n, focus) {
    if (!n) return;
    activeHit = null;
    if (![...binding.values()].includes(n.id)) {
      scope = scopeFor(n);
      current = n;
      render(n.id);
      remember?.(n.id);
    } else {
      showSource(n);
      if (focus) focusFrame(n.id);
    }
  }
  filePick.onchange = () => {
    const n = graph.nodes.find((n) => n.path === filePick.value);
    if (n) select(n, true);
    else {
      fileView(filePick.value, 1);
      range.textContent = w.noNode;
    }
  };
  picker.onchange = () => select(byId.get(picker.value), true);
  function render(focus) {
    const make = (preferTree) =>
      mapDiagram(
        study,
        graph,
        lang,
        scope,
        preferTree,
        frame.clientWidth < 560,
      );
    let mapped = make(false),
      html;
    try {
      html = ArchifyRenderer.render(mapped.diagram);
    } catch (err) {
      if (mapped.diagram.diagram_type !== "architecture") throw err;
      mapped = make(true);
      html = ArchifyRenderer.render(mapped.diagram);
    }
    // Resolve a saved chapter before navigating the iframe. Two synchronous
    // srcdoc writes can leave the overview loaded with the chapter's channel.
    if (
      scope === null &&
      focus &&
      byId.has(focus) &&
      ![...mapped.binding.values()].includes(focus)
    ) {
      scope = scopeFor(byId.get(focus));
      return render(focus);
    }
    binding = mapped.binding;
    moduleGroups = mapped.groups ?? new Map();
    indexOnly = mapped.indexOnly;
    indexNotice.hidden = !indexOnly;
    back.hidden = scope === null;
    frameChannel = crypto.randomUUID();
    ready = false;
    pending = focus;
    const bridge =
      "<script>(" +
      connectArchify.toString() +
      ")(" +
      JSON.stringify(frameChannel) +
      "," +
      JSON.stringify(themeOf()) +
      ")<" +
      "/script>";
    frame.srcdoc = html.replace("</body>", () => bridge + "</body>");
    showSource(current, false);
  }
  const onMessage = (e) => {
    if (e.source !== frame.contentWindow || e.data?.channel !== frameChannel)
      return;
    if (e.data.action === "ready") {
      ready = true;
      if (pending) {
        const id = pending;
        pending = null;
        focusFrame(id);
      }
    } else if (e.data.action === "select") {
      const members = moduleGroups.get(e.data.id);
      if (members) {
        scope = { members: members.ids, label: members.label };
        current = byId.get(members.ids[0]);
        render();
        return;
      }
      const n = byId.get(binding.get(e.data.id));
      if (n) {
        if (n.id !== current.id) showSource(n);
        frame.contentWindow?.postMessage(
          {
            channel: frameChannel,
            action: "evidence",
            id: e.data.id,
            text: detail.querySelector(".explanation")?.textContent,
            citation:
              n.path + " · L" + n.start + (n.end > n.start ? "–" + n.end : ""),
          },
          "*",
        );
      }
    } else if (
      e.data.action === "source" &&
      binding.get(e.data.id) === current.id
    ) {
      mobile("source");
      root.classList.remove("diagram-wide");
      panes.apply();
      expand.textContent = zh ? "专注看图" : "Expand diagram";
      code.focus({ preventScroll: true });
      fileView(current.path, activeHit?.line ?? current.start);
    }
  };
  win.addEventListener("message", onMessage);

  const narrow = win.matchMedia("(max-width:700px)");
  const adapt = () => {
    root.classList.remove("diagram-wide");
    panes.apply();
    expand.textContent = zh ? "专注看图" : "Expand diagram";
    render(current.id);
  };
  narrow.addEventListener("change", adapt);
  const look = new win.MutationObserver(() =>
    frame.contentWindow?.postMessage(
      { channel: frameChannel, action: "theme", theme: themeOf() },
      "*",
    ),
  );
  look.observe(d.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  root.disposeReader = () => {
    win.removeEventListener("keydown", findShortcut);
    panes.dispose();
    toolbar.remove();
    win.removeEventListener("message", onMessage);
    narrow.removeEventListener("change", adapt);
    compact.removeEventListener("change", placeOutline);
    look.disconnect();
  };
  render(byId.has(selected) ? selected : undefined);
  return {
    selected: () => current.id,
    layout: panes.preferences,
    bookmarks: () => [...marked],
  };
}
