// A rider can earn a sail, spend it to clear rocks and land without recharging in flight.
// Four successful chases earn distinct medals. A catch ends the chase but leaves the run alive.
import { expect, it } from "vitest";
import {
  COURSE,
  region,
  POWER,
  KITE,
  STEP,
  LANDING_ZONES,
  STAMPS_TO_CLEAR,
  incline,
  jumpWindow,
  crossing,
  newRide,
  snow,
  step,
} from "../workbenches/penguin-snowboard/ui/ride.js";

function advance(r, count, input = {}) {
  for (let frame = 0; frame < count; frame++) step(r, input);
}
it("starts on press, gives a tap a full arc and extends only a continuous hold", () => {
  const jump = (held, takeoffHeld = held) => {
    const r = newRide();
    advance(r, 15);
    expect(r.speed).toBeGreaterThan(13);
    step(r, { press: true, held: takeoffHeld });
    expect(r.mode).toBe("air");
    expect(r.cue).toBe("jump");
    expect(r.y).toBeLessThan(snow(r.x));
    for (let i = 0; i < 180 && r.mode === "air"; i++) step(r, { held });
    expect(r.mode).toBe("riding");
    expect(r.score).toBeGreaterThan(0);
    return r;
  };
  const tap = jump(false);
  const full = jump(true);
  expect(full.peak).toBeGreaterThan(tap.peak + 0.7);
  expect(full.airborne).toBeGreaterThan(tap.airborne + 0.2);
  expect(jump(true, false).airborne).toBe(tap.airborne);
  advance(full, 30, { held: true });
  expect(full.mode).toBe("riding");
  step(full, { release: true });
  expect(full.mode).toBe("riding");
});

it("queues one tap near touchdown, discards an early tap and never double-jumps", () => {
  function followup(after) {
    const r = newRide();
    step(r, { press: true });
    advance(r, after);
    step(r, { press: true });
    expect(r.cue).not.toBe("jump");
    for (let i = 0; i < 150 && r.mode === "air"; i++) step(r, {});
    expect(r.cue.type).toBe("land");
    step(r, {});
    return r;
  }
  expect(followup(20).mode).toBe("riding");
  const queued = followup(120);
  expect(queued.mode).toBe("air");
  expect(queued.cue).toBe("jump");
  expect(queued.buffer).toBe(0);
  advance(queued, 140);
  expect(queued.mode).toBe("riding");
});

it("awards both flip directions and forgives a turn released on the last tick", () => {
  function land(start, end, direction = 1) {
    const r = newRide(true);
    step(r, { press: true });
    for (let i = 0; i < 180 && r.mode === "air"; i++) {
      const turn = r.airborne >= start && r.airborne < end ? direction : 0;
      step(r, { turn });
    }
    return r;
  }
  const straight = land(0, 0);
  for (const direction of [-1, 1]) {
    const flip = land(0, 0.8, direction);
    expect(flip.score - straight.score).toBe(120);
    expect(flip.energy).toBe(POWER);
    expect(flip.cue.flips).toBe(1);
    const released = land(0.45, straight.airborne - 1.5 * STEP, direction);
    expect(Math.abs(released.rotation)).toBeGreaterThan(2);
    expect(released.wipeouts).toBe(0);
    expect(released.angle).toBeCloseTo(Math.atan(incline(released.x)));
  }
  const fall = land(0.64, 1.3);
  expect(fall.mode).toBe("tumble");
  expect(fall.score).toBe(0);
  expect(fall.speed).toBeLessThan(straight.speed);
  advance(fall, Math.ceil(1 / STEP));
  expect(fall.mode).toBe("riding");
  expect(fall.wipeouts).toBe(1);
});

it("lets the rider spin in both directions and finish the course after a restart", () => {
  for (const turn of [-1, 1]) {
    const r = newRide();
    step(r, { press: true });
    advance(r, 27, { turn });
    expect(Math.sign(r.spin)).toBe(turn);
  }
  const r = newRide();
  advance(r, 120 * 120);
  expect(r.mode).toBe("finished");
  expect(r.x).toBe(COURSE);
  const finish = { ...r };
  step(r, { press: true });
  expect(r).toEqual(finish);
  expect(newRide().x).toBe(0);
});

