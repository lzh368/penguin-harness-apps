import { bindControls } from "./controls.js";
import { COURSE, REGIONS, region, STEP, newRide, step } from "./ride.js";
import { drawMountain } from "./mountain.js";
import { soundtrack } from "./sound.js";
import { en, zh } from "./words.js";
import { trail, progress, stampBook, routes } from "./passport.js";
import { renderMenu, renderHud, openGuide, soundButton } from "./interface.js";

function language() {
  const query = new URLSearchParams(location.search).get("lang");
  if (query) return query;
  try {
    if (window.parent !== window && window.parent.document.documentElement.lang)
      return window.parent.document.documentElement.lang;
  } catch {}
  return navigator.language;
}
const words = language().toLowerCase().startsWith("zh") ? zh : en;
const $ = (id) => document.getElementById(id);
const board = document.querySelector("canvas");
document.documentElement.lang = words === zh ? "zh" : "en";
document.title = words.title;
for (const node of document.querySelectorAll("[data-i]"))
  node.textContent = words[node.dataset.i];
board.setAttribute("aria-label", words.course);
$("slope").setAttribute("aria-label", words.course);
document.querySelector(".controls").setAttribute("aria-label", words.controls);
function load(key) {
  try {
    return localStorage.getItem("frostline." + key);
  } catch {
    return null;
  }
}
function store(key, value) {
  try {
    localStorage.setItem("frostline." + key, String(value));
  } catch {}
}
function number(key) {
  const n = Number(load(key));
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
}
const medals = number("medals") & ((1 << REGIONS) - 1);
const state = {
  screen: "ready",
  endless: true,
  departure: 0,
  longest: number("longest"),
  chain: number("chain"),
  record: number("best"),
  medals,
  book: stampBook(load("book"), medals),
  muted: load("muted") === "true",
  assist: load("coach") !== "false",
  lastMessage: 0,
  goalUntil: 0,
};
const music = soundtrack();
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let r = newRide(true),
  card = trail(r),
  previous = 0,
  lag = 0,
  animation = 0;
