---
name: ui-style-raycast
description: Build or restyle a UI in a keyboard-first dark-glass style inspired by the public design language of Raycast — deep charcoal (#111113) with a soft coral ambient glow, translucent blurred panels with a 1px top inner highlight, a command palette with a 10% white focus row, keycap hints in a monospace and one coral accent (#FF6363). Use when the user asks for a "Raycast", command-palette, launcher, Spotlight-like, dark glass HUD or keyboard-first productivity look, or picks the 效率毛玻璃派 style; covers tokens, type, components, motion, a ready prompt and a self-review checklist.
short_description: Keyboard-first dark glass — charcoal, coral glow, blurred panels, focus rows, keycaps.
short_description_zh: 效率毛玻璃派：深炭底与珊瑚氛围光、半透毛玻璃、聚焦行高亮、键帽快捷键。
version: 2026.12.10.1
---

# Keyboard-first dark glass UI (效率毛玻璃派)

> 效率工具 · 暗色毛玻璃 — 暗色半透毛玻璃悬浮在微红氛围光上，天生为键盘而生。
> (Productivity tool, dark frosted glass: translucent dark glass floating over a faint red ambient glow, born for the keyboard.)

This style is **inspired by the public design language of Raycast**. Use it as a visual vocabulary only: never copy the brand's logo, wordmark, product or extension names, illustrations or copy into the user's product, and never present the result as that company's product. Trademarks belong to their owners.

## When to use

- Launchers, command palettes, quick-switchers, developer tools, AI chat sidebars, menu-bar utilities, admin consoles used mostly from the keyboard.
- When the user asks for "Raycast-like", "Spotlight/command palette", "dark glass", "HUD", "launcher" or "keyboard-first", or picks 效率毛玻璃派 / `ui-style-raycast`.
- Not for bright marketing sites, children's products or print-like editorial layouts. The style needs a dark canvas and works best with dense lists.

## Design language

Card keywords: **INTER · DARK GLASS · CMD PALETTE · CORAL GLOW**.

One floating window does the work. It sits on a near-black canvas lit from behind by a soft, warm coral-to-plum haze, so the glass reads as glass. Inside, a large search field, a list of results with small coloured icon tiles, right-aligned type labels in monospace, and a footer bar that teaches shortcuts with keycaps. The selected row is the only bright thing in the list: a 10% white bar. Coral is the brand voice and the caret colour; it never floods a surface.

The card's three principles:

1. **暗毛玻璃 — dark glass.** Translucent panels with backdrop blur and a 1px top inner highlight.
2. **高亮焦点行 — highlighted focus row.** A 10% light-white bar marks the selection; hover is fainter.
3. **珊瑚氛围光 — coral ambient glow.** A warm red haze shows through the dark background.

## Tokens

### Card palette (exact, from the reference card)

| Role | Name | Hex | RGB |
| --- | --- | --- | --- |
| Background | 深炭底幕 deep charcoal backdrop | `#111113` | 17 17 19 |
| Card / glass | 暗毛玻璃 dark frosted glass | `#1C1C22` | 28 28 34 |
| Border | 玻璃高光 glass highlight | `#2E2E38` | 46 46 56 |
| Accent | 射线珊瑚 ray coral | `#FF6363` | 255 99 99 |

### Sampled from the card's sample component

| Token | Value | Use |
| --- | --- | --- |
| `--rc-glow` | `#482334` at the glow core | coral/plum haze behind the window |
| `--rc-glass-top` | `#241D25` | glass header where the glow shows through |
| `--rc-glass-list` | `#19181E` | list area of the glass |
| `--rc-footer` | `#121116` | footer bar |
| `--rc-row-selected` | `#38323C` ≈ `rgba(255,255,255,.10)` on glass | selected row |
| `--rc-divider` | `#362F37` ≈ `rgba(255,255,255,.08)` | inner dividers |
| `--rc-kbd` | `#27262B` | keycap fill |
| Icon tiles | coral `#5F3B3F`, violet `#362549`, blue `#1D3748` | tinted 24px tiles behind icons |

### Derived (not on the card — chosen to fit the palette)

| Token | Hex / value | Use |
| --- | --- | --- |
| `--rc-text` | `#F4F4F6` | primary text |
| `--rc-text-2` | `#A1A1AA` | secondary text, footer actions |
| `--rc-text-3` | `#6E6E78` | type labels, placeholders, hints |
| `--rc-search-placeholder` | `#C9C9CF` | the large search prompt (reads almost white on the card) |
| `--rc-row-hover` | `rgba(255,255,255,.06)` | hovered row |
| `--rc-row-pressed` | `rgba(255,255,255,.14)` | pressed row |
| `--rc-accent-hover` | `#FF7A7A` | hovered coral button |
| `--rc-accent-pressed` | `#E85555` | pressed coral button |
| `--rc-focus` | `0 0 0 2px rgba(255,99,99,.55)` | focus ring on inputs and buttons |
| `--rc-disabled` | `opacity: .4` | disabled controls |
| `--rc-icon-violet` | `#B57CF0` | violet tile glyph |
| `--rc-icon-blue` | `#5EC4F0` | blue tile glyph |
| `--rc-success` | `#59D499` | success |
| `--rc-warning` | `#FFC531` | warning |
| `--rc-danger` | `#F14E5C` | destructive (deeper rose than the coral; always labelled) |

```css
:root {
  --rc-bg: #111113; --rc-glass: #1C1C22; --rc-line: #2E2E38; --rc-accent: #FF6363;
  --rc-glass-a: rgba(28,28,34,.72); --rc-divider: rgba(255,255,255,.08); --rc-highlight: rgba(255,255,255,.08);
  --rc-row-hover: rgba(255,255,255,.06); --rc-row-selected: rgba(255,255,255,.10); --rc-row-pressed: rgba(255,255,255,.14);
  --rc-kbd: #27262B; --rc-footer: #121116;
  --rc-text: #F4F4F6; --rc-text-2: #A1A1AA; --rc-text-3: #6E6E78;
  --rc-accent-hover: #FF7A7A; --rc-accent-pressed: #E85555;
  --rc-success: #59D499; --rc-warning: #FFC531; --rc-danger: #F14E5C;
  --rc-glow: radial-gradient(60% 45% at 50% 32%, rgba(255,99,99,.20), rgba(150,60,120,.10) 45%, transparent 75%);
}
```

`tokens.json` in this folder carries the same values (plus type, spacing, radius, border, shadow and motion).

## Typography

Card spec: **Inter + Geist Mono**, HUD · SHORTCUTS, 清晰工具无衬线 · 键帽标注 (clear tool sans; keycap annotations).

- **UI — Inter** (open, SIL OFL). Stack: `"Inter", "Inter Variable", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`. SF Pro is the macOS reference; do not bundle it.
- **Keycaps, type labels, numerals — Geist Mono** (open, SIL OFL). Stack: `"Geist Mono", "JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace`.
- CJK fallback: append `"Noto Sans SC", "PingFang SC", "Microsoft YaHei"`.
- Bundle Inter and Geist Mono (woff2) when the project allows self-hosted fonts.

| Step | Size / line-height | Weight | Tracking | Family |
| --- | --- | --- | --- | --- |
| Hero | 48 / 1.05 | 600 | -0.03em | Inter |
| Title | 22 / 1.25 | 600 | -0.015em | Inter |
| Search input | 18 / 1.3 | 400 | -0.01em | Inter |
| Row | 14 / 1.4 | 500 | -0.005em | Inter |
| Body | 14 / 1.5 | 400 | 0 | Inter |
| Section label | 12 / 1.3 | 500 | 0 | Inter, `--rc-text-3` |
| Type label / meta | 12 / 1.3 | 400 | +0.02em | Geist Mono |
| Keycap | 11 / 1 | 500 | 0 | Geist Mono |

Numerals: tabular (`font-variant-numeric: tabular-nums`) in counts, times, sizes. Shortcut glyphs: `⌘ ⌥ ⇧ ⌃ ↵ ⇥ ⎋`, one keycap per key.

## Layout: spacing, grid, radius, borders, elevation

- **Spacing:** 4px base; scale 4, 6, 8, 12, 16, 20, 24, 32, 48. Window padding 8px around the list; row padding 10px 12px; row height 44px (compact 36px).
- **Window:** 750px wide is the canonical palette width (min 560, max 860); search header 60px; footer 44px. Centre it in the upper third of the screen.
- **Radius:** window 14px, row 8px, icon tile 6px, input 8px, button 8px, keycap 5px, badge 6px.
- **Borders:** 1px `--rc-line` (`#2E2E38`) around the window and cards; inner dividers `rgba(255,255,255,.08)`; no borders on rows.
- **Glass:** `background: rgba(28,28,34,.72); backdrop-filter: blur(24px) saturate(140%);` always paired with a top inner highlight `inset 0 1px 0 rgba(255,255,255,.08)`. Provide an opaque fallback (`#1C1C22`) when `backdrop-filter` is unsupported.
- **Elevation:** window `0 24px 64px rgba(0,0,0,.55), 0 2px 8px rgba(0,0,0,.35)`; popovers `0 12px 32px rgba(0,0,0,.5)`. Nothing else casts shadows.
- **Ambient glow:** one radial coral-plum gradient behind the main window (`--rc-glow`); never more than one per screen.

## Components

```css
body { background: var(--rc-bg); color: var(--rc-text); font: 14px/1.5 "Inter", system-ui, sans-serif; }
.stage { background: var(--rc-glow), var(--rc-bg); }

/* Glass window */
.glass { background: var(--rc-glass-a); backdrop-filter: blur(24px) saturate(140%); -webkit-backdrop-filter: blur(24px) saturate(140%);
  border: 1px solid var(--rc-line); border-radius: 14px;
  box-shadow: inset 0 1px 0 var(--rc-highlight), 0 24px 64px rgba(0,0,0,.55), 0 2px 8px rgba(0,0,0,.35); }

/* Command bar */
.cmd-input { height: 60px; padding: 0 20px; display: flex; align-items: center; gap: 12px; border-bottom: 1px solid var(--rc-divider); }
.cmd-input input { flex: 1; background: none; border: 0; outline: 0; color: var(--rc-text); font: 18px "Inter", sans-serif; caret-color: var(--rc-accent); }
.cmd-input input::placeholder { color: #C9C9CF; } /* the search prompt reads almost white; other placeholders use --rc-text-3 */

/* List rows */
.row { display: flex; align-items: center; gap: 12px; height: 44px; padding: 0 12px; border-radius: 8px; color: var(--rc-text); }
.row:hover { background: var(--rc-row-hover); }
.row[aria-selected="true"] { background: var(--rc-row-selected); box-shadow: inset 0 1px 0 rgba(255,255,255,.06); }
.row .meta { margin-left: auto; font: 12px "Geist Mono", ui-monospace, monospace; color: var(--rc-text-3); }
.tile { width: 26px; height: 26px; border-radius: 6px; display: grid; place-items: center; font-size: 13px; }
.tile.coral  { background: rgba(255,99,99,.22);  color: #FFB15C; }
.tile.violet { background: rgba(153,102,255,.20); color: #B57CF0; }
.tile.blue   { background: rgba(64,170,230,.18);  color: #5EC4F0; }

/* Footer with keycaps */
.footer { height: 44px; padding: 0 16px; display: flex; align-items: center; gap: 10px; border-top: 1px solid var(--rc-divider);
  background: rgba(17,17,22,.6); color: var(--rc-text-2); font-size: 13px; border-radius: 0 0 14px 14px; }
.kbd { min-width: 22px; height: 22px; padding: 0 6px; display: inline-grid; place-items: center; border-radius: 5px;
  background: var(--rc-kbd); border: 1px solid rgba(255,255,255,.06); font: 500 11px "Geist Mono", monospace; color: var(--rc-text); }

/* Buttons */
.btn { height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--rc-line); background: rgba(255,255,255,.04);
  color: var(--rc-text); font: 500 13px "Inter", sans-serif; display: inline-flex; align-items: center; gap: 8px; }
.btn:hover { background: rgba(255,255,255,.08); }
.btn:active { background: var(--rc-row-pressed); }
.btn.primary { background: var(--rc-accent); border-color: transparent; color: #1A0B0B; }
.btn.primary:hover { background: var(--rc-accent-hover); }
.btn:focus-visible, .field:focus { outline: none; box-shadow: 0 0 0 2px rgba(255,99,99,.55); }
.btn:disabled { opacity: .4; pointer-events: none; }

/* Input */
.field { height: 34px; padding: 0 10px; border-radius: 8px; background: rgba(255,255,255,.04); border: 1px solid var(--rc-line); color: var(--rc-text); }
```

- **Buttons:** ghost glass by default; one coral primary per view; every button shows its shortcut as a trailing keycap when it has one (`Save ⌘S`).
- **Inputs:** translucent fill, 1px `#2E2E38`, coral caret and coral focus ring; hotkey recorders show keycaps inside the field.
- **Toggles:** 32×18 track `rgba(255,255,255,.12)`; on = coral track, white knob.
- **Cards:** `.glass` with 16–20px padding; header 13px section label in `--rc-text-3`.
- **Lists:** grouped by a small section label ("Suggestions", "Commands"); rows have tile, title, optional subtitle in `--rc-text-3`, type label in mono on the right. Arrow keys move the 10% selection; Enter runs; ⌘K opens actions.
- **Tabs:** segmented control inside a 32px glass track; active segment `rgba(255,255,255,.10)` with white text.
- **Badges:** 20px tall, 6px radius, tinted fill at 16–22% of a hue with the hue's light text (coral, violet, blue, green).
- **Dialogs / action panel:** a smaller `.glass` popover anchored bottom-right of the window, list of actions with keycaps; scrim not needed, the window dims to 60%.
- **Command bar:** the signature component (see example); footer left shows the product name in coral, right shows `Open ↵` and `Actions ⌘K`.
- **Data display:** compact tables inside glass, mono numerals, 1px divider rows, sparkline in coral at 1.5px.
- **Empty state:** centred 32px muted glyph, one line in `--rc-text-2`, a hint line with keycaps (`Press ⌘N to create`).

## Motion

Fast and quiet. Window open: 160ms `cubic-bezier(.2,.8,.2,1)` scale .98→1 + fade. Selection moves instantly (no slide). Hover fades 80ms. Action panel: 120ms fade+translateY(4px). The glow is static (optional 8–12s slow drift). Respect `prefers-reduced-motion` by dropping scale and drift.

## Iconography

Rounded monoline icons, 1.5px stroke at 16px, inside 26px tinted tiles for list rows; plain `--rc-text-2` icons elsewhere. Keycap glyphs for shortcuts. Colour comes from tiles, not from icon strokes elsewhere.

## Do / Don't

- Do: keep the canvas near-black and let one coral glow sit behind the main window.
- Do: give every glass surface blur + 1px top highlight + 1px `#2E2E38` border.
- Do: make keyboard paths visible — keycaps in the footer, on buttons and in menus.
- Don't: use coral for large fills, body text or multiple simultaneous highlights.
- Don't: stack glass on glass more than two levels deep; don't put glass on a flat background without the glow (it reads as grey).
- Don't: use heavy borders on rows or zebra striping — selection is the 10% bar.

## Light and dark

Dark is the native mode. A light variant (derived) keeps the structure: background `#F4F4F6`, glass `rgba(255,255,255,.72)` with blur, border `#E2E2E8`, text `#16161A` / `#5C5C66` / `#8E8E99`, selection `rgba(0,0,0,.06)`, coral glow at half opacity, accent unchanged. Ship dark first; switch with `prefers-color-scheme`.

## Quick prompt (复刻指令, verbatim from the card)

> Raycast 效率毛玻璃风：深炭底 #111113 垫珊瑚红微光，主浮窗用暗色半透玻璃 backdrop-blur + 1px 顶内高光，列表聚焦行提亮配底部快捷键条。

## Self-review checklist

- [ ] Canvas `#111113` with exactly one coral-plum glow behind the main window.
- [ ] Glass surfaces: blur, `#1C1C22`-based translucency, 1px `#2E2E38` border, 1px top inner highlight; opaque fallback present.
- [ ] Selected row = 10% white bar; hover fainter (6%); no row borders.
- [ ] Coral `#FF6363` limited to caret, primary button, product name in the footer and focus ring.
- [ ] Footer shows shortcuts as Geist-Mono keycaps; buttons with shortcuts show their keycap.
- [ ] Inter for UI, monospace for type labels/keycaps/numerals; tabular numerals.
- [ ] Radii: window 14, rows 8, tiles 6, keycaps 5.
- [ ] Full keyboard operation (arrows, Enter, Esc, ⌘K); visible focus ring.
- [ ] No brand logos, extension names or copy from the reference company.

## Files in this Skill

- `preview.webp` — the reference card (palette, type, the sample command palette). View it as an image before designing and compare your result with it.
- `tokens.json` — machine-readable tokens; `palette` holds the four card values, `color` marks each value `card`, `sampled` or `derived`.
- `example.html` — one self-contained offline page: the card's command palette (search, three result rows with tiles, keycap footer) plus a small settings screen with nav, extensions table, form, buttons and an empty state. Open it directly in a browser; no network needed.
