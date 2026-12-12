// A single zero-based scale for every date. A missing reading never contributes
// to the range and never inherits the preceding date's value.
(function () {
  function scale(rows, measure) {
    const max = Math.max(...rows.map((r) => Math.abs(r.value ?? 0)));
    const diverging = measure === "anomaly" || rows.some((r) => r.value < 0);
    const min = diverging && max ? -max : 0;
    const ratio = (value) => (max ? Math.abs(value) / max : 0);
    function color(value) {
      const end = value < 0 ? [19, 75, 156] : [183, 49, 14];
      const channels = [255, 244, 210].map((base, i) =>
        Math.round(base + (end[i] - base) * ratio(value)),
      );
      return "rgb(" + channels.join(", ") + ")";
    }
    return { min, max, color, ratio };
  }

  function svgElement(parent, tag, fields = {}) {
    const item = parent.ownerDocument.createElementNS(
      "http://www.w3.org/2000/svg",
      tag,
    );
    for (const [k, v] of Object.entries(fields)) item.setAttribute(k, v);
    parent.append(item);
    return item;
  }
  function missingPattern(layer, id) {
    const pattern = svgElement(svgElement(layer, "defs"), "pattern", {
      id,
      width: 10,
      height: 10,
      patternUnits: "userSpaceOnUse",
    });
    svgElement(pattern, "rect", { width: 10, height: 10, fill: "#e9eef1" });
    svgElement(pattern, "path", {
      d: "M-1 1L1 -1M0 10L10 0M9 11L11 9",
      stroke: "#445162",
      "stroke-width": 3,
    });
    return "url(#" + id + ")";
  }
  function legendKey(legend, data, measure, range) {
    const { min, max, color } = range;
    legend.dataset.min = min;
    legend.dataset.max = max;
    legend.setAttribute("role", "img");
    const doc = legend.ownerDocument;
    const heading = doc.createElement("strong");
    const source = doc.createElement("span");
    source.textContent =
      " · " +
      (data.sourceId.length > 35
        ? data.sourceId.slice(0, 32) + "…"
        : data.sourceId);
    source.title = data.sourceId;
    legend.append(heading, source, doc.createElement("br"));
    const ticks = data.rows.some((r) => r.value !== null) ? [min, 0, max] : [];
    for (const tick of new Set(ticks)) {
      const chip = doc.createElement("span");
      chip.dataset.swatch = "";
      chip.dataset.value = tick;
      chip.dataset.color = color(tick);
      chip.style.cssText =
        "display:inline-block;vertical-align:middle;width:1.35em;height:.7em;border:1px solid currentColor;margin-right:.25em";
      chip.style.backgroundColor = color(tick);
      legend.append(chip, String(tick) + " ");
    }
    const missing = doc.createElement("span");
    missing.style.cssText =
      "display:inline-block;vertical-align:middle;width:1.35em;height:.7em;border:1px solid currentColor;margin-right:.25em;background:repeating-linear-gradient(135deg,#e9eef1 0 4px,#445162 4px 7px)";
    legend.append(missing, "× Missing");
    const readings = doc.createElement("div");
    readings.style.fontVariantNumeric = "tabular-nums";
    legend.append(readings);
    return (date, values) => {
      heading.textContent = date + " · " + measure + " (" + data.unit + ")";
      // Keep dense tables compact on screen. Every observation is still
      // available through the accessible name and each individual mark.
      const summary = [];
      for (const value of values) {
        if (summary.join(" · ").length + value.length > 58) break;
        summary.push(value);
      }
      if (values.length > summary.length)
        summary.push("+" + (values.length - summary.length) + " more");
      readings.textContent = summary.join(" · ");
      legend.setAttribute(
        "aria-label",
        [heading.textContent, data.sourceId, ...values].join(" · "),
      );
    };
  }

  window.seriesGeoData = (node, map, c) => {
    const layer = node.querySelector("[data-readings]");
    const data = map.data,
      measure = map.measure ?? "value";
    const range = scale(data.rows, measure);
    const dates = [...new Set(data.rows.map((r) => r.date))].sort();
    const { playback } = map;
    const steps =
      playback && dates.filter((d) => d >= playback.from && d <= playback.to);
    const start = playback && c.T(playback.at, c.tIn);
    const selected = map.date ?? dates[0];
    const legend = node.querySelector("[data-geo-legend]");
    if (playback) {
      const windowLabel = legend.ownerDocument.createElement("div");
      windowLabel.textContent =
        playback.from +
        " → " +
        playback.to +
        " · " +
        (map.reducedMotion ? "Endpoints" : playback.secondsPerDate + "s/date");
      legend.append(windowLabel);
    }
    const key = legendKey(legend, data, measure, range);
    const hatch = missingPattern(layer, (node.id || c.p || "geo") + "-gap");
    const paths = new Map(
      [...node.querySelectorAll("[data-region]")].map((el) => [
        el.dataset.region,
        el,
      ]),
    );
    const sites = new Map();
    for (const row of data.rows) {
      const id =
        row.region ??
        JSON.stringify([
          row.point[0] === 180 ? -180 : row.point[0],
          row.point[1],
        ]);
      if (!sites.has(id)) {
        const name = row.region ?? row.label;
        const mark = row.region
          ? paths.get(row.region)
          : svgElement(layer, "circle", {
              "data-point": name,
              stroke: "#122943",
              "stroke-width": 2.5,
            });
        const sign =
          row.point &&
          svgElement(layer, "text", {
            "text-anchor": "middle",
            dy: ".34em",
            "font-size": 17,
            "font-weight": 800,
            "aria-hidden": "true",
            fill: "white",
            stroke: "#142536",
            "stroke-width": 3,
            "paint-order": "stroke",
          });
        const title = mark && svgElement(mark, "title");
        sites.set(id, {
          name,
          point: row.point,
          mark,
          title,
          sign,
          byDate: new Map(),
        });
      }
      sites.get(id).byDate.set(row.date, row.value);
    }
    let previous, lastView;
    return (v, t) => {
      const date = !playback
        ? selected
        : map.reducedMotion
          ? playback.to
          : steps[
              Math.min(
                steps.length - 1,
                Math.max(0, Math.floor((t - start) / playback.secondsPerDate)),
              )
            ];
      const moved =
        !lastView ||
        v.lon !== lastView.lon ||
        v.lat !== lastView.lat ||
        v.scale !== lastView.scale;
      if (date === previous && !moved) return;
      lastView = v;
      const values = [];
      for (const site of sites.values()) {
        const { point, mark, sign, title, name, byDate } = site;
        if (point && moved) {
          const [lon, lat] = point;
          const [x, y] = v.xy(lon + 360 * Math.round((v.lon - lon) / 360), lat);
          mark.setAttribute("cx", x);
          mark.setAttribute("cy", y);
          sign.setAttribute("x", x);
          sign.setAttribute("y", y);
        }
        if (date === previous) continue;
        const value = byDate.get(date) ?? null;
        const missing = value === null;
        const before =
          playback && map.reducedMotion
            ? (byDate.get(playback.from) ?? "Missing") + " → "
            : "";
        const text = name + " " + before + (missing ? "Missing" : value);
        values.push(text);
        if (!mark) continue; // Outside a saved manual crop.
        mark.dataset.value = missing ? "missing" : value;
        mark.setAttribute("fill", missing ? hatch : range.color(value));
        mark.setAttribute("fill-opacity", 1);
        title.textContent =
          text + (missing ? "" : " " + data.unit) + " · " + date;
        mark.setAttribute("aria-label", title.textContent);
        if (point) {
          mark.setAttribute(
            "r",
            missing ? 13 : 12 + 22 * Math.sqrt(range.ratio(value)),
          );
          sign.textContent = missing
            ? "×"
            : value < 0
              ? "−"
              : value > 0
                ? "+"
                : "0";
        }
      }
      if (date !== previous) key(date, values);
      previous = date;
    };
  };
})();
