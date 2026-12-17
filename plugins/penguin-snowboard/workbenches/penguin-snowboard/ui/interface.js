import {
  COURSE,
  CHASE,
  KITE,
  POWER,
  REGIONS,
  region,
  LANDING_ZONES,
  STAMPS_TO_CLEAR,
} from "./ride.js";
import { guidance } from "./coach.js";
import { routes, count, has } from "./passport.js";

const $ = (id) => document.getElementById(id);
function display(id, text) {
  const element = $(id);
  if (element.textContent !== text) element.textContent = text;
}
function hide(id, hidden) {
  if ($(id).hidden !== hidden) $(id).hidden = hidden;
}
function label(id, value) {
  $(id).title = value;
  $(id).setAttribute("aria-label", value);
}
export function soundButton(state, w) {
  label("sound", state.muted ? w.unmute : w.mute);
  $("sound").setAttribute("aria-pressed", String(!state.muted));
  $("sound")
    .querySelector("use")
    .setAttribute("href", state.muted ? "#sound-off" : "#sound-on");
}
export function renderMenu(s, r, w) {
  const ready = s.screen === "ready",
    playing = s.screen === "playing",
    paused = s.screen === "paused";
  $("slope").dataset.screen = s.screen;
  $("slope").classList.toggle("endless", s.endless);
  hide("panel", playing);
  hide("telemetry", !playing);
  hide("tips", playing);
  hide("pause", !playing);
  hide("journal", playing || !s.endless);
  label("pause", w.pause);
  label("close", w.close);
  label("tips", w.help);
  label("launch", w.launch);
  soundButton(s, w);
  hide("adventure", !s.endless);
  if (playing) return;
  hide("coach-option", !s.endless);
  hide("modes", !ready);
  hide("restart", !paused);
  hide("menu", ready);
  hide("personal", !s.endless);
  hide("trip", !ready || !s.endless || !(s.medals & 7));
  for (let i = 1; i < REGIONS; i++)
    $("departure").options[i].disabled = !(s.medals & (1 << (i - 1)));
  $("departure").selectedIndex = s.departure;
  $("endless").setAttribute("aria-pressed", String(s.endless));
  $("challenge").setAttribute("aria-pressed", String(!s.endless));
  document.querySelector(".trail").textContent = s.endless ? w.open : w.trail;
  display(
    "heading",
    ready
      ? w.title
      : paused
        ? w.paused
        : r.stamps.length >= STAMPS_TO_CLEAR
          ? w.clear
          : w.missed,
  );
  display(
    "instructions",
    ready
      ? s.endless
        ? w.longGuide
        : w.guide
      : paused
        ? s.endless
          ? w.summary(r.stars, r.bestStreak, r.wipeouts)
          : w.pauseHint
        : w.result(r.stamps.length, r.score, Math.round(r.time), s.record),
  );
  display(
    "personal",
    paused
      ? w.stats(r.wins, r.launches) + " · " + w.records(s.longest, s.chain)
      : s.longest
        ? w.records(s.longest, s.chain)
        : w.raceGuide,
  );
  display("pages", count(s.book) + "/12");
  $("primary").querySelector("b").textContent = ready
    ? w.start
    : paused
      ? w.resume
      : w.restart;
}