const controls = bindControls({
  board,
  screen: () => state.screen,
  air: () => r.mode === "air",
  start: () => play(state.screen !== "paused"),
  togglePause: () => (state.screen === "paused" ? play(false) : pause()),
  toggleSound: () => $("sound").click(),
  sail: () => $("launch").click(),
});
function resetControls() {
  controls.reset();
  r.buffer = 0;
  $("prompt").hidden = true;
  $("slope").classList.remove("jump-now");
}
function status() {
  renderMenu(state, r, words);
  music.set(state.screen === "playing", state.muted);
}
function saveRun() {
  if (!state.endless || !r.x) return;
  state.longest = Math.max(state.longest, Math.floor(r.x));
  state.medals |= r.medals;
  state.chain = Math.max(state.chain, r.bestStreak);
  for (const key of ["longest", "medals", "chain", "book"])
    store(key, state[key]);
}
function draw() {
  drawMountain(board, r);
  if (state.screen === "playing") renderHud(state, r, words);
}
function preview(time) {
  if (
    state.screen !== "ready" ||
    document.hidden ||
    reduce.matches ||
    $("guide").open
  )
    return;
  // Animate the postcard at 24 Hz, with no physics or inputs before the start.
  if (time - previous >= 1000 / 24) {
    r.time += Math.min(0.08, (time - previous) / 1000);
    previous = time;
    draw();
  }
  animation = requestAnimationFrame(preview);
}
function postcard() {
  if (state.screen !== "ready") return;
  cancelAnimationFrame(animation);
  previous = performance.now();
  draw();
  if (!reduce.matches) animation = requestAnimationFrame(preview);
}
function menu(endless, departure = state.departure) {
  saveRun();
  resetControls();
  cancelAnimationFrame(animation);
  state.screen = "ready";
  state.endless = endless;
  state.departure = departure;
  r = newRide(endless, endless ? departure : 0);
  r.preview = true;
  status();
  postcard();
}
function announce(text, seconds = 1.3) {
  $("message").textContent = text;
  state.lastMessage = r.time + seconds;
}
function collect(oldBook) {
  const earned = state.book & ~oldBook;
  if (!earned) return;
  store("book", state.book);
  const row = 31 - Math.clz32(earned);
  const title = words.tasks[routes[Math.floor(row / 3)][row % 3]];
  $("goal").textContent = "★  " + words.stamp + " · " + title;
  state.goalUntil = r.time + 2.15;
}
function feedback(oldRegion) {
  if (state.endless && (r.cue || r.news || oldRegion !== r.ridge)) {
    const oldBook = state.book;
    state.book = progress(card, r, oldBook);
    if (oldBook !== state.book) collect(oldBook);
  }
  if (r.news) music.cue(r.news);
  if (oldRegion !== r.ridge) {
    const won = r.news === "escaped";
    const unlocked = won && region(r) !== 0 && (r.medals & ~state.medals) !== 0;
    saveRun();
    announce(
      (won ? words.win + " · " : "") +
        (unlocked
          ? words.nextScene(words.areas[region(r)])
          : words.areas[region(r)]),
      2,
    );
  }
  const c = r.cue;
  if (!c) return;
  music.cue(c, r.streak);
  if (state.endless && r.x % COURSE < 32 && r.ridge > 0) return;
  if (c === "fall") announce(words.fall);
  else if (c === "rescue") announce(words.rescue);
  else if (c === "recover") announce(words.recover, 0.75);
  else if (c.type === "boost")
    announce(
      c.fox
        ? words.fox
        : words.reward(c.rock, c.bonus) +
            (r.streak > 1 ? " · ×" + Math.min(5, r.streak) : ""),
    );
  else if (
    c.type === "land" &&
    (c.stamp ||
      c.flips ||
      c.carve ||
      (!r.burst && r.jumped && r.time >= state.lastMessage))
  ) {
    announce(
      (c.stamp ? words.stamped + " · " : "") +
        (c.carve && !c.flips
          ? words.carve + " +" + c.points
          : words.landing(c.points, c.flips)),
      c.flips ? 1.1 : 0.82,
    );
  }
}
function frame(time) {
  if (state.screen !== "playing") return;
  // Limit catch-up work after a stall. All normal frames use fixed 120 Hz physics.
  lag += Math.min(0.08, Math.max(0, (time - previous) / 1000));
  previous = time;
  while (lag >= STEP) {
    const oldRegion = r.ridge;
    step(r, controls.sample(r.mode === "air"));
    lag -= STEP;
    feedback(oldRegion);
    if (r.mode === "finished") {
      state.record = Math.max(state.record, r.score);
      store("best", state.record);
      state.screen = "finished";
      resetControls();
      status();
      $("primary").focus();
      break;
    }
  }
  music.mix(r);
  draw();
  if (state.screen === "playing") animation = requestAnimationFrame(frame);
}
function play(restart) {
  if ($("guide").open || state.screen === "playing") return;
  cancelAnimationFrame(animation);
  if (restart) {
    r = newRide(state.endless, state.endless ? state.departure : 0);
    card = trail(r);
    state.lastMessage = state.goalUntil = 0;
    $("message").textContent = "";
  }
  resetControls();
  state.screen = "playing";
  status();
  board.focus({ preventScroll: true });
  previous = performance.now();
  lag = 0;
  draw();
  animation = requestAnimationFrame(frame);
}
function pause() {
  if (state.screen !== "playing") return;
  cancelAnimationFrame(animation);
  saveRun();
  state.screen = "paused";
  resetControls();
  status();
  draw();
}
for (const [i, name] of words.areas.entries())
  $("departure").add(new Option(name, String(i)));
$("mirror").checked = load("mirror") === "true";
$("slope").classList.toggle("mirror", $("mirror").checked);
$("mirror").onchange = () => {
  $("slope").classList.toggle("mirror", $("mirror").checked);
  store("mirror", $("mirror").checked);
};
$("departure").onchange = () => menu(true, $("departure").selectedIndex);
$("launch").onclick = () => {
  if (state.screen === "playing" && state.endless) controls.sail();
};
$("assist").checked = state.assist;
$("assist").onchange = () => {
  state.assist = $("assist").checked;
  store("coach", state.assist);
};
$("primary").onclick = () => play(state.screen !== "paused");
$("restart").onclick = () => play(true);
$("menu").onclick = () => menu(state.endless);
$("endless").onclick = () => menu(true);
$("challenge").onclick = () => menu(false);
$("pause").onclick = pause;
$("sound").onclick = () => {
  state.muted = !state.muted;
  store("muted", state.muted);
  soundButton(state, words);
  music.set(state.screen === "playing", state.muted);
  if (!state.muted) music.cue("jump");
};
$("journal").onclick = () =>
  openGuide(state, words, true, (index) => menu(true, index));
$("tips").onclick = () => {
  pause();
  openGuide(state, words, false);
};
$("close").onclick = () => $("guide").close();
$("guide").addEventListener("close", postcard);
window.addEventListener("pagehide", saveRun);
window.addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
  else postcard();
});
reduce.addEventListener("change", postcard);
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) pause();
  else postcard();
}).observe(board);
new ResizeObserver(draw).observe(board);
menu(true);
