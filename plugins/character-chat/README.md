# AI Character Chat

[中文版](README.zh.md)

Talk with characters that have a face, a place and a memory.

## Try a story

Choose one of the four original characters, then select **Prologue** on the stage. Each short, scripted story has two decisions and four endings. You can play without a chat model.

- **Sunny** catches a paper plane she folded a year ago. Open her letter or send it sailing to a new reader.
- **Pip** needs an address for a letter with a wet round mark. Check the collection book or follow the prints outside.
- **Ren** finds half a fern on page seventeen. Look under a stone bookend or hold a calendar to the light.
- **Mugi** has enough water for one last pot. Choose between toasted rice and orange peel while the rain falls.

Tap the line to reveal it or advance. The left and right arrows move between lines. Press 1 or 2 to choose. Open **Journal** and select an earlier line to take another path. At an ending, select **Replay** to restart. You can reopen any ending you have reached from the journal. The browser saves the numbers of discovered endings for this workbench.

**Continue with AI** offers a draft based on your ending. Edit it or return to the story. Only **Send to AI** adds it to your character’s conversation and requests a real model reply. The play itself stays out of the chat history and memory book. Your existing unsent draft stays in place.

## Hear the characters

Click **Enable voice** above the dialogue or in the prologue. This plays the current character line and automatically reads each new scripted line or completed AI reply. Choose **Replay line** to hear the current clip again. Stop playback with the square button. Advancing, jumping back, switching characters or hiding the workbench stops the sound and cancels outstanding requests.

**Audio** adjusts volume and playback speed and offers an optional chime for new AI replies. This browser remembers those preferences per workbench. Automatic voice playback starts off on each page load.

All speech uses the TTS model selected in the current PenguinHarness Project’s model settings. If the model is missing, select a speech model there, check that the multimodal tools plugin is enabled, then click **Retry**. You can read the story without speech. The character line goes to the Project’s model only when voice is enabled or you explicitly request a saved reply. Voice requests exclude drafts, choices and partial replies. The current clip is kept in memory for replay.

## What it does

Open **Characters** beside an Agent’s chat or choose **AI Character Chat** in the App Center. Choose a portrait to open a visual novel scene. The stage shows the current speaker and their latest line. Tap the greeting or **Show full line** to skip the opening animation. The scene follows the time of day and respects your device’s reduced motion setting.

Choose a suggested topic to start talking, or type your own line. Sending a suggested reply keeps the text you were typing. Each character’s unsent draft stays in the open tab while you switch between portraits.

Open **Conversation** to scroll through the whole exchange, even while a reply arrives. Select **Scene** or press Escape to go back. On a phone, open **Characters** to switch portraits.

Use the speaker beside a character’s reply to hear that reply with the Project’s speech model. You can pause it, stop it or choose another reply.

Sunny watches the clouds from a rooftop weather station. Pip, a penguin postmaster, collects good news for tomorrow’s mail. Ren keeps riddles in the books at his night desk. Mugi brews tea for visitors on the mountain road.

Each character keeps a **memory book**: what it has learned about you, one line at a time. You can read it, remove a line, or clear it. A friendship meter grows with the days you talk, not with how much you type, and a character speaks to a friend differently than to someone it just met.

The card editor lets you change a character’s name, voice, setting and opening line. You can also describe a new character to the Agent or write their card yourself. New original cards use the illustrated penguin. Download a `.card.md` file to share a character with another Agent.

The `character-chat` Skill lets the Agent speak as a character in the ordinary chat too, where it still does real work with its tools and tells you about it in the character's voice.

## Get started

Use a host with [persistent app data](https://github.com/Prism-Shadow/penguin-harness/pull/1579) and [talk-only workbench Sessions](https://github.com/Prism-Shadow/penguin-harness/pull/1588) before opening character conversations. The Agent needs a working chat model for live replies.

1. In the plugin marketplace, install **AI Character Chat** from the GitHub channel, then add it to the Agent where you want to use it.
2. Open the **Characters** tab, or the tile in the App Center.
3. Choose a character and open **Prologue**, type a message or pick an opening topic.

## Your data

Characters and their memory books are files in the Agent's own folder (`app/data/<agent-id>.characters/characters/`). On first open, the workbench copies cards and memories from an earlier development build’s `.files` folder and keeps its originals. When you chat, PenguinHarness sends the character context and messages to the model configured for that Agent. Anyone who can open the Agent can read them. Download a card from the editor to share it. Back up the Agent’s app data to keep its memory books.

Characters are played by an AI and say so when asked. They are friends, not partners: no romance by design. They are for company and fun, not advice. A character's conversation runs in a Session that only talks: every tool call in it is denied, so neither a line nor an imported card can make it run anything.

## Make it yours

Ask the Agent in the ordinary chat: "Write a character card for a retired lighthouse keeper who answers everything with a sea story." It writes the file and the character appears in the roster.

## Licence

Apache-2.0. The four original portraits and their backgrounds ship with the plugin. The page animates the eyes, mouth and breathing locally.
