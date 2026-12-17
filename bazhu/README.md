# 粑猪游戏厅 · BAZHU ARCADE

Thirteen games and animations from [粑猪游戏厅](https://play.gros-michel.com/) by 白龙娘, each packaged as its own PenguinHarness plugin. Each work is a single HTML file that a model generated from the author's prompt. The plugin runs that file unchanged and offline in a workbench tab, beneath a bar that shows the prompt and the credit.

| Plugin | Work | Kind | Model |
| --- | --- | --- | --- |
| [bazhu-dustfall](../plugins/bazhu-dustfall) | 赤砂风暴 · DUSTFALL | Game | GPT-6.3 Astra |
| [bazhu-cloud-voyage](../plugins/bazhu-cloud-voyage) | 云海飞行 | Game | GPT-6.3 Astra |
| [bazhu-banana-yard](../plugins/bazhu-banana-yard) | 蕉园保卫战 | Game | GPT-6.3 Astra |
| [bazhu-trackshift](../plugins/bazhu-trackshift) | 越轨 · TRACKSHIFT | Game | GPT-6.3 Astra |
| [bazhu-undertow](../plugins/bazhu-undertow) | 暗潮 · UNDERTOW | Game | GPT-6.3 Astra |
| [bazhu-dryfall](../plugins/bazhu-dryfall) | 断流行动 · OPERATION DRYFALL | Game | GPT-6.3 Astra |
| [bazhu-sunchaser](../plugins/bazhu-sunchaser) | 逐日号 · 瓶中远航 | Animation | GPT-6.3 Astra |
| [bazhu-musa](../plugins/bazhu-musa) | 弧光 · MUSA | Animation | GPT-6.3 Astra |
| [bazhu-tide-rider](../plugins/bazhu-tide-rider) | 逐潮 · Tide Rider | Animation | GPT-6.3 Astra |
| [bazhu-northern-tour](../plugins/bazhu-northern-tour) | 北巡 · 秦始皇骑北极熊 | Animation | GPT-6.3 Astra |
| [bazhu-pelican-svg](../plugins/bazhu-pelican-svg) | 鹈鹕骑自行车 · 纯 SVG 2D 动画 | Animation | Gemini 4 Krypton |
| [bazhu-sea-breeze](../plugins/bazhu-sea-breeze) | 乘着海风 · 鹈鹕骑行 | Animation | GPT-6.3 Astra |
| [bazhu-petal-tide](../plugins/bazhu-petal-tide) | Petal Tide | Animation | GPT-6.3 Astra |

## Credit and licence

The works and their prompts belong to their author, 白龙娘. They are redistributed here with credit. The site publishes no licence for them, so they are not covered by this repository's Apache-2.0 licence, which applies to the workbench wrapper only. Each plugin's `NOTICE.md` and README say so in English and Chinese, link the work's page and original HTML, and reproduce the Three.js licence where the file bundles it. The three first-person shooters also state that they are not affiliated with any game named in their prompt. Titles, descriptions and icons name no existing game, and the icons are drawn for these plugins; the author's cover images are not shipped.

If the original author or a rights holder objects, open an issue at https://github.com/Prism-Shadow/penguin-harness-apps/issues or contact us, and this plugin will be removed.

如原作者或权利人认为侵权，请提交 issue 或联系我们，我们会删除本插件。

## Layout

- `works.mjs`: the catalog. One entry per work, with its slug, titles, descriptions, controls, colour icon (the workbench header) and monochrome mark (the App Center tile, the sidebar row and the plugin-market card, which draw a third-party icon only when it is `currentColor`), both drawn from the running work, versions, and whether it needs pointer lock, bundles Three.js or carries the shooter notice.
- `shared/`: the workbench wrapper every plugin copies: `index.html`, `host.js`, `host.css` and the handler `index.ts`.
- `build.mjs`: writes everything under `plugins/bazhu-*/` except the author's files, from the catalog, `shared/` and each plugin's `original/meta.json`.
- `import.mjs`: copies a downloaded `source.html` and `meta.json` into a plugin, after checking the file against the digest recorded at download.
- `bazhu.test.mjs` (part of `npm test`) and `originals.browser.mjs` (headless Chromium, run in CI by the 粑猪游戏厅 workflow: each work loads offline, and inside a frame like the app's it takes the keyboard on opening and again on a click after the app had it).

Each plugin holds:

- `workbenches/<slug>/ui/original/source.html`: the author's file, byte for byte. Git and Prettier leave it alone (`.gitattributes`, `.prettierignore`).
- `original/meta.json`: what the work's page published (title, model, reasoning effort, rounds, times, prompts, URLs) and the file's SHA-256 and length.
- `original/PROMPT.md`: the prompt record, every round verbatim.
- `workbenches/<slug>/ui/index.html`: the bar and the frame. The frame's sandbox is `allow-scripts allow-pointer-lock`, so the work runs at an opaque origin and cannot reach the PenguinHarness page or its API. Browser storage is unavailable there, so best scores are not kept. While the work does not have the keyboard, a clear layer covers it, and a click on the layer gives the keys back to the work: a click on the work itself is not enough when it cancels `pointerdown`, and the bar first focuses its own frame in the app.

## Working on the collection

Use Node 24 at the repository root.

```sh
node bazhu/build.mjs                       # regenerate the plugins after editing the catalog or shared/
npm test -- bazhu/                         # offline guard, digests, notices, sandbox, generator output
npx playwright-core install --only-shell chromium   # once, for the browser check below
node --test bazhu/originals.browser.mjs    # each page in Chromium with the network cut off
```

To re-import a revised work, download its `source.bin` as `source.html` with a `meta.json` beside it in `<downloads>/<kind>-<id>/`, run `node bazhu/import.mjs <downloads>`, rebuild, and give the plugin a new version in `works.mjs`.

To take a work down, delete `plugins/<slug>/` and its catalog entry, remove it from the table above, and cut a release. Remove it from the plugin directory, and deprecate its npm versions if any were published.
