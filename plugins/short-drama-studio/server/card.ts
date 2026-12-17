import { Component } from "@prismshadow/penguin-core/plugin";

@Component({
  contributes: {
    "PluginLibraryModule.cards": [
      {
        id: "short-drama-studio.card",
        title: "AI Short Drama Studio",
        titleZh: "AI 短剧分镜与视频工作台",
        descriptionZh:
          "先拆解并确认单集剧本的角色外观锚点、场景与逐镜分镜表，再选用项目图像和视频模型或上传参考图生成每镜画面与视频，支持单镜头无损重做并导出 MP4 成片。",
        shortDescription:
          "Storyboard each shot, generate reference images and videos with project models, and export MP4.",
        shortDescriptionZh:
          "AI 拆解剧本与角色锚点、单镜头无损重做、时间轴预览并导出 MP4 短剧成片。",
        category: "entertainment",
        icon: "icon.svg",
        preinstall: false,
        quickStart: {
          prompt:
            "Break down the episode script in Short Drama Studio, check the character consistency anchors for the orange cat and clerk, refine SHOT-007 video prompt, and tell me when I can preview and export the MP4 in the Short Drama Studio tab.",
          promptZh:
            "帮我在「短剧工作台」拆解当前单集剧本，核对橘猫与店员的跨镜外观一致性锚点，润色 SHOT-007 的清晨谢礼视频提示词，完成后告诉我打开「短剧工作台」标签页预览并导出 MP4 成片。",
          skills: ["short-drama-studio"],
        },
      },
    ],
    "PluginLibraryModule.skills": [
      {
        id: "short-drama-studio.skill.short-drama-studio",
        name: "short-drama-studio",
        path: "skills/short-drama-studio",
      },
    ],
    "PluginLibraryModule.workbenches": [
      {
        id: "short-drama-studio.workbench.short-drama-studio",
        name: "short-drama-studio",
        path: "workbenches/short-drama-studio",
      },
    ],
  },
})
export class ShortDramaStudioPlugin {}
