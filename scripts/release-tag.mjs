/** What a release tag releases, and its notes from CHANGELOG.md.
 *
 * `vYYYY.MM.DD` (or `vYYYY.MM.DD-rc.N`) releases every plugin; its notes are the
 * `## [YYYY.MM.DD]` section. `<slug>-v<version>` releases one plugin at the version its
 * package.json carries; its notes are that plugin's `### @penguinharness/<slug> <version>`
 * section, wherever it sits in the file.
 *
 *   node scripts/release-tag.mjs <tag> <notes file>
 * writes the notes and prints `RELEASE_PLUGIN=…` and `RELEASE_VERSION=…` lines for
 * $GITHUB_ENV (both empty for a date tag). It exits non-zero with a reason when the tag is
 * malformed, names an unknown plugin or another version, or has no notes. */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DATE_TAG = /^v(\d{4}\.\d{2}\.\d{2}(?:-rc\.[1-9]\d*)?)$/;
const PLUGIN_TAG =
  /^([a-z0-9][a-z0-9-]*)-v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;

/** The release a tag names: every plugin under a date, or one plugin at a version. */
export function parseReleaseTag(tag) {
  const date = DATE_TAG.exec(tag);
  if (date) return { kind: "date", heading: `## [${date[1]}]` };
  const plugin = PLUGIN_TAG.exec(tag);
  if (plugin) {
    const [, slug, version] = plugin;
    return {
      kind: "plugin",
      slug,
      version,
      prerelease: version.includes("-"),
      heading: `### @penguinharness/${slug} ${version}`,
    };
  }
  throw new Error(
    `${tag} is not a release tag: use vYYYY.MM.DD, vYYYY.MM.DD-rc.N or <plugin>-v<version>.`,
  );
}

/** The body under a heading, up to the next heading of the same or a higher level. */
export function sectionUnder(changelog, heading) {
  const level = heading.indexOf(" ");
  const lines = changelog.split("\n");
  const start = lines.indexOf(heading);
  if (start < 0) return "";
  const body = [];
  for (const line of lines.slice(start + 1)) {
    const hashes = /^(#+) /.exec(line)?.[1].length;
    if (hashes !== undefined && hashes <= level) break;
    body.push(line);
  }
  return body.join("\n").trim();
}

/** Checks a tag against the checkout and returns its release with the notes. */
export function readRelease(root, tag) {
  const release = parseReleaseTag(tag);
  if (release.kind === "plugin") {
    let pkg;
    try {
      pkg = JSON.parse(
        readFileSync(
          path.join(root, "plugins", release.slug, "package.json"),
          "utf8",
        ),
      );
    } catch {
      throw new Error(
        `${tag} names plugins/${release.slug}, which has no package.json.`,
      );
    }
    if (pkg.version !== release.version)
      throw new Error(
        `${tag} names version ${release.version}, but plugins/${release.slug} is ${pkg.version}.`,
      );
  }
  const notes = sectionUnder(
    readFileSync(path.join(root, "CHANGELOG.md"), "utf8"),
    release.heading,
  );
  if (!notes)
    throw new Error(
      `CHANGELOG.md has no "${release.heading}" section with notes for ${tag}.`,
    );
  return { ...release, notes };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [tag, out] = process.argv.slice(2);
  const root = fileURLToPath(new URL("../", import.meta.url));
  try {
    const release = readRelease(root, tag);
    writeFileSync(out, release.notes + "\n");
    console.log(`RELEASE_PLUGIN=${release.slug ?? ""}`);
    console.log(`RELEASE_VERSION=${release.version ?? ""}`);
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exit(1);
  }
}
