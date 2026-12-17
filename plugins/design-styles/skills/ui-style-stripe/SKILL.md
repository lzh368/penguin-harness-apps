---
name: ui-style-stripe
description: Build UI in the fintech precision style inspired by Stripe's public design language — ice-blue #F6F9FC canvas with faint full-height vertical blueprint lines, a slanted purple-cyan-warm-orange aurora mesh gradient, floating white cards with soft cool-blue diffuse shadows, Plus Jakarta Sans with tabular numerals, and a blurple #635BFF primary. Use when the user asks for a Stripe-like payments, billing, finance, checkout or SaaS-dashboard interface, or a polished fintech landing page.
short_description: Fintech precision UI — blueprint grid, slanted aurora mesh, floating white cards, #635BFF.
short_description_zh: 金融精密派：垂直网格线、斜切极光渐变、冷蓝弥散悬浮白卡、#635BFF 主色。
version: 2026.12.10.1
---

# Fintech Precision — a Stripe-inspired UI style

金融精密派 · 网格线 · 高级渐变 — 「垂直建筑参考线托底，用斜切流体渐变点亮克制金融白。」
(Vertical architectural guide lines underneath; a slanted fluid gradient lights up a restrained financial white.)

**Brand rule.** This style is inspired by the public design language of Stripe. Never copy Stripe's logo, wordmark, product names, illustrations or marketing copy into the user's product, and never present the result as Stripe's product or as affiliated with it. Trademarks belong to their owners. Söhne, the typeface named on the card, is proprietary and is named only as a reference — this Skill prescribes the open Plus Jakarta Sans.

## When to use

- Payments, billing, invoicing, payouts, revenue analytics, checkout and pricing pages, B2B SaaS dashboards, fintech marketing sites.
- Anywhere money and numbers must look trustworthy and exact while the brand still feels premium.
- Not for: dark developer consoles, playful consumer apps, or text-heavy reading surfaces.

## Design language

Essence: a calm, precise white surface that feels engineered — thin vertical guide lines run the full page height like a blueprint — with one moment of colour: a slanted, fluid aurora gradient behind the hero. Content sits on floating white cards whose soft, cool-blue shadows make them hover above the ice-blue canvas. Numbers are tabular and exact.

The card's three principles:

1. **垂直网格线 · 贯穿全页参考线** — Vertical grid lines: faint reference lines run through the whole page and align the content columns.
2. **斜切渐变光 · 紫青暖橙柔光带** — Slanted gradient light: soft bands of purple, cyan and warm orange, cut on a diagonal.
3. **冷蓝弥散影 · 高质感悬浮白卡** — Cool-blue diffuse shadow: premium floating white cards.

Card keywords: `JAKARTA SANS` · `BLUEPRINT` · `AURORA MESH` · `SOFT ELEV` · `MESH + GRID`.

## Tokens

### Palette (transcribed from the reference card)

| Role | Name | Hex | RGB |
| --- | --- | --- | --- |
| Background | 冰蓝浅底 Ice-blue base | `#F6F9FC` | 246 249 252 |
| Card | 悬浮瓷白 Floating porcelain white | `#FFFFFF` | 255 255 255 |
| Border | 蓝灰细线 Blue-grey hairline | `#E3E8EE` | 227 232 238 |
| Accent | 条纹靛紫 Stripe indigo-violet | `#635BFF` | 99 91 255 |

### Derived values (not on the card — chosen to fit it)

