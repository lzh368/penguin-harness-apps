# Changelog

Release tags group the plugin versions listed in each section. A GitHub prerelease uses `vYYYY.MM.DD-rc.N`, a stable release `vYYYY.MM.DD`. Both attach the installable tarballs and their SHA-512 catalog. A plugin released on its own uses `<slug>-v<version>`, takes its `### @penguinharness/<slug> <version>` section as notes and attaches only its own tarball.

## [2026.12.16]

Apps now share their artwork across the App Center, sidebar and plugin market. The market can show colour icons before installation. Older versions of PenguinHarness keep the monochrome marks.

- Open the games from 粑猪游戏厅 individually or browse the cabinets in Pocket Arcade. Pocket Arcade follows the workbench theme, and Frostline keeps its controls and scores readable in light and dark modes.
- Use Penguin Classroom and Question Desk for lessons and questions. Study Map now uses the same blue icon in the workbench and the App Center.
- The release also includes the Design Style Library, InkLens, Penguin Hut and shorter plugin descriptions in English and Chinese.

Each package keeps its own version. Versions with an `-rc` suffix remain prereleases.

## Package history for 2026.12.16

Frostline fills the workbench frame and keeps its controls and score readouts legible in both light and dark themes. Hovering over a button preserves its background.

| Package | Version |
| --- | --- |
| `@penguinharness/penguin-snowboard` | 0.3.0-rc.4 |

Pocket Arcade shows its full-colour icon beside the games list title. The games list and cabinets follow the workbench theme, and controls keep their own colours on hover.

| Package | Version |
| --- | --- |
| `@penguinharness/pocket-arcade` | 0.2.0-rc.4 |

The App Center, sidebar and market now use the same square artwork for each app. The host masks the corners. The market index can publish the package's `color-icon.svg` independently, so the market can show it before installation. Apps with a rounded header icon derive it from the same drawing. Docks and toolbars retain the monochrome mark.

| Package | Version |
| --- | --- |
| `@penguinharness/action-minutes` | 0.2.19-rc.3 |
| `@penguinharness/agent-teams-board` | 0.2.6 |
| `@penguinharness/aurora-drift` | 1.1.3 |
| `@penguinharness/bazhu-banana-yard` | 0.1.0-rc.3 |
| `@penguinharness/bazhu-cloud-voyage` | 0.1.0-rc.3 |
| `@penguinharness/bazhu-dryfall` | 0.1.0-rc.3 |
| `@penguinharness/bazhu-dustfall` | 0.1.0-rc.3 |
| `@penguinharness/bazhu-musa` | 0.1.0-rc.3 |
| `@penguinharness/bazhu-northern-tour` | 0.1.0-rc.4 |
| `@penguinharness/bazhu-pelican-svg` | 0.1.0-rc.3 |
| `@penguinharness/bazhu-petal-tide` | 0.1.0-rc.3 |
| `@penguinharness/bazhu-sea-breeze` | 0.1.0-rc.3 |
| `@penguinharness/bazhu-sunchaser` | 0.1.0-rc.3 |
| `@penguinharness/bazhu-tide-rider` | 0.1.0-rc.3 |
| `@penguinharness/bazhu-trackshift` | 0.1.0-rc.3 |
| `@penguinharness/bazhu-undertow` | 0.1.0-rc.3 |
| `@penguinharness/character-chat` | 0.3.0-rc.5 |
| `@penguinharness/christmas-tree` | 1.0.2 |
| `@penguinharness/daily-draw` | 0.2.19-rc.3 |
| `@penguinharness/design-styles` | 0.1.1 |
| `@penguinharness/english-workbench` | 0.3.2 |
| `@penguinharness/fridge-keeper` | 0.2.19-rc.3 |
| `@penguinharness/harbor-pulse` | 1.4.2 |
| `@penguinharness/inklens` | 0.1.1 |
| `@penguinharness/kaoyan-flashcards` | 0.2.22 |
| `@penguinharness/latex-desk` | 0.1.5 |
| `@penguinharness/midnight-rhythm` | 0.2.0-rc.10 |
| `@penguinharness/party-charades` | 0.2.19-rc.3 |
| `@penguinharness/pelican-post` | 1.1.2 |
| `@penguinharness/penguin-classroom` | 0.1.0-rc.4 |
| `@penguinharness/penguin-hut` | 0.1.1 |
| `@penguinharness/penguin-snowboard` | 0.3.0-rc.3 |
| `@penguinharness/perler-studio` | 0.2.22 |
| `@penguinharness/piglet-stickers` | 0.2.21 |
| `@penguinharness/pocket-arcade` | 0.2.0-rc.3 |
| `@penguinharness/privacy-guard` | 1.0.2 |
| `@penguinharness/pybot-workbench` | 0.1.2 |
| `@penguinharness/question-desk` | 0.1.0-rc.3 |
| `@penguinharness/reading-desk` | 0.2.20-rc.3 |
| `@penguinharness/screen-studio` | 1.0.2 |
| `@penguinharness/study-map` | 1.3.0-rc.6 |
| `@penguinharness/tabletop-desk` | 0.2.19-rc.3 |
| `@penguinharness/worlds-anthems` | 0.1.0-rc.8 |

