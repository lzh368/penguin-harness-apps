"use strict";

// Script order in index.html allows an unpacked workbench to run on file://.
let phase = "ready",
  frame = 0;
function setPanel(state) {
  if (state !== "ready") stopPreview();
  document.body.dataset.phase = state;
  phase = state;
  const p = $("panel");
  showEnergy();
  if (state !== "playing") p.querySelector(".card").scrollTop = 0;
  $("select-song").textContent = zh ? "换曲" : "Songs";
  $("select-song").hidden = state !== "paused" && state !== "done";
  $("mix").textContent =
    state === "ready" ? clubTracks[route].artist : $("track").textContent;
  $("settings").hidden = state !== "ready";
  $("practice").hidden = state !== "ready";
  document.querySelector(".pads").hidden = state !== "playing";
  if (state === "ready") showTrack();
  $("start").disabled = state === "starting";
  p.hidden = state === "playing";
  $("results").hidden = state !== "done";
  $("retry").hidden = state !== "paused";
  $("routes").hidden = $("settings").hidden;
  $("station").hidden = state !== "playing";
  $("pause").disabled = state !== "playing";
  $("high").disabled = $("low").disabled = state !== "playing";
  $("heading").textContent =
    state === "done"
      ? words.complete
      : state === "paused"
        ? words.paused
        : $("track").textContent;
  $("details").removeAttribute("role");
  $("details").textContent =
    state === "done"
      ? words.score + " · " + points.toLocaleString()
      : state === "paused"
        ? words.wait
        : descriptions[modes.indexOf(mode)];
  $("start").textContent =
    state === "done"
      ? words.again
      : state === "paused"
        ? words.resume
        : state === "starting"
          ? words.loading
          : words.play;
  if (drill && state === "done") {
    $("heading").textContent =
      words.practice +
      " " +
      (drill.index + 1) +
      " · " +
      Math.round(100 * tempo()) +
      "%";
    $("start").textContent = zh ? "重练本段" : "Repeat phrase";
  }
  $("full-song").hidden = !(drill && state === "done");
  if (state === "done") {
    const previousBest = records[route];
    if (!drill) {
      records[route] = Math.max(records[route], points);
      try {
        localStorage.setItem(recordKey(), JSON.stringify(records));
      } catch {}
    }
    renderResults(previousBest);
  }
}

function preview(index) {
  const switching = route !== index;
  const keepListening = Boolean(audition && switching);
  if (keepListening) stopPreview();
  else if (!audition) stopSound();
  drill = null;
  chooseRoute(index);
  const lastMisses = !switching && phase === "done" ? missedTimes : null;
  resetScore();
  if (lastMisses) missedTimes = lastMisses;
  setPanel("ready");
  draw(0);
  if (keepListening) void listen();
}
function showAudioError() {
  $("details").setAttribute("role", "alert");
  $("details").textContent = words.error;
}
function playbackError() {
  drill = null;
  stopSound();
  resetScore();
  setPanel("ready");
  draw(0);
  showAudioError();
  $("start").focus({ preventScroll: true });
}
async function start() {
  if (phase === "starting" || phase === "playing") return;
  const resume = phase === "paused";
  setPanel("starting");
  try {
    if (!resume) {
      prepareSound();
      notes = (drill?.slice ?? chart).map((note) => ({ ...note, hit: false }));
      resetScore();
    }
    await resumeSound();
  } catch {
    playbackError();
    return;
  }
  setPanel("playing");

  if (document.hidden || !inView) {
    pause();
    return;
  }
  lastAdvance = performance.now();
  lastTime = elapsed();
  tick();
}
function pause() {
  if (phase !== "playing") return;
  activeHold = null;
  setPanel("paused");
  cancelAnimationFrame(frame);
  pauseSound();
  $("start").focus({ preventScroll: true });
}
$("full-song").textContent = zh ? "完整演奏" : "Full track";
$("full-song").onclick = () => {
  drill = null;
  start();
};
$("start").onclick = start;
$("pause").onclick = pause;
$("select-song").onclick = () => {
  if (phase !== "paused" && phase !== "done") return;
  preview(route);
  $(routes[route]).focus();
};
$("retry").onclick = () => {
  setPanel("ready");
  start();
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) void pause();
});

// Use wall time only to detect a stalled decoder. Scoring never advances while
// the audio clock is frozen, including time spent in the pause menu.
let lastAdvance = 0,
  lastTime = 0;
function tick() {
  if (phase !== "playing") return;
  const now = elapsed();
  if (now !== lastTime) {
    lastTime = now;
    lastAdvance = performance.now();
  } else if (performance.now() - lastAdvance > 10000) {
    playbackError();
    return;
  }
  if (music?.error) {
    playbackError();
    return;
  }
  const t = chartTime();
  advanceScore(t);
  draw(t);
  if (music?.ended || now >= trackEnd()) {
    pauseSound();
    setPanel("done");
    $("start").focus();
    return;
  }
  frame = requestAnimationFrame(tick);
}
let inView = true;
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  if (!inView) {
    stopPreview();
    void pause();
  }
}).observe(canvas);
window.addEventListener("pagehide", pause);

function resize() {
  measureStage();
  draw(phase === "ready" ? 0 : phase === "done" ? duration : chartTime());
}
new ResizeObserver(resize).observe(canvas);
window.addEventListener("resize", resize);
setPanel("ready");
resize();
