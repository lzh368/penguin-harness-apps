# 企鹅午夜节拍

[English](README.md)

跟着夜班列车在上下两条轨道间穿行。在 Agent 中打开“企鹅午夜节拍”，或用浏览器直接打开[游戏](workbenches/midnight-rhythm/ui/index.html)。选好曲目，点击“开始演奏”。五首曲目都能离线游玩。

## 选曲与试听

- 左右滑动封面、点击下方的唱片，或按 ← / → 换曲。按 ↑ / ↓ 切换难度，按 Enter 开始演奏。
- 点击“试听”播放 16 拍。试听时切换曲目会播放新曲的片段，调整难度则会继续播放当前片段。打开“？”可查看按键和长音说明。

## 演奏方法

- 选择“分段练习”，以 70%、85% 或原速反复演奏四小节。每段提前两拍进入，结算后可重练或演奏整曲。漏拍的段落会被标出，练习分数不计入纪录。
- 轨道下方会显示最近八次击打的时间偏差。黄色标记在左侧表示偏早，在右侧表示偏晚。
- “轻松”只需单点，“标准”保留原谱面，“双押”需要在 130 毫秒内按下金色连线两端的音符，成功可多得 100 分。不同难度的成绩分开保存。
- 结算页显示击打分布和平均偏差。点“练习这段”可以直接以 85% 速度重练漏拍最多的四小节。如果总是偏晚，按偏差量将校准滑块向右调。可调整范围为 −180 到 +180 毫秒，设置保存在本机。
- 薄荷绿箭头到达星门时，按 F 或 ↑ 腾空挥拳。杏色箭头到达时，按 J 或 ↓ 贴地滑铲。触屏上直接点对应的按键。
- 遇到带光带的长音，按住直到圆环填满，额外得 80 分。漏接会中断连击，击中空拍还会扣 25 分。连续命中 5 次后显示连击数，15 连击后，舞台变色，企鹅换上金色拳套，双押时两道星门会被闪电连起。断连后恢复普通舞台。
- 按空格暂停或继续，也可按 Esc 暂停。暂停后可以重新开始或点“换曲”。开启减少动态效果后仍能换轨，背景会静止。
- 准确率达到 65% 即可通关，达到 95% 可获 S 级。浏览器允许本地存储时，每首歌都会单独记录最高分。新版谱面与之前的谱面分开保存成绩，旧纪录保留在本机。

## 曲目与来源

五首录音均来自 OpenGameArt，作者以 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布。所有曲目均为 44.1 kHz、160 kb/s 立体声 MP3。

| 录音来源 | 作者 | 谱面速度 | 内置文件 |
| --- | --- | --- | --- |
| [Hard Battle 2](https://opengameart.org/content/hard-battle-2) | MintoDog | 140 BPM | `night.mp3` |
| [Pure Raceway](https://opengameart.org/content/pure-raceway) | MintoDog | 160 BPM | `raceway.mp3` |
| [Plains Stage](https://opengameart.org/content/plains-stage) | MintoDog | 125 BPM | `plains.mp3` |
| [Racing Game Result Best](https://opengameart.org/content/racing-game-result) | MintoDog | 145 BPM | `summit.mp3` |
| [Virtual Rush](https://opengameart.org/content/virtual-rush) | Vitalezzz | 120 BPM | `virtual-rush.mp3` |

《Hard Battle 2》取开头 120 拍，末尾淡出。《Pure Raceway》保留完整时长，加了尾音淡出。《Virtual Rush》剪取原录音第 13 至 131 秒，缩短前奏和尾奏。《Racing Game Result》原文件名标注 140 BPM，实录 152 拍约 62.9 秒，谱面采用 145 BPM。

## 对拍

谱面依据最终录音中低频鼓击、高频打击和旋律起音的位置编写。《Virtual Rush》主拍相对整秒有约 32 毫秒偏移。《Plains Stage》保留了旋律的切分音。轻松模式抽取间隔较宽的主拍，双押模式只在标记的重音处增加第二轨。

[谱面](workbenches/midnight-rhythm/ui/charts.js)按小节记录每次击打的绝对毫秒数。播放、判定和分段练习共用录音时钟。[对拍测试](test/alignment.browser.mjs)解码最终 MP3，比较谱面起音与整体提前、延后 100 毫秒的对照组。这个检查无法测量播放设备或耳机带来的延迟。