Study Map's colour icon, in the app's header, is drawn in the app's own blue instead of teal, so it matches the app. 北巡 · 秦始皇骑北极熊 is now “Northern Tour · Royal Ride” in English. The 粑猪游戏厅 workflow now opens every work in headless Chromium on each change and checks that it starts offline and that the keyboard reaches it in a frame like the app's.

| Package | Version |
| --- | --- |
| `@penguinharness/bazhu-northern-tour` | 0.1.0-rc.3 |
| `@penguinharness/study-map` | 1.3.0-rc.5 |

Every App Center app in this repository shows its own mark on its App Center tile, its sidebar row and its plugin-market card. Until now 23 of the 25 showed the default app icon there, because PenguinHarness draws a plugin's own icon on those tiles only when it is a monochrome SVG, and theirs were in colour. Each mark is drawn from the running app: a game's own character, vehicle or scene (Frostline's penguin on its board, the red kart of Aurora Drift, the piglet of Piggy Sticker World), and for a tool the job it does. The same drawing in colour is each app's icon on its own page.

Fifteen apps take a title that says what they are and fits the App Center tile uncut, in Chinese and in English: the work's name, then what it is, such as 「运输船 · 3D 团队枪战」 and “Transport Ship · 3D Shooter”. The App Center tile, the app's tab and its market card carry it. Titles that already said what the app is keep it. “English Learning Workbench”, which the tile cut short, is now “English Learning”.

`npm test` now checks that every plugin's App Center and market-card icons are monochrome SVGs the host draws.

| Package | Version |
| --- | --- |
| `@penguinharness/action-minutes` | 0.2.19-rc.2 |
| `@penguinharness/agent-teams-board` | 0.2.5 |
| `@penguinharness/aurora-drift` | 1.1.2 |
| `@penguinharness/character-chat` | 0.3.0-rc.4 |
| `@penguinharness/christmas-tree` | 1.0.1 |
| `@penguinharness/daily-draw` | 0.2.19-rc.2 |
| `@penguinharness/english-workbench` | 0.3.1 |
| `@penguinharness/fridge-keeper` | 0.2.19-rc.2 |
| `@penguinharness/harbor-pulse` | 1.4.1 |
| `@penguinharness/kaoyan-flashcards` | 0.2.21 |
| `@penguinharness/latex-desk` | 0.1.4 |
| `@penguinharness/midnight-rhythm` | 0.2.0-rc.9 |
| `@penguinharness/party-charades` | 0.2.19-rc.2 |
| `@penguinharness/pelican-post` | 1.1.1 |
| `@penguinharness/penguin-snowboard` | 0.3.0-rc.2 |
| `@penguinharness/perler-studio` | 0.2.21 |
| `@penguinharness/piglet-stickers` | 0.2.20 |
| `@penguinharness/pocket-arcade` | 0.2.0-rc.2 |
| `@penguinharness/privacy-guard` | 1.0.1 |
| `@penguinharness/pybot-workbench` | 0.1.1 |
| `@penguinharness/reading-desk` | 0.2.20-rc.2 |
| `@penguinharness/screen-studio` | 1.0.1 |
| `@penguinharness/study-map` | 1.3.0-rc.4 |
| `@penguinharness/tabletop-desk` | 0.2.19-rc.2 |
| `@penguinharness/worlds-anthems` | 0.1.0-rc.7 |

Thirteen games and animations from 粑猪游戏厅 (play.gros-michel.com) by 白龙娘 arrive as optional plugins, one per work. Each title names the work and says what it is, such as 赤砂风暴 · 沙漠射击, and each icon draws the work’s own hero or scene. Each opens in the App Center and runs the author’s single HTML file unchanged and offline, in a sandboxed frame. Its bar shows the prompt that produced the work, word for word, and its credit and licence in English and Chinese. The works are redistributed with credit and are not covered by Apache-2.0. Three first-person shooters lock the mouse in the workbench tab. A work takes the keyboard as soon as it opens; after you have used the rest of the app, a click on the work gives the keys back to it. Best scores are not kept between visits.

| Package | Version |
| --- | --- |
| `@penguinharness/bazhu-banana-yard` | 0.1.0-rc.2 |
| `@penguinharness/bazhu-cloud-voyage` | 0.1.0-rc.2 |
| `@penguinharness/bazhu-dryfall` | 0.1.0-rc.2 |
| `@penguinharness/bazhu-dustfall` | 0.1.0-rc.2 |
| `@penguinharness/bazhu-musa` | 0.1.0-rc.2 |
| `@penguinharness/bazhu-northern-tour` | 0.1.0-rc.2 |
| `@penguinharness/bazhu-pelican-svg` | 0.1.0-rc.2 |
| `@penguinharness/bazhu-petal-tide` | 0.1.0-rc.2 |
| `@penguinharness/bazhu-sea-breeze` | 0.1.0-rc.2 |
| `@penguinharness/bazhu-sunchaser` | 0.1.0-rc.2 |
| `@penguinharness/bazhu-tide-rider` | 0.1.0-rc.2 |
| `@penguinharness/bazhu-trackshift` | 0.1.0-rc.2 |
| `@penguinharness/bazhu-undertow` | 0.1.0-rc.2 |

The plugin descriptions shown on a plugin's detail page are one or two sentences in both languages. Humanizer, Remote Claude Code and Firecrawl Search gain a Chinese description where they showed the English one. The LaTeX paper desk's Chinese description matches its English one, and PyBot's descriptions are cut the same way. The Skills, hooks and workbenches are unchanged.

`npm test` now holds every plugin's descriptions (`description` in package.json, and the card's `descriptionZh`, `shortDescription` and `shortDescriptionZh`) to 300 characters, a CJK character counting as 2.5, as PenguinHarness does for its own copy.

