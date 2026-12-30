// Original drawings for channel title cards. All geometry is in a 400 × 360
// viewBox. The player drives the separate moving parts from scene time.
(function () {
  const ext = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const ink = "#111b2f",
    paper = "#fff6de",
    sun = "#ffbc45",
    coral = "#ff695f",
    mint = "#66e1c5",
    blue = "#7685ff",
    accent = "var(--accent)";
  const path = (d, fill = "none", sw = 7, stroke = ink) =>
    `<path stroke="${stroke}" d="${d}" fill="${fill}" stroke-width="${sw}"/>`;
  const rect = (x, y, w, h, r, fill) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const dot = (x, y, r, fill, sw = 7, stroke = ink) =>
    `<circle stroke="${stroke}" cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke-width="${sw}"/>`;
  const group = (key, parts) => `<g data-part="${key}">${parts}</g>`;
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
  const glint = (x, y, r = 28) =>
    `<g transform="translate(${x} ${y}) scale(${r / 30})">${path("M0 -32 Q3 -4 28 0 Q4 3 0 32 Q-3 3 -28 0 Q-3 -4 0 -32Z", paper, 4)}</g>`;
  // Anonymous people and list rows deliberately carry no generated names or addresses.
  const profile = (x, y, color) =>
    `<g transform="translate(${x} ${y})">` +
    rect(0, 0, 142, 194, 20, paper) + rect(12, 12, 118, 118, 14, color) +
    path("M29 119q42-76 84 0Z", blue) + dot(71, 57, 29, sun) +
    path("M43 52q3-46 55-20l4 21-16-11-17 11-5-10Z", ink) +
    path("M60 59v1m21-1v1M65 72q7 5 13 0", "none", 4) +
    path("M27 151h85m-85 20h48") + "</g>";
  const ledger = (x, y, width) =>
    rect(x, y, width, 215, 18, paper) +
    repeat(4, (i) => {
      const top = y + 18 + 48 * i;
      const row = rect(x + 12, top, width - 24, 34, 9, i % 2 ? accent : paper) +
        dot(x + 30, top + 17, 6, i % 2 ? coral : blue, 4) +
        path(`M${x + 50} ${top + 17}h${width - 82}`, "none", 5);
      return i % 2 ? group(i === 1 ? "row1" : "row2", row) : row;
    });
  const question = group("bubble", dot(200, 177, 52, sun) +
    path("M182 157c0-26 43-23 37 2-3 13-19 9-19 28m0 17v1", "none", 10));
  const browser = () =>
    rect(37, 59, 326, 236, 22, paper) + rect(37, 59, 326, 52, 17, accent) +
    dot(65, 85, 7, coral, 4) + dot(89, 85, 7, sun, 4) + dot(113, 85, 7, mint, 4) +
    rect(143, 73, 193, 24, 12, paper) +
    path("M69 145h142m-142 34h76m30 0h138M69 213h144m28 0h71M69 247h70m30 0h103", "none", 10);
  // Collapse the selected tab and its page together, revealing the other page.
  const tabs = (restore) =>
    rect(28, 51, 344, 252, 22, blue) +
    path("M28 118h17V90q0-18 18-18h110q18 0 18 18v28h181v163q0 22-22 22H50q-22 0-22-22Z", paper) +
    dot(71, 96, 10, mint, 5) + path("M96 96h37m23-7 14 14m0-14-14 14", "none", 6) +
    path("M61 146h166m-166 28h96m22 0h76", "none", 10) +
    rect(60, 205, 82, 67, 10, mint) + path("M166 215h161m-161 26h84m-84 26h128", "none", 9) +
    path("M281 118v64l22-16 22 16v-64Z", sun) +
    group(restore ? "restoring" : "closing",
      path("M28 118h177V90q0-18 18-18h112q18 0 18 18v28h19v163q0 22-22 22H50q-22 0-22-22Z", paper) +
      dot(231, 96, 10, sun, 5) + path("M255 96h37") +
      dot(326, 95, 18, coral, 5) + path("M320 89l12 12m0-12-12 12", "none", 5, paper) +
      rect(57, 142, 286, 104, 12, accent) + dot(277, 172, 18, sun, 5) +
      path("M68 246l78-84 79 84Z", blue) + path("M145 246l80-63 89 63Z", mint) +
      path("M64 273h95m23 0h75", "none", 10)) +
    (restore
      ? group("undo", dot(319, 263, 55, mint) +
        path("M298 248h26a19 19 0 1 1 0 38h-11m0-54-17 16 17 16", "none", 11))
      : group("click", path("M326 95l-38 73 31-4 12 34 21-8-13-34 29-16Z", sun)));
  const highlightedPage = (query) => {
    const word = (x, y) => query
      ? `<text x="${x}" y="${y + 9}" text-anchor="middle" stroke="none" fill="${ink}" font-size="29" textLength="${Math.min(161, query.length * 15)}" lengthAdjust="spacingAndGlyphs" style="text-shadow:none">${query}</text>`
      : path(`M${x - 52} ${y}h104`, "none", 10);
    return rect(29, 49, 342, 255, 22, paper) + rect(29, 49, 342, 73, 20, accent) +
      dot(72, 80, 15, paper) + path("M83 91l13 13", "none", 9) +
      rect(117, 62, 227, 47, 13, paper) + word(223, 85) +
      group("revealWord", path("M133 66h196v39H133Z", paper, 0) +
        path("M133 72v27", "none", 5)) +
      path("M57 150h134m26 0h120M57 187h80M57 223h72m25 0h184M266 262h72", "none", 9) +
      group("highlight1", rect(156, 166, 187, 42, 7, sun)) + word(250, 187) +
      group("highlight2", rect(55, 241, 187, 42, 7, sun)) + word(149, 262);
  };
  // Local story props share the opener palette. Each articulated part is
  // evaluated at the current time, including the skyline and clock hands.
  const coin = (x, y, r) => dot(x,y,r,sun,5) + dot(x,y,r*.7,"none",3,"#c57332") +
    path(`M${x-r*.24} ${y-r*.23}l${r*.48} ${-r*.22}`,"none",4,paper);
  const city = (x,y,paint) => repeat(6, i => {
    const h = [45,72,41,96,66,47][i];
    const left = x + i * 41;
    return rect(left, y-h, 42, h, 1, paint) + repeat(3, n =>
      path(`M${left+10+n*10} ${y-h+12}v7`,"none",4,n===i%3?sun:paper));
  });
  const carriage = (x,y) => rect(x,y,91,73,12,paper) +
    rect(x+1,y+3,89,17,6,coral) + rect(x+4,y+57,83,10,4,accent) +
    repeat(3,i=>rect(x+9+26*i,y+27,21,19,3,blue)) +
    repeat(2,i=>dot(x+20+49*i,y+75,10,ink));
  const stack = (x,y,n) => repeat(n,i=>rect(x+(i%3)*2,y-14*i,79,17,7,sun) +
    path(`M${x+13} ${y+9-i*14}h16`,"none",3,paper));
  const seat = (x,color) => rect(x+9,221,68,66,9,ink) +
    rect(x,139,86,100,23,color) + rect(x+9,137,68,33,8,paper) +
    path(`M${x+16} 185v23m54-23v23`,"none",5,paper) +
    rect(x-4,219,94,43,16,color) + rect(x-9,256,104,20,6,ink);
  const subjects = {
    "rail-ticket": () => group("ticket",
      '<g transform="rotate(-12 200 180)">' +
      path("M54 83H346Q362 83 362 99V154a25 25 0 0 0 0 50v51q0 17-16 17H54q-17 0-17-17v-51a25 25 0 0 0 0-50V99Q37 83 54 83Z",paper) +
      rect(53,98,217,38,9,coral) + dot(76,117,7,sun,4) +
      dot(247,117,7,mint,4) + path("M87 117h151","none",4,paper) +
      rect(75,154,77,77,18,accent) + rect(86,165,55,29,6,ink) +
      dot(94,213,7,sun,3) + dot(132,213,7,sun,3) +
      path("M94 232l-12 16m49-16 12 16M176 159h79m-79 21h48m-48 19h77") +
      repeat(16,i=>path(`M${175+i*5} 219v27`,"none",i%3?2:5)) +
      repeat(8,i=>path(`M285 ${97+i*22}v10`,"none",3)) +
      path("M305 112h34m-34 14h34m-34 14h22") +
      group("stamp",dot(318,216,29,mint,5)+path("M305 216l9 9 17-20")) +
      "</g>"),
    savings: () => rect(94,97,212,207,45,"#c8f8ed") +
      rect(107,84,186,39,12,accent) + path("M147 85h106") +
      path("M115 165v-13q0-10 14-10","none",9,paper) +
      group("deposit",coin(207,61,25)) +
      stack(132,262,4)+stack(197,263,6)+coin(160,241,38)+coin(231,248,31)+
      rect(146,132,100,52,8,paper)+path("M197 172l-19-16a10 10 0 0 1 19-7a10 10 0 0 1 19 7Z",coral,4),
    coins: () => stack(74,267,5)+stack(242,268,9)+stack(159,272,7)+
      group("toss",coin(178,123,48))+coin(262,250,47)+glint(284,92,21),
    clock: () => path("M68 44h253M207 48v36m-44-36v36","none",12) +
      dot(186,187,126,coral)+dot(186,187,109,paper,5) +
      repeat(12,i=>`<g transform="rotate(${i*30} 186 187)">`+
        path("M186 91v10","none",i%3?4:8)+"</g>") +
      path("M186 187l-46-34m46 34 40-66","none",12) +
      group("secondHand",path("M186 210V106","none",5,coral)) +
      dot(186,187,10,sun,4)+glint(318,103,23),
    "window-seats": () => rect(42,53,316,248,33,paper)+
      rect(65,72,270,146,20,blue)+dot(271,112,28,sun,5)+
      path("M66 175l60-62 56 52 34-27 42 24 39-26 36 35v44H66Z",mint)+
      path("M200 78v115","none",10)+seat(85,accent)+group("unfold",seat(228,coral)),
    train: () => dot(269,113,53,sun,5) + group("skyline",city(92,204,blue)) +
      group("trainRide",carriage(42,171)+carriage(138,171)+
        path("M230 173h65q21 0 33 19l35 40q9 16-14 16H230Z",paper) +
        path("M276 184h44l25 30h-58Z",accent,5) + rect(235,188,23,42,5,coral) +
        path("M273 232h71","none",7,coral)+dot(254,248,11,ink)+dot(326,248,11,ink)) +
      path("M29 263h340")+group("tracks",path("M66 280h99m35 0h28m23 0h79","none",7,sun)),
    "tab-close": () => tabs(false),
    "tab-restore": () => tabs(true),
    "page-highlight": highlightedPage,
    "address-bar": () => browser() +
      path("M161 85h62m14 0h32", "none", 6) +
      group("pointer", path("M284 92l9 76 19-18 18 30 18-11-19-30 24-6Z", sun)),
    "address-entry": () => browser() +
      rect(144, 72, 194, 26, 12, blue) +
      group("typing", path("M159 85h129", "none", 7, paper)) +
      group("caret", path("M301 77v16", "none", 5, paper)) +
      group("press", rect(253, 195, 116, 91, 16, mint) +
        path("M339 218v28h-57m18-17-18 17 18 17", "none", 11)),
    "page-search": () => browser() + group("search",
      path("M274 212l59 59", "none", 34) + path("M274 212l59 59", sun, 19, coral) +
      dot(231, 169, 66, mint, 10) + path("M190 169h80m-62-19h46m-53 38h60", "none", 9)),
    "page-match": () => browser() +
      rect(167, 164, 83, 30, 6, sun) + rect(66, 232, 83, 30, 6, sun) +
      group("match", rect(167, 164, 83, 30, 6, coral) + path("M181 179h55", "none", 6, paper)) +
      group("press", rect(261, 225, 117, 85, 15, blue) +
        path("M348 249v22h-56m15-15-15 15 15 15", "none", 10, paper)),
    updates: () =>
      rect(107, 22, 186, 316, 32, ink) + rect(117, 33, 166, 294, 23, paper) +
      rect(169, 40, 62, 11, 5, ink) + rect(131, 87, 138, 136, 23, accent) +
      path("M200 184v-62m-29 26 29-29 29 29M163 198h74", "none", 11) +
      repeat(4, (i) => group("light" + i, dot(149 + 34 * i, 258, 11, mint, 5))) +
      path("M173 313h54"),
    profiles: () => group("flip1", profile(43, 83, mint)) + group("flip2", profile(215, 83, mint)),
    paused: () => profile(43, 83, blue) + profile(215, 83, blue) +
      group("pause", dot(200, 181, 51, coral) + path("M186 161v40m28-40v40", "none", 13, paper)),
    "guest-list": () => ledger(64, 70, 272) +
      group("search", path("M266 227l55 55", "none", 26) + dot(236, 196, 55, "none", 13)),
    "identity-check": () => profile(24, 80, mint) + ledger(238, 70, 140) + question,
    reveal: () => group("third", profile(129, 27, coral)) +
      profile(44, 134, mint) + profile(214, 134, mint),
    question: () => `<g transform="translate(-190 -148) scale(1.95)">${question}</g>`,
    tech: () =>
      repeat(5, (i) => {
        const a = 106 + i * 37;
        return path(`M${a + 20} 48v260 M64 ${a}h272`, "none", 14);
      }) +
      rect(92, 73, 216, 209, 30, accent) +
      rect(110, 90, 181, 173, 21, ink) +
      group(
        "cursor",
        path(
          "M170 141l-38 36 38 35M230 141l38 36-38 35M212 124l-25 106",
          "none",
          13,
          mint,
        ),
      ) +
      group("spark", glint(306, 79, 38)),
    food: () =>
      group(
        "steam",
        path(
          "M141 121c33-20-25-40 4-66M199 116c31-21-22-48 5-75M254 120c31-22-22-36 4-65",
          "none",
          10,
          paper,
        ),
      ) +
      path(
        "M83 173c-29-26-68 7-42 33l53 10M318 173c29-26 68 7 42 33l-53 10",
        sun,
      ) +
      path("M68 161h265q-4 117-91 138h-86Q74 279 68 161Z", coral) +
      path("M89 212Q200 242 312 212M121 277h158", "none", 8) +
      group(
        "lid",
        rect(164, 87, 73, 45, 19, sun) +
          path("M76 155Q107 105 200 105Q295 105 325 155Z", accent) +
          rect(57, 148, 287, 27, 12, paper) +
          path("M123 135l27-9"),
      ),
    travel: () =>
      group("sun", dot(257, 113, 71, sun)) +
      path("M40 252L155 73l77 104 45-54 90 130Z", mint) +
      path("M115 133l40-60 42 56-30-8-18 17-13-15Z", paper) +
      path("M55 250Q160 207 213 234T349 243L311 290H102Z", blue) +
      group(
        "boat",
        path("M91 232h188l-35 38H117Z", coral) +
          path("M175 231V112l-71 100h71", paper) +
          path("M189 136l60 76h-60Z", sun),
      ) +
      path("M88 291h175m12-12h40m-192 26h80", "none", 6),
    review: () =>
      path("M147 136V89c0-64 106-64 106 0v47", "none", 18) +
      path("M89 108h212l27 187H65Z", accent) +
      path("M89 108l23 40-8 147H65Z", blue) +
      group(
        "check",
        dot(215, 199, 62, paper) + path("M184 199l23 22 40-47", "none", 15),
      ) +
      group("spark", glint(312, 102, 34)),
    mystery: () =>
      rect(80, 71, 206, 220, 10, sun) +
      rect(96, 56, 206, 216, 10, paper) +
      path("M123 87h98m-98 26h145m-145 25h122m-122 98h130") +
      group(
        "search",
        path("M248 219l79 77", "none", 34) +
          path("M248 219l79 77", "none", 17, coral) +
          dot(200, 173, 87, accent) +
          dot(200, 173, 72, paper) +
          path("M145 177q55-67 110 0-55 65-110 0Z", mint) +
          dot(200, 176, 22, ink) +
          dot(194, 170, 6, paper, 0),
      ),
    business: () =>
      rect(73, 210, 49, 76, 7, mint) +
      rect(138, 164, 49, 122, 7, blue) +
      rect(203, 112, 49, 174, 7, accent) +
      group(
        "rise",
        path("M55 151l100-73 42 12 79-53M241 39l35-2-9 36", "none", 12),
      ) +
      group(
        "coin",
        dot(277, 214, 85, sun) +
          dot(277, 214, 65, "none", 5) +
          path(
            "M302 188q-4-10-26-9c-31 1-34 34 2 35 34 1 33 35-2 35q-19 1-26-10m27-73v95",
            "none",
            11,
          ),
      ),
    science: () =>
      dot(198, 178, 112, coral) +
      path("M96 143q102-10 153-64q35 17 48 57Q203 211 86 184Z", sun) +
      path(
        "M86 173c-143 96-14 124 150 55 145-61 190-151 48-120l14 25c86-19 3 50-81 78-148 49-190 27-132-12Z",
        accent,
      ) +
      group("orbit", dot(303, 73, 24, paper) + dot(79, 265, 15, mint)) +
      group("spark", glint(303, 266)),
    language: () =>
      path("M46 100h308v189H46Z", blue) +
      path(
        "M200 108Q111 72 61 76v190q66-3 139 28 73-31 139-28V76q-65-5-139 32Z",
        paper,
      ) +
      path(
        "M200 108v180M87 132l80 16M87 165l80 16M87 198l56 11M238 209l77-14M238 239l64-12",
      ) +
      group(
        "bubble",
        path(
          "M228 46h89q31 0 31 31v47q0 26-31 26h-51l-46 32 9-32q-31 0-31-26V77q0-31 30-31Z",
          accent,
        ) +
          dot(235, 99, 7, ink) +
          dot(272, 99, 7, ink) +
          dot(309, 99, 7, ink),
      ),
    sports: () =>
      path("M72 292h257m-177 17h103", "none", 8) +
      group(
        "ball",
        dot(199, 183, 103, paper) +
          path("M198 144l40 28-16 46h-47l-15-46Z", ink) +
          path(
            "M198 144v-39m40 67 39-15m-56 61 27 35m-73-35-27 35m12-81-39-15",
          ) +
          repeat(
            5,
            (i) =>
              `<g transform="rotate(${i * 72} 199 183)">${path("M170 88Q199 78 228 88l-9 18h-40Z", ink, 4)}</g>`,
          ),
      ),
    gaming: () =>
      path("M201 135V83q0-37 36-37h42", "none", 12) +
      path(
        "M110 96h180q32 0 47 61l24 94c11 55-43 69-74 28l-32-41H145l-32 41c-31 41-85 27-74-28l24-94q15-61 47-61Z",
        accent,
      ) +
      path("M101 135h28v25h25v28h-25v25h-28v-25H76v-28h25Z", ink) +
      rect(178, 195, 44, 12, 6, paper) +
      group("press", dot(261, 191, 21, coral) + dot(306, 156, 21, sun)) +
      group("spark", glint(306, 82)),
    culture: () =>
      rect(67, 54, 269, 255, 29, accent) +
      rect(80, 63, 244, 219, 19, coral) +
      group(
        "disc",
        dot(191, 170, 102, ink) +
          dot(191, 170, 81, "none", 3, blue) +
          dot(191, 170, 43, sun) +
          dot(191, 170, 10, paper) +
          path("M120 170q0-40 36-61", "none", 10, paper),
      ) +
      path("M302 90v90l-43 31", "none", 12) +
      dot(302, 91, 15, paper) +
      rect(239, 201, 32, 21, 6, paper),
    motivation: () =>
      group(
        "leaves",
        path(
          "M201 225v-95Q202 74 112 63q-7 78 89 94m0-26q15-81 111-85-1 104-111 104M200 200q-15-57-107-42 23 68 107 42",
          mint,
        ) + path("M201 156l-59-63m61 51 74-65m-77 121-71-22"),
      ) +
      path("M121 216h158l-30 95H151Z", coral) +
      rect(105, 203, 190, 34, 10, sun) +
      group("spark", glint(296, 165)),
    news: () =>
      path(
        "M271 100h78v154q0 41-41 41H89q-35 0-35-41V67h219v178q0 50 35 50",
        paper,
      ) +
      rect(81, 95, 159, 34, 3, ink) +
      rect(81, 154, 76, 68, 3, coral) +
      path("M179 161h60m-60 26h60m-60 26h60M81 254h157m73-121v102") +
      group(
        "bubble",
        dot(299, 92, 55, accent) + path("M271 92h56m-28-28v56", "none", 12),
      ),
    craft: () =>
      path("M51 98h207l50 50v149H51Z", paper) +
      path("M258 98v50h50", accent) +
      path("M91 254l17-74 46 38 14-55 32 43", "none", 9) +
      group(
        "pencil",
        path(
          "M145 266l25-72L309 45q17-16 34 0l17 17q14 13-2 29L219 239Z",
          sun,
        ) +
          path("M170 194l49 45-74 27Z", paper) +
          path("M145 266l12-31 17 18Z", ink) +
          path("M281 75l47 48 30-32q16-15 2-29l-17-17q-16-16-34 0Z", coral) +
          path("M201 206l102-107"),
      ),
  };

  const progress = (t, start) => Math.min(1, Math.max(0, (t - start) * 3));
  const flip = (t, x) =>
    `translate(${x} 0) scale(${0.02 + 0.98 * progress(t, 0)} 1) translate(${-x} 0)`;
  const motion = {
    ticket: t => `rotate(${3*Math.sin(2.1*t)} 200 180)`,
    stamp: t => `translate(318 216) scale(${progress(t,.18)}) translate(-318 -216)`,
    deposit: t => `translate(0 ${165*progress(t,.38)**2 - 8*Math.sin(Math.PI*progress(t,.72))})`,
    toss: t => `translate(178 ${113-25*Math.sin(3*t)}) scale(${.19+.81*Math.abs(Math.cos(3*t))} 1) translate(-178 -123)`,
    secondHand: t => `rotate(${(Math.floor(t)+progress(t%1,0))*6+78} 186 187)`,
    unfold: t => `translate(271 271) scale(1 ${.12+.88*(1-(1-progress(t,.15))**3)}) translate(-271 -271)`,
    skyline: t => `translate(${-32*Math.sin(t*.67)} 0)`,
    trainRide: t => `translate(${8*Math.sin(t*1.5)} ${1.8*Math.sin(t*12)})`,
    tracks: t => `translate(${28*Math.cos(t*3)} 0)`,
    click: (t) => `translate(${-74 * (1 - progress(t, 0.36))} ${84 * (1 - progress(t, 0.36))})`,
    closing: (t) => `translate(326 95) scale(${1 - progress(t, 0.72)}) translate(-326 -95)`,
    restoring: (t) => `translate(326 95) scale(${progress(t, 0.52)}) translate(-326 -95)`,
    undo: (t) => `rotate(${60 * (1 - progress(t, 0.3))} 319 263)`,
    revealWord: (t) => `translate(329 0) scale(${1 - progress(t / 2, 0.13)} 1) translate(-329 0)`,
    highlight1: (t) => `translate(156 0) scale(${progress(t, 0.95)} 1) translate(-156 0)`,
    highlight2: (t) => `translate(55 0) scale(${progress(t, 1.15)} 1) translate(-55 0)`,
    pointer: (t) => `translate(${-23 * (1 - progress(t, 0.25))} ${53 * (1 - progress(t, 0.25))})`,
    typing: (t) => `translate(159 0) scale(${0.08 + 0.92 * progress(t / 3, 0.15)} 1) translate(-159 0)`,
    caret: (t) => `translate(${-119 * (1 - progress(t / 3, 0.15))} 0)`,
    match: (t) => {
      const step = progress(t, 0.55);
      return `translate(${-101 * step} ${68 * step})`;
    },
    flip1: (t) => flip(t - 0.15, 114),
    flip2: (t) => flip(t - 0.53, 286),
    pause: (t) => `translate(0 ${-85 * (1 - progress(t, 0.35))})`,
    third: (t) => `translate(0 ${106 * (1 - progress(t, 0.6))})`,
    row1: (t) => `translate(${12 * progress(t, 0.25)} 0)`,
    row2: (t) => `translate(${12 * progress(t, 0.6)} 0)`,
    cursor: (t) => `translate(${Math.sin(t * 4) * 8} 0)`,
    spark: (t) => `translate(0 ${6 * Math.sin(t * 4)})`,
    steam: (t) => `translate(${Math.sin(t * 7) * 6} ${-10 * Math.sin(t * 4)})`,
    lid: (t) => `rotate(${-4 * (1 + Math.sin(t * 6))} 80 154)`,
    sun: (t) => `translate(0 ${16 * Math.exp(-2 * t)})`,
    boat: (t) =>
      `translate(${10 * Math.sin(2 * t)} 0) rotate(${3 * Math.sin(t * 4)} 180 231)`,
    check: (t) => `rotate(${-20 * Math.exp(-4 * t) * Math.cos(8 * t)} 215 199)`,
    search: (t) => `translate(${Math.sin(3 * t) * 28} ${Math.cos(3 * t) * 17})`,
    rise: (t) => `translate(0 ${9 * Math.sin(4 * t)})`,
    coin: (t) => `rotate(${12 * Math.cos(t * 4)} 277 214)`,
    orbit: (t) => `rotate(${t * 38} 198 178)`,
    bubble: (t) => `translate(0 ${8 * Math.cos(t * 4)})`,
    ball: (t) => {
      const u = (t % 1.15) / 1.15;
      return `translate(0 ${-56 * 4 * u * (1 - u)}) rotate(${t * 75} 199 183)`;
    },
    press: (t) => `translate(0 ${8 * Math.max(0, Math.sin(t * 6))})`,
    disc: (t) => `rotate(${t * 105} 191 170)`,
    leaves: (t) => `rotate(${Math.sin(t * 3) * 5} 201 220)`,
    pencil: (t) =>
      `translate(${20 * Math.sin(4 * t)} ${-12 * Math.abs(Math.sin(8 * t))})`,
  };
  ext["illustrated-title"] = {
    // Reuse the episode clock across shots so the city keeps moving through
    // a cut. Overscan keeps all three aspect ratios covered on a camera push.
    storySet: () => {
      const skyline = (near) => repeat(58, column => {
        const i = column % 12;
        const x = 48*column, y = (near ? 980 : 914) - ((i*37+13)%72);
        const windows = repeat(6,j =>
          (i*13+j*7)%5 < 2 ? "" :
            `<rect x="${x+9+10*(j%3)}" y="${y+12+16*Math.floor(j/3)}" width="5" height="8" rx="1" fill="${(i+j)%4 ? "#ffd284" : "#8bd8e9"}" opacity="${near?.7:.39}"/>`);
        return `<rect x="${x}" y="${y}" width="49" height="320" fill="${near?"#0d162f":"#253057"}"/>`+windows;
      });
      const stars = repeat(95,i =>
        `<circle cx="${i*347%1920}" cy="${i*137%770}" r="${1+i%3*.55}" opacity="${.22+.065*(i%6)}" fill="#ffe5b1"/>`);
      return {
        bg: "#0c122c", screen: "", css: "",
        world: `<div style="position:absolute;inset:-120px;background:radial-gradient(ellipse at 52% 82%,#ef9063 0%,#72466a 12%,#242950 28%,#111d3b 60%,#090e21 92%)"></div>
          <svg width="1920" height="1080" viewBox="0 0 1920 1080" style="position:absolute;overflow:visible" aria-hidden="true">
            ${stars}<g data-skyline="far">${skyline(false)}</g><g data-skyline="near">${skyline(true)}</g>
            <path d="M-100 1022H2020m-2120 20H2020" stroke="#38456a" fill="none" stroke-width="6"/>
          </svg>`,
        setup(root,{sceneStart}) {
          const far = root.querySelector('[data-skyline="far"]');
          const near = root.querySelector('[data-skyline="near"]');
          return t => {
            const time = sceneStart+t;
            far.setAttribute("transform",`translate(${-60-(time*9)%576})`);
            near.setAttribute("transform",`translate(${-60-(time*29)%576})`);
          };
        },
      };
    },
    css: (p) => `
 .${p}-opener {display:grid;align-items:center;box-sizing:border-box;font:700 1em "DM Sans",sans-serif;color:#fff9ef;text-shadow:0 .07em .35em #050819;isolation:isolate;}
 .${p}-opener figure {position:relative; margin:0;display:grid;align-items:center;justify-items:center;height:100%;width:100%;min-height:0}
 .${p}-opener svg {position:absolute;width:100%;height:100%;filter:drop-shadow(0 .13em 0 #0a1328aa)}
 .${p}-opener article {min-width:0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:.54em}
 .${p}-opener header {font-size:.73em;letter-spacing:.06em;overflow-wrap:anywhere;line-height:1.18;text-transform:uppercase;max-width:100%}
 .${p}-opener header span {border-radius:100px;margin-inline-end:.55em;background:var(--accent);color:var(--ink);padding:.16em .52em;font-weight:800;display:inline-block;text-shadow:none;letter-spacing:0}
 .${p}-opener h1 {max-width:100%;margin:0;font:400 var(--headline)/.99 "Bebas Neue",sans-serif;overflow-wrap:anywhere;text-wrap:balance;white-space:pre-line;letter-spacing:.005em;text-transform:uppercase}
 .${p}-opener i {display:block;height:.18em;width:3.5em;background:var(--accent);border-radius:.12em;transform-origin:left}
 .${p}-opener.wide {grid-template-columns:55% 45%}
 .${p}-opener.wide figure {grid-area:1/2}
 .${p}-opener.tall {grid-template-rows:50% 50%;text-align:center}
 .${p}-opener.tall article {align-items:center}
 .${p}-opener.tall i {transform-origin:center}
 .${p}-opener.wide.reverse {grid-template-columns:45% 55%}
 .${p}-opener.wide.reverse figure {grid-area:1/1}
 .${p}-opener.wide.reverse article {grid-area:1/2;padding-left:.6em}
 .${p}-opener.wide.focus {grid-template-columns:40% 60%}
 .${p}-opener.wide.focus article {align-items:center;text-align:center}
 .${p}-opener.tall.reverse figure {grid-area:2/1}
 .${p}-opener.tall.reverse article {grid-area:1/1}
 .${p}-opener.tall.focus {grid-template-rows:61% 39%}
 `,
    markup: (e, p, h) => {
      const { subject, episode, framing } = e.illustration;
      const wide = e.w > e.h * 1.4;
      const unit = Math.round(
        Math.min(e.w / (wide ? 30 : 18), e.h / (wide ? 14 : 22)),
      );
      const tone = h.color(e.accent, sun);
      const rgb = parseInt(tone.slice(1), 16);
      const luma =
        ((rgb >> 16) * 299 + ((rgb >> 8) & 255) * 587 + (rgb & 255) * 114) /
        1000;
      const art = subjects[subject](h.esc(e.illustration.query ?? ""));
      const badge = episode
        ? `<span>EP ${String(episode).padStart(2, "0")}</span>`
        : "";
      return `<div class="${p}-opener ${wide ? "wide" : "tall"}${framing ? " " + framing : ""}" data-opener="${subject}" style="width:${e.w}px;height:${e.h}px;--ink:${luma > 150 ? ink : paper};--accent:${tone};font-size:${unit}px;--headline:${Math.round(unit * (wide ? 3.45 : 2.75))}px">
 <figure><svg aria-hidden="true" viewBox="0 0 400 360" stroke="${ink}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
 <circle cx="200" cy="180" r="154" fill="${accent}" stroke="none" opacity=".16"/>
 <circle cx="200" cy="180" r="167" fill="none" stroke="${accent}" opacity=".75" stroke-width="2" stroke-dasharray="1 13"/>
 ${glint(67, 74, 16)}${glint(346, 249, 17)}${art}
 </svg></figure>
 <article>${e.kicker || episode ? `<header>${badge}${h.esc(e.kicker)}</header>` : ""}<h1>${h.esc(e.title)}</h1><i></i></article>
 </div>`;
    },
    setup: (node, e, c) => {
      const figure = node.querySelector("figure"),
        copy = node.querySelector("article"),
        rule = node.querySelector("i"),
        heading = node.querySelector("h1");
      const parts = Array.from(node.querySelectorAll("[data-part]"));
      const limit = e.h * (e.w > e.h * 1.4 ? 0.94 : e.illustration.framing === "focus" ? 0.38 : 0.49);
      // Refit when fonts are ready so the first frame and a seek use the same metrics.
      const fit = () => {
        heading.style.fontSize = "";
        let size = parseFloat(getComputedStyle(heading).fontSize);
        while (
          (copy.scrollHeight > limit ||
            copy.scrollWidth > copy.clientWidth + 1) &&
          size > 16
        ) {
          size = Math.max(16, Math.floor(size * 0.92));
          heading.style.fontSize = size + "px";
        }
      };
      fit();
      document.fonts.ready.then(fit);
      return (seconds) => {
        const t = e.illustration.still ? 0 : Math.max(0, seconds - c.tIn);
        const entry = e.illustration.still
          ? 1
          : 1 - Math.pow(1 - Math.min(t / 0.46, 1), 3);
        const travel = Math.min(1,t/Math.max(.1,c.DUR));
        const eased = travel*travel*(3-2*travel);
        const lens = e.illustration.still ? undefined : c.director?.camera;
        const camera = lens === "push" ? eased : lens === "release" ? 1-eased : 0;
        const size = (0.83 + 0.17 * entry) * (1 + .08 * camera);
        figure.style.transform = `translateY(${(1 - entry) * e.h * 0.09}px) scale(${size})`;
        rule.style.transform = `scaleX(${entry})`;
        copy.style.transform = `translateY(${(1 - entry) * e.h * 0.035}px)`;
        for (const part of parts) {
          const key = part.dataset.part;
          const time = e.illustration.still ? 2 : t;
          if (key.startsWith("light"))
            part.style.opacity = String(0.15 + 0.85 * progress(time, Number(key.slice(5)) * 0.28));
          else part.setAttribute("transform", motion[key](time));
        }
      };
    },
  };
})();
