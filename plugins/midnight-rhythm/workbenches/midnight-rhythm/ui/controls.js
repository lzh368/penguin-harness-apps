"use strict";

const keyLane = { f: 0, ArrowUp: 0, j: 1, ArrowDown: 1 };
document.addEventListener("keydown", (e) => {
  if (
    e.repeat &&
    (e.key === "Enter" || e.key === " ") &&
    e.target.closest(".pad")
  )
    e.preventDefault();
  if (
    $("trainer").open ||
    $("sync").open ||
    $("help").open ||
    e.repeat ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (phase === "playing" && key in keyLane) {
    e.preventDefault();
    strike(keyLane[key], "key:" + e.code);
  } else if (key === "Escape" && phase === "playing") {
    e.preventDefault();
    void pause();
  } else if (key === " " && !e.target.closest("button")) {
    if (phase === "playing") {
      e.preventDefault();
      void pause();
    } else if (phase === "paused") {
      e.preventDefault();
      void start();
    }
  }
});
document.addEventListener("keyup", (e) => release("key:" + e.code));
window.addEventListener("blur", () => {
  activeHold = null;
});
for (const [id, lane] of [
  ["high", 0],
  ["low", 1],
]) {
  const pad = $(id);
  pad.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    strike(lane, "pointer:" + e.pointerId);
  };
  pad.onpointerup =
    pad.onpointercancel =
    pad.onlostpointercapture =
      (e) => release("pointer:" + e.pointerId);
  pad.onkeydown = (e) => {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    if (!e.repeat) strike(lane, "key:" + e.code);
  };
  pad.onclick = (e) => {
    if (e.detail === 0) strike(lane);
  };
}
