import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { readRelease } from "./release-tag.mjs";

const CHANGELOG = `# Changelog

## [Unreleased]

Unreleased prose.

### @penguinharness/penguin-hut 0.1.0

A new Penguin Hut app.

### @penguinharness/use-github 0.1.0

A new GitHub app.

## [2026.12.14]

### @penguinharness/use-keenable 0.2.22

Keenable Search moves here.

This release also attaches six first tarballs.

## [2026.11.23-rc.10]

### @penguinharness/penguin-snowboard 0.2.0-rc.1

Charge a jump.
`;

const roots = [];
afterEach(() => {
  for (const root of roots.splice(0))
    rmSync(root, { recursive: true, force: true });
});

/** A checkout with this CHANGELOG and the given plugin versions. */
function checkout(versions) {
  const root = mkdtempSync(path.join(tmpdir(), "release-tag-"));
  roots.push(root);
  writeFileSync(path.join(root, "CHANGELOG.md"), CHANGELOG);
  for (const [slug, version] of Object.entries(versions)) {
    mkdirSync(path.join(root, "plugins", slug), { recursive: true });
    writeFileSync(
      path.join(root, "plugins", slug, "package.json"),
      JSON.stringify({ name: `@penguinharness/${slug}`, version }),
    );
  }
  return root;
}

describe("a date tag", () => {
  it("releases every plugin with the date's whole section as notes", () => {
    const release = readRelease(checkout({}), "v2026.12.14");
    expect(release.kind).toBe("date");
    expect(release.slug).toBeUndefined();
    expect(release.notes).toBe(
      "### @penguinharness/use-keenable 0.2.22\n\nKeenable Search moves here.\n\nThis release also attaches six first tarballs.",
    );
  });

  it("reads a release candidate's section", () => {
    const release = readRelease(checkout({}), "v2026.11.23-rc.10");
    expect(release.notes).toContain("Charge a jump.");
  });

  it("refuses a date without a section", () => {
    expect(() => readRelease(checkout({}), "v2026.12.15")).toThrow(
      'no "## [2026.12.15]" section',
    );
  });
});

describe("a plugin tag", () => {
  it("releases that plugin with only its own section as notes", () => {
    const release = readRelease(
      checkout({ "penguin-hut": "0.1.0" }),
      "penguin-hut-v0.1.0",
    );
    expect(release).toMatchObject({
      kind: "plugin",
      slug: "penguin-hut",
      version: "0.1.0",
      prerelease: false,
      notes: "A new Penguin Hut app.",
    });
  });

  it("finds the section under a dated release too", () => {
    const release = readRelease(
      checkout({ "use-keenable": "0.2.22" }),
      "use-keenable-v0.2.22",
    );
    expect(release.notes).toBe(
      "Keenable Search moves here.\n\nThis release also attaches six first tarballs.",
    );
  });

  it("marks a prerelease version as a prerelease", () => {
    const release = readRelease(
      checkout({ "penguin-snowboard": "0.2.0-rc.1" }),
      "penguin-snowboard-v0.2.0-rc.1",
    );
    expect(release).toMatchObject({
      slug: "penguin-snowboard",
      version: "0.2.0-rc.1",
      prerelease: true,
    });
  });

  it("refuses a version the plugin does not carry", () => {
    expect(() =>
      readRelease(checkout({ "penguin-hut": "0.1.1" }), "penguin-hut-v0.1.0"),
    ).toThrow("plugins/penguin-hut is 0.1.1");
  });

  it("refuses an unknown plugin", () => {
    expect(() => readRelease(checkout({}), "penguin-hut-v0.1.0")).toThrow(
      "no package.json",
    );
  });

  it("refuses a plugin version without its own section", () => {
    expect(() =>
      readRelease(
        checkout({ "design-styles": "0.1.0" }),
        "design-styles-v0.1.0",
      ),
    ).toThrow('no "### @penguinharness/design-styles 0.1.0" section');
  });
});

it("refuses a tag of neither form", () => {
  for (const tag of ["v1.0.0-screen-studio", "2026.12.14", "penguin-hut-0.1.0"])
    expect(() => readRelease(checkout({}), tag)).toThrow(
      "is not a release tag",
    );
});
