---
name: ui-style-vercel
description: Build UI in the extreme monochrome style inspired by Vercel's public design language — pure #000000 background, #0A0A0A panels, 1px #262626 hairlines on an architectural grid with + crosshair marks at the corners, Geist and Geist Mono with tight −0.04em display tracking, zero decorative shadow, and an inverted white primary button. Use when the user asks for a Vercel-like, black-and-white, engineering-minimal dashboard, deploy console, developer landing page or docs site.
short_description: Extreme monochrome UI — pure black, 1px hairline grid, crosshairs, white primary.
short_description_zh: 极致黑白派：纯黑底、1px 发丝网格与十字准星、反白主按钮。
version: 2026.12.10.1
---

# Pure Monochrome — a Vercel-inspired UI style

极致黑白派 · 极致黑白 · 工程极简 — 「舍弃多余色相，用纯黑纯白与建筑十字线刻出锐利秩序。」
(Drop every unnecessary hue; carve a sharp order out of pure black, pure white and architectural crosshair lines.)

**Brand rule.** This style is inspired by the public design language of Vercel. Never copy Vercel's logo (including its triangle mark), wordmark, product names, domains, illustrations or marketing copy into the user's product, and never present the result as Vercel's product or as affiliated with it. Trademarks belong to their owners. Geist and Geist Mono are open fonts (SIL OFL) and may be bundled.

## When to use

- Developer platforms, deploy and build consoles, observability dashboards, API docs, CLI companion sites, engineering landing pages.
- Screens where precision and speed must read at a glance: metrics, logs, status.
- Not for: warm editorial content, consumer lifestyle brands, or anything that needs a colour-coded brand palette.

## Design language

Essence: absolute contrast. The canvas is pure black, panels are one step above it, and every division is a 1px hairline. Structure is architectural — a visible grid whose intersections are marked with `+` crosshairs — and the only "colour" is white: white text, a white primary button. Hue appears only for status (a teal ready dot, amber warning, red error).

The card's three principles:

1. **纯黑白对比 · 零灰雾纯黑底** — Pure black-and-white contrast on a true black base; no hazy greys as backgrounds.
2. **建筑十字线 · 网格交点 + 号** — Architectural crosshairs: grid intersections and container corners carry a `+` mark.
3. **零装饰阴影 · 发丝实线切分** — Zero decorative shadow: areas are divided by solid hairlines only.

Card keywords: `GEIST SANS` · `PURE #000` · `1PX HAIRLINE` · `CROSSHAIR` · `MONOCHROME`.

## Tokens

### Palette (transcribed from the reference card)

| Role | Name | Hex | RGB |
| --- | --- | --- | --- |
| Background | 绝对纯黑 Absolute black | `#000000` | 0 0 0 |
| Card | 深墨面板 Deep ink panel | `#0A0A0A` | 10 10 10 |
| Border | 发丝灰线 Hairline grey | `#262626` | 38 38 38 |
| Accent | 锐白主钮 Sharp white primary | `#FFFFFF` | 255 255 255 |

### Derived values (not on the card — chosen to fit it)

