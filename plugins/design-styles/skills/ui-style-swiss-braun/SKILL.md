---
name: ui-style-swiss-braun
description: Build or restyle a UI in a functionalist minimal style drawing on the International Typographic (Swiss) Style and Dieter Rams' design principles as seen in Braun products — archive off-white (#F4F3EE), a strict mathematical grid cut by 1px ink lines (#141413), square corners and no shadows, a neutral Helvetica-like grotesk with DIN-style timetable numerals, and one Swiss signal red (#E60012) reserved for the core action. Use when the user asks for "Swiss style", "International Typographic Style", "Braun", "Dieter Rams", "less but better", functionalist, timetable/railway-board, or a strict-grid minimal look, or picks the 功能主义极简 style; covers tokens, type, grid, components, motion, a ready prompt and a self-review checklist.
short_description: Functionalist minimal UI — off-white, strict 1px ink grid, square corners, neutral grotesk, one signal red.
short_description_zh: 功能主义极简：档案米白、1px 墨线严格网格、直角无投影、中性无衬线、仅一抹信号红。
version: 2026.12.10.1
---

# Functionalist minimal UI (功能主义极简)

> 瑞士铁路 · 博朗功能主义 — 少即更好：严格数学网格与一抹信号红，穿越半世纪不衰。
> (Swiss railways, Braun functionalism. Less but better: a strict mathematical grid and a touch of signal red, unfaded after half a century.)

This style is inspired by the public design language of Braun and draws on two public design traditions: the **International Typographic Style** (Swiss Style: Müller-Brockmann, Hofmann, Ruder) and the **functionalism of Dieter Rams' work for Braun**, including the look of Swiss railway signage. Use it as a design approach only: never copy a company's logo, wordmark, product names, the trademarked Swiss railway clock face, illustrations or copy into the user's product, and never present the result as Braun's, SBB's or any other company's product. Trademarks belong to their owners.

## When to use

- Information-first products: timetables, dashboards, admin tools, documentation, settings, finance and logistics apps, portfolios, posters and reports.
- When the user asks for "Swiss style", "Braun / Dieter Rams", "less but better", "functional", "grid-based", "timeless", "railway board", or picks 功能主义极简 / `ui-style-swiss-braun`.
- Not for playful consumer apps, emotional brands or anything that relies on illustration, gradients or soft depth.

## Design language

Card keywords: **HELVETICA · STRICT GRID · SIGNAL RED · ZERO NOISE**.

Form follows function. The page is a sheet of archive paper divided by a mathematical grid; 1px ink lines make the grid visible where it carries meaning (between modules, under headers, around tables). Type is objective: one neutral grotesk, flush-left and ragged-right, hierarchy made by size, weight and position — not colour or ornament. Every element is a rectangle with square corners; nothing floats, nothing casts a shadow. A single signal red marks the one thing that matters on each screen: the next departure, the record button, the primary action. Physical controls in the Braun manner — round buttons, dot grilles — appear only where they do a job.

Rams' ten principles, as working rules for UI:

1. **Innovative** — use the medium honestly (real data, real states), not skeuomorphic imitation.
2. **Useful** — every element serves a task; remove what does not.
3. **Aesthetic** — order, proportion and alignment are the beauty; no decoration.
4. **Understandable** — the layout explains itself; labels name what controls do.
5. **Unobtrusive** — neutral surfaces leave room for the user's content.
6. **Honest** — never make something look more important, more clickable or more finished than it is.
7. **Long-lasting** — avoid trends (glass, gradients, neon); the result should look right in ten years.
8. **Thorough down to the last detail** — consistent spacing, aligned baselines, correct numerals.
9. **Environmentally friendly** — light pages, few assets, system or open fonts.
10. **As little design as possible** — "less, but better" (Weniger, aber besser).

The card's three principles:

1. **数学网格 — mathematical grid.** Solid lines divide space in strict proportion.
2. **功能信号色 — functional signal colour.** The red dot marks only the key action.
3. **零装饰主义 — zero ornament.** Straight edges, square corners, nothing redundant.

## Tokens

### Card palette (exact, from the reference card)