it("distinguishes coasting from landing in two separate zones and restarts the challenge", () => {
  const passive = newRide();
  advance(passive, 120 * 120);
  expect(passive.stamps).toEqual([]);
  const r = newRide();
  let takeoff = 0;
  for (let i = 0; i < 120 * 120 && r.mode !== "finished"; i++) {
    const zone = LANDING_ZONES[takeoff];
    const press = Boolean(
      zone && r.mode === "riding" && r.x >= zone.start && r.x < zone.end,
    );
    if (press) takeoff++;
    step(r, { press });
  }
  expect(r.mode).toBe("finished");
  expect(new Set(r.stamps).size).toBeGreaterThanOrEqual(STAMPS_TO_CLEAR);
  expect(r.score).toBeGreaterThan(passive.score);
  expect(newRide().stamps).toEqual([]);
});

it("brakes and tucks while riding, leaving a bounded trail on the snow", () => {
  const brake = newRide();
  const tuck = newRide();
  advance(brake, 50, { turn: -1 });
  advance(tuck, 50, { turn: 1 });
  expect(brake.speed).toBeLessThan(tuck.speed);
  expect(brake.x).toBeLessThan(tuck.x);
  expect(tuck.edge).toBeGreaterThan(0);
  expect(tuck.tracks.length).toBeGreaterThan(1);
  advance(tuck, 800);
  expect(tuck.tracks.length).toBeLessThanOrEqual(55);
});

// An endless run crosses many old finish lines, recovering even when the player coasts.
// A rider clearing a rock or taking a star gets one award per encounter; missing breaks the chain.
it("keeps riding and recovers automatically across a ten-minute expedition", () => {
  const r = newRide(true);
  advance(r, Math.ceil(600 / STEP));
  expect(r.x).toBeGreaterThan(COURSE * 10);
  expect(r.mode).not.toBe("finished");
  expect(r.wipeouts).toBeGreaterThan(2);
  expect(r.next.x).toBeGreaterThan(r.x);
  expect(r.tracks.length).toBeLessThanOrEqual(55);
  expect(r.stamps).toEqual([]);
  expect(Number.isFinite(r.y)).toBe(true);
});
it("chains stars and clean obstacle crossings until the next miss", () => {
  const r = newRide(true);
  const cross = (height) => {
    r.x = r.next.x - 0.01;
    r.mode = "air";
    r.y = snow(r.x) - height;
    r.angle = Math.atan(incline(r.x));
    r.vy = 1;
    step(r, {});
  };
  cross(2);
  expect(r.stars).toBe(1);
  expect(r.boost).toBeGreaterThan(0);
  const score = r.score;
  step(r, {});
  expect(r.score).toBe(score);
  cross(1.6);
  expect(r.streak).toBe(2);
  expect(r.score).toBeGreaterThan(score);
  expect(r.wipeouts).toBe(0);
  cross(1.5);
  expect(r.streak).toBe(3);
  cross(12);
  expect(r.streak).toBe(0);
  expect(r.bestStreak).toBe(3);
  expect(r.stars).toBe(2);
});

it("spends a charged sail once, clears a rock and touches down without a free refill", () => {
  const r = newRide(true);
  step(r, { kite: true });
  expect(r.launches).toBe(0);
  for (let i = 0; i < 5 / STEP && r.x < 36; i++) step(r, {});
  step(r, { press: true });
  for (let i = 0; i < 2 / STEP && !r.stars; i++) step(r, {});
  expect(r.energy).toBe(POWER);
  step(r, { kite: true });
  expect(r.mode).toBe("glide");
  expect(r.energy).toBe(0);
  for (let i = 0; i < Math.ceil((KITE + 1.2) / STEP) && r.kite; i++)
    step(r, { kite: true });
  expect(r.bestStreak).toBe(3);
  expect(r.launches).toBe(1);
  expect(r.mode).toBe("riding");
  expect(r.wipeouts).toBe(0);
  expect(r.energy).toBe(0);
});

it("outruns four snow fronts with timed jumps and sails, then loops without resetting the score", () => {
  const r = newRide(true);
  const visited = new Set();
  const escaped = [];
  for (let i = 0; i < 200 / STEP && r.x < COURSE * 4 + 5; i++) {
    visited.add(region(r));
    const press =
      r.mode === "riding" && r.next.x - r.x < Math.max(8, r.speed * 0.37);
    const before = r.score;
    step(r, { press, kite: r.front !== null || r.x < 100 });
    if (r.news === "escaped") escaped.push(r.score - before);
  }
  expect(visited.size).toBe(4);
  expect(escaped).toHaveLength(4);
  expect(escaped.every((points) => points >= 300)).toBe(true);
  expect(r.wins).toBe(4);
  expect(r.medals).toBe(0b1111);
  expect(region(r)).toBe(0);
  expect(r.score).toBeGreaterThan(1200);
  expect(r.mode).not.toBe("finished");
});

