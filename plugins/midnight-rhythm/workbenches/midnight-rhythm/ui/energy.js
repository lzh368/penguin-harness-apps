"use strict";

// Keep the artwork mounted. Only the count and the charge lights change on a
// hit, and the chart clock owns the pulse, including slow practice playback.
const energy = (() => {
  const chain = document.getElementById("chain");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  chain.setAttribute("aria-live", "off");
  chain.innerHTML = `<div class="en-pulse">
    <svg class="en-badge" viewBox="0 0 420 138" aria-hidden="true" fill="none" stroke-linejoin="round" stroke-linecap="round">
      <g class="en-sparks" stroke="#191638" stroke-width="3">
        <path d="M-42 24l-8-19 16 14 22 5-18 9-9 24-4-18-20-9Z M444 93l6-14 4 14 16 4-14 8-5 16-6-17-16-5Z" fill="#ffdf48"/>
        <path d="m18 89-53 23 20-21zm380-55 42-32 9 20Z" fill="#40e3d4"/>
        <path d="M54 98 2 137l13-24zm334-89 19-22 12 6Z" fill="#fff8ed"/>
        <path d="M-66 57h30l-10 10h-24zm506-13 49-8-9 14-42 7Z" fill="#ff4378"/>
      </g>
      <g class="en-flare" stroke="#191638" stroke-width="6">
        <path fill="#ffdf48" d="m158 76-62-58 5 28L1 29l54 47-33 11 113 15zm120-9 82-52-9 31 66-14-41 42 24 22-107 7Z"/>
        <path fill="#fff8ed" d="M8 8l8 16 16 4-15 5-7 18-3-18-16-6 14-3zm405 70 7 16 16 6-16 4-8 18-4-17-17-6 15-6Z"/>
      </g>
      <g class="en-burst" stroke="#191638" stroke-width="5">
        <path d="m142 30-25-22 49 17m121 25 25-37-9 34m-187 57-22 26 45-19m147 2 28 26-46-22" fill="#fff8ed"/>
        <path fill="#ff4378" d="M95 38 37 4l10 22L-2 14l41 37-33 5 64 26zm234 0L382 3l-3 21 49-12-47 40 29 7-73 16Z"/>
      </g>
      <path fill="#191638" stroke="#191638" stroke-width="10" d="M95 32 355 23l24 16-23 76-259 9-42-18 31-21Z"/>
      <path class="en-sash" stroke="#fff8ed" stroke-width="6" d="M89 27 357 19l15 14-23 74-259 10-37-15 33-26Z"/>
      <path fill="#191638" d="M101 34 352 26l10 8-20 57-244 9-29-9Z"/>
      <g class="en-bird" stroke="#191638" stroke-width="5">
        <path class="en-fire" fill="#ff4378" d="M48 103C15 87 18 55 40 38c0 19 14 12 10-5S67 3 86-5C70 27 109 17 98 54l16-15q14 65-54 70Z"/>
        <path class="en-fire" fill="#ffdf48" stroke="none" d="M41 65Q67 65 71 24L94 66Z"/>
        <g transform="rotate(-9 68 76)">
          <path fill="#191638" stroke="#fff8ed" stroke-width="8" d="M34 89C27 40 95 26 105 75q7 34-35 38-29 3-36-24"/>
          <path fill="#fff8ed" d="M36 88c0-24 19-29 32-21 14-16 33-6 36 14Q108 107 74 111 41 115 36 88Z"/>
          <path fill="#40e3d4" d="M31 77q-2-32 27-34t43 13l5 20-8 1q-3-28-32-24T40 80Z"/>
          <path fill="#ff4378" d="M29 74h12v22H29q-9 0-9-10t9-12ZM99 69h12q7 2 7 10t-8 10h-9Z"/>
          <path fill="#ffdf48" stroke-width="3" d="M61 88q8-6 18-1-7 17-18 1Z"/>
          <path class="en-cool" d="m48 75 10 4-8 5m39-11-10 5 9 4"/>
          <path class="en-fire" fill="#ffdf48" stroke-width="3" d="m54 62 4 8 9 1-7 6 2 8-8-4-7 5 1-9-7-5 9-2zm31-2 4 8 9 1-7 6 2 8-8-4-7 5 1-9-7-5 9-2Z"/>
          <path d="M49 92h5m33-4h4" stroke="#ff4378" stroke-width="4"/>
        </g>
      </g>
      <g class="en-digits">
        <text id="en-count" x="190" y="85" text-anchor="middle" transform="skewX(-10)" fill="#fff8ed" stroke="#191638" stroke-width="7" paint-order="stroke fill"></text>
      </g>
      <g transform="rotate(-4 303 66)">
        <text class="en-title" x="304" y="73" text-anchor="middle" fill="#ffdf48" stroke="#191638" stroke-width="7"></text>
      </g>
      <g class="en-meter" transform="translate(118 95) skewX(-14) rotate(-2)"></g>
      <path d="M355 3l6 16 16 6-16 5-6 17-5-17-17-5 17-6Z" fill="#fff8ed" stroke="#191638" stroke-width="4"/>
    </svg>
  </div>`;
  const count = chain.querySelector("#en-count");
  const label = chain.querySelector(".en-title");
  const lights = chain.querySelector(".en-meter");
  const dial = chain.querySelector(".en-pulse");
  const badge = chain.querySelector(".en-badge");
  const burst = chain.querySelector(".en-burst");
  const digits = chain.querySelector(".en-digits");
  const sparks = chain.querySelector(".en-sparks");
  const cells = Array.from({ length: 15 }, (_, i) => {
    const cell = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    cell.setAttribute("x", String(15 * i));
    cell.setAttribute("width", "12");
    cell.setAttribute("height", "9");
    cell.setAttribute("rx", "2");
    lights.append(cell);
    return cell;
  });
  let last = 0,
    pulse = -1;
  const tracks = new Map();
  function play(node, frames, duration) {
    tracks.get(node)?.cancel();
    tracks.set(node, node.animate(frames, { duration, easing: "ease-out" }));
  }
  function clear() {
    for (const run of tracks.values()) run.cancel();
    tracks.clear();
    pulse = -1;
  }
  reduce.addEventListener("change", clear);
  function update(combo, phase) {
    const wasHidden = chain.hidden;
    if (!wasHidden && phase === "playing" && combo === last) return;
    const gained = combo > last;
    const ignite = last < 15 && combo >= 15;
    last = combo;
    chain.hidden = phase !== "playing" || combo < 5;
    if (chain.hidden) {
      if (!wasHidden) clear();
      return;
    }
    const hot = combo >= 15;
    chain.dataset.charged = String(hot);
    label.textContent = hot ? (zh ? "高能!" : "FEVER!") : zh ? "连击" : "COMBO";
    count.textContent = String(combo);
    count.setAttribute(
      "font-size",
      combo >= 100 ? "64" : combo >= 10 ? "84" : "96",
    );
    count.setAttribute("fill", hot ? "#ffdf48" : "#fff8ed");
    chain.setAttribute("aria-label", combo + " × " + label.textContent);
    cells.forEach((cell, i) => cell.classList.toggle("lit", combo > i));
    if (reduce.matches || !gained) return;
    const accent = ignite || combo === 5 || combo % 10 === 0;
    play(
      digits,
      [
        { transform: "scale(.89,1.12)" },
        { transform: "scale(1.21,.95)" },
        { transform: "scale(1)" },
      ],
      accent ? 270 : 150,
    );
    if (!accent) return;
    play(
      sparks,
      [
        { opacity: 0, transform: "scale(.57)" },
        { opacity: 1, transform: "scale(.95)", offset: 0.27 },
        { opacity: 0.9, transform: "scale(1.13,1.04)", offset: 0.56 },
        { opacity: 0, transform: "scale(1.34,1.11)" },
      ],
      ignite ? 690 : 430,
    );
    play(
      badge,
      [
        { transform: "scale(.61) rotate(-8deg)" },
        {
          transform: "scale(" + (ignite ? 1.32 : 1.18) + ") rotate(3deg)",
          offset: 0.37,
        },
        { transform: "scale(.96) rotate(-2deg)", offset: 0.73 },
        { transform: "scale(1)" },
      ],
      ignite ? 470 : 310,
    );
    play(
      burst,
      [
        { opacity: 0, transform: "scale(.55)" },
        { opacity: 1, transform: "scale(1.05)", offset: 0.28 },
        { opacity: 0, transform: "scale(1.4,1.22)" },
      ],
      ignite ? 570 : 380,
    );
  }
  function paint(t) {
    if (chain.hidden || last < 15 || reduce.matches) return;
    const tick = Math.floor(beatClock(t));
    if (tick === pulse) return;
    pulse = tick;
    play(
      dial,
      [
        {
          transform:
            "scale(1.08,1.05) rotate(" + (tick % 2 ? 1.6 : -1.6) + "deg)",
        },
        { transform: "scale(1)" },
      ],
      Math.min(270, beat * 700),
    );
  }
  return { update, paint };
})();