| Role | Name | Hex | RGB |
| --- | --- | --- | --- |
| Background | 档案米白 archive off-white | `#F4F3EE` | 244 243 238 |
| Card / panel | 博朗浅灰 Braun light grey | `#EAE8E1` | 234 232 225 |
| Border / ink | 印刷墨黑 print ink black | `#141413` | 20 20 19 |
| Accent | 瑞士信号红 Swiss signal red | `#E60012` | 230 0 18 |

### Sampled from the card's sample component

| Token | Hex | Use |
| --- | --- | --- |
| `--sb-paper` | `#FFFFFF` | white module (clock face, input wells) |
| `--sb-sheet` | `#FBFCF7` | timetable rows |
| `--sb-ink-bar` | `#141412` | header bar (≈ ink) |

### Derived (not on the card — chosen to fit the palette)

| Token | Hex / value | Use |
| --- | --- | --- |
| `--sb-text` | `#141413` | primary text (= ink) |
| `--sb-text-2` | `#55544F` | secondary text |
| `--sb-text-3` | `#8A8984` | tertiary, captions, placeholders |
| `--sb-rule` | `#C9C7BF` | light hairlines inside a module (rows) |
| `--sb-hover` | `#EAE8E1` | hovered row (= card grey) |
| `--sb-pressed` | `#DEDBD2` | pressed row/button |
| `--sb-accent-hover` | `#C8000F` | hovered red control |
| `--sb-focus` | `2px solid #141413`, offset 2px | focus outline (no glow) |
| `--sb-disabled` | text `#B3B1AA`, line `#C9C7BF` | disabled |
| `--sb-success` | `#1F7A4D` | success (green indicator lamp) |
| `--sb-warning` | `#E8A200` | warning (amber lamp) |
| `--sb-danger` | `#E60012` | error = the signal red; never show a red primary and a red error in the same module |

```css
:root {
  --sb-bg: #F4F3EE; --sb-panel: #EAE8E1; --sb-ink: #141413; --sb-red: #E60012;
  --sb-paper: #FFFFFF; --sb-sheet: #FBFCF7;
  --sb-text: #141413; --sb-text-2: #55544F; --sb-text-3: #8A8984; --sb-rule: #C9C7BF;
  --sb-hover: #EAE8E1; --sb-pressed: #DEDBD2; --sb-accent-hover: #C8000F;
  --sb-success: #1F7A4D; --sb-warning: #E8A200; --sb-danger: #E60012;
}
```

`tokens.json` in this folder carries the same values (plus type, grid, spacing, radius, border, shadow and motion).

## Typography

Card spec: **Helvetica + DINish**, SWISS GRID · DIN, 客观中性无衬线 · 时刻表数字 (objective neutral sans; timetable numerals).

- **Text — a neutral grotesk.** Helvetica / Neue Haas Grotesk are references only (proprietary). Open alternatives, in order: **Inter** (SIL OFL; set tight), **TeX Gyre Heros** / **Nimbus Sans** (open Helvetica-metric clones), **Arimo** / **Liberation Sans** (metric-compatible). Stack: `"Inter", "TeX Gyre Heros", "Nimbus Sans", "Arimo", "Liberation Sans", "Helvetica Neue", Helvetica, Arial, sans-serif` — the last three are only the user's installed system fonts; never bundle them.
- **Numerals and timetable data — DINish** (open, SIL OFL; DIN 1451 revival). Stack: `"DINish", "D-DIN", "Bahnschrift", "Barlow", "Roboto Mono", ui-monospace, monospace`, with `font-variant-numeric: tabular-nums`.
- CJK fallback: append `"Noto Sans SC", "PingFang SC", "Microsoft YaHei"` (Noto Sans SC is the closest neutral CJK grotesk).
- Bundle Inter and DINish (both OFL) when the project allows self-hosted fonts.

