// Randomize the display only. Stored answers and review history always use the original indices.
export function shuffled(values) {
  values = [...values];
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (result.length > 1 && result.every((v, i) => v === values[i]))
    result.push(result.shift());
  return result;
}

// Keep punctuation, mixed scripts and whitespace in their source order. Avoid a slide
// made entirely of isolated words in long passages, and never ask the model to rewrite a quote.
export function splitSentence(unit, lang) {
  if (unit.puzzle?.length) return unit.puzzle;
  const sentences = new Intl.Segmenter(lang, { granularity: "sentence" });
  const words = new Intl.Segmenter(lang, { granularity: "word" });
  for (const source of [
    unit.explanation,
    unit.example,
    ...unit.questions.map((q) => q.feedback),
  ]) {
    for (const { segment } of sentences.segment(source)) {
      const text = segment.trim();
      if (!text || text.length > 240 || text.includes("____")) continue;
      const tokens = Array.from(words.segment(text)).filter(
        (t) => t.isWordLike,
      );
      if (tokens.length < 2) continue;
      const count = Math.min(
        6,
        tokens.length,
        Math.max(3, Math.ceil(tokens.length / 3.5)),
      );
      const parts = [];
      let last = 0;
      for (let i = 1; i < count; i++) {
        const split = tokens[Math.round((tokens.length * i) / count)].index;
        parts.push(text.slice(last, split));
        last = split;
      }
      parts.push(text.slice(last));
      if (new Set(parts.map((p) => p.trim())).size >= 2) return parts;
    }
  }
  return null;
}

export function makePuzzle(unit, lang) {
  const parts = splitSentence(unit, lang);
  if (!parts) return null;
  const order = shuffled(parts.keys());
  if (order.every((id, i) => parts[id].trim() === parts[i].trim()))
    order.push(order.shift());
  return {
    parts,
    order,
    placed: [],
    attempts: 0,
    hints: 0,
    solved: false,
    note: "",
  };
}

// Keep any correct prefix. Repeated visible tiles are interchangeable.
export function evaluatePuzzle(game, hint = false) {
  if (game.solved || (!hint && game.placed.length !== game.parts.length))
    return;
  const { placed, parts } = game;
  const mismatch = placed.findIndex(
    (id, i) => parts[id].trim() !== parts[i].trim(),
  );
  if (mismatch >= 0) placed.splice(mismatch);
  if (hint) {
    if (placed.length < parts.length) {
      const next = game.order.find(
        (id) =>
          !placed.includes(id) &&
          parts[id].trim() === parts[placed.length].trim(),
      );
      placed.push(next);
      game.hints++;
    }
    game.note = "hint";
  } else if (mismatch < 0) {
    game.solved = true;
    game.note = "solved";
  } else {
    game.attempts++;
    game.note = "retry";
  }
}

function key(lesson, question) {
  return lesson + "-" + question;
}

// Older saves have the original correction list but no per-question history.
export function restoreMemory(entry) {
  if (entry.memory) return;
  entry.memory = {};
  for (const [l, q] of entry.misses) {
    entry.memory[key(l, q)] = {
      misses: 1,
      streak: entry.phase === "done" ? 1 : 0,
    };
  }
}

export function recordAnswer(entry, lesson, question, right) {
  const k = key(lesson, question);
  if (right && !entry.memory[k]) return;
  const state = (entry.memory[k] ??= { misses: 0, streak: 0 });
  if (right) state.streak = Math.min(2, state.streak + 1);
  else {
    state.streak = 0;
    state.misses++;
  }
}

export function practiceList(entry, weakOnly) {
  const list = [];
  entry.course.lessons.forEach((unit, lesson) =>
    unit.questions.forEach((_, question) => {
      const record = entry.memory[key(lesson, question)];
      if (!weakOnly || (record && record.streak < 2))
        list.push({ lesson, question });
    }),
  );
  if (weakOnly)
    list.sort((a, b) => {
      const left = entry.memory[key(a.lesson, a.question)];
      const right = entry.memory[key(b.lesson, b.question)];
      return left.streak - right.streak || right.misses - left.misses;
    });
  return list;
}

// Extra rounds are independent of the original XP and correction queue.
export function beginPractice(entry, weakOnly) {
  if (entry.phase !== "done") return;
  const list = practiceList(entry, weakOnly);
  if (!list.length) return;
  const items = (weakOnly ? list : shuffled(list)).map(
    ({ lesson, question }) => ({
      lesson,
      question,
      order: shuffled(
        entry.course.lessons[lesson].questions[question].options.keys(),
      ),
    }),
  );
  entry.round = { items, weakOnly, correct: 0, position: 0 };
  entry.phase = "practice";
  entry.choice = null;
}

export function activeQuestion(entry) {
  const round = entry.round;
  return round
    ? round.items[round.position]
    : { lesson: entry.lesson, question: entry.question };
}

export function finishQuestion(entry, choice) {
  if (
    entry.choice !== null ||
    (entry.phase !== "quiz" && entry.phase !== "practice")
  )
    return;
  const { lesson, question } = activeQuestion(entry);
  const item = entry.course.lessons[lesson].questions[question];
  if (!Number.isInteger(choice) || choice < 0 || choice >= item.options.length)
    return;
  entry.choice = choice;
  const right = choice === item.answer;
  recordAnswer(entry, lesson, question, right);
  if (entry.round) {
    if (right) entry.round.correct++;
    return;
  }
  if (right) {
    entry.streak++;
    entry.best = Math.max(entry.best, entry.streak);
    entry.xp += entry.review ? 5 : 10;
  } else {
    entry.streak = 0;
    const missed = [lesson, question];
    entry.queue.push(missed);
    if (!entry.review) entry.misses.push(missed);
  }
}

export function advance(entry, lang) {
  if (entry.phase === "puzzle") {
    if (!entry.game.solved) return;
    (entry.stars ??= {})[entry.lesson] = {
      attempts: entry.game.attempts,
      hints: entry.game.hints,
    };
    delete entry.game;
  } else {
    if (entry.choice === null) return;
    entry.choice = null;
    if (entry.round) {
      const round = entry.round;
      if (++round.position >= round.items.length) {
        entry.lastRound = { total: round.items.length, correct: round.correct };
        delete entry.round;
        entry.phase = "done";
      }
      return;
    }
    if (!entry.review) {
      const unit = entry.course.lessons[entry.lesson];
      if (entry.question + 1 < unit.questions.length) {
        entry.question++;
        return;
      }
      const game = makePuzzle(unit, lang);
      if (game) {
        entry.phase = "puzzle";
        entry.game = game;
        return;
      }
    }
  }
  if (!entry.review && entry.lesson + 1 < entry.course.lessons.length) {
    entry.lesson++;
    entry.question = 0;
    entry.phase = "talk";
  } else if (entry.queue.length) {
    entry.review = true;
    entry.phase = "quiz";
    [entry.lesson, entry.question] = entry.queue.shift();
  } else entry.phase = "done";
}
