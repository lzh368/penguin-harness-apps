export default {
  "slug": "bazhu-tide-rider",
  "kind": "animations",
  "name": "Tide Rider · 3D Pelican",
  "zh": "逐潮 · 3D 鹈鹕动画",
  "language": "zh",
  "titleOriginal": "逐潮 · Tide Rider",
  "model": "GPT-6.3 Astra",
  "modelBeta": "灰测",
  "effort": "Max",
  "rounds": 1,
  "totalTime": "34 分钟 16 秒",
  "totalTimeEn": "34 min 16 s",
  "firstIngest": "2026-12-06 15:23:42 (UTC+8)",
  "prompts": [
    {
      "round": 1,
      "heading": "第 1 轮 · 初始提示词",
      "headingEn": "Round 1 · initial prompt",
      "duration": "34 分钟 16 秒",
      "durationEn": "34 min 16 s",
      "prompt": "一次性交付一个可直接在现代浏览器打开的完整单文件 HTML（从 <!DOCTYPE html> 到 </html>）。用 Three.js（建议 r160）做精致可交互的 3D 场景；three.js 与 OrbitControls 内联进文件（可带 CDN 兜底），禁止外部图片/模型/字体/纹理资源，所有贴图用 Canvas/程序化生成。风格：写实偏插画，不要 cel-shade、不要低多边形玩具感、不要圆球堆砌角色。\n\n【核心题材】\n一只可辨认的成年白鹈鹕，真实骑自行车前进。必须一眼读出：长勺状喙 + 丰满褶皱大喉囊、叠瓦羽毛、黑白翼缘、四趾全蹼足；自行车是复古旅行车气质，后货架可带藤篓与几条湿亮的鱼作为点缀。\n\n【硬性运动学（不可糊弄）】\n- 腿部用两骨 IK 跟着曲柄脚踏转，脚掌整圈贴死脚踏顶面，不滑动、不穿模。\n- 翼端“羽指”卷绕抓住车把，车把转向时抓握跟着转。\n- 曲柄、牙盘、链条、后轮传动比正确；车轮与地面景物同步向前滚动，周期无缝。\n- 可空格暂停、←/→ 调速；保留调试友好结构。\n\n【鹈鹕造型】\n- 躯干：水禽船形，背宽平、两胁饱满，侧视有胁羽层次，不要光滑蛋/三球堆叠。\n- 颈：紧凑饱满 S 形，根部融入胸肩；枕冠羽可轻颤。\n- 头：流线颅骨 + 宽扁勺状上喙（culmen 脊、钩状喙尖）+ U 形下颌托住一体式深垂喉囊（褶皱，随蹬踏有轻微波纹/呼吸，不要两颗椭球）。\n- 翼：上臂/前臂翼型 + 肩覆羽/白中覆羽/灰大覆羽/炭黑飞羽；腕垫 + 卷绕羽指抓把。\n- 腿：覆羽大腿袖 + 鳞纹胫跗；totipalmate 全蹼足与弯爪。\n- 材质：程序化羽毛/角质/喉囊/鳞片贴图 + PBR（sheen/clearcoat）；胸暖杏、胁冷灰、腹柔灰、颈背阴影分层，默认全景不要糊成白团。\n- 克制微表演：偶发转头、喉囊轻鼓；不要破坏上述联动。\n\n【自行车】\n复古旅行车级可读细节（在不影响联动的前提下尽量做）：钢管车架与焊接感、胎壁/辐条/牙盘链条/脚踏、皮座、把套，以及后货架点缀。细节服务于“骑得动、看得清”，不要为堆零件牺牲运动学。\n\n【场景（开放，不锁死清单）】\n自行设计一个能衬托鹈鹕骑车的完整世界：有纵深、有光影、有空气感，默认机位就很好看。环境材质与大气要经得起推近——避免塑料感、平铺地毯感、规则格子纹理、硬切色带、白饼光晕、影子靠近才出现。可做海滨，也可做别的合理场景；远景、植被、建筑/小品、天空与地面都交给你发挥，但主体始终是鹈鹕与自行车，背景别抢戏。\n\n【光影与运镜】\n- 默认一套有情绪的主光（如黄金时刻或等价戏剧光）：冷暖对比清楚，接触影修长连贯；可提供一键切换另一套更柔的光照。\n- 进入页面有一段短开场自动运镜，然后无缝交给 OrbitControls（拖拽旋转、滚轮缩放、右键平移；若干预设机位；可选自动环绕）。可跳过开场。\n- 曝光克制：白羽与高光不过曝。\n\n【交付与禁令】\n- 只输出/写入这一个完整 HTML；HUD 若有则半透明克制。\n- 禁止：外部资源依赖才能看见；圆球堆砌角色；静帧假骑行；运动学穿模/脚掌离踏；破坏骑行可读性的过度装饰。\n- 一次性做到最好，不要先交半成品再问要不要继续。"
    }
  ],
  "urls": {
    "details": "https://play.gros-michel.com/animations/8111d6ddb4ea2cb0/details/",
    "source": "https://play.gros-michel.com/animations/8111d6ddb4ea2cb0/source.bin"
  },
  "genre": false,
  "three": {
    "revision": "160"
  },
  "controls": "Drag to orbit, scroll to zoom. Space pauses, ←/→ change the speed, 1–6 change the camera, L switches the light.",
  "controlsZh": "拖动旋转，滚轮缩放。空格暂停，←/→ 调速，1–6 切换机位，L 切换光照。"
};