| Step | Size / line-height | Weight | Tracking | Notes |
| --- | --- | --- | --- | --- |
| Display | 72 / 0.95 | 700 | -0.035em | flush-left, may break across lines |
| H1 | 40 / 1.0 | 700 | -0.025em | |
| H2 | 22 / 1.15 | 700 | -0.01em | |
| Body | 16 / 1.45 | 400 | -0.005em | max 66 characters per line, ragged-right |
| Small | 13 / 1.4 | 400 | 0 | |
| Label | 11 / 1.2 | 500 | +0.12em | ALL CAPS, `--sb-text-2` |
| Timetable | 16 / 1.3 | 500–700 | +0.02em | DINish, tabular, ALL CAPS codes (`IC 8`) |

Use a modular type scale (×1.25 to ×1.333). Never centre body text; never justify; never use italics for emphasis — use weight.

## Layout: grid, spacing, radius, borders, elevation

- **Grid:** 12 columns, 24px gutters, 8px baseline. Modules span whole columns; text starts on column lines. Asymmetric layouts (e.g. 4 + 8, 3 + 9) are preferred over centred ones. Headings hang on the same left edge as body text.
- **Spacing:** 8px scale: 8, 16, 24, 32, 48, 64, 96. Module padding 24px; whitespace is active — leave columns empty rather than fill them.
- **Radius:** 0 everywhere. The only round shapes are functional circles (round buttons, dots, the clock face).
- **Borders:** `1px solid #141413` for module boundaries, table headers and outer frames — lines meet edge to edge, sharing borders (no double lines, no gaps). `1px solid #C9C7BF` for rows inside a module.
- **Elevation:** none. No shadows, no blur, no gradients. Hierarchy = position, size, weight, ink bars (a solid `#141413` header strip with white text).

## Components

```css
body { background: var(--sb-bg); color: var(--sb-ink); font: 16px/1.45 "Inter", "TeX Gyre Heros", "Arimo", "Helvetica Neue", Arial, sans-serif; letter-spacing: -.005em; }
.label { font-size: 11px; font-weight: 500; line-height: 1.2; letter-spacing: .12em; text-transform: uppercase; color: var(--sb-text-2); }
.num { font-family: "DINish", "D-DIN", "Bahnschrift", "Barlow", ui-monospace, monospace; font-variant-numeric: tabular-nums; }

/* Module grid with shared 1px ink lines */
.board { display: grid; grid-template-columns: 1fr 2fr; border: 1px solid var(--sb-ink); }
.board > * + * { border-left: 1px solid var(--sb-ink); }
.inkbar { background: var(--sb-ink); color: #fff; padding: 16px 24px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }

/* Buttons: rectangles; red only for the core action */
.btn { height: 40px; padding: 0 20px; border: 1px solid var(--sb-ink); border-radius: 0; background: transparent; color: var(--sb-ink); font: inherit; font-size: 14px; font-weight: 500; line-height: 1; }
.btn:hover { background: var(--sb-hover); }
.btn:active { background: var(--sb-pressed); }
.btn.ink { background: var(--sb-ink); color: #fff; }
.btn.signal { background: var(--sb-red); border-color: var(--sb-red); color: #fff; }
.btn.signal:hover { background: var(--sb-accent-hover); }
.btn:focus-visible, .field:focus-visible { outline: 2px solid var(--sb-ink); outline-offset: 2px; }
.btn:disabled { color: #B3B1AA; border-color: #C9C7BF; background: transparent; }

/* Braun round control */
.round { width: 40px; height: 40px; border-radius: 50%; border: 2px solid var(--sb-ink); background: #fff; }
.round.signal { background: var(--sb-red); border-color: var(--sb-red); }

/* Input */
.field { height: 40px; padding: 0 12px; border: 1px solid var(--sb-ink); border-radius: 0; background: var(--sb-paper); font: inherit; font-size: 16px; }

/* Timetable */
.tt { width: 100%; border-collapse: collapse; }
.tt td { padding: 10px 24px; border-bottom: 1px solid var(--sb-rule); }
.tt .next { color: var(--sb-red); font-weight: 700; }
```

