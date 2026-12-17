/** Coordinates are metres, with positive Y pointing down the face of the mountain. */
export const COURSE = 560;
export const REGIONS = 4;
export const CHASE = 180;
export const KITE = 3.6;
export const POWER = 2;
export const region = (ride) => (ride.departure + ride.ridge) % REGIONS;
// A clean player-initiated jump can earn one stamp in each marked landing zone.
export const LANDING_ZONES = [
  { start: 70, end: 150 },
  { start: 225, end: 315 },
  { start: 390, end: 485 },
];
export const STAMPS_TO_CLEAR = 2;
export const STEP = 1 / 120;
const TAU = 2 * Math.PI;
export const GRAVITY = 32;
const START_SPEED = 24;
const TOP_SPEED = 46;
const GATE_SPEED = 39;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

// Long runs, bowls and short takeoff lips have different wavelengths, so
// successive regions do not repeat the same approach to every crossing.
export function snow(x) {
  return (
    0.19 * x +
    8.0 * Math.sin(x / 25) +
    2.7 * Math.sin(x / 14.2) +
    1.08 * Math.sin(x / 6.4)
  );
}
export function incline(x) {
  return (
    0.19 +
    (8.0 / 25) * Math.cos(x / 25) +
    (2.7 / 14.2) * Math.cos(x / 14.2) +
    (1.08 / 6.4) * Math.cos(x / 6.4)
  );
}
function bend(x) {
  return (
    -(8.0 / 25 ** 2) * Math.sin(x / 25) -
    (2.7 / 14.2 ** 2) * Math.sin(x / 14.2) -
    (1.08 / 6.4 ** 2) * Math.sin(x / 6.4)
  );
}

// Distances from the target, in metres. Horizontal velocity is fixed during a jump.
// A tap at either edge clears a rock and a held jump still intersects a star.
export function jumpWindow(r) {
  return { early: r.speed * 0.92, late: r.speed * 0.12 };
}

export function newRide(endless = false, departure = 0) {
  return {
    endless,
    departure,
    ridge: 0,
    energy: endless ? 1 : 0,
    launches: 0,
    kite: 0,
    startHeight: 0,
    front: null,
    caught: false,
    wins: 0,
    mount: false,
    autoFlip: false,
    trapped: false,
    carve: 0,
    medals: 0,
    news: null,
    index: 0,
    next: crossing(0),
    boost: 0,
    stars: 0,
    streak: 0,
    viewSpeed: START_SPEED,
    buffer: 0,
    burst: 0,
    bestStreak: 0,
    x: 0,
    y: snow(0),
    speed: START_SPEED,
    vy: 0,
    angle: Math.atan(incline(0)),
    spin: 0,
    mode: "riding",
    score: 0,
    wipeouts: 0,
    stamps: [],
    jumped: false,
    time: 0,
    flight: null,
    rotation: 0,
    turning: 0,
    edge: 0,
    impact: 0,
    tracks: [],
    trackMark: -1,
    tumble: 0,
    airborne: 0,
    launchAngle: 0,
    peak: 0,
    cue: null,
  };
}
// A tap travels for 1.1 s. A hold adds lift only on the way up, then
// follows the same gravity. This leaves enough airtime for one full flip.
const TAKEOFF = 17.6;
const HOLD_TIME = 0.2;
const BUFFER_TIME = 0.2;
function lift(r, jumped, held = false) {
  const slope = incline(r.x);
  const ground = snow(r.x);
  r.autoFlip = false;
  r.mode = "air";
  r.jumped = jumped;
  r.flight = jumped
    ? {
        x: r.x,
        ground,
        carry: Math.max(0, ground - r.y),
        rising: TAKEOFF,
        height: 0,
        held,
        manual: false,
      }
    : null;
  r.vy = r.speed * slope - (jumped ? TAKEOFF : 0);
  r.airborne = r.buffer = r.rotation = r.turning = r.peak = r.spin = 0;
  r.launchAngle = r.angle;
  if (jumped) r.cue = "jump";
}

