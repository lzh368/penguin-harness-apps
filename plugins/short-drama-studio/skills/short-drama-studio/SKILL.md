---
name: short-drama-studio
description: Break down single-episode short drama scripts into character consistency cards, location views, and shot-by-shot storyboards with prompts for the project’s image and video models; revise individual shots non-destructively and coordinate with the AI Short Drama Studio workbench. Use when the user asks to write or break down a short drama episode, design character consistency anchors, write or refine storyboard shots and video prompts, redo a single shot, or export an episode in Short Drama Studio.
version: 2026.12.07.1
---

# AI Short Drama Studio Skill

This skill integrates the production methodology of DeepSeek Harness Chapter 8 (*The Cardboard House* / 《纸箱小屋》) and `drama-skills` with the **AI Short Drama Studio** workbench (`short-drama-studio`).

## Core Methodology: Three Layers of Consistency

1. **Character Consistency Anchors (`identityAnchors` & `looks`)**:
   - Separate permanent physical traits (`identityAnchors`, e.g. `"round face with large amber eyes and pink nose"`, `"orange back fur and white chest/belly color blocks"`, `"high ponytail reaching shoulder blades and warm-colored apron over store uniform"`) from temporary scene states (`looks`, e.g. `LOOK-CAT-RAIN` soaked flat fur in `SC001-SC005` vs `LOOK-CAT-BASE` dry fluffy fur in `SC006-SC008`).
   - Every text-to-video prompt for a shot MUST explicitly include the active appearance anchors of every character present in that shot so cross-shot identity never drifts.

2. **Location & Lighting Views (`visualAnchors` & `views`)**:
   - Define fixed spatial anchors (`glass door`, `doormat`, `eave`, `shelves`, `oden pot`) separately from time/weather lighting variants (`VIEW-STORE-EXT-RAINY-NIGHT` cold blue rain + warm interior glow vs `VIEW-STORE-EXT-DAWN` warm morning sunlight + dew).

3. **Three-Step Shot & Video Prompt Writing (`Start -> Timed Action Sequence -> End`)**:
   - **Start boundary**: Describe the static opening pose, facing direction, gaze target, and hands/held props at `0s` without leaking later actions into the opening frame.
   - **Timed action segments**: Organize actions causally (`0-1s`, `1-2.5s`, `2.5-4s`, `4-5s`), specifying who moves, what contact point they reach, camera behavior (locked or motivated move), and sound timeline.
   - **End boundary**: Verify the final pose, gaze, and prop placement match the next shot's opening continuity.
   - **Subtitles**: Keep screen text (`subtitleText`) as a post-production overlay field and end the video generation prompt with `No readable text in the frame.`

## Working with Short Drama Studio

Open the **Short Drama Studio** app from the Agent's App Center. For a new episode, enter a creative premise or paste the full script. When drafting a script for import, use `【人物设定】` and `【场景设定】` sections, then give each shot its own heading such as `### SC001 Arriving home (时长: 6s | 场景: Front door)`. On separate lines record the cast (`角色：`), framing (`景别：`), camera angle (`机位：`), movement (`运镜：`), actions (`动作：`), dialogue (`台词：`) and video prompt (`视频提示词：`).

Review the script and shot list with the user. Save script edits and confirm the storyboard before producing media. In the image stage the user can generate a shot picture or upload a reference. In the video stage choose either the shot text or its current picture as input. Use an image-capable model for picture input. Offer the separate local motion preview when the user wants to inspect camera movement on a still.

To revise a single shot, use the editor or `PUT /shots/:shotId` on the workbench API. The shot fields include `characterIds`, `locationId`, `cameraShot`, `cameraAngle`, `cameraMovement`, `actionBeats`, `subtitleText`, and `videoPrompt`. Apply the consistency anchors and save. Ask the user before using an external video service. Render or retry only the selected shot in the video view, then check its new version.

Use the playback dialog to review clips in order. Select **合成 MP4** to produce the episode file and **下载 MP4** to save it. Export requires FFmpeg and a playable clip for each shot.
