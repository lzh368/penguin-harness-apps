import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  originalRel,
  pluginDir,
  readMeta,
  readShared,
  render,
  takedown,
} from "./build.mjs";
import { author, works } from "./works.mjs";

const read = (file) => readFileSync(file, "utf8");
const shared = await readShared();
const metas = new Map();
for (const work of works) metas.set(work.slug, await readMeta(work));

/** Every file under a directory, as paths relative to it. */
function walk(dir, rel = "") {
  return readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap(
    (entry) => {
      const child = rel ? `${rel}/${entry.name}` : entry.name;
      return entry.isDirectory() ? walk(dir, child) : [child];
    },
  );
}

/** The files npm packs: the manifest's `files`, plus package.json itself. */
function packedFiles(dir) {
  const manifest = JSON.parse(read(path.join(dir, "package.json")));
  return [
    "package.json",
    ...manifest.files.flatMap((entry) =>
      statSync(path.join(dir, entry)).isDirectory()
        ? walk(dir, entry)
        : [entry],
    ),
  ];
}

/** Attribute values of the first `<iframe>` in a page. */
function iframeAttributes(html) {
  const tag = /<iframe\b([^>]*)>/i.exec(html)?.[1] ?? "";
  return Object.fromEntries(
    [...tag.matchAll(/([a-z-]+)="([^"]*)"/gi)].map(([, k, v]) => [k, v]),
  );
}

/** Addresses an original may mention without fetching them: XML namespaces and a warning text. */
const INERT_URL = /^https?:\/\/(www\.w3\.org\/|discourse\.threejs\.org\/)/;

/** Games and publishers the FPS prompts name. They stay in the prompt record only. */
const FRANCHISES = [
  "三角洲",
  "Delta Force",
  "使命召唤",
  "Call of Duty",
  "Modern Warfare",
  "现代战争",
  "Activision",
];

