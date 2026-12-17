import { it, expect } from "vitest";
import { matches } from "../workbenches/question-desk/ui/handbook.js";
import { desk } from "./desk-fixture.mjs";

it("serves bilingual guides with line-linked references on a host without model access", async () => {
  const { handle, sessions, turns, host } = desk(null);
  host.createSession = () => {
    throw Error("A guide must not need a session");
  };
  const { articles } = (await handle("/handbook")).body;
  expect(articles.length).toBeGreaterThan(0);
  for (const item of articles) {
    for (const language of ["en", "zh"]) {
      const article = item[language];
      expect(article.title.trim()).toBeTruthy();
      expect(article.steps.length).toBeGreaterThan(0);
      const url = new URL(article.url);
      expect(url.origin).toBe("https://github.com");
      expect(url.pathname).toMatch(
        /^\/Prism-Shadow\/penguin-harness\/blob\/[a-f0-9]{40}\//,
      );
      expect(url.pathname.endsWith("." + language + ".md")).toBe(true);
      expect(url.hash).toMatch(/^#L\d+/);
    }
  }
  expect((await handle()).body.tickets).toEqual([]);
  expect(turns).toEqual([]);
  expect(sessions).toEqual([]);
});

it("ranks titles before keywords and instructions while treating punctuation literally", async () => {
  const { handle } = desk();
  const { articles } = (await handle("/handbook")).body;
  const model = articles.find((a) => a.terms.includes("默认模型"));
  const original = articles.slice();
  expect(matches(articles, "ＤＥＦＡＵＬＴ   MoDeL", "en")[0]).toBe(model);
  expect(matches(articles, "侧边栏 默认", "zh")).toContain(model);
  expect(matches(articles, "default [.*", "en")).toEqual([]);
  expect(matches(articles, "   ", "zh")).toEqual(original);
  expect(articles).toEqual(original);
});