function fly(r, steering, held, dt) {
  const f = r.flight;
  const turning = r.jumped && Math.abs(steering) > 0.15;
  if (f) {
    f.held = f.held && held;
    if (turning) f.manual = true;
  }
  r.turning = turning ? r.turning + dt : 0;
  // A single uninterrupted hold commits one assisted backflip. Either
  // direction takes over immediately, and letting go levels the board.
  const t = (r.airborne - 0.42) / 0.61;
  r.autoFlip = Boolean(f?.held && !f.manual && t >= 0 && t < 1);
  if (r.autoFlip) {
    const u = Math.min(1, t + dt / 0.61);
    const rotation = -TAU * u * u * (3 - 2 * u);
    r.spin = (rotation - r.rotation) / dt;
    r.angle += rotation - r.rotation;
    r.rotation = rotation;
  } else {
    const target = turning ? steering * 8.4 : 0;
    r.spin += (target - r.spin) * (1 - Math.exp(-dt * (turning ? 10 : 28)));
    r.rotation += r.spin * dt;
    r.angle += r.spin * dt;
  }
  r.x += r.speed * dt;
  const floor = snow(r.x);
  const slopeAngle = Math.atan(incline(r.x));
  if (!turning && !r.autoFlip)
    r.angle += wrap(slopeAngle - r.angle) * (1 - Math.exp(-dt * 18));

  if (f) {
    const gravity = f.held && r.airborne + dt / 2 < HOLD_TIME ? 6 : GRAVITY;
    f.height += f.rising * dt - 0.5 * gravity * dt ** 2;
    f.rising -= gravity * dt;
    // Aim the arc at the landing, not at every little bump on the way.
    // Recalculate the landing while a hold is still adding lift. Limit the
    // correction smoothly so sharp peaks never swallow the board mid-flight.
    const remaining =
      (f.rising +
        Math.sqrt(Math.max(0, f.rising ** 2 + 2 * GRAVITY * f.height))) /
      GRAVITY;
    const land = r.x + r.speed * remaining;
    const fraction = (r.x - f.x) / (land - f.x);
    const chord = f.ground + (snow(land) - f.ground) * fraction;
    const margin = Math.max(0, f.height * 0.27);
    const trim = margin ? margin * Math.tanh((floor - chord) / margin) : 0;
    const t = Math.min(1, (r.airborne + dt) / 0.38);
    const carry = f.carry * (1 - t * t * (3 - 2 * t));
    const y = floor - f.height - trim - carry;
    r.vy = (y - r.y) / dt;
    r.y = y;
  } else {
    // Short, passive hops over convex rollers. A press still takes off here.
    // Compress the biggest crest launches with a soft spring. This keeps a
    // fast roller jump on screen and within reach of the next star.
    const rise = r.speed * incline(r.x) - r.vy;
    const gravity =
      1.4 * GRAVITY +
      13 * Math.max(0, floor - r.y - 0.75) +
      2.2 * Math.max(0, rise - 2);
    r.y += r.vy * dt + 0.5 * gravity * dt ** 2;
    r.vy += gravity * dt;
  }
  r.airborne += dt;
  r.peak = Math.max(r.peak, floor - r.y);
  if (r.y < floor) return;

  r.y = floor;
  r.flight = null;
  r.autoFlip = false;
  r.impact = clamp(r.peak / 3, 0.2, 1);
  // Only a sustained, unfinished trick can spoil a landing. Releasing
  // either direction on the last frame is enough to let the board align.
  if (r.turning > 0.25 && Math.abs(wrap(r.angle - slopeAngle)) > 2) {
    tumble(r);
    return;
  }
  const flips = Math.floor((Math.abs(r.rotation) + 0.45) / TAU);
  // Cutting into a downslope converts the compression into forward speed.
  const carve =
    r.peak > 0.65 &&
    slopeAngle > 0.26 &&
    Math.abs(wrap(r.angle - slopeAngle)) < 0.48;
  const points =
    r.peak > 0.5
      ? Math.round(
          20 * r.airborne + 8 * r.peak + 120 * flips + (carve ? 35 : 0),
        )
      : 0;
  if (carve) {
    r.carve = 0.85;
    r.speed = Math.min(r.speed + 3.6, r.endless ? TOP_SPEED : GATE_SPEED);
  }
  const zone = LANDING_ZONES.findIndex(
    ({ start, end }) => r.x >= start && r.x <= end,
  );
  const stamp =
    !r.endless &&
    r.jumped &&
    points > 0 &&
    zone >= 0 &&
    !r.stamps.includes(zone);
  if (stamp) r.stamps.push(zone);
  r.score += points;
  r.cue = points ? { type: "land", points, flips, stamp, carve } : null;
  if (r.jumped)
    r.speed = Math.min(r.speed + 0.55, r.endless ? TOP_SPEED : GATE_SPEED);
  r.mode = "riding";
  r.angle = slopeAngle;
  r.spin = 0;
}

