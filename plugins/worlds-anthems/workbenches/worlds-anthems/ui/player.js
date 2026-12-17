import { requests } from "./queue.js";
import { collection, adjacent } from "./collection.js";
import { showWaveform } from "./waveforms.js";
import { tracks, trackUrl, playerUrl } from "./tracks.js";
import { openLocalTrack } from "./local-track.js";
import { openWidget } from "./widget.js";

const $ = (id) => document.getElementById(id);
let hostLanguage = "";
try {
  hostLanguage =
    window.parent === window ? "" : window.parent.document.documentElement.lang;
} catch {}
const zh = (
  new URLSearchParams(location.search).get("lang") ||
  hostLanguage ||
  navigator.language
).startsWith("zh");
document.documentElement.lang = zh ? "zh-CN" : "en";
const labels = zh
  ? {
      title: "全球总决赛主题曲",
      list: "历届曲目",
      loading: "正在连接 SoundCloud…",
      ready: "可以播放",
      playing: "正在播放",
      paused: "已暂停",
      ended: "播放结束",
      waiting: "正在请求播放…",
      failed: "内嵌播放不可用。",
      retry: "重试",
      localFailed: "本地音频无法播放。",
      localSlow: "本地音频加载超时。",
      slow: "SoundCloud 尚未响应。",
      previous: "上一首",
      next: "下一首",
      play: "播放",
      pause: "暂停",
      mute: "静音",
      unmute: "取消静音",
      volume: "音量",
      seek: "播放进度",
      edition: "2020 年改编版",
      link: "在 SoundCloud 打开",
    }
  : {
      title: "Worlds Anthems",
      list: "Season playlist",
      loading: "Connecting to SoundCloud…",
      ready: "Ready",
      playing: "Playing",
      paused: "Paused",
      ended: "Finished",
      waiting: "Requesting playback…",
      failed: "Embedding is unavailable.",
      retry: "Retry",
      localFailed: "The local audio file could not be played.",
      localSlow: "The local audio is taking too long to load.",
      slow: "SoundCloud has not responded.",
      previous: "Previous track",
      next: "Next track",
      play: "Play",
      pause: "Pause",
      mute: "Mute",
      unmute: "Unmute",
      volume: "Volume",
      seek: "Playback position",
      edition: "2020 arrangement",
      link: "Open on SoundCloud",
    };
document.title = labels.title;
document.querySelector("h1").textContent = labels.title;
$("playlist-title").textContent = labels.list;
for (const id of ["previous", "next", "volume", "seek"])
  $(id).setAttribute("aria-label", labels[id]);
$("origin").setAttribute("aria-label", labels.link);
const local = {
  name: "Northbound",
  artist: "PenguinHarness",
  year: "2026",
  season: zh ? "原创" : "Original",
  shade: "#87c5b6",
  recording: "northbound",
};
const library = [
  ...tracks,
  local,
  { ...local, name: "Afterglow", shade: "#e7af8b", recording: "afterglow" },
  {
    name: "Virtual Rush",
    artist: "Vitalezzz",
    year: "2025",
    season: "CC0",
    shade: "#8cd5ff",
    recording: "virtual-rush",
  },
];
let repeat = false,
  single = false,
  savedQueue = false;
$("retry").querySelector("span").textContent = labels.retry;
$("retry").onclick = () => select(choice, true);
$("fallback").textContent = zh ? "播放离线音乐" : "Play offline";
$("fallback").onclick = () => {
  savedQueue = false;
  queue.reset();
  select(library.length - 1, true);
};
$("repeat").querySelector("span").textContent = zh
  ? "循环列表"
  : "Repeat playlist";
$("repeat-one").querySelector("span").textContent = zh
  ? "单曲循环"
  : "Repeat track";
for (const name of ["repeat", "repeat-one"]) {
  $(name).setAttribute("aria-label", $(name).textContent.trim());
  $(name).onclick = () => {
    repeat = name === "repeat" && !repeat;
    single = name === "repeat-one" && !single;
    $("repeat").setAttribute("aria-pressed", String(repeat));
    $("repeat-one").setAttribute("aria-pressed", String(single));
    updateQueue();
  };
}
$("offline-title").textContent = zh ? "离线曲库" : "Offline collection";

