import { region, REGIONS } from "./ride.js";

// Each district has two local challenges and an escape stamp. Challenges
// reset at the pass, while earned stamps survive restarts and departures.
export const routes = [
  ["stars", "fox", "escape"],
  ["sail", "chain", "escape"],
  ["flip", "six", "escape"],
  ["carve", "clean", "escape"],
];
export const mark = (district, slot) => 1 << (district * 3 + slot);
export const has = (book, district, slot) =>
  Boolean(book & mark(district, slot));
export function count(book) {
  let n = 0;
  for (let i = 0; i < REGIONS * 3; i++) n += (book >> i) & 1;
  return n;
}

export function stampBook(raw, medals) {
  const n = Number(raw);
  let book = Number.isInteger(n) && n >= 0 ? n & ((1 << (REGIONS * 3)) - 1) : 0;
  for (let i = 0; i < REGIONS; i++) if (medals & (1 << i)) book |= mark(i, 2);
  return book;
}

export function trail(r) {
  return {
    district: region(r),
    stars: r.stars,
    falls: r.wipeouts,
    flights: r.launches,
    chain: 0,
    fox: r.mount,
    flips: 0,
    carves: 0,
  };
}

export function progress(board, r, book) {
  if (!r.endless) return book;
  const finish = board.district !== region(r);
  const cue = r.cue;
  if (cue?.type === "land") {
    board.flips += cue.flips;
    if (cue.carve) board.carves++;
  }
  if (cue?.type === "boost") {
    // A missed star resets the physics streak without producing a score cue.
    board.chain = Math.min(r.streak, board.chain + 1);
    if (cue.fox) board.fox = true;
  } else if (!r.streak) board.chain = 0;
  const district = board.district;
  const [first, second] = [
    [r.stars - board.stars >= 2, board.fox],
    [r.launches > board.flights, board.chain >= 4],
    [board.flips >= 1, board.chain >= 6],
    [
      board.carves >= 1,
      finish && board.falls === r.wipeouts && !r.caught && r.news === "escaped",
    ],
  ][district];
  if (first) book |= mark(district, 0);
  if (second) book |= mark(district, 1);
  if (finish) {
    if (r.news === "escaped") book |= mark(district, 2);
    Object.assign(board, trail(r));
  }
  return book;
}
