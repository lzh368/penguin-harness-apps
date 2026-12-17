---
name: ui-style-apple
description: Build UI in the airy gallery style inspired by Apple's public design language — gallery-grey #F5F5F7 canvas, pure white bento cards with 18–24px continuous corners and very soft large-radius diffuse shadows, generous gallery spacing, tightly tracked large headlines in a SF Pro-like sans (Inter as the open substitute), restrained mid-grey body text, and full-capsule #0071E3 buttons. Use when the user asks for an Apple-like, premium, spacious, product-showcase, bento-grid, settings or consumer-hardware interface.
short_description: Airy gallery UI — grey canvas, white bento cards, soft diffuse shadows, capsule #0071E3.
short_description_zh: 光感留白派：画廊浅灰底、纯白 Bento 大圆角卡、柔和弥散影、全圆胶囊按钮。
version: 2026.12.10.1
---

# Airy Gallery — an Apple-inspired UI style

光感留白派 · 大留白 · 柔和弥散 — 「画廊级呼吸留白配合大圆角柔光，让界面像精致器物。」
(Gallery-grade breathing space with large soft-lit corners, so the interface feels like a finely made object.)

**Brand rule.** This style is inspired by the public design language of Apple. Never copy Apple's logo, wordmark, product or feature names (for example the names of its displays, chips or screen technologies), product photography, illustrations or marketing copy into the user's product, and never present the result as Apple's product or as affiliated with it. Trademarks belong to their owners. SF Pro, the typeface named on the card, is proprietary: it is named only as a reference and must not be bundled; this Skill prescribes the open Inter.

## When to use

- Product showcase and launch pages, premium consumer apps, settings and preferences screens, device dashboards, onboarding, pricing and comparison pages, portfolio galleries.
- Interfaces that should feel calm, spacious and tactile, with one idea per surface.
- Not for: dense data tables and admin consoles (use a precision style), or editorial pages that need long reading columns.

## Design language

Essence: space is the luxury. A soft grey gallery wall holds white objects — bento cards with large continuous corners that float on barely-there, wide shadows. Headlines are big and tightly tracked; supporting text is a restrained mid-grey. Light comes from soft, blurred colour washes behind the content, never from hard gradients. Actions are full capsules in a single clear blue.

The card's three principles:

1. **超大留白 · 画廊式呼吸节奏** — Very generous white space with a gallery-like breathing rhythm.
2. **连续圆角 · 18–24px 柔顺角** — Continuous (squircle-like) corners of 18–24px.
3. **柔和弥散 · 大半径极淡阴影** — Soft diffusion: very faint shadows with a large blur radius.

Card keywords: `SF PRO` · `SQUIRCLE` · `SOFT BLUR` · `GALLERY` · `SPATIAL`.

## Tokens

### Palette (transcribed from the reference card)

| Role | Name | Hex | RGB |
| --- | --- | --- | --- |
| Background | 画廊浅灰 Gallery light grey | `#F5F5F7` | 245 245 247 |
| Card | 柔光纯白 Soft-lit white | `#FFFFFF` | 255 255 255 |
| Border | 雾面细边 Frosted fine edge | `#E5E5EA` | 229 229 234 |
| Accent | 苹果智蓝 Clear blue | `#0071E3` | 0 113 227 |

### Derived values (not on the card — chosen to fit it)