let choice = 0,
  ready = false,
  playing = false,
  duration = 0,
  volume = 70,
  lastVolume = 70;
let currentTime = 0,
  lastCheck = 0;
const resumeKey = "worlds-anthems.resume";
function bookmark() {
  if (!ready || !duration) return;
  const track = library[choice];
  const key = track.recording || track.soundcloudId;
  try {
    if (currentTime > 3000 && currentTime < duration - 3000) {
      localStorage.setItem(
        resumeKey,
        JSON.stringify({ key, ms: Math.floor(currentTime) }),
      );
    } else if (JSON.parse(localStorage.getItem(resumeKey))?.key === key) {
      localStorage.removeItem(resumeKey);
    }
  } catch {}
}
function offerResume() {
  try {
    const { key, ms } = JSON.parse(localStorage.getItem(resumeKey)) ?? {};
    const index = library.findIndex(
      (track) => (track.recording || track.soundcloudId) === key,
    );
    if (
      index < 0 ||
      !Number.isSafeInteger(ms) ||
      ms <= 3000 ||
      (!library[index].recording && navigator.onLine === false)
    )
      return;
    $("resume").textContent =
      (zh ? "继续收听 · " : "Resume · ") +
      library[index].name +
      " · " +
      format(ms);
    $("resume").hidden = false;
    $("resume").onclick = () => {
      queue.reset();
      savedQueue = false;
      select(index, true, ms);
      $("resume").hidden = true;
    };
  } catch {}
}
window.addEventListener("pagehide", bookmark);
let widget = null,
  timer,
  dragging = false,
  pendingSeek = null,
  seekTimer;
const format = (ms) =>
  Math.floor(ms / 60000) +
  ":" +
  String(Math.floor(ms / 1000) % 60).padStart(2, "0");