| Token | Value | Use |
| --- | --- | --- |
| `--text-1` | `#0A2540` | Headings, amounts, primary text (deep navy, never pure black) |
| `--text-2` | `#425466` | Body and labels |
| `--text-3` | `#8792A2` | Cents, meta, placeholders |
| `--text-disabled` | `#A3ACB9` | Disabled text |
| `--surface-sunken` | `#F6F9FC` | Inputs and summary rows inside a white card |
| `--grid-line` | `rgba(10,37,64,0.06)` | Full-height vertical blueprint lines |
| `--accent-hover` | `#5851EA` | Primary hover |
| `--accent-pressed` | `#4B44D6` | Primary active |
| `--accent-soft` | `#EFEEFF` | Selected chip, chart area top tint |
| `--focus-ring` | `0 0 0 4px rgba(99,91,255,0.24)` | Keyboard focus, with border `#635BFF` |
| `--success` / `--success-bg` | `#0A8754` / `#E3F9EC` | Positive delta, succeeded (sampled badge `#E4FAEE`) |
| `--warning` / `--warning-bg` | `#A65E00` / `#FCF3D9` | Pending, needs attention |
| `--danger` / `--danger-bg` | `#DF1B41` / `#FDE8EC` | Failed, disputed, destructive |
| `--mesh-purple` | `#7A73FF` | Aurora gradient stop |
| `--mesh-cyan` | `#80E9FF` | Aurora gradient stop |
| `--mesh-orange` | `#FFB37A` | Aurora gradient stop (warm, used sparingly) |
| `--shadow-float` | `0 50px 100px -20px rgba(50,50,93,0.25), 0 30px 60px -30px rgba(0,0,0,0.30)` | Hero card |
| `--shadow-card` | `0 13px 27px -5px rgba(50,50,93,0.18), 0 8px 16px -8px rgba(0,0,0,0.20)` | Standard floating card |
| `--shadow-sm` | `0 2px 5px -1px rgba(50,50,93,0.25), 0 1px 3px -1px rgba(0,0,0,0.30)` | Buttons, small popovers |
| `--shadow-accent` | `0 10px 24px -8px rgba(99,91,255,0.55)` | Under the primary button |

All values ship in [`tokens.json`](tokens.json). As CSS variables:

```css
:root {
  color-scheme: light;
  --bg: #f6f9fc;
  --card: #ffffff;
  --border: #e3e8ee;
  --accent: #635bff;
  --accent-hover: #5851ea;
  --accent-pressed: #4b44d6;
  --accent-soft: #efeeff;
  --text-1: #0a2540;
  --text-2: #425466;
  --text-3: #8792a2;
  --text-disabled: #a3acb9;
  --grid-line: rgba(10, 37, 64, 0.06);
  --success: #0a8754; --success-bg: #e3f9ec;
  --warning: #a65e00; --warning-bg: #fcf3d9;
  --danger: #df1b41;  --danger-bg: #fde8ec;
  --focus-ring: 0 0 0 4px rgba(99, 91, 255, 0.24);
  --shadow-float: 0 50px 100px -20px rgba(50, 50, 93, 0.25), 0 30px 60px -30px rgba(0, 0, 0, 0.3);
  --shadow-card: 0 13px 27px -5px rgba(50, 50, 93, 0.18), 0 8px 16px -8px rgba(0, 0, 0, 0.2);
  --shadow-sm: 0 2px 5px -1px rgba(50, 50, 93, 0.25), 0 1px 3px -1px rgba(0, 0, 0, 0.3);
  --shadow-accent: 0 10px 24px -8px rgba(99, 91, 255, 0.55);
  --font-sans: "Plus Jakarta Sans", "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font-mono: "JetBrains Mono", "Source Code Pro", ui-monospace, Menlo, Consolas, monospace;
}
```

## Typography

Card spec: **Sohne / Jakarta Sans** · 几何清晰无衬线 · 金融数字 (clear geometric sans, financial numerals) · `TABULAR · CLEAN`.

- Families: Plus Jakarta Sans (SIL OFL) for everything; bundle it as WOFF2 when possible, else fall back to Inter and the system sans. Söhne is the reference only. A mono (JetBrains Mono or Source Code Pro, both OFL) is used for percent deltas, card last-four digits, IDs and API keys.
- Numerals: `font-variant-numeric: tabular-nums` on every amount, table column and chart label. Render cents smaller and in `--text-3` (`$48,920<small>.00</small>`).
- Tracking: −0.03em on display amounts and hero headlines, −0.015em on headings, 0 on body.
- Weights: 400 body, 500 labels and buttons, 600 headings, 700 for hero amounts only.
- Scale (px / line-height): 12/16 caption · 13/20 table meta · 14/20 body (dashboard) · 16/24 body (marketing) · 18/28 card title · 24/32 section · 32/40 page title · 44/48 amount · 56/60 hero (−0.03em).
- Colour: headings and amounts `--text-1` navy; body and labels `--text-2`; meta `--text-3`. Never pure black.

## Spacing, grid, radius, borders, elevation

