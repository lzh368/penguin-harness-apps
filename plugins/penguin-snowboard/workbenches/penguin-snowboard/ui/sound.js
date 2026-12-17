// Continuous snow and air share one reusable noise buffer. Only the gain
// envelopes and filter cutoff change during a run. Silence is a valid fallback.
export function soundtrack() {
  let context,
    output,
    snow,
    air,
    playing = false,
    enabled = true,
    previousTime = 0;
  function surf(buffer, type, hz) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    filter.type = type;
    filter.frequency.value = hz;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(output);
    source.start(0, Math.random());
    return { gain: gain.gain, cutoff: filter.frequency };
  }
  function init() {
    if (context) return;
    context = new AudioContext();
    output = context.createGain();
    output.gain.value = 0;
    output.connect(context.destination);
    const samples = context.createBuffer(
      1,
      context.sampleRate * 2,
      context.sampleRate,
    );
    const noise = samples.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
    snow = surf(samples, "bandpass", 3250);
    air = surf(samples, "lowpass", 675);
  }
  function volume() {
    if (!context) return;
    const time = context.currentTime;
    output.gain.cancelScheduledValues(time);
    output.gain.setTargetAtTime(enabled && playing ? 0.72 : 0, time, 0.012);
  }
  function set(active, muted) {
    playing = active;
    enabled = !muted;
    try {
      if (enabled && active) {
        init();
        if (context.state === "suspended")
          void context.resume().catch(() => {});
      }
      volume();
    } catch {
      enabled = false;
    }
  }
  function tone(
    f,
    duration,
    delay = 0,
    ratio = 1,
    level = 0.065,
    wave = "sine",
  ) {
    if (!context || !playing || !enabled) return;
    const note = context.createOscillator();
    const env = context.createGain();
    const t = context.currentTime + delay;
    note.type = wave;
    note.frequency.setValueAtTime(f, t);
    note.frequency.exponentialRampToValueAtTime(f * ratio, t + duration);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(level, t + 0.009);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    note.connect(env).connect(output);
    note.start(t);
    note.stop(t + duration + 0.02);
  }
  const bells = (a, step = 0.077) =>
    a.forEach((hz, i) => tone(hz, 0.34, i * step, 1, 0.105));
  function cue(event, streak = 0) {
    if (event === "jump") tone(240, 0.18, 0, 2.5, 0.085, "triangle");
    if (event === "fall" || event === "buried")
      tone(152, 0.38, 0, 0.32, 0.18, "triangle");
    if (event === "launch") bells([392, 493.88, 587.33, 783.99]);
    if (event === "incoming") {
      tone(246.94, 0.36, 0, 0.88, 0.12, "triangle");
      tone(246.94, 0.36, 0.27, 0.88, 0.12, "triangle");
    }
    if (event === "finish" || event === "escaped")
      bells([523, 659, 784, 1047], 0.11);
    if (event === "rescue") bells([880, 660, 440]);
    if (event?.type === "boost") {
      if (event.fox) bells([659, 784, 988, 1175, 1318]);
      else {
        const pitch = [523, 587, 659, 784, 880, 1047][
          Math.min(5, Math.max(0, streak - 1))
        ];
        bells([pitch, pitch * 1.5], 0.045);
      }
    }
    if (event?.type === "land") {
      tone(130, 0.13, 0, 0.45, 0.14, "triangle");
      if (event.stamp || event.flips) bells([523, 784, 1047]);
    }
  }
  function mix(r) {
    if (!playing || !enabled || !air) return;
    const now = context.currentTime;
    if (now - previousTime < 0.04) return;
    previousTime = now;
    const speed = Math.min(1, r.speed / 46);
    const flying = r.mode === "air" || r.mode === "glide";
    const danger =
      r.front !== null && !r.caught ? Math.max(0, 1 - (r.x - r.front) / 36) : 0;
    snow.gain.setTargetAtTime(
      flying ? 0 : 0.023 + speed * 0.045 + r.impact * 0.38,
      now,
      0.035,
    );
    snow.cutoff.setTargetAtTime(1300 + speed * 3000, now, 0.05);
    air.cutoff.setTargetAtTime(250 + speed * 640, now, 0.1);
    air.gain.setTargetAtTime(
      0.04 + 0.13 * speed + (flying ? 0.055 : 0) + danger * 0.5,
      now,
      0.12,
    );
  }
  return { set, cue, mix };
}