function state(message, canRetry = false) {
  $("status").textContent = message;
  $("retry").hidden = !canRetry;
  $("fallback").hidden = !canRetry || !!library[choice].recording;
}
function volumeTo(n) {
  volume = Math.max(0, Math.min(100, n));
  $("volume").value = String(volume);
  $("mute").classList.toggle("is-muted", volume === 0);
  $("mute").setAttribute("aria-label", volume ? labels.mute : labels.unmute);
  if (ready) widget.send("setVolume", volume);
}
function playButton() {
  document.body.classList.toggle("playing", playing);
  $("play").disabled = !ready;
  $("play").setAttribute("aria-label", playing ? labels.pause : labels.play);
}
function queued(direction = 1, manual = false) {
  if (single && !manual) return choice;
  const pending = queue.next();
  if (direction > 0 && pending !== undefined) return pending;
  const base = queue.base(choice);
  if (direction < 0 && base !== choice) return base;
  const indices = catalog.entries(savedQueue, !!library[base].recording);
  const afterRequests = adjacent(
    queue.remaining(indices),
    base,
    direction,
    false,
  );
  if (afterRequests !== undefined) return afterRequests;
  if (manual || repeat) return direction > 0 ? indices[0] : indices.at(-1);
  return undefined;
}
function updateQueue() {
  const next = library[queued()];
  const message = [];
  if (savedQueue) message.push(zh ? "收藏" : "Favorites");
  if (next)
    message.push(
      (single
        ? zh
          ? "单曲循环 · "
          : "On repeat · "
        : zh
          ? "接下来播放 · "
          : "Up next · ") + next.name,
    );
  $("up-next").hidden = !message.length;
  $("up-next").textContent = message.join(" / ");
}
function position(value) {
  const clock = format(value);
  if ($("position").textContent !== clock) $("position").textContent = clock;
  if ($("seek").getAttribute("aria-valuetext") !== clock)
    $("seek").setAttribute("aria-valuetext", clock);
  $("progress").setAttribute(
    "width",
    duration ? 720 * Math.min(value / duration, 1) : 0,
  );
}
function select(index, start = false, resumeAt = 0) {
  if (start) $("resume").hidden = true;
  currentTime = 0;
  $("seek-hint").hidden = true;
  widget?.close();
  const track = library[index];
  dragging = false;
  pendingSeek = null;
  clearTimeout(seekTimer);
  choice = index;
  clearTimeout(timer);
  ready = false;
  playing = false;
  duration = 0;
  widget = null;
  showWaveform(track.recording);
  position(0);
  $("duration").textContent = "–:––";
  $("seek").disabled = true;
  $("seek").value = "0";
  state(
    track.recording
      ? zh
        ? "正在加载本地音频…"
        : "Loading local audio…"
      : labels.loading,
  );
  playButton();
  $("track-title").textContent = track.name;
  const cover = document.querySelector(".sleeve-copy");
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    cover.animate(
      [
        { opacity: 0, transform: "translateY(10px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 330, easing: "ease-out" },
    );
  updateQueue();
  $("credit").hidden = track.recording !== "virtual-rush";
  $("artist").textContent = track.artist;
  $("edition").textContent =
    track.season +
    " / " +
    track.year +
    (track.edition ? " · " + labels.edition : "");
  $("origin").hidden = !!track.recording;
  if (!track.recording) $("origin").href = trackUrl(track);
  $("embed").hidden = !!track.recording;
  document.documentElement.style.setProperty("--accent", track.shade);
  catalog.show(index);
  // Each load has its own frame so late callbacks from the previous track cannot change this one.
  $("embed").replaceChildren();
  timer = setTimeout(() => {
    if (!ready) state(track.recording ? labels.localSlow : labels.slow, true);
  }, 10000);
  let failed = false;
  function restorePosition() {
    if (resumeAt && ready && duration) {
      if (resumeAt < duration - 3000) seekTo(resumeAt);
      resumeAt = 0;
    }
  }
  function receive(event, value) {
    if (failed || index !== choice) return;
    switch (event) {
      case "READY":
        clearTimeout(timer);
        ready = true;
        volumeTo(volume);
        playButton();
        state(labels.ready);
        restorePosition();
        if (start) requestPlay();
        break;
      case "DURATION":
        if (Number.isFinite(value) && value > 0) {
          duration = value;
          $("duration").textContent = format(value);
          $("seek").max = String(value);
          $("seek").disabled = false;
          restorePosition();
        }
        break;
      case "PLAY":
      case "PAUSE":
        clearTimeout(timer);
        playing = event === "PLAY";
        if (playing) $("resume").hidden = true;
        else bookmark();
        playButton();
        state(playing ? labels.playing : labels.paused);
        break;
      case "FINISH":
        playing = false;
        playButton();
        state(labels.ended);
        currentTime = duration;
        bookmark();
        {
          const next = queued();
          if (!single && next !== undefined && queue.next() === next) {
            queue.take(next, choice);
            select(next, true);
          } else if (next === choice) {
            pendingSeek = null;
            $("seek").value = "0";
            position(0);
            widget.send("seekTo", 0);
            requestPlay();
          } else if (next !== undefined) {
            queue.reset();
            select(next, true);
          }
        }
        break;
      case "PLAY_REJECTED":
        clearTimeout(timer);
        playing = false;
        playButton();
        state(labels.ready);
        break;
      case "PLAY_PROGRESS":
      case "SEEK":
        if (
          dragging ||
          (pendingSeek !== null && Math.abs(value - pendingSeek) > 1500)
        )
          break;
        if (Number.isFinite(value) && value >= 0) {
          pendingSeek = null;
          currentTime = value;
          if (event === "SEEK" || performance.now() - lastCheck > 5000) {
            bookmark();
            lastCheck = performance.now();
          }
          position(value);
          $("seek").value = String(value);
        }
        break;
      case "ERROR":
        failed = true;
        clearTimeout(timer);
        ready = false;
        playing = false;
        playButton();
        $("seek").disabled = true;
        $("embed").hidden = true;
        state(track.recording ? labels.localFailed : labels.failed, true);
        break;
    }
  }
  if (track.recording) {
    widget = openLocalTrack(track.recording, receive);
  } else {
    const frame = document.createElement("iframe");
    frame.title = "SoundCloud · " + track.name;
    $("embed").append(frame);
    widget = openWidget(frame, playerUrl(track), receive);
  }
}
function requestPlay() {
  if (!ready) return;
  state(labels.waiting);
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (!playing)
      state(library[choice].recording ? labels.localSlow : labels.slow, true);
  }, 6000);
  widget.send("play");
}
function toggle() {
  if (!ready) return;
  if (playing) widget.send("pause");
  else requestPlay();
}
function step(delta) {
  const next = queued(delta, true);
  if (next !== undefined) {
    if (delta > 0 && queue.next() === next) queue.take(next, choice);
    else queue.reset();
    select(next, playing);
  }
}
const catalog = collection(
  library,
  zh,
  (index, favorites, forcePlay) => {
    queue.reset();
    const changeContext = favorites !== savedQueue;
    savedQueue = favorites;
    if (index === choice && ready && !forcePlay) {
      if (!changeContext || !playing) toggle();
      updateQueue();
    } else select(index, true);
    if (matchMedia("(max-width:700px)").matches) {
      document.querySelector("header").scrollIntoView({ block: "start" });
    }
  },
  () => {
    if (savedQueue && !catalog.entries(true).length) savedQueue = false;
    queue.refresh();
    updateQueue();
  },
);
const queue = requests(library, zh, updateQueue, (index) => {
  queue.take(index, choice);
  select(index, true);
});
$("play").onclick = toggle;
$("previous").onclick = () => step(-1);
$("next").onclick = () => step(1);
$("mute").onclick = () => {
  if (volume) {
    lastVolume = volume;
    volumeTo(0);
  } else volumeTo(lastVolume);
};
$("volume").oninput = (event) => volumeTo(Number(event.target.value));
const seek = $("seek");
// Native range dragging previews a position. Commit just once when released.
// A first seek can still be in flight when a second keyboard step arrives.
function hint(value) {
  if (!duration || seek.disabled) return;
  const label = $("seek-hint");
  label.textContent = format(value);
  label.style.left =
    "clamp(25px," + (100 * value) / duration + "%,100% - 25px)";
  label.hidden = false;
}
seek.onpointerdown = () => {
  dragging = true;
};
seek.onpointermove = (event) => {
  if (dragging) hint(Number(seek.value));
  else if (event.pointerType === "mouse") {
    const box = seek.getBoundingClientRect();
    hint(
      Math.max(
        0,
        Math.min(duration, (duration * (event.clientX - box.left)) / box.width),
      ),
    );
  }
};
seek.onpointerleave = () => {
  if (!dragging) $("seek-hint").hidden = true;
};
seek.onpointerup =
  seek.onpointercancel =
  seek.onlostpointercapture =
    () => {
      dragging = false;
      $("seek-hint").hidden = true;
    };
