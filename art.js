// Shared inline SVG drawings. The same artwork is used for every screen density.
const iconPaths = {
  book: "M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14",
  history: "M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2",
  settings:
    "M10 2h4l.7 2.5 2 .9 2.3-1.1L21.7 8l-1.8 1.9.2 2.4 2 1.5-1.6 4-2.6-.2-1.7 1.6-.2 2.5H8l-.2-2.5-1.7-1.6-2.6.2-1.6-4 2-1.5.2-2.4L2.3 8 5 4.3l2.3 1.1 2-.9Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  calendar: "M3 7q0-3 3-3h12q3 0 3 3v11q0 3-3 3H6q-3 0-3-3ZM7 2v5m10-5v5M3 10h18M8 14h1m4 0h1m-6 3h1",
  prev: "m14 6-6 6 6 6",
  next: "m10 6 6 6-6 6",
  close: "M6 6l12 12M6 18 18 6",
  plus: "M12 5v14M5 12h14",
  flame: "M12 2c1 5-5 7-4 12-2-1-2-3-2-4-6 10 7 16 12 9 4-6-1-12-6-17Z",
  target: "M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 7-7m-2 2V4l3-3v3h3l-3 3Z",
  utensils: "M3 3v6a4 4 0 0 0 8 0V3M7 3v18m13 0V3q-5 3-5 11h5",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  edit: "M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Zm11-11 4 4",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  warning: "M10 4Q12 1 14 4L22 18Q23 21 20 21H4Q1 21 2 18ZM12 9v4m0 4h.01",
};
function icon(name) {
  return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' + iconPaths[name] + '"/></svg>';
}

