---
name: ui-style-nothing
description: Build or restyle a UI in a dot-matrix mechanical style inspired by the public design language of Nothing — matte ink black (#0A0A0A) under a faint dot grid, pixel/dot-matrix display type for titles and numbers, rounded and capsule-shaped modular widgets with 1px dark edges, only black, white and one signal red dot (#D71921). Use when the user asks for a "Nothing", dot-matrix, Glyph, LED, pixel-font, retro-display or monochrome-with-red widget look, or picks the 点阵机械派 style; covers tokens, type (with an offline dot-matrix technique), components, motion, a ready prompt and a self-review checklist.
short_description: Dot-matrix mechanical UI — ink black, dot grid, pixel numerals, capsule widgets, one red dot.
short_description_zh: 点阵机械派：哑光墨黑与点阵网格、像素点阵数字、胶囊微件、仅黑白加一颗红点。
version: 2026.12.10.1
---

# Dot-matrix mechanical UI (点阵机械派)

> 点阵像素 · 机械感 — 复古点阵像素碰撞极简黑白红，像一块透明机械腕表。
> (Dot-matrix pixels, mechanical feel: retro dot-matrix pixels meet minimal black, white and red, like a transparent mechanical watch.)

This style is **inspired by the public design language of Nothing**. Use it as a visual vocabulary only: never copy the brand's logo, wordmark, product names (Phone, Ear, Glyph Interface…), its proprietary typefaces (NDot, NType), illustrations or copy into the user's product, and never present the result as that company's product. Trademarks belong to their owners.

## When to use

- Widgets, dashboards, clocks, timers, recorders, music players, device companion apps, status pages, launch pages for hardware or developer products.
- When the user asks for "Nothing-like", "dot-matrix", "Glyph", "LED display", "pixel font", "black-white-red", "transparent tech" or picks 点阵机械派 / `ui-style-nothing`.
- Not for dense forms, long reading or colour-coded data (charts with many series) — the palette has no room for categorical colour.

## Design language

Card keywords: **NDOT PIXEL · GLYPH LED · RED + B&W · MODULAR**.

A black slab with a faint dot grid, like a perforated panel. Information lives in self-contained modules: rounded-square widgets and full-width capsules, each a slightly lifted black (`#141414`) with a thin `#2A2A2A` edge. Large numbers and titles are set in a dot-matrix or pixel face, everything small is in tracked all-caps monospace. Colour is binary: white for content, grey for labels, and **red only for what is live right now** — recording, alarm, notification — as small dots, a short arc or one bar, never as a fill. It feels mechanical and exposed, like seeing the parts of a watch.

The card's three principles:

1. **点阵像素字 — dot-matrix pixel type.** Retro LED-display feel for titles and numbers.
2. **胶囊微件 — capsule widgets.** High-contrast rounded modules (circles, rounded squares, pills).
3. **纯黑白红 — pure black, white, red.** A single red dot carries state.

## Tokens

### Card palette (exact, from the reference card)

| Role | Name | Hex | RGB |
| --- | --- | --- | --- |
| Background | 哑光墨黑 matte ink black | `#0A0A0A` | 10 10 10 |
| Card / module | 机械暗壳 mechanical dark shell | `#141414` | 20 20 20 |
| Border | 点阵刻边 dot-matrix edge | `#2A2A2A` | 42 42 42 |
| Accent | 机械猩红 mechanical scarlet | `#D71921` | 215 25 33 |

(Sampled check: the sample component's modules render exactly `#141414`, the red dot `#D71A21`.)

### Derived (not on the card — chosen to fit the palette)

| Token | Hex / value | Use |
| --- | --- | --- |
| `--nt-text` | `#FFFFFF` | primary content, display numerals |
| `--nt-text-2` | `#8C8C8C` | labels (`LONDON · GMT`, `84% PWR`) |
| `--nt-text-3` | `#5A5A5A` | tertiary, inactive dots, placeholders |
| `--nt-dot` | `rgba(255,255,255,.07)` | background dot grid (1.5px dots, 18px pitch) |
| `--nt-module-hover` | `#1A1A1A` | hovered module/row |
| `--nt-module-pressed` | `#202020` | pressed module/row |
| `--nt-track` | `#3A3A3A` | gauge tracks, inactive bars |
| `--nt-focus` | `2px solid #FFFFFF`, offset 2px | focus outline |
| `--nt-disabled` | `#3A3A3A` text on `#141414` | disabled |
| `--nt-red-glow` | `0 0 10px rgba(215,25,33,.55)` | glow around the live red dot |
| `--nt-success` | `#FFFFFF` (solid white dot) | success / on — no green in this style |
| `--nt-warning` | `#BDBDBD` (dotted/outlined white) | warning / pending |
| `--nt-danger` | `#D71921` | error / destructive / recording |

Status therefore reads by **shape and word**, not hue: solid white dot = on/ok, hollow or dotted ring = pending/warn, red dot = live/error. Always add a word label.

```css
:root {
  --nt-bg: #0A0A0A; --nt-module: #141414; --nt-line: #2A2A2A; --nt-red: #D71921;
  --nt-text: #FFFFFF; --nt-text-2: #8C8C8C; --nt-text-3: #5A5A5A;
  --nt-dot: rgba(255,255,255,.07); --nt-track: #3A3A3A;
  --nt-module-hover: #1A1A1A; --nt-module-pressed: #202020;
}
```

`tokens.json` in this folder carries the same values (plus type, spacing, radius, border, shadow and motion).

## Typography

Card spec: **NDot / Geist Pixel**, PIXEL · MONO, 点阵显示字 · 全大写等宽 (dot-matrix display type; all-caps monospace).

- **Display (titles, big numbers) — Geist Pixel** (open, SIL OFL) is the open alternative to the proprietary NDot. Other open options: **Doto** (OFL, round-dot matrix), **DotGothic16** (OFL, pixel, covers CJK). Stack: `"Geist Pixel", "Doto", "DotGothic16", "Space Mono", ui-monospace, monospace`.
- **UI text — a neutral grotesk.** Stack: `"Inter", "Space Grotesk", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` (NType is a proprietary reference only).
- **Labels — mono caps.** Stack: `"Geist Mono", "Space Mono", "JetBrains Mono", ui-monospace, monospace`.
- Bundle Geist Pixel (or Doto) plus Geist Mono when the project allows self-hosted fonts. **When no pixel font can be shipped**, render display numerals with a 5×7 dot-matrix (inline SVG/canvas or CSS grid — see `example.html`, which draws `10:42` from a tiny glyph table), or apply a dot mask to heavy mono text:
  ```css
  .dotmask { font: 700 64px/1 "Space Mono", ui-monospace, monospace;
    -webkit-mask: radial-gradient(circle, #000 1.7px, transparent 2.1px) 0 0 / 5px 5px;
            mask: radial-gradient(circle, #000 1.7px, transparent 2.1px) 0 0 / 5px 5px; }
  ```

| Step | Size / line-height | Weight | Tracking | Case | Family |
| --- | --- | --- | --- | --- | --- |
| Display | 72 / 1 | pixel | +0.02em | UPPER / digits | pixel |
| H1 | 40 / 1.05 | pixel | +0.04em | UPPER | pixel |
| H2 | 18 / 1.2 | 500 | 0 | Sentence or UPPER | grotesk |
| Body | 14 / 1.5 | 400 | 0 | sentence | grotesk |
| Capsule text | 16 / 1 | 400 | +0.02em | UPPER | grotesk, digits pixel |
| Label | 11 / 1.2 | 400 | +0.16em | ALL CAPS | mono |

Numerals: tabular, monospaced, zero-padded time (`00:48`, `10:42`), `·` (middle dot) as the separator in labels.

## Layout: spacing, grid, radius, borders, elevation

- **Spacing:** 4px base; scale 4, 8, 12, 16, 20, 24, 32, 48, 64. Module padding 20–24px; module gap 12px.
- **Modular grid:** widgets snap to a 4-column grid of square-ish cells (1×1, 2×1, 4×1 capsule). Sizes are multiples of the cell; gaps equal.
- **Dot grid background:** `background: radial-gradient(circle, var(--nt-dot) 1px, transparent 1.5px) 0 0 / 18px 18px, var(--nt-bg);`.
- **Radius:** widget 24px, small module 16px, capsule/pill 999px, button 999px, input 12px, circles 50%.
- **Borders:** every module has `1px solid #2A2A2A`. No dividers inside modules — use spacing.
- **Elevation:** none. Flat black-on-black separation by `#141414` vs `#0A0A0A` and the edge; the only glow allowed is around the red dot.

## Components

```css
body { background: radial-gradient(circle, rgba(255,255,255,.07) 1px, transparent 1.5px) 0 0 / 18px 18px, #0A0A0A;
  color: #fff; font: 14px/1.5 "Inter", "Space Grotesk", system-ui, sans-serif; }
.label { font: 11px/1.2 "Geist Mono", "Space Mono", ui-monospace, monospace; letter-spacing: .16em; text-transform: uppercase; color: var(--nt-text-2); }

/* Widget */
.widget { background: var(--nt-module); border: 1px solid var(--nt-line); border-radius: 24px; padding: 22px 24px; }
.widget:hover { background: var(--nt-module-hover); }

/* Capsule */
.capsule { display: flex; align-items: center; gap: 14px; height: 64px; padding: 0 24px; border-radius: 999px;
  background: var(--nt-module); border: 1px solid var(--nt-line); text-transform: uppercase; font-size: 16px; }

/* Red live dot */
.live { width: 12px; height: 12px; border-radius: 50%; background: var(--nt-red); box-shadow: 0 0 10px rgba(215,25,33,.55); }

/* Buttons */
.btn { height: 40px; padding: 0 18px; border-radius: 999px; border: 1px solid #fff; background: transparent; color: #fff;
  font: 12px "Geist Mono", "Space Mono", monospace; letter-spacing: .14em; text-transform: uppercase; }
.btn:hover { background: rgba(255,255,255,.08); }
.btn.primary { background: #fff; color: #000; }
.btn.primary:hover { background: #E6E6E6; }
.btn.record::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--nt-red); margin-right: 10px; display: inline-block; }
.btn:focus-visible, .field:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.btn:disabled { border-color: var(--nt-track); color: var(--nt-track); }

/* Input */
.field { height: 44px; padding: 0 16px; border-radius: 12px; background: var(--nt-bg); border: 1px solid var(--nt-line);
  color: #fff; font: 14px "Geist Mono", monospace; }

/* Toggle: capsule with a dot */
.toggle { width: 44px; height: 24px; border-radius: 999px; border: 1px solid var(--nt-text-3); position: relative; background: none; }
.toggle::after { content: ""; position: absolute; top: 4px; left: 4px; width: 14px; height: 14px; border-radius: 50%; background: var(--nt-text-3); }
.toggle[aria-checked="true"] { border-color: #fff; }
.toggle[aria-checked="true"]::after { left: 24px; background: #fff; }
```

- **Buttons:** pill only. Primary = white fill/black text; secondary = 1px white outline; record/destructive = outline with a red dot before the label. Never a solid red button.
- **Inputs:** black wells inside modules, 12px radius, mono text, white focus outline.
- **Cards / widgets:** one fact per widget (time, battery, now playing); label top-left in mono caps, big value in pixel type, status dot bottom-right.
- **Lists:** rows 52px inside a widget, no dividers, mono label left, value right; selected row `--nt-module-pressed` with a white dot.
- **Tabs:** a capsule track with dot indicators (`● ○ ○`), or mono caps words where the active one is white and the rest grey.
- **Badges:** mono caps with a leading dot: `● ON` (white), `○ SYNC` (grey ring), `● REC` (red).
- **Dialogs:** a 24px-radius widget centred on a `rgba(0,0,0,.7)` scrim with the dot grid visible; buttons as pills.
- **Command bar:** a capsule with a mono prompt and a blinking block cursor `█`.
- **Data display:** gauges as dashed circular tracks (`#3A3A3A`) with a white arc and an inner red arc for the live value; level meters and waveforms as rounded bars (white, one red, grey for inactive).
- **Empty state:** a dot-matrix glyph (e.g. a 7×7 dotted circle) in `--nt-text-3`, one mono caps line (`NO RECORDINGS`), one pill button.

## Motion

Mechanical and digital. Dot-matrix numerals change instantly or per-dot with `steps()`. Red live dot pulses at 1s with `steps(2)` or a soft opacity 1↔.35. Gauge arcs animate 300ms `cubic-bezier(.3,0,.2,1)`. Widgets press to `scale(.98)` 100ms. No springs, no parallax. Respect `prefers-reduced-motion` by stopping pulses.

## Iconography

Dot-built or monoline icons: 1.5px round-capped strokes at 20px, or icons drawn on a 7×7 dot grid. White on black, grey when inactive, red only for the live state. Circles and capsules dominate; no filled multi-colour icons.

## Do / Don't

- Do: keep everything black, white and grey; reserve red for the live state (small dots, one arc or bar), so it can be counted on one hand per view.
- Do: put big numbers in a pixel/dot face; put every small label in tracked mono caps with `·` separators.
- Do: build the screen from rounded modules with 1px `#2A2A2A` edges on a dot-grid background.
- Don't: add a second accent colour, gradients, shadows, or glassmorphism.
- Don't: use the pixel face for body text or anything under 18px.
- Don't: use solid red fills for buttons or large areas.

## Light and dark

Dark is native. A light variant (derived) mirrors it: background `#F2F2F2` with `rgba(0,0,0,.08)` dots, module `#FFFFFF`, edge `#DADADA`, text `#000000` / `#6B6B6B` / `#A3A3A3`, red unchanged. Keep exactly the same layout, type and single red dot.

## Quick prompt (复刻指令, verbatim from the card)

> Nothing 点阵机械风：哑黑 #0A0A0A 底配点阵网格，标题与数字用像素点阵体；圆形/胶囊模块化卡片，全屏仅黑、白与标志性红点 #D71921。

## Self-review checklist

- [ ] Background `#0A0A0A` with a faint dot grid; modules `#141414` with 1px `#2A2A2A` edges.
- [ ] Only black, white, greys and one red `#D71921`; red marks live state only, as small dots/arcs/bars (a handful per view at most), never as fills.
- [ ] Titles and big numerals are pixel/dot-matrix (font or rendered); labels are mono caps with wide tracking.
- [ ] Modules are rounded squares (24px) or capsules; buttons are pills.
- [ ] Status is readable without colour (shape + word).
- [ ] No shadows except the red-dot glow; no gradients.
- [ ] Focus visible as a white outline; contrast of grey labels ≥ 4.5:1 for text under 18px (`#8C8C8C` on `#141414` passes).
- [ ] No brand logos, product names or proprietary fonts of the reference company.

## Files in this Skill

- `preview.webp` — the reference card (palette, type, the sample clock/power widgets and voice-memo capsule). View it as an image before designing and compare your result against it.
- `tokens.json` — machine-readable tokens; `palette` holds the four card values, `color` marks each value `card`, `sampled` or `derived`.
- `example.html` — one self-contained offline page: the card's widgets (dot-matrix `10:42` clock, power gauge, voice-memo capsule with waveform) plus a small recorder screen with nav, list, form, buttons and an empty state. Its pixel numerals are drawn by a ~30-line 5×7 glyph renderer, so it needs no font files or network.