- 8px base (4px half-steps). Steps 4, 8, 12, 16, 24, 32, 40, 64, 96, 128. Marketing sections breathe at 96–128px vertical padding; dashboards use 24–32px.
- **Blueprint grid**: a 4-column (marketing) or 12-column (dashboard) container, max 1080–1200px, with 1px full-height vertical lines in `--grid-line` at each column edge. Content snaps to those lines. Implement with a fixed, pointer-events-none overlay of repeating linear gradients.
- **Aurora mesh**: one slanted band per page, behind the hero only — layered radial gradients of `--mesh-purple`, `--mesh-cyan` and `--mesh-orange` at 25–45% opacity, blurred, inside a container rotated or skewed about −8° to −12°, fading into `--bg` at both edges. Never behind body text or tables.
- Radius: 6px badges and small chips · 10px buttons and inputs · 16px cards · 999px delta badges and avatars.
- Borders: `1px solid var(--border)` on inputs, table dividers and secondary buttons. Floating cards rely on shadow and may add a `1px solid rgba(227,232,238,0.7)` edge.
- Elevation levels: flat (on `--bg`, border only) → `--shadow-sm` (buttons, menus) → `--shadow-card` (dashboard cards) → `--shadow-float` (one hero card per page). The shadow is cool-tinted (`rgba(50,50,93,…)`), large-radius and offset downward.

## Components

