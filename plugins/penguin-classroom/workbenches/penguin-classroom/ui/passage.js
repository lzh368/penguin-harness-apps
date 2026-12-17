// Work only with the browser's original sampled passage, never a model-supplied
// page number, HTML snippet or URL. Preserve decimal points and Chinese stops.
const sentences = new Intl.Segmenter("en", { granularity: "sentence" });
export function lines(text) {
  return Array.from(sentences.segment(text), ({ segment }) =>
    segment.trim(),
  ).filter(Boolean);
}

// A model quote may span two sentences, occur more than once, or be very short.
// Keep the evidence readable in those cases without grading an ambiguous choice.
export function excerpt(part, quote) {
  const { text, label } = part;
  const start = text.indexOf(quote);
  if (start < 0) return null;
  const nearby = lines(text);
  const index = nearby.findIndex((s) => s.includes(quote));
  const choices = [];
  if (index >= 0 && text.lastIndexOf(quote) === start) {
    const first = Math.min(
      Math.max(0, index - 1),
      Math.max(0, nearby.length - 3),
    );
    for (const sentence of nearby.slice(first, first + 3)) {
      if (
        sentence.length >= 8 &&
        sentence.length <= 320 &&
        !choices.includes(sentence)
      )
        choices.push(sentence);
    }
    if (!choices.includes(nearby[index]) || choices.length < 2)
      choices.length = 0;
  }
  return { text, label, quote, choices };
}

// Exclude noisy PDF artefacts and repeated running heads from local quizzes.
// Keep in-text numeric citations and results such as 1.25 in the original text.
export function readingLines(text) {
  return lines(text).filter((line) => {
    if (line.length < 8 || line.length > 240) return false;
    if (
      /(?:https?:|copyright|permission|attribution|doi\s*:|@|版权所有|\uFFFD|\(cid:\d+\)|^\s*(?:references|bibliography|参考文献)\b|^\[\d+\])/iu.test(
        line,
      )
    )
      return false;
    if (/(?:\b\p{L}\s){5}/u.test(line)) return false;
    const letters = line.match(/\p{L}/gu)?.length ?? 0;
    return letters >= Math.max(6, line.length * 0.45);
  });
}
