// A hand-picked sequence takes precedence over the playlist. Keep the original
// cursor until the last request has played so mixing sources doesn't change it.
const $ = (id) => document.getElementById(id);
export function requests(library, zh, changed, play) {
  const order = [];
  let returnTo;
  const requested = new Set();
  const buttons = new Map();
  const status = $("queue-message");
  $("queue-title").textContent = zh ? "待播清单" : "Play queue";
  $("clear-queue").textContent = zh ? "清空" : "Clear";
  $("clear-queue").onclick = () => {
    order.length = 0;
    refresh();
    $("play").focus({ preventScroll: true });
    changed();
  };
  function label(button, text) {
    button.setAttribute("aria-label", text);
    button.title = text;
  }
  function setAction(index) {
    const button = buttons.get(index);
    const active = order.includes(index);
    button.setAttribute("aria-pressed", String(active));
    label(
      button,
      (active
        ? zh
          ? "移出待播"
          : "Remove from queue"
        : zh
          ? "加入待播"
          : "Add to queue") +
        " · " +
        library[index].name,
    );
  }
  function toggle(index) {
    const at = order.indexOf(index);
    if (at < 0) order.push(index);
    else order.splice(at, 1);
    status.textContent =
      library[index].name +
      (at < 0
        ? zh
          ? " 已加入待播"
          : " added to queue"
        : zh
          ? " 已移出待播"
          : " removed from queue");
    refresh();
    changed();
  }
  for (const [i, row] of document.querySelectorAll(".playlist li").entries()) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "enqueue";
    button.append($("queue-icon").content.cloneNode(true));
    button.onclick = () => toggle(i);
    buttons.set(i, button);
    row.append(button);
    setAction(i);
  }
  function refresh() {
    $("queue").hidden = !order.length;
    for (const i of buttons.keys()) setAction(i);
    const list = $("requests");
    list.replaceChildren();
    for (const [position, index] of order.entries()) {
      const { name, artist, recording } = library[index];
      const item = document.createElement("li");
      const offline = navigator.onLine === false && !recording;
      const action = (title, fn, content) => {
        const button = document.createElement("button");
        button.type = "button";
        label(button, title + " · " + name);
        button.onclick = fn;
        button.textContent = content;
        item.append(button);
        return button;
      };
      const title = action(
        zh ? "立即播放" : "Play now",
        () => play(index),
        name,
      );
      const by = document.createElement("small");
      by.textContent = offline ? (zh ? "需要联网" : "Needs internet") : artist;
      title.append(by);
      title.disabled = offline;
      const move = action(
        zh ? "上移" : "Move up",
        () => {
          order.splice(position, 1);
          order.splice(position - 1, 0, index);
          refresh();
          list.children[position - 1].children[position === 1 ? 0 : 1].focus();
          changed();
        },
        "↑",
      );
      move.disabled = position === 0;
      action(
        zh ? "移除" : "Remove",
        () => {
          toggle(index);
          (
            list.children[Math.min(position, list.children.length - 1)]
              ?.lastElementChild ?? buttons.get(index)
          ).focus({ preventScroll: true });
        },
        "×",
      );
      list.append(item);
    }
  }
  return {
    refresh,
    next: () =>
      order.find(
        (index) => navigator.onLine !== false || library[index].recording,
      ),
    base: (current) => returnTo ?? current,
    // Skip songs already heard during this interruption when rejoining the list.
    remaining: (indices) => indices.filter((i) => !requested.has(i)),
    take(index, current) {
      returnTo ??= current;
      requested.add(index);
      order.splice(order.indexOf(index), 1);
      refresh();
    },
    reset() {
      returnTo = undefined;
      requested.clear();
    },
  };
}
