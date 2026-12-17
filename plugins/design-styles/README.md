# Design Style Library

[中文](README.zh.md)

A gallery of ten UI design styles, each one a Skill an Agent can follow when it builds an interface. Pick an Agent of the Project, choose styles, and install them on it, update them, or remove them again.

| Style | Skill |
| --- | --- |
| Linear · Precision dark (精密暗黑派) | `ui-style-linear` |
| Vercel · Pure monochrome (极致黑白派) | `ui-style-vercel` |
| Stripe · Financial precision (金融精密派) | `ui-style-stripe` |
| Notion · Warm document (温润文档派) | `ui-style-notion` |
| Apple · Luminous space (光感留白派) | `ui-style-apple` |
| Teenage Engineering · Industrial hardware (工业硬件派) | `ui-style-teenage-engineering` |
| Raycast · Productive glass (效率毛玻璃派) | `ui-style-raycast` |
| Nothing · Dot-matrix mechanical (点阵机械派) | `ui-style-nothing` |
| Arc · Expressive colour (情绪色彩派) | `ui-style-arc` |
| Swiss & Braun · Functionalist minimal (功能主义极简) | `ui-style-swiss-braun` |

Each Skill holds:

- `SKILL.md`: when to use the style, its principles, tokens with roles and derived states, typography with open-font fallbacks, spacing, components with CSS rules, motion, do and don't, light and dark handling, a quick prompt and a review checklist.
- `tokens.json`: palette, type, spacing, radius, border, shadow and motion.
- `preview.webp`: the style's reference card, also shown in the gallery.
- `example.html`: one self-contained page that demonstrates the style offline.

## Use

1. Install the plugin and add **Design Style Library** to an Agent from the plugin library, then open it in the App Center.
2. Choose a style's install button, or tick several and choose **Install selected**. The dialog lists every Agent of the Project with its state of those styles; pick one, read what will happen, and confirm. Nothing is chosen in advance, and Cancel changes nothing.
3. To remove a style, choose its uninstall button: the dialog lists only the Agents that hold a copy this app made.
4. Copy the style's startup prompt, shown after an install and in the style's detail view, and send it in a new Session of that Agent. Open a card to read the full reference card, open the example page, and see which Agents have the style.

The Agent reads its Skills when a model context starts, so an installed style takes effect from the Agent's next new Session.

## How installing works

The app copies the Skill folder into the target Agent's `agent_state/skills/<name>/`, where PenguinHarness reads an Agent's Skills from. It uses no other host interface.

- Every copy carries `.design-styles.json`, which names this package and the SHA-256 of each file. The gallery shows a style as installed, as having an update, or as edited on that Agent.
- A Skill of the same name that this app did not install is never replaced silently, and neither is a copy whose files were edited. The app asks first.
- Uninstall removes only a copy the app made. A same-name Skill from elsewhere stays.

PenguinHarness installs a workbench from a plugin as text files. The repository's `npm run build:desks` therefore writes the Skills from `skills/` beside the workbench in `workbenches/design-styles/styles/`, each binary file as base64 text, and the app decodes them when it copies a Skill.

## Credits

The styles are inspired by the public design languages of Linear, Vercel, Stripe, Notion, Apple, Teenage Engineering, Raycast, Nothing, Arc (The Browser Company), and the Swiss International Style with Braun's industrial design. They are not affiliated with or endorsed by these companies. All trademarks belong to their owners. The Skills tell the Agent never to copy a brand's logo, wordmark, product names, illustrations or copy, and to name proprietary typefaces only as references while using open alternatives. The reference cards were provided by the project owner.

## License

Apache-2.0
