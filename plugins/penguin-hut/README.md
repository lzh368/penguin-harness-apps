# Penguin Hut

A little illustrated home for a round penguin. The penguin looks out of the window, reads, plays, eats a snack, stretches, naps and sleeps on its own. You can pat its head, hand it a snack, switch the lamp and curtains, ask it to keep you company while you read or work, leave it a note, talk to it, play a card game together, collect keepsakes, and save a photo of the moment.

Only the chat calls a model, and only when you send a message. Everything else — the idle behaviour, the needs, the companion timer and the card game — runs on local rules in the page.

## What it does

- **Two rooms.** A bedroom that doubles as a study, and a living room. Each has its own lamp and curtains, and the scene follows the local time of day: day, dusk or night.
- **Its own habits.** Idle behaviour is chosen by time of day and by its needs, weighted so it does not repeat one action; it logs a small line only now and then.
- **Furniture.** Point click at the desk, the bookshelf, the window, the bed, the sofa, the television, the table or the door and the penguin reacts the way that thing deserves.
- **Companion.** Ask it to read with you or work alongside you for 15, 25 or 45 minutes. The timer runs on absolute time: it survives pausing, switching rooms and reloading the page, and it never calls a model.
- **Notes.** Up to ten notes of 200 characters. They reach the next chat only when you send a message, and the prompt says not to invent anything beyond them.
- **Journal.** Real events grouped by day — pats, snacks, games, company sessions, notes and chats — with repeated events merged into a count.
- **A card game.** Twelve cards, six pairs, played on a table in the room. Keyboard play, a move and time counter, a win line in the journal, and the round is kept across reloads.
- **Keepsakes.** Six cards, each unlocked by something that really happened, each issued once, with its real date and a line about the event.
- **Photo.** Re-composes the current room, lamp light and penguin into a 1536×1024 PNG with an optional name, date and activity plate, and saves it to the browser's download folder.

## Get started

1. Install the plugin from the marketplace, then add **Penguin Hut** to an Agent.
2. Open the **Penguin Hut** tab, or its tile in the App Center.
3. The Agent needs a working chat model for the chat; the hut itself works without one.

## Your data

The hut's state is the workbench's own `state.json`, written by the server: the nickname and hut name, the room and props, three needs, the activity log, chats, notes, the journal, the companion session, the game and the keepsakes. The page never writes that file by hand; the server accepts whole documents and rejects one that would overwrite a newer collection.

Clearing the workbench's state erases all of it, and there is no history to restore it from. Notes, chats and the journal stay in that Agent's folder; anyone who can open the Agent can read them. When you send a chat message, PenguinHarness sends the hut name, nickname, current scene, the last few journal lines, the last few successful replies and your notes to the model configured for that Agent.

The hut is company and play, not advice. Its penguin is a character; it does not act on the world and it cannot run anything.

## Limits

- No sound.
- One sprite sheet with six poses: no frame-by-frame animation.
- The photo is "right now": no earlier moment, no other background, fixed 1536×1024.
- A browser decides where downloads go, and the page cannot read that path.
- Narrow phone screens are cramped: the room is a fixed 3:2 picture.
- The chat context is short — the last four successful replies and six journal summaries.
- Time away from the page is estimated in five-minute steps; it is a guess, marked as one, and is not written to the journal.

## Licence and credits

Apache-2.0. The room backgrounds and the penguin sprite sheet in `ui/assets/` were generated with an AI image model for this project and ship with the plugin under the same license; no external icon font, audio or video is loaded, and the page uses the system font stack.

The mechanics of conditional acceptance, cooldowns, need balance and user-interaction priority were inspired by [suika1984/dsh-fishhome](https://github.com/suika1984/dsh-fishhome) (MIT). No code or illustration from that project is used.

[中文](README.zh.md)
