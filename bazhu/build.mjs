// Materialises one plugin per 粑猪游戏厅 work under plugins/<slug>/ from the catalog (works.mjs),
// the shared wrapper (shared/) and each plugin's own original/meta.json.
//
// The generator never writes the author's file, workbenches/<slug>/ui/original/source.html: it
// only checks that file against the digest and length meta.json recorded at download. Everything
// else under plugins/<slug>/ is its output and is committed; edit the catalog or shared/ and run
// `node bazhu/build.mjs` again rather than editing a plugin by hand.
import { appIcon } from "../scripts/app-art.mjs";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { author, issues, works } from "./works.mjs";

export const root = fileURLToPath(new URL("../", import.meta.url));
const repo = "https://github.com/Prism-Shadow/penguin-harness-apps";

export const pluginDir = (work) => path.join(root, "plugins", work.slug);
/** Where the author's file lives, relative to the plugin directory. */
export const originalRel = (work) =>
  `workbenches/${work.slug}/ui/original/source.html`;

const MIT = (copyright) => `The MIT License

${copyright}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.`;

/** The takedown sentences, verbatim in every plugin of the collection. */
export const takedown = {
  en: `If the original author or a rights holder objects, open an issue at ${issues} or contact us, and this plugin will be removed.`,
  zh: "如原作者或权利人认为侵权，请提交 issue 或联系我们，我们会删除本插件。",
};

/** The site's durations ("31 分钟 58 秒") in English. */
export function englishDuration(value) {
  const units = { 小时: "h", 分钟: "min", 秒: "s" };
  const parts = [...value.matchAll(/(\d+)\s*(小时|分钟|秒)/g)];
  return parts.length === 0
    ? value
    : parts.map(([, n, unit]) => `${n} ${units[unit]}`).join(" ");
}

/** The site's round headings ("第 1 轮 · 初始提示词") in English. */
export function englishHeading(value) {
  const match = /^第\s*(\d+)\s*轮(?:\s*·\s*(.*))?$/.exec(value);
  if (!match) return value;
  const [, round, rest] = match;
  const kind = rest === "初始提示词" ? "initial prompt" : rest;
  return kind ? `Round ${round} · ${kind}` : `Round ${round}`;
}

const betaEn = { 灰测: "gray-release test" };

