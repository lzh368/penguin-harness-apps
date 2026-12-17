# Midnight Rhythm

[中文](README.zh.md)

Follow the night train across two lanes. Open **Midnight Rhythm** on an Agent or launch [the game](workbenches/midnight-rhythm/ui/index.html) in a browser. Choose a song and select **Play track**. All five songs work offline.

## Choose a song

- Swipe the cover, select a sleeve in the bottom row or press ← / → to switch songs. Press ↑ / ↓ to change difficulty and Enter to start.
- Select **Preview** for a 16-beat sample. Switch songs to hear another sample, or change difficulty without interrupting the music. Select **?** for a guide to the controls.

## Play a song

- Select **Practice** to play a four-bar phrase at 70%, 85% or full tempo. Listen for two beats, play the phrase, then repeat or return to the full track. The picker flags missed phrases. Practice scores stay out of personal bests.
- The timing strip below the lanes shows your last eight hits. The yellow mark indicates your latest hit, with early hits on the left and late ones on the right.
- Pick Easy for single taps, Standard for the original chart or Duet for two-key chords. Hit both ends of a gold bar within 130 ms for 100 bonus points. Personal bests are separate for each song and difficulty.
- Check the distribution and average timing of your hits after a song. Start a drill at 85% speed directly from the results to practise the four bars with the most misses. If your hits are consistently late, move Timing to the right by that amount. The adjustment ranges from −180 to +180 ms and persists locally.
- When a mint arrow reaches the star gate, press F or ↑ to throw an uppercut. For an apricot arrow, press J or ↓ to slide kick. On a touchscreen, tap the matching pad.
- Hold a ribbon note until the ring fills for 80 extra points. Missing a note breaks the combo. An off-beat press also costs 25 points. Your combo appears at five hits. At fifteen, the sky changes colour and the penguin switches to golden gloves. A broken streak ends Fever.
- Press Space to pause or resume, or Esc to pause. From the pause screen you can restart or choose **Songs** to change tracks. Reduced motion keeps the lane changes and stills the scenery.
- Finish with 65% accuracy to clear a route or 95% for an S. Personal bests for these new charts are saved separately. Previous local records are preserved.

## Music

All five local recordings come from OpenGameArt under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The bundled stereo MP3 files use 44.1 kHz and 160 kb/s.

| Recording | Artist | Chart tempo | Bundled file |
| --- | --- | --- | --- |
| [Hard Battle 2](https://opengameart.org/content/hard-battle-2) | MintoDog | 140 BPM | `night.mp3` |
| [Pure Raceway](https://opengameart.org/content/pure-raceway) | MintoDog | 160 BPM | `raceway.mp3` |
| [Plains Stage](https://opengameart.org/content/plains-stage) | MintoDog | 125 BPM | `plains.mp3` |
| [Racing Game Result Best](https://opengameart.org/content/racing-game-result) | MintoDog | 145 BPM | `summit.mp3` |
| [Virtual Rush](https://opengameart.org/content/virtual-rush) | Vitalezzz | 120 BPM | `virtual-rush.mp3` |

Hard Battle 2 fades out after a 120-beat edit. Pure Raceway keeps its full duration with a short fade. Virtual Rush uses seconds 13–131 of the recording to shorten the intro and outro. The Racing Game Result filename says 140 BPM. Its 152 beats span 62.9 seconds, so the chart uses 145 BPM.

## Timing

The charts follow bass, percussion and melodic attacks measured in the final MP3 files. Virtual Rush has a roughly 32 ms pickup relative to the half-second grid. Plains Stage follows syncopated melody notes. Easy selects spaced main pulses. Duet adds a second lane on marked accents.

The [charts](workbenches/midnight-rhythm/ui/charts.js) store absolute millisecond timestamps grouped by bar. Playback, note judgement and practice share the recording clock. The [alignment test](test/alignment.browser.mjs) decodes the music and compares the rise in energy at each note with controls shifted 100 ms earlier and later. Device and headphone latency still need local calibration.
