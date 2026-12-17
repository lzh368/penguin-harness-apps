import { it, expect } from "vitest";
import {
  stampBook,
  progress,
  trail,
  has,
  count,
  mark,
} from "../workbenches/penguin-snowboard/ui/passport.js";
import { newRide } from "../workbenches/penguin-snowboard/ui/ride.js";

it("converts only valid legacy medals to escape stamps and caps a corrupt save", () => {
  expect(stampBook(null, 5)).toBe(mark(0, 2) | mark(2, 2));
  expect(stampBook(-1, 0)).toBe(0);
  expect(stampBook("bad", 0)).toBe(0);
  expect(count(stampBook(65535, 0))).toBe(12);
});
it("counts only an unbroken streak inside the current district", () => {
  const r = newRide(true, 1),
    card = trail(r);
  r.cue = { type: "boost" };
  let book = 0;
  for (const value of [13, 14, 15, 1, 2, 3]) {
    r.streak = value;
    book = progress(card, r, book);
    expect(has(book, 1, 1)).toBe(false);
  }
  r.streak++;
  expect(has(progress(card, r, book), 1, 1)).toBe(true);
});
it("credits the ridge just passed, preserves stamps and clears counters on wrap", () => {
  const r = newRide(true, 3),
    card = trail(r);
  r.cue = { type: "land", carve: true, flips: 1 };
  let book = progress(card, r, 0);
  expect(book).toBe(mark(3, 0));
  r.news = "escaped";
  r.ridge++;
  r.cue = null;
  book = progress(card, r, book);
  expect(count(book)).toBe(3);
  expect(card).toMatchObject({ district: 0, carves: 0, flips: 0 });
  r.news = null;
  r.stars = 2;
  r.streak = 2;
  r.cue = { type: "boost", fox: true };
  book = progress(card, r, book);
  expect(count(book)).toBe(5);
  expect(progress(card, r, book)).toBe(book);
  r.ridge++;
  r.cue = null;
  r.news = null;
  expect(progress(card, r, book)).toBe(book);
});
it("never awards the clean stamp when a crash breaks the run", () => {
  const r = newRide(true, 3),
    card = trail(r);
  r.wipeouts++;
  r.ridge++;
  r.news = "escaped";
  expect(progress(card, r, 0)).toBe(mark(3, 2));
});
