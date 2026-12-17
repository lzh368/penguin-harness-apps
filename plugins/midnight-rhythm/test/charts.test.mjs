import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vitest";
import { runInNewContext } from "node:vm";

const { clubTracks, clubChart, arrangeChart } = runInNewContext(
  readFileSync(
    new URL("../workbenches/midnight-rhythm/ui/charts.js", import.meta.url),
    "utf8",
  ) + "\n({ clubTracks, clubChart, arrangeChart })",
);

for (const track of clubTracks) {
  test(
    track.title + " fits the recording at all three difficulty levels",
    () => {
      const beat = 60 / track.bpm;
      const notes = clubChart(track);
      assert.ok(notes.length > 60);
      assert.equal(arrangeChart(notes, "standard", beat), notes);
      const easy = arrangeChart(notes, "easy", beat);
      assert.ok(easy.length < notes.length);
      assert.ok(
        easy.every(
          (n, i) =>
            !n.length && (!i || n.time - easy[i - 1].time >= beat - 1e-5),
        ),
      );
      const duet = arrangeChart(notes, "duet", beat);
      assert.ok(duet.length > notes.length);
      const freeAt = [0, 0];
      for (const [i, n] of duet.entries()) {
        assert.ok(n.time >= freeAt[n.lane] - 1e-5);
        assert.ok(n.time + n.length < beat * track.beats);
        freeAt[n.lane] = n.time + n.length;
        if (n.pair) {
          const other =
            duet[i - 1]?.time === n.time ? duet[i - 1] : duet[i + 1];
          assert.ok(
            other?.pair && other.time === n.time && other.lane !== n.lane,
          );
          assert.equal(n.length, 0);
        }
      }
    },
  );
}