it("loses the chase while braking, keeps distance and earns no medal for the lost chase", () => {
  const r = newRide(true, 2);
  let catches = 0;
  for (let i = 0; i < 100 / STEP && r.x < COURSE + 1; i++) {
    step(r, { turn: -1 });
    if (r.news === "buried") catches++;
  }
  expect(catches).toBe(1);
  expect(r.medals).toBe(0);
  expect(r.wins).toBe(0);
  expect(region(r)).toBe(3);
  expect(r.x).toBeGreaterThan(COURSE);
  expect(r.front).toBeNull();
});

it("teaches timing on two stars before the first rock and tightens spacing gradually", () => {
  expect(crossing(0)).toEqual({ x: 52, rock: false, fox: false });
  expect(crossing(1).rock).toBe(false);
  expect(crossing(2).rock).toBe(true);
  let previous = Infinity;
  for (let i = 1; i < 100; i++) {
    const gap = crossing(i).x - crossing(i - 1).x;
    expect(gap).toBeLessThanOrEqual(previous);
    expect(gap).toBeGreaterThanOrEqual(80);
    previous = gap;
  }
});

it("clears stars and rocks at both ends of the hint window across speed and slope extremes", () => {
  // Both launch points are outside a chase. Braking at 8 m/s inside one
  // would let the snow catch the rider before the target.
  for (const x of [0, 55])
    for (const speed of [8, 24, 39, 46]) {
      expect(Math.abs(incline(x))).toBeGreaterThan(0.23);
      const window = jumpWindow(Object.freeze({ speed }));
      expect(window.early).toBeGreaterThan(window.late);
      for (const distance of [window.early, window.late])
        for (const held of [false, true])
          for (const rock of [false, true]) {
            const r = newRide(true);
            Object.assign(r, {
              x,
              y: snow(x),
              angle: Math.atan(incline(x)),
              speed,
              next: { x: x + distance, rock },
              ridge: Math.floor(x / COURSE),
            });
            step(r, { press: true, held });
            for (let i = 0; i < 120 && !r.index; i++) step(r, { held });
            expect(r.streak).toBe(1);
            expect(r.wipeouts).toBe(0);
            expect(r.stars).toBe(rock ? 0 : 1);
          }
    }
});

it("allows immediate takeoff from natural airtime and lands passive hops safely", () => {
  const r = newRide(true);
  r.x = 2300;
  r.y = snow(r.x);
  r.ridge = 4;
  r.speed = 39;
  r.boost = 10;
  r.next = { x: 2840, rock: false };
  for (let i = 0; i < 12 / STEP && r.mode === "riding"; i++)
    step(r, { turn: 1 });
  expect(r.mode).toBe("air");
  expect(r.jumped).toBe(false);
  advance(r, 40, { turn: 1 });
  const before = snow(r.x) - r.y;
  expect(before).toBeGreaterThan(0.5);
  const passive = structuredClone(r);
  advance(passive, 200, { turn: 1 });
  expect(passive.wipeouts).toBe(0);
  expect(passive.rotation).toBe(0);
  step(r, { press: true });
  expect(r.cue).toBe("jump");
  expect(r.jumped).toBe(true);
  expect(r.airborne).toBe(STEP);
  expect(snow(r.x) - r.y).toBeGreaterThan(before);
});

it("keeps each approach playable for 5 km with early, central and late taps, holds and sails", () => {
  for (const held of [false, true])
    for (const sail of [false, true])
      for (const position of [0, 0.5, 1]) {
        const r = newRide(true);
        for (let i = 0; i < 240 / STEP && r.x < 5000; i++) {
          const { early, late } = jumpWindow(r);
          const ready = r.mode === "riding" || (r.mode === "air" && !r.jumped);
          const press =
            ready && r.next.x - r.x <= late + (early - late) * position;
          step(r, {
            press,
            held,
            kite: sail && (r.front !== null || r.x < 100),
          });
        }
        expect(r.x).toBeGreaterThanOrEqual(5000);
        expect(r.index).toBeGreaterThan(59);
        expect(r.streak).toBe(r.index);
        expect(r.wipeouts).toBe(0);
        expect(r.wins).toBe(Math.floor(5000 / COURSE));
        expect(r.medals).toBe(0b1111);
        expect(Boolean(r.launches)).toBe(sail);
      }
});

