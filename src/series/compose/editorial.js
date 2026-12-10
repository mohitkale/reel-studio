// Local editorial pages. All motion and emphasis are derived from the requested time.
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  X.editorial = {
    css: (p) => `
      .${p}-paper{box-sizing:border-box;position:relative;overflow:hidden;background:#f2eddf;color:#20303b;display:grid;grid-template-rows:auto 1fr auto;gap:.42em;padding:.68em .82em;border-top:.14em solid #c45c30;font:500 var(--ed-size)/1.12 "DM Sans",sans-serif}
      .${p}-paper[data-paper="vintage"]{background:#f3e9d2;color:#473c30;border-color:#9c703d}
      .${p}-paper[data-paper="editorial"]{background:#e7efeb;color:#193b4a;border-color:#307a70}
      .${p}-paper[data-paper="editorial"] h2{font-family:"DM Sans",sans-serif}
      .${p}-paper *{box-sizing:border-box}
      .${p}-paper h2{margin:0;font:700 1.12em/1.05 Georgia,serif;overflow-wrap:anywhere}
      .${p}-source{border-top:2px solid #7e817b;padding-top:.35em;font-size:.64em;line-height:1.12;overflow-wrap:anywhere}
      .${p}-body{min-height:0;display:flex;align-items:center;justify-content:center;gap:.3em;position:relative}
      .${p}-doc{padding:.6em .7em;background:#fffdf5;border-left:.1em solid #405d65;width:100%;font:1.04em/1.25 Georgia,serif;overflow-wrap:anywhere}
      [data-editorial="quote-highlight"] .${p}-doc{background:#263b40;color:#fcf8ee;border-left:0;border-top:.09em solid #be633c;font-style:italic;padding:.8em}
      [data-editorial="quote-highlight"] mark{color:#182c30}
      [data-editorial="document-markup"] .${p}-doc{box-shadow:.12em .14em #bdad91}
      .${p}-doc mark{background:transparent;color:inherit}
      .${p}-pair{display:grid;grid-template-columns:1fr 1fr;width:100%;gap:.3em}
      .${p}-side{min-width:0;padding:.55em;border-top:.1em solid #4a7883;background:#e0e6dd;font-size:.9em;overflow-wrap:anywhere}
      .${p}-side:last-child{background:#eee0c9;border-color:#ad5c39}
      .${p}-side small{display:block;margin-top:.35em;font-size:.8em}
      .${p}-chart{width:100%;display:grid;gap:.3em}
      .${p}-bar{border-bottom:.16em solid #35777d;padding-bottom:.08em;min-width:0;font-size:.84em;overflow-wrap:anywhere}
      .${p}-art{width:83%;height:70%;background:#d5e0d3;border:.07em solid #4f6d69;transform:rotate(-2deg);box-shadow:.17em .2em #b79b78}
      .${p}-cut{clip-path:polygon(4% 0,98% 3%,100% 91%,94% 100%,0 94%);background:#e4b07b;transform:rotate(1deg)}
      .${p}-caption{position:absolute;bottom:0;left:0;right:0;font-size:.64em;line-height:1.12}
      .${p}-tall .${p}-pair{grid-template-columns:1fr}
    `,
    markup: (e, p, h) => {
      const esc = h.esc,
        items = e.items || [];
      let body;
      if (
        e.treatment === "document-markup" ||
        e.treatment === "quote-highlight"
      ) {
        const t = e.excerpt,
          k = e.highlight ? t.indexOf(e.highlight) : -1;
        const excerpt =
          k < 0
            ? esc(t)
            : esc(t.slice(0, k)) +
              "<mark>" +
              esc(e.highlight) +
              "</mark>" +
              esc(t.slice(k + e.highlight.length));
        body = '<div class="' + p + '-doc">' + excerpt + "</div>";
      } else if (e.treatment === "chart-annotation") {
        const max = Math.max(1, ...items.map((i) => i.value));
        body =
          '<div class="' +
          p +
          '-chart">' +
          items
            .map(
              (i) =>
                "<div><div>" +
                esc(i.label) +
                '</div><div class="' +
                p +
                '-bar" style="width:' +
                Math.max(3, (i.value / max) * 100) +
                '%"><b>' +
                esc(String(i.value) + " " + i.unit) +
                "</b></div></div>",
            )
            .join("") +
          "</div>";
      } else if (e.treatment === "split-comparison") {
        body =
          '<div class="' +
          p +
          '-pair">' +
          items
            .map(
              (i) =>
                '<div class="' +
                p +
                '-side"><b>' +
                esc(i.label) +
                "</b><small>" +
                esc(i.text || "") +
                "</small></div>",
            )
            .join("") +
          "</div>";
      } else
        body =
          '<div class="' +
          p +
          "-art " +
          (e.treatment === "cutout-study" ? p + "-cut" : "") +
          '"></div>';
      const size = Math.min(e.w / 14, e.h / 10.8, 72);
      return (
        '<article data-editorial="' +
        e.treatment +
        (e.paperStyle ? '" data-paper="' + e.paperStyle : "") +
        '" class="' +
        p +
        "-paper " +
        (e.h > e.w ? p + "-tall" : "") +
        '" style="--ed-size:' +
        size +
        "px;width:" +
        e.w +
        "px;height:" +
        e.h +
        'px"><h2>' +
        esc(e.headline) +
        '</h2><div class="' +
        p +
        '-body">' +
        body +
        (e.caption
          ? '<div class="' + p + '-caption">' + esc(e.caption) + "</div>"
          : "") +
        '</div><footer class="' +
        p +
        '-source">' +
        esc(e.source) +
        "</footer></article>"
      );
    },
    setup: (node, e, c) => {
      const mark = node.querySelector("mark"),
        art = node.querySelector('[class*="-art"]'),
        at = c.T(e.emphasizeAt, 0);
      return (t) => {
        if (mark) {
          mark.style.backgroundColor = t >= at ? "#ffd16b" : "transparent";
          mark.style.color = t >= at ? "#20303b" : "inherit";
        }
        if (art && !e.reducedMotion)
          art.style.scale = String(
            1 + Math.min(1, Math.max(0, t - at)) * 0.025,
          );
      };
    },
  };
})();
