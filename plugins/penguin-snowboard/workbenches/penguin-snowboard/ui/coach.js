import { jumpWindow } from "./ride.js";

// A purely visual cue. The clock and movement never depend on the next target.
export function guidance(r) {
  if (!r.endless || (r.mode !== "riding" && !(r.mode === "air" && !r.jumped)))
    return "";
  const left = r.next.x - r.x;
  const { early, late } = jumpWindow(r);
  if (left < late || left > early) return "";
  return r.next.rock ? "clear" : r.next.fox ? "fox" : "catch";
}
