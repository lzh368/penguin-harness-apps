"use strict";

// The recording is the only transport. AudioContext plays short percussion
// samples on input, never a competing timeline for the backing track.
let audio = null,
  music = null,
  bus = null,
  muted = false;
const elapsed = () => music?.currentTime ?? 0;
const chartTime = () => Math.max(0, elapsed() - (offsetMs * tempo()) / 1000);
const sounds = new Map();

// Cache the kick, rimshot and accent layers once per sample rate. All attacks
// have a very short ramp and finite tails, including the chord and fever cues.
function percussion(kind) {
  const rate = audio.sampleRate,
    key = rate + kind;
  if (sounds.has(key)) return sounds.get(key);
  const kick = kind === "kick",
    clap = kind === "clap",
    enter = kind === "fever";
  const seconds = enter ? 0.34 : kick ? 0.14 : clap ? 0.088 : 0.145;
  const clip = audio.createBuffer(1, Math.ceil(rate * seconds), rate);
  const data = clip.getChannelData(0);
  let prev = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate,
      noise = Math.random() * 2 - 1;
    const high = (noise - prev) * 0.5;
    prev = noise;
    const tail = Math.min(1, (seconds - t) / 0.008);
    const body = (pitch, drop, tau) =>
      Math.sin(
        2 * Math.PI * (pitch * t + drop * tau * (1 - Math.exp(-t / tau))),
      );
    let value;
    if (kick)
      value =
        0.74 * body(68, 245, 0.014) * Math.exp(-t * 26) +
        0.8 * high * Math.exp(-t * 154);
    else if (clap)
      value =
        0.65 * body(228, 445, 0.007) * Math.exp(-t * 52) +
        0.84 * high * Math.exp(-t * 40);
    else {
      value = 0;
      const pitches = enter ? [659, 988, 1318, 1976] : [988, 1480];
      for (let j = 0; j < pitches.length; j++) {
        const dt = t - j * (enter ? 0.04 : 0.013);
        if (dt >= 0)
          value +=
            0.28 *
            Math.sin(2 * Math.PI * pitches[j] * dt) *
            Math.exp(-(enter ? 17 : 27) * dt);
      }
    }
    data[i] = value * tail * Math.min(1, t / 0.0008);
  }
  sounds.set(key, clip);
  return clip;
}
function hitSound(lane, kind, combo) {
  if (muted || !audio || !bus) return;
  function play(name, volume) {
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = percussion(name);
    gain.gain.value = volume;
    source.connect(gain).connect(bus);
    source.start();
  }
  if (kind !== "hold")
    play(lane ? "kick" : "clap", kind === "great" ? 0.48 : 0.72);
  if (combo === 15 && kind !== "hold") play("fever", 0.56);
  else if (kind === "hold" || kind === "chord" || combo % 10 === 0)
    play("chime", 0.46);
}
function syncSound() {
  if (music) music.muted = muted;
  if (bus) bus.gain.setTargetAtTime(muted ? 0 : 0.64, audio.currentTime, 0.015);
  $("sound").setAttribute("aria-pressed", String(!muted));
  $("sound").innerHTML = muted
    ? '<svg aria-hidden="true"><use href="#i-muted"/></svg>'
    : '<svg aria-hidden="true"><use href="#i-volume"/></svg>';
}
$("sound").onclick = () => {
  muted = !muted;
  if (muted) stopPreview();
  setListening(false);
  syncSound();
};
syncSound();

function stopSound() {
  if (music) {
    music.pause();
    music.removeAttribute("src");
    music.load();
    music = null;
  }
  if (audio && audio.state !== "closed") void audio.close().catch(() => {});
  audio = bus = null;
}
function prepareSound() {
  stopSound();
  music = new Audio(clubTracks[route].file);
  music.volume = 0.72;
  music.playbackRate = tempo();
  music.preservesPitch = true;
  if (drill) music.currentTime = trackOrigin();
  audio = new (window.AudioContext || window.webkitAudioContext)({
    latencyHint: "interactive",
  });
  bus = audio.createGain();
  bus.connect(audio.destination);
  for (const kind of ["clap", "kick", "chime", "fever"]) percussion(kind);
  syncSound();
}
async function resumeSound() {
  // A media promise can stay pending indefinitely if the workbench stops serving bytes.
  // Start both operations inside the original input gesture for mobile audio policies.
  const context = audio;
  let timeout;
  try {
    await Promise.race([
      Promise.all([audio.resume(), music?.play()]),
      new Promise((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error("Audio start timeout")),
          10000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
  if (context !== audio) return;
  if (music && Number.isFinite(music.duration)) duration = music.duration;
}
function pauseSound() {
  music?.pause();
  if (audio?.state === "running") void audio.suspend().catch(() => {});
}
