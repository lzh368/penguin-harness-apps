import { replySpeech } from "./reply-speech.js";

const $ = (id) => document.getElementById(id);

export function voiceControls(strings, icon) {
  const bar = $("voice-bar");
  const panel = $("voice-panel");
  const statusLine = $("voice-state");
  const home = bar.parentElement;
  const volume = $("voice-volume");
  const rate = $("voice-rate");
  const bell = $("voice-bell");
  const player = replySpeech(strings, icon, draw);
  const storageKey = "character-post/sound/1/" + location.pathname;
  const read = (key) => {
    try {
      return localStorage.getItem(storageKey + "/" + key);
    } catch {
      return null;
    }
  };
  function save(key, value) {
    try {
      localStorage.setItem(storageKey + "/" + key, value);
    } catch {
      // Sound still works if storage is disabled.
    }
  }

  // Voice permission lasts only for the current tab. Never restore it from storage.
  let enabled = false;
  let visible = true;
  let audioContext;
  let sceneLine;
  let locale;
  let storyLine = "";
  let phase = "idle";
  let error;
  let blocked;
  const line = () => storyLine || sceneLine;
  const active = () => phase === "playing" || phase === "loading";
  function button(id, glyph, text, compact = false) {
    const button = $(id);
    button.innerHTML = icon(glyph);
    if (!compact) button.append(document.createTextNode(text));
    button.setAttribute("aria-label", text);
    button.title = text;
  }
  function draw(state = phase, reason = error) {
    if (
      state === "error" &&
      ["speechUnbound", "speechDenied", "speechUnavailable"].includes(reason)
    )
      blocked = reason;
    phase = blocked ? "error" : state;
    error = phase === "error" ? blocked || reason : null;
    const s = strings();
    bar.hidden = sceneLine === null && !storyLine;
    bar.dataset.phase = phase;
    const status =
      phase === "error"
        ? s[error]
        : phase === "ready"
          ? s.voiceBlocked
          : phase === "loading"
            ? s.preparingSpeech
            : phase === "playing"
              ? s.voicePlaying
              : "";
    statusLine.textContent = status;
    if (panel.open) $("voice-status").textContent = status;
    statusLine.className = phase === "error" || phase === "ready" ? "" : "cc-sr-only";
    button("voice-auto", enabled ? "aloud" : "muted", enabled ? s.voiceOn : s.voiceToggle);
    $("voice-auto").setAttribute("aria-pressed", String(enabled));
    $("voice-auto").title = enabled ? s.voiceOn : s.voiceOptIn;
    button(
      "voice-once",
      "replay",
      phase === "error" ? s.voiceRetry : phase === "loading" ? s.voiceLoading : s.voiceOnce,
    );
    button("voice-stop", "stop", s.voiceStop, true);
    $("voice-stop").hidden = !active();
    button("voice-options", "settings", s.voiceOptions);
    $("voice-options").title = s.voiceTitle;
    button("voice-close", "close", s.close, true);
    button(
      "voice-preview",
      active() ? "stop" : "aloud",
      !enabled ? s.voiceToggle : active() ? s.voiceStop : s.voicePreview,
    );
    $("voice-preview").disabled = enabled && !line();
    $("voice-once").disabled = !enabled || !line() || phase === "loading";
    if (!enabled) $("voice-once").title = $("voice-preview").title = s.voiceOptIn;
  }

  function tune() {
    $("volume-value").textContent = volume.value + "%";
    $("rate-value").textContent = Number(rate.value) / 100 + "×";
    player.tune(volume.value / 100, rate.value / 100);
  }

  // The optional two-note alert uses the same volume as speech.
  function chime() {
    if (!bell.checked || !window.AudioContext || !Number(volume.value)) return;
    try {
      audioContext ??= new AudioContext();
      if (audioContext.state === "suspended") void audioContext.resume().catch(() => {});
      for (const [offset, hz] of [
        [0, 740],
        [0.07, 988],
      ]) {
        const note = audioContext.createOscillator();
        const level = audioContext.createGain();
        const start = audioContext.currentTime + offset;
        note.frequency.value = hz;
        level.gain.setValueAtTime(0, start);
        level.gain.linearRampToValueAtTime(Number(volume.value) * 0.0006, start + 0.01);
        level.gain.exponentialRampToValueAtTime(0.0001, start + 0.17);
        note.connect(level).connect(audioContext.destination);
        note.start(start);
        note.stop(start + 0.18);
      }
    } catch {
      /* A disabled audio context should not block speech. */
    }
  }

  function speak() {
    if (!enabled || !line() || !visible || document.hidden) return;
    blocked = null;
    player.speak(line());
  }
  $("voice-auto").onclick = () => {
    enabled = !enabled;
    blocked = null;
    player.stop();
    draw("idle");
    if (enabled) {
      chime();
      speak();
    }
  };
  $("voice-once").onclick = speak;
  $("voice-stop").onclick = player.stop;
  $("voice-options").onclick = () => {
    $("voice-status").textContent = statusLine.textContent;
    panel.showModal();
  };
  panel.onclose = () => {
    $("voice-status").textContent = "";
  };
  $("voice-close").onclick = () => panel.close();
  $("voice-preview").onclick = () => {
    if (!enabled) $("voice-auto").click();
    else if (active()) player.stop();
    else speak();
  };
  for (const control of [volume, rate]) {
    control.value = read(control.id) || control.value;
    control.oninput = tune;
    control.onchange = () => save(control.id, control.value);
  }
  tune();
  bell.checked = read("bell") === "true";
  bell.onchange = () => {
    save("bell", String(bell.checked));
    chime();
  };
  return {
    ...player,
    setVisible(shown) {
      visible = shown;
      if (!shown) player.stop();
    },
    scene(text) {
      if (sceneLine === text && locale === strings()) return;
      locale = strings();
      if (sceneLine !== text && !storyLine) player.stop();
      sceneLine = text;
      draw();
    },
    next(reply = false) {
      if (!enabled || !visible || document.hidden || blocked) return;
      if (reply) chime();
      speak();
    },
    story(text) {
      player.stop();
      storyLine = text;
      if (text && bar.parentElement === home) {
        document.querySelector("#playhouse .script").prepend(bar);
        $("line").after(statusLine);
      }
      if (!text) home.append(bar, statusLine);
      draw();
      if (text && enabled && !blocked) speak();
    },
  };
}
