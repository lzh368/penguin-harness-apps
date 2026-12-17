/** Install the shared desk sources beside each standalone workbench before it is packed, and the
 * Design Style Library's Skills beside its workbench. */
import { copyFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const shared = new URL("./", import.meta.url);
const deskApps = [
  "action-minutes",
  "daily-draw",
  "fridge-keeper",
  "party-charades",
  "tabletop-desk",
];
for (const slug of deskApps) {
  const target = new URL(`../../plugins/${slug}/workbenches/${slug}/`, shared);
  for (const file of ["desk-kit.ts", "ui/desk-kit.js", "ui/desk-kit.css"]) {
    await copyFile(
      new URL(file.split("/").at(-1), shared),
      new URL(file, target),
    );
  }
}

// The Design Style Library carries its Skills inside its workbench, binary files as base64 text.
const { encodeStyles } = await import("../design-styles-encode.mjs");
const designStyles = new URL("../../plugins/design-styles/", shared);
await encodeStyles(
  fileURLToPath(new URL("skills/", designStyles)),
  fileURLToPath(new URL("workbenches/design-styles/styles/", designStyles)),
);
