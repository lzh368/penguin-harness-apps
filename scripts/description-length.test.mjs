/**
 * No plugin's description is a wall of text.
 *
 * PenguinHarness shows a plugin's full description on its detail page: `description` in its
 * package.json in English, its plugin library card's `descriptionZh` (ifaces.json) in Chinese. The
 * Plugins page shows the card's `shortDescription` / `shortDescriptionZh`. Each is held to the cap
 * PenguinHarness holds its own copy to (packages/web/test/copy-length.test.ts there): 300
 * characters, a CJK character counting as 2.5, so a paragraph lands on the same side of the line
 * in both languages.
 *
 * A description on PRECISE may stay longer, because the behaviour it explains is precise (what a
 * plugin may touch, what has to be turned on first). Every one on the list must still be over the
 * cap, so the list cannot rot.
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../", import.meta.url));

/** The most a description may weigh, in English characters. */
const CAP = 300;

/** What one CJK character (or full-width punctuation mark) weighs against an English one. */
const CJK_WEIGHT = 2.5;

const CJK = /[　-〿㐀-鿿豈-﫿＀-￯]/u;

/** The card fields a person reads: the Chinese full description and both short ones. */
const CARD_FIELDS = ["descriptionZh", "shortDescription", "shortDescriptionZh"];

/**
 * Descriptions allowed past the cap, as `<plugin>.<field>`, each with the precise behaviour that
 * makes it long. Empty for now.
 */
const PRECISE = new Set([]);

function weigh(text) {
  let weight = 0;
  for (const ch of text) weight += CJK.test(ch) ? CJK_WEIGHT : 1;
  return weight;
}

/** Every description a plugin shows, from its package.json and its ifaces.json cards. */
function descriptionsOf(plugin, pkg, ifaces) {
  const found = [];
  if (typeof pkg.description === "string") {
    found.push({
      plugin,
      field: "description",
      weight: weigh(pkg.description),
    });
  }
  for (const module of Object.values(ifaces?.modules ?? {})) {
    for (const card of module.contributes?.["PluginLibraryModule.cards"] ??
      []) {
      for (const field of CARD_FIELDS) {
        if (typeof card[field] === "string") {
          found.push({ plugin, field, weight: weigh(card[field]) });
        }
      }
    }
  }
  return found;
}

const keyOf = (d) => `${d.plugin}.${d.field}`;

/** The descriptions over the cap and not on PRECISE, as the failure lists them. */
function walls(descriptions) {
  return descriptions
    .filter((d) => d.weight > CAP && !PRECISE.has(keyOf(d)))
    .map((d) => `${keyOf(d)}: ${Math.round(d.weight)} > ${CAP}`);
}

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

const PLUGINS = readdirSync(path.join(root, "plugins"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((name) =>
    existsSync(path.join(root, "plugins", name, "package.json")),
  )
  .sort();

const DESCRIPTIONS = PLUGINS.flatMap((plugin) => {
  const dir = path.join(root, "plugins", plugin);
  const ifaces = path.join(dir, "ifaces.json");
  return descriptionsOf(
    plugin,
    readJson(path.join(dir, "package.json")),
    existsSync(ifaces) ? readJson(ifaces) : undefined,
  );
});

describe("plugin description length", () => {
  it("reads every plugin's package description and its card's descriptions", () => {
    expect(PLUGINS.length).toBeGreaterThan(10);
    for (const plugin of PLUGINS) {
      const fields = new Set(
        DESCRIPTIONS.filter((d) => d.plugin === plugin).map((d) => d.field),
      );
      expect(fields, plugin).toContain("description");
      expect(fields, plugin).toContain("shortDescription");
    }
  });

  it("keeps every description under the cap, unless the behaviour it explains is precise", () => {
    expect(
      walls(DESCRIPTIONS),
      "Say what the plugin does in a sentence or two, move the rest into its README, and " +
        "change package.json `description` and the card's `descriptionZh` together. Only " +
        "precise behaviour goes on PRECISE, with its reason.",
    ).toEqual([]);
  });

  it("keeps the precise list real (guards it against rot)", () => {
    const over = new Set(DESCRIPTIONS.filter((d) => d.weight > CAP).map(keyOf));
    for (const key of PRECISE) {
      expect(over, `${key} is no longer over the cap`).toContain(key);
    }
  });

  it("reports an over-long description in either language, and only that one", () => {
    const found = descriptionsOf(
      "probe",
      { description: "y".repeat(301) },
      {
        modules: {
          Probe: {
            contributes: {
              "PluginLibraryModule.cards": [
                {
                  descriptionZh: "说明".repeat(61), // 122 CJK characters: 305
                  shortDescription: "x".repeat(300),
                  shortDescriptionZh: "短",
                },
              ],
            },
          },
        },
      },
    );
    expect(found.map(keyOf)).toEqual([
      "probe.description",
      "probe.descriptionZh",
      "probe.shortDescription",
      "probe.shortDescriptionZh",
    ]);
    expect(walls(found)).toEqual([
      `probe.description: 301 > ${CAP}`,
      `probe.descriptionZh: ${122 * CJK_WEIGHT} > ${CAP}`,
    ]);
  });
});
