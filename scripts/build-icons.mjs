// Run from the repository root with node scripts/build-icons.mjs.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { appIcon } from "./app-art.mjs";

for (const slug of readdirSync("plugins")) {
  const dir = join("plugins", slug);
  const manifest = JSON.parse(readFileSync(join(dir, "ifaces.json"), "utf8"));
  for (const module of Object.values(manifest.modules)) {
    const contributions = module.contributes;
    const card = contributions?.["PluginLibraryModule.cards"]?.[0];
    if (!card?.colorIcon) continue;
    const square = appIcon(slug);
    const rounded = appIcon(slug, true);
    writeFileSync(join(dir, card.colorIcon), square);
    if (card.icon === "mark.svg") writeFileSync(join(dir, "icon.svg"), rounded);
    for (const { path } of contributions["PluginLibraryModule.workbenches"] ??
      []) {
      const wb = join(dir, path);
      const app = JSON.parse(readFileSync(join(wb, "package.json"), "utf8"))
        .penguin.appCenter;
      if (!app?.colorIcon) continue;
      writeFileSync(join(wb, app.colorIcon), square);
      if (app.icon === "ui/mark.svg")
        writeFileSync(
          join(wb, "ui", slug === "inklens" ? "logo.svg" : "icon.svg"),
          rounded,
        );
    }
  }
}
