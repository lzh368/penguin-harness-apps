"use strict";

// Grade artwork uses paths so it keeps its shape with any installed fonts.
function rankSticker(grade, badge) {
  const letters = {
    S: "M197 88H120L105 104Q99 116 114 123L160 132Q182 137 174 156L158 176H83",
    A: "M87 177L147 87H164L178 177M116 146H171",
    B: "M91 177L116 87H167C205 87 186 130 153 130H114H153C192 130 170 177 143 177H91",
    C: "M193 90Q125 73 102 115Q69 188 162 174",
    D: "M89 177L115 87H150Q210 87 170 151Q155 177 125 177H89",
  };
  const tag = document.createElement("div");
  tag.className = "rr-rank";
  tag.setAttribute(
    "aria-label",
    (zh ? "等级 " : "Rank ") + grade + " · " + badge,
  );
  tag.setAttribute("role", "img");
  tag.innerHTML = `<svg viewBox="0 0 300 270" aria-hidden="true">
    <g fill="#ffdf48" stroke="#191638" stroke-width="5" stroke-linejoin="round">
      <path d="M52 97L5 66L43 67L29 36L92 62M241 157L289 167L261 179L290 196L226 196"/>
      <path d="M161 15L177 44L225 17L217 70L260 76L234 113L268 138L226 155L237 196L189 186L178 230L139 206L101 230L91 193L42 205L59 158L21 139L60 112L42 63L93 69L115 24L130 47Z" fill="#40e3d4" transform="translate(6 7)"/>
      <path d="M161 15L177 44L225 17L217 70L260 76L234 113L268 138L226 155L237 196L189 186L178 230L139 206L101 230L91 193L42 205L59 158L21 139L60 112L42 63L93 69L115 24L130 47Z" stroke="#fff8ed" stroke-width="9"/>
      <circle cx="142" cy="123" r="90" fill="#ff4378"/>
      <circle cx="142" cy="123" r="83" fill="#191638"/>
      <circle cx="142" cy="123" r="76" fill="none" stroke="#524688" stroke-width="2" stroke-dasharray="2 6"/>
    </g>
    <g fill="none" stroke-linejoin="round" stroke-linecap="square" transform="rotate(-10 145 136) translate(0 -8)">
      <path d="${letters[grade]}" stroke="#191638" stroke-width="47" transform="translate(7 10)"/>
      <path d="${letters[grade]}" stroke="#40e3d4" stroke-width="40" transform="translate(5 10)"/>
      <path d="${letters[grade]}" stroke="#191638" stroke-width="39"/>
      <path d="${letters[grade]}" stroke="#fff8ed" stroke-width="29"/>
      <path d="${letters[grade]}" stroke="#ffdf48" stroke-width="23"/>
    </g>
    <g stroke="#191638" stroke-width="3" stroke-linejoin="round">
      <path d="M239 21L245 45L264 51L245 57L239 80L233 57L214 51L233 45Z" fill="#fff8ed"/>
      <path d="M281 75L285 87L296 90L285 94L281 105L277 94L266 90L277 87Z" fill="#ffdf48"/>
      <path d="M34 118L39 136L54 139L39 145L34 159L30 145L15 139L30 136Z" fill="#fff8ed"/>
    </g>
    <g transform="translate(41 181) rotate(-12)" stroke="#191638" stroke-width="3.5" stroke-linejoin="round">
      <path d="M-5 51Q-17 53 -19 45Q-19 35 -8 25C-6 -23 55 -24 58 26Q77 36 70 46Q65 50 55 46L48 60L1 61Z" fill="#191638" stroke="#fff8ed" stroke-width="8"/>
      <path d="M-4 39C-2 -15 53 -15 56 39L47 60L3 61Z" fill="#191638"/>
      <path d="M1 43Q4 14 19 15L26 19Q43 6 49 32L50 58H0Z" fill="#fff8ed"/>
      <path d="M-4 22C-3 -13 54 -20 59 27" stroke="#ffdf48" stroke-width="6" fill="none"/>
      <rect x="-11" y="20" width="14" height="24" rx="6" fill="#40e3d4"/>
      <rect x="50" y="20" width="14" height="24" rx="6" fill="#40e3d4"/>
      <path d="M9 31L14 26L18 30M33 30L38 26L42 31" fill="none" stroke-linecap="round"/>
      <path d="M18 35Q27 31 34 35Q26 46 18 35" fill="#ffb02d" stroke-width="2"/>
      <path stroke="#ff4378" stroke-linecap="round" d="M8 37H13M37 37H42"/>
    </g>
    </svg>`;
  const label = document.createElement("strong");
  label.textContent = badge;
  tag.append(label);
  return tag;
}

