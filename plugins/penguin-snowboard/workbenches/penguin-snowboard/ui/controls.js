// Collect edge-triggered actions independently from the display frame. A short
// tap between two simulation ticks still supplies one press on the next tick.
export function riderInput() {
  const held = { left: new Set(), right: new Set(), jump: new Set() };
  const pressedInAir = new Set();
  let jump = false,
    kite = false;
  return {
    update(action, id, down, air = false) {
      const sources = held[action];
      if (down) {
        if (action === "jump" && !sources.size) jump = true;
        if (air && !sources.has(id)) pressedInAir.add(id);
        sources.add(id);
      } else {
        sources.delete(id);
        pressedInAir.delete(id);
      }
      return sources.size > 0;
    },
    sail() {
      kite = true;
    },
    sample(air) {
      // Do not turn a held accelerator into an unexpected flip on take-off.
      const active = (which) => {
        if (!air) return held[which].size > 0;
        for (const id of held[which]) if (pressedInAir.has(id)) return true;
        return false;
      };
      const sample = {
        press: jump,
        held: held.jump.size > 0,
        kite,
        turn: Number(active("right")) - Number(active("left")),
      };
      jump = kite = false;
      if (!air) pressedInAir.clear();
      return sample;
    },
    reset() {
      for (const sources of Object.values(held)) sources.clear();
      pressedInAir.clear();
      jump = kite = false;
    },
  };
}

const keys = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "jump",
  ArrowUp: "jump",
  KeyW: "jump",
};
export function bindControls({
  board,
  screen,
  air,
  start,
  togglePause,
  toggleSound,
  sail,
}) {
  const input = riderInput();
  const buttons = new Map(
    [...document.querySelectorAll("[data-hold]")].map((b) => [
      b.dataset.hold,
      b,
    ]),
  );
  function apply(action, id, down) {
    if (screen() !== "playing") return;
    buttons
      .get(action)
      .classList.toggle("held", input.update(action, id, down, air()));
  }
  for (const target of [board, ...buttons.values()]) {
    // The whole snowfield always jumps. An early second tap queues the
    // next jump, even if the rider has not yet touched down.
    const action = target.dataset.hold || "jump";
    target.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      if (screen() === "ready" && action === "jump") {
        start();
        return;
      }
      if (screen() !== "playing") return;
      e.preventDefault();
      board.focus({ preventScroll: true });
      target.setPointerCapture(e.pointerId);
      apply(action, e.pointerId, true);
    });
    const release = (e) => apply(action, e.pointerId, false);
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
      target.addEventListener(event, release);
  }
  window.addEventListener("keydown", (e) => {
    if (
      document.querySelector("dialog[open]") ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.target.closest?.("select,input")
    )
      return;
    const active = screen() === "playing";
    if (e.code === "Escape" || e.code === "KeyP") {
      if (!e.repeat) togglePause();
      return;
    }
    if (e.code === "KeyM") {
      if (!e.repeat) toggleSound();
      return;
    }
    if (!active && e.code === "Space" && !e.target.closest?.("button")) {
      e.preventDefault();
      if (!e.repeat) start();
      return;
    }
    if (!active) return;
    if (e.code === "KeyK") {
      e.preventDefault();
      if (!e.repeat) sail();
    } else if (keys[e.code]) {
      e.preventDefault();
      if (!e.repeat) apply(keys[e.code], e.code, true);
    }
  });
  window.addEventListener("keyup", (e) => {
    if (screen() === "playing" && keys[e.code])
      apply(keys[e.code], e.code, false);
  });
  return {
    sample: input.sample,
    sail: input.sail,
    reset() {
      input.reset();
      for (const button of buttons.values()) button.classList.remove("held");
    },
  };
}