- **Buttons:** rectangle outline (secondary), ink fill (primary), red fill only for the single core action of the screen (Record, Pay, Depart). Round buttons in the Braun manner are allowed for physical-feeling controls (play, record, power).
- **Inputs:** white wells with a 1px ink box or a 1px ink underline; label above in caps; error text in red below with a word, not just colour.
- **Toggles:** a rectangular slider (36×18, 1px ink, square knob), or a two-segment `ON | OFF` control.
- **Cards / modules:** cells of the grid, not floating cards; share borders with neighbours.
- **Lists / tables:** flush-left text, right-aligned tabular numerals, `#C9C7BF` row rules, a 1px ink rule under the header; the current/next item in red.
- **Tabs:** text labels on a baseline with a 2px ink underline for the active one; no pills.
- **Badges:** small caps text with a leading 8px dot (ink, green, amber or red). No filled chips.
- **Dialogs:** a white rectangle with a 1px ink border and an ink header bar, over a `rgba(20,20,19,.4)` scrim; no shadow, no radius.
- **Command bar:** a full-width ink bar with white text and a red cursor block.
- **Data display:** bar and line charts in ink on paper, axis labels in caps, one series highlighted in red; dot-matrix level meters (rows of 6px ink dots) like a speaker grille.
- **Clocks and time:** a plain station-style clock (thick ink hour bars, thin minute ticks) is fine; do not reproduce the trademarked Swiss railway clock's red lollipop second hand.
- **Empty state:** one sentence set large and flush-left, one ink button, plenty of empty grid.

## Motion

Minimal and functional. State changes 120ms `linear`; no easing flourishes, no bounce, no parallax. A clock's second hand may step once per second. Page transitions: none or a 100ms cut. Respect `prefers-reduced-motion` by removing any remaining animation.

## Iconography

Few icons; prefer words. When needed: geometric pictograms on a 24px grid, 2px ink stroke, square caps, built from circles, squares and straight lines (railway-pictogram clarity). Red only on the single key action.

## Do / Don't

- Do: build every screen on the 12-column grid; align everything to column lines and the 8px baseline.
- Do: separate modules with shared 1px ink lines; use ink header bars for hierarchy.
- Do: limit red `#E60012` to one key action or current item per screen.
- Don't: round corners, cast shadows, add gradients, glass, textures or illustrations.
- Don't: centre or justify text, mix typefaces beyond the grotesk + DIN numerals, or use colour for decoration.
- Don't: copy brand marks, the railway clock design or product names of Braun, SBB or others.

## Light and dark

Light (paper) is native. A dark variant (derived) inverts roles only: background `#141413`, panel `#1F1F1D`, lines `#F4F3EE` at 1px, text `#F4F3EE` / `#B5B3AC` / `#7D7B75`, red unchanged. Keep square corners, no shadows, same grid.

## Quick prompt (复刻指令, verbatim from the card)

> 瑞士国际/博朗功能风：档案米白 #F4F3EE 底，用 1px #141413 直线严格切分网格，禁圆角投影；Helvetica 排布信息，仅用瑞士红 #E60012 标核心动作。

## Self-review checklist

- [ ] Background `#F4F3EE`; panels `#EAE8E1` or white; lines `#141413` at exactly 1px, sharing edges without gaps.
- [ ] 12-column grid with 24px gutters; every block starts and ends on a column line; 8px baseline.
- [ ] Border radius 0 and no box-shadow anywhere (except functional circles).
- [ ] One neutral grotesk for text, DIN-style tabular numerals for data; flush-left, ragged-right; no centred body text.
- [ ] Red `#E60012` used once per screen for the core action or current item.
- [ ] Every element earns its place (Rams: "as little design as possible"); remove one more thing.
- [ ] Focus visible as a 2px ink outline; text contrast ≥ 4.5:1.
- [ ] No brand marks, product names or the trademarked railway clock face.

## Files in this Skill

- `preview.webp` — the reference card (palette, type, the sample station board). View it as an image before designing and compare your result against it.
- `tokens.json` — machine-readable tokens; `palette` holds the four card values, `color` marks each value `card`, `sampled` or `derived`.
- `example.html` — one self-contained offline page: the card's station board (clock module, ink header, timetable with the next departure in red, dot grille with white and red round buttons) plus a small departures screen with nav, table, form, buttons and an empty state, laid on a 12-column grid (press the Grid button to show the columns). Open it directly in a browser; no network needed.
