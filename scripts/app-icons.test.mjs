// PenguinHarness draws a plugin's icons on its App Center tiles, its sidebar row and its
// plugin-market card in two forms. Its mark (`icon`) must be a plain, monochrome SVG: every paint
// it names is currentColor or none, and it holds nothing the host's deny-list refuses; the host
// draws it in white on a tile coloured from the app's id, and as the bare line glyph in docks and
// launchers. Its full-colour icon (`colorIcon`), which a host that knows the field draws filling
// the tile before the mark, must be an SVG that paints in colours of its own or a raster image, at
// most 256 KB, an SVG passing the same deny-list. A host that predates `colorIcon` ignores it.
// Given a package in the catalogue, the independent preview, its card, and its
// installed workbench must all present the same unmasked image.
import { appIcon } from "./app-art.mjs";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => readFileSync(file, "utf8");

// The host's rules (packages/core/src/plugin/icon-svg.ts and icon-format.ts in PenguinHarness).
const MAX_ICON_BYTES = 256 * 1024;
const PAINTS = "fill|stroke|color|stop-color|flood-color|lighting-color";
const PAINT_ATTRIBUTE = new RegExp(
  `(?:^|[\\s"'/])(?:${PAINTS})\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>/]+))`,
  "gi",
);
const PAINT_DECLARATION = new RegExp(
  `(?:^|[\\s;{"'])(?:${PAINTS})\\s*:\\s*([^;}"'<>]+)`,
  "gi",
);
const UNSAFE_SVG = [
  /<script/i,
  /<foreignobject/i,
  /<iframe/i,
  /<embed/i,
  /<object/i,
  /<use[\s/>]/i,
  /<animate/i,
  /<set[\s/>]/i,
  /<handler/i,
  /<listener/i,
  /href\s*=/i,
  /javascript:/i,
  /data:text\/html/i,
  /[\s"'/]on[a-z]+\s*=/i,
  /<!entity/i,
  /@import/i,
  /url\(\s*(?!['"]?\s*#)/i,
];
/** The raster formats an icon may be, by the bytes they start with. */
const RASTERS = {
  ".png": (b) =>
    b
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  ".jpg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  ".jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  ".gif": (b) => b.subarray(0, 6).toString("latin1").startsWith("GIF8"),
  ".webp": (b) =>
    b.subarray(0, 4).toString("latin1") === "RIFF" &&
    b.subarray(8, 12).toString("latin1") === "WEBP",
  ".avif": (b) => b.subarray(4, 8).toString("latin1") === "ftyp",
};

/** The paints an SVG names, lower-cased. */
function paints(svg) {
  return [
    ...[...svg.matchAll(PAINT_ATTRIBUTE)].map((m) => m[1] ?? m[2] ?? m[3]),
    ...[...svg.matchAll(PAINT_DECLARATION)].map((m) => m[1]),
  ].map((v) =>
    v
      .replace(/!important/i, "")
      .trim()
      .toLowerCase(),
  );
}

/** Every icon a plugin shows: its card's and each shown App Center app's, mark and colour. */
function iconsOf(slug) {
  const dir = path.join(root, "plugins", slug);
  const marks = [];
  const colours = [];
  const ifaces = JSON.parse(read(path.join(dir, "ifaces.json")));
  for (const module of Object.values(ifaces.modules ?? {}))
    for (const card of module.contributes?.["PluginLibraryModule.cards"] ??
      []) {
      marks.push(["the market card", path.join(dir, card.icon ?? "icon.svg")]);
      if (card.colorIcon !== undefined)
        colours.push(["the market card", dir, card.colorIcon]);
    }
  const workbenches = path.join(dir, "workbenches");
  if (existsSync(workbenches))
    for (const name of readdirSync(workbenches)) {
      const wb = path.join(workbenches, name);
      const manifest = path.join(wb, "package.json");
      if (!existsSync(manifest)) continue;
      const appCenter = JSON.parse(read(manifest)).penguin?.appCenter;
      if (!appCenter?.show) continue;
      if (appCenter.icon)
        marks.push([`the ${name} app`, path.join(wb, appCenter.icon)]);
      if (appCenter.colorIcon !== undefined)
        colours.push([`the ${name} app`, wb, appCenter.colorIcon]);
    }
  return { dir, marks, colours };
}

const plugins = readdirSync(path.join(root, "plugins"), {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((slug) =>
    existsSync(path.join(root, "plugins", slug, "ifaces.json")),
  );

describe("a plugin's own icon on its tiles", () => {
  for (const slug of plugins)
    it(`${slug} shows its own mark, not the default app icon`, () => {
      for (const [where, file] of iconsOf(slug).marks) {
        const svg = read(file);
        const named = paints(svg);
        expect(named, `${where} (${file})`).toContain("currentcolor");
        expect(
          named.filter((v) => v !== "currentcolor" && v !== "none"),
          `${where} (${file}) paints in a colour of its own`,
        ).toEqual([]);
        expect(
          UNSAFE_SVG.filter((rule) => rule.test(svg)).map(String),
          `${where} (${file})`,
        ).toEqual([]);
      }
    });
});

it.each([
  "midnight-rhythm",
  "penguin-snowboard",
  "pocket-arcade",
  "worlds-anthems",
])(
  "%s pairs the same monochrome mark and colour artwork on both surfaces",
  (slug) => {
    const { dir, marks, colours } = iconsOf(slug);
    const ui = path.join(dir, "workbenches", slug, "ui");
    expect(marks.map(([, file]) => file)).toEqual([
      path.join(dir, "mark.svg"),
      path.join(ui, "mark.svg"),
    ]);
    const mark = read(marks[0][1]);
    expect(mark).not.toMatch(/style\s*=|<style/i);
    expect(read(marks[1][1])).toBe(mark);
    expect(colours.map(([, base, file]) => path.join(base, file))).toEqual([
      path.join(dir, "color-icon.svg"),
      path.join(ui, "color-icon.svg"),
    ]);
  },
);

describe("a plugin's full-colour icon", () => {
  for (const slug of plugins)
    it(`${slug} names a colour icon the host draws, wherever it ships one`, () => {
      const { dir, colours } = iconsOf(slug);
      if (colours.length) {
        const published = read(path.join(dir, "color-icon.svg"));
        expect(published).toBe(appIcon(slug));
        expect(published).not.toContain("<clipPath");
        for (const [where, base, file] of colours)
          expect(read(path.join(base, file)), where).toBe(published);
      }
      // A package that ships a mark beside a colour drawing names the colour one too.
      if (existsSync(path.join(dir, "mark.svg")))
        expect(
          colours.map(([where]) => where),
          `${slug} ships mark.svg but names no colorIcon`,
        ).toContain("the market card");
      for (const [where, base, declared] of colours) {
        const file = path.resolve(base, declared);
        const at = `${where} (${declared})`;
        expect(
          path.relative(base, file).startsWith(".."),
          `${at} stays in the package`,
        ).toBe(false);
        if (base !== dir)
          expect(declared.startsWith("ui/"), `${at} is a file under ui/`).toBe(
            true,
          );
        expect(existsSync(file), `${at} exists`).toBe(true);
        expect(
          statSync(file).size,
          `${at} is at most 256 KB`,
        ).toBeLessThanOrEqual(MAX_ICON_BYTES);
        const ext = path.extname(file).toLowerCase();
        if (ext === ".svg") {
          const svg = read(file);
          expect(svg, `${at} is an SVG`).toMatch(/<svg[\s>]/);
          const own = paints(svg).filter(
            (v) => v !== "currentcolor" && v !== "none",
          );
          expect(
            own.length,
            `${at} paints in colours of its own`,
          ).toBeGreaterThan(0);
          expect(
            UNSAFE_SVG.filter((rule) => rule.test(svg)).map(String),
            at,
          ).toEqual([]);
        } else {
          expect(Object.keys(RASTERS), `${at} is an icon format`).toContain(
            ext,
          );
          expect(
            RASTERS[ext](readFileSync(file)),
            `${at}'s bytes are ${ext}`,
          ).toBe(true);
        }
      }
    });
});
