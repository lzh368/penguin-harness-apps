# 设计风格库

[English](README.md)

十种界面设计风格的图鉴，每种风格都是一个 Skill，Agent 搭建界面时可以照着执行。选择项目中的一个 Agent，挑选风格后安装到它上面，也可以更新或卸载。

| 风格 | Skill |
| --- | --- |
| Linear · 精密暗黑派 | `ui-style-linear` |
| Vercel · 极致黑白派 | `ui-style-vercel` |
| Stripe · 金融精密派 | `ui-style-stripe` |
| Notion · 温润文档派 | `ui-style-notion` |
| Apple · 光感留白派 | `ui-style-apple` |
| Teenage Engineering · 工业硬件派 | `ui-style-teenage-engineering` |
| Raycast · 效率毛玻璃派 | `ui-style-raycast` |
| Nothing · 点阵机械派 | `ui-style-nothing` |
| Arc · 情绪色彩派 | `ui-style-arc` |
| Swiss & Braun · 功能主义极简 | `ui-style-swiss-braun` |

每个 Skill 包含：

- `SKILL.md`：适用场景、设计原则、带角色与派生状态的设计令牌、附开源字体替代的字体规范、间距、带 CSS 规则的组件、动效、宜与忌、明暗模式处理、快捷提示词和自查清单。
- `tokens.json`：色板、字体、间距、圆角、描边、阴影和动效。
- `preview.webp`：风格参考卡片，也是图鉴中的预览图。
- `example.html`：一个自包含、可离线打开的示例页。

## 使用方式

1. 安装插件，在插件库中把 **设计风格库** 添加到一个 Agent，然后从应用中心打开。
2. 点风格右侧的安装按钮，或勾选多个后点 **安装所选**。对话框会列出项目中的所有 Agent 及其对这些风格的安装状态；选择一个 Agent，确认将要发生的变化后再安装。不会预先选好 Agent，点取消不做任何改动。
3. 卸载时点风格的卸载按钮，对话框只列出装有本应用所装副本的 Agent。
4. 安装完成后或在风格详情中复制启动提示词，在该 Agent 的新会话中发送。点开卡片可以查看完整参考卡片、打开示例页，并查看哪些 Agent 已安装该风格。

Agent 在模型上下文开始时读取 Skill，因此新装的风格从该 Agent 的下一个新会话起生效。

## 安装原理

应用把 Skill 文件夹复制到目标 Agent 的 `agent_state/skills/<name>/`，即 PenguinHarness 读取 Agent Skill 的位置，不使用其他宿主接口。

- 每份副本都带有 `.design-styles.json`，记录本插件包名和每个文件的 SHA-256。图鉴据此显示风格在该 Agent 上是已安装、有新版本，还是已被修改。
- 同名但并非本应用安装的 Skill 不会被静默覆盖，被修改过的副本也一样，应用会先询问。
- 卸载只删除本应用复制的副本，其他来源的同名 Skill 保持不变。

PenguinHarness 从插件安装工作台时只安装文本文件。因此仓库的 `npm run build:desks` 会把 `skills/` 中的 Skill 写到工作台旁的 `workbenches/design-styles/styles/`，二进制文件以 base64 文本保存，应用复制 Skill 时再解码还原。

## 致谢与声明

这些风格的灵感来自 Linear、Vercel、Stripe、Notion、Apple、Teenage Engineering、Raycast、Nothing、Arc（The Browser Company）公开的设计语言，以及瑞士国际主义风格与博朗工业设计。本插件与上述公司无关联，也未获其认可。所有商标归其各自所有者。Skill 要求 Agent 不得复制品牌的标志、字标、产品名、插画或文案，专有字体只作参照，实际使用开源替代字体。参考卡片由项目所有者提供。

## 许可证

Apache-2.0