function tumble(r, trapped = false) {
  r.autoFlip = false;
  r.flight = null;
  r.trapped = trapped;
  if (!trapped && r.mount) {
    r.mount = false;
    r.cue = "rescue";
    r.mode = "riding";
    r.angle = Math.atan(incline(r.x));
    r.y = snow(r.x);
    r.spin = 0;
    r.burst = 0.48;
    r.boost = 1;
    return;
  }
  r.carve = 0;
  r.kite = 0;
  r.mode = "tumble";
  r.buffer = r.tumble = r.boost = r.streak = 0;
  r.speed = Math.max(8, r.speed * 0.7);
  r.wipeouts++;
  r.cue = "fall";
}
export function step(r, input, dt = STEP) {
  if (r.mode === "finished") return;
  r.cue = null;
  r.news = null;
  r.time += dt;
  r.carve = Math.max(0, r.carve - dt);
  r.viewSpeed += (r.speed - r.viewSpeed) * (1 - Math.exp(-3 * dt));
  r.burst = Math.max(0, r.burst - dt);
  r.buffer = Math.max(0, r.buffer - dt);
  if (input.press && ((r.mode === "air" && r.jumped) || r.mode === "glide")) {
    r.buffer = BUFFER_TIME;
  }
  r.impact = Math.max(0, r.impact - dt * 2.4);
  const steering = Math.max(-1, Math.min(1, input.turn || 0));
  r.edge += (steering - r.edge) * (1 - Math.exp(-10 * dt));
  if (
    r.endless &&
    input.kite &&
    r.energy === POWER &&
    r.mode !== "tumble" &&
    !r.kite
  ) {
    r.energy = r.buffer = r.spin = 0;
    r.flight = null;
    r.autoFlip = false;
    r.startHeight = snow(r.x) - r.y;
    r.kite = KITE;
    r.launches++;
    r.mode = "glide";
    r.cue = "launch";
  }
  if (
    (r.mode === "riding" && (input.press || r.buffer)) ||
    (r.mode === "air" && !r.jumped && input.press)
  ) {
    lift(r, true, input.held);
  }
  if (r.mode === "glide") {
    glide(r, dt);
  } else if (r.mode === "tumble") {
    r.buffer = 0;
    r.tumble += dt;
    r.speed *= Math.exp(-0.8 * dt);
    r.x += r.speed * dt;
    r.y = snow(r.x);
    r.angle += 5 * dt;
    if (
      r.tumble >= (r.trapped ? 0.95 : 0.65) ||
      (r.tumble + 1e-9 >= 0.1 && input.press)
    ) {
      if (r.trapped) {
        r.boost = 1.2;
        r.speed = Math.max(22, r.speed);
        r.trapped = false;
      }
      r.mode = "riding";
      r.angle = Math.atan(incline(r.x));
      r.speed = Math.max(19, r.speed);
      r.cue = "recover";
    }
  } else if (r.mode === "riding") {
    const slope = incline(r.x);
    r.angle = Math.atan(slope);
    r.speed = clamp(
      r.speed +
        ((r.carve > 0 ? 18 : r.boost > 0 ? 13 : r.speed < 29 ? 9 : 4) +
          (r.edge < 0 ? 17 : 7) * r.edge +
          (23 * slope) / (1 + slope * slope) -
          0.017 * r.speed ** 1.4) *
          dt,
      8,
      // Carry momentum out of a carve. A tuck adds speed even at cruise.
      r.endless
        ? Math.max(
            r.speed - 6 * dt,
            Math.min(
              TOP_SPEED,
              (r.carve > 0 ? 44 : r.boost > 0 ? 39 : 32) +
                4 * Math.max(r.edge, 0) +
                Math.min(7, (7 * r.x) / (3 * COURSE)),
            ),
          )
        : GATE_SPEED,
    );
    if (!r.impact && bend(r.x) * r.speed ** 2 > GRAVITY * 1.48) {
      lift(r, false);
    } else {
      r.x += r.speed * dt;
      r.y = snow(r.x);
      if (r.x - r.trackMark >= 0.7) {
        const last = r.tracks.at(-1);
        r.tracks.push({ x: r.x, y: r.y, joined: !!last && r.x - last.x < 1.5 });
        if (r.tracks.length > 55) r.tracks.shift();
        r.trackMark = r.x;
      }
    }
  } else {
    fly(r, steering, input.held, dt);
  }
  if (r.endless) {
    expedition(r, dt);
    chase(r, dt);
  } else if (r.x >= COURSE) {
    r.x = COURSE;
    r.mode = "finished";
    r.cue = "finish";
  }
}

