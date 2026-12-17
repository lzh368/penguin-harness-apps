// The 粑猪游戏厅 (BAZHU ARCADE) works packaged as PenguinHarness plugins, one plugin per work.
//
// Each entry names the work on play.gros-michel.com (`kind` and `id`) and what PenguinHarness
// shows for it. The prompts, model, times and source digest are not repeated here: build.mjs reads
// them from the plugin's own `original/meta.json`, which import.mjs copied from the download.
//
// - `pointerLock`: the work locks the mouse (a first-person game), so the workbench tab asks the
//   host for pointer lock.
// - `genre`: set for the first-person shooters whose prompt names an existing game. Their notice
//   says they are not affiliated with it. Titles, descriptions and icons name no franchise.
// - `three`: the Three.js build the original bundles, and the copyright line of the MIT notice
//   inside it, reproduced in NOTICE.md.
// - `language`: the language of the original's own interface, which is never translated.

export const author = "白龙娘";
export const site = {
  zh: "粑猪游戏厅",
  en: "BAZHU ARCADE",
  url: "https://play.gros-michel.com/",
};
export const issues =
  "https://github.com/Prism-Shadow/penguin-harness-apps/issues";

const three180 = {
  revision: "180",
  copyright: "Copyright © 2010-2025 three.js authors",
};
const three160 = {
  revision: "160",
  copyright: "Copyright © 2010-2023 three.js authors",
};

// Colour artwork lives in scripts/app-art.mjs. The compact monochrome mark belongs
// to the work and stays readable on older hosts and in bare toolbar buttons.
/**
 * The versions every plugin shares while the collection changes as one; an entry that changes on
 * its own gets its own versions.
 */
const first = { version: "0.1.0-rc.3", workbenchVersion: "2026.12.15.2" };

