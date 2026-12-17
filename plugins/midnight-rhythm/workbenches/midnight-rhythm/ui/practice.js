"use strict";

// Practice uses the original song timeline. Only the playback clock changes rate.
// A four-bar phrase always owns both notes of a chord and the tail of its holds.
let drill = null;
const tempo = () => drill?.rate ?? 1;
const trackOrigin = () => drill?.from ?? 0;
const trackEnd = () => drill?.to ?? duration;
const stamp = (s) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
function phrases() {
  const groups = [];
  for (const note of chart) (groups[note.phrase] ??= []).push(note);
  return groups.filter(Boolean).map((slice, index) => {
    const first = slice[0].time;
    const last = Math.max(...slice.map((n) => n.time + n.length));
    return {
      slice,
      first,
      from: Math.max(0, first - 2 * beat),
      to: Math.min(duration, last + beat),
      index,
    };
  });
}
for (const [key, label] of Object.entries(
  zh
    ? {
        practice: "分段练习",
        "trainer-title": "分段练习",
        "trainer-copy": "每段提前两拍进入。结束后可以重练，成绩不计入纪录。",
        "part-label": "乐段",
        "speed-label": "速度",
        "cancel-practice": "取消",
        "run-practice": "开始练习",
      }
    : {
        practice: "Practice",
        "trainer-title": "Phrase practice",
        "trainer-copy":
          "Listen for two beats before your first note. Repeat as needed. Practice scores stay separate.",
        "part-label": "Phrase",
        "speed-label": "Tempo",
        "cancel-practice": "Cancel",
        "run-practice": "Start practice",
      },
))
  $(key).textContent = label;
$("practice").onclick = () => {
  const parts = phrases();
  const suggested =
    drill?.index ??
    parts.findIndex((part) => part.slice.some((n) => missedTimes.has(n.time)));
  $("part").replaceChildren(
    ...parts.map(({ first, to, index, slice }) => {
      const option = document.createElement("option");
      option.value = String(index);
      const failures = slice.filter((n) => missedTimes.has(n.time)).length;
      option.textContent =
        index +
        1 +
        " · " +
        stamp(first) +
        " – " +
        stamp(to) +
        (failures ? (zh ? " · 有漏拍" : " · Missed notes") : "");
      return option;
    }),
  );
  $("part").selectedIndex = Math.max(0, suggested);
  $("trainer").showModal();
};
$("cancel-practice").onclick = () => $("trainer").close();
$("run-practice").onclick = () => {
  drill = {
    ...phrases()[$("part").selectedIndex],
    rate: Number($("speed").value),
  };
  $("trainer").close();
  start();
};
