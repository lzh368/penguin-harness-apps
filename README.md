# PenguinHarness Apps

[中文](README.zh.md)

These optional apps appear in the PenguinHarness App Center after installation. An administrator installs a package from the plugin marketplace’s GitHub channel. Then a Project member adds its workbench to an Agent from the plugin library.

| Workbench | Contents | Original contribution |
| --- | --- | --- |
| [Kaoyan Flashcards](plugins/kaoyan-flashcards) | Question banks, spaced review and recitation notes for the postgraduate entrance exam | [PenguinHarness #1586](https://github.com/Prism-Shadow/penguin-harness/tree/34b5620de564b09eb8192de9fd3383499109037e/plugins/kaoyan-flashcards) |
| [English Learning Workbench](plugins/english-workbench) | Annotated reading, vocabulary review and speaking practice | [PenguinHarness #1587](https://github.com/Prism-Shadow/penguin-harness/tree/f28cea044d819dfac1041958f4b64581e4547635/plugins/english-workbench) |
| [AI Character Chat](plugins/character-chat) | Four branching prologues, a visual novel stage and editable character cards and memories | [PenguinHarness #1590](https://github.com/Prism-Shadow/penguin-harness/tree/5aa4789c7f8992bb11ba0be1d4f0e8de1d2d3364/plugins/character-chat) |
| [Perler Studio](plugins/perler-studio) | Image-to-bead charts, palettes and printable patterns | [PenguinHarness #1586](https://github.com/Prism-Shadow/penguin-harness/tree/34b5620de564b09eb8192de9fd3383499109037e/plugins/perler-studio) |
| [Piggy Sticker World](plugins/piglet-stickers) | Sticker scenes, themed challenges and saved compositions | [PenguinHarness #1587](https://github.com/Prism-Shadow/penguin-harness/tree/f28cea044d819dfac1041958f4b64581e4547635/plugins/piglet-stickers) |
| [Frostline](plugins/penguin-snowboard) | An endless snowboard descent and a gate course with aerial tricks | Original workbench |
| [Q&A Desk](plugins/question-desk) | Ask follow-ups, check documentation references, pin and export answers | [PenguinHarness Support](https://github.com/Prism-Shadow/penguin-harness/tree/78311ef72db2a5905256e9fa4c97485bcae50faf/plugins/penguin-support) |
| [Study Map](plugins/study-map) | Navigate a repository or reading with a searchable outline, source view and Archify diagram | [Archify](https://github.com/tt-a1i/archify) |
| [Penguin Classroom](plugins/penguin-classroom) | Turn a paper, public link or topic into lessons, ask questions and retry missed exercises | Original workbench |
| [Worlds Anthems](plugins/worlds-anthems) | Play eight Worlds tracks via SoundCloud or three instrumental tracks offline | PenguinHarness example task |
| [LaTeX Paper Desk](plugins/latex-desk) | Overleaf-style paper projects with the PDF beside the source, compiler messages at their line, and Agent diffs and review comments | Original workbench |
| [Screen Studio](plugins/screen-studio) | Screen recording and demo video studio with spring-physics auto-zoom and cursor tracking | Original workbench |
| [Telemetry Inspector](plugins/privacy-guard) | Inspect macOS applications for telemetry SDKs, session history sync and codebase exfiltration | Original workbench |
| [Stardust Christmas Tree](plugins/christmas-tree) | Seven-tiered stardust Christmas tree with a 14-second cinematic intro, snowfall, fireworks, color tuning, photo ornaments, music and hand gestures | Original workbench |
| [Design Style Library](plugins/design-styles) | Ten UI design style Skills in a gallery, copied onto the Agent you pick, each with a reference card and an offline example page | Original workbench |
| [Penguin Hut](plugins/penguin-hut) | An illustrated two-room home where a penguin keeps its own day, with a companion timer, notes, a journal, a memory game and keepsakes | Original workbench |
| [InkLens · Research Data Desk](plugins/inklens) | Import tables, documents and pasted text, analyse and code them, and export publication-ready charts and reports | Original workbench |

The linked source revisions retain contributor history, including Yaowei Zheng (hiyouga) and the original community submissions. Each package keeps its license, acknowledgments, package and workbench IDs. Character Chat needs the host’s [persistent app directories](https://github.com/Prism-Shadow/penguin-harness/pull/1579) and [talk-only Sessions](https://github.com/Prism-Shadow/penguin-harness/pull/1588). Its README explains how existing cards and memories move.

[Arcade](arcade/README.md) collects three more optional workbenches: [Transport Ship](plugins/harbor-pulse), [Aurora Drift 3D](plugins/aurora-drift) and [Pelican Bike](plugins/pelican-post).

[Pocket Arcade](plugins/pocket-arcade) includes ten original keyboard and touch games that also open offline.

[粑猪游戏厅 · BAZHU ARCADE](bazhu/README.md) packages 13 games and animations by 白龙娘, one plugin each. Each runs its original single-file HTML offline, with the prompt that produced it and its credit. The works are redistributed with credit and are not covered by Apache-2.0.

[Midnight Rhythm](plugins/midnight-rhythm) is an original two-lane rhythm game with keyboard and touch controls. Choose from five bundled recordings, each with three difficulty levels and a chart timed to the music.

[Download the workbench packages from GitHub Releases](https://github.com/Prism-Shadow/penguin-harness-apps/releases).

## Agent content and workbenches

The [original PenguinHarness sources](https://github.com/Prism-Shadow/penguin-harness/tree/e56648fb99d9ab622981e3cab04272fed4c1cb5c/plugins) retain the contributor history. The packages keep their original names, Apache-2.0 licenses, and workbench and Skill identifiers.

- A2UI and External Plugin Porting supply Skills for the default Agent.
- Humanizer, Claude Code and Firecrawl supply optional writing, coding and web search Skills. Continual Learning supplies a stop hook.
- Keenable Search supplies an optional web search Skill and a keyless MCP server. Its source is [PenguinHarness #2139](https://github.com/Prism-Shadow/penguin-harness/tree/fb48aed0194f32a6bbbad8b9a71860d497993622/plugins/use-keenable), contributed by Ilya Bogin.
- Action Minutes, Daily Draw, Fridge Keeper, Party Charades, Reading Desk, and Tabletop Desk supply optional workbenches. Reading Desk also includes its library Skill.

## Packaging

Use Node 24 and run `npm ci`, `npm run build:desks`, `npm test` and `npm run typecheck`. Each directory under `plugins/<slug>/` holds the content and interface table shipped by that package. To make a local installable tarball, run `npm run pack:plugins -- --out /tmp/penguin-apps <slug>`. Omit the slug to pack all workbenches. The command prints the file path and SHA-512 integrity for each package.

## Releasing

Plugins keep their own package versions. A GitHub release groups the packages in one tested revision of `main` under a date tag. `v2026.11.23-rc.1` is a prerelease, and the next RC number marks another one that day. `v2026.11.23` is a stable release. Add the matching section to [CHANGELOG.md](CHANGELOG.md), merge the source and notes, and tag the verified commit.

A plugin can also be released on its own, under the tag `<slug>-v<packageVersion>`, for example `penguin-hut-v0.1.0`. The version must be the one in `plugins/<slug>/package.json`, and the notes are that plugin's `### @penguinharness/<slug> <packageVersion>` section in [CHANGELOG.md](CHANGELOG.md). Such a release carries only `<slug>-<packageVersion>.tgz` and a one-row `packages.json`. It is a prerelease when the version is, and it never becomes the latest release.

The [release workflow](.github/workflows/release.yml) runs the checks, rebuilds the arcade bundles and packs each plugin twice. The release contains `<slug>-<packageVersion>.tgz` for each workbench and a `packages.json` listing the package names, versions, filenames and SHA-512 digests. The workflow checks earlier releases for changed bytes under an existing package version. A retry verifies existing attachments and uploads missing files to a draft before publishing it.

Register the released asset URL and its integrity in the [official plugin directory](https://github.com/Prism-Shadow/penguin-harness-plugins). The GitHub channel provides optional installation from the marketplace.

When the repository variable `NPM_TRUSTED_PUBLISHING` is `true`, the workflow also publishes the release’s tarballs to npm through trusted publishing. Stable versions go to `latest` and prerelease versions to the `rc` tag. A version npm already has is skipped, and must have the same bytes. Publish a new package name once by hand from its release tarball, then set this workflow and the `npm` environment as its Trusted Publisher on npm. To publish the tarballs of an existing release without a new tag, run the workflow by hand with its tag: `gh workflow run release.yml --ref main -f tag=v2026.11.25`. The optional `skip` input names packages to leave out.
