# AI Short Drama Studio

Open the workbench from your PenguinHarness Agent’s App Center. Start with a one-line idea, paste a single-episode script or open one of the three examples. The workbench saves one active episode and asks before replacing it. The workflow draws on [DeepSeek Harness Book Chapter 8, The Cardboard House](https://dshbook.penguin.ooo/chapter8/) and [drama-skills](https://github.com/zenstory-ai/drama-skills).

1. **Script and storyboard.** Select a model next to the generate or send button, using the same picker as the main chat. The selected model produces a structured draft with character appearance anchors, locations and shots. The workbench uses local rules if the model is unavailable or returns a different format. The File menu can export the editable project as JSON.
2. **Keyframes and per-shot video.** Generate keyframes with local SVG or the Project’s configured image model and edit each shot’s dialogue and prompt. Use FFmpeg for a local preview, or choose one of the video services after setting its server-side key (`ARK_API_KEY` or `MINIMAX_API_KEY`). Confirm the selected shot before calling an external video service. Retry failed shots individually.
3. **Preview and export.** Open The Cardboard House, select shot 7 in the video view, edit its prompt or motion and render it again. Open the playback dialog to preview shots in order, then compose and download the MP4. The workbench reuses the export while the clip hashes and sequence match.

Video validation, local preview rendering and episode export need FFmpeg on the server. Add it to `PATH` or set `FFMPEG_PATH`. The bundled Cardboard House clips can play immediately.

[中文说明](README.zh.md)
