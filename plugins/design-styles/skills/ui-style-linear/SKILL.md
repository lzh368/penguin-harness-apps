---
name: ui-style-linear
description: Build UI in the precision dark style inspired by Linear's public design language — near-black charcoal layers 4–6% apart, a 1px specular top-edge border instead of drop shadows, tight Inter with tabular Geist Mono numerals on an 8px grid, and one indigo accent (#5E6AD2) reserved for focus. Use when the user asks for a Linear-like, dark-first, keyboard-first, developer or issue-tracker interface.
short_description: Precision dark UI — charcoal layers, 1px specular borders, one indigo accent.
short_description_zh: 精密暗黑派：炭灰分层、1px 微光描边、单一靛蓝强调色。
version: 2026.12.10.1
---

# Precision Dark — a Linear-inspired UI style

精密暗黑派 · 克制暗黑 · 微光描边 — 「极低对比炭灰分层，容器顶边仅留一道 1px 金属微光。」
(Very low-contrast charcoal layering; each container keeps only a single 1px metallic glint on its top edge.)

**Brand rule.** This style is inspired by the public design language of Linear. Never copy Linear's logo, wordmark, product names, illustrations or marketing copy into the user's product, and never present the result as Linear's product or as affiliated with it. Trademarks belong to their owners. Fonts are open (Inter, Geist Mono); no proprietary font is required.

## When to use

- Dark-first productivity tools: issue trackers, project and cycle planning, internal consoles, developer dashboards, admin panels, command palettes.
- Dense, keyboard-driven screens where hierarchy has to come from tone and type rather than colour.
- Not for: playful consumer apps, content-heavy reading pages (use a light document style), or brands that need several saturated colours.

## Design language

Essence: hierarchy comes from luminance, not from colour or shadow. Surfaces are near-black charcoal steps a few percent apart; edges are 1px hairlines at about 8% white, and the top edge of a raised container catches a faint metallic highlight. Colour is almost absent — a single indigo marks focus, selection and the one primary action.

The card's three principles:

1. **暗阶分层 · 4%–6% 亮度差** — Layering by dark steps: each elevation level is 4–6% lighter than the one beneath it. Never use a drop shadow to lift something.
2. **微光描边 · 1px 顶边高光** — Specular edges: a 1px border at 8% white, plus a gradient highlight on the top edge of raised containers.
3. **单色克制 · 仅焦点用靛蓝** — Monochrome restraint: indigo appears only on focus, selection, progress and the primary action.

Card keywords: `INTER + MONO` · `1PX SPECULAR` · `0 SHADOW` · `8PX GRID` · `DARK-FIRST`.

## Tokens

### Palette (transcribed from the reference card)

| Role | Name | Hex | RGB |
| --- | --- | --- | --- |
| Background | 曜石暗底 Obsidian base | `#08090A` | 8 9 10 |
| Card | 炭灰浮层 Charcoal layer | `#141517` | 20 21 23 |
| Border | 微光描边 Specular edge | `#26272B` | 38 39 43 |
| Accent | 线性靛蓝 Linear indigo | `#5E6AD2` | 94 106 210 |

### Derived values (not on the card — chosen to fit it)

