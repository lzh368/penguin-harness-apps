import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { STYLES } from "../workbenches/design-styles/index";

const skills = path.join(import.meta.dirname, "../skills");
const PREVIEW_BUDGET = 250 * 1024;

/** Width and height of a WebP file, from its VP8, VP8L or VP8X header. */
function webpSize(bytes: Buffer): { width: number; height: number } {
  expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
  expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
  const chunk = bytes.toString("ascii", 12, 16);
  if (chunk === "VP8X")
    return {
      width: 1 + bytes.readUIntLE(24, 3),
      height: 1 + bytes.readUIntLE(27, 3),
    };
  if (chunk === "VP8L") {
    const bits = bytes.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  expect(chunk).toBe("VP8 ");
  return {
    width: bytes.readUInt16LE(26) & 0x3fff,
    height: bytes.readUInt16LE(28) & 0x3fff,
  };
}

describe("the shipped style Skills", () => {
  it("are exactly the ten styles the gallery lists", () => {
    const dirs = readdirSync(skills, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(dirs).toEqual(STYLES.map((style) => style.name).sort());
  });

  for (const { name, brand } of STYLES) {
    describe(name, () => {
      const dir = path.join(skills, name);

      it("has a SKILL.md whose frontmatter names it and describes it in both languages", () => {
        const text = readFileSync(path.join(dir, "SKILL.md"), "utf8");
        const block = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
        expect(block).not.toBeNull();
        expect(parse(block![1]!)).toMatchObject({
          name,
          description: expect.any(String),
          short_description: expect.any(String),
          short_description_zh: expect.any(String),
          version: expect.stringMatching(/^\d{4}\.\d{2}\.\d{2}\.\d+$/),
        });
      });

      it("credits the brand as inspiration only", () => {
        const text = readFileSync(path.join(dir, "SKILL.md"), "utf8");
        expect(text).toMatch(/inspired by the public design language of/i);
        expect(text).toContain(brand.split(" ")[0]!);
      });

      it("has design tokens that parse", () => {
        expect(() =>
          JSON.parse(readFileSync(path.join(dir, "tokens.json"), "utf8")),
        ).not.toThrow();
      });

      it("has an example page that loads nothing from the network", () => {
        const html = readFileSync(path.join(dir, "example.html"), "utf8");
        expect(html).toMatch(/^<!doctype html>/i);
        expect(html).not.toMatch(
          /<(?:link|script|img|iframe)[^>]+(?:href|src)=["']?(?:https?:)?\/\//i,
        );
        expect(html).not.toMatch(/@import\s+(?:url\()?["']?(?:https?:)?\/\//i);
        expect(html).not.toMatch(/url\(["']?(?:https?:)?\/\//i);
      });

      it("has a 1170-pixel-wide WebP preview within the size budget", () => {
        const file = path.join(dir, "preview.webp");
        expect(statSync(file).size).toBeLessThanOrEqual(PREVIEW_BUDGET);
        expect(webpSize(readFileSync(file)).width).toBe(1170);
      });
    });
  }
});