it("keeps normal holds upright, assists only uninterrupted long holds and rights a released board", () => {
  for (const seconds of [0.12, 0.38, 0.4, 0.57, 0.725, 0.85, 1.35]) {
    const r = newRide(true);
    let spun = false;
    for (let i = 0; i < 170; i++) {
      step(r, { press: !i, held: i * STEP < seconds });
      spun ||= r.autoFlip;
      if (r.mode !== "air") break;
    }
    expect(spun).toBe(seconds > 0.42);
    expect(r.mode).toBe("riding");
    expect(r.wipeouts).toBe(0);
    expect(r.angle).toBeCloseTo(Math.atan(incline(r.x)));
    expect(r.cue.flips).toBe(seconds > 1 ? 1 : 0);
  }
});

it("converts a clean downhill landing into speed and lets the carve expire", () => {
  const r = newRide();
  r.x = 130;
  r.y = snow(r.x);
  r.angle = Math.atan(incline(r.x));
  step(r, { press: true });
  const speed = r.speed;
  for (let i = 0; i < 180 && r.mode === "air"; i++) step(r, {});
  expect(r.cue).toMatchObject({ type: "land", carve: true });
  expect(r.speed).toBeGreaterThan(speed + 3);
  expect(r.carve).toBeGreaterThan(0);
  advance(r, 120);
  expect(r.carve).toBe(0);
});

it("pairs a fox with every ninth target after the fourth star, saving one impact", () => {
  const r = newRide(true);
  for (let i = 0; i < 100; i++) {
    const c = crossing(i);
    expect(c.fox).toBe(i % 9 === 4);
    if (c.fox) expect(c.rock).toBe(false);
  }
  for (let i = 0; i < 60 / STEP && r.index < 5; i++) {
    const press =
      (r.mode === "riding" || !r.jumped) && r.next.x - r.x <= 0.4 * r.speed;
    step(r, { press });
  }
  expect(r.stars).toBe(4);
  expect(r.mount).toBe(true);
  expect(r.cue).toMatchObject({ type: "boost", rock: false, fox: true });
  function hit() {
    r.mode = "riding";
    r.next = { x: r.x + 0.01, rock: true, fox: false };
    step(r, {});
  }
  hit();
  expect(r.cue).toBe("rescue");
  expect(r.mount).toBe(false);
  expect(r.streak).toBe(5);
  expect(r.wipeouts).toBe(0);
  hit();
  expect(r.streak).toBe(0);
  expect(r.wipeouts).toBe(1);
  expect(r.mode).toBe("tumble");
  advance(r, 5);
  step(r, { press: true });
  expect(r.mode).toBe("tumble");
  advance(r, 6);
  step(r, { press: true });
  expect(r.mode).toBe("riding");
  expect(r.cue).toBe("recover");
});

it("lets a buried rider get moving again without retroactively winning that ridge", () => {
  const r = newRide(true);
  for (let i = 0; i < 100 / STEP && !r.trapped; i++) step(r, { turn: -1 });
  expect(r.news).toBe("buried");
  expect(r.mode).toBe("tumble");
  advance(r, 16);
  step(r, { press: true });
  expect(r.cue).toBe("recover");
  expect(r.trapped).toBe(false);
  expect(r.caught).toBe(true);
  expect(r.speed).toBeGreaterThanOrEqual(14);
  expect(r.boost).toBeGreaterThan(0);
});

it("leaves the start at speed and gives both jumps a distinct arc across different slopes", () => {
  const free = newRide(true);
  expect(free.speed).toBeGreaterThanOrEqual(24);
  advance(free, 120);
  expect(free.x).toBeGreaterThan(28);
  for (const x of [0, 55, 130, 230, 290]) {
    for (const speed of [24, 32, 40, 46]) {
      for (const held of [false, true]) {
        const r = newRide(true);
        Object.assign(r, {
          x,
          y: snow(x),
          angle: Math.atan(incline(x)),
          speed,
          next: { x: 500 },
        });
        step(r, { press: true, held });
        for (let i = 0; i < 200 && r.mode === "air"; i++) step(r, { held });
        expect(r.mode).toBe("riding");
        expect(r.peak).toBeGreaterThan(held ? 5.4 : 3.4);
        expect(r.airborne).toBeCloseTo(held ? 1.41 : 1.1, 2);
      }
    }
  }
});
