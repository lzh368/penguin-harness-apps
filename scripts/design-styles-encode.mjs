/**
 * Writes the Design Style Library's Skills beside its workbench, where its handler copies them
 * from: `plugins/design-styles/skills/<name>/` → `workbenches/design-styles/styles/<name>/`.
 *
 * PenguinHarness installs a workbench from a plugin as text and leaves out any file that is not
 * valid UTF-8, so a binary file (the style's preview.webp) is written as `<file>.b64`, its base64
 * text, which the handler decodes when it copies the Skill onto an Agent. Text files are copied
 * byte for byte. The output folder is replaced whole, so a removed file does not linger.
 */
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const strictUtf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

function isText(bytes) {
  try {
    strictUtf8.decode(bytes);
    return true;
  } catch {
    return false;
  }
}

async function copyTree(from, to) {
  await mkdir(to, { recursive: true });
  const entries = await readdir(from, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const source = path.join(from, entry.name);
    if (entry.isDirectory()) {
      await copyTree(source, path.join(to, entry.name));
    } else if (entry.isFile()) {
      const bytes = await readFile(source);
      if (isText(bytes)) await writeFile(path.join(to, entry.name), bytes);
      else
        await writeFile(
          path.join(to, `${entry.name}.b64`),
          bytes.toString("base64") + "\n",
        );
    } else {
      throw new Error(`${source}: only files and folders can be shipped`);
    }
  }
}

/** Replaces `to` with an encoded copy of every Skill folder under `from`. */
export async function encodeStyles(from, to) {
  await rm(to, { recursive: true, force: true });
  await mkdir(to, { recursive: true });
  const names = (await readdir(from, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const name of names)
    await copyTree(path.join(from, name), path.join(to, name));
  return names;
}
