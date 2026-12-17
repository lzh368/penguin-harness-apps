# Q&A Desk

[中文](README.zh.md)

Open **Q&A Desk** in your Agent’s App Center. You can read the built-in documentation without a model. Questions and follow-ups require a configured chat model.

## Look up a guide

Open **Help library** and choose a topic or enter keywords separated by spaces. Search matches titles, keywords and instructions. Expand a result to read the steps. **Open source** takes you to the corresponding lines of the versioned documentation. Switch between English and Chinese to read the translated instructions. **Questions** and **Help library** keep separate search filters. Press `/` outside a text field to focus the current search box.

Choose a **Common question** to open its guide. **Ask a follow-up** puts the title in a new question or reopens your existing draft. You can also expand a **Related guide** while typing. Searches, guide views and drafts do not start model sessions. If the library fails to load, retry loading the guides independently of any question.

## Submit and follow up

Review your text, then select **Submit question** or press Ctrl or ⌘ with Enter. If you close the dialog, **Continue draft** restores your text on the same page. Save unsent text before leaving or reloading the page. If an answer fails, **Retry** resends the most recent question in its original conversation. Send a follow-up to add new information.

Under **Questions**, filter by status, search questions and replies, pin a thread or save a plain-text transcript. The transcript contains visible questions, completed answers, dates and source URLs. It excludes session identifiers and unfinished streaming text.

Each thread uses its own PenguinHarness session with `deny-all` approvals. Older hosts that do not confirm the mode cannot submit questions. The app selects matching notes adapted from the linked revision of the official documentation. The model cannot call tools or fetch live pages in this mode. It may be unable to verify a question outside those notes. Check the links before relying on an answer. Questions are sent to the configured model. Avoid pasting secrets.

This optional workbench adapts [PenguinHarness Support](https://github.com/Prism-Shadow/penguin-harness/tree/78311ef72db2a5905256e9fa4c97485bcae50faf/plugins/penguin-support) under Apache 2.0. It adds a bilingual reading view, source lists, pins and text export. It uses its own workbench ID and history. Installing it leaves existing Support conversations in Support.