// Prefer a per-note miss flag. A time alone cannot distinguish the two
// lanes of a chord. Older charts retain the timestamp-based fallback.
function phraseBreakdown() {
  const flagged = notes.some((n) => n.missed);
  const lost = new Map();
  for (const n of notes) {
    if (flagged ? n.missed : missedTimes.has(n.time)) {
      lost.set(n.time, (lost.get(n.time) || 0) + 1);
    }
  }
  const parts = drill ? [drill] : phrases();
  return parts.map((part) => {
    let misses = 0;
    for (const n of part.slice) {
      const remaining = lost.get(n.time) || 0;
      if (!remaining) continue;
      misses++;
      lost.set(n.time, remaining - 1);
    }
    return { part, misses };
  });
}

function renderResults(previousBest) {
  const box = $("results");
  const copy = (cn, en) => (zh ? cn : en);
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const total = (drill?.slice ?? chart).length;
  const holds = notes.filter((n) => n.length > 0).length;
  const accuracy = Math.round(
    (100 * (counts[0] + 0.7 * counts[1] + 0.5 * heldNotes)) /
      Math.max(1, total + 0.5 * holds + missedPresses),
  );
  const grade =
    accuracy >= 95
      ? "S"
      : accuracy >= 85
        ? "A"
        : accuracy >= 75
          ? "B"
          : accuracy >= 65
            ? "C"
            : "D";
  const fullCombo = total > 0 && best === total && !counts[2] && !missedPresses;
  const badge = fullCombo
    ? copy("全连！", "FULL COMBO!")
    : accuracy >= 65
      ? copy("通关！", "CLEARED!")
      : copy("再来一局！", "KEEP GOING!");
  $("panel").dataset.grade = grade;
  $("mix").hidden = false;
  $("mix").textContent = $("track").textContent + "  /  " + $(mode).textContent;
  $("details").textContent =
    words.routes[route] +
    " · " +
    (accuracy >= 65 ? words.clear : words.practice) +
    " " +
    grade +
    " · " +
    accuracy +
    "% " +
    words.accuracy;
  box.setAttribute("role", "region");
  box.setAttribute("aria-labelledby", "heading");
  box.replaceChildren();
  box.classList.toggle("rr-full", fullCombo);
  box.append(rankSticker(grade, badge));

  const score = make("div", "rr-score");
  const title = make("div", "rr-total");
  title.append(
    make("small", "", words.score),
    make("strong", "", points.toLocaleString()),
  );
  if (!drill && points > previousBest)
    title.append(make("em", "rr-record", copy("新纪录！", "NEW BEST!")));
  const rate = make("div", "rr-rate");
  rate.append(
    make("small", "", words.accuracy),
    make("strong", "", accuracy + "%"),
  );
  score.append(title, rate);
  box.append(score);
  const stat = (name, value, cls = "") => {
    const item = make("span", cls, name + " · ");
    item.append(make("b", "", value));
    return item;
  };
  const hits = make("div", "rr-hits");
  hits.append(
    stat("Perfect", counts[0], "rr-perfect"),
    stat("Great", counts[1], "rr-great"),
    stat("Miss", counts[2], "rr-miss"),
  );
  const other = make("div", "rr-streak");
  other.append(
    stat(words.best, best),
    stat(words.held, heldNotes + "/" + holds),
  );
  if (!drill) other.append(stat(words.record, records[route]));
  if (mode === "duet")
    other.append(
      stat(
        copy("双押", "Chords"),
        pairs + "/" + notes.filter((n) => n.pair).length / 2,
      ),
    );
  box.append(hits, other);

  // Milliseconds in scoring.js are real-time offsets. Scale the histogram's
  // range for slower practice, without changing the measured mean.
  const mean = timing.length
    ? Math.round(timing.reduce((a, b) => a + b, 0) / timing.length)
    : null;
  const graph = make("figure", "rr-timing");
  const caption = make("figcaption", "rr-caption");
  caption.append(
    make("strong", "", copy("击打分布", "Hit timing")),
    stat(
      copy("平均偏差", "Mean timing"),
      mean === null ? "—" : (mean > 0 ? "+" : "") + mean + " ms",
    ),
  );
  const bins = Array(19).fill(0);
  const bound = 205 / tempo();
  for (const value of timing) {
    const index = Math.floor(((value / bound + 1) * bins.length) / 2);
    bins[Math.min(bins.length - 1, Math.max(0, index))]++;
  }
  const peak = Math.max(...bins, 1);
  const plot = make("div", "rr-plot");
  const early = bins.slice(0, 9).reduce((sum, n) => sum + n, 0);
  const late = timing.length - early - bins[9];
  const center = copy("正中", "Centered");
  plot.setAttribute("role", "img");
  plot.setAttribute(
    "aria-label",
    [
      words.early + " " + early,
      center + " " + bins[9],
      words.late + " " + late,
    ].join(", "),
  );
  for (const [i, count] of bins.entries()) {
    const bar = make("i", "");
    bar.style.setProperty(
      "--h",
      count ? Math.max(0.04, count / peak) * 100 + "%" : "0%",
    );
    const edge = (j) => Math.round(bound * ((2 * j) / bins.length - 1));
    bar.title = edge(i) + "…" + edge(i + 1) + " ms · " + count;
    plot.append(bar);
  }
  const limits = make("div", "rr-limits");
  limits.append(
    make("small", "", words.early + " " + early),
    make(
      "small",
      "",
      timing.length
        ? "±" + Math.round(bound / bins.length) + " ms · " + bins[9]
        : copy("没有命中", "No hits"),
    ),
    make("small", "", words.late + " " + late),
  );
  graph.append(caption, plot, limits);
  box.append(graph);

  const focus = make("div", "rr-focus");
  const parts = phraseBreakdown();
  // Rank by total misses. On a tie prioritize the larger fraction missed.
  const target = parts.reduce(
    (prev, item) =>
      !prev ||
      item.misses > prev.misses ||
      (item.misses === prev.misses &&
        item.part.slice.length < prev.part.slice.length)
        ? item
        : prev,
    null,
  );
  const clue = make("div", "rr-clue");
  const recommendation =
    mean === null
      ? copy("跟着鼓点，在星门处击打。", "Tap on the beat at the star gate.")
      : mean < -35
        ? copy(
            "出手偏早，等音符再靠近一点。",
            "A little early. Let the notes come closer.",
          )
        : mean > 35
          ? copy(
              "出手偏晚，试试提前一点。",
              "A little late. Try tapping sooner.",
            )
          : counts[2]
            ? copy(
                "先听两拍，再跟着音符一起打。",
                "Count the two lead-in beats before playing.",
              )
            : holds > heldNotes
              ? copy("光带长音，按住直到尾端。", "Hold each ribbon to the end.")
              : missedPresses
                ? copy(
                    "留意空拍，等下一颗音符再按。",
                    "Rest between notes to avoid extra taps.",
                  )
                : drill
                  ? copy(
                      "这一段很稳，回到完整演奏试试吧。",
                      "Ready to play the whole track.",
                    )
                  : counts[1]
                    ? copy(
                        "节拍很稳，试试把 Great 变成 Perfect。",
                        "Keep the streak. Aim for more Perfect hits.",
                      )
                    : copy("全曲精准命中！", "Every hit was Perfect!");
  if (!drill && target?.misses) {
    const { part, misses } = target;
    const speed = Number($("speed").value) || 0.85;
    clue.append(
      make(
        "small",
        "",
        copy("漏拍最多", "Most misses") +
          "  /  " +
          stamp(part.first) +
          " – " +
          stamp(part.to),
      ),
      make(
        "strong",
        "",
        copy(
          "第 " + (part.index + 1) + " 段漏了 " + misses + " 拍",
          "Phrase " +
            (part.index + 1) +
            " · " +
            misses +
            (misses === 1 ? " miss" : " misses"),
        ),
      ),
    );
    const launch = make(
      "button",
      "rr-train",
      copy("练习这段", "Practice phrase") +
        " · " +
        Math.round(speed * 100) +
        "%",
    );
    launch.type = "button";
    launch.id = "practice-weakest";
    launch.onclick = () => {
      if (phase !== "done") return;
      drill = { ...part, rate: speed };
      start();
    };
    focus.append(clue, launch);
  } else {
    clue.append(
      make(
        "small",
        "",
        drill
          ? copy("本段不计入纪录", "Practice · unranked")
          : copy("没有漏拍！", "No missed notes!"),
      ),
      make("strong", "", recommendation),
    );
    focus.append(clue);
  }
  box.append(focus);
}
