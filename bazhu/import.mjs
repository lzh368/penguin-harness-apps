// Copies each work's downloaded original and metadata into its plugin, unchanged.
//
//   node bazhu/import.mjs <downloads>
//
// <downloads>/<kind>-<id>/ holds `source.html` (the site's `source.bin`, byte for byte) and
// `meta.json` (the details page's facts and prompts, plus the source's sha256 and length). Run it
// again if the author revises a work, then run `node bazhu/build.mjs`.
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { originalRel, pluginDir } from "./build.mjs";
import { works } from "./works.mjs";

const [downloads] = process.argv.slice(2);
if (!downloads) {
  console.error("usage: node bazhu/import.mjs <downloads>");
  process.exit(2);
}
for (const work of works) {
  const from = path.join(path.resolve(downloads), `${work.kind}-${work.id}`);
  const meta = JSON.parse(await readFile(path.join(from, "meta.json"), "utf8"));
  if (meta.kind !== work.kind || meta.id !== work.id)
    throw new Error(`${from}/meta.json describes ${meta.kind}/${meta.id}`);
  const bytes = await readFile(path.join(from, "source.html"));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (sha256 !== meta.source.sha256 || bytes.length !== meta.source.bytes)
    throw new Error(`${from}/source.html does not match its meta.json`);
  const original = path.join(pluginDir(work), originalRel(work));
  await mkdir(path.dirname(original), { recursive: true });
  await mkdir(path.join(pluginDir(work), "original"), { recursive: true });
  await copyFile(path.join(from, "source.html"), original);
  await copyFile(
    path.join(from, "meta.json"),
    path.join(pluginDir(work), "original/meta.json"),
  );
  console.log(`${work.slug}: ${meta.title}`);
}