const drawings = (() => {
  const round = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const ellipse = (x, y, rx, ry, fill, a = 0) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${a} ${x} ${y})" fill="${fill}"/>`;
  const path = (d, fill, stroke = "none", width = 2) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const line = (d, c, w) => path(d, "none", c, w);
  const grad = (id) => "url(#" + id + ")";
  const palettes = {
    red: ["#ff9961", "#fa4936", "#c82d2d"],
    green: ["#c9ee60", "#71bd38", "#1b8049"],
    yolk: ["#ffe977", "#ffb51a", "#f4800b"],
    berry: ["#ff9065", "#ed4625", "#ad2014"],
    bowl: ["#b4faf1", "#56c9b7", "#138077"],
    toast: ["#fff1ad", "#ffcd6e", "#ec8d34"],
    bread: ["#ffb048", "#df7c25", "#a64513"],
    white: ["#fff", "#fffdf6", "#e6d8c7"],
    fish: ["#ffc790", "#fc8855", "#eb4c30"],
    blue: ["#bde4ff", "#719ded", "#4568c0"],
  };
  const defs = Object.entries(palettes)
    .map(
      ([id, c]) =>
        `<radialGradient id="${id}" cx=".32" cy=".24" r=".8"><stop stop-color="${c[0]}"/><stop offset=".62" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient>`,
    )
    .join("");
  const apple =
    path("M50 29C6 7 8 69 36 83Q42 86 50 82C73 97 95 41 74 29Q64 22 50 29", grad("red")) +
    line("M50 32Q50 21 44 14", "#834229", 4) +
    path("M51 24Q53 7 76 10Q69 28 51 24", grad("green")) +
    line("M28 46Q29 37 37 36", "#ffd1a0", 4);
  const egg =
    ellipse(41, 45, 22, 33, grad("white"), -24) +
    ellipse(62, 60, 27, 23, "#efb578", -34) +
    ellipse(61, 56, 27, 22, grad("white"), -34) +
    ellipse(61, 56, 15, 13, grad("yolk"), -34) +
    ellipse(56, 51, 5, 3, "#fff587", -25);
  const banana =
    path("M21 69Q73 66 66 15l9-3 1 13C100 75 42 98 16 76Z", grad("yolk")) +
    path("M15 69Q56 56 62 29L60 17 68 15 71 27Q79 70 17 76Z", "#ffda37") +
    line("M22 70Q57 62 64 36", "#fff599", 4) +
    line("M62 16l6-2M14 71l2 5", "#915529", 5);
  const toastShape = "M19 42C-7 2 107 5 81 42V77Q81 86 70 86H29Q19 86 19 77Z";
  const toast =
    '<g transform="rotate(-13 50 50)">' +
    path(toastShape, grad("bread"), "#ad511b", 3) +
    '<g transform="translate(6 4) scale(.88)">' +
    path(toastShape, grad("toast")) +
    "</g>" +
    path("M32 43Q37 25 53 34C78 25 66 45 75 53Q80 69 59 68C37 85 14 57 32 43", grad("white"), "#e4a455", 2) +
    round(51, 51, 14, grad("yolk")) +
    ellipse(46, 46, 5, 3, "#fff38a", -35) +
    line("M24 25l3 2M66 75l4-2M32 72l-2-2", "#ce6e23", 2) +
    "</g>";
  const bowl = (color) =>
    path("M8 49Q13 84 42 86H58Q87 83 92 49Z", grad(color)) +
    line("M10 50Q50 57 90 50", "#e4fbeb", 5) +
    line("M20 61Q24 70 33 74", "#ffffff88", 4);
  const leaves =
    path("M18 52Q-5 28 20 28Q19 6 41 23Q56-2 61 29Q81 7 82 34Q101 34 86 54", grad("green"), "#46953b", 2) +
    line("M40 52 28 30M57 52 74 35M47 45 50 26", "#39813f", 3);
  const salad =
    leaves +
    round(29, 42, 12, grad("red")) +
    line("M24 40l3-3", "#ffe29e", 3) +
    ellipse(54, 42, 13, 17, "#358348", 40) +
    ellipse(54, 42, 10, 14, "#dcf883", 40) +
    line("M50 43l3-4M56 44l2-3", "#88c746", 2) +
    round(77, 45, 10, grad("berry")) +
    bowl("bowl");
  const fish =
    ellipse(50, 57, 47, 32, "#b9cbdc") +
    ellipse(50, 54, 47, 31, grad("white")) +
    ellipse(50, 54, 38, 24, "#e4e4e4") +
    '<g transform="translate(22 -1) scale(.74)">' +
    leaves +
    "</g>" +
    path("M15 55 58 33Q73 27 85 47L83 60 42 77Q25 78 15 65Z", "#78402e") +
    path("M15 54 58 30Q75 25 86 44L43 68Q23 67 15 54Z", grad("fish")) +
    line("M24 50q16-3 23 14M36 43q14-1 22 15M47 37q14 0 21 15M58 31q14 0 20 15", "#ffe4b7", 3) +
    path("M65 67 88 51A14 14 0 0 1 65 67", "#ffdb32", "#fff7b6", 3);
  const chicken =
    path("M39 67 25 80C27 93 11 95 11 84C0 77 11 68 19 73L32 59Z", grad("white"), "#d9a36a", 2) +
    path("M29 54C26 17 72 3 86 31C99 55 71 76 42 72Q27 69 29 54", grad("bread")) +
    line("M41 39q1 11 12 17M54 31q2 11 12 16M68 27q3 8 10 11", "#aa4719", 4) +
    line("M45 29q6-6 12-6", "#ffd489", 4);
  const grains = (white) =>
    Array.from({ length: 43 }, (_, i) => {
      const x = 14 + ((i * 17) % 72),
        y = 22 + Math.abs(x - 50) * 0.44 + ((i * 11) % 19);
      return ellipse(
        x,
        y,
        7,
        6,
        white ? grad("white") : ["#9c532b", "#d49656", "#aa632c", "#e2af6e"][i % 4],
        i * 23,
      );
    }).join("");
  return {
    defs,
    toast,
    salad,
    fish,
    apple,
    banana,
    egg,
    chicken,
    grain: grains(false) + bowl("bowl"),
    curd: grains(true) + bowl("blue"),
  };
})();
function foodArt(key) {
  return '<svg class="food" aria-hidden="true" viewBox="0 0 100 100">' + drawings[key] + "</svg>";
}
