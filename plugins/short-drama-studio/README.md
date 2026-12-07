# AI Short Drama Studio

Open Short Drama Studio from your PenguinHarness agent’s App Center. Start with an idea, paste a script or open an example. The workbench saves one active episode and asks before replacing it.

1. **Script and storyboard.** Choose a writing model beside the composer. Review each shot’s action, dialogue and duration, and edit the cast and locations. After editing the script, save and update the storyboard. Confirm the shots to begin production.
2. **Storyboard images.** Select a shot. Generate its picture with a project image model or upload a PNG, JPEG or WebP reference up to 4.5 MiB. Compatible image models can use the current picture for another generation.
3. **Generate video.** Select a project video model and choose a text or image input. Models that accept images receive the actual picture together with the shot description. Compatible Penguin Go models appear in the list when configured. The separate motion preview turns the current picture into a local video clip.
4. **Playback and export.** Review the clips in sequence. Once every shot has a video, compose and download the episode MP4. Regenerating one shot preserves the other clips. The File menu also exports the storyboard as JSON.

Video validation, local motion previews and episode export need FFmpeg on the server via `PATH` or `FFMPEG_PATH`. The optional Seedance and MiniMax services appear when their respective server keys (`ARK_API_KEY` and `MINIMAX_API_KEY`) are configured. Local rules can break down scripts when a writing model is unavailable. The Cardboard House example includes playable clips.

The workflow draws on [DeepSeek Harness Book, Chapter 8](https://dshbook.penguin.ooo/chapter8/) and [drama-skills](https://github.com/zenstory-ai/drama-skills). [中文说明](README.zh.md)