// One indexed encounter per stretch. No generated scenery or score objects accumulate behind the rider.
export function crossing(index) {
  // The first two stars teach timing without a penalty. Ease the distance
  // from 90 to 80 m. At 46 m/s this leaves over 0.3 s on snow after a full hold.
  const n = Math.min(32, index);
  const x = 52 + index * 80 + (10 * n * (65 - n)) / 64;
  const rock =
    index < 12 ? index % 3 === 2 : index % 2 === 0 || index % 11 === 9;
  const fox = index % 9 === 4;
  return { x, rock: rock && !fox, fox };
}

function expedition(r, dt) {
  r.boost = Math.max(0, r.boost - dt);
  if (r.cue?.type === "land" && r.jumped && r.cue.flips) {
    r.energy = POWER;
    r.boost = 2;
    r.burst = 0.42;
  }
  if (r.x < r.next.x) return;
  const { rock, fox } = r.next;
  r.next = crossing(++r.index);
  const height = snow(r.x) - r.y;
  if (r.mode === "tumble") return;
  if (rock && height < 0.95) {
    tumble(r);
  } else if (rock || (height > 0.95 && height < 10.6)) {
    if (!rock) r.stars++;
    if (fox) r.mount = true;
    if (!r.kite) r.energy = Math.min(POWER, r.energy + 1);
    r.streak++;
    r.bestStreak = Math.max(r.streak, r.bestStreak);
    r.burst = 0.42;
    const bonus = (rock ? 40 : 80) * Math.min(5, r.streak);
    r.score += bonus;
    r.boost = 1.9;
    r.cue = { type: "boost", bonus, rock, fox };
  } else r.streak = 0;
}

// The sail follows the contour of the snow. Ease into the lift from the
// rider's actual height, even if the launch interrupts a jump or a spin.
function glide(r, dt) {
  // Avoid folding the sail over a rock or inside the jump window.
  // At cruise speed the shortest gap leaves >1.5 s between targets, so this
  // can only extend a glide by one crossing. Keep the fuel display monotonic.
  const descent = 0.5;
  const room = r.next.x - r.x - jumpWindow(r).early;
  const wait = r.kite >= descent && room < r.speed * (descent + dt);
  r.kite = Math.max(wait ? descent : 0, r.kite - dt);
  r.speed = Math.min(TOP_SPEED, r.speed + 15 * dt);
  r.x += r.speed * dt;
  const rise = Math.min(1, (KITE - r.kite) / 0.35);
  const descend = Math.min(1, r.kite / descent);
  const height =
    ((1 - rise) ** 2 * r.startHeight + (2 - rise) * rise * 5.3) *
    descend *
    descend *
    (3 - 2 * descend);
  const slope = Math.atan(incline(r.x));
  r.angle += wrap(slope * (1 - 0.7 * descend) - r.angle) * Math.min(1, dt * 13);
  r.y = snow(r.x) - height;
  if (!r.kite) {
    r.angle = slope;
    r.mode = "riding";
    r.boost = 0.7;
    r.impact = 0.45;
  }
}

// The snow front travels in world coordinates. Falling behind ends this chase,
// never the expedition. Each regional medal unlocks that starting landscape.
function chase(r, dt) {
  const gate = (r.ridge + 1) * COURSE;
  if (r.x < gate - CHASE) return;
  if (r.front === null) {
    r.front = r.x - 17;
    r.news = "incoming";
  }
  if (!r.caught) {
    // The snow surges into an open gap and slows near the tail of the
    // board. A player maintaining speed can escape, braking is risky.
    const pace = 35 + Math.min(8, 1.5 * r.ridge);
    r.front += (pace + clamp((r.x - r.front - 8) * 0.65, -4, 10)) * dt;
    if (r.front >= r.x) {
      r.caught = true;
      tumble(r, true);
      r.news = "buried";
    }
  }
  if (r.x < gate) return;
  if (!r.caught) {
    r.medals |= 1 << region(r);
    r.wins++;
    r.score += 300;
    r.news = "escaped";
  }
  r.front = null;
  r.caught = false;
  r.ridge++;
}
