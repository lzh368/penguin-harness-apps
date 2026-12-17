---
name: ui-style-notion
description: Build UI in the warm document style inspired by Notion's public design language — pure white page, warm-stone #F7F6F3 blocks, faint #E9E9E6 dividers instead of hard borders, warm ink #37352F text, Inter body with a Newsreader serif for page titles, one roomy reading column built from blocks, and a cobalt #2383E2 accent. Use when the user asks for a Notion-like, document-first, calm writing, wiki, knowledge-base, notes or docs-editor interface.
short_description: Warm document UI — white page, warm-stone blocks, ink text, serif titles, zero chrome.
short_description_zh: 温润文档派：纯白纸面、暖灰块、暖墨文字、衬线标题、隐去工具外壳。
version: 2026.12.10.1
---

# Warm Document — a Notion-inspired UI style

温润文档派 · 文档感 · 温润暖灰 — 「隐去工具外壳，用纸感暖灰与舒适留白让内容成为主角。」
(Hide the tool's shell; let paper-like warm greys and comfortable white space make the content the star.)

**Brand rule.** This style is inspired by the public design language of Notion. Never copy Notion's logo, wordmark, product names, illustrations (including its hand-drawn character art) or marketing copy into the user's product, and never present the result as Notion's product or as affiliated with it. Trademarks belong to their owners. Inter and Newsreader are open fonts (SIL OFL) and may be bundled.

## When to use

- Document editors, wikis, knowledge bases, notes, meeting docs, specs and handbooks, lightweight project databases, help centres, personal productivity tools.
- Interfaces where the user's writing is the product and the UI should recede.
- Not for: data-dense trading or monitoring dashboards, dark developer consoles, or loud consumer marketing.

## Design language

Essence: zero chrome. The page is white paper; the interface is quiet warm grey; the content is warm ink. Modules are separated by soft blocks of colour and white space, not by boxes. Everything is a block in a single, comfortable reading column, and controls appear on hover rather than shouting all the time.

The card's three principles:

1. **暖墨色阶 · #37352F 非纯黑** — Warm ink scale: text is `#37352F`, never pure black; greys are warm.
2. **弱化边框 · 色块区分模块** — Weakened borders: separate modules with tinted blocks, not hard lines.
3. **单栏呼吸 · 书页级行宽留白** — Single breathing column: book-page line length and generous margins.

Card keywords: `INTER + SERIF` · `WARM STONE` · `BLOCK FLOW` · `ZERO CHROME` · `DOC-FIRST`.

## Tokens

### Palette (transcribed from the reference card)

| Role | Name | Hex | RGB |
| --- | --- | --- | --- |
| Background | 纯净纸白 Pure paper white | `#FFFFFF` | 255 255 255 |
| Card | 温润暖灰 Warm stone | `#F7F6F3` | 247 246 243 |
| Border | 纸纹淡线 Paper-grain line | `#E9E9E6` | 233 233 230 |
| Accent | 笔记钴蓝 Notebook cobalt | `#2383E2` | 35 131 226 |
| Text (named on the card) | 暖墨 Warm ink | `#37352F` | 55 53 47 |

### Derived values (not on the card — chosen to fit it)

| Token | Value | Use |
| --- | --- | --- |
| `--text-2` | `#787774` | Secondary text, breadcrumbs, property labels |
| `--text-3` | `#9B9A97` | Placeholders, timestamps, icons at rest |
| `--text-disabled` | `#C3C2BF` | Disabled text, completed-and-struck items use `--text-3` |
| `--hover` | `rgba(55,53,47,0.06)` | Hover fill on rows, menu items, ghost buttons |
| `--pressed` | `rgba(55,53,47,0.12)` | Pressed fill |
| `--sidebar` | `#F7F6F3` | Sidebar background (same warm stone) |
| `--header-tint` | `#FBFBFA` | Card header strip, table header (sampled `#FAFAF8`) |
| `--accent-hover` | `#0077D4` | Blue button hover |
| `--accent-pressed` | `#005BAB` | Blue button active |
| `--accent-soft` | `rgba(35,131,226,0.10)` | Slash-command chip, selected item (≈ `#E9F3FC`) |
| `--selection` | `rgba(35,131,226,0.28)` | Text and block selection |
| `--focus-ring` | `0 0 0 1px rgba(35,131,226,0.57) inset, 0 0 0 2px rgba(35,131,226,0.35)` | Keyboard focus |
| `--code-text` / `--code-bg` | `#EB5757` / `rgba(135,131,120,0.15)` | Inline code (the card renders hex values this way) |
| `--success` / bg | `#448361` / `#EDF3EC` | Done, published |
| `--warning` / bg | `#CB912F` / `#FBF3DB` | In review, due soon |
| `--danger` / bg | `#D44C47` / `#FDEBEC` | Blocked, destructive |
| Tag colours | gray `#787774/#F1F1EF` · brown `#9F6B53/#F4EEEE` · orange `#D9730D/#FAEBDD` · blue `#337EA9/#E7F3F8` · purple `#9065B0/#F6F3F9` · pink `#C14C8A/#FAF1F5` | Database select tags (text / background) |
| `--shadow-card` | `0 1px 2px rgba(15,15,15,0.04), 0 8px 24px rgba(15,15,15,0.06)` | Embedded cards, the slash-input |
| `--shadow-pop` | `0 0 0 1px rgba(15,15,15,0.05), 0 3px 6px rgba(15,15,15,0.10), 0 9px 24px rgba(15,15,15,0.20)` | Menus, popovers, dialogs |

All values ship in [`tokens.json`](tokens.json). As CSS variables:

```css
:root {
  color-scheme: light;
  --bg: #ffffff;
  --block: #f7f6f3;
  --border: #e9e9e6;
  --accent: #2383e2;
  --accent-hover: #0077d4;
  --accent-pressed: #005bab;
  --accent-soft: rgba(35, 131, 226, 0.1);
  --text-1: #37352f;
  --text-2: #787774;
  --text-3: #9b9a97;
  --text-disabled: #c3c2bf;
  --hover: rgba(55, 53, 47, 0.06);
  --pressed: rgba(55, 53, 47, 0.12);
  --header-tint: #fbfbfa;
  --code-text: #eb5757;
  --code-bg: rgba(135, 131, 120, 0.15);
  --success: #448361; --success-bg: #edf3ec;
  --warning: #cb912f; --warning-bg: #fbf3db;
  --danger: #d44c47;  --danger-bg: #fdebec;
  --focus-ring: 0 0 0 1px rgba(35, 131, 226, 0.57) inset, 0 0 0 2px rgba(35, 131, 226, 0.35);
  --shadow-card: 0 1px 2px rgba(15, 15, 15, 0.04), 0 8px 24px rgba(15, 15, 15, 0.06);
  --shadow-pop: 0 0 0 1px rgba(15, 15, 15, 0.05), 0 3px 6px rgba(15, 15, 15, 0.1), 0 9px 24px rgba(15, 15, 15, 0.2);
  --font-sans: "Inter", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --font-serif: "Newsreader", "Source Serif 4", Charter, "Iowan Old Style", Georgia, "Times New Roman", serif;
  --font-mono: "JetBrains Mono", "SFMono-Regular", Menlo, Consolas, monospace;
}
```

## Typography

Card spec: **Inter + Newsreader** · 人文衬线标题 · 舒适阅读正文 (humanist serif headings, comfortable reading body) · `SERIF + SANS`.

- Families: Inter for UI and body; Newsreader (a humanist text serif) for page titles and, optionally, H1 inside documents; a mono for inline code and slash-command chips. All open — bundle Inter and Newsreader WOFF2 where allowed.
- Body: 16px / 1.5 (24px) in `--text-1`; the reading column is 708–720px wide (about 70–80 characters).
- Page title: Newsreader 40px / 1.2, weight 600, tracking −0.01em. Document H1 30px, H2 24px, H3 20px (sans 600, or serif for a bookish tone), 1.3 line-height, with 2em top margin and 4px bottom margin.
- UI text: 14px / 20px for sidebar, menus and properties; 12px / 16px for meta and captions in `--text-3`.
- Weights: 400 body, 500 UI labels and the current breadcrumb item, 600 headings. Avoid 700 outside titles.
- Numerals: proportional in prose; `tabular-nums` in database tables and dates.
- Inline code: mono 85% size, `--code-text` on `--code-bg`, radius 4px, padding 0.2em 0.4em.

## Spacing, grid, radius, borders, elevation

- 4px base; common steps 2, 4, 8, 12, 16, 24, 32, 48, 96. Blocks stack with 2–4px between lines and 1em before headings.
- Layout: sidebar 240px on `--block`; a 44px top bar on white; the page column centred, max 720px, with 96px side padding at wide widths (`padding: 0 max(24px, calc((100% - 720px) / 2))`). Full-width mode stretches databases only.
- Radius: 3–4px for blocks, checkboxes, hover highlights and tags · 6px buttons and inputs · 8px callouts and menus · 12px embedded cards and dialogs.
- Borders: minimal. Use `1px solid var(--border)` only for dividers (header strip, table rows) and input outlines; group content with a `--block` fill instead of a box. Never use dark or 2px borders.
- Elevation: the page is flat. Embedded cards may carry the very soft `--shadow-card`; menus and dialogs use `--shadow-pop`. Nothing else floats.

## Components

**Buttons** — height 32px (28px in toolbars), padding 0 12px, radius 6px, 14px / 500.
- Primary (blue): `background: var(--accent); color: #fff;` hover `--accent-hover`, active `--accent-pressed`. Used sparingly — Share, Publish, Create.
- Secondary: `background: #fff; color: var(--text-1); border: 1px solid var(--border);` hover `background: var(--hover)`.
- Ghost (the default in this style): transparent, `color: var(--text-2)`, hover `background: var(--hover); color: var(--text-1)`. Toolbar and "Edited 2m ago" actions are ghost.
- Danger: ghost or secondary with `color: var(--danger)`; destructive confirm solid `--danger`.
- Disabled: `color: var(--text-disabled); background: transparent; cursor: default`.
- Focus: `box-shadow: var(--focus-ring)` on `:focus-visible`.

**Inputs** — height 34–36px, `background: #fff` (or `rgba(242,241,238,0.6)` for an in-page field), `border: 1px solid var(--border)`, radius 6px, padding 0 10px, placeholder `--text-3`; focus uses the focus ring. Labels 12px / 500 `--text-2`. Inline page editing has no visible field at all — just a placeholder ("Type '/' for commands") on the empty block.

**Slash-command input** (sample component) — white, radius 8px, `1px solid var(--border)`, `--shadow-card`, height 48px; placeholder "Type / for blocks" in `--text-2` with the `/` in `--text-1`; a mono `/callout` chip on the right in `--accent` on `--accent-soft`, radius 4px.

**Callout** — `background: var(--block)`, radius 8px, padding 16px 20px, a 20px icon (outline info glyph or an emoji the user chooses) and 16px text in `--text-1`. No border.

**To-do** — 16px checkbox, radius 3px, `1.5px solid #C3C2BF` unchecked; checked fills `--accent` with a white check; the completed text turns `--text-3` with a line-through.

**Cards / embedded blocks** — white, `1px solid var(--border)`, radius 12px, `--shadow-card`; a 44px header strip on `--header-tint` with a bottom hairline holding a breadcrumb ("Workspace / Design Spec", current item `--text-1` / 500) and a right-aligned "Edited 2m ago" in `--text-2`.

**Sidebar** — `--block` background; 28–30px rows, radius 4px, 14px / 500 `--text-2`, icon 18px; hover `--hover`; current page `rgba(55,53,47,0.08)` and `--text-1`. Section labels 12px / 500 `--text-3`.

**Database table** — header 14px / 400 `--text-2` with a property-type icon, rows 34–36px, `1px solid var(--border)` row and column lines (lighter than any other border), no outer box; select-type values are tags (radius 3px, 12–14px, text/background pairs from the tag colours).

**Tabs / views** — view tabs 14px / 500 `--text-2`, active `--text-1` with a 2px `--text-1` underline.

**Menus and dialogs** — white, radius 8px (dialogs 12px), `--shadow-pop`, 6px padding; items 28–32px, 14px, hover `--hover`, a 20px icon column and a right-aligned shortcut in `--text-3`. Scrim `rgba(15,15,15,0.6)`.

**Empty states** — plain text in the column: an 18px outline icon or emoji, a 16px / 500 line in `--text-2`, a ghost "+ New page" button. No illustrations unless the product has its own.

**Data display** — numbers in 14px tabular `--text-1`; progress bars 4px tall on `--border` with `--accent` fill; charts thin lines in `--accent` with `--text-3` axes; prefer simple lists and tables over charts.

## Motion

- Gentle and minimal: 100–150ms background fades on hover, 150–200ms menu entrance (opacity + scale 0.98 → 1), `ease` or `cubic-bezier(0.2, 0, 0, 1)`.
- Block handles (`⋮⋮`, `+`) fade in on row hover within 100ms.
- No decorative animation. Honour `prefers-reduced-motion` by removing scale.

## Iconography

18–20px outline icons with a 1.5px stroke in `--text-2` (`--text-3` at rest in the sidebar); page icons may be emoji chosen by the user. Use an open set (Lucide, Tabler); never reproduce the brand's logo, its cube mark or its illustrations.

## Do / Don't

- Do keep the page pure white, blocks `#F7F6F3`, dividers `#E9E9E6`, text `#37352F`.
- Do centre one ~720px reading column and let white space do the separating.
- Do use Newsreader (or an open humanist serif) for page titles and Inter for everything else.
- Do hide controls until hover and default to ghost buttons.
- Don't use pure black text or cool blue-grey neutrals.
- Don't box every section with borders; use a tinted block or white space.
- Don't use the blue accent for anything except primary actions, links, checked states, selection and focus.
- Don't add heavy shadows, gradients or saturated backgrounds behind text.
- Don't copy the brand's logo, illustrations, template names or copy.

## Dark and light

Light is the reference. For a dark mode: page `#191919`, block `#252525`, sidebar `#202020`, divider `rgba(255,255,255,0.094)`, text `rgba(255,255,255,0.81)` / `#9B9B9B` / `#7F7F7F`, hover `rgba(255,255,255,0.055)`, accent stays `#2383E2`, inline code `#FF7369` on `rgba(135,131,120,0.15)`, menus `#252525` with `0 0 0 1px rgba(255,255,255,0.094), 0 9px 24px rgba(0,0,0,0.4)`. Mark the dark palette as derived.

## Quick prompt (复刻指令, verbatim from the card)

> Notion 文档极简风：纯白底 #FFFFFF、提示块用温润暖灰 #F7F6F3，文字用暖墨黑 #37352F；弱化硬边框，以宽松单栏留白与块级排版呈现。

English gloss: Notion-style document minimalism — pure white #FFFFFF base, callout blocks in warm stone #F7F6F3, text in warm ink #37352F; soften hard borders and present content in a roomy single column with block-level layout.

## Self-review checklist

- [ ] Page `#FFFFFF`, blocks and sidebar `#F7F6F3`, dividers `#E9E9E6`, text `#37352F` (never `#000`).
- [ ] One centred reading column ≤ 720px; body 16px / 1.5.
- [ ] Page title in Newsreader (or an open serif fallback); UI in Inter.
- [ ] Modules separated by tinted blocks and white space; borders only for dividers and inputs.
- [ ] Blue `#2383E2` only on primary buttons, links, checkboxes, selection and focus.
- [ ] Ghost buttons by default; hover fills `rgba(55,53,47,0.06)`; focus ring visible.
- [ ] Menus and dialogs use the soft layered popover shadow; the page itself is flat.
- [ ] Database tags use paired text/background tag colours with readable contrast.
- [ ] No brand logo, illustrations, template names or copied copy.

## Files in this Skill

- `preview.webp` — the reference card (palette, typography, sample component, prompt). View it with an image-capable file reader, or open it in a browser.
- `example.html` — a self-contained offline page applying the style: a warm sidebar, the card's document block with callout, to-dos and slash input, a database table, a property form, a slash-command menu, button states and an empty state. Open it directly in a browser; it loads no network resources.
- `tokens.json` — every token above, machine-readable; derived values carry `"source": "derived"`.