export function renderHud(s, r, w) {
  const cue = s.assist ? guidance(r) : "";
  const now = cue === "catch" || cue === "clear" || cue === "fox";
  $("slope").classList.toggle("jump-now", now);
  const tip =
    r.autoFlip && r.airborne > 0.92
      ? w.turn
      : cue
        ? w.hints[cue]
        : s.assist &&
            r.index === 1 &&
            r.energy === POWER &&
            r.mode === "riding" &&
            r.next.x - r.x > r.speed * 1.6
          ? w.powerHint
          : "";
  hide("prompt", !tip);
  if (tip) display("prompt", tip);
  hide("goal", r.time >= s.goalUntil);
  if (r.time > s.lastMessage) display("message", "");
  const names = r.mode === "air" && r.jumped ? w.tricks : w.edges;
  display("left-label", names[0]);
  display("right-label", names[1]);
  display("jump-label", now ? w.now : w.jump);
  display("distance", Math.floor(r.x) + " m");
  display("score", String(r.score));
  display("speed", Math.round(r.speed * 3.6) + " km/h");
  $("progress").style.transform =
    "scaleX(" + (s.endless ? r.x % COURSE : r.x) / COURSE + ")";
  hide("combo", !s.endless || r.streak < 2);
  if (r.streak >= 2) display("combo", "×" + Math.min(5, r.streak));
  if (!s.endless) {
    display(
      "stamps",
      w.stamps + " " + r.stamps.length + "/" + LANDING_ZONES.length,
    );
    const next = LANDING_ZONES.findIndex(
      (z, i) => r.x <= z.end && !r.stamps.includes(i),
    );
    display(
      "target",
      next < 0
        ? w.flag
        : w.target(next + 1, Math.ceil(LANDING_ZONES[next].start - r.x)),
    );
    $("target").classList.remove("danger");
    $("speed").classList.remove("boosting");
    return;
  }
  display("stamps", w.areas[region(r)] + "  ★ " + r.stars);
  const remaining = Math.ceil((r.ridge + 1) * COURSE - r.x);
  const countdown = remaining - CHASE;
  hide("chase", countdown > 68);
  if (countdown <= 68)
    display(
      "chase",
      r.caught
        ? r.mode === "tumble"
          ? w.caught
          : w.areas[region(r)]
        : r.front === null
          ? w.incoming + " · " + Math.max(1, countdown) + " m"
          : w.storm(Math.min(99, Math.ceil(r.x - r.front)), remaining),
    );
  const available = r.energy === POWER && r.mode !== "tumble" && !r.kite;
  if ($("launch").disabled === available) $("launch").disabled = !available;
  $("fuel").style.transform =
    "scaleX(" + (r.kite ? r.kite / KITE : r.energy / POWER) + ")";
  display(
    "power",
    r.kite
      ? r.kite.toFixed(1) + " s"
      : available
        ? w.launchKey
        : w.launch + " " + r.energy + "/" + POWER,
  );
  const distance = r.next.x - r.x;
  display("target", w.next(r.next.rock, Math.ceil(distance), r.next.fox));
  const seconds = distance / Math.max(r.speed, 8);
  $("approach").style.transform =
    "scaleX(" + Math.max(0, 1 - seconds / 2) + ")";
  $("target").classList.toggle(
    "danger",
    r.next.rock && seconds < 1.3 && !r.kite,
  );
  $("speed").classList.toggle("boosting", r.boost > 0 || r.carve > 0);
}
function el(tag, copy) {
  const node = document.createElement(tag);
  node.textContent = copy;
  return node;
}
export function openGuide(s, w, journal, depart) {
  const box = $("guide-content");
  display(
    "guide-title",
    journal ? w.book + " · " + count(s.book) + "/12" : w.help,
  );
  hide("options", journal);
  box.replaceChildren();
  if (journal) {
    for (const [i, tasks] of routes.entries()) {
      const section = el("section", "");
      const row = el("h3", w.areas[i]);
      const open = !i || s.medals & (1 << (i - 1));
      if (open && s.screen === "ready") {
        const button = el("button", i === s.departure ? w.from : w.here);
        button.disabled = i === s.departure;
        button.onclick = () => {
          $("guide").close();
          depart(i);
        };
        row.append(button);
      }
      section.append(row);
      for (const [slot, key] of tasks.entries()) {
        const done = has(s.book, i, slot);
        const line = el("p", (done ? "★  " : "☆  ") + w.tasks[key]);
        if (done) line.className = "earned";
        section.append(line);
      }
      if (!open) section.append(el("small", w.locked));
      box.append(section);
    }
  } else
    for (const [title, detail] of w.lessons) {
      const section = el("section", "");
      section.append(el("h3", title), el("p", detail));
      box.append(section);
    }
  $("guide").showModal();
  $("guide").scrollTop = 0;
}