/** A fence longer than any run of backticks in the text, so the prompt is quoted as written. */
function fence(text) {
  const longest = Math.max(
    2,
    ...[...text.matchAll(/`+/g)].map((m) => m[0].length),
  );
  return "`".repeat(longest + 1);
}

const json = (value) => JSON.stringify(value, null, 2) + "\n";

function moduleName(slug) {
  return (
    slug
      .split("-")
      .map((part) => part[0].toUpperCase() + part.slice(1))
      .join("") + "Plugin"
  );
}

function notices(work, meta) {
  const rounds = meta.rounds;
  const model = `${meta.model} ${meta.modelBetaLabel}`.trim();
  const beta = meta.modelBetaLabel
    ? `${betaEn[meta.modelBetaLabel] ?? meta.modelBetaLabel}; `
    : "";
  const file = originalRel(work);
  const en = [
    `**${meta.title}** was made by **${author}** with **${meta.model}** (${beta}reasoning effort ${meta.reasoningEffort}; ${rounds} ${rounds === 1 ? "round" : "rounds"}; ${englishDuration(meta.totalTime)}) and first published on 粑猪游戏厅 (play.gros-michel.com) on ${meta.firstIngest.display}: ${meta.urls.details} · original HTML: ${meta.urls.source}.`,
    `\`${file}\` is the author’s file, byte for byte (sha256 \`${meta.source.sha256}\`). Its prompt is in [original/PROMPT.md](original/PROMPT.md). The work is redistributed here with credit to its author. The site publishes no licence for it, so it is **not** covered by this package’s Apache-2.0 licence, which applies only to the PenguinHarness workbench wrapper.`,
  ];
  const zh = [
    `**${meta.title}** 由 **${author}** 使用 **${model}**（推理强度 ${meta.reasoningEffort}，共 ${rounds} 轮，总耗时 ${meta.totalTime}）创作，于 ${meta.firstIngest.display} 首次发布在粑猪游戏厅（play.gros-michel.com）：${meta.urls.details} · 原始 HTML：${meta.urls.source}。`,
    `\`${file}\` 为原作者文件，逐字节保留（sha256 \`${meta.source.sha256}\`），提示词见 [original/PROMPT.md](original/PROMPT.md)。本作品注明作者后再分发。原站未发布任何许可，因此本文件**不**适用本包的 Apache-2.0 许可；该许可仅涵盖 PenguinHarness 工作台外壳。`,
  ];
  if (work.three) {
    en.push(
      `The file bundles Three.js r${work.three.revision} (MIT, ${work.three.copyright}). Its licence text is inside the file and reproduced in [NOTICE.md](NOTICE.md).`,
    );
    zh.push(
      `文件内含 Three.js r${work.three.revision}（MIT 许可，${work.three.copyright}），许可全文见文件内及 [NOTICE.md](NOTICE.md)。`,
    );
  }
  if (work.genre) {
    en.push(
      "This is an original game. It is not affiliated with or endorsed by the makers of any game named in the author’s prompt; any resemblance is limited to the genre that prompt names.",
    );
    zh.push(
      "本作为原创游戏，与作者提示词中提到的任何游戏及其厂商均无关联，也未获其认可；相似之处仅限于提示词所指的游戏类型。",
    );
  }
  en.push(takedown.en);
  zh.push(`${takedown.zh}\n提交地址：${issues}`);
  return {
    en: "## Original work and licence\n\n" + en.join("\n\n") + "\n",
    zh: "## 原作与授权\n\n" + zh.join("\n\n") + "\n",
  };
}

function promptRecord(work, meta) {
  const rows = [
    ["Author", author],
    ["Model", `${meta.model} ${meta.modelBetaLabel}`.trim()],
    ["Reasoning effort", meta.reasoningEffort],
    ["Rounds", String(meta.rounds)],
    ["Total time", meta.totalTime],
    ["First published", meta.firstIngest.display],
    ["Details page", meta.urls.details],
    [
      "Original HTML",
      `${meta.urls.source} (downloaded as \`${meta.downloadFilename}\`)`,
    ],
    ["SHA-256", `\`${meta.source.sha256}\``],
  ];
  const rounds = meta.prompts.map((round) => {
    const marks = fence(round.prompt);
    return `## ${round.heading}\n\nDuration: ${round.duration}\n\n${marks}text\n${round.prompt}\n${marks}\n`;
  });
  return [
    `# ${meta.title}: prompt`,
    `The prompts that produced this work, as published on 粑猪游戏厅 at ${meta.urls.details}. Each round is reproduced verbatim, and the values below are the site’s own. The author’s file is [${originalRel(work)}](../${originalRel(work)}).`,
    "| Field | Value |\n| --- | --- |\n" +
      rows.map(([k, v]) => `| ${k} | ${v} |`).join("\n"),
    ...rounds,
  ].join("\n\n");
}

/**
 * Every file the generator owns for one work, keyed by its path under plugins/<slug>/.
 * `shared` holds the wrapper sources (index.html, host.js, host.css, index.ts) and the
 * repository's LICENSE.
 */
export function render(work, meta, shared) {
  const { slug, name, zh, description, descriptionZh } = work;
  const fullName = "@penguinharness/" + slug;
  const key = work.kind === "games" ? "game" : "animation";
  const files = new Map();

  files.set(
    "package.json",
    json({
      name: fullName,
      version: work.version,
      type: "module",
      description,
      license: "SEE LICENSE IN NOTICE.md",
      author: "Prism-Shadow",
      contributors: [{ name: author, url: meta.urls.details }],
      repository: {
        type: "git",
        url: "git+" + repo + ".git",
        directory: "plugins/" + slug,
      },
      files: [
        "icon.svg",
        "color-icon.svg",
        "mark.svg",
        "ifaces.json",
        "workbenches",
        "original",
        "LICENSE",
        "NOTICE.md",
        "README.md",
        "README.zh.md",
      ],
      keywords: ["penguin-plugin", "workbench", key],
    }),
  );

  const module = moduleName(slug);
  const signature = fullName + "#" + module;
  const ifaces = { [signature]: { name: module, methods: {}, slots: {} } };
  files.set(
    "ifaces.json",
    json({
      hash: createHash("sha256").update(JSON.stringify(ifaces)).digest("hex"),
      ifaces,
      types: {},
      modules: {
        [module]: {
          name: module,
          kind: "component",
          requires: {},
          provides: { [module]: signature },
          contributes: {
            "PluginLibraryModule.cards": [
              {
                id: slug + ".card",
                title: name,
                titleZh: zh,
                shortDescription: description,
                shortDescriptionZh: descriptionZh,
                descriptionZh,
                category: "entertainment",
                icon: "mark.svg",
                colorIcon: "color-icon.svg",
                preinstall: false,
              },
            ],
            "PluginLibraryModule.workbenches": [
              {
                id: slug + ".workbench." + slug,
                name: slug,
                path: "workbenches/" + slug,
              },
            ],
          },
          children: [],
        },
      },
      plugin: { modules: [module], replaces: [] },
    }),
  );

  const wb = `workbenches/${slug}`;
  files.set(
    `${wb}/package.json`,
    json({
      name: slug + "-workbench",
      version: work.version,
      type: "module",
      penguin: {
        version: work.workbenchVersion,
        appCenter: {
          show: true,
          title: name,
          titleZh: zh,
          icon: "ui/mark.svg",
          colorIcon: "ui/color-icon.svg",
        },
        modules: [
          {
            name: "Workbench",
            provides: { main: "@prismshadow/penguin-server#WorkbenchMain" },
            contributes: {
              "WebModule.sessionTabs": [
                {
                  id: `${slug}.${key}`,
                  key,
                  title: name,
                  titleZh: zh,
                  renderer: {
                    iframe: {
                      src: "ui/index.html",
                      ...(work.pointerLock ? { pointerLock: true } : {}),
                    },
                  },
                },
              ],
            },
          },
        ],
      },
    }),
  );
  files.set(`${wb}/index.ts`, shared.ts);
  files.set(`${wb}/ui/host.js`, shared.host);
  files.set(`${wb}/ui/host.css`, shared.css);
  files.set(`${wb}/ui/index.html`, shared.index.replaceAll("{{name}}", name));
  files.set(
    `${wb}/ui/game-config.js`,
    "export default " +
      JSON.stringify(
        {
          slug,
          kind: work.kind,
          name,
          zh,
          language: work.language,
          titleOriginal: meta.title,
          model: meta.model,
          modelBeta: meta.modelBetaLabel,
          effort: meta.reasoningEffort,
          rounds: meta.rounds,
          totalTime: meta.totalTime,
          totalTimeEn: englishDuration(meta.totalTime),
          firstIngest: meta.firstIngest.display,
          prompts: meta.prompts.map((round) => ({
            round: round.round,
            heading: round.heading,
            headingEn: englishHeading(round.heading),
            duration: round.duration,
            durationEn: englishDuration(round.duration),
            prompt: round.prompt,
          })),
          urls: { details: meta.urls.details, source: meta.urls.source },
          genre: work.genre,
          three: work.three ? { revision: work.three.revision } : null,
          controls: work.controls,
          controlsZh: work.controlsZh,
        },
        null,
        2,
      ) +
      ";\n",
  );
  const icon = appIcon(slug, true);
  files.set("icon.svg", icon);
  files.set(`${wb}/ui/icon.svg`, icon);
  const colorIcon = appIcon(slug);
  files.set("color-icon.svg", colorIcon);
  files.set(`${wb}/ui/color-icon.svg`, colorIcon);
  const mark =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    work.mark +
    "</svg>\n";
  files.set("mark.svg", mark);
  files.set(`${wb}/ui/mark.svg`, mark);
  files.set("LICENSE", shared.licence);

  const notice = notices(work, meta);
  const language = {
    en: work.language === "zh" ? "Chinese" : "English",
    zh: work.language === "zh" ? "中文" : "英文",
  };
  const scoresEn =
    work.kind === "games"
      ? " Best scores and settings are not kept between visits."
      : "";
  const scoresZh = work.kind === "games" ? "最高分和设置不会跨次保留。" : "";
  files.set(
    "README.md",
    `# ${name}

${description}

Open **${name}** in your Agent’s App Center. ${work.controls}

The workbench runs the author’s single HTML file, unchanged and offline. The work’s own interface is in ${language.en}; the bar above it follows the app’s language. **Prompt** shows the prompt that produced it, and **About** its credit and licence.${scoresEn}

${notice.en}
[中文](README.zh.md) · [Notice](NOTICE.md) · [Collection](../../bazhu/README.md)
`,
  );
  files.set(
    "README.zh.md",
    `# ${zh}

${descriptionZh}

从智能体的应用中心打开「${zh}」。${work.controlsZh}

工作台离线运行原作者的单个 HTML 文件，未作改动。作品自身的界面为${language.zh}，上方工具栏随应用语言切换。「提示词」显示生成本作品的提示词，「关于原作」显示署名与授权。${scoresZh}

${notice.zh}
[English](README.md) · [声明](NOTICE.md) · [合集](../../bazhu/README.md)
`,
  );
  files.set(
    "NOTICE.md",
    [
      `# ${name} · ${zh}: notice`,
      notice.en.trimEnd(),
      notice.zh.trimEnd(),
      "## Licences in this package\n\n" +
        `- \`${originalRel(work)}\` and the prompts quoted in \`original/PROMPT.md\`: the author’s work, redistributed with credit as described above. No licence is granted for them here.\n` +
        "- Everything else, the PenguinHarness workbench wrapper: Apache-2.0, see [LICENSE](LICENSE).",
      ...(work.three
        ? [
            `## Three.js r${work.three.revision}\n\nBundled inside the author’s file.\n\n\`\`\`text\n${MIT(work.three.copyright)}\n\`\`\``,
          ]
        : []),
    ].join("\n\n") + "\n",
  );
  files.set("original/PROMPT.md", promptRecord(work, meta));
  return files;
}

export async function readShared() {
  const shared = path.join(root, "bazhu/shared");
  const read = (file) => readFile(file, "utf8");
  return {
    index: await read(path.join(shared, "index.html")),
    host: await read(path.join(shared, "host.js")),
    css: await read(path.join(shared, "host.css")),
    ts: await read(path.join(shared, "index.ts")),
    licence: await read(path.join(root, "LICENSE")),
  };
}

export async function readMeta(work) {
  return JSON.parse(
    await readFile(path.join(pluginDir(work), "original/meta.json"), "utf8"),
  );
}

/** Throws unless the author's file is the one meta.json recorded at download. */
export async function checkOriginal(work, meta) {
  const bytes = await readFile(path.join(pluginDir(work), originalRel(work)));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (sha256 !== meta.source.sha256 || bytes.length !== meta.source.bytes)
    throw new Error(
      `${work.slug}: ${originalRel(work)} is not the downloaded original ` +
        `(sha256 ${sha256}, ${bytes.length} bytes; meta.json has ${meta.source.sha256}, ${meta.source.bytes} bytes)`,
    );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const shared = await readShared();
  for (const work of works) {
    const meta = await readMeta(work);
    await checkOriginal(work, meta);
    for (const [rel, content] of render(work, meta, shared)) {
      const file = path.join(pluginDir(work), rel);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, content);
    }
    console.log(`${work.slug}: written`);
  }
}
