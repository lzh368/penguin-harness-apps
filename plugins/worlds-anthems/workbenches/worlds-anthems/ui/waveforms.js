// 180 equal time windows per offline recording. RMS from mono 22,050 Hz PCM,
// normalized to each song and raised to 1.8 for contrast. Stored once so
// rendering a seek bar does not decode the entire MP3 a second time.
const envelopes = {
  northbound:
    "9cB8ZaaCcFAjc5SreVcqPo1ybk8V/7+hgaqBbU4feZN+WD4lRoRQNCQl/K11bqCEbEwbgpx7WkAnVYVxZEA++KhzcZaKbk0bh5VzUSweXn5hOyNV7KF0fppoPSwghq2abkEkboByYDVw6riYnJF+XkYxf7CYbTkgfYNGOByC4JNviY1hPyw1eOSteDcce3RxWSuZ2o9uj4d1VjdEe6VpTzEgv52QZkMoGxMNCQcEAQAAAAAA",
  afterglow:
    "8LGBV5ttQisPZIqRYEMeI8V5Pi0Oy7V1U5B0WjwnUn6WYkckFYZmWUIdsMaDYIl0YUUwQHaSWj4fE3VqOjAXiteNYHt9XT4tMH6fa00sGGVxSDkhZuSaa3KHeFY8HIGWdE4xGVJ1VUQqPvCfbWCPclo0CHSUgVQ7HD1+SjMkC/+qaE+ZaVg7IW2LhVs5GSeHXUk0EN+wdVaXb0sxIVd/gFA6IBTIfz4vGw8KBwUDAgEAAAAA",
  "virtual-rush":
    "Lz1kbmVfQj5UVVxLSFFaXkRJRYCGiYhwdHyPjn9hdHNrYEWQnsbp7s+/wLrT0M270b/XwmtlmsDr3t7Ex8bX09u2vtLV/9VwZmixgm9+YH+Lgm9zbop9aWB7f2yso4KieoeWi4R0bouTfGVox3mdqcDr4OGlxdDn2c7DwsLOvWR3pMLk2dnVvMXI5c+zwr/V+rR2cneqloafYIKSb3NtbnuAZVJfQT5XQz4nHRkTDQoFAgEA",
};

export function showWaveform(recording) {
  const bar = document.getElementById("waveform");
  bar.hidden = !recording;
  if (!recording) return;
  const peaks = atob(envelopes[recording]);
  let path = "";
  for (let i = 0; i < peaks.length; i++) {
    const half = Math.max(1, Math.round((peaks.charCodeAt(i) * 18) / 255));
    path += "M" + (i * 4 + 2) + " " + (20 - half) + "v" + 2 * half;
  }
  document.getElementById("peaks").setAttribute("d", path);
}
