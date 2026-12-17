"use strict";

// Use the same local recording as the game. A preview never starts
// a chart, advances the score or gets permission to resume after a song change.
let audition = null;
function setListening(on) {
  const button = $("listen");
  button.disabled = muted;
  button.setAttribute("aria-pressed", String(on));
  button.querySelector("use").setAttribute("href", on ? "#i-pause" : "#i-play");
  button.querySelector("span").textContent = muted
    ? zh
      ? "已静音"
      : "Muted"
    : on
      ? zh
        ? "停止试听"
        : "Stop preview"
      : zh
        ? "试听"
        : "Preview";
  $("gallery").classList.toggle("listening", on);
}
function stopPreview() {
  if (!audition) return;
  clearTimeout(audition.timer);
  audition = null;
  stopSound();
  setListening(false);
}
async function listen() {
  if (phase !== "ready" || muted) return;
  if (audition) return stopPreview();
  const request = { timer: 0 };
  audition = request;
  $("details").removeAttribute("role");
  $("details").textContent = descriptions[modes.indexOf(mode)];
  setListening(true);
  try {
    prepareSound();
    music.currentTime = clubTracks[route].preview;
    await resumeSound();
    if (request !== audition) return;
    request.timer = setTimeout(stopPreview, beat * 16000);
  } catch {
    if (request !== audition) return;
    stopPreview();
    showAudioError();
  }
}
function showTrack() {
  const paper = ["#ff4378", "#ff704f", "#33dac2", "#5dc7ff", "#e658d8"][route];
  document.documentElement.style.setProperty("--paper", paper);
  $("gallery").style.setProperty("--period", beat + "s");
  $("cover").dataset.art = String(route);
  $("number").textContent = String(route + 1).padStart(2, "0");
  $("record").textContent = records[route]
    ? records[route].toLocaleString()
    : "—";
  $("best-label").textContent = words.record;
  $("length").textContent = stamp(Math.round(duration));
  $("notes-count").textContent = chart.length + (zh ? " 音符" : " notes");
  if (motion) {
    $("gallery")
      .getAnimations()
      .forEach((a) => a.cancel());
    $("gallery").animate(
      [
        { opacity: 0.6, transform: "translateX(-4%) rotate(-3deg)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 210, easing: "ease-out" },
    );
  }
}
function cycleSong(step) {
  if (phase !== "ready") return;
  preview((route + step + routes.length) % routes.length);
}
$("previous").onclick = () => cycleSong(-1);
$("next").onclick = () => cycleSong(1);
$("listen").onclick = listen;
setListening(false);
document.addEventListener("keydown", (e) => {
  if (
    phase !== "ready" ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.defaultPrevented ||
    document.querySelector("dialog[open]")
  )
    return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    cycleSong(e.key === "ArrowLeft" ? -1 : 1);
    if (e.target.closest("#routes"))
      $(routes[route]).focus({ preventScroll: true });
  } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    e.preventDefault();
    const i =
      (modes.indexOf(mode) + (e.key === "ArrowUp" ? -1 : 1) + modes.length) %
      modes.length;
    $(modes[i]).click();
    if (e.target.closest("#variants")) $(mode).focus({ preventScroll: true });
  } else if (
    e.key === "Enter" &&
    !e.repeat &&
    (!e.target.closest("button") ||
      e.target.matches(
        '#variants [aria-pressed="true"],#routes [aria-pressed="true"]',
      ))
  ) {
    e.preventDefault();
    start();
  }
});
const sleeve = $("gallery");
let gesture;
sleeve.addEventListener("pointerdown", (e) => {
  if (!e.isPrimary || e.button !== 0 || e.target.closest("button")) return;
  sleeve.setPointerCapture(e.pointerId);
  gesture = { x: e.clientX, y: e.clientY, id: e.pointerId };
});
sleeve.addEventListener("pointerup", (e) => {
  if (gesture?.id !== e.pointerId) return;
  const dx = e.clientX - gesture.x;
  if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(e.clientY - gesture.y) * 1.4)
    cycleSong(dx > 0 ? -1 : 1);
  gesture = null;
});
sleeve.addEventListener("lostpointercapture", () => {
  gesture = null;
});
const controlsCopy = zh
  ? [
      ["上轨", "按 F 或 ↑，也可以点左侧青色键出拳。"],
      ["下轨", "按 J 或 ↓，也可以点右侧橙色键滑铲。"],
      ["长音与双押", "光带从头按到尾。遇到金色连线，同时按下两键。"],
      ["选曲", "左右键换曲，上下键切难度。也可以左右滑动封面。"],
    ]
  : [
      ["Upper lane", "Press F or ↑, or tap the mint pad on the left."],
      ["Lower lane", "Press J or ↓, or tap the orange pad on the right."],
      [
        "Holds & chords",
        "Hold through ribbons. Hit both pads together for gold links.",
      ],
      [
        "Song select",
        "Swipe the artwork or press ← / → for songs, ↑ / ↓ for difficulty.",
      ],
    ];
for (const [label, description] of controlsCopy) {
  const line = document.createElement("p");
  const title = document.createElement("strong");
  title.textContent = label;
  line.append(title, document.createTextNode(description));
  $("tutorial").append(line);
}
$("help-title").textContent = zh ? "跟着节拍走" : "How to play";
$("got-it").textContent = zh ? "知道了" : "Got it";
$("how").onclick = () => $("help").showModal();
$("got-it").onclick = () => $("help").close();
for (const id of ["how", "adjust", "practice"])
  $(id).addEventListener("click", stopPreview, true);
for (const [id, text] of [
  ["how", $("help-title").textContent],
  ["previous", zh ? "上一曲" : "Previous track"],
  ["next", zh ? "下一曲" : "Next track"],
  ["routes", zh ? "选择曲目" : "Choose song"],
  ["pause", words.pause],
  ["sound", words.sound],
]) {
  $(id).setAttribute("aria-label", text);
  $(id).title = text;
}
$("pause").innerHTML = '<svg aria-hidden="true"><use href="#i-pause"/></svg>';
$("adjust").title = $("sync-title").textContent;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopPreview();
});
window.addEventListener("pagehide", stopPreview);
