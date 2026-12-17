"use strict";

// Contacts are sampled from the song clock, including the very first frame of
// a key press. Coordinates in each strike are relative to a 24px note radius.
// Keep trails on the rider's side of the gate; new notes enter from the right.
const paintImpacts = (() => {
  const ivory = "#fff9d9";
  const gold = "#ffdf4e";
  const pink = "#ff3376";
  const colours = [
    ["#39c2ff", "#67ffdc"],
    ["#ff5640", "#ffb848"],
  ];
  const life = 0.48;
  const ease = (u) => 1 - (1 - u) * (1 - u);

  function swingArc(lane, alternate, age, base, light, strong) {
    const p = age / (strong ? 0.26 : 0.215);
    if (p >= 1) return;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, (1 - p) * 1.65);
    // The lifting sweep rolls up from below the board. The ground dash leaves
    // a flattened, split wake. Alternate arms have complementary follow-throughs.
    if (!lane) {
      ctx.translate(-9 * ease(p), -18 * ease(p));
      // A second, thinner crest sits beyond the board, so it stays visible
      // when the fully extended rider is in front of the contact.
      motif(
        "M-108 69 Q-41 107 5 32 Q-17 101 -108 69 M-107 52 Q-53 98 -22 32 Q-27 76 -107 52",
        base,
        nightInk,
        2.3,
      );
      motif("M-96 74 Q-35 96 7 26 Q-22 90 -96 74", light);
      ctx.rotate(-0.08 + (alternate ? 0.16 : -0.07) - 0.18 * ease(p));
      motif(
        "M-109 72 Q-3 72 -1 -32 L-19 -21 Q-7 -49 -14 -86 Q5 -75 18 -38 L9 -44 Q36 36 -60 70 L-45 60 Z",
        base,
        nightInk,
        3.3,
      );
      motif(
        "M-87 68 Q8 48 4 -39 L-8 -29 L-6 -68 Q19 -29 10 -7 L14 -8 Q5 41 -56 61 L-41 54Z",
        light,
      );
      motif("M-62 56 Q-1 32 7 -31 Q7 35 -62 56", ivory);
      motif(
        "M-67 78 Q-4 57 15 21 Q7 54 -67 78 M-108 57 Q-69 54 -34 25 Q-59 59 -108 57",
        light,
      );
    } else {
      ctx.translate(-23 * ease(p), 0);
      ctx.scale(1, alternate ? -1 : 1);
      motif(
        "M-149 -56 Q-48 -70 12 -14 Q-36 -49 -103 -43 L-82 -48Z M-145 52 Q-46 69 3 7 Q-48 51 -145 52",
        base,
        nightInk,
        2.4,
      );
      motif(
        "M-136 -55 Q-42 -65 4 -20 Q-48 -59 -136 -55 M-114 56 Q-35 50 3 8 Q-32 56 -114 56",
        light,
      );
      motif(
        "M-155 -14 Q-36 -50 6 -14 L17 -4 L-15 9 L-6 2 Q-52 34 -159 29 L-82 17 L-114 14 L-31 -3 Z",
        base,
        nightInk,
        3.6,
      );
      motif(
        "M-148 27 Q-37 13 -11 -7 Q-28 -23 -129 -16 Q-25 -39 9 -6 Q-39 23 -148 27",
        light,
      );
      motif(
        "M-114 23 Q-34 8 -16 -2 Q-41 16 -114 23 M-75 -23 Q-29 -25 -5 -11 Q-36 -21 -75 -23",
        ivory,
      );
      motif("M-148 -36 L-54 -39 L-28 -34 Z M-128 41 L-42 29 L-83 40 Z", light);
    }
    ctx.restore();
    // The faster wisps extend beyond the main stroke.
    ctx.save();
    ctx.globalAlpha *= 1 - p;
    for (let i = 0; i < 5; i++) {
      const x = -26 - i * 13 - 87 * p;
      const y = (i % 2 ? 1 : -1) * (32 + 4 * i + 8 * p);
      const len = 21 + 8 * (i % 3);
      line(
        x,
        y,
        x - len,
        y + (lane ? 0 : len * 0.42),
        i % 2 ? light : ivory,
        3.6 - i * 0.44,
      );
    }
    ctx.restore();
  }

  function burst(age, base, light, strong, alternate) {
    const u = age / (strong ? 0.235 : 0.185);
    if (u >= 1) return;
    const travel = ease(u);
    ctx.save();
    ctx.globalAlpha *= Math.min(1, (1 - u) * 1.7);
    // Start at full contact and peel the rays away vertically, opening the
    // leading edge early enough to read the next eighth note.
    ctx.scale(
      (strong ? 1.14 : 0.98) * (1 - 0.59 * travel),
      0.8 + 0.45 * Math.sin(u * Math.PI),
    );
    if (alternate) ctx.scale(1, -1);
    motif(
      "M-49 9 L-27 -6 L-39 -42 L-13 -27 L-1 -66 L9 -28 L27 -38 L19 -15 L32 -9 L22 4 L30 23 L14 19 L17 49 L-4 28 L-17 60 L-23 25 L-47 32 L-33 14 Z",
      base,
      nightInk,
      3.1,
    );
    motif(
      "M-33 8 L-19 -3 L-30 -30 L-10 -18 L-2 -53 L4 -19 L19 -29 L12 -11 L26 -8 L15 3 L24 17 L10 13 L12 34 L-5 18 L-15 42 L-17 18 L-36 27 L-26 13 Z",
      light,
    );
    motif(
      "M-29 -2 L-9 -8 L-5 -28 L4 -12 L15 -16 L9 -4 L20 6 L8 8 L5 26 L-6 12 L-19 16 L-14 5 Z",
      ivory,
    );
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= 1 - travel;
    ctx.scale(1, 1.2);
    ctx.beginPath();
    ctx.arc(0, 0, 19 + travel * 41, 0.26 * Math.PI, 1.73 * Math.PI);
    ctx.strokeStyle = ivory;
    ctx.lineWidth = 5 - 3 * travel;
    ctx.stroke();
    ctx.restore();
  }

  function sprite(x, y, size, tilt, face, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(size, size);
    motif(
      "M-4 -7 Q0 -19 4 -7 L12 -6 Q17 -5 9 2 L10 10 Q10 14 0 8 Q-11 14 -10 9 L-9 2 Q-17 -6 -12 -6Z",
      fill,
      nightInk,
      2.3,
    );
    motif("M-9 5 Q0 9 9 4L9 10L0 7L-9 10Z", "#ff8b517a");
    if (face === 0) {
      motif("M-6 -3 L-3 0 L-6 2 M6 -3 L3 0 L6 2", null, nightInk, 1.8);
      ellipse(0, 3, 1.6, 2, nightInk);
    } else {
      ellipse(-4, -1, 1.4, 2.5, nightInk);
      motif("M2 0 Q5 -4 6 0 M-2 2 Q0 6 2 2", null, nightInk, 1.8);
    }
    ellipse(-6.4, 3, 1.6, 0.95, pink);
    ellipse(6.4, 3, 1.6, 0.95, pink);
    ctx.restore();
  }

  function fragments(age, lane, alternate, strong, light, hold) {
    const u = age / life;
    if (u >= 1) return;
    const travel = ease(u);
    const fall = 64 * u * u;
    const turn = alternate ? -1 : 1;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, 5 * u + 0.28, 3.2 * (1 - u));
    // Faces rotate a little, while the smaller shards travel further. Keep
    // forward fragments above or below the note corridor.
    const size = (0.81 + 0.5 * Math.sin(Math.PI * u)) * (1 - u * 0.42);
    sprite(
      7 + travel * 37,
      -25 - 118 * travel + fall,
      size,
      turn * (travel - 0.26),
      lane,
      gold,
    );
    sprite(
      -5 - 55 * travel,
      -15 - (lane ? 116 : 94) * travel + fall,
      size * 0.83,
      -turn * travel,
      1 - lane,
      light,
    );
    if (strong || hold) {
      const dy = lane ? -1 : 1;
      sprite(
        -12 - 90 * travel,
        dy * (11 + travel * 58) + fall * 0.4,
        size * 0.94,
        turn * u * 1.3,
        lane,
        ivory,
      );
    }
    for (let i = 0; i < (strong ? 8 : 5); i++) {
      const forward = i % 3 === 0;
      const side = i % 2 === 0 ? -1 : 1;
      const x = forward ? 8 + travel * (22 + i * 5) : -travel * (46 + i * 11);
      const y =
        side * (22 + travel * (i % 3 === 0 ? 66 : 28 + i * 4)) + fall * 0.35;
      const span = (8 + 2 * (i % 3)) * (1 - u);
      if (i % 2) sparkle(x, y, span, strong ? gold : light);
      else
        shape(
          [
            [x, y],
            [x + span * 0.54, y - side * span],
            [x - span * 0.4, y - side * span * 1.5],
          ],
          i % 3 ? light : ivory,
        );
    }
    ctx.restore();
  }

  function lightning(gate, lanes, r, age, hot, alternate) {
    const p = age / 0.28;
    if (p >= 1) return;
    ctx.save();
    ctx.translate(gate, lanes[0]);
    ctx.scale(((alternate ? -1 : 1) * r) / 24, (lanes[1] - lanes[0]) / 200);
    ctx.globalAlpha *= Math.min(1, (1 - p) * 1.8);
    // Two angular paths travel down the gap, clear of the judgement label.
    ctx.scale(0.74 + 0.35 * Math.sin(Math.PI * p), 1);
    motif(
      "M-5 1L-25 60L-11 58L-32 114L-7 104L-13 147L3 137L0 200L17 117L2 125L23 73L-3 86L12 34Z",
      hot ? pink : "#ff952d",
      nightInk,
      3,
    );
    motif(
      "M0 1L-17 53L-6 49L-23 106L-2 97L-8 140L8 128L0 199L12 122L-3 132L15 82L-8 92L7 33Z",
      gold,
    );
    motif(
      "M1 10L-12 52L-3 47L-17 100L4 90L-3 132L9 123L-1 127L11 86L-11 96L2 37L-5 42Z",
      ivory,
    );
    ctx.restore();
    sparkle(
      gate,
      lanes[0] + (lanes[1] - lanes[0]) * ease(p),
      r * 0.72 * (1 - p),
      ivory,
    );
  }

  function contact(event, lane, gate, lanes, r, age) {
    const miss = event.kind === "miss" || event.kind === "empty";
    const chord = event.pair || event.kind === "chord";
    const hot = event.combo >= 15;
    const hold = event.kind === "hold";
    const strong = hot || chord || hold;
    const [base, light] = colours[lane];
    ctx.save();
    ctx.translate(gate, lanes[lane]);
    const k = r / 24;
    ctx.scale(k, k);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (!motion || miss) {
      if (age < 0.16) {
        ctx.globalAlpha = 1 - age / 0.16;
        const ink = miss ? "#ff6388" : strong ? gold : light;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(
            0,
            0,
            29,
            (side * 0.5 - 0.25) * Math.PI,
            (side * 0.5 + 0.25) * Math.PI,
          );
          ctx.strokeStyle = ink;
          ctx.lineWidth = 4;
          ctx.stroke();
        }
      }
    } else {
      if (event.kind === "great") ctx.globalAlpha = 0.82;
      // Wind up on keydown. The actual contact follows the rider's fist by
      // the second frame, independently of the practice playback speed.
      const elapsed = hold ? age : age - 0.024;
      // Pull lingering strokes behind the gate before another note approaches.
      // The independent stars continue flying above and below the rails.
      const withdraw = Math.max(0, Math.min(1, (age - 0.054) / 0.116));
      ctx.save();
      ctx.translate(-49 * withdraw * withdraw, 0);
      if (!hold) {
        if (elapsed < 0) {
          const opening = 1 + elapsed / 0.024;
          ctx.translate(-18 * (1 - opening), lane ? 0 : 20 * (1 - opening));
          ctx.scale(0.57 + 0.43 * opening, 0.57 + 0.43 * opening);
        }
        swingArc(
          lane,
          event.swing,
          age,
          hot ? pink : base,
          hot ? gold : light,
          strong,
        );
      }
      if (elapsed >= 0) {
        burst(
          elapsed,
          hot ? pink : base,
          strong ? gold : light,
          strong,
          event.swing,
        );
      } else sparkle(0, 0, 14, ivory);
      ctx.restore();
      if (elapsed >= 0) fragments(elapsed, lane, event.swing, hot, light, hold);
    }
    ctx.restore();
  }

  return function paintImpacts(w, h, gate, lanes, t) {
    const rate = tempo();
    const radius = Math.max(12, Math.min(30, h * 0.052, w * 0.041));
    // Performance is independent of song length and key repeat. A chord event
    // replaces its partner's first burst rather than stacking two on one lane.
    for (let i = Math.max(0, impacts.length - 6); i < impacts.length; i++) {
      const event = impacts[i],
        age = (t - event.t) / rate;
      if (age < 0 || age >= life + 0.024) continue;
      const next = impacts[i + 1];
      if (
        next?.kind === "chord" &&
        next.t <= t &&
        next.t - event.t <= 0.13 * rate &&
        next.lane !== event.lane
      )
        continue;
      if (event.kind === "chord" || event.pair) {
        if (motion && age >= 0.024)
          lightning(
            gate,
            lanes,
            radius,
            age - 0.024,
            event.combo >= 15,
            event.swing,
          );
        contact(event, 1 - event.lane, gate, lanes, radius, age);
      }
      contact(event, event.lane, gate, lanes, radius, age);
    }
  };
})();
