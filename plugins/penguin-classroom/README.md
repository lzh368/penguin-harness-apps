# Penguin Classroom

[中文版](README.zh.md)

Add the workbench to an Agent and open **Penguin Classroom** in App Center. Start the tide lesson to try three short lessons, a tide gauge you can adjust and six questions. This course and its quiz run without a model.

## Bring your own material

- **File** accepts a PDF with selectable text up to 20 MiB, or UTF-8 Markdown or TXT up to 2 MiB. For scans, extract the text first.
- **Link** accepts public HTTPS pages and PDFs, including arXiv links. The browser must be able to read the response without credentials or a proxy. If a site blocks the request, download the paper and choose File.
- **Topic** takes a question or subject up to 800 characters. Topic lessons need a configured chat model.

For a file or link, turn on **Local reading** to generate exercises from the text in your browser without contacting the model. A linked document still needs to be downloaded. Local courses hide the tutor form.

For an AI course, select **Create course** with local reading off. The browser extracts text locally and sends up to 30 passages of 800 characters each, or your topic, to the Agent’s model in a tool-disabled session. The course may cover only a selection of the source. For document-based lessons the app checks each quotation against the supplied text. Check the explanation against the original before relying on it. If generation is unavailable or the quotations do not match, suitable documents open as local reading exercises instead.

## Take a class

In document lessons, **Find the evidence** asks you to identify the sentence quoted in class. A missed choice reveals a clue. Find the sentence to see the quotation highlighted in context. A missed quiz question also opens the source. Revisit any of these lessons from the evidence list on the completion screen. Evidence progress is saved separately from XP. One-sentence passages and ambiguous quotations skip the game.

Expand the example, check the source or ask the tutor about the lesson. A question sends this lesson's title, explanation, example and evidence with your question to the model. It excludes your scores, quizzes and previous questions. Stopping the wait leaves the question editable. A request already sent to the model may keep running in the Agent's session.

Choose an option and check your answer. On a keyboard, press a number key to select and Enter to check. Correct answers earn 10 XP. Missed questions return after the last lesson and earn 5 XP once corrected. Revisit an earlier explanation from the learning path and return to the question where you left off.

At each lesson checkpoint, rebuild a key sentence from the explanation. Tap the pieces, drag them into place or press their number keys. Take a piece back by tapping it, or use Backspace to undo. An incorrect attempt keeps the correct beginning. Ask for a hint to place the next piece. Collect a star when the sentence matches. Lessons without a suitable sentence skip this step.

After completion, **Focus practice** prioritizes missed questions. Two correct answers in a row, counting your first correction, remove a question from this list. **Mixed practice** shuffles all the questions. Both modes reorder the choices and keep your original XP and streak. You can resume a round from **My courses**.

Courses, excerpts, puzzle boards, practice history, progress and the latest three tutor exchanges per lesson are saved in this browser for this workbench. Choose a course below the form to resume. The × beside it removes the local copy and its XP after confirmation. Removing it does not erase sessions on the server.

PDF extraction uses the bundled [PDF.js](https://github.com/mozilla/pdf.js) build. See the included license in the vendor directory.