describe("粑猪游戏厅 works as plugins", () => {
  for (const work of works) {
    const meta = metas.get(work.slug);
    const dir = pluginDir(work);
    const wb = path.join(dir, "workbenches", work.slug);
    const ui = path.join(wb, "ui");

    describe(work.slug, () => {
      it("opens in the App Center under its own titles", () => {
        const manifest = JSON.parse(read(path.join(dir, "package.json")));
        expect([manifest.name, manifest.version]).toEqual([
          "@penguinharness/" + work.slug,
          work.version,
        ]);
        expect(manifest.license).toBe("SEE LICENSE IN NOTICE.md");
        const penguin = JSON.parse(read(path.join(wb, "package.json"))).penguin;
        expect(penguin.appCenter).toMatchObject({
          show: true,
          title: work.name,
          titleZh: work.zh,
        });
      });

      it("shows its own mark, not the default icon, on App Center and market tiles", () => {
        // Where the host draws no colour icon (an older host, or one that fails to load), it draws
        // the plugin's own icon on those tiles only when every paint in it is currentColor or
        // none; any other icon gets the default app icon.
        const penguin = JSON.parse(read(path.join(wb, "package.json"))).penguin;
        const ifaces = JSON.parse(read(path.join(dir, "ifaces.json")));
        const [card] = Object.values(ifaces.modules).flatMap(
          (entry) => entry.contributes?.["PluginLibraryModule.cards"] ?? [],
        );
        for (const svg of [
          read(path.join(wb, penguin.appCenter.icon)),
          read(path.join(dir, card.icon)),
        ]) {
          const paints = [
            ...svg.matchAll(
              /\b(?:fill|stroke|stop-color|flood-color|lighting-color|color)\s*=\s*"([^"]*)"/g,
            ),
          ].map((m) => m[1].toLowerCase());
          expect(paints).toContain("currentcolor");
          expect(
            paints.filter((p) => p !== "currentcolor" && p !== "none"),
          ).toEqual([]);
          expect(svg).not.toMatch(/style\s*=|<style/);
        }
        const others = works.filter((w) => w !== work).map((w) => w.mark);
        expect(others).not.toContain(work.mark);
      });

      it("asks for pointer lock exactly when the work locks the mouse", () => {
        const original = read(path.join(dir, originalRel(work)));
        const [tab] = JSON.parse(read(path.join(wb, "package.json"))).penguin
          .modules[0].contributes["WebModule.sessionTabs"];
        expect(tab.renderer.iframe.pointerLock === true).toBe(
          /requestPointerLock/.test(original),
        );
      });

      it("ships the author's file byte for byte", () => {
        const bytes = readFileSync(path.join(dir, originalRel(work)));
        expect(bytes.length).toBe(meta.source.bytes);
        expect(createHash("sha256").update(bytes).digest("hex")).toBe(
          meta.source.sha256,
        );
      });

      it("needs no network: the original loads nothing from outside the file", () => {
        const html = read(path.join(dir, originalRel(work)));
        expect(html).not.toMatch(/<script\b[^>]*\bsrc\s*=/i);
        expect(html).not.toMatch(/<link\b[^>]*\bhref\s*=\s*["']?[a-z]+:/i);
        expect(html).not.toMatch(/import\s*\(\s*["'`]https?:/i);
        expect(html).not.toMatch(/@font-face/i);
        const urls = html.match(/https?:\/\/[^\s"'`<>)]+/g) ?? [];
        expect(urls.filter((url) => !INERT_URL.test(url))).toEqual([]);
      });

      it("frames the original at an opaque origin that cannot reach the app", () => {
        const page = read(path.join(ui, "index.html"));
        const frame = iframeAttributes(page);
        expect(frame.src).toBe("./original/source.html");
        expect(frame.sandbox.split(/\s+/).sort()).toEqual([
          "allow-pointer-lock",
          "allow-scripts",
        ]);
        // The wrapper itself loads only its own files.
        expect(page).not.toMatch(/(src|href)="https?:/i);
        expect(read(path.join(ui, "host.js"))).not.toMatch(
          /\bfetch\(|XMLHttpRequest|WebSocket/,
        );
      });

      it("shows and records every prompt as the author published it", () => {
        const record = read(path.join(dir, "original/PROMPT.md"));
        let at = 0;
        for (const round of meta.prompts) {
          const found = record.indexOf(round.prompt, at);
          expect(found, `round ${round.round}`).toBeGreaterThan(at);
          at = found;
          expect(record).toContain(round.heading);
          expect(record).toContain(round.duration);
        }
        expect(record).toContain(meta.totalTime);
        expect(record).toContain(meta.urls.details);
        const config = read(path.join(ui, "game-config.js"));
        const shown = JSON.parse(
          config.replace(/^export default /, "").replace(/;\s*$/, ""),
        );
        expect(shown.prompts.map((round) => round.prompt)).toEqual(
          meta.prompts.map((round) => round.prompt),
        );
      });

      it("credits the author in English and Chinese without claiming permission", () => {
        const readme = read(path.join(dir, "README.md"));
        const readmeZh = read(path.join(dir, "README.zh.md"));
        const notice = read(path.join(dir, "NOTICE.md"));
        for (const text of [readme, readmeZh, notice]) {
          expect(text).toContain(author);
          expect(text).toContain(meta.urls.details);
          expect(text).toContain(meta.urls.source);
          expect(text).not.toMatch(
            /author[’']s permission|permission (of|from) the author|经作者许可|作者授权/i,
          );
        }
        expect(readme).toContain(takedown.en);
        expect(readmeZh).toContain(takedown.zh);
        expect(notice).toContain(takedown.en);
        expect(notice).toContain(takedown.zh);
        // The About dialog shows both sentences as written.
        const host = read(path.join(ui, "host.js"));
        expect(host).toContain(JSON.stringify(takedown.en));
        expect(host).toContain(JSON.stringify(takedown.zh));
        expect(readme).toContain("not** covered by this package’s Apache-2.0");
        expect(readmeZh).toContain("**不**适用本包的 Apache-2.0 许可");
      });

      it("reproduces the Three.js licence the original bundles", () => {
        const notice = read(path.join(dir, "NOTICE.md"));
        const original = read(path.join(dir, originalRel(work)));
        if (work.three) {
          expect(original).toContain(work.three.copyright);
          expect(notice).toContain(work.three.copyright);
          expect(notice).toContain(
            "Permission is hereby granted, free of charge",
          );
        } else {
          expect(notice).not.toContain("Three.js");
        }
      });

      it("names no franchise outside the prompt record, and disclaims it for the shooters", () => {
        const shown = [
          "package.json",
          "ifaces.json",
          "icon.svg",
          "README.md",
          "README.zh.md",
          "NOTICE.md",
          `workbenches/${work.slug}/package.json`,
        ].map((file) => read(path.join(dir, file)));
        for (const text of shown)
          for (const name of FRANCHISES) expect(text).not.toContain(name);
        const notice = read(path.join(dir, "NOTICE.md"));
        expect(notice.includes("not affiliated with or endorsed by")).toBe(
          work.genre,
        );
        expect(notice.includes("均无关联")).toBe(work.genre);
      });

      it("installs as text: every workbench file is UTF-8", () => {
        // A PenguinHarness host installs a workbench's files as text and skips any other file.
        const decoder = new TextDecoder("utf-8", { fatal: true });
        for (const file of walk(wb))
          expect(
            () => decoder.decode(readFileSync(path.join(wb, file))),
            file,
          ).not.toThrow();
      });

      it("adds at most 64 KiB around the original", () => {
        const total = packedFiles(dir).reduce(
          (sum, file) => sum + statSync(path.join(dir, file)).size,
          0,
        );
        expect(total - meta.source.bytes).toBeLessThanOrEqual(64 * 1024);
      });

      it("is what the generator writes (no hand edits)", () => {
        for (const [rel, content] of render(work, meta, shared))
          expect(read(path.join(dir, rel)), rel).toBe(content);
      });
    });
  }
});
