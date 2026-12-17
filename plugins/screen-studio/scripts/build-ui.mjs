/**
 * Reproducible build entry for the Screen Studio workbench UI (`workbenches/screen_studio/ui/`).
 * Cleans previous hashed bundles under `ui/assets/`, runs Vite build, and preserves `ui/icon.svg`.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pluginRoot = fileURLToPath(new URL("../", import.meta.url));
const uiDir = path.join(pluginRoot, "workbenches", "screen_studio", "ui");
const assetsDir = path.join(uiDir, "assets");
const rootIcon = path.join(pluginRoot, "icon.svg");
const uiIcon = path.join(uiDir, "icon.svg");

await rm(assetsDir, { recursive: true, force: true });
await mkdir(uiDir, { recursive: true });

// Locate Vite CLI from local node_modules or parent workspace node_modules
const candidates = [
  path.join(pluginRoot, "node_modules", "vite", "bin", "vite.js"),
  path.join(pluginRoot, "..", "..", "node_modules", "vite", "bin", "vite.js"),
];
const viteBin = candidates.find((p) => existsSync(p));

if (viteBin) {
  execFileSync(process.execPath, [viteBin, "build"], {
    cwd: pluginRoot,
    stdio: "inherit",
  });
} else {
  execFileSync("npx", ["vite", "build"], {
    cwd: pluginRoot,
    stdio: "inherit",
  });
}

if (existsSync(rootIcon)) {
  await copyFile(rootIcon, uiIcon);
}
