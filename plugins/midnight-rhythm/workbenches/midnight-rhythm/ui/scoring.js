"use strict";

// The note cursor and counters belong to one performance. The chart is never mutated.
// Effects keep their own short history. The two halves of a chord may be
// pressed in either order and must survive a second input in the same frame.
const impacts = [];
let swing = 0,
  ignition = -Infinity;
function showEnergy() {
  const hot = phase === "playing" && combo >= 15;
  if (document.body.dataset.fever !== String(hot))
    document.body.dataset.fever = String(hot);
  energy.update(combo, phase);
}
function onImpact(t, lane, kind, pair = false) {
  if (kind !== "empty" && kind !== "miss") {
    if (combo === 15 && kind !== "hold") ignition = t;
    hitSound(lane, kind, combo);
  }
  impacts.push({ t, lane, kind, combo, swing, pair });
  if (impacts.length > 8) impacts.shift();
}
let missedTimes = new Set(),
  padTimes = [-Infinity, -Infinity],
  cursor = 0,
  timing = [],
  pairs = 0,
  notes = [],
  points = 0,
  combo = 0,
  best = 0,
  counts = [0, 0, 0],
  missedPresses = 0,
  heldNotes = 0,
  activeHold = null,
  lastHit = null,
  action = null;
function resetScore() {
  impacts.length = 0;
  ignition = -Infinity;
  swing = 0;
  missedTimes = new Set();
  padTimes.fill(-Infinity);
  timing = [];
  pairs = 0;
  cursor = 0;
  points = combo = best = 0;
  missedPresses = heldNotes = 0;
  activeHold = lastHit = action = null;
  counts = [0, 0, 0];
  scoreView();
}
function scoreView() {
  $("score").textContent = points.toLocaleString();
  $("combo").textContent = combo + "×";
  showEnergy();
}
function finishHold(t) {
  if (activeHold && t >= activeHold.note.time + activeHold.note.length) {
    const lane = activeHold.note.lane;
    heldNotes++;
    points += 80;
    activeHold = null;
    lastHit = { t, lane, label: words.held + " +80" };
    onImpact(t, lane, "hold");
    scoreView();
  }
}
function release(control) {
  if (activeHold?.control !== control) return;
  if (phase === "playing") {
    const t = chartTime();
    finishHold(t);
    if (activeHold) {
      lastHit = {
        t,
        lane: activeHold.note.lane,
        label: words.released,
        miss: true,
      };
    }
  }
  activeHold = null;
}
function strike(lane, control) {
  if (phase !== "playing") return;
  const t = chartTime();
  swing ^= 1;
  action = { lane, t, swing };
  padTimes[lane] = t;
  judge(lane, t, control);
  draw(t);
}
function judge(lane, t, control) {
  let nearest = null,
    diff = 0.205;
  for (let i = cursor; i < notes.length; i++) {
    const n = notes[i];
    if (n.time > t + 0.205) break;
    const d = Math.abs(n.time - t);
    if (!n.hit && n.lane === lane && d <= diff) {
      nearest = n;
      diff = d;
    }
  }
  if (!nearest) {
    onImpact(t, lane, "empty");
    if (t >= notes[0].time - 0.205) {
      missedPresses++;
      points = Math.max(0, points - 25);
      combo = 0;
      lastHit = { t, lane, label: words.stray, miss: true };
      scoreView();
    }
    return;
  }
  finishHold(t);
  nearest.hit = true;
  timing.push(((t - nearest.time) * 1000) / tempo());
  const chord =
    nearest.pair &&
    lastHit?.pairTime === nearest.time &&
    Math.abs(lastHit.t - t) <= 0.13 * tempo();
  if (chord) {
    pairs++;
    points += 100;
  }
  const perfect = diff <= 0.125;
  counts[perfect ? 0 : 1]++;
  combo++;
  best = Math.max(best, combo);
  points += (perfect ? 120 : 75) + Math.min(40, (combo - 1) * 2);
  if (nearest.length && control) activeHold = { note: nearest, control };
  lastHit = {
    t,
    lane,
    pairTime: nearest.pair ? nearest.time : null,
    chord,
    label: chord
      ? zh
        ? "双押 +100"
        : "Duet +100"
      : nearest.length
        ? words.hold
        : perfect
          ? "Perfect"
          : t < nearest.time
            ? words.early
            : words.late,
  };
  if (chord && action) action.chord = true;
  onImpact(
    t,
    lane,
    chord ? "chord" : perfect ? "perfect" : "great",
    Boolean(chord),
  );
  scoreView();
}

function advanceScore(t) {
  finishHold(t);
  while (cursor < notes.length && t > notes[cursor].time + 0.205) {
    const n = notes[cursor++];
    if (!n.hit) {
      n.hit = true;
      combo = 0;
      n.missed = true;
      counts[2]++;
      missedTimes.add(n.time);
      lastHit = { t, lane: n.lane, label: "Miss", miss: true };
      onImpact(t, n.lane, "miss");
      scoreView();
    }
  }
}
