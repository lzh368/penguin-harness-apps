import { Component } from "@prismshadow/penguin-core/plugin";
import type { Plugin } from "@prismshadow/penguin-core/plugin";

/**
 * Everything this plugin carries, declared for the PenguinHarness plugin library. Data only:
 * the class has no body and the package no entry point; `npm run build` writes this literal
 * into ifaces.json.
 */
@Component({
  contributes: {
    "PluginLibraryModule.cards": [
      {
        id: "inklens.card",
        title: "InkLens · Research Data Desk",
        titleZh: "墨析 · 科研数据分析台",
        descriptionZh:
          "文科科研的文献与文本分析工作台：导入表格、文献或粘贴文本，做中文分词、词频与共现、编码本与双人信度、问卷统计，配好可编辑的科研图表并导出报告。",
        shortDescription:
          "Import tables and documents, code them, and export publication-ready charts and reports.",
        shortDescriptionZh: "把文献与表格做成可复核的分析、图表与报告。",
        category: "office-productivity",
        icon: "mark.svg",
        colorIcon: "color-icon.svg",
        preinstall: false,
        quickStart: {
          prompt:
            "Open InkLens · Research Data Desk from the App Center, import a table, and draw a first chart from it.",
          promptZh:
            "从应用中心打开墨析 · 科研数据分析台，导入一张表格，再画出一张图。",
        },
      },
    ],
    "PluginLibraryModule.workbenches": [
      {
        id: "inklens.workbench.inklens",
        name: "inklens",
        path: "workbenches/inklens",
      },
    ],
  },
})
export class InklensPlugin {}

export default { modules: [InklensPlugin] } satisfies Plugin;
