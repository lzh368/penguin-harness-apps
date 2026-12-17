"use strict";

const $ = (id) => document.getElementById(id);
const zh = (() => {
  try {
    return (
      (window.parent !== window &&
        window.parent.document.documentElement.lang) ||
      navigator.language
    ).startsWith("zh");
  } catch {
    return navigator.language.startsWith("zh");
  }
})();
const words = zh
  ? {
      name: "企鹅午夜节拍",
      released: "提前松开",
      play: "开始演奏",
      loading: "正在加载音轨…",
      pause: "暂停",
      resume: "继续演奏",
      restart: "重新开始",
      complete: "演奏结束",
      paused: "已暂停",
      intro: "音符到达星门时击打，遇到光带按住到尾端。",
      wait: "准备好时，从刚才的节拍继续。",
      score: "得分",
      combo: "连击",
      best: "最长连击",
      fly: "腾空挥拳",
      sled: "贴地滑铲",
      sound: "声音",
      routes: ["夜战", "飞驰", "原野疾行", "冲线时刻", "虚拟冲刺"],
      stations: ["发车", "灯市", "跨江桥", "终点站"],
      hold: "长按",
      held: "长音",
      stray: "空拍",
      early: "偏早",
      late: "偏晚",
      accuracy: "准确率",
      record: "本档最高",
      practice: "练习",
      clear: "通关",
      again: "再演奏一次",
      error: "音频无法启动，请重试。",
      scenery: "上下两条节奏轨道",
    }
  : {
      name: "Midnight Rhythm",
      released: "Released early",
      play: "Play track",
      loading: "Loading audio…",
      pause: "Pause",
      resume: "Resume",
      restart: "Restart",
      complete: "Track complete",
      paused: "Paused",
      intro: "Hit notes at the star gate. Hold ribbons to the end.",
      wait: "Pick up from the same beat when you are ready.",
      score: "Score",
      combo: "Combo",
      best: "Best combo",
      fly: "Uppercut",
      sled: "Slide kick",
      sound: "Sound",
      routes: [
        "Hard Battle 2",
        "Pure Raceway",
        "Plains Stage",
        "Finish line",
        "Virtual Rush",
      ],
      stations: ["Departure", "Lantern market", "River bridge", "Terminus"],
      hold: "Hold",
      held: "Holds",
      stray: "Off beat",
      early: "Early",
      late: "Late",
      accuracy: "Accuracy",
      record: "Route best",
      practice: "Practice",
      clear: "Cleared",
      again: "Play again",
      error: "Audio could not start. Try again.",
      scenery: "Upper and lower rhythm lanes",
    };
document.documentElement.lang = zh ? "zh" : "en";
document.title = words.name;
for (const [id, key] of [
  ["name", "name"],
  ["fly", "fly"],
  ["sled", "sled"],
  ["scoreLabel", "score"],
  ["comboLabel", "combo"],
  ["pause", "pause"],
  ["retry", "restart"],
])
  $(id).textContent = words[key];
$("scene").setAttribute("aria-label", words.scenery);