**Buttons** — height 44px (36px compact), padding 0 18px, radius 10px, 15px / 500.
- Primary: `background: var(--accent); color: #fff; box-shadow: var(--shadow-accent);` hover `--accent-hover` and translateY(−1px); active `--accent-pressed`, no lift. Full-width inside checkout cards ("Pay $49.00").
- Secondary: `background: #fff; color: var(--text-1); border: 1px solid var(--border); box-shadow: var(--shadow-sm);` hover border `#C9D2DC`.
- Link button: `color: var(--accent); font-weight: 500;` with a trailing `→` that slides 2px on hover.
- Danger: secondary shape, `color: var(--danger)`; destructive confirm uses solid `--danger`.
- Disabled: `background: #E3E8EE; color: var(--text-disabled); box-shadow: none;`.
- Focus: `box-shadow: var(--focus-ring)` (combined with the element's own shadow).

**Inputs** — height 44px, `background: var(--card)` on `--bg` or `var(--bg)` inside a white card, `border: 1px solid var(--border)`, radius 10px, padding 0 14px, text `--text-1`, placeholder `--text-3`. Focus: border `--accent` plus `--focus-ring`. Labels 13px / 500 `--text-2`. Amount fields put the currency prefix in `--text-3` and align digits right with tabular numerals. Errors: border `--danger`, message 13px `--danger`.

**Summary / payment-method row** (sample component) — 56px row in `--surface-sunken`, 1px border, radius 10px: product name 15px / 600 navy on the left, masked card `•••• 4242` in mono `--text-2` on the right.

**Cards** — white, radius 16px, padding 24–32px, `--shadow-card`; header: label 15px / 500 `--text-2` ("Gross Volume · USD") with a delta pill on the right; the amount below in 44px / 700 navy with −0.03em.

**Delta pill** — mono 13px / 500, height 26px, padding 0 10px, radius 999px: positive `--success` on `--success-bg`, negative `--danger` on `--danger-bg`.

**Charts** — 2–2.5px `--accent` line, smooth curve, area fill gradient from `rgba(99,91,255,0.18)` to transparent; the current point is a 10px white dot with a 3px accent ring; gridlines `--border` or none; axis labels 12px tabular `--text-3`.

**Tables** — header 12px / 600 uppercase `--text-3` with +0.04em tracking; rows 52px, 1px `--border` dividers, hover `#F8FAFD`; amounts right-aligned tabular, status as a soft pill (Succeeded / Pending / Failed), IDs and emails in `--text-2`.

**Tabs** — 14px / 500 `--text-2`, active `--accent` with a 2px accent underline; segmented controls use a `--bg` track and a white thumb with `--shadow-sm`.

**Badges** — 6px radius, 12px / 600, soft background + strong text in the semantic colour; neutral badge `#EBEEF1` / `--text-2`.

**Dialogs and menus** — white, radius 16px (menus 10px), `--shadow-float` (menus `--shadow-card`), scrim `rgba(10,37,64,0.45)` with a light backdrop blur.

**Empty states** — a white card with a 40px soft-tinted circular icon well (`--accent-soft` fill, accent icon), 18px / 600 navy title, one 14px `--text-2` line, a primary button and a link button.

## Motion

- Smooth and confident: 150ms colour/border, 200–250ms lift and shadow changes, 300–400ms card entrances (opacity + 12px rise), `cubic-bezier(0.215, 0.61, 0.355, 1)`.
- The aurora mesh may drift slowly (20–30s loop of background-position) on marketing pages only; keep dashboards static.
- Number counters may tween over 600ms. Honour `prefers-reduced-motion` by disabling drift, lifts and tweens.

## Iconography

16–20px outline icons with 1.75px stroke and rounded joins, `--text-3` by default, `--accent` when active; feature icons sit in 40px rounded-square wells tinted with `--accent-soft`. Use an open set (Lucide, Heroicons Outline); never reproduce Stripe's logo or product illustrations.

## Do / Don't

- Do keep the canvas `#F6F9FC`, cards pure white, hairlines `#E3E8EE` and the single accent `#635BFF`.
- Do align every block to the visible vertical guide lines.
- Do confine the slanted aurora gradient to one hero band and fade it into the canvas.
- Do use navy `#0A2540` for text and tabular numerals with demoted cents.
- Don't use pure black text, grey shadows (`rgba(0,0,0,0.5)` blobs) or hard 1px card outlines as the only elevation.
- Don't place gradients behind tables, forms or long text.
- Don't add a second brand hue; purple/cyan/orange appear only inside the mesh.
- Don't round cards beyond 16px or make buttons fully pill-shaped.
- Don't reproduce the brand's logo, product names or copy; use the user's product names.

## Dark and light

Light is the reference. For a dark mode: background `#0A2540`, card `#0F2E4D`, border `rgba(255,255,255,0.10)`, text `#FFFFFF` / `#ADBDCC` / `#7A8FA6`, accent `#7A73FF` for contrast, shadows become `0 30px 60px -20px rgba(0,0,0,0.5)`, the mesh keeps its stops at 30% opacity, and the blueprint lines use `rgba(255,255,255,0.06)`. Mark the dark palette as derived.

## Quick prompt (复刻指令, verbatim from the card)

> Stripe 金融科技风：浅冰蓝底 #F6F9FC 叠加极淡垂直网格线与斜切紫青渐变；纯白悬浮卡片配柔和冷蓝阴影，主色 #635BFF，数字等宽对齐。

English gloss: Stripe-style fintech — light ice-blue #F6F9FC base with very faint vertical grid lines and a slanted purple-cyan gradient; pure-white floating cards with soft cool-blue shadows; primary colour #635BFF; numerals tabular and aligned.

## Self-review checklist

- [ ] Canvas `#F6F9FC`, cards `#FFFFFF`, hairlines `#E3E8EE`, accent `#635BFF` only on primary actions, links, chart lines and focus.
- [ ] Vertical blueprint lines are visible but faint and content aligns to them.
- [ ] Exactly one slanted aurora band, behind the hero, fading into the canvas.
- [ ] Floating cards use cool-tinted diffuse shadows; one `--shadow-float` card per page at most.
- [ ] Text is navy/slate, never pure black; amounts tabular with smaller `--text-3` cents.
- [ ] Buttons 10px radius with the accent shadow on primary; inputs 44px with an accent focus ring.
- [ ] Status colours appear as soft pills (success / warning / danger) with AA-contrast text.
- [ ] Hover, active, focus-visible and disabled states exist for every control.
- [ ] No brand logo, wordmark, product names or copied copy; Plus Jakarta Sans (or fallback) instead of Söhne.

## Files in this Skill

- `preview.webp` — the reference card (palette, typography, sample component, prompt). View it with an image-capable file reader, or open it in a browser.
- `example.html` — a self-contained offline page applying the style: top navigation, the slanted aurora hero with blueprint lines, the card's gross-volume and pay component, a payments table, a payment-link form, button states and an empty state. Open it directly in a browser; it loads no network resources.
- `tokens.json` — every token above, machine-readable; derived values carry `"source": "derived"`.
