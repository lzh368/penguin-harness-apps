import { episode } from "./stories.js";
import { scene } from "./scenes.js";
import { pose } from "./illustrations.js";

const $ = (id) => document.getElementById(id);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const control = (label, run) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.onclick = run;
  return button;
};

// A local play never mutates the conversation. Only the final editable message
// can reach the Agent, through the same explicit Send action as a normal chat.
export function prologue({ pause, send, playback }) {
  const modal = $("playhouse"),
    book = $("journal"),
    invite = $("invitation");
  const start = $("prologue"),
    actor = $("actor"),
    next = $("advance");
  let role, name, lang, story, step, branch, ending, line, timer, blink;
  let found = new Set();
  const t = (zh, en) => (lang === "zh" ? zh : en);
  const storeKey = () => "character-post/endings/1/" + location.pathname + "/" + role;
  const collection = () => story.routes.flatMap((r) => r.endings);
  const route = () => story.routes[branch];
  const finale = () => route()?.endings[ending];
  const script = () => [...story.opening, route()?.reaction, route()?.next, finale()?.reaction];
  const options = () => (step === 2 ? story.routes : step === 4 ? route().endings : []);
  const atEnd = () => step === 5;

  function update(id, speaker, language, busy) {
    if (role !== id || lang !== language) {
      close();
      role = id;
      lang = language;
      story = episode(id, lang);
      start.hidden = !story;
      if (!story) return;
      start.querySelector("span").textContent = t("序章", "Prologue");
      start.title = story.title;
      try {
        const stored = JSON.parse(localStorage.getItem(storeKey()) || "[]");
        found = new Set(
          stored.filter((i) => Number.isInteger(i) && i >= 0 && i < collection().length),
        );
      } catch {
        found = new Set();
      }
    }
    name = speaker;
    start.disabled = busy;
    $("to-chat").disabled = busy;
  }

  function open() {
    if (!story || start.disabled) return;
    pause();
    $("story-title").textContent = story.title;
    $("fiction").textContent = t("原创序章 · 手写故事", "Original prologue · Scripted");
    $("review-story").textContent = t("回看", "Journal");
    $("leave-story").textContent = t("退出", "Exit");
    $("earlier").textContent = t("上句", "Back");
    $("again").textContent = t("重玩", "Replay");
    $("journal-title").textContent = t("故事回看", "Story journal");
    $("close-book").textContent = t("返回", "Return");
    $("invitation-title").textContent = t("和" + name + "继续聊", "Chat with " + name);
    $("handoff-note").textContent = t(
      "序章已结束。你可以修改下面的话，发送后由 AI 角色回复。故事中的选择不会自动发送。",
      "The scripted story ends here. Edit the message below, then send it for an AI reply. Only the edited message goes into the conversation.",
    );
    $("back-story").textContent = t("返回故事", "Back to story");
    $("to-chat").textContent = t("发送给 AI", "Send to AI");
    $("set").innerHTML = scene(story.place, role === "ren" ? "night" : "day");
    $("keepsake").setAttribute("href", "./art/keepsakes.svg#" + role);
    modal.dataset.cast = role;
    modal.showModal();
    jump(0);
    function blinkEyes() {
      if (!modal.open) return;
      if (!reduced()) actor.dataset.blink = "1";
      blink = setTimeout(() => {
        actor.dataset.blink = "0";
        blink = setTimeout(blinkEyes, 2700 + Math.random() * 1800);
      }, 120);
    }
    blink = setTimeout(blinkEyes, 2300);
  }
  function stop() {
    clearTimeout(timer);
    timer = null;
    actor.dataset.talk = "0";
  }
  function close() {
    stop();
    if (modal.open) playback.story("");
    clearTimeout(blink);
    actor.dataset.blink = "0";
    book.close();
    invite.close();
    modal.close();
  }
  function remember() {
    const key = branch * 2 + ending;
    if (found.has(key)) return;
    found.add(key);
    try {
      localStorage.setItem(storeKey(), JSON.stringify([...found]));
    } catch {
      // The journal also works in memory when browser storage is unavailable.
    }
  }

  function jump(index, first = branch, last = ending, instant = false) {
    stop();
    step = index;
    branch = step > 2 ? first : null;
    ending = atEnd() ? last : null;
    line = script()[index];
    if (atEnd()) remember();
    const choices = options();
    modal.dataset.cue = atEnd() ? "ending" : choices.length ? "choice" : "line";
    $("speaker").textContent = name;
    $("folio").textContent = String(step + 1).padStart(2, "0") + " / 06";
    $("ending").textContent = atEnd() ? finale().title : "";
    $("earlier").disabled = step === 0;
    $("again").hidden = !atEnd();
    $("reading").textContent = line.text;
    playback.story(line.text);
    $("line").textContent = "";
    $("line").parentElement.scrollTop = 0;
    $("branches").replaceChildren(
      ...choices.map((option, i) => {
        const b = control(option.choice, () => {
          if (timer) finish();
          if (step === 2) jump(3, i);
          else jump(5, branch, i);
        });
        const key = document.createElement("kbd");
        key.textContent = String(i + 1);
        key.setAttribute("aria-hidden", "true");
        b.prepend(key);
        return b;
      }),
    );
    const previous = actor.dataset.mood;
    if (previous !== line.mood || actor.dataset.id !== role) {
      actor.dataset.id = role;
      actor.dataset.mood = line.mood;
      pose(actor, role, line.mood);
    }
    if (!reduced() && !instant) {
      const surprise = line.mood === "surprised" || line.mood === "laugh";
      actor.animate(
        surprise
          ? [{ translate: "0 0" }, { translate: "0 -10px" }, { translate: "0 0" }]
          : [
              { translate: "0 4px", opacity: 0.85 },
              { translate: "0 0", opacity: 1 },
            ],
        { duration: 380, easing: "ease-out" },
      );
    }
    next.hidden = false;
    next.textContent = t("显示全文", "Show full line");
    next.focus({ preventScroll: true });
    if (instant || reduced()) return finish();
    const chars = Array.from(line.text);
    let i = 0;
    function type() {
      const letter = chars[i++];
      $("line").textContent += letter;
      actor.dataset.talk = String(Math.floor(i / (lang === "zh" ? 3 : 6)) % 2);
      if (i === chars.length) return finish();
      const delay = /[。！？….,，!?]/.test(letter) ? 145 : t(39, 19);
      timer = setTimeout(type, delay);
    }
    type();
  }
  function finish() {
    stop();
    $("line").textContent = line.text;
    next.textContent = atEnd() ? t("继续 AI 对话", "Continue with AI") : t("下一句", "Next");
    next.hidden = options().length > 0;
    if (next.hidden && !book.open) $("branches").firstElementChild.focus({ preventScroll: true });
  }
  function advance() {
    playback.stop();
    if (timer) return finish();
    if (options().length) return;
    if (!atEnd()) return jump(step + 1);
    $("handoff-text").value = finale().question;
    $("to-chat").disabled = start.disabled;
    invite.showModal();
  }
  function review() {
    playback.stop();
    finish();
    const list = $("past-lines");
    list.replaceChildren();
    for (const [index, beat] of script()
      .slice(0, step + 1)
      .entries()) {
      const item = document.createElement("li");
      const choice = index === 3 ? route().choice : index === 5 ? finale().choice : "";
      if (choice) {
        const reply = document.createElement("p");
        reply.textContent = t("你的选择 · ", "You chose · ") + choice;
        item.append(reply);
      }
      item.append(
        control(beat.text, () => {
          book.close();
          jump(index, branch, ending, true);
        }),
      );
      list.append(item);
    }
    $("collected").textContent = t("已收集的结局", "Endings found") + " · " + found.size + " / 4";
    $("endings").replaceChildren(
      ...collection().map((item, i) => {
        const known = found.has(i);
        const b = control(known ? item.title : t("尚未解锁", "Undiscovered"), () => {
          book.close();
          jump(5, Math.floor(i / 2), i % 2, true);
        });
        b.disabled = !known;
        return b;
      }),
    );
    book.showModal();
  }
  start.onclick = open;
  $("review-story").onclick = review;
  $("leave-story").onclick = close;
  $("close-book").onclick = () => book.close();
  $("earlier").onclick = () => jump(step - 1, branch, ending, true);
  $("again").onclick = () => jump(0);
  $("line").onclick = advance;
  next.onclick = advance;
  $("back-story").onclick = () => invite.close();
  $("handoff-text").oninput = () => {
    $("to-chat").disabled = start.disabled || !$("handoff-text").value.trim();
  };
  $("to-chat").onclick = () => {
    const text = $("handoff-text").value.trim();
    if (!text || start.disabled) return;
    close();
    send(text);
  };
  modal.oncancel = (event) => {
    if (event.target !== modal) return;
    event.preventDefault();
    close();
  };
  modal.onkeydown = (event) => {
    if (book.open || invite.open || event.altKey || event.metaKey || event.ctrlKey || event.repeat)
      return;
    if (event.key === "ArrowLeft" && step > 0) $("earlier").click();
    else if (event.key === "ArrowRight") advance();
    else if (/^[12]$/.test(event.key)) $("branches").children[Number(event.key) - 1]?.click();
    else return;
    event.preventDefault();
  };
  return { update, close };
}
