---
name: ui-style-arc
description: Build or restyle a UI in a mood-colour style inspired by the public design language of Arc (the browser) — a soft lavender/pink/powder-blue gradient frame that changes per space, a translucent borderless sidebar, a floating pure-white content window inset with 12px rounded corners, soft shadows instead of hard borders, low-saturation pill tags, Plus Jakarta Sans and one electric-indigo accent (#4C5BFF). Use when the user asks for an "Arc browser", pastel, calm, airy, gradient-frame, soft-UI or "spaces" look, or picks the 情绪色彩派 style; covers tokens, type, components, motion, a ready prompt and a self-review checklist.
short_description: Mood-colour UI — pastel gradient frame per space, translucent sidebar, floating white window, indigo accent.
short_description_zh: 情绪色彩派：随空间变换的柔和渐变外框、半透侧栏、悬浮纯白视窗、靛紫点缀。
version: 2026.12.10.1
---

# Mood-colour UI (情绪色彩派)

> 情绪色彩 · 柔和边框 — 用随空间变换的柔和渐变外框，温柔托住纯白内容窗。
> (Mood colour, soft frame: a soft gradient frame that changes with each space gently holds a pure-white content window.)

This style is **inspired by the public design language of Arc (The Browser Company)**. Use it as a visual vocabulary only: never copy the brand's logo, wordmark, product or feature names (Arc, Spaces, Boosts, Easels…), illustrations or copy into the user's product, and never present the result as that company's product. Trademarks belong to their owners.

## When to use

- Workspace apps, browsers and launchers, note and reading apps, personal dashboards, creative tools, onboarding flows — anything where calm and personality matter more than density.
- When the user asks for "Arc-like", "pastel", "calm", "airy", "soft UI", "gradient frame", "spaces with their own colour", or picks 情绪色彩派 / `ui-style-arc`.
- Not for data-dense enterprise tables, trading, or anything that needs strong hierarchy through hard lines.

## Design language

Card keywords: **JAKARTA · PASTEL FRAME · FLOATING · SOFT EDGE**.

The app is a white page held in a coloured frame. The frame is a soft diagonal gradient (lavender → pink-lilac → powder blue) that owns the window chrome: the sidebar sits directly on it, translucent, with no divider line. The content window floats inside the frame with an even inset (8–12px), 12px corners and a soft, tinted shadow. Each "space" (project, profile, context) has its own frame gradient, so the colour tells you where you are. Inside the white window, everything is quiet: dark-navy text, low-saturation tinted pills, and one indigo accent for the current step or primary action.

The card's three principles:

1. **情绪渐变框 — mood gradient frame.** An atmospheric frame wraps the page.
2. **悬浮白视窗 — floating white window.** Inset margin and soft rounded corners.
3. **半透侧边栏 — translucent sidebar.** Light navigation without hard lines.

## Tokens

### Card palette (exact, from the reference card)

| Role | Name | Hex | RGB |
| --- | --- | --- | --- |
| Background | 雾紫柔彩 misty lavender | `#EDE8FF` | 237 232 255 |
| Card / window | 悬浮白窗 floating white window | `#FFFFFF` | 255 255 255 |
| Border | 柔光半透 soft translucent edge | `#D8D2F8` | 216 210 248 |
| Accent | 弧光靛紫 arc-light indigo | `#4C5BFF` | 76 91 255 |

### Sampled from the card's sample component

| Token | Hex | Use |
| --- | --- | --- |
| `--arc-frame-1` | `#CAC3F6` | frame gradient, top-left (lavender) |
| `--arc-frame-2` | `#E2C6F6` | frame gradient, middle (pink-lilac) |
| `--arc-frame-3` | `#BFCEF7` | frame gradient, bottom-right (powder blue) |
| `--arc-page-1/2/3` | `#EDE8FE` → `#F6EAF8` → `#E8EEFE` | page backdrop wash (top → middle → bottom) |
| `--arc-side-tile` | `#E7E3FE` ≈ `rgba(255,255,255,.55)` on frame | sidebar tiles (pinned items) |
| `--arc-side-active` | `#F5F2FD` ≈ `rgba(255,255,255,.85)` on frame | active sidebar item |
| `--arc-chip` | `#EDF0FF` | tinted pill behind accent text |
| `--arc-track` | `#F0EDFE` | inactive progress segments |
| Space dots | `#4E59FF`, `#E781C2`, `#E9B27A`, `#72C0B3` | per-space colour markers |

### Derived (not on the card — chosen to fit the palette)

| Token | Hex / value | Use |
| --- | --- | --- |
| `--arc-text` | `#1E1B3A` | primary text, headings (dark navy, never pure black) |
| `--arc-text-2` | `#6B6880` | secondary text |
| `--arc-text-3` | `#9A97B0` | tertiary, placeholders, captions |
| `--arc-side-hover` | `rgba(255,255,255,.40)` | hovered sidebar item |
| `--arc-row-hover` | `#F6F4FF` | hovered row inside the white window |
| `--arc-accent-hover` | `#3D4BF0` | hovered primary |
| `--arc-accent-pressed` | `#3340D6` | pressed primary |
| `--arc-focus` | `0 0 0 3px rgba(76,91,255,.28)` | focus ring |
| `--arc-disabled` | bg `#F1EFFA`, text `#B4B1C8` | disabled |
| `--arc-success` | `#2F9E7E` (from the teal space `#72C0B3`) | success |
| `--arc-warning` | `#D98A2B` (from the amber space `#E9B27A`) | warning |
| `--arc-danger` | `#E0446A` (from the pink space `#E781C2`) | danger |

```css
:root {
  --arc-bg: #EDE8FF; --arc-window: #FFFFFF; --arc-line: #D8D2F8; --arc-accent: #4C5BFF;
  --arc-frame: linear-gradient(135deg, #CAC3F6 0%, #E2C6F6 55%, #BFCEF7 100%);
  --arc-page: linear-gradient(180deg, #EDE8FE 0%, #F6EAF8 50%, #E8EEFE 100%);
  --arc-side-tile: rgba(255,255,255,.55); --arc-side-active: rgba(255,255,255,.85); --arc-side-hover: rgba(255,255,255,.40);
  --arc-chip: #EDF0FF; --arc-track: #F0EDFE; --arc-row-hover: #F6F4FF;
  --arc-text: #1E1B3A; --arc-text-2: #6B6880; --arc-text-3: #9A97B0;
  --arc-accent-hover: #3D4BF0; --arc-accent-pressed: #3340D6;
  --arc-success: #2F9E7E; --arc-warning: #D98A2B; --arc-danger: #E0446A;
  --arc-shadow-window: 0 1px 2px rgba(60,50,140,.06), 0 12px 32px rgba(76,60,180,.12);
  --arc-shadow-frame: 0 24px 60px rgba(120,90,200,.18);
}
```

`tokens.json` in this folder carries the same values (plus type, spacing, radius, border, shadow and motion), including three example space gradients.

## Typography

Card spec: **Plus Jakarta Sans**, ROUNDED · AIRY, 亲和圆润几何体 · 轻盈层级 (friendly rounded geometric; light hierarchy).

- **Everything — Plus Jakarta Sans** (open, SIL OFL). Stack: `"Plus Jakarta Sans", "Manrope", "DM Sans", "Inter", system-ui, -apple-system, "Segoe UI", sans-serif`. Bundle Plus Jakarta Sans (variable woff2) when the project allows.
- CJK fallback: append `"Noto Sans SC", "PingFang SC", "Microsoft YaHei"`.
- No monospace in the chrome; use `ui-monospace` only for real code.

| Step | Size / line-height | Weight | Tracking |
| --- | --- | --- | --- |
| Display | 44 / 1.08 | 700 | -0.03em |
| H1 | 30 / 1.15 | 700 | -0.025em |
| H2 | 20 / 1.3 | 700 | -0.015em |
| Body | 15 / 1.6 | 400 | 0 |
| Sidebar item | 14 / 1.3 | 500 | -0.005em |
| Pill / tag | 12 / 1 | 600 | +0.02em (UPPER for space tags) |
| Caption | 12 / 1.4 | 500 | 0 |

Numerals: proportional in prose, `tabular-nums` in tables and counters.

## Layout: spacing, grid, radius, borders, elevation

- **Spacing:** 4px base; scale 4, 8, 12, 16, 20, 24, 32, 40, 56, 72. Generous padding inside the window (28–40px).
- **Frame anatomy:** `[frame padding 10px] [sidebar 220–260px, transparent] [gap 10px] [white window, flex 1]`. The frame fills the viewport or sits as a 20px-radius card on the page wash.
- **Radius:** frame 20px, window 12px (the card's prompt fixes this), sidebar items 10px, buttons 10px, inputs 10px, pills 999px, avatars/tiles 12px.
- **Borders:** avoid. Use soft shadow and tint to separate. `#D8D2F8` is for input outlines, table hairlines inside the window, and the 1px edge of white cards placed on the lavender page.
- **Elevation:** window `0 1px 2px rgba(60,50,140,.06), 0 12px 32px rgba(76,60,180,.12)`; frame on page `0 24px 60px rgba(120,90,200,.18)`; popovers `0 16px 40px rgba(60,50,140,.18)`.
- **Translucency:** sidebar and its controls are white at 40–85% over the gradient; optional `backdrop-filter: blur(20px)` when content scrolls beneath.

## Components

```css
body { background: var(--arc-page); color: var(--arc-text); font: 15px/1.6 "Plus Jakarta Sans", "Manrope", system-ui, sans-serif; }

/* Frame + floating window */
.frame { display: grid; grid-template-columns: 240px 1fr; gap: 10px; padding: 10px; border-radius: 20px;
  background: var(--arc-frame); box-shadow: var(--arc-shadow-frame); transition: background 600ms ease; }
.window { background: #fff; border-radius: 12px; box-shadow: var(--arc-shadow-window); padding: 32px 36px; }

/* Translucent sidebar */
.side-item { display: flex; align-items: center; gap: 10px; height: 38px; padding: 0 14px; border-radius: 10px;
  color: #3B3760; font-weight: 500; font-size: 14px; }
.side-item:hover { background: var(--arc-side-hover); }
.side-item[aria-current="page"] { background: var(--arc-side-active); color: var(--arc-text); box-shadow: 0 1px 2px rgba(60,50,140,.08); }
.pin { height: 48px; border-radius: 12px; background: var(--arc-side-tile); display: grid; place-items: center; font-weight: 600; }

/* Pill tag */
.pill { display: inline-flex; align-items: center; height: 28px; padding: 0 12px; border-radius: 999px;
  background: var(--arc-chip); color: var(--arc-accent); font: 600 12px/1 "Plus Jakarta Sans", sans-serif; letter-spacing: .02em; }

/* Buttons */
.btn { height: 38px; padding: 0 16px; border-radius: 10px; border: 0; font: 600 14px "Plus Jakarta Sans", sans-serif; }
.btn.primary { background: var(--arc-accent); color: #fff; box-shadow: 0 4px 12px rgba(76,91,255,.28); }
.btn.primary:hover { background: var(--arc-accent-hover); }
.btn.primary:active { background: var(--arc-accent-pressed); transform: translateY(1px); }
.btn.soft { background: #F3F1FF; color: var(--arc-text); }
.btn.soft:hover { background: #ECE9FF; }
.btn:focus-visible, .field:focus { outline: none; box-shadow: 0 0 0 3px rgba(76,91,255,.28); }
.btn:disabled { background: #F1EFFA; color: #B4B1C8; box-shadow: none; }

/* Input */
.field { height: 40px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--arc-line); background: #fff; color: var(--arc-text); }
.field:focus { border-color: var(--arc-accent); }

/* Segmented progress (from the card) */
.steps { display: flex; gap: 10px; } .steps i { height: 6px; flex: 1; border-radius: 999px; background: var(--arc-track); }
.steps i.on { background: var(--arc-accent); flex: .45; }
```

- **Buttons:** one indigo primary with a soft indigo glow-shadow; secondary "soft" buttons are tinted lavender fills, no outlines; icon buttons are 36px round-squares.
- **Inputs:** white, 10px radius, `#D8D2F8` outline, indigo outline + 3px soft ring on focus.
- **Cards:** inside the window, cards are `#FBFAFF` tinted panels with 12px radius and no border; on the lavender page, white with 1px `#D8D2F8` and the window shadow.
- **Lists:** 48px rows, 10px radius hover tint `#F6F4FF`, hairline `#EFECFB` separators only in tables.
- **Tabs:** pills on a `#F3F1FF` track; active pill white with the window shadow.
- **Badges / tags:** low-saturation tinted pills (`#EDF0FF` indigo, `#FBEAF4` pink, `#FCF1E4` amber, `#E7F5F1` teal) with the matching mid-tone text.
- **Dialogs:** a white 16px-radius sheet with the popover shadow over a `rgba(40,30,90,.18)` scrim with `backdrop-filter: blur(6px)`.
- **Command bar:** a centred white bar (56px, 14px radius) floating over the frame with a soft shadow; results list beneath in the same sheet.
- **Data display:** soft area charts in accent at 15% fill with a 2px line; segmented progress bars as on the card.
- **Space switcher:** coloured dots at the sidebar foot (`#4E59FF`, `#E781C2`, `#E9B27A`, `#72C0B3`); clicking one cross-fades the frame gradient (600ms).
- **Empty state:** a pastel blob or a soft gradient circle in the window, a friendly H2, one sentence, one primary button.

## Motion

Soft and springy but brief. Hover tints 120ms ease-out. Window/sheet enter 260ms `cubic-bezier(.2,.8,.2,1)` with scale .98→1 and fade. Frame gradient cross-fades 600ms when the space changes. Sidebar items slide 4px on hover-in optional. Respect `prefers-reduced-motion` by removing scale and the gradient cross-fade.

## Iconography

Rounded monoline icons, 1.75px stroke, round caps and joins, 18–20px; navy (`#3B3760`) on the frame, `--arc-text-2` in the window; indigo only for the active item. Friendly geometric shapes (the card's mark is a soft double arch).

## Do / Don't

- Do: wrap the white window in a gradient frame with an even inset, and give each space its own gradient.
- Do: separate with soft shadows and tints; keep text dark navy; use one indigo accent.
- Do: keep the sidebar transparent on the frame with white translucent selections.
- Don't: draw hard 1px dividers between sidebar and window, or put borders on every card.
- Don't: use saturated or neon gradients, dark mode by inversion, or black text.
- Don't: put gradients inside the white window (except a small empty-state illustration).

## Light and dark

Light is native. A dark variant (derived) keeps the frame idea with deeper hues: frame `linear-gradient(135deg, #2B2650, #3A2647 55%, #22304F)`, window `#16152A`, line `#2E2B4F`, text `#EEEAFE` / `#A9A5C7` / `#77739A`, chips at 18% tint, accent `#6B78FF`. Never simply invert.

## Quick prompt (复刻指令, verbatim from the card)

> Arc 情绪色彩风：柔和雾紫/粉蓝渐变作外框与半透侧栏，内嵌 12px 圆角悬浮纯白主视窗；去硬边框改用柔影与低饱和标签，点缀 #4C5BFF。

## Self-review checklist

- [ ] A lavender → pink-lilac → powder-blue frame (`#CAC3F6`, `#E2C6F6`, `#BFCEF7`) holds a pure-white window with an even 8–12px inset.
- [ ] The window has 12px corners and a soft tinted shadow; no hard border between sidebar and window.
- [ ] Sidebar is transparent on the frame; selection is translucent white; pinned tiles are white at ~55%.
- [ ] Plus Jakarta Sans (or the fallback stack) everywhere; headings bold with negative tracking; text navy `#1E1B3A`.
- [ ] Indigo `#4C5BFF` limited to primary action, active step and accent text in pills.
- [ ] Tags are low-saturation tinted pills.
- [ ] Space switching changes the frame gradient.
- [ ] Focus ring visible (3px indigo at 28%); body text contrast ≥ 4.5:1.
- [ ] No brand logos, product/feature names or copy from the reference company.

## Files in this Skill

- `preview.webp` — the reference card (palette, type, the sample framed window). View it as an image before designing and compare your result against it.
- `tokens.json` — machine-readable tokens; `palette` holds the four card values, `color` marks each value `card`, `sampled` or `derived`; `spaces` gives four frame gradients.
- `example.html` — one self-contained offline page: the card's framed window (pinned tiles, translucent sidebar, white window with a pill, headline and segmented progress, space dots) grown into a small workspace with nav, list, form, buttons and an empty state. Click the space dots to see the frame change. Open it directly in a browser; no network needed.
