---
name: ui-style-teenage-engineering
description: Build or restyle a UI in an industrial-hardware style inspired by the public design language of Teenage Engineering — warm anodized-aluminium greys, an inset black OLED screen, round knobs and physical square keys, all-caps monospaced labels on a precise grid, and one functional signal orange (#FF4F00). Use when the user asks for a "Teenage Engineering", "OP-1", synth, hardware, device-panel or geeky instrument look, or picks the 工业硬件派 style; covers tokens, type, components, motion, a ready prompt and a self-review checklist.
short_description: Industrial-hardware UI — anodized grey panels, OLED screen, knobs, mono labels, signal orange.
short_description_zh: 工业硬件派：阳极灰面板、内嵌 OLED 小屏、旋钮与实体键、等宽标注、信号橙。
version: 2026.12.10.1
---

# Industrial hardware UI (工业硬件派)

> 工业硬件 · 等宽字体 — 把合成器旋钮与阳极铝面板搬上屏幕，极客感拉满。
> (Industrial hardware, monospaced type: put a synthesizer's knobs and anodized-aluminium faceplate on screen, geekiness at full.)

This style is **inspired by the public design language of Teenage Engineering**. Use it as a visual vocabulary only: never copy the brand's logo, wordmark, product names (OP-1, OP-Z, pocket operator…), illustrations or copy into the user's product, and never present the result as that company's product. Trademarks belong to their owners.

## When to use

- Tools that benefit from feeling like an instrument: audio/music apps, sequencers, timers, IoT and device dashboards, developer utilities, maker tools, settings panels with many discrete controls.
- When the user asks for a "hardware", "synth", "device faceplate", "OP-1-like" or "geeky but friendly" look, or picks 工业硬件派 / `ui-style-teenage-engineering`.
- Not for long-form reading, editorial sites or emotional/lifestyle brands — the monospaced, labelled-control vocabulary tires in prose.

## Design language

Card keywords: **SPACE MONO · ANODIZED · TACTILE · OP-1 GRID**.

The screen is a physical object. A warm, matte grey faceplate holds a few modules: a recessed black screen that shows live data in orange, a row of round knobs, a row of square keys. Every control carries a tiny engraved-looking label in all-caps monospace. Colour is functional, not decorative: the faceplate is neutral, the screen is black, and **orange appears only where something is active, armed or recording**. Secondary instrument colours (mustard, steel blue, grey) identify parallel channels, never states.

The card's three principles:

1. **哑光铝底 — matte aluminium base.** Warm industrial grey, solid and tactile; no gloss, no gradients that imitate chrome.
2. **旋钮模块 — knob modules.** Physical-feeling keys and an inset screen; controls are grouped into modules on an even grid.
3. **信号功能橙 — signal orange.** High-contrast safety-marking orange used only for function (active, record, primary action).

## Tokens

### Card palette (exact, from the reference card)

| Role | Name | Hex | RGB |
| --- | --- | --- | --- |
| Background | 阳极灰白 anodized off-white | `#ECECE8` | 236 236 232 |
| Card / panel | 哑光铝壳 matte aluminium shell | `#DFDFD9` | 223 223 217 |
| Border | 机械刻线 machined line | `#B5B5AC` | 181 181 172 |
| Accent | 工业橙红 industrial orange-red | `#FF4F00` | 255 79 0 |

### Sampled from the card's sample component

| Token | Hex | Use |
| --- | --- | --- |
| `--te-screen` | `#121210` | OLED screen fill |
| `--te-key` | `#F3F4EF` | key and knob-cap face |
| `--te-key-travel` | `#BDBDB3` | hard shadow under keys (key "travel") |
| `--te-cursor` | `#58DFE5` | single playhead / cursor dot on the screen |
| `--te-ch-2` | `#E2A82B` | channel colour (mustard knob) |
| `--te-ch-3` | `#5B8EB9` | channel colour (steel-blue knob) |
| `--te-ch-4` | `#8E8E86` | channel colour (grey knob) |

### Derived (not on the card — chosen to fit the palette)

| Token | Hex | Use |
| --- | --- | --- |
| `--te-text` | `#1A1A18` | primary text, lowercase display headings |
| `--te-text-2` | `#5E5E57` | secondary text, engraved labels |
| `--te-text-3` | `#8A8A82` | tertiary text, scale ticks, placeholders |
| `--te-screen-text` | `#9A9A92` | dim text on the screen |
| `--te-panel-hover` | `#D6D6CF` | hovered panel / row |
| `--te-panel-pressed` | `#CDCDC5` | pressed row, selected list item |
| `--te-accent-hover` | `#FF6519` | hovered orange key |
| `--te-accent-pressed` | `#E04600` | pressed orange key |
| `--te-focus` | `#FF4F00` | 2px focus outline, 2px offset |
| `--te-disabled-text` | `#A9A9A1` | disabled label |
| `--te-disabled-face` | `#E6E6E1` | disabled key face (no travel shadow) |
| `--te-success` | `#3F8F5A` | success LED / text |
| `--te-warning` | `#E2A82B` | warning (reuses mustard channel colour) |
| `--te-danger` | `#D7261E` | destructive; always with an icon or word, since it sits near the accent |

```css
:root {
  --te-bg: #ECECE8; --te-panel: #DFDFD9; --te-line: #B5B5AC; --te-accent: #FF4F00;
  --te-screen: #121210; --te-key: #F3F4EF; --te-key-travel: #BDBDB3; --te-cursor: #58DFE5;
  --te-ch-2: #E2A82B; --te-ch-3: #5B8EB9; --te-ch-4: #8E8E86;
  --te-text: #1A1A18; --te-text-2: #5E5E57; --te-text-3: #8A8A82; --te-screen-text: #9A9A92;
  --te-panel-hover: #D6D6CF; --te-panel-pressed: #CDCDC5;
  --te-accent-hover: #FF6519; --te-accent-pressed: #E04600;
  --te-disabled-text: #A9A9A1; --te-disabled-face: #E6E6E1;
  --te-success: #3F8F5A; --te-warning: #E2A82B; --te-danger: #D7261E;
}
```

`tokens.json` in this folder carries the same values (plus type, spacing, radius, border, shadow and motion) for code generation.

## Typography

Card spec: **DINish + Space Mono**, ALL-CAPS MONO, 全小写标题 · 精密等宽刻度 (all-lowercase headings, precise monospaced scales).

- **Display / UI sans — DINish** (open, SIL OFL; a DIN 1451 revival). Stack: `"DINish", "D-DIN", "Barlow", "Bahnschrift", "Roboto Condensed", "Arial Narrow", system-ui, sans-serif`. Bahnschrift ships with Windows and is a good local stand-in.
- **Labels, values, numerals — Space Mono** (open, SIL OFL). Stack: `"Space Mono", "JetBrains Mono", "IBM Plex Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace`.
- CJK fallback: append `"Noto Sans SC", "PingFang SC", "Microsoft YaHei"` to the sans stack.
- Bundle DINish and Space Mono (both OFL, woff2) when the project allows self-hosted fonts; otherwise the stacks above degrade cleanly.

| Step | Size / line-height | Weight | Tracking | Case | Family |
| --- | --- | --- | --- | --- | --- |
| Display | 56 / 0.95 | 700 | -0.03em | lowercase | sans |
| H1 | 32 / 1.05 | 700 | -0.02em | lowercase | sans |
| H2 | 20 / 1.2 | 600 | -0.01em | lowercase | sans |
| Body | 15 / 1.5 | 400 | 0 | sentence | sans |
| Label | 11 / 1.2 | 400 | +0.14em | ALL CAPS | mono |
| Value | 13 / 1.3 | 400 | +0.04em | as data | mono |
| Key legend | 12 / 1 | 700 | +0.08em | ALL CAPS / digits | mono |

Numerals: always monospaced and tabular (`font-variant-numeric: tabular-nums slashed-zero`), zero-padded for indices (`01`, `02`), units in caps after a space (`128 BPM`, `44.1 KHZ`).

## Layout: spacing, grid, radius, borders, elevation

- **Spacing:** 4px base; scale 4, 8, 12, 16, 20, 24, 32, 48, 64. Module padding 16–24px; gap between modules 12–16px.
- **OP-1 grid:** lay controls out as equal cells. A control row has N equal columns (`grid-template-columns: repeat(N, 1fr)`); knobs centre in their cells, labels centre beneath. Panels align to a 12-column page grid with 16px gutters. Nothing floats off-grid.
- **Radius:** panel 10px, screen 6px, key 4px, knob 50%, input 4px. No pills except LEDs.
- **Borders:** 1px `--te-line` around panels, keys, inputs; screens get a 1px `#000` inner border. Dividers are 1px `--te-line` hairlines inset by the panel padding.
- **Elevation:** physical, not glassy.
  - Panel: `box-shadow: 0 1px 0 rgba(255,255,255,.7) inset, 0 10px 30px rgba(40,40,30,.08);`
  - Key: hard travel shadow, no blur: `box-shadow: 0 2px 0 var(--te-key-travel);` — pressed: `transform: translateY(2px); box-shadow: none;`
  - Knob cap: `box-shadow: 0 3px 6px rgba(40,40,30,.18), inset 0 -2px 0 rgba(0,0,0,.05);`
  - Screen: recessed, `box-shadow: inset 0 2px 6px rgba(0,0,0,.6);`

## Components

```css
body { background: var(--te-bg); color: var(--te-text); font: 15px/1.5 "DINish", "Bahnschrift", system-ui, sans-serif; }
.label { font: 11px/1.2 "Space Mono", ui-monospace, monospace; letter-spacing: .14em; text-transform: uppercase; color: var(--te-text-2); }

/* Panel (faceplate module) */
.panel { background: var(--te-panel); border: 1px solid var(--te-line); border-radius: 10px; padding: 20px;
  box-shadow: 0 1px 0 rgba(255,255,255,.7) inset, 0 10px 30px rgba(40,40,30,.08); }

/* Inset OLED screen */
.screen { background: var(--te-screen); border: 1px solid #000; border-radius: 6px; padding: 16px 20px;
  color: var(--te-screen-text); font-family: "Space Mono", monospace; box-shadow: inset 0 2px 6px rgba(0,0,0,.6); }
.screen .on { color: var(--te-accent); font-weight: 700; }   /* live value / waveform stroke */

/* Square key (button) */
.key { height: 40px; min-width: 56px; padding: 0 14px; background: var(--te-key); color: var(--te-text);
  border: 1px solid var(--te-line); border-radius: 4px; box-shadow: 0 2px 0 var(--te-key-travel);
  font: 700 12px/1 "Space Mono", monospace; letter-spacing: .08em; text-transform: uppercase; }
.key:hover { background: #fff; }
.key:active, .key[aria-pressed="true"] { transform: translateY(2px); box-shadow: none; }
.key.primary { background: var(--te-accent); border-color: var(--te-accent-pressed); color: #fff; box-shadow: 0 2px 0 #B83800; }
.key.primary:hover { background: var(--te-accent-hover); }
.key:focus-visible { outline: 2px solid var(--te-focus, #FF4F00); outline-offset: 2px; }
.key:disabled { background: var(--te-disabled-face); color: var(--te-disabled-text); box-shadow: none; }

/* Knob: cap + coloured centre; value = rotation of an indicator */
.knob { width: 56px; aspect-ratio: 1; border-radius: 50%; background: var(--te-key); border: 1px solid var(--te-line);
  display: grid; place-items: center; box-shadow: 0 3px 6px rgba(40,40,30,.18); }
.knob::after { content: ""; width: 44%; aspect-ratio: 1; border-radius: 50%; background: var(--knob-color, var(--te-accent)); }

/* Input */
.field { height: 36px; padding: 0 10px; background: var(--te-key); border: 1px solid var(--te-line); border-radius: 4px;
  font: 13px "Space Mono", monospace; color: var(--te-text); }
.field:focus { outline: 2px solid var(--te-accent); outline-offset: 1px; }

/* LED badge */
.led { display: inline-flex; align-items: center; gap: 6px; font: 11px "Space Mono", monospace; letter-spacing: .12em; text-transform: uppercase; }
.led::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--led, var(--te-text-3)); }
.led.on { --led: var(--te-accent); }
```

- **Buttons:** square keys. One orange key per module at most (the armed/primary action: REC, RUN, SAVE). Secondary keys are light faces; icon keys are square 40×40.
- **Inputs:** light key-face fields with mono text; label above in `.label`; numeric inputs may be shown as knobs or steppers (`– 128 +`).
- **Toggles:** a small key that latches (`aria-pressed`), with an LED dot that turns orange when on.
- **Cards / modules:** `.panel`; title as a `.label` top-left, a value or LED top-right.
- **Lists / tables:** rows 36px, 1px `--te-line` separators, index column zero-padded mono (`01`), values right-aligned mono; selected row `--te-panel-pressed` with a 3px orange bar at left.
- **Tabs:** a row of keys; the active tab is the pressed key (no travel shadow, darker face) with an orange LED.
- **Badges:** `.led` text, or a mono caps tag with 1px border and 2px radius.
- **Dialogs:** a `.panel` on a `rgba(26,26,24,.35)` scrim; header `.label`, body sans, keys bottom-right; never blur the backdrop.
- **Command bar:** an inset `.screen` strip with a mono prompt (`> `) and orange caret; results as rows on the panel beneath.
- **Data display:** live data belongs on the black screen — orange strokes, a single cyan cursor dot, dotted grey baselines (`stroke-dasharray: 2 6`), mono readouts top-left/top-right.
- **Empty state:** a dark screen showing a flat dotted line and a mono caption (`NO SAMPLES · PRESS REC`), plus one orange key.

## Motion

Mechanical and short. Key press 60–80ms `linear` (the travel), release 120ms `ease-out`. Knob rotation follows input 1:1 with no easing. LEDs switch instantly or blink with `steps(1)`; recording blink 1s period. Screen content may scroll or redraw like a display (`steps()`), never fade or bounce. Respect `prefers-reduced-motion` by removing blinks.

## Iconography

Monoline geometric glyphs, 1.5px stroke at 20px (1.25px at 16px), square caps, built from circles and straight lines — a dial, a square, a triangle. Icons sit in square keys or next to mono labels; filled orange only when active. No emoji, no skeuomorphic chrome renderings.

## Do / Don't

- Do: keep one faceplate grey per surface; label every control in mono caps; give data its own black screen; put orange only on active/armed/primary.
- Do: zero-pad indices, use tabular numerals, align controls to equal-width cells.
- Don't: use orange for decoration, headings or large fills; add gradients, glass, glossy chrome or neon glows.
- Don't: mix several accent colours as states; channel colours identify tracks, not success/warning.
- Don't: set headings in all caps — headings are lowercase sans; captions are caps mono.

## Light and dark

The style is light by nature (a grey faceplate). For a dark variant, keep the screen idea and darken the faceplate (derived): background `#2A2A27`, panel `#34342F`, line `#4A4A44`, key face `#45453F`, key travel `#1E1E1B`, text `#ECECE8` / `#B5B5AC` / `#8A8A82`; orange and the screen stay as they are. Do not invert the screen to white in either mode.

## Quick prompt (复刻指令, verbatim from the card)

> Teenage Engineering 硬件风：阳极暖灰 #ECECE8 配内嵌深黑 OLED 小屏、圆旋钮与实体方键；全站等宽标注字，仅以工业橙 #FF4F00 做功能高亮。

## Self-review checklist

- [ ] Background `#ECECE8`, panels `#DFDFD9` with 1px `#B5B5AC` borders; no other greys introduced for surfaces.
- [ ] Orange `#FF4F00` appears only on active/armed/primary elements (count them: one per module at most).
- [ ] Live data sits on an inset black screen with orange strokes and mono readouts.
- [ ] Every control has an all-caps monospaced label with wide tracking; headings are lowercase sans.
- [ ] Numerals are tabular and zero-padded where they index.
- [ ] Keys have a hard 2px travel shadow and press down by 2px; knobs are round caps with a coloured centre.
- [ ] Controls align to equal grid cells; spacing uses the 4px scale.
- [ ] No gradients, glass, emoji, or brand marks/product names of the reference company.
- [ ] Focus is visible (2px orange outline) and text contrast passes WCAG AA (body text `#1A1A18` on `#ECECE8`).

## Files in this Skill

- `preview.webp` — the reference card (palette, type, the sample synth panel). Open it with an image viewer or read it as an image before designing; compare your result against it.
- `tokens.json` — machine-readable tokens; `palette` holds the four card values, `color` marks each value `card`, `sampled` or `derived`.
- `example.html` — one self-contained offline page: the card's synth panel (screen, FREQ/MOD/ENV/MIX knobs, 01–04 keys and REC) plus a small sample-library screen with nav, table, form, buttons and an empty state. Open it directly in a browser (`file://`); no network needed.
