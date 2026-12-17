import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { encodeStyles } from "./design-styles-encode.mjs";

const roots = [];
afterEach(async () => {
  for (const root of roots.splice(0))
    await rm(root, { recursive: true, force: true });
});

describe("encoding the Design Style Library's Skills for its workbench", () => {
  it("copies text byte for byte and writes binary files as base64 text", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "design-styles-encode-"));
    roots.push(root);
    const from = path.join(root, "skills");
    const to = path.join(root, "styles");
    await mkdir(path.join(from, "ui-style-a", "assets"), { recursive: true });
    await writeFile(
      path.join(from, "ui-style-a", "SKILL.md"),
      "﻿---\nname: a\n---\n",
    );
    const binary = Buffer.from([
      0x52, 0x49, 0x46, 0x46, 0xff, 0xfe, 0x00, 0x81,
    ]);
    await writeFile(
      path.join(from, "ui-style-a", "assets", "preview.webp"),
      binary,
    );
    await mkdir(to, { recursive: true });
    await writeFile(path.join(to, "stale.txt"), "left over");

    expect(await encodeStyles(from, to)).toEqual(["ui-style-a"]);
    expect(await readdir(to)).toEqual(["ui-style-a"]);
    expect(await readFile(path.join(to, "ui-style-a", "SKILL.md"))).toEqual(
      await readFile(path.join(from, "ui-style-a", "SKILL.md")),
    );
    const encoded = await readFile(
      path.join(to, "ui-style-a", "assets", "preview.webp.b64"),
      "utf8",
    );
    expect(Buffer.from(encoded, "base64")).toEqual(binary);
  });
});