| Package | Version |
| --- | --- |
| `@penguinharness/a2ui` | 0.2.20 |
| `@penguinharness/continual-learning` | 0.2.21 |
| `@penguinharness/humanizer` | 0.2.19-rc.2 |
| `@penguinharness/skill-porting` | 0.2.20 |
| `@penguinharness/use-claude-code` | 0.2.19-rc.2 |
| `@penguinharness/use-firecrawl` | 0.2.21 |

### @penguinharness/a2ui 0.2.20

A2UI's description on its detail page is one or two sentences in English and Chinese. The Skill is unchanged.

### @penguinharness/continual-learning 0.2.21

Continual Learning's description on its detail page is one sentence in English and Chinese. The learning hook is unchanged.

### @penguinharness/humanizer 0.2.19-rc.2

Humanizer's description on its detail page is one sentence, and the page gains a Chinese description where it showed the English one. The Skill is unchanged.

### @penguinharness/skill-porting 0.2.20

External Plugin Porting's description on its detail page is one or two sentences in English and Chinese. The Skill is unchanged.

### @penguinharness/use-claude-code 0.2.19-rc.2

Remote Claude Code's description on its detail page is two sentences, and the page gains a Chinese description where it showed the English one. The Skill is unchanged.

### @penguinharness/use-firecrawl 0.2.21

Firecrawl Search's description on its detail page is two sentences, and the page gains a Chinese description where it showed the English one. The Skill is unchanged.

### @penguinharness/latex-desk 0.1.4

LaTeX Paper Desk shows its own mark on its App Center tile, its sidebar row and its market card, instead of the default app icon. Its Chinese description now says what the English one says. The workbench is unchanged.

### @penguinharness/pybot-workbench 0.1.1

PyBot shows its own mark on its App Center tile, its sidebar row and its market card, and its title says what it is: “PyBot · Self-Evolving Bot” / 「PyBot · 自进化规则机器人」. Its descriptions are one sentence each. The workbench is unchanged.

### @penguinharness/penguin-snowboard 0.3.0-rc.1

Frostline opens at 24 m/s. Tap anywhere to jump, hold to backflip and release to line up the landing. The game stays at full speed through every approach. Race the snow, ride a fox, deploy a sail and earn twelve stamps across four regions. Left-handed controls and a 560 m gate course are available.