| Token | Value | Use |
| --- | --- | --- |
| `--text-1` | `#1D1D1F` | Headlines and primary text (near-black, never `#000`) |
| `--text-2` | `#6E6E73` | Body copy, labels — the card's 克制中灰 restrained mid-grey |
| `--text-3` | `#86868B` | Captions, units, meta |
| `--text-disabled` | `#C7C7CC` | Disabled text |
| `--fill` | `#E8E8ED` | Secondary (grey) capsule button, segmented-control track |
| `--fill-hover` | `#DCDCE1` | Grey capsule hover |
| `--accent-hover` | `#0077ED` | Blue capsule hover |
| `--accent-pressed` | `#006EDB` | Blue capsule active |
| `--link` | `#0066CC` | Inline text links on white/grey |
| `--focus-ring` | `0 0 0 4px rgba(0,113,227,0.30)` | Keyboard focus (plus border `#0071E3` on inputs) |
| `--success` | `#34C759` | Toggle on, healthy (card toggle sampled `#2ED060`) |
| `--warning` | `#FF9F0A` | Attention |
| `--danger` / `--danger-text` | `#FF3B30` / `#D70015` | Destructive fills / error text on white |
| `--glass` | `rgba(255,255,255,0.72)` + `backdrop-filter: saturate(180%) blur(20px)` | Sticky navigation bar, floating toolbars |
| `--wash` | `radial-gradient(40% 50% at 30% 40%, rgba(160,190,230,0.35), transparent), radial-gradient(35% 45% at 70% 55%, rgba(215,190,235,0.30), transparent)` | Soft blurred light behind hero cards |
| `--shadow-card` | `0 2px 6px rgba(0,0,0,0.03), 0 12px 40px rgba(0,0,0,0.06)` | Bento cards |
| `--shadow-raised` | `0 4px 12px rgba(0,0,0,0.05), 0 24px 64px rgba(0,0,0,0.10)` | Hover lift, sheets, popovers |

All values ship in [`tokens.json`](tokens.json). As CSS variables:

```css
:root {
  color-scheme: light;
  --bg: #f5f5f7;
  --card: #ffffff;
  --border: #e5e5ea;
  --accent: #0071e3;
  --accent-hover: #0077ed;
  --accent-pressed: #006edb;
  --link: #0066cc;
  --text-1: #1d1d1f;
  --text-2: #6e6e73;
  --text-3: #86868b;
  --text-disabled: #c7c7cc;
  --fill: #e8e8ed;
  --fill-hover: #dcdce1;
  --success: #34c759;
  --warning: #ff9f0a;
  --danger: #ff3b30;
  --danger-text: #d70015;
  --focus-ring: 0 0 0 4px rgba(0, 113, 227, 0.3);
  --shadow-card: 0 2px 6px rgba(0, 0, 0, 0.03), 0 12px 40px rgba(0, 0, 0, 0.06);
  --shadow-raised: 0 4px 12px rgba(0, 0, 0, 0.05), 0 24px 64px rgba(0, 0, 0, 0.1);
  --radius-card: 20px;
  --font-sans: "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
}
```

## Typography

Card spec: **SF Pro Display** · 超紧字距大标题 · 克制中灰 (very tight-tracked large headlines, restrained mid-grey) · `SF PRO · BENTO`.

- Family: Inter (SIL OFL) is the prescribed open substitute — bundle its variable WOFF2 when allowed. `system-ui` follows it in the stack, so platforms whose system font is the referenced one will still render natively without any font file being shipped. Never bundle SF Pro.
- Tracking (Inter needs a little more than the reference face): display 56–80px −0.035em · headline 32–48px −0.03em · title 20–28px −0.02em · body 17px −0.01em · captions 12–14px 0.
- Weights: 600 for headlines, card titles and the small eyebrow labels above metrics, 500 for buttons, 400 body. Big numbers 600 with a smaller unit in `--text-3` (`120<small>Hz</small>`).
- Scale (px / line-height): 12/16 caption · 14/20 eyebrow label (600, `--text-2`) · 17/25 body · 21/28 lead · 24/30 card title · 32/36 section · 48/52 headline · 64/68 and 80/84 display (hero only).
- Colour: headlines `--text-1`; body and supporting copy `--text-2`; units and fine print `--text-3`. Keep line length ≤ 680px for paragraphs.

## Spacing, grid, radius, borders, elevation

