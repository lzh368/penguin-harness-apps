// Short, self-contained practice course. The links are optional reading, never fetched on launch.
export function sampleCourse(lang = "en") {
  const t = (zh, en) => (lang === "zh" ? zh : en);
  const q = (prompt, options, answer, feedback) => ({
    prompt,
    options,
    answer,
    feedback,
  });
  const noaa = "https://oceanservice.noaa.gov/";
  return {
    id: "tides-" + lang,
    mode: "sample",
    title: t("潮汐为什么会涨落？", "Why do tides rise and fall?"),
    source: t("示范课 · 美国国家海洋局", "Sample course · NOAA Ocean Service"),
    lessons: [
      {
        puzzle: t(
          [
            "地球靠近月球的一侧",
            "受到的月球引力更强，",
            "远离月球的一侧",
            "则更弱。",
          ],
          [
            "The Moon pulls more strongly ",
            "on the side of Earth ",
            "nearest to it ",
            "than on the far side.",
          ],
        ),
        title: t("月亮如何牵动海水", "The Moon’s uneven pull"),
        explanation: t(
          "地球靠近月球的一侧受到的月球引力更强，远离月球的一侧则更弱。正是这种差异产生了潮汐力。太阳也会引起潮汐，但它离地球远得多，作用比月球小。",
          "The Moon pulls more strongly on the side of Earth nearest to it than on the far side. This difference produces tidal forces. The Sun also contributes, but its much greater distance gives it a smaller tidal effect.",
        ),
        example: t(
          "把地球想成一排相连的浮标。靠近月球的浮标比中间的更受吸引，最远的浮标受到的吸引最弱。",
          "Imagine a row of buoys stretching across Earth. The nearest buoy feels a stronger pull from the Moon than the middle one. The last feels the weakest pull.",
        ),
        evidence: t(
          "美国国家海洋局 · 潮汐的成因",
          "NOAA Ocean Service · What Causes Tides?",
        ),
        sourceUrl: noaa + "education/tutorial_tides/tides02_cause.html",
        questions: [
          q(
            t("月球引起潮汐的关键是什么？", "What creates lunar tidal forces?"),
            t(
              ["月光照亮海面", "不同位置受到的引力不同", "风吹过海面"],
              ["Moonlight", "Unequal gravitational pull", "Wind over water"],
            ),
            1,
            t(
              "地球不同位置离月球的距离不同，受到的引力也不同。",
              "The near side experiences a stronger pull than the far side.",
            ),
          ),
          q(
            t(
              "哪个天体对地球的潮汐影响更大？",
              "Which has a stronger tidal effect on Earth?",
            ),
            t(
              ["月球", "太阳", "两者一样"],
              ["The Moon", "The Sun", "They are equal"],
            ),
            0,
            t(
              "太阳质量虽大，却离我们远得多。",
              "The Moon is much closer, which outweighs the Sun’s greater mass for tides.",
            ),
          ),
        ],
      },
      {
        puzzle: t(
          ["潮差是", "相邻高潮和低潮之间的", "水位高度差。"],
          [
            "Tidal range measures ",
            "the height difference ",
            "between a high tide ",
            "and an adjacent low tide.",
          ],
        ),
        title: t("读懂潮差", "Reading a tide gauge"),
        explanation: t(
          "潮差是相邻高潮和低潮之间的水位高度差。比较两次读数前，要确认它们使用相同的高度基准。",
          "Tidal range measures the height difference between a high tide and an adjacent low tide. Compare readings taken against the same reference level.",
        ),
        example: t(
          "同一根标尺上，高潮读数 3.2 米，低潮读数 0.7 米。两数相减，潮差是 2.5 米。",
          "A pier gauge reads 3.2 m at high tide and 0.7 m at low tide. Subtract the readings to get a range of 2.5 m.",
        ),
        evidence: t(
          "美国国家海洋局 · 什么是潮汐",
          "NOAA Ocean Service · What are tides?",
        ),
        sourceUrl: noaa + "education/tutorial_tides/tides01_intro.html",
        questions: [
          q(
            t(
              "高潮 4 米，低潮 1 米，潮差是多少？",
              "High tide is 4 m and low tide is 1 m. What is the range?",
            ),
            t(["5 米", "4 米", "3 米"], ["5 m", "4 m", "3 m"]),
            2,
            t(
              "用高潮水位减去低潮水位，4 − 1 = 3 米。",
              "Subtract low from high. 4 − 1 = 3 m.",
            ),
          ),
          q(
            t(
              "哪一组读数足以计算潮差？",
              "Which readings give the tidal range?",
            ),
            t(
              ["相邻高潮和低潮的水位", "两次高潮的时间", "风速和气温"],
              [
                "Adjacent high and low levels",
                "Times of two high tides",
                "Wind speed and air temperature",
              ],
            ),
            0,
            t(
              "潮差比较高度，不需要计算时间间隔。",
              "Range compares water levels. No time interval is needed.",
            ),
          ),
        ],
      },
      {
        puzzle: t(
          [
            "新月或满月时，",
            "太阳、地球和月球",
            "大致排成一线，",
            "日月的潮汐作用叠加，",
            "潮差通常更大，",
            "称为大潮。",
          ],
          [
            "Their tidal effects ",
            "reinforce each other, ",
            "typically giving a greater range ",
            "called a spring tide.",
          ],
        ),
        title: t("月相与大潮、小潮", "Moon phases and tides"),
        explanation: t(
          "新月或满月时，太阳、地球和月球大致排成一线，日月的潮汐作用叠加，潮差通常更大，称为大潮。上弦月或下弦月时，两种作用部分抵消，形成小潮。",
          "At new and full moon, the Sun, Earth and Moon line up. Their tidal effects reinforce each other, typically giving a greater range called a spring tide. Around a quarter moon, their effects partly cancel, producing a smaller neap tide.",
        ),
        example: t(
          "新月时一处码头的潮差为 4 米。一周后到了上弦月，如果其他条件相似，潮差往往会变小。",
          "A harbour sees a 4 m range at new moon. A week later, around first quarter, you would expect a smaller range under similar conditions.",
        ),
        evidence: t(
          "美国国家海洋局 · 大潮与小潮",
          "NOAA Ocean Service · Spring and neap tides",
        ),
        sourceUrl: noaa + "facts/springtide.html",
        questions: [
          q(
            t(
              "哪种月相更容易出现大潮？",
              "When would you expect a spring tide?",
            ),
            t(
              ["上弦月", "满月", "下弦月"],
              ["First quarter", "Full moon", "Last quarter"],
            ),
            1,
            t(
              "满月时日、地、月近乎成一直线。",
              "At full moon the Sun, Earth and Moon are almost aligned.",
            ),
          ),
          q(
            t("小潮时，通常会观察到什么？", "What changes during a neap tide?"),
            t(
              ["海水不再涨落", "潮差更大", "潮差更小"],
              ["Tides disappear", "The range increases", "The range decreases"],
            ),
            2,
            t(
              "日月的潮汐作用部分抵消，潮差缩小。",
              "The tidal effects partly offset each other, narrowing the range.",
            ),
          ),
        ],
      },
    ],
  };
}
