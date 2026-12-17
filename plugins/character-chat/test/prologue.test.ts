// All four original prologues should be complete in both languages. The first
// decision changes the second question and all four endings invite different chats.
import { describe, it, expect } from "vitest";
import { MOODS } from "../workbenches/characters/stage.js";
// @ts-expect-error The browser serves this native module without a TS build.
import { episode } from "../workbenches/characters/ui/stories.js";

describe("scripted prologues", () => {
  for (const id of ["sunny", "pip", "ren", "mugi"]) {
    for (const language of ["zh", "en"]) {
      it(`${id} has four distinct endings in ${language}`, () => {
        const story = episode(id, language);
        const titles = new Set<string>();
        const questions = new Set<string>();
        const lines = [...story.opening];
        expect(lines).toHaveLength(3);
        expect(story.routes).toHaveLength(2);
        expect(story.routes[0].next.text).not.toEqual(story.routes[1].next.text);
        for (const branch of story.routes) {
          expect(branch.choice).toBeTruthy();
          expect(branch.endings).toHaveLength(2);
          lines.push(branch.reaction, branch.next);
          for (const end of branch.endings) {
            expect(end.choice).toBeTruthy();
            expect(end.question).toMatch(/[?？]$/);
            titles.add(end.title);
            questions.add(end.question);
            lines.push(end.reaction);
          }
        }
        for (const beat of lines) {
          expect(MOODS).toContain(beat.mood);
          expect(beat.text).toMatch(language === "zh" ? /\p{Script=Han}/u : /[a-z]/);
        }
        expect(titles.size).toBe(4);
        expect(questions.size).toBe(4);
      });
    }
  }
  it("never gives a custom card another character’s story", () => {
    expect(episode("custom", "zh")).toBeNull();
  });
});
