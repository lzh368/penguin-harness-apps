// This reader works with the documentation bundled with the plugin. Searching,
// opening a chapter and starting a draft never contact the model.
const $ = (id) => document.getElementById(id);
const normalize = (value) => value.normalize("NFKC").toLocaleLowerCase().trim();
export function matches(articles, value, language) {
  const tokens = normalize(value).split(/\s+/u).filter(Boolean);
  if (!tokens.length) return articles;
  return articles
    .map((item) => {
      const title = normalize(item[language].title);
      const keywords = normalize(item.terms.join(" "));
      const body = normalize(item[language].steps.join(" "));
      let score = 0;
      for (const token of tokens) {
        if (title.includes(token)) score += 9;
        else if (keywords.includes(token)) score += 5;
        else if (body.includes(token)) score += 2;
        else return { item, score: 0 };
      }
      return { item, score };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((hit) => hit.item);
}
function element(tag, copy) {
  const node = document.createElement(tag);
  node.textContent = copy;
  return node;
}
function instructions(article, lang, copy) {
  const details = element("div", "");
  const list = element("ol", "");
  for (const text of article[lang].steps) list.append(element("li", text));
  const source = element("a", copy.openDocs + " ↗");
  source.href = article[lang].url;
  source.target = "_blank";
  source.rel = "noreferrer";
  details.append(list, source);
  return details;
}
export function createHandbook({ api, language, text, newQuestion }) {
  let articles = [],
    selected = null,
    lastDraft = "",
    ready = false;
  const root = $("reader");
  const search = $("lookup");
  const groups = $("shelf");
  const hits = $("entries");
  const draft = $("quick-answer");
  function block(item) {
    const copy = text(),
      lang = language();
    const row = document.createElement("details");
    row.open = item === selected;
    const title = document.createElement("summary");
    title.append(
      element("span", item[lang].title),
      element("small", copy.groups[item.page]),
    );
    const body = instructions(item, lang, copy);
    const ask = element(
      "button",
      $("create").elements.text.value.trim() ? copy.resume : copy.askMore,
    );
    ask.type = "button";
    ask.onclick = () => newQuestion(item[lang].title);
    body.append(ask);
    row.append(title, body);
    row.addEventListener("toggle", () => {
      if (!row.isConnected) return;
      if (row.open) {
        selected = item;
        for (const sibling of hits.children)
          if (sibling !== row) sibling.open = false;
      } else if (selected === item) selected = null;
    });
    return row;
  }
  function results() {
    const copy = text();
    const filtered = groups.value
      ? articles.filter((a) => a.page === groups.value)
      : articles;
    const found = matches(filtered, search.value, language());
    $("article-count").textContent = copy.count(found.length, articles.length);
    $("reset-lookup").hidden = !search.value && !groups.value;
    hits.replaceChildren(...found.map(block));
    if (!found.length && $("retry-docs").hidden)
      hits.append(element("p", ready ? copy.noArticles : copy.loadingDocs));
  }
  function open(show, item = null) {
    $("threads").hidden = show;
    root.hidden = !show;
    $("history").setAttribute("aria-pressed", String(!show));
    $("manual").setAttribute("aria-pressed", String(show));
    if (item) {
      selected = item;
      groups.value = "";
      search.value = "";
    }
    if (show) results();
    if (item)
      hits.querySelector("details[open]")?.scrollIntoView({ block: "nearest" });
    else if (show) search.focus();
  }
  function suggest(value, force = false) {
    const lang = language(),
      copy = text();
    const key = lang + "|" + value;
    if (lastDraft === key && !force) return;
    lastDraft = key;
    draft.hidden = true;
    const q = normalize(value).slice(0, 550);
    if (q.length < 2) return;
    // Literal terms prevent regular expression injection and keep costs bounded.
    const ranked = articles
      .map((a) => ({
        a,
        weight:
          a.terms.reduce((n, t) => n + (q.includes(t) ? t.length : 0), 0) +
          (q === normalize(a[lang].title) ? 100 : 0),
      }))
      .sort((a, b) => b.weight - a.weight);
    if (!ranked[0]?.weight) return;
    const item = ranked[0].a;
    const detail = element("details", "");
    detail.append(
      element("summary", copy.quickAnswer + " · " + item[lang].title),
      instructions(item, lang, copy),
    );
    draft.replaceChildren(detail);
    draft.hidden = false;
  }
  function translate() {
    const copy = text(),
      old = groups.value;
    groups.replaceChildren(
      new Option(copy.allSections, ""),
      ...Object.entries(copy.groups).map(
        ([key, group]) => new Option(group, key),
      ),
    );
    groups.value = old;
    groups.setAttribute("aria-label", copy.allSections);
    search.placeholder = copy.searchDocs;
    search.setAttribute("aria-label", copy.searchDocs);
    $("manual-total").textContent = ready ? String(articles.length) : "";
    if (!root.hidden) results();
    suggest($("create").elements.text.value, true);
  }
  async function load() {
    $("retry-docs").hidden = true;
    if (!root.hidden) results();
    try {
      const data = await api("/handbook");
      if (!Array.isArray(data.articles)) throw new Error();
      articles = data.articles;
      ready = true;
      $("retry-docs").hidden = true;
      translate();
    } catch {
      $("retry-docs").hidden = false;
      hits.replaceChildren();
    }
  }
  $("retry-docs").onclick = load;
  $("history").onclick = () => open(false);
  $("manual").onclick = () => open(true);
  $("reset-lookup").onclick = () => {
    groups.value = "";
    search.value = "";
    results();
    search.focus();
  };
  search.oninput = groups.onchange = results;
  document.addEventListener("keydown", (event) => {
    if (
      event.key !== "/" ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      $("dialog").open ||
      event.target.closest?.("input,select,textarea,[contenteditable]")
    )
      return;
    event.preventDefault();
    const field = root.hidden ? $("search") : search;
    field.focus();
    field.select();
  });
  return {
    translate,
    load,
    suggest,
    syncButtons() {
      const copy = text();
      const label = $("create").elements.text.value.trim()
        ? copy.resume
        : copy.askMore;
      for (const action of hits.querySelectorAll("button"))
        action.textContent = label;
    },
    history() {
      open(false);
    },
    showQuestion(i) {
      if (!ready || !articles[i]) return false;
      open(true, articles[i]);
      hits
        .querySelector("details[open] summary")
        ?.focus({ preventScroll: true });
      return true;
    },
  };
}