### @penguinharness/midnight-rhythm 0.2.0-rc.8

Preview five offline recordings, including Hard Battle 2 and Pure Raceway. The charts follow measured attacks in the music. Uppercuts and slide kicks land on the stars, linked chords flash across both lanes and a streak of fifteen lights up the city. Check your timing distribution, then jump straight into the four bars with the most misses. Practice scores stay separate from full-song records.

### @penguinharness/worlds-anthems 0.1.0-rc.6

Queue and reorder songs across eight streaming entries and three offline instrumentals. Preview a seek, pick up where you left off and return to the original playlist after the queue ends.

### @penguinharness/character-chat 0.3.0-rc.3

Four illustrated prologues lead to sixteen endings. Enable voice to hear greetings, story lines and completed replies through the current Project’s speech model. Replay, adjust playback and stop a line without leaving the scene.

### @penguinharness/study-map 1.3.0-rc.3

Search across files from the chapter sidebar and jump to the highlighted source with Archify beside it. Pane sizes and bookmarks carry over to the offline HTML reader, which also supports full-text search.

### @penguinharness/penguin-classroom 0.1.0-rc.3

Build a course from a document, public link or topic. Find the supporting evidence in context, take quizzes, solve sentence puzzles and review mistakes. Try the tides lesson or practise from local documents without a model.

### @penguinharness/question-desk 0.1.0-rc.2

Look up fourteen bilingual guides and follow their source links without calling a model. Ask questions in separate threads, follow up, pin and export conversations. The app keeps its own history alongside built-in Support.

### @penguinharness/design-styles 0.1.0

A new Design Style Library app. Browse ten UI design styles, each a Skill with tokens, typography, component rules, a reference card and an offline example page. Select styles and choose Install: a dialog asks which Agent of the Project to install them on, shows that Agent's state of each style, and says what confirming will do. Uninstalling asks the same way, listing only the Agents that hold a copy the app made. A same-name Skill the app did not install, or a copy edited on the Agent, is replaced or removed only when that dialog says so and you confirm. Each style has a startup prompt to copy and send in a new Session, shown in its detail view and after an install.

### @penguinharness/penguin-hut 0.1.0

A new Penguin Hut app: an illustrated bedroom and living room where a small penguin keeps its own day. Pat it, hand it a snack, switch the lamps and curtains, let it keep you company while you read or work, leave it notes, play a twelve-card memory game, collect keepsakes and save a photo. Only the chat calls a model, in a Session that may not run tools.

### @penguinharness/inklens 0.1.0

Import tables, reference exports, text-based PDFs and pasted text into a research project. Segment Chinese text, code records with a codebook and two-coder reliability, and run survey statistics that treat blank cells as missing values. Draw editable publication-style charts and export three-line tables, charts and text as a report. Only AI arrange calls the Project’s model, and it sends the table’s column structure rather than its records.

### @penguinharness/action-minutes 0.2.19-rc.3

Action Minutes names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/agent-teams-board 0.2.6

Agent Teams · Code Review names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/aurora-drift 1.1.3

Aurora Drift · Kart Racing names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/bazhu-banana-yard 0.1.0-rc.3

Banana Yard · Rat Defense names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/bazhu-cloud-voyage 0.1.0-rc.3

Cloud Voyage · Fly a Dragon names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/bazhu-dryfall 0.1.0-rc.3

Operation Dryfall · FPS names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/bazhu-dustfall 0.1.0-rc.3

Dustfall · Desert FPS names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/bazhu-musa 0.1.0-rc.3

Arc · Banana Epic Film names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/bazhu-northern-tour 0.1.0-rc.4

Northern Tour · Royal Ride names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/bazhu-pelican-svg 0.1.0-rc.3

Pelican on a Bike · Cartoon names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/bazhu-petal-tide 0.1.0-rc.3

Petal Tide · Voxel Sakura names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/bazhu-sea-breeze 0.1.0-rc.3

Sea Breeze · Pelican Ride names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/bazhu-sunchaser 0.1.0-rc.3

Sunchaser · Bottle Voyage names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/bazhu-tide-rider 0.1.0-rc.3

Tide Rider · 3D Pelican names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/bazhu-trackshift 0.1.0-rc.3

Trackshift · Mech Racing names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/bazhu-undertow 0.1.0-rc.3

