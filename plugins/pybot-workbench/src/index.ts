import { Component } from "@prismshadow/penguin-core/plugin";
import type { Plugin } from "@prismshadow/penguin-core/plugin";

/**
 * Everything this plugin carries, declared for the PenguinHarness plugin library.
 * Data only: `npm run build` compiles this static literal into ifaces.json.
 */
@Component({
  contributes: {
    "PluginLibraryModule.cards": [
      {
        id: "pybot-workbench.card",
        title: "PyBot · Self-Evolving Bot",
        titleZh: "PyBot · 自进化规则机器人",
        descriptionZh:
          "与纯 Python 规则机器人在本地对话，查看每条回复背后的决策链路，并让 Agent 在回归测试与评分把关下自动进化规则。",
        shortDescription:
          "Chat with pure-Python rule bots, inspect decision traces, and evolve rules with an Agent.",
        shortDescriptionZh:
          "纯 Python 规则本地对话、白盒链路透视与 Agent 自动进化闭环。",
        category: "software-development",
        icon: "mark.svg",
        colorIcon: "color-icon.svg",
        preinstall: false,
        quickStart: {
          prompt:
            "Open PyBot from the App Center, initialize the bilingual starter bot, chat with it, and run an Agent-driven rule evolution round.",
          promptZh:
            "从应用中心打开 PyBot，初始化双语模板 Bot 进行多轮对话，并体验一次 Agent 驱动的规则自进化。",
        },
      },
    ],
    "PluginLibraryModule.workbenches": [
      {
        id: "pybot-workbench.workbench.pybot-workbench",
        name: "pybot-workbench",
        path: "workbenches/pybot-workbench",
      },
    ],
  },
})
export class PyBotWorkbenchPlugin {}

export default { modules: [PyBotWorkbenchPlugin] } satisfies Plugin;