export const works = [
  {
    slug: "bazhu-dustfall",
    ...first,
    kind: "games",
    id: "481edf10d2ca66a6",
    name: "Dustfall · Desert FPS",
    zh: "赤砂风暴 · 沙漠射击",
    description:
      "A first-person shooter in a burning desert port: link the beacons and get out within five minutes. By 白龙娘 on 粑猪游戏厅, made with GPT-6.3 Astra. Runs offline.",
    descriptionZh:
      "在燃烧的沙漠港口里作战的第一人称射击游戏，五分钟内接通信标并撤离。白龙娘发布于粑猪游戏厅，由 GPT-6.3 Astra 生成，离线运行。",
    controls:
      "Click the game to lock the mouse. WASD to move, mouse to aim and shoot, Shift to sprint, Space to jump, Esc to pause.",
    controlsZh:
      "点击画面锁定鼠标。WASD 移动，鼠标瞄准射击，Shift 冲刺，空格跳跃，Esc 暂停。",
    pointerLock: true,
    genre: true,
    three: null,
    language: "zh",
    mark: '<g fill="currentColor" stroke="none"><circle cx="17.6" cy="6.4" r="3.6" opacity=".4"/><rect x="2.4" y="4.4" width="15.4" height="1.6" rx=".8"/><rect x="9.3" y="5.4" width="1.7" height="2.9"/><path fill-rule="evenodd" d="M3.4 12.3c0-2.4 2-4.3 4.5-4.3h5.4c2.1 0 3.6 1.5 3.6 3.4v1.4c0 1-.8 1.8-1.8 1.8H5.2c-1 0-1.8-.8-1.8-1.8zm2.4-1.4c0-.8.6-1.4 1.4-1.4h2v2.8H7.2c-.8 0-1.4-.6-1.4-1.4z"/><path d="M5.8 10.9c0-.8.6-1.4 1.4-1.4h2v2.8H7.2c-.8 0-1.4-.6-1.4-1.4z" opacity=".4"/><path d="M15.8 9.7 21.6 8.2v2l-5.6 2.7z"/><rect x="20.7" y="5.8" width="1.5" height="5.6" rx=".75"/><rect x="7.2" y="14.2" width="1.2" height="1.9"/><rect x="12.6" y="14.2" width="1.2" height="1.9"/><rect x="5" y="15.6" width="11.2" height="1.3" rx=".65"/><path d="M2 21.6c3-2.3 6.4-2.5 9.8-.9 3.3 1.5 6.8 1.1 10.2-1.3V22H2z" opacity=".45"/></g>',
  },
  {
    slug: "bazhu-cloud-voyage",
    ...first,
    kind: "games",
    id: "6ef1354f18e7e0f0",
    name: "Cloud Voyage · Fly a Dragon",
    zh: "云海飞行 · 操控小白龙",
    description:
      "Glide a small white dragon over a sunset sea of clouds, through rings and a thunderstorm, to fly beside a giant whale. By 白龙娘 on 粑猪游戏厅, made with GPT-6.3 Astra. Runs offline.",
    descriptionZh:
      "操控小白龙掠过夕阳云海，穿过光环与雷雨云，与巨鲸并行。白龙娘发布于粑猪游戏厅，由 GPT-6.3 Astra 生成，离线运行。",
    controls:
      "Enter to take off. W to climb, S to dive, A/D to turn, Shift to speed up, R to retry, M to mute.",
    controlsZh:
      "回车起飞。W 拉升，S 俯冲，A/D 转向，Shift 疾飞，R 重试，M 静音。",
    pointerLock: false,
    genre: false,
    three: null,
    language: "zh",
    mark: '<g fill="currentColor" stroke="none"><path d="M2 22v-1.2a2.3 2.3 0 0 1 3.7-1.9 3 3 0 0 1 5.6-.7 2.6 2.6 0 0 1 4.7.6 2.4 2.4 0 0 1 4.2 1.4l-.2 1.8z" opacity=".45"/><path d="M10.8 9.4 2 7.6c.4 1.1 1 1.8 1.8 2.2l-.8 1.3c.9.1 1.8 0 2.5-.3l-.3 1.5c.9-.2 1.8-.6 2.4-1.2l.2 1.4c.9-.6 1.5-1.3 1.9-2.2z"/><path d="M13.2 9.4 22 7.6c-.4 1.1-1 1.8-1.8 2.2l.8 1.3c-.9.1-1.8 0-2.5-.3l.3 1.5c-.9-.2-1.8-.6-2.4-1.2l-.2 1.4c-.9-.6-1.5-1.3-1.9-2.2z"/><ellipse cx="12" cy="10.6" rx="2" ry="3.8"/><ellipse cx="12" cy="5.6" rx="1.6" ry="1.5"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.1" d="m11.1 4.6-1.2-2.2M12.9 4.6l1.2-2.2"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M12 14.2c.2 2-.8 3.4-2.8 4.2"/></g>',
  },
  {
    slug: "bazhu-banana-yard",
    ...first,
    kind: "games",
    id: "7c9748ca8cf88abd",
    name: "Banana Yard · Rat Defense",
    zh: "蕉园保卫战 · 龙战鼠群",
    description:
      "Guard four banana plants in a courtyard until dawn as a little white dragon, with level-ups and a rat king at the end. By 白龙娘 on 粑猪游戏厅, made with GPT-6.3 Astra. Runs offline.",
    descriptionZh:
      "扮演小白龙守住小院里的四株香蕉直到天亮，升级变强，最后迎战鼠王。白龙娘发布于粑猪游戏厅，由 GPT-6.3 Astra 生成，离线运行。",
    controls:
      "Enter to start. WASD or the arrow keys to move, Space to dash, P to pause.",
    controlsZh: "回车开始。WASD 或方向键移动，空格冲刺甩尾，P 暂停。",
    pointerLock: false,
    genre: false,
    three: null,
    language: "zh",
    mark: '<g fill="currentColor" stroke="none"><path d="M2 15.5C2.6 9.6 6.4 5.6 11 4.4 9 7.6 6.6 11.4 2 15.5zM22 15.5c-.6-5.9-4.4-9.9-9-11.1 2 3.2 4.4 7 9 11.1z" opacity=".35"/><path d="M17 19.2c2.2-.2 3.6-1.8 3.4-4 1.2 1 1.7 2.3 1.6 3.6-.2 2.2-2.2 3.6-4.8 3.4z" opacity=".6"/><path fill-rule="evenodd" d="M6.4 17.4c0-2.6 2.5-4.6 5.6-4.6s5.6 2 5.6 4.6-2.5 4.6-5.6 4.6-5.6-2-5.6-4.6zm3.2.4c0-1.4 1.1-2.4 2.4-2.4s2.4 1 2.4 2.4-1.1 2.6-2.4 2.6-2.4-1.2-2.4-2.6z"/><path d="M9.6 17.8c0-1.4 1.1-2.4 2.4-2.4s2.4 1 2.4 2.4-1.1 2.6-2.4 2.6-2.4-1.2-2.4-2.6z" opacity=".55"/><path fill-rule="evenodd" d="M6.8 11.2a5.2 5 0 1 1 10.4 0 5.2 5 0 1 1-10.4 0zm2.4.2a1 1.1 0 1 0 2 0 1 1.1 0 1 0-2 0zm3.6 0a1 1.1 0 1 0 2 0 1 1.1 0 1 0-2 0z"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.3" d="M9.4 6.8 8.4 3.6M8.9 5.2 7 4.5M14.6 6.8l1-3.2M15.1 5.2l1.9-.7"/></g>',
  },
  {
    slug: "bazhu-trackshift",
    ...first,
    kind: "games",
    id: "99f206cb44ed5b75",
    name: "Trackshift · Mech Racing",
    zh: "越轨 · 机甲列车竞速",
    description:
      "Race two-legged walkers across the roofs of moving freight trains in a rainy valley, with a replayable 18-second film. By 白龙娘 on 粑猪游戏厅, made with GPT-6.3 Astra. Runs offline.",
    descriptionZh:
      "驾驶双足步行机在雨中山谷的货运列车车顶竞速，附可重播的 18 秒电影演示。白龙娘发布于粑猪游戏厅，由 GPT-6.3 Astra 生成，离线运行。",
    controls:
      "A/D to steer, W to sprint, S to crouch, hold Space to charge a jump, E to change trains, F to fire.",
    controlsZh: "A/D 转向，W 冲刺，S 蹲伏，按住空格蓄跳，E 换轨，F 发射脉冲。",
    pointerLock: false,
    genre: false,
    three: three180,
    language: "zh",
    mark: '<g fill="currentColor" stroke="none"><rect x="2" y="21" width="20" height="1.3" rx=".65" opacity=".45"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" opacity=".5" d="M12.6 12.2 16 14.8l-1.4 4.6h3"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" d="M10.6 12.2 7.6 15.6l3.4 3.8h3.2"/><circle cx="10.6" cy="12.2" r="1.6"/><path d="M3.6 8.4c0-.9.7-1.6 1.6-1.6h10.6l5.6 2.5c.5.2.5.9 0 1.2l-2.8 1.3H6.2c-1.4 0-2.6-1.1-2.6-2.6z"/><path d="M3.6 8.4c0-.9.7-1.6 1.6-1.6h10.6l2 .9H5.4c-.6 0-1 .3-1 .8v1.8c-.5-.4-.8-1-.8-1.6z" opacity=".55"/><circle cx="10.4" cy="3.9" r="1.9"/><path d="M8.6 5.4h3.6l.9 1.6H7.8z"/></g>',
  },
  {
    slug: "bazhu-undertow",
    ...first,
    kind: "games",
    id: "ce7ae077f8e05f7f",
    name: "Undertow · Dockyard FPS",
    zh: "暗潮 · 雨夜码头射击",
    description:
      "A first-person shooter at night: slip from a rain-soaked container dock into a warehouse and reach the extraction point. By 白龙娘 on 粑猪游戏厅, made with GPT-6.3 Astra. Runs offline.",
    descriptionZh:
      "夜间第一人称射击游戏，从暴雨中的集装箱码头潜入仓库，抵达撤离点。白龙娘发布于粑猪游戏厅，由 GPT-6.3 Astra 生成，离线运行。",
    controls:
      "Click the game to lock the mouse. WASD to move, mouse to aim and shoot, R to reload, F to interact, Esc to pause.",
    controlsZh:
      "点击画面锁定鼠标。WASD 移动，鼠标瞄准射击，R 换弹，F 互动，Esc 暂停。",
    pointerLock: true,
    genre: true,
    three: three180,
    language: "zh",
    mark: '<g fill="currentColor" stroke="none"><path d="M14.6 5.4h6l2.4 9.8H12.2z" opacity=".22"/><rect x="16.9" y="4.6" width="1.5" height="17" rx=".4"/><rect x="14.4" y="2.8" width="6.4" height="2.4" rx=".7"/><path fill-rule="evenodd" d="M2 15.4c0-.4.3-.7.7-.7h12.6c.4 0 .7.3.7.7v5.9c0 .4-.3.7-.7.7H2.7a.7.7 0 0 1-.7-.7zm2.2 1.2v4h.9v-4zm2.6 0v4h.9v-4zm2.6 0v4h.9v-4zm2.6 0v4h.9v-4z"/><path fill-rule="evenodd" d="M3.4 9.6c0-.4.3-.7.7-.7h9.2c.4 0 .7.3.7.7v4.4H3.4zm2 1v2.4h.8v-2.4zm2.4 0v2.4h.8v-2.4zm2.4 0v2.4h.8v-2.4z" opacity=".6"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1" opacity=".5" d="M4 2.6 3.2 4.8M8 2 7.2 4.2M11.4 3.4l-.8 2.2M6.2 5.8l-.6 1.6"/></g>',
  },
  {
    slug: "bazhu-dryfall",
    ...first,
    kind: "games",
    id: "e6521666e79dde71",
    name: "Operation Dryfall · FPS",
    zh: "断流行动 · 水坝突袭射击",
    description:
      "A first-person shooter at a canyon dam: upload three pieces of intel and get out within five minutes. By 白龙娘 on 粑猪游戏厅, made with GPT-6.3 Astra. Runs offline.",
    descriptionZh:
      "在峡谷水坝作战的第一人称射击游戏，五分钟内上传三份情报并撤离。白龙娘发布于粑猪游戏厅，由 GPT-6.3 Astra 生成，离线运行。",
    controls:
      "Click the game to lock the mouse. WASD to move, mouse to aim and shoot, Shift to sprint, R to reload, G for a grenade, Esc to pause.",
    controlsZh:
      "点击画面锁定鼠标。WASD 移动，鼠标瞄准射击，Shift 冲刺，R 换弹，G 手雷，Esc 暂停。",
    pointerLock: true,
    genre: true,
    three: three160,
    language: "zh",
    mark: '<g fill="currentColor" stroke="none"><path d="M2 5.5 5 7v15H2zM22 5.5 19 7v15h3z" opacity=".3"/><path fill-rule="evenodd" d="M4.6 6.2h14.8l-1.4 5.6H6zm2.8 1.6v2.6h1.7V7.8zm3.75 0v2.6h1.7V7.8zm3.75 0v2.6h1.7V7.8z" opacity=".6"/><rect x="4.4" y="5.2" width="15.2" height="1.4" rx=".5"/><path d="M7.4 7.8h1.7v11.6H7.4zM11.15 7.8h1.7v11.6h-1.7zM14.9 7.8h1.7v11.6h-1.7z"/><path d="M4.5 20.4c1.2-.9 2.4-1.1 3.6-.6 1.3.5 2.6.5 3.9 0s2.6-.5 3.9 0 2.4.4 3.6-.4V22H4.5z" opacity=".55"/></g>',
  },
  {
    slug: "bazhu-sunchaser",
    ...first,
    kind: "animations",
    id: "1c5983b7c7743ddb",
    name: "Sunchaser · Bottle Voyage",
    zh: "逐日号 · 瓶中帆船动画",
    description:
      "A voxel ship sails a small ocean inside a glass bottle. Drag to look around, click the water to make waves and switch day and night. By 白龙娘 on 粑猪游戏厅, made with GPT-6.3 Astra. Runs offline.",
    descriptionZh:
      "体素小船在玻璃瓶里的海洋中航行，可拖动环视、点水起浪、切换日夜。白龙娘发布于粑猪游戏厅，由 GPT-6.3 Astra 生成，离线运行。",
    controls:
      "Drag to look around, scroll to zoom, click the water to make waves. Space plays or pauses, N switches day and night, 1–5 change the view.",
    controlsZh:
      "拖动环视，滚轮缩放，单击水面激起波纹。空格播放或暂停，N 切换日夜，1–5 切换视角。",
    pointerLock: false,
    genre: false,
    three: three180,
    language: "zh",
    mark: '<g fill="currentColor" stroke="none"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.4" d="M5 5.4h9.2c1.6 0 2.5 1 3.2 2.4l.6 1.7h1v5h-1l-.6 1.7c-.7 1.4-1.6 2.4-3.2 2.4H5a3 3 0 0 1-3-3V8.4a3 3 0 0 1 3-3z"/><rect x="19.6" y="9" width="2.9" height="6" rx=".8"/><path d="M3.4 14.2c1.4-.8 2.8-.9 4.2-.2 1.4.7 2.8.7 4.2 0s2.8-.7 4.2 0v1.8c0 .9-.6 1.6-1.4 1.6H5c-.9 0-1.6-.7-1.6-1.6z" opacity=".45"/><path d="M4.8 12.6h9.4l-1.3 1.9H6.2z"/><rect x="6.6" y="8.6" width="2.6" height="3.4" rx=".3"/><rect x="9.8" y="7" width="3.1" height="5" rx=".3"/><circle cx="15" cy="8.6" r="1.2" opacity=".5"/></g>',
  },
  {
    slug: "bazhu-musa",
    ...first,
    kind: "animations",
    id: "70a9fd33779b38da",
    name: "Arc · Banana Epic Film",
    zh: "弧光 · 香蕉史诗短片",
    description:
      "A wordless short film seen by a banana, from the rainforest to tables around the world, with music and sound made in code. By 白龙娘 on 粑猪游戏厅, made with GPT-6.3 Astra. Runs offline.",
    descriptionZh:
      "以一根香蕉的视角，讲述香蕉从热带雨林走上全球餐桌的无对白短片，配乐由代码实时生成。白龙娘发布于粑猪游戏厅，由 GPT-6.3 Astra 生成，离线运行。",
    controls:
      "Select play or press Space to start the film. Space pauses and resumes it.",
    controlsZh: "点击播放或按空格开始放映，空格暂停和继续。",
    pointerLock: false,
    genre: false,
    three: null,
    language: "zh",
    mark: '<g fill="currentColor" stroke="none"><circle cx="16.4" cy="8" r="4.4" opacity=".35"/><path d="M2 19.6c2.4-1.4 4.8-1.6 7.2-.4s4.8 1.2 7.2 0 3.6-1.2 5.6-.4V22H2z" opacity=".45"/><rect x="9.7" y="9.4" width="1.4" height="7"/><path d="M10.2 10.8C7.6 7.4 5 6 2.4 6.2c1 2.6 3.6 4.6 7.8 4.6z"/><path d="M10.6 11.4c2.4-2.8 5.6-4 9.4-3.6-1.6 2.6-5 4-9.4 3.6z"/><path d="M10.2 10.2c-.6-3.4.4-6.2 3-8 .8 3-.2 6-3 8z"/><path d="M7.6 16.2h5.6l1 5H6.6z"/><rect x="7.2" y="15.4" width="6.4" height="1.2" rx=".5"/></g>',
  },
  {
    slug: "bazhu-tide-rider",
    ...first,
    kind: "animations",
    id: "8111d6ddb4ea2cb0",
    name: "Tide Rider · 3D Pelican",
    zh: "逐潮 · 3D 鹈鹕动画",
    description:
      "A white pelican pedals a vintage bicycle along the coast in 3D. Orbit the camera, change the speed and switch the light. By 白龙娘 on 粑猪游戏厅, made with GPT-6.3 Astra. Runs offline.",
    descriptionZh:
      "白鹈鹕骑着复古自行车沿海岸前行的 3D 场景，可环绕视角、调整车速、切换光照。白龙娘发布于粑猪游戏厅，由 GPT-6.3 Astra 生成，离线运行。",
    controls:
      "Drag to orbit, scroll to zoom. Space pauses, ←/→ change the speed, 1–6 change the camera, L switches the light.",
    controlsZh:
      "拖动旋转，滚轮缩放。空格暂停，←/→ 调速，1–6 切换机位，L 切换光照。",
    pointerLock: false,
    genre: false,
    three: three160,
    language: "zh",
    mark: '<g fill="currentColor" stroke="none"><path d="M18.6 2.6v4.8h3.2z" opacity=".45"/><path fill-rule="evenodd" d="M4.6 21.4c-.2-4 .3-7.6 1.6-10.6C7.2 8.4 8.8 6.8 11 6.6c1.9-.1 3.2 1 3.6 2.4L10 12.4c-.7 3-.7 6-.1 9zm6.2-12.6a.9.9 0 1 0 1.8 0 .9.9 0 1 0-1.8 0z"/><path d="M13.6 8.4 21.8 13.8c.3.2.2.7-.2.7l-9-2.6z"/><path d="M10 11.8c3.6.4 7.4 1.4 11.6 3-2.4 2.6-6.4 3.2-9.4 2.4-1.6-.4-2.6-1.8-2.2-5.4z" opacity=".6"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M8.2 7.6 6.6 5.2M9.4 6.9 8.6 4.4"/></g>',
  },
  {
    slug: "bazhu-northern-tour",
    version: "0.1.0-rc.4",
    workbenchVersion: "2026.12.15.3",
    kind: "animations",
    id: "a02d541adc0853ba",
    name: "Northern Tour · Royal Ride",
    zh: "北巡 · 秦始皇骑北极熊",
    description:
      "A 2D SVG animation of Qin Shi Huang riding a polar bear across the snow. By 白龙娘 on 粑猪游戏厅, made with GPT-6.3 Astra. Runs offline.",
    descriptionZh:
      "秦始皇骑北极熊踏雪北巡的 2D SVG 动画。白龙娘发布于粑猪游戏厅，由 GPT-6.3 Astra 生成，离线运行。",
    controls: "The animation plays on its own.",
    controlsZh: "动画自动播放。",
    pointerLock: false,
    genre: false,
    three: null,
    language: "zh",
    mark: '<g fill="currentColor" stroke="none"><circle cx="18" cy="6.4" r="4" opacity=".35"/><path d="M8.8 8C7 8.6 5.4 9 3.6 8.8c.8 1.3 2.6 2.1 5 2z" opacity=".55"/><path d="M2.6 15.6c0-2.6 2.2-4.5 5-4.5h7.2c1.1-1 2.4-1.6 3.8-1.6 1.6 0 2.6.9 3.2 2.2l.9.5c.4.2.4.8 0 1l-1.7.6c-.6 1.1-1.7 1.6-3 1.7V20h-2v-3.3l-.8-.5h-4V20H9.1v-3.6c-.9 0-1.7-.2-2.4-.5L5.6 20H3.5l.7-4c-.8-.3-1.6-.2-1.6-.4z"/><circle cx="17.6" cy="9.8" r=".9"/><path d="M8 11.4 8.7 7.4c.1-.6.6-1 1.2-1h1.4c.6 0 1.1.4 1.2 1l.7 4z"/><circle cx="10.6" cy="5" r="1.4"/><rect x="7.8" y="2.4" width="5.6" height="1.2" rx=".3"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width=".8" d="M8.4 3.6v1.6M12.8 3.6v1.6"/></g>',
  },
  {
    slug: "bazhu-pelican-svg",
    ...first,
    kind: "animations",
    id: "dacce0be022b2b5f",
    name: "Pelican on a Bike · Cartoon",
    zh: "鹈鹕骑自行车 · 动画",
    description:
      "A 2D SVG animation of a pelican riding a bicycle. Click or press Space to make it react. By 白龙娘 on 粑猪游戏厅, made with Gemini 4 Krypton. Runs offline.",
    descriptionZh:
      "鹈鹕骑自行车的 2D SVG 动画，点击画面或按空格互动。白龙娘发布于粑猪游戏厅，由 Gemini 4 Krypton 生成，离线运行。",
    controls: "Click the picture or press Space to interact.",
    controlsZh: "点击画面或按空格互动。",
    pointerLock: false,
    genre: false,
    three: null,
    language: "zh",
    mark: '<g fill="currentColor" stroke="none"><circle cx="6" cy="17.4" r="3.6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><circle cx="18" cy="17.4" r="3.6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.4" d="m6 17.4 4-5.6h6.2l1.8 5.6M10 11.8l2.6 5.6M16.2 11.8l.8-2.4h1.6"/><rect x="17.2" y="9.8" width="3.4" height="2.6" rx=".5" opacity=".55"/><ellipse cx="10.6" cy="9.4" rx="3.8" ry="2.6"/><path fill-rule="evenodd" d="M12.2 7.8c.6-1.8.7-3.1.4-4.4.6-1 2.2-1 2.8.1l.1.6 5.8 1c.3 0 .3.5 0 .6l-5.6 1.4c-.7.4-1.3 1-1.5 1.7zm1.4-4.2a.6.6 0 1 0 1.2 0 .6.6 0 1 0-1.2 0z"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.2" d="m11.2 11.8 1.4 5.6"/></g>',
  },
  {
    slug: "bazhu-sea-breeze",
    ...first,
    kind: "animations",
    id: "e684b6d1a8bd365d",
    name: "Sea Breeze · Pelican Ride",
    zh: "乘着海风 · 鹈鹕骑行动画",
    description:
      "A short SVG animation of a pelican cycling along the sea in the breeze. By 白龙娘 on 粑猪游戏厅, made with GPT-6.3 Astra. Runs offline.",
    descriptionZh:
      "鹈鹕迎着海风沿海骑行的 SVG 短动画。白龙娘发布于粑猪游戏厅，由 GPT-6.3 Astra 生成，离线运行。",
    controls: "The animation plays on its own. Space pauses and resumes it.",
    controlsZh: "动画自动播放，空格暂停和继续。",
    pointerLock: false,
    genre: false,
    three: null,
    language: "zh",
    mark: '<g fill="currentColor" stroke="none"><path d="M8 14.4 2.4 12.6l1.4 1.8-1.6 1.2 6 .8z" opacity=".55"/><path d="M7.6 6.4C8 4.6 9.6 3.4 11.6 3.4s3.6 1.2 4 3z"/><circle cx="11.6" cy="2.6" r="1.1"/><path fill-rule="evenodd" d="M7.8 7.4c0-.4.3-.7.7-.7h6.2c.4 0 .7.3.7.7 0 1.2-.3 2.2-.8 3.1l7.4 1.4c.4.1.4.6 0 .7l-7.6 2.4c-.6 1.6-.8 3.6-.7 6.4H8.4c-.5-2.4-.7-5-.5-7.4-.2-1.6-.2-4.4-.1-6.6zm3.2 1.4a.85.85 0 1 0 1.7 0 .85.85 0 1 0-1.7 0z"/><path d="m14 12.6 7.4-.2c-1.4 2-4.4 3.4-7.6 3.4z" opacity=".6"/><rect x="7.6" y="6.4" width="8" height="1" opacity=".5"/></g>',
  },
  {
    slug: "bazhu-petal-tide",
    ...first,
    kind: "animations",
    id: "fdd5de2cfcca7abc",
    name: "Petal Tide · Voxel Sakura",
    zh: "Petal Tide · 体素樱花园",
    description:
      "A voxel pagoda garden with cherry blossoms in 3D. Drag to orbit and scroll to zoom. By 白龙娘 on 粑猪游戏厅, made with GPT-6.3 Astra. Runs offline.",
    descriptionZh:
      "樱花环绕的体素宝塔庭园 3D 场景，拖动环视、滚轮缩放。白龙娘发布于粑猪游戏厅，由 GPT-6.3 Astra 生成，离线运行。",
    controls: "Drag to orbit, scroll or pinch to zoom.",
    controlsZh: "拖动环视，滚轮或双指缩放。",
    pointerLock: false,
    genre: false,
    three: three160,
    language: "en",
    mark: '<g fill="currentColor" stroke="none"><path d="M2 14.4a3 3 0 0 1 2.2-4.9 3.2 3.2 0 0 1 4.8.6 2.9 2.9 0 0 1-.2 5.6H3.8A1.8 1.8 0 0 1 2 14.4zM22 14.4a3 3 0 0 0-2.2-4.9 3.2 3.2 0 0 0-4.8.6 2.9 2.9 0 0 0 .2 5.6h5A1.8 1.8 0 0 0 22 14.4z" opacity=".4"/><rect x="11.4" y="1.8" width="1.2" height="3.4"/><path d="M8.4 5.2h7.2l1.6 1.5H6.8zM7.4 8.4h9.2l1.8 1.5H5.6zM6.4 11.6h11.2l1.9 1.6H4.5zM5.4 15h13.2l2 1.7H3.4z"/><path d="M9.4 6.7h5.2v1.7H9.4zM8.6 9.9h6.8v1.7H8.6zM7.8 13.2h8.4v1.8H7.8zM7.2 16.7h9.6v2.6H7.2z" opacity=".55"/><rect x="4.8" y="19.3" width="14.4" height="1.6" rx=".4"/></g>',
  },
];
