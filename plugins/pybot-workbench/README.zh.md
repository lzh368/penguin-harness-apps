# 纯 Python 规则对话自进化工作台（`@penguinharness/pybot-workbench`）

面向 PenguinHarness 应用中心的纯 Python 规则对话机器人自进化工作台（受 Hugging Face [PyBot](https://github.com/huggingface/pybot) 启发）。Bot 对话推理全程仅使用 Python 标准库规则执行，零大模型 API 调用、毫秒级本地响应，并通过 PenguinHarness Agent 形成「坏例诊断 → 编写规则与单测 → 纯标准库 AST 安全校验 → 单测防退化门控 → LLM Judge 对比 → 自动热加载」的自进化闭环。

## 核心能力

1. **三阶段纯 Python 规则引擎与规则包管理**
   - 支持 `observe(text, memory)` 更新多轮记忆槽位 → 各规则模块 `modules/*.py` 提出候选回复与优先级 → `arbiter.choose` 仲裁胜出，共享 `understanding/`、`memory/`、`knowledge/`、`compose/` 四层组件。
   - 支持一键初始化中文/双语模板 Bot、导入导出 `.zip` 规则包，并兼容上游 PyBot 的 `bot/modules/` 目录结构。
2. **实时对话与白盒决策链路透视**
   - 左侧实时本地对话（支持 `/reset` 重置与每条回复一键「让 Agent 进化此规则」）。
   - 右侧分栏展示三阶段耗时、`memory` 槽位前后差异、全部模块候选竞选列表、`arbiter` 选型理由、命中 Python 源码行号高亮，以及内置源码编辑器与单元测试运行器。
3. **Agent 驱动的规则自进化闭环与演进追踪**
   - 内置 60 条中英双语评测集（覆盖问候、身份、多轮记忆、数学计算、单位换算、日历、CS/AI 百科、文本处理、情绪建议与诚实边界），也支持导入自定义 JSON 评测集。
   - 每一轮进化强制经过纯标准库 AST 安全校验、全量 `unittest` 防退化校验与 LLM Judge 胜率对比，不通过自动回滚，通过即原子热加载，并可视化展示与导出 Markdown/JSON 演进报告。

## 运行环境与数据边界

- **宿主机依赖**：PenguinHarness 宿主机需安装 Python 3.8+（`python3`、`python` 或 `py -3` 在 `PATH` 中），无需任何第三方 Python 包。
- **零模型本地对话**：对话推理在隔离的 Python 子进程（`-I -B -X utf8`）中纯本地执行，不发起网络或外部模型调用。
- **Agent 进化数据边界**：仅在点击「让 Agent 进化此规则」或「启动批量自进化」时，才会把当前失败样例与相关规则源码提交给绑定的 PenguinHarness Agent（`deny-all` 无工具模式）生成纯 Python 规则与单测补丁。纯标准库 AST 校验用于约束规则纯净度与纵深防御，不等同于操作系统级恶意代码沙箱。
- **许可证**：Apache-2.0，见 [LICENSE](LICENSE)。
