// Artwork uses a 100-unit optical grid. Square and masked exports share all layers.
const snow = "#fff",
  ink = "#102044",
  navy = "#122d67",
  ice = "#9cefff";
const pearl = ["#ffffff", "#f8fcff", "#c7e2ff"];
const blue = ["#45c8ff", "#1571fe", "#1937ca"];
const cobalt = ["#4878ff", "#3133c6", "#271678"];
const mint = ["#6dffda", "#10c7a7", "#008479"];
const jade = ["#56edba", "#06bb80", "#00836c"];
const gold = ["#fff591", "#ffbf25", "#ff7110"];
const peach = ["#ffb45f", "#ff653a", "#eb2149"];
const ruby = ["#ff818e", "#ff285a", "#c90653"];
const rose = ["#ffa6d7", "#ff57a2", "#df2488"];
const violet = ["#b399ff", "#8655ff", "#4831d7"];
const night = ["#293766", "#111a40", "#080e24"];
const arctic = ["#48e8ef", "#009bf6", "#1557dc"];
const porcelain = ["#fff", "#f8faff", "#e2e9f6"];

// Allocate gradients only for paints in this export.
function canvas() {
  const defs = new Map();
  function paint(value) {
    if (typeof value === "string") return value;
    const key = value.join("");
    if (!defs.has(key)) {
      const stops = value
        .map(
          (color, i) =>
            `<stop offset="${i / (value.length - 1)}" stop-color="${color}"/>`,
        )
        .join("");
      const id = "g" + defs.size;
      defs.set(key, {
        id,
        svg: `<linearGradient id="${id}" x2="0" y2="1">${stops}</linearGradient>`,
      });
    }
    return `url(#${defs.get(key).id})`;
  }
  const rect = (x, y, w, h, r, c) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${paint(c)}"/>`;
  const oval = (x, y, rx, ry, c) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${paint(c)}"/>`;
  const dot = (x, y, r, c) => oval(x, y, r, r, c);
  const path = (d, c) => `<path fill="${paint(c)}" d="${d}"/>`;
  const line = (d, c, w) =>
    `<path fill="none" d="${d}" stroke="${paint(c)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const turn = (a, body, x = 50, y = 50) =>
    `<g transform="rotate(${a} ${x} ${y})">${body}</g>`;
  const glass = (alpha, body) => `<g opacity="${alpha}">${body}</g>`;
  const repeat = (n, draw) =>
    Array.from({ length: n }, (_, i) => draw(i)).join("");
  const star = (x, y, r, c = snow) =>
    `<g transform="translate(${x} ${y}) scale(${r / 10})">${path("M0 -10 Q1 -1 10 0 Q1 1 0 10 Q-1 1 -10 0 Q-1 -1 0 -10", c)}</g>`;
  const lift = (body) => `<g filter="url(#lift)">${body}</g>`;
  function scene(bg, subject, backdrop = "") {
    const layers = rect(0, 0, 100, 100, 0, bg) + backdrop + lift(subject);
    return { layers, paints: [...defs.values()].map((g) => g.svg).join("") };
  }
  const check = (x, y, c) => line(`M${x} ${y}l8 8 16-18`, c, 7);
  const book = (left, right) =>
    path("M14 24Q32 18 50 30V81Q34 71 14 76Z", left) +
    path("M86 24Q68 18 50 30V81Q66 71 86 76Z", right);
  const bubble =
    "M16 45C16 27 30 16 50 16S84 27 84 45 69 74 50 74Q45 74 41 73L23 83Q21 84 22 80L26 66Q16 58 16 45Z";
  const eye = (x, y, r = 3.4) =>
    dot(x, y, r, ink) + dot(x - r * 0.28, y - r * 0.34, r * 0.31, snow);
  const penguin = () =>
    oval(50, 54, 32, 36, night) +
    path(
      "M24 59C24 36 39 30 50 43C61 30 76 36 76 59C76 91 24 91 24 59",
      pearl,
    ) +
    eye(38, 54) +
    eye(62, 54) +
    path("M42 62Q50 55 58 62Q50 75 42 62", gold);
  const sun = (x, y, r) => dot(x, y, r, ["#fffed1", "#ffcd54"]);
  const sea = () =>
    path("M0 61Q24 56 50 62T100 60V100H0Z", arctic) +
    path("M0 81Q30 88 59 77T100 76V100H0Z", blue);
  const pelican = () =>
    path(
      "M24 87C44 66 15 17 48 17C62 17 67 29 63 44L53 54Q48 66 66 86Z",
      pearl,
    ) +
    path("M45 38Q51 31 63 35L91 46C83 65 47 68 45 38", gold) +
    path("M45 38Q51 31 63 35L91 46Z", "#ffed83") +
    eye(51, 30, 4);
  const tire = (x, y) =>
    dot(x, y, 18, night) + dot(x, y, 12, pearl) + dot(x, y, 6, ink);
  const blossom = () =>
    repeat(5, (i) =>
      turn(
        i * 72,
        path(
          "M50 54C38 47 31 26 42 17Q46 14 50 21Q54 14 58 17C69 26 62 47 50 54",
          ["#fff", "#ffd5e4", "#ff6b9e"],
        ),
      ),
    ) + dot(50, 50, 7, gold);
  return {
    "study-map": () =>
      scene(
        blue,
        line("M33 50H46V29H64 M46 50V71H64", "#abedff", 6) +
          rect(12, 37, 28, 26, 8, pearl) +
          rect(56, 17, 30, 24, 8, pearl) +
          rect(56, 59, 30, 24, 8, ["#fff995", "#ffbc39"]),
        glass(0.13, path("M-5 74Q26 36 108 38V103H-5Z", navy)),
      ),
    "pocket-arcade": () =>
      scene(
        violet,
        turn(
          -11,
          rect(24, 13, 52, 76, 12, "#a89cd5") +
            rect(24, 10, 52, 75, 12, pearl) +
            rect(30, 17, 40, 33, 7, night) +
            rect(34, 21, 32, 23, 4, mint) +
            path("M41 37V30H45V26H55V30H59V37H55V34H45V37Z", snow) +
            line("M36 66H49 M42.5 59.5V72.5", ink, 5.8) +
            dot(58, 69, 5, ruby) +
            dot(67, 61, 5, ruby),
        ),
      ),
    "action-minutes": () =>
      scene(
        porcelain,
        rect(20, 18, 60, 69, 11, blue) +
          rect(26, 25, 48, 55, 7, pearl) +
          rect(36, 12, 28, 17, 6, night) +
          check(38, 54, "#087afe"),
      ),
    "agent-teams-board": () =>
      scene(
        cobalt,
        line("M27 62V51Q27 45 34 45H66Q73 45 73 52V62M50 33V45", ice, 5) +
          rect(35, 14, 30, 23, 7, pearl) +
          rect(13, 58, 28, 24, 7, mint) +
          rect(59, 58, 28, 24, 7, pearl),
      ),
    "character-chat": () =>
      scene(
        rose,
        path(bubble, pearl) +
          eye(37, 42, 4) +
          eye(63, 42, 4) +
          line("M44 53Q50 60 56 53", "#d51e6e", 4) +
          star(74, 25, 15, gold),
      ),
    "christmas-tree": () =>
      scene(
        ["#225485", "#10234e", "#101132"],
        path("M50 20L73 48H63L80 67H68L84 82H16L32 67H20L37 48H27Z", mint) +
          path("M50 20L73 48Q50 57 27 48Z", pearl) +
          star(50, 20, 15, gold) +
          dot(40, 62, 4, snow) +
          dot(60, 72, 5, ruby),
        star(19, 32, 5) + star(79, 48, 5),
      ),
    "daily-draw": () =>
      scene(
        peach,
        glass(0.66, turn(-14, rect(20, 21, 46, 60, 9, pearl))) +
          turn(10, rect(33, 16, 46, 66, 9, pearl) + star(56, 49, 19, peach)),
      ),
    "design-styles": () =>
      scene(
        porcelain,
        turn(82, rect(21, 18, 24, 64, 8, blue), 33, 70) +
          turn(42, rect(21, 15, 24, 68, 8, rose), 33, 70) +
          rect(21, 15, 24, 68, 8, gold) +
          dot(33, 70, 5, snow),
      ),
    "english-workbench": () =>
      scene(
        mint,
        book(pearl, ["#faffff", "#a8ede9"]) +
          line("M50 30V80", "#0cb699", 3) +
          line("M26 45V55M35 38V61M64 44V54M73 39V58", "#009988", 5),
      ),
    "fridge-keeper": () =>
      scene(
        jade,
        rect(25, 12, 50, 76, 11, pearl) +
          rect(25, 37, 50, 5, 0, "#029673") +
          line("M35 23V29M35 51V62", "#0c9985", 4) +
          turn(9, rect(48, 48, 19, 19, 3, gold) + dot(57, 50, 3, ruby)),
      ),
    inklens: () =>
      scene(
        night,
        line("M63 62L81 81", pearl, 10) +
          dot(43, 43, 31, pearl) +
          dot(43, 43, 24, blue) +
          line("M32 45V51M43 32V51M54 40V51", snow, 6),
      ),
    "kaoyan-flashcards": () =>
      scene(
        blue,
        turn(-13, rect(16, 23, 50, 59, 9, ["#b5ecff", "#6997ff"])) +
          turn(9, rect(33, 16, 50, 61, 9, pearl) + check(46, 48, "#1f70f7")),
      ),
    "latex-desk": () =>
      scene(
        porcelain,
        turn(-8, rect(19, 19, 57, 64, 8, jade)) +
          rect(28, 16, 52, 67, 8, night) +
          line("M66 36V32H42L55 49L42 65H66V61", snow, 6),
      ),
    "midnight-rhythm": () =>
      scene(
        ["#5522b5", "#240863", "#0c0828"],
        line(
          "M16 51h12L40 22L54 78L66 45H85",
          ["#78faff", "#de99ff", "#ff4fa9"],
          8,
        ) + star(72, 27, 11, ice),
      ),
    "party-charades": () =>
      scene(
        peach,
        turn(
          -12,
          path("M15 28Q50 43 85 28V47C85 91 15 91 15 47Z", pearl) +
            line("M28 49q5-7 10 0M62 49q5-7 10 0", "#ce294d", 4.5) +
            path("M38 57Q50 61 62 57C61 71 39 71 38 57", ruby),
        ) + star(73, 21, 11, gold),
      ),
    "penguin-hut": () =>
      scene(
        ["#ae9bff", "#856aff", "#4836c3"],
        penguin() +
          path("M19 71Q50 85 81 71L79 83Q50 96 21 83Z", ruby) +
          star(79, 23, 10, gold),
      ),
    "penguin-snowboard": () =>
      scene(
        arctic,
        turn(
          -18,
          penguin() +
            path("M19 43C15 9 62 1 75 35Z", peach) +
            line("M19 42L75 35", snow, 7) +
            dot(36, 12, 7, snow) +
            line("M25 51H74", ink, 16) +
            line("M28 49H43M55 49H70", ice, 7),
        ),
        path("M0 88L100 50V100H0Z", pearl),
      ),
    "perler-studio": () =>
      scene(
        night,
        ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"]
          .map((row, y) =>
            [...row]
              .map((a, x) =>
                a === "1"
                  ? dot(17 + x * 11, 22 + y * 11, 5.3, y < 2 ? rose : ruby) +
                    dot(17 + x * 11, 22 + y * 11, 1.8, ink)
                  : "",
              )
              .join(""),
          )
          .join(""),
      ),
    "piglet-stickers": () =>
      scene(
        ["#ffc1cd", "#ff709f", "#f32e78"],
        path("M20 43Q9 3 36 24Q50 18 64 24Q91 3 80 43C108 103 -8 103 20 43", [
          "#fff6ed",
          "#ffe0dc",
          "#ffbac9",
        ]) +
          eye(33, 47) +
          eye(67, 47) +
          oval(50, 63, 18, 12, rose) +
          oval(43, 63, 3, 5, "#b52063") +
          oval(57, 63, 3, 5, "#b52063"),
      ),
    "privacy-guard": () =>
      scene(
        blue,
        path(
          "M50 11Q64 20 82 23V43Q82 74 50 89Q18 74 18 43V23Q36 20 50 11",
          pearl,
        ) +
          dot(50, 44, 11, navy) +
          line("M50 47V63", navy, 8),
      ),
    "pybot-workbench": () =>
      scene(
        night,
        line("M50 33V20", ice, 5) +
          dot(50, 19, 6, mint) +
          rect(14, 30, 72, 51, 18, arctic) +
          rect(21, 38, 58, 34, 12, ink) +
          rect(33, 47, 8, 16, 4, ice) +
          rect(59, 47, 8, 16, 4, ice),
      ),
    "question-desk": () =>
      scene(
        violet,
        path(bubble, pearl) +
          line("M39 39C39 24 63 24 62 38C62 46 50 45 50 52", "#7243ea", 7) +
          dot(50, 62, 4, "#7243ea"),
      ),
    "penguin-classroom": () =>
      scene(
        blue,
        penguin() +
          path("M10 28L50 11L90 28L50 44Z", night) +
          line("M83 30V51", "#ffcc35", 4) +
          dot(83, 51, 4, gold),
      ),
    "reading-desk": () =>
      scene(
        ["#ffc338", "#ff8524", "#fa4b12"],
        book(pearl, ["#ffffff", "#ffe1b3"]) +
          line("M50 31V80", "#fb9741", 3) +
          path("M63 24L75 22V52L69 47L63 53Z", ruby),
      ),
    "screen-studio": () =>
      scene(
        cobalt,
        rect(12, 21, 76, 53, 10, pearl) +
          rect(18, 27, 64, 41, 6, night) +
          dot(50, 47, 14, ruby) +
          rect(32, 79, 36, 5, 2.5, pearl),
      ),
    "tabletop-desk": () =>
      scene(
        ["#6a46c0", "#40238f", "#1d1152"],
        path("M50 10L84 30V70L50 90L16 70V30Z", gold) +
          path("M16 30L50 43L84 30L50 10Z", ["#fffbd0", "#ffde79"]) +
          path("M50 43L84 30V70L50 90Z", peach) +
          oval(32, 59, 5, 7, ink) +
          oval(61, 53, 4, 6, ink) +
          oval(73, 64, 4, 6, ink),
      ),
    "worlds-anthems": () =>
      scene(
        porcelain,
        dot(50, 50, 37, night) +
          dot(50, 50, 28, ["#313f6e", "#131631"]) +
          dot(50, 50, 15, gold) +
          dot(50, 50, 4, ink) +
          line("M82 20V48L67 67", "#dc9335", 6) +
          dot(82, 20, 7, gold),
      ),

    "aurora-drift": () =>
      scene(
        blue,
        turn(
          -8,
          rect(14, 51, 15, 26, 5, ink) +
            rect(71, 51, 15, 26, 5, ink) +
            path(
              "M13 64V55L23 47L30 29Q50 22 70 29L77 47L87 55V70H13Z",
              peach,
            ) +
            path("M30 46L36 33Q50 30 64 33L70 46Z", night) +
            line("M22 54L35 57M78 54L65 57", snow, 5) +
            rect(35, 64, 30, 7, 3, ink),
        ),
        glass(0.25, path("M0 47L40 55L0 55M100 43L60 52L100 52", snow)),
      ),
    "harbor-pulse": () =>
      scene(
        arctic,
        path("M43 23V15H57V23H69V52H31V23Z", pearl) +
          rect(37, 30, 26, 8, 2, navy) +
          path("M14 54L50 41L86 54L73 78H27Z", night) +
          path("M50 41L86 54L73 78H50Z", "#27488d") +
          path("M18 65L50 56L82 65L77 74L50 65L23 74Z", peach) +
          path("M0 74Q10 69 23 75T50 74T77 75T100 73V100H0", blue),
      ),
    "pelican-post": () =>
      scene(
        peach,
        turn(-10, pelican() + path("M27 63L63 56L86 74L60 70L38 76Z", ruby)),
      ),
    "bazhu-banana-yard": () =>
      scene(
        jade,
        path(
          "M20 41Q5 24 24 20L39 31H61L76 20Q95 24 80 41C106 104 -6 104 20 41",
          pearl,
        ) +
          line("M38 30L33 13M62 30L67 13", "#ffba21", 6) +
          eye(34, 51, 5) +
          eye(66, 51, 5) +
          oval(50, 66, 18, 11, gold) +
          dot(44, 65, 2, ink) +
          dot(56, 65, 2, ink),
      ),
    "bazhu-cloud-voyage": () =>
      scene(
        ["#6a5eed", "#ff94b5", "#ffe390"],
        path(
          "M51 85C60 58 19 67 20 37Q27 49 39 47Q27 43 24 21Q32 33 42 32L36 11Q46 23 52 24L57 12L64 32L81 44Q87 62 66 58L56 54C68 61 80 78 51 85",
          pearl,
        ) +
          eye(58, 38, 4) +
          dot(76, 48, 2, navy),
        dot(27, 34, 17, "#ffdaa6") + star(81, 24, 7),
      ),
    "bazhu-dryfall": () =>
      scene(
        ["#ffb64e", "#ff7443", "#c41d46"],
        path("M9 33L91 22V34L9 45Z", night) +
          path("M18 43L35 41L28 87H6ZM65 36L82 34L94 87H74Z", navy) +
          path("M35 41L65 36L74 87H28Z", ["#fffcf6", "#74e4ff", "#0088ff"]) +
          path("M0 78Q20 85 39 78T76 78T100 78V100H0", blue),
        sun(40, 30, 18),
      ),
    "bazhu-dustfall": () =>
      scene(
        ["#ff6940", "#ffae48", "#ffe2a1"],
        turn(
          -13,
          rect(14, 39, 54, 26, 13, night) +
            path("M49 41H58Q67 41 67 54H49Z", ice) +
            line("M33 41L12 30V45M38 39V29M14 28H78", ink, 5) +
            line("M26 73H62Q68 73 70 69M35 63V72M53 63V72", ink, 4),
        ),
        sun(67, 38, 25) + path("M0 86Q21 77 45 83T103 73V100H0", peach),
      ),
    "bazhu-musa": () =>
      scene(
        night,
        turn(
          -10,
          path(
            "M13 52Q58 88 69 24L76 18L82 23L78 29C89 82 35 103 13 52",
            gold,
          ) +
            path("M13 52Q58 83 69 24Q70 53 52 64Q32 76 13 52", snow) +
            path("M73 25Q49 20 51 9Q72 9 73 25", mint),
        ),
        star(34, 32, 10, gold),
      ),
    "bazhu-northern-tour": () =>
      scene(
        ["#ff9772", "#fe4451", "#d01654"],
        dot(25, 36, 12, pearl) +
          dot(75, 36, 12, pearl) +
          oval(50, 56, 33, 31, pearl) +
          eye(35, 51) +
          eye(65, 51) +
          oval(50, 66, 15, 12, snow) +
          oval(50, 62, 8, 5, ink) +
          path("M36 32L30 10L43 19L50 7L57 19L70 10L64 32Z", gold),
      ),
    "bazhu-pelican-svg": () =>
      scene(
        porcelain,
        tire(28, 66) +
          tire(72, 66) +
          line(
            "M28 66L43 42H64L50 66H28M72 66L61 31H71M50 66L40 33H33",
            "#04b293",
            5,
          ) +
          path("M34 32C28 8 56 6 55 26L47 37Z", blue) +
          path("M48 24L72 22Q68 38 48 32Z", gold) +
          eye(47, 20, 2.5),
      ),
    "bazhu-petal-tide": () =>
      scene(["#7478ff", "#be77fa", "#ff7ea6"], blossom()),
    "bazhu-sea-breeze": () =>
      scene(
        arctic,
        pelican() +
          path("M26 24Q30 7 46 8Q62 8 66 21L76 21Q78 25 72 25H26Z", ruby) +
          rect(26, 21, 43, 4, 2, snow),
        sea(),
      ),
    "bazhu-sunchaser": () =>
      scene(
        ["#1baebc", "#036684", "#112349"],
        path("M10 63H90L74 80H27Z", pearl) +
          path("M46 12V56H14Z", gold) +
          path("M54 22L83 56H54Z", pearl),
        sun(73, 25, 12) + path("M0 80Q22 75 49 81T100 78V100H0Z", mint),
      ),
    "bazhu-tide-rider": () =>
      scene(
        ["#ffac62", "#ff7e59", "#ec3680"],
        pelican() + path("M0 82Q20 88 53 73T100 66V100H0", arctic),
        sun(70, 30, 19),
      ),
    "bazhu-trackshift": () =>
      scene(
        night,
        turn(
          -18,
          path("M10 68L28 35Q32 29 42 29H60Q72 29 91 64Q90 69 76 69Z", blue) +
            path("M39 37H64L78 51H30Z", ice) +
            line("M12 74H73M29 61H44", snow, 4) +
            line("M16 51H5M21 41H12", "#ff576a", 4),
        ),
      ),
    "bazhu-undertow": () =>
      scene(
        night,
        path("M22 68L37 22H63L78 68Z", ["#fffcbd", "#f09e49", "#242144"]) +
          rect(33, 17, 34, 10, 5, pearl) +
          rect(21, 49, 58, 29, 5, peach) +
          repeat(5, (i) => rect(28 + i * 10, 53, 4, 21, 2, "#ac2142")),
        line("M23 20L16 32M85 29L78 41M13 46L8 55", "#4673b7", 3),
      ),
  };
}

export function appIcon(slug, rounded = false) {
  const { layers, paints } = canvas()[slug]();
  const mask = rounded
    ? '<clipPath id="mask"><rect width="100" height="100" rx="22"/></clipPath>'
    : "";
  const body = rounded ? `<g clip-path="url(#mask)">${layers}</g>` : layers;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${paints}${mask}<filter id="lift" x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB"><feDropShadow dy="2" dx="0" stdDeviation="2" flood-color="#08143d" flood-opacity=".23"/></filter></defs>${body}</svg>\n`;
}