- 4px base, but think in large steps: 8, 12, 16, 20, 24, 32, 48, 64, 96, 128, 160. Hero sections get 96–160px vertical padding; cards 28–40px inner padding; a 20–24px gap between bento tiles.
- **Bento grid**: a 12-column grid, max 980–1200px wide, tiles spanning 4, 6 or 12 columns; tiles have equal gutters and mixed heights; each tile carries one idea (a number, a toggle, a line + capsule).
- Radius: **continuous corners 18–24px** — 18px small tiles, 20px default cards (the prompt's value), 24px hero tiles and sheets · 12px inputs and grouped-list containers · 999px capsules and toggles. Where supported, add `corner-shape: squircle` (progressive enhancement via `@supports (corner-shape: squircle)`) and enlarge the radius by ~30% so the visible curve matches.
- Borders: cards have **no visible border** — elevation comes from the shadow; `#E5E5EA` is for inset list separators (inset from the leading edge), input outlines and the hairline under a glass nav bar.
- Elevation: flat grey canvas → white card with `--shadow-card` → `--shadow-raised` on hover/sheets. Shadows are neutral, very faint and widely blurred — never dark, never tight.
- Light: one soft `--wash` (blurred bluish/lavender radial light) behind the hero cluster; nowhere else.

## Components

**Buttons** — full capsules. Height 44px (36px compact, 56px hero), padding 0 22px, radius 999px, 17px / 400–500.
- Primary: `background: var(--accent); color: #fff;` hover `--accent-hover`, active `--accent-pressed` with `transform: scale(0.98)`.
- Secondary: `background: var(--fill); color: var(--text-1);` hover `--fill-hover`.
- Outline (on images or white): `border: 1px solid var(--accent); color: var(--accent); background: transparent;`.
- Text link: `color: var(--link);` with a trailing chevron `›` ("Learn more ›"), underline on hover.
- Destructive: `color: var(--danger-text)` text button or `--danger` filled capsule in confirmations.
- Disabled: `background: var(--fill); color: var(--text-disabled);` (primary disabled `rgba(0,113,227,0.35)` with white text).
- Focus: `box-shadow: var(--focus-ring)` on `:focus-visible`.

**Inputs** — height 52px (floating-label style) or 44px, `background: #fff`, `border: 1px solid #D2D2D7`, radius 12px, padding 0 16px, 17px text; placeholder `--text-3`; focus border `--accent` plus `--focus-ring`. Errors: border `--danger-text`, 12px message in `--danger-text` with a small circled `!`.

**Bento cards** (sample component) — white, radius 20px, padding 28–32px, `--shadow-card`, no border:
- Metric tile: 14px / 600 eyebrow in `--text-2`, a 52px / 600 number tracked −0.035em with a 24px unit in `--text-3`, a 15–17px caption in `--text-3`.
- Toggle tile: eyebrow, a 51×31px switch (on: `--success` track, white 27px knob with `0 3px 8px rgba(0,0,0,0.15)`), caption.
- Wide row tile: eyebrow + 22px / 600 headline on the left, a blue capsule ("Learn more") on the right.

**Grouped (inset) list** — the settings pattern: white container, radius 12px, rows 44–52px, a 29px rounded-square coloured icon (radius 7px), 17px label, value in `--text-3`, trailing chevron `›` in `#C7C7CC`; separators `1px solid var(--border)` inset to the label's leading edge. Section header 13px uppercase `--text-3` above, footer note 13px `--text-3` below.

**Segmented control** — `--fill` track, radius 9px (or capsule), 2px padding; the selected segment is white with `0 3px 8px rgba(0,0,0,0.12)`; 13–14px / 500 labels.

**Navigation** — 44–52px sticky bar on `--glass` with a bottom hairline; 12–14px links in `--text-1` at 80% opacity, hover 100%; local nav for a section can add a title on the left and a small blue capsule on the right.

**Badges** — 12px / 600, capsule, `--fill` background with `--text-2`, or tinted with 12% of a system colour and the full colour as text ("New" in orange `#B64400` on `#FFF1E5`).

**Sheets, dialogs and popovers** — white, radius 24px (popovers 14px), `--shadow-raised`, scrim `rgba(0,0,0,0.30)` plus `backdrop-filter: blur(8px)`; actions are capsules stacked or side by side.

**Empty states** — centred in a white card: a 48px soft-tinted circular icon, 24px / 600 title, 17px `--text-2` line, one blue capsule and one text link.

**Data display** — large numbers with small grey units; ring or bar charts in `--accent` / `--success` with 8–12px rounded strokes on a `--fill` track; no gridlines, labels in `--text-3`.

## Motion

- Fluid and physical: 200–300ms for hovers and toggles, 400–600ms for card entrances and sheet presentation, `cubic-bezier(0.25, 0.1, 0.25, 1)` or a spring-like `cubic-bezier(0.32, 0.72, 0, 1)`.
- Toggles slide their knob with a slight overshoot; cards fade and rise 16–24px on scroll into view; pressed buttons scale to 0.98.
- Honour `prefers-reduced-motion`: replace movement with opacity cross-fades.

## Iconography

Rounded, medium-weight line icons (1.75px stroke at 20–24px) with rounded caps, in `--text-1` or `--accent`; settings icons sit on 29px coloured rounded squares in white. Use an open set (Lucide, Phosphor Regular); never copy the brand's SF Symbols artwork, logo or product imagery.

## Do / Don't

- Do keep the canvas `#F5F5F7`, cards pure white, and give every element generous space.
- Do use 18–24px continuous corners on cards and full capsules on buttons.
- Do let elevation come from wide, faint shadows rather than borders.
- Do set big headlines tight (−0.03em) and supporting copy in restrained grey.
- Don't crowd a card with several ideas, dense tables or small text.
- Don't use dark or tight shadows, visible card borders or hard gradients.
- Don't use more than one accent; system green/orange/red only for state.
- Don't use the brand's logo, product names, feature names or photos; write the user's own names and copy.

## Dark and light

Light is the reference. For a dark mode: canvas `#000000`, card `#1C1C1E`, raised `#2C2C2E`, separator `#38383A`, text `#F5F5F7` / `#A1A1A6` / `#6E6E73`, accent `#2997FF` (lighter blue for contrast), fills `#3A3A3C`, shadows replaced by a 1px `rgba(255,255,255,0.06)` inner edge, glass `rgba(22,22,23,0.72)` with the same blur. Mark the dark palette as derived.

## Quick prompt (复刻指令, verbatim from the card)

> Apple 空间留白风：画廊浅灰 #F5F5F7 底 + 20px 大圆角纯白 Bento 卡片配柔和弥散影；SF Pro 紧字距大标题，全圆胶囊按钮 #0071E3。

English gloss: Apple-style spatial white space — gallery light-grey #F5F5F7 base with pure-white 20px-radius bento cards and soft diffuse shadows; tight-tracked SF Pro headlines (use Inter); full-capsule #0071E3 buttons.

## Self-review checklist

- [ ] Canvas `#F5F5F7`, cards `#FFFFFF` with no visible border, separators `#E5E5EA`, accent `#0071E3`.
- [ ] Card corners 18–24px (20px default); buttons and toggles are full capsules.
- [ ] Shadows are wide and faint (≤ 0.10 alpha); no tight or dark shadows.
- [ ] Headlines large, weight 600, tracked about −0.03em; body 17px in `#6E6E73`.
- [ ] Each bento tile carries one idea; hero sections have ≥ 96px vertical breathing room.
- [ ] Inter (or system-ui) is used; no proprietary font files are bundled.
- [ ] Toggles use system green; destructive text uses `#D70015`.
- [ ] Hover, pressed (scale 0.98), focus-visible and disabled states exist for every control.
- [ ] No brand logo, product or feature names, photography or copied copy.

## Files in this Skill

- `preview.webp` — the reference card (palette, typography, sample component, prompt). View it with an image-capable file reader, or open it in a browser.
- `example.html` — a self-contained offline page applying the style: a glass navigation bar, a hero with a soft light wash, the card's bento cluster (metric tile, toggle tile, capsule row), a grouped settings list, a form, a segmented control, button states and an empty state. Open it directly in a browser; it loads no network resources.
- `tokens.json` — every token above, machine-readable; derived values carry `"source": "derived"`.