Undertow · Dockyard FPS names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/character-chat 0.3.0-rc.5

AI Character Chat names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/christmas-tree 1.0.2

Stardust Christmas Tree names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/daily-draw 0.2.19-rc.3

Daily Draw · Journaling names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/english-workbench 0.3.2

English Learning names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/fridge-keeper 0.2.19-rc.3

Fridge Keeper names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/harbor-pulse 1.4.2

Transport Ship · 3D Shooter names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/inklens 0.1.1

InkLens · Research Data Desk names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/kaoyan-flashcards 0.2.22

Kaoyan Flashcards names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/latex-desk 0.1.5

LaTeX Paper Desk names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/midnight-rhythm 0.2.0-rc.10

Midnight Rhythm names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/party-charades 0.2.19-rc.3

Party Charades names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/pelican-post 1.1.2

Pelican Bike · 3D Cycling names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/design-styles 0.1.1

The gallery now uses a fan of swatches in the market and App Center.

### @penguinharness/penguin-classroom 0.1.0-rc.4

The classroom penguin wears a graduation cap on the new app icon.

### @penguinharness/question-desk 0.1.0-rc.3

Q&A Desk now shows a white speech bubble on a violet tile.

### @penguinharness/penguin-hut 0.1.1

Penguin Hut · Virtual Pet gains a full-colour icon, `color-icon.svg`: the hut's penguin in a red scarf under a star. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the monochrome icon.

### @penguinharness/penguin-snowboard 0.3.0-rc.3

Frostline · Snowboarding names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/perler-studio 0.2.22

Perler Studio · Bead Patterns names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/piglet-stickers 0.2.21

Piggy Sticker World names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/pocket-arcade 0.2.0-rc.3

Pocket Arcade names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/privacy-guard 1.0.2

Telemetry Inspector names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/pybot-workbench 0.1.2

PyBot · Self-Evolving Bot names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/reading-desk 0.2.20-rc.3

Reading Desk names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/screen-studio 1.0.2

Screen Studio · Recorder names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/study-map 1.3.0-rc.6

Study Map · Code Reader names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/tabletop-desk 0.2.19-rc.3

Tabletop Desk · RPG Tracker names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/worlds-anthems 0.1.0-rc.8

LoL Worlds Anthems names its full-colour icon, `color-icon.svg`, beside its monochrome mark. A PenguinHarness that draws plugin colour icons shows it on the App Center tile, the sidebar row and the plugin-market card; an older one keeps drawing the mark.

### @penguinharness/pocket-arcade 0.2.0-rc.4

Pocket Arcade shows its full-colour icon beside the games list title. The games list and cabinets follow the workbench theme, and controls keep their own colours on hover.

### @penguinharness/penguin-snowboard 0.3.0-rc.4

Frostline fills the workbench frame and keeps its controls and score readouts legible in both light and dark themes. Hovering over a button preserves its background.

## [2026.12.14]

### @penguinharness/use-keenable 0.2.22

Keenable Search moves here from the PenguinHarness repository, where it was never released. It adds a keyless `keenable` MCP server for web search and page reading, and a `keenable` Skill that falls back to curl against the Keenable REST API. An optional `KEENABLE_API_KEY` in the Agent's key vault lifts the keyless rate limits. It is not installed on new default Agents: install it on the Agents that should search the web with Keenable.

This release also attaches the first tarballs of `@penguinharness/agent-teams-board` 0.2.4, `@penguinharness/christmas-tree` 1.0.0, `@penguinharness/latex-desk` 0.1.3, `@penguinharness/privacy-guard` 1.0.0, `@penguinharness/pybot-workbench` 0.1.0 and `@penguinharness/screen-studio` 1.0.0, merged since 2026.11.28. Every other package keeps the version it had in 2026.11.28.

## [2026.11.28]

### @penguinharness/use-firecrawl 0.2.20

Firecrawl Search is no longer installed on new default Agents. Install it on the Agents that should search the web with Firecrawl. An Agent that already has it keeps it. The Skill itself is unchanged.

## [2026.11.26]

### @penguinharness/continual-learning 0.2.20

Continual Learning is no longer installed on new default Agents. Install it on the Agents that should learn from their long tasks. Version 0.2.19 was released with the plugin marked for preinstallation, and 0.2.20 corrects that. The learning hook itself is unchanged.

## [2026.11.25]

