import { Component } from "@prismshadow/penguin-core/plugin";
import type { Plugin } from "@prismshadow/penguin-core/plugin";

/**
 * Everything this plugin carries, declared for the PenguinHarness plugin library. Data only:
 * the class has no body and the package no entry point; `npm run build` writes this literal
 * into ifaces.json.
 *
 * The ten style Skills are deliberately not a `PluginLibraryModule.skills` contribution: that
 * would install all ten on the Agent that adds the app, and the library installs text files
 * only. The workbench carries them and copies the ones a person picks onto the Agent they pick.
 */
@Component({
  contributes: {
    "PluginLibraryModule.cards": [
      {
        id: "design-styles.card",
        title: "Design Style Library",
        titleZh: "设计风格库",
        descriptionZh:
          "十种界面设计风格 Skill 的图鉴：每种风格附参考卡片、设计令牌、字体与组件规范和一个可离线打开的示例页。选一个目标 Agent，一键把选中的风格装上去，或随时卸载。",
        shortDescription:
          "Pick UI design style Skills from a gallery and install them on any Agent.",
        shortDescriptionZh: "从图鉴中挑选界面设计风格 Skill，装到任一 Agent。",
        category: "software-development",
        icon: "icon.svg",
        colorIcon: "color-icon.svg",
        preinstall: false,
        quickStart: {
          prompt:
            "Open the Design Style Library from the App Center and install a style on this Agent.",
          promptZh: "从应用中心打开设计风格库，给这个 Agent 装一种设计风格。",
        },
      },
    ],
    "PluginLibraryModule.workbenches": [
      {
        id: "design-styles.workbench.design-styles",
        name: "design-styles",
        path: "workbenches/design-styles",
      },
    ],
  },
})
export class DesignStylesPlugin {}

export default { modules: [DesignStylesPlugin] } satisfies Plugin;
