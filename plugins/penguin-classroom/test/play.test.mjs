/**
 * A puzzle should reconstruct a real sentence. A learner can return to a saved
 * board or a practice round without doubling XP or forgetting a weak question.
 */
import { expect, it } from "vitest";
import { sampleCourse } from "../workbenches/penguin-classroom/ui/tides.js";
import {
  activeQuestion,
  advance,
  beginPractice,
  evaluatePuzzle,
  finishQuestion,
  makePuzzle,
  practiceList,
  recordAnswer,
  restoreMemory,
} from "../workbenches/penguin-classroom/ui/play.js";

it("keeps the original text, punctuation and word boundaries across language pairs", () => {
  for (const lang of ["en", "zh"]) {
    for (const unit of sampleCourse(lang).lessons) {
      const puzzle = makePuzzle(unit, lang);
      expect(unit.explanation).toContain(puzzle.parts.join(""));
      expect(puzzle.order).not.toEqual([...puzzle.parts.keys()]);
    }
    for (const explanation of [
      "海水的温度会随着深度变化。",
      "A 2.5 m tide is larger than a 1.2 m tide.",
    ]) {
      const puzzle = makePuzzle(
        { explanation, example: "", questions: [] },
        lang,
      );
      expect(puzzle.parts.join("")).toBe(explanation);
      expect(puzzle.order.length).toBeGreaterThan(1);
      expect(puzzle.order.length).toBeLessThanOrEqual(6);
    }
  }
});
it("accepts identical pieces, keeps a correct prefix and supplies only the next piece on hint", () => {
  const game = makePuzzle({ puzzle: ["one ", "two ", "one ", "more"] }, "en");
  game.placed = [2, 1, 3, 0];
  evaluatePuzzle(game);
  expect(game.placed).toEqual([2, 1]);
  expect(game.attempts).toBe(1);
  evaluatePuzzle(game, true);
  expect(game.placed).toEqual([2, 1, 0]);
  expect(game.hints).toBe(1);
  game.placed.push(3);
  evaluatePuzzle(game);
  expect(game.solved).toBe(true);
});
it("prioritizes repeated errors and promotes a question after two consecutive correct answers", () => {
  const entry = {
    course: sampleCourse(),
    phase: "done",
    misses: [[0, 0]],
    xp: 55,
    streak: 5,
    best: 6,
    queue: [],
  };
  restoreMemory(entry);
  recordAnswer(entry, 1, 0, false);
  recordAnswer(entry, 1, 0, false);
  expect(practiceList(entry, true)).toEqual([
    { lesson: 1, question: 0 },
    { lesson: 0, question: 0 },
  ]);
  beginPractice(entry, true);
  for (let i = 0; i < 2; i++) {
    const { lesson, question, order } = activeQuestion(entry);
    expect(order).not.toEqual([0, 1, 2]);
    const item = entry.course.lessons[lesson].questions[question];
    finishQuestion(entry, item.answer);
    finishQuestion(entry, item.answer);
    advance(entry, "en");
  }
  expect(entry.lastRound).toEqual({ total: 2, correct: 2 });
  expect(entry.phase).toBe("done");
  expect(entry.xp).toBe(55);
  expect(entry.best).toBe(6);
  expect(practiceList(entry, true)).toEqual([{ lesson: 1, question: 0 }]);
  beginPractice(entry, true);
  finishQuestion(entry, 2);
  advance(entry, "en");
  expect(practiceList(entry, true)).toEqual([]);
  beginPractice(entry, false);
  expect(entry.round.items.length).toBe(6);
});