A2UI, External Plugin Porting, Firecrawl and Continual Learning reach their stable 0.2.19 versions. Their content is that of the release candidates they replace. Every other package keeps the version it had in 2026.11.23-rc.10.

| Package | Version |
| --- | --- |
| `@penguinharness/a2ui` | 0.2.19 |
| `@penguinharness/continual-learning` | 0.2.19 |
| `@penguinharness/skill-porting` | 0.2.19 |
| `@penguinharness/use-firecrawl` | 0.2.19 |

## [2026.11.23-rc.10]

### @penguinharness/penguin-snowboard 0.2.0-rc.1

Charge a jump on the snow itself or with Space. Brake or tuck on the ground and turn in the air. Follow numbered flags and carved tracks down the ridge, then retry the course from the finish.

### @penguinharness/midnight-rhythm 0.2.0-rc.2

Play the new Encore arrangement. Match the arrows on the pads and notes, and follow the ring to hold a note through its end. Letting go early gives feedback at the gate.

### @penguinharness/pocket-arcade 0.2.0-rc.1

Deliver six rooftop stamps in Rooftop Post, or queue your next turn in Canal Courier. Each cabinet keeps its own best score, and your mute choice carries across all ten games.

## [2026.11.23-rc.9]

### @penguinharness/continual-learning 0.2.19-rc.2

A product that ships this package installs its learning hook on newly provisioned default Agents. Other Agents can install it individually.

## [2026.11.23-rc.8]

### @penguinharness/character-chat 0.2.21

Use the speaker beside a character’s reply to play it with the Project’s speech model. Pause or stop playback, or choose a different reply, including replies from earlier chapters. Requires the multimodal tools plugin with transient speech playback.

## [2026.11.23-rc.7]

Midnight Rhythm, Frostline, Pocket Arcade and Worlds Anthems can be installed individually on an Agent. Their tarballs can also be transferred to an offline machine.

### @penguinharness/midnight-rhythm 0.2.0-rc.1

Choose the Night ride or its syncopated Encore chart. Strike the upper or lower lane as a note crosses the gate, and hold ribbon notes to the end. Each of the four stations has its own phrase. The results show your grade, accuracy and best score for the route.

### @penguinharness/penguin-snowboard 0.1.0-rc.2

Jump and land cleanly inside two marked snow zones to complete the downhill challenge. The course shows the distance to the next zone. The finish flag counts the zones you landed in, and the touch controls fit inside compact workbench windows.

### @penguinharness/pocket-arcade 0.1.0-rc.2

Replay the current Tape Loop phrase, then tap back its notes. Each pad has its own sound. The ten cabinets support pausing and return you to the game you just played in the arcade index.

### @penguinharness/worlds-anthems 0.1.0-rc.2

Play, pause and scrub the original instrumentals Northbound and Afterglow offline. The official Worlds tracks still stream from SoundCloud. Each playlist advances when a track ends, and Repeat playlist starts it again after the last track.

## [2026.11.23-rc.6]

This release adds standalone packages for the Agent content and workbenches previously maintained in PenguinHarness. A2UI, External Plugin Porting and Firecrawl keep their default Agent installation policy. The other packages are available individually.

| Package | Version |
| --- | --- |
| `@penguinharness/a2ui` | 0.2.19-rc.1 |
| `@penguinharness/action-minutes` | 0.2.19-rc.1 |
| `@penguinharness/continual-learning` | 0.2.19-rc.1 |
| `@penguinharness/daily-draw` | 0.2.19-rc.1 |
| `@penguinharness/fridge-keeper` | 0.2.19-rc.1 |
| `@penguinharness/humanizer` | 0.2.19-rc.1 |
| `@penguinharness/party-charades` | 0.2.19-rc.1 |
| `@penguinharness/reading-desk` | 0.2.20-rc.1 |
| `@penguinharness/skill-porting` | 0.2.19-rc.1 |
| `@penguinharness/tabletop-desk` | 0.2.19-rc.1 |
| `@penguinharness/use-claude-code` | 0.2.19-rc.1 |
| `@penguinharness/use-firecrawl` | 0.2.19-rc.1 |

## [2026.11.23-rc.5]

Install the optional Transport Ship workbench with `harbor-pulse-1.4.0.tgz`. You can transfer this tarball to an offline machine and install it there. The `packages.json` attachment lists each workbench and its SHA-512 integrity.

### @penguinharness/harbor-pulse 1.4.0