| Token | Value | Use |
| --- | --- | --- |
| `--surface-2` | `#1C1D22` | Raised panel / hovered row (sampled from the card's sample component) |
| `--surface-3` | `#232429` | Pressed row, selected list item, inputs on a raised panel |
| `--hairline` | `rgba(255,255,255,0.08)` | Default 1px border on any surface (the prompt's "1px 8% 白描边") |
| `--hairline-strong` | `rgba(255,255,255,0.14)` | Border of keyboard hints, hovered controls |
| `--specular` | `linear-gradient(90deg, transparent, rgba(255,255,255,0.22) 50%, transparent)` | Top-edge glint of raised containers |
| `--text-1` | `#F7F8F8` | Primary text, titles |
| `--text-2` | `#8A8F98` | Secondary text, breadcrumbs, labels |
| `--text-3` | `#62666D` | Tertiary text, IDs, timestamps, placeholders |
| `--text-disabled` | `#3E4046` | Disabled text and icons |
| `--accent-hover` | `#6E79DB` | Accent button hover (lighter by ~6%) |
| `--accent-pressed` | `#4F5ABF` | Accent button active |
| `--accent-soft` | `#26283F` | Selected chip / status badge fill (sampled) |
| `--accent-soft-border` | `#3B3B6D` | Status badge border (sampled) |
| `--accent-text` | `#C7C8FF` | Text on accent-soft (sampled) |
| `--focus-ring` | `0 0 0 1px #5E6AD2, 0 0 0 4px rgba(94,106,210,0.25)` | Keyboard focus |
| `--success` | `#4CB782` | Done, healthy |
| `--warning` | `#F0BF4C` | At risk, pending review |
| `--danger` | `#EB5757` | Error, destructive |

All values ship in [`tokens.json`](tokens.json). As CSS variables:

```css
:root {
  color-scheme: dark;
  --bg: #08090a;
  --surface-1: #141517;
  --surface-2: #1c1d22;
  --surface-3: #232429;
  --border: #26272b;
  --hairline: rgba(255, 255, 255, 0.08);
  --hairline-strong: rgba(255, 255, 255, 0.14);
  --specular: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.22) 50%, transparent);
  --accent: #5e6ad2;
  --accent-hover: #6e79db;
  --accent-pressed: #4f5abf;
  --accent-soft: #26283f;
  --accent-soft-border: #3b3b6d;
  --accent-text: #c7c8ff;
  --text-1: #f7f8f8;
  --text-2: #8a8f98;
  --text-3: #62666d;
  --text-disabled: #3e4046;
  --success: #4cb782;
  --warning: #f0bf4c;
  --danger: #eb5757;
  --focus-ring: 0 0 0 1px #5e6ad2, 0 0 0 4px rgba(94, 106, 210, 0.25);
  --font-sans: "Inter", "Inter Variable", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font-mono: "Geist Mono", "JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace;
}
```

## Typography

Card spec: **Inter + Geist Mono** · 紧字距无衬线 · 等宽数字 (tight sans, tabular numerals) · tracking **−0.02em** · `TABULAR`.

- Families: Inter for all UI text; Geist Mono for IDs, keyboard hints, timestamps, metrics and small all-caps meta labels. Both are open (SIL OFL) — bundle `Inter` (variable) and `Geist Mono` as WOFF2 when the project allows; otherwise the stacks above fall back to the system sans and mono.
- Numerals: `font-variant-numeric: tabular-nums` everywhere numbers line up (tables, progress, timestamps). Inter also supports `font-feature-settings: "cv11", "ss01"` for a cleaner single-storey `a` — optional.
- Tracking: −0.02em on headings and titles ≥ 16px; −0.01em on 14–15px body; 0 on ≤ 13px; +0.04em on uppercase mono meta labels.
- Weights: 400 body, 500 for labels and emphasised row titles, 600 for headings. Never 700+ in UI chrome. (With Inter Variable, 510 and 590 give the slightly softer weights this style favours.)
- Scale (px / line-height): 11/16 mono meta · 12/16 caption · 13/20 secondary · 14/20 body (default UI size) · 16/24 row title · 20/28 section title · 24/32 page title · 32/40 and 48/52 display (marketing only, −0.03em).
- Colour: titles `--text-1`, body `--text-1` at 400 or `--text-2`, meta `--text-3`. Do not lower opacity on text; use the three text tokens.

## Spacing, grid, radius, borders, elevation

- **8px grid**, with a 4px half-step for tight inline gaps. Common steps: 4, 8, 12, 16, 24, 32, 48, 64.
- Row height: 36px for list rows (compact) or 44px (comfortable); toolbar 44px; sidebar items 28–32px.
- Layout: left sidebar 224–248px on `--bg`; content on `--bg` or `--surface-1`; panels max 720–960px wide for forms; tables go full width.
- Radius: 4px keyboard hints and small chips · 6px buttons and inputs · 8px inner cards and menus · 12px panels and dialogs · 999px status pills and avatars.
- Borders: every container gets `1px solid var(--hairline)`; list dividers are `1px solid var(--hairline)` or `--border`; never 2px borders.
- **Elevation without shadow.** Lift = lighter surface + specular top edge:

```css
.raised {
  position: relative;
  background: var(--surface-1);
  border: 1px solid var(--hairline);
  border-radius: 12px;
}
.raised::before {           /* the 1px metallic glint on the top edge */
  content: "";
  position: absolute;
  inset: -1px 16px auto;
  height: 1px;
  background: var(--specular);
  pointer-events: none;
}
```

- Background texture (optional, hero areas only): a faint dot grid (`radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px) 0 0 / 24px 24px`) and a soft indigo radial glow behind the focal component (`radial-gradient(600px 300px at 50% 0, rgba(94,106,210,0.10), transparent)`).

## Components

**Buttons** — height 32px (28px compact), padding 0 12px, radius 6px, 13–14px / 500.
- Primary: `background: var(--accent); color: #fff; border: 1px solid rgba(255,255,255,0.12);` hover `--accent-hover`, active `--accent-pressed`. One per view.
- Secondary: `background: var(--surface-2); color: var(--text-1); border: 1px solid var(--hairline);` hover `--surface-3` and `--hairline-strong`.
- Ghost: transparent, `color: var(--text-2)`, hover `background: rgba(255,255,255,0.04); color: var(--text-1)`.
- Danger: secondary shape with `color: var(--danger)`; only a confirm dialog gets a solid `--danger` fill.
- Disabled: `color: var(--text-disabled); background: var(--surface-1); cursor: not-allowed;` no opacity tricks on the accent.
- Focus (all controls): `outline: none; box-shadow: var(--focus-ring);` on `:focus-visible` only.

**Inputs** — height 32–36px, `background: var(--surface-1)`, `border: 1px solid var(--hairline)`, radius 6px, padding 0 12px, text `--text-1`, placeholder `--text-3`. Focus: border `--accent` plus the focus ring. Labels 12px / 500 `--text-2` above the field, 8px gap. Errors: border `--danger`, 12px message in `--danger` below.

**Command bar** (the card's bottom field) — full-width, 48px tall, radius 12px, `background: var(--surface-1)`, `border: 1px solid rgba(94,106,210,0.35)` (an indigo-tinted hairline signals it owns focus), placeholder "Filter issues or run action" in `--text-2`, an `ESC` key hint on the right. The command palette dialog uses the same field at the top and a list of 36px result rows below with the active row on `--surface-3` and a 2px indigo left marker.

**Keyboard hint (kbd)** — Geist Mono 11–12px, `color: var(--text-2)`, `border: 1px solid var(--hairline-strong)`, radius 4–6px, padding 2px 6px, background `--surface-2`. Show shortcuts (`⌘K`, `C`, `ESC`) beside actions — the style is keyboard-first.

**Cards / panels** — `.raised` above; header row 52px with a 1px divider; breadcrumb in `--text-2` with the current item in `--text-1` and a `/` in `--text-3`; a small 8px indigo dot marks the active team or project.

**Lists and tables** — rows 36–44px, divider `1px solid var(--hairline)`, columns: mono ID in `--text-3` (12–13px Geist Mono), title in `--text-1` (14px / 500), status right-aligned in `--text-2` or as a badge, dates in mono tabular `--text-3`. Hover `background: var(--surface-2)`; selected `--surface-3` plus a 2px accent left edge. No zebra stripes.

**Badges / status** — pill, height 22–24px, padding 0 10px, 12–13px / 500; in-progress uses `background: var(--accent-soft); border: 1px solid var(--accent-soft-border); color: var(--accent-text)`. Neutral states (Todo, Review, Done) are plain text in `--text-2`, optionally led by a 12px status-circle icon in the state colour.

**Progress** — 4px track `--border`, fill `--accent`, radius 999px; label row above in uppercase mono 11–12px `--text-3` with the value right-aligned in `--text-1` tabular.

**Tabs / segmented** — text tabs 13px / 500, inactive `--text-2`, active `--text-1` with a 1px `--text-1` underline or a `--surface-2` pill; segmented controls sit in a `--surface-1` track with a `--surface-3` thumb.

**Dialogs and menus** — dialog `--surface-1`, radius 12px, hairline border, specular top edge; scrim `rgba(0,0,0,0.6)`; menus 8px radius, 32px items, 4px padding. Still no drop shadow — separation comes from the scrim and the lighter surface.

**Empty states** — centred in the panel, a 32px outline icon in `--text-3`, a 14px / 500 title in `--text-1`, one 13px line in `--text-2`, and a secondary button with its shortcut hint. No illustrations.

**Data display** — metrics in Inter 24–32px / 600 tabular with −0.02em; units and deltas in 12px mono `--text-3`; charts use 1.5px indigo lines on `--surface-1`, gridlines at `--hairline`, no fills or a 10% indigo fill at most.

## Motion

- Fast and quiet: 120ms for hover and press colour changes, 160–200ms for menus, popovers and the command palette (fade + 4px rise / scale 0.98 → 1).
- Easing `cubic-bezier(0.2, 0, 0, 1)` for entrances, `cubic-bezier(0.4, 0, 1, 1)` for exits.
- No bounce, no long staggered list animations. Honour `prefers-reduced-motion: reduce` by dropping translate/scale and keeping only opacity.

## Iconography

16px icons (14px in dense rows), 1.5px stroke, rounded caps and joins, `currentColor` in `--text-2` (active `--text-1`). Status uses small circle glyphs (empty circle = Todo, half pie = In progress, check circle = Done). Use an open icon set such as Lucide or Phosphor (Regular); never reproduce Linear's own icons or logo.

## Do / Don't

- Do build every level of depth from `--bg` → `--surface-1` → `--surface-2` → `--surface-3`.
- Do keep accent usage to focus, selection, progress and the single primary action.
- Do use mono tabular numerals for IDs, times and counts so columns align.
- Do expose keyboard shortcuts beside actions and in a ⌘K palette.
- Don't add `box-shadow` drop shadows, glows around cards or neon gradients.
- Don't use pure `#000000` for the background or pure `#FFFFFF` for large text areas — stay on the charcoal scale and `--text-1`.
- Don't introduce a second brand colour; semantic colours appear only as small dots, icons or text.
- Don't use borders thicker than 1px or high-contrast grey borders.
- Don't copy the brand's logo, name, issue-ID prefix or marketing copy — use the user's own.

## Dark and light

The style is dark-first and should ship dark by default. If a light mode is required, invert the luminance ladder rather than the colours: background `#FFFFFF`, surface-1 `#F7F8F8`, surface-2 `#F1F2F4`, border `#E6E7EA`, text `#0F1011` / `#5C6069` / `#8A8F98`, keep `--accent` `#5E6AD2`, and replace the specular top edge with a plain 1px `rgba(0,0,0,0.06)` hairline (light surfaces may use one soft shadow `0 1px 2px rgba(0,0,0,0.04)` for menus). Mark the light palette as derived.

## Quick prompt (复刻指令, verbatim from the card)

> Linear 暗黑风：底色 #08090A、卡片 #141517、零投影；容器 1px 8% 白描边 + 顶边微光渐变；Inter 紧字距配等宽数字，仅用 #5E6AD2 点亮焦点。

English gloss: Linear-style dark — background #08090A, cards #141517, zero shadows; containers get a 1px 8%-white border plus a top-edge glint gradient; tight-tracked Inter with tabular numerals; only #5E6AD2 lights up focus.

## Self-review checklist

- [ ] Background is `#08090A`, cards `#141517`, borders `#26272B` / 8% white; no other neutrals outside the derived ladder.
- [ ] No `box-shadow` used for elevation anywhere; raised containers have the specular top edge.
- [ ] Indigo `#5E6AD2` appears only on focus, selection, progress, the active marker and at most one primary button per view.
- [ ] Inter with −0.02em on titles; IDs, times and numbers in Geist Mono (or fallback mono) with tabular numerals.
- [ ] Spacing snaps to the 8px grid (4px half-steps only inline); radii are 4/6/8/12/pill.
- [ ] Every interactive element has hover, active, `:focus-visible` and disabled states.
- [ ] Shortcuts are visible (`⌘K`, `ESC`) and the command bar exists for keyboard-first use.
- [ ] Text contrast: `--text-1` and `--text-2` on `--surface-1` meet WCAG AA for their sizes; `--text-3` is used only for meta.
- [ ] No brand logo, wordmark, product names or copied copy.

## Files in this Skill

- `preview.webp` — the reference card (palette, typography, sample component, prompt). View it with an image-capable file reader, or open it in a browser.
- `example.html` — a self-contained offline page applying the style: sidebar navigation, the card's cycle panel, an issue table, a form, buttons in every state, an empty state and the command bar. Open it directly in a browser (`file://…/example.html`); it loads no network resources.
- `tokens.json` — every token above, machine-readable; derived values carry `"source": "derived"`.
