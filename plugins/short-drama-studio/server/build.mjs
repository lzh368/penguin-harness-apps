import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { build } from "esbuild";
import { listSupportedModels } from "@prismshadow/mmsp";
import { routedClientType } from "@prismshadow/mmsp/credentials";

const dir = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(import.meta.url);
const sdk = dirname(
  dirname(fileURLToPath(import.meta.resolve("@prismshadow/penguin-core"))),
);
execFileSync(
  process.execPath,
  [require.resolve("typescript/bin/tsc"), "-p", "server/tsconfig.json"],
  { cwd: dir, stdio: "inherit" },
);
execFileSync(
  process.execPath,
  [
    join(sdk, "bin/gen-ifaces.mjs"),
    "--project",
    "server/tsconfig.json",
    "--out",
    "ifaces.json",
  ],
  { cwd: dir, stdio: "inherit" },
);

// Ship the small media slice of the same MMSP catalog as our supported host version.
const catalog = listSupportedModels()
  .filter((row) =>
    row.output_modalities.some((m) => m === "Video" || m === "Image"),
  )
  .map((row) => ({
    model: row.model,
    client: routedClientType(row.model, row.client),
    input: row.input_modalities,
    output: row.output_modalities,
  }));
await build({
  absWorkingDir: dir,
  entryPoints: ["server/index.ts"],
  outfile: "dist/index.js",
  platform: "node",
  target: "node24",
  format: "esm",
  bundle: true,
  keepNames: true,
  preserveSymlinks: true,
  define: { MEDIA_CATALOG: JSON.stringify(catalog) },
});