Transport Ship includes the original game and its sound. Open the workbench and press Play, even on the first launch without an internet connection. If you previously saved a personal copy, you can still open it from the game toolbar.

## [2026.11.23-rc.4]

Install the optional Transport Ship workbench with `harbor-pulse-1.3.0.tgz`. The first launch downloads the game from its author. The `packages.json` attachment lists the SHA-512 integrity of each package.

### @penguinharness/harbor-pulse 1.3.0

Transport Ship saves the verified original game from its author on first launch and plays locally with sound on subsequent visits. Previously imported games open automatically. To start on a computer without internet access, prepare a private workbench ZIP on a connected computer.

## [2026.11.23-rc.3]

Study Map and Midnight Rhythm are optional workbenches. Choose their tarballs below for manual installation. The `packages.json` attachment lists the SHA-512 integrity of each package.

### @penguinharness/midnight-rhythm 0.1.0-rc.2

Press up to send the penguin into the air or down to crouch on the sled, even between notes. Follow the midnight train along the two lanes. The star gate marks a successful hit, and reduced motion keeps the lane changes while holding the scenery still.

### @penguinharness/study-map 1.2.0

Study Map opens with a field for notes, a passage or a public GitHub repository. Choose an example below it or reopen a saved study at its last selected node.

## [2026.11.23-rc.2]

Four optional workbenches join the GitHub release catalog. Choose a game or music player below and install its tarball from the release attachments. The `packages.json` attachment lists the package name, version, filename and SHA-512 digest for every workbench.

### @penguinharness/pocket-arcade 0.1.0-rc.1

Pocket Arcade adds ten original games with touch and keyboard controls. Open the cartridge shelf in a workbench, or play individual games offline from their standalone HTML pages.

### @penguinharness/worlds-anthems 0.1.0-rc.1

Worlds Anthems is an optional player for eight League of Legends Worlds tracks. Its season playlist drives the official SoundCloud widget, with transport, volume, seeking and direct links to each recording.

### @penguinharness/midnight-rhythm 0.1.0-rc.1

Midnight Rhythm adds an optional two-lane penguin rhythm game with the original instrumental track *Last Train After Midnight*. Play with the keyboard or touch pads, pause and resume, and replay the track after the scorecard.

### @penguinharness/penguin-snowboard 0.1.0-rc.1

Frostline is an optional downhill snowboarding game with original Antarctic scenery, keyboard and touch controls, scored aerial tricks, and recoverable wipeouts.

## [2026.11.23-rc.1]

This first GitHub prerelease includes the optional workbench packages below. Each tarball matches the SHA-512 digest in the attached `packages.json`.

### @penguinharness/harbor-pulse 1.2.0

Transport Ship plays in one click. The workbench opens the author’s own online game, with mouse capture, and still contains no game code. When the game’s website cannot be reached, the workbench says so and offers to try again, open the game in the browser, or play offline. Playing offline from a local game file moves behind the **Play offline: choose a local file** link, and a remembered file opens with **Play offline**.

### @penguinharness/kaoyan-flashcards 0.2.20

During a quiz, Enter and Space activate the focused answer or toolbar button. Filters and Import keep keyboard input while open. Escape closes the panel and returns focus to the control that opened it.

### @penguinharness/study-map 1.1.0

- Source lines are readable inside PenguinHarness, and the page and its diagram follow the app's light or dark look instead of only the system's.
- The example says what to do first, and **Import** is the main button. **Import** also takes pasted text.
- A failed import reopens the dialog with what you entered and the reason. Pressing Enter in the address field no longer reopens the dialog over the import. Addresses without `https://`, ending in `.git` or pointing into the tree are accepted.
- The note about files left out appears only when readable files did not fit. A complete study shows its file count.
- Documents wrap in the source pane and their nodes are described as sections. AI and error messages use everyday words and name the Models page. **Remove** sits beside the **Studies** list.

### @penguinharness/english-workbench 0.3.0

- Annotated words are boxed in the text as the reader promises, including inflected forms and phrases, and any word of a boxed phrase opens the phrase's note.
- An empty library offers **Start reading**, and an empty review links back to reading and says when the next word comes up.
- A browser without an English voice says so once, instead of asking you to click again.
- The lesson picture on **Today** is shaded in dark mode.

### @penguinharness/perler-studio 0.2.20

The legend has separate buttons to highlight a colour and replace its beads. The replacement button stays visible on touchscreens. After a swap, keyboard focus moves to the replacement colour.
