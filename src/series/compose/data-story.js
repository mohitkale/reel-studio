// Every mark resolves to a supplied row or to a model metric at a discrete tick.
(function () {
  const ext = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const colors = [
    "#195f68",
    "#9d492b",
    "#504783",
    "#47733c",
    "#773c67",
    "#755d28",
  ];
  function symbol(i, x, y) {
    if (i % 3 === 0) return '<circle cx="' + x + '" cy="' + y + '" r="8"/>';
    if (i % 3 === 1)
      return (
        '<rect x="' + (x - 7) + '" y="' + (y - 7) + '" width="14" height="14"/>'
      );
    return '<path d="M' + x + " " + (y - 8) + 'l8 15h-16Z"/>';
  }
  function graph(data, period, esc) {
    const { rows, names, periods } = data,
      values = rows.filter((r) => r.value !== null).map((r) => r.value);
    const lo = Math.min(0, ...values),
      hi = Math.max(1, ...values),
      x = (p) =>
        58 +
        (820 * (p - periods[0])) / Math.max(1, periods.at(-1) - periods[0]),
      y = (v) => 186 - (144 * (v - lo)) / (hi - lo);
    let marks =
      '<path d="M58 ' +
      y(0) +
      'H892" stroke="#506361" stroke-width="2"/><g fill="#263f43" font-size="26"><text x="2" y="48">' +
      hi +
      '</text><text x="2" y="194">' +
      lo +
      "</text></g>";
    names.forEach((name, i) => {
      let prior;
      for (const t of periods) {
        if (t > period) break;
        const r = rows.find((row) => row.name === name && row.period === t);
        if (!r || r.value === null) {
          prior = undefined;
          continue;
        }
        const a = x(t),
          b = y(r.value);
        const line = prior
          ? '<path d="M' +
            prior.join(" ") +
            " L" +
            a +
            " " +
            b +
            '" stroke-width="4" stroke="' +
            colors[i] +
            '" ' +
            (i % 2 ? 'stroke-dasharray="10 6"' : "") +
            "/>"
          : "";
        marks +=
          '<g data-ref="' +
          esc(r.ref) +
          '" fill="' +
          colors[i] +
          '"><title>' +
          esc(r.name + " · " + r.value + " " + data.unit + " · " + r.ref) +
          "</title>" +
          line +
          symbol(i, a, b) +
          "</g>";
        prior = [a, b];
      }
    });
    return (
      '<svg viewBox="0 0 940 218" aria-label="Observed values by period">' +
      marks +
      "</svg>"
    );
  }
  function listing(data, period, view, esc) {
    let entries = data.names.map((name, i) => ({
      name,
      i,
      row: data.rows.find((r) => r.name === name && r.period === period),
    }));
    if (view === "ranked")
      entries = entries.sort(
        (a, b) =>
          (b.row?.value ?? -Infinity) - (a.row?.value ?? -Infinity) ||
          a.i - b.i,
      );
    const max = Math.max(1, ...data.rows.map((r) => Math.abs(r.value ?? 0)));
    return entries
      .map(({ name, i, row }) => {
        const v = row?.value,
          missing = v === undefined || v === null;
        const rank = missing
          ? null
          : entries.findIndex((x) => x.row?.value === v) + 1;
        const bar =
          view === "ranked" && !missing
            ? '<div class="data-track"><i style="left:' +
              (v < 0 ? 50 - (50 * Math.abs(v)) / max : 50) +
              "%;width:" +
              (50 * Math.abs(v)) / max +
              "%;background:" +
              colors[i] +
              '"></i></div>'
            : "";
        return (
          '<div class="data-entry" data-ref="' +
          esc(row?.ref ?? "") +
          '"><b>' +
          esc(
            (view === "ranked" && rank
              ? "#" + rank + " "
              : ["● ", "■ ", "▲ ", "○ ", "□ ", "△ "][i]) +
              name +
              (view === "map" && row?.region ? " (" + row.region + ")" : ""),
          ) +
          "</b> <span>" +
          esc(missing ? "No observation" : String(v) + " " + data.unit) +
          "</span>" +
          bar +
          "</div>"
        );
      })
      .join("");
  }
  ext["data-board"] = {
    css: (p) =>
      `.${p}-data{box-sizing:border-box;display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;gap:.25em;background:#eff1e7;color:#1d3841;border-top:.12em solid #377a74;padding:.5em .68em;font:550 var(--ds)/1.1 "DM Sans",sans-serif;overflow:hidden}.${p}-data h2{font-size:1.12em;margin:0}.${p}-data aside{font-size:.69em}.${p}-data main{min-height:0;display:flex;flex-direction:column;justify-content:center;gap:.25em}.${p}-data svg{flex:1 1 0;min-height:0;width:100%;max-height:62%}.${p}-data .data-list{font-size:.75em;display:grid;gap:.18em}.${p}-data[data-view="comparison"] .data-list{grid-template-columns:1fr 1fr;gap:.3em}.${p}-data[data-view="comparison"] .data-entry{border:2px solid #728982;padding:.4em}.${p}-data .data-entry span{font-variant-numeric:tabular-nums}.${p}-data .data-track{height:.25em;background:linear-gradient(to right,transparent 49.8%,#677b79 50%,transparent 50.2%);position:relative}.${p}-data .data-track i{position:absolute;height:100%}.${p}-data footer{font-size:.54em;line-height:1.17;border-top:2px solid #728982;padding-top:.35em;overflow-wrap:anywhere}`,
    markup: (e, p, h) => {
      const d = e.readings,
        view = e.chart.view,
        source =
          d.origin +
          (d.sampleSize === undefined ? "" : " · n = " + d.sampleSize);
      return (
        '<section class="' +
        p +
        '-data" data-view="' +
        view +
        '" data-series-chart style="width:' +
        e.w +
        "px;height:" +
        e.h +
        "px;--ds:" +
        Math.min(e.w / 15, e.h / 11, 64) +
        'px"><h2>' +
        h.esc(e.chart.title) +
        "</h2><aside data-period></aside><main>" +
        (view === "map"
          ? '<svg viewBox="0 0 900 430" aria-label="Regions · Natural Earth 5.1.2">' +
            window.seriesWorldLand(900, 430) +
            "</svg>"
          : "") +
        '<div data-marks></div><div class="data-list"></div></main><footer>' +
        h.esc(source) +
        "<br>" +
        h.esc(d.assumptions) +
        (view === "map" ? " · Natural Earth 5.1.2" : "") +
        "</footer></section>"
      );
    },
    setup: (node, e, c) => {
      const data = e.readings,
        view = e.chart.view,
        list = node.querySelector(".data-list"),
        area = node.querySelector("[data-marks]"),
        clock = node.querySelector("[data-period]"),
        regions = [...node.querySelectorAll("[data-region]")];
      const esc = (s) =>
        String(s).replace(
          /[&<>"']/g,
          (ch) =>
            ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&#39;",
            })[ch],
        );
      let last;
      return (t) => {
        const i = Math.max(
          0,
          Math.min(
            data.periods.length - 1,
            Math.floor(
              (data.periods.length * (t - c.tIn)) /
                Math.max(0.01, c.DUR - c.tIn),
            ),
          ),
        );
        if (last === i) return;
        last = i;
        const period = data.periods[i];
        clock.textContent = "Period " + period + " · " + data.unit;
        list.innerHTML = listing(data, period, view, esc);
        if (view === "line") {
          area.style.display = "contents";
          area.innerHTML = graph(data, period, esc);
        }
        if (view === "map")
          for (const el of regions) {
            const row = data.rows.find(
              (r) =>
                r.period === period &&
                r.region === el.dataset.region &&
                r.value !== null,
            );
            el.setAttribute(
              "fill",
              row ? colors[data.names.indexOf(row.name)] : "#e2e1d2",
            );
            el.setAttribute(
              "stroke-dasharray",
              row && data.names.indexOf(row.name) % 2 ? "4 2" : "none",
            );
            if (row) {
              el.dataset.ref = row.ref;
              el.setAttribute(
                "aria-label",
                row.region +
                  " · " +
                  row.name +
                  " · " +
                  row.value +
                  " " +
                  data.unit,
              );
            } else {
              delete el.dataset.ref;
              el.removeAttribute("aria-label");
            }
          }
      };
    },
  };
})();