| Token | Value | Use |
| --- | --- | --- |
| `--surface-2` | `#111111` | Hovered row, input fill on a panel |
| `--surface-3` | `#1A1A1A` | Pressed / selected row, background grid lines (sampled `#191919`) |
| `--border-strong` | `#333333` | Secondary button border, hovered borders |
| `--crosshair` | `#737373` | `+` marks at grid intersections and panel corners (sampled `#717171`) |
| `--text-1` | `#EDEDED` | Primary text (pure `#FFFFFF` is kept for metrics, the primary button and headings) |
| `--text-2` | `#A1A1A1` | Secondary text, labels |
| `--text-3` | `#737373` | Tertiary text, timestamps, placeholders |
| `--text-disabled` | `#4D4D4D` | Disabled text |
| `--accent-hover` | `#E5E5E5` | White primary button hover |
| `--accent-pressed` | `#CCCCCC` | White primary button active |
| `--on-accent` | `#000000` | Text on the white primary |
| `--focus-ring` | `0 0 0 2px #000000, 0 0 0 4px #EDEDED` | Keyboard focus (white ring on a black gap) |
| `--success` | `#50E3C2` | Ready / healthy dot (the card's teal) |
| `--warning` | `#F5A623` | Building, queued, degraded |
| `--danger` | `#FF4D4F` | Error, failed, destructive |

All values ship in [`tokens.json`](tokens.json). As CSS variables:

```css
:root {
  color-scheme: dark;
  --bg: #000000;
  --surface-1: #0a0a0a;
  --surface-2: #111111;
  --surface-3: #1a1a1a;
  --border: #262626;
  --border-strong: #333333;
  --crosshair: #737373;
  --accent: #ffffff;
  --accent-hover: #e5e5e5;
  --accent-pressed: #cccccc;
  --on-accent: #000000;
  --text-1: #ededed;
  --text-2: #a1a1a1;
  --text-3: #737373;
  --text-disabled: #4d4d4d;
  --success: #50e3c2;
  --warning: #f5a623;
  --danger: #ff4d4f;
  --focus-ring: 0 0 0 2px #000000, 0 0 0 4px #ededed;
  --font-sans: "Geist", "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font-mono: "Geist Mono", "JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace;
}
```

## Typography

Card spec: **Geist + Geist Mono** · 冷峻几何无衬线 · 终端等宽 (cool geometric sans, terminal monospace) · tracking **−0.04em** · `GEIST`.

- Families: Geist for UI and headings; Geist Mono for URLs, hashes, metrics, log lines, buttons that trigger technical actions ("Inspect Logs") and small uppercase labels. Both are SIL OFL — bundle them as WOFF2 when possible; the fallback is Inter, then the system sans.
- Tracking: −0.04em on display (≥ 40px) and −0.02em to −0.03em on headings 20–32px; 0 on body; mono labels 0 or +0.02em uppercase.
- Weights: 400 body, 500 labels and buttons, 600 headings and metrics. Avoid 700+ except a single hero headline.
- Numerals: Geist Mono for metrics (`24ms`, `99.99%`) — mono digits are already tabular; with Geist sans add `font-variant-numeric: tabular-nums`.
- Scale (px / line-height): 12/16 mono label · 13/20 secondary and mono log · 14/20 body · 16/24 lead · 20/28 card title · 24/32 page title · 32/40 metric · 48/48 and 64/64 display (−0.04em, 600).
- Colour: headings and metrics `#FFFFFF`, body `--text-1`, labels `--text-2`, timestamps `--text-3`. Log lines dim the timestamp, keep the message mid-grey and brighten only the key value.

## Spacing, grid, radius, borders, elevation

- 4px base unit; common steps 4, 8, 12, 16, 24, 32, 48, 64, 96. Page gutters 24px (mobile 16px), max content width 1200px.
- **Architectural grid.** Decorative areas show a square grid of `--surface-3` / `--border` lines (cells 96–120px). Panels sit on the grid; each panel corner carries a `+` crosshair in `--crosshair`, 13–15px long, 1px stroke, centred exactly on the corner.
- Radius: **0** for panels, metric cells, log boxes and tables (sharp is the point) · 6px buttons and inputs · 999px only for status dots.
- Borders: `1px solid var(--border)` everywhere; metric cells share borders (collapsed grid, no gaps); section dividers inside a panel use the same hairline.
- **Elevation: none.** No shadows at all. A popover or dialog is `--surface-1` with a `--border` hairline over a `rgba(0,0,0,0.7)` scrim.

```css
.panel { position: relative; background: var(--surface-1); border: 1px solid var(--border); }
.panel > .cross { position: absolute; width: 15px; height: 15px; }
.panel > .cross::before, .panel > .cross::after { content: ""; position: absolute; background: var(--crosshair); }
.panel > .cross::before { left: 7px; top: 0; width: 1px; height: 15px; }
.panel > .cross::after { top: 7px; left: 0; height: 1px; width: 15px; }
.cross.tl { top: -8px; left: -8px; } .cross.tr { top: -8px; right: -8px; }
.cross.bl { bottom: -8px; left: -8px; } .cross.br { bottom: -8px; right: -8px; }
```

## Components

**Buttons** — height 36–40px (32px small), padding 0 16px, radius 6px, 14px / 500.
- Primary (inverted): `background: #FFFFFF; color: #000; border: 1px solid #FFFFFF;` hover `--accent-hover`, active `--accent-pressed`. Trailing `→` allowed ("Visit Production →"). One per view.
- Secondary: `background: transparent; color: var(--text-1); border: 1px solid var(--border-strong);` often set in Geist Mono for technical actions; hover `background: var(--surface-2); border-color: #444`.
- Ghost / tertiary: no border, `color: var(--text-2)`, hover `color: #fff`.
- Danger: secondary shape with `color: var(--danger)` and a `--danger` border on hover; the confirm button in a destructive dialog is solid `--danger` with black text.
- Disabled: `background: var(--surface-2); color: var(--text-disabled); border-color: var(--border);`.
- Focus: `box-shadow: var(--focus-ring)` on `:focus-visible`.

**Inputs** — height 40px, `background: var(--bg)`, `border: 1px solid var(--border)`, radius 6px, padding 0 12px, placeholder `--text-3`; focus border `#EDEDED` plus the focus ring; mono for keys, URLs and tokens. Labels 13px / 500 `--text-2`. Errors: border `--danger`, 13px message with a small icon.

**Panels / cards** — `.panel` with crosshair corners; header row 56px: a small glyph, the resource name in Geist Mono 15–16px `--text-1`, status at the right (8px dot + label in `--text-2`); 1px divider below.

**Metric grid** (sample component) — three or four cells in a collapsed bordered grid on `#000`; label uppercase mono 12px `--text-3`; value Geist Mono 28–32px / 500 `#FFFFFF`.

**Log / terminal box** — `#000` fill, 1px border, padding 20–24px, Geist Mono 13–14px / 1.6; timestamp `--text-3`, message `--text-2`, highlighted values and the success line `#FFFFFF`; `✓` for success, no coloured text except an error line in `--danger`.

**Tables and lists** — header row uppercase mono 12px `--text-3`; rows 48px, 1px dividers, hover `--surface-2`; URLs and commit hashes in mono; status as dot + word; right-aligned mono times ("2m ago").

**Tabs** — top navigation tabs 14px / 400 `--text-2`, active `#FFFFFF` with a 2px white underline flush with the header's bottom hairline; hover `--text-1`.

**Badges** — 22px high, radius 999px or 4px, 12px mono, `border: 1px solid var(--border-strong); color: var(--text-2)`; status badges add a 6px dot in the status colour.

**Dialogs and menus** — square or 8px radius, `--surface-1`, 1px border, no shadow; menu items 36px with `--surface-2` hover; the command menu uses a 48px mono search field.

**Empty states** — a bordered square region on the grid with crosshair corners, a 24px outline icon, a 16px / 600 white title, a 14px `--text-2` line and one primary or secondary button.

**Data display** — line charts in 1.5px white strokes on black, gridlines `--surface-3`, axis labels mono 12px `--text-3`; bar charts in white / `#333` pairs; the only colours are status colours.

## Motion

- Crisp and short: 150ms colour/border transitions, 200ms popovers (opacity + 4px translate), `cubic-bezier(0.16, 1, 0.3, 1)`.
- Status dots may pulse slowly (2s opacity loop) while building. Nothing bounces.
- Honour `prefers-reduced-motion` by removing pulses and translations.

## Iconography

16px (20px in headers) outline icons, 1.5px stroke, square caps, `currentColor` in `--text-2`. Geometric glyphs (`→`, `✓`, `+`, `↗`) set in the type itself are encouraged. Use an open set such as Lucide or Geist Icons-style outlines you draw yourself; never use the brand's triangle mark as a logo or bullet.

## Do / Don't

- Do keep the canvas true `#000000` and every divider a 1px `#262626` line.
- Do mark panel corners and grid intersections with `+` crosshairs, aligned to the pixel.
- Do invert the primary action to white with black text, and keep it to one per view.
- Do set technical values (URLs, hashes, metrics, logs) in Geist Mono.
- Don't add drop shadows, glows, gradients or blurred backgrounds.
- Don't round panels or metric cells — only controls get a 6px radius.
- Don't use colour for branding or emphasis; colour is status-only and small.
- Don't use mid-grey backgrounds (`#1F1F1F` and up) for large areas — that is the "grey haze" the card forbids.
- Don't reproduce the brand's logo, domain names or copy; use the user's own names and example domains such as `example.app`.

## Dark and light

Dark is the reference. For a light mode, mirror it exactly: background `#FFFFFF`, panel `#FAFAFA`, hairline `#EAEAEA`, crosshair `#A1A1A1`, text `#171717` / `#666666` / `#8F8F8F`, primary button inverted to `#000000` with white text, focus ring `0 0 0 2px #fff, 0 0 0 4px #171717`. Status colours stay; darken the teal to `#0A9F7E` for contrast on white. Mark the light palette as derived.

## Quick prompt (复刻指令, verbatim from the card)

> Vercel 黑白极简风：纯黑 #000000 背景、#0A0A0A 面板配 1px #262626 建筑网格与四角 + 十字准星；Geist 字体，主按钮反白 #FFFFFF。

English gloss: Vercel-style monochrome minimal — pure #000000 background, #0A0A0A panels with a 1px #262626 architectural grid and + crosshairs at the four corners; Geist type; the primary button is inverted white #FFFFFF.

## Self-review checklist

- [ ] Background `#000000`, panels `#0A0A0A`, every border `#262626` at 1px; no shadows anywhere.
- [ ] Crosshairs sit exactly on panel corners / grid intersections and are 1px `--crosshair`.
- [ ] Exactly one inverted white primary button per view; everything else is outline or ghost.
- [ ] Geist (or fallback) with −0.04em on display text; URLs, metrics, hashes and logs in mono.
- [ ] Panels and data cells have square corners; controls 6px.
- [ ] Colour appears only as status (teal, amber, red) in dots, icons or short labels.
- [ ] Hover, active, focus-visible and disabled states exist for every control; focus ring is visible on black.
- [ ] Contrast: `--text-2` on `#000` passes AA for 14px text; `--text-3` only for meta.
- [ ] No brand mark, wordmark, product names or brand domains.

## Files in this Skill

- `preview.webp` — the reference card (palette, typography, sample component, prompt). View it with an image-capable file reader, or open it in a browser.
- `example.html` — a self-contained offline page applying the style: top navigation with tabs, the card's deployment panel with crosshair corners, metric grid and log box, a deployments table, an environment-variable form, button states and an empty state. Open it directly in a browser; it loads no network resources.
- `tokens.json` — every token above, machine-readable; derived values carry `"source": "derived"`.