seek.oninput = () => {
  position(Number(seek.value));
  if (dragging) hint(Number(seek.value));
};
function seekTo(target) {
  if (!ready || !duration) return;
  pendingSeek = Math.max(0, Math.min(duration, Math.round(target)));
  seek.value = String(pendingSeek);
  position(pendingSeek);
  currentTime = pendingSeek;
  widget.send("seekTo", pendingSeek);
  clearTimeout(seekTimer);
  seekTimer = setTimeout(() => {
    pendingSeek = null;
  }, 1500);
}
seek.onchange = () => seekTo(Number(seek.value));
seek.onkeydown = (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const jump = event.shiftKey ? 10000 : 1000;
  const steps = {
    ArrowRight: jump,
    ArrowLeft: -jump,
    ArrowUp: jump,
    ArrowDown: -jump,
    PageUp: 10000,
    PageDown: -10000,
  };
  if (Object.hasOwn(steps, event.key)) {
    event.preventDefault();
    seekTo(Number(seek.value) + steps[event.key]);
  }
};
document.addEventListener("keydown", (event) => {
  if (
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.target.closest(
      "input,textarea,select,a,button,[contenteditable=true]",
    )
  )
    return;
  const actions = {
    " ": toggle,
    j: () => seekTo(currentTime - 10000),
    k: toggle,
    l: () => seekTo(currentTime + 10000),
    m: () => $("mute").click(),
    ArrowLeft: () => step(-1),
    ArrowRight: () => step(1),
    ArrowUp: () => volumeTo(volume + 5),
    ArrowDown: () => volumeTo(volume - 5),
  };
  if (Object.hasOwn(actions, event.key)) {
    event.preventDefault();
    if (!event.repeat || ["j", "l", "ArrowUp", "ArrowDown"].includes(event.key))
      actions[event.key]();
  }
});
volumeTo(volume);
select(navigator.onLine === false ? tracks.length : 0);

offerResume();
