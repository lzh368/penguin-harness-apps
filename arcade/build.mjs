// Materialize independent resource-only plugin packages; tarballs need no runtime dependencies.
import { fileURLToPath } from "node:url";
import path from "node:path";
import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import { appIcon } from "../scripts/app-art.mjs";
import { createHash } from "node:crypto";
import { buildOriginal } from "./original.mjs";
import { execFileSync } from "node:child_process";
import { adaptAudio } from "./audio/adapt-audio.mjs";
import { games } from "./games.mjs";
const root = fileURLToPath(new URL("../", import.meta.url)),
  common = path.join(root, "arcade/shared");
const json = async (file, value) =>
  writeFile(file, JSON.stringify(value, null, 2) + "\n");
const transport = path.join(root, "arcade/transport");
const repo = "https://github.com/Prism-Shadow/penguin-harness-apps";
const upstream =
  "https://github.com/riba2534/claude-opus-5-5-demo/tree/54adc1fb64155f9dd7c1c90ecae7b8185ac540b8";
for (const game of games) {
  const { id, name, zh, description, descriptionZh } = game,
    // The App Center, tab and card title: the work's name and what it is.
    title = game.title ?? name,
    titleZh = game.titleZh ?? zh,
    pkg = path.join(root, "plugins", id),
    wb = path.join(pkg, "workbenches", id),
    ui = path.join(wb, "ui");
  await mkdir(ui, { recursive: true });
  const shell = id === "harbor-pulse" ? transport : common;
  const html = await readFile(path.join(shell, "index.html"), "utf8");
  const fullName = "@penguinharness/" + id;
  await json(path.join(pkg, "package.json"), {
    name: fullName,
    version: game.version ?? "1.1.0",
    type: "module",
    description,
    license:
      id === "harbor-pulse"
        ? "SEE LICENSE IN THIRD-PARTY-NOTICES.txt"
        : "Apache-2.0 AND ISC AND MIT",
    author: "Prism-Shadow",
    repository: {
      type: "git",
      url: "git+" + repo + ".git",
      directory: "plugins/" + id,
    },
    files: [
      "icon.svg",
      "color-icon.svg",
      "mark.svg",
      "ifaces.json",
      "workbenches",
      "LICENSE",
      "THIRD-PARTY-NOTICES.txt",
      "README.md",
      "README.zh.md",
    ],
    keywords: ["penguin-plugin", "workbench", "game"],
  });
  const moduleName =
      id
        .split("-")
        .map((x) => x[0].toUpperCase() + x.slice(1))
        .join("") + "Plugin",
    signature = fullName + "#" + moduleName;
  const ifaces = { [signature]: { name: moduleName, methods: {}, slots: {} } };
  const table = {
    ifaces,
    types: {},
    modules: {
      [moduleName]: {
        name: moduleName,
        kind: "component",
        requires: {},
        provides: { [moduleName]: signature },
        contributes: {
          "PluginLibraryModule.cards": [
            {
              id: id + ".card",
              title,
              titleZh,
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
              id: id + ".workbench." + id,
              name: id,
              path: "workbenches/" + id,
            },
          ],
        },
        children: [],
      },
    },
    plugin: { modules: [moduleName], replaces: [] },
  };
  await json(path.join(pkg, "ifaces.json"), {
    hash: createHash("sha256").update(JSON.stringify(ifaces)).digest("hex"),
    ...table,
  });
  await json(path.join(wb, "package.json"), {
    name: id + "-workbench",
    version: game.version ?? "1.1.0",
    type: "module",
    penguin: {
      version: game.workbenchVersion ?? "2026.11.19.2",
      appCenter: {
        show: true,
        title,
        titleZh,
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
                id: id + ".game",
                key: "game",
                title,
                titleZh,
                renderer: {
                  iframe: {
                    src: "ui/index.html",
                    ...(id === "harbor-pulse" ? { pointerLock: true } : {}),
                  },
                },
              },
            ],
          },
        },
      ],
    },
  });
  await copyFile(path.join(common, "index.ts"), path.join(wb, "index.ts"));
  await copyFile(path.join(root, "LICENSE"), path.join(pkg, "LICENSE"));
  await copyFile(path.join(common, "host.css"), path.join(ui, "host.css"));
  await copyFile(path.join(shell, "host.js"), path.join(ui, "host.js"));
  const {
    icon: _icon,
    mark: _mark,
    title: _title,
    titleZh: _titleZh,
    version: _version,
    workbenchVersion: _workbenchVersion,
    ...metadata
  } = game;
  await writeFile(
    path.join(ui, "game-config.js"),
    "export default " + JSON.stringify(metadata, null, 2) + ";\n",
  );
  if (id === "harbor-pulse") {
    const source = path.join(pkg, "game");
    execFileSync(process.execPath, ["build.mjs"], {
      cwd: source,
      stdio: "inherit",
    });
    const original = await readFile(
      path.join(source, "dist/index.html"),
      "utf8",
    );
    const notices = [
      "Transport Ship by riba2534: " + upstream + "/" + game.source,
      "The upstream game specifies no license. LICENSE applies to the PenguinHarness workbench and audio adapter.",
      "Three.js",
      await readFile(path.join(source, "node_modules/three/LICENSE"), "utf8"),
    ].join("\n\n");
    await writeFile(path.join(pkg, "THIRD-PARTY-NOTICES.txt"), notices);
    await writeFile(
      path.join(ui, "game.html"),
      adaptAudio(original, game.source),
    );
  } else await buildOriginal(game, ui);
  const icon = appIcon(id, true);
  await writeFile(path.join(pkg, "icon.svg"), icon);
  await writeFile(path.join(ui, "icon.svg"), icon);
  const colorIcon = appIcon(id);
  await writeFile(path.join(pkg, "color-icon.svg"), colorIcon);
  await writeFile(path.join(ui, "color-icon.svg"), colorIcon);
  // The monochrome mark (`icon`): what a host without colour icons draws on the app's tile, and
  // the bare glyph in docks and launchers.
  const mark =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">' +
    game.mark +
    "</svg>\n";
  await writeFile(path.join(pkg, "mark.svg"), mark);
  await writeFile(path.join(ui, "mark.svg"), mark);
  await writeFile(
    path.join(ui, "index.html"),
    html.replaceAll("{{name}}", name),
  );
  const source = upstream + "/" + game.source;
  const imported = id === "harbor-pulse";
  const hostedCreditEn = game.url
    ? ` · [Original hosted game](${game.url})`
    : "";
  const hostedCreditZh = game.url ? ` · [作者托管的游戏](${game.url})` : "";
  const accessEn = imported
    ? "The game and its sound controls are included in the installation. You can open a previously saved game from the toolbar. See the [source and dependency notices](THIRD-PARTY-NOTICES.txt)."
    : "The original game and its procedural graphics and audio run locally after installation. Read [third-party notices](THIRD-PARTY-NOTICES.txt) for the game and its bundled libraries.";
  const accessZh = imported
    ? "安装包内含游戏和声音控制。工具栏也可打开以前保存的游戏。参见[来源与依赖说明](THIRD-PARTY-NOTICES.txt)。"
    : "安装后可离线游玩，游戏的三维场景和声音均在本机生成。游戏与依赖的授权见[第三方许可](THIRD-PARTY-NOTICES.txt)。";
  await writeFile(
    path.join(pkg, "README.md"),
    `# ${name}\n\n${description}\n\nOpen **${name}** in your Agent’s App Center. ${game.controls}\n\n${accessEn}\n\n[Original idea by riba2534](https://x.com/riba2534/status/2102657259197403463) · [Upstream source](${source})${hostedCreditEn} · [中文](README.zh.md)\n`,
  );
  await writeFile(
    path.join(pkg, "README.zh.md"),
    `# ${zh}\n\n${descriptionZh}\n\n从智能体的应用中心打开「${zh}」。${game.controlsZh}\n\n${accessZh}\n\n[创意来自 riba2534](https://x.com/riba2534/status/2102657259197403463) · [上游源码](${source})${hostedCreditZh} · [English](README.md)\n`,
  );
}
