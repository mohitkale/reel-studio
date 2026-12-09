  // ---------- second batch ----------

  // The series app's logo (the kit's gradient tile with its mark).
  X.logo = {
    enter: "pop",
    markup: (e) => (window.GLIMPSE ? window.GLIMPSE.logo(e.size || 120) : ""),
  };

  // A semicircle gauge: a red-to-green arc fills and the needle swings to the value.
  X.gauge = {
    css: (p) =>
      `.${p}-gval { position: absolute; font-size: 56px; color: #f2f3f7; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const R = e.r || 310,
        cx = R + 40,
        cy = R + 40;
      const pt = (a, rad) => [
        cx + rad * Math.cos(Math.PI * (1 + a)),
        cy + rad * Math.sin(Math.PI * (1 + a)),
      ];
      const arc = (rad) => {
        const [x0, y0] = pt(0, rad),
          [x1, y1] = pt(1, rad);
        return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${rad} ${rad} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
      };
      const ticks = Array.from({ length: 21 }, (_, k) => {
        const a = Math.PI * (1 + k / 20),
          r0 = R - 50,
          r1 = R - (k % 5 ? 64 : 78);
        return `<line x1="${(cx + r0 * Math.cos(a)).toFixed(1)}" y1="${(cy + r0 * Math.sin(a)).toFixed(1)}" x2="${(cx + r1 * Math.cos(a)).toFixed(1)}" y2="${(cy + r1 * Math.sin(a)).toFixed(1)}" stroke="#4a5068" stroke-width="${k % 5 ? 2 : 4}"/>`;
      }).join("");
      const id = `${p}-gg${e.__i}`;
      const stops =
        e.scale === "risk"
          ? ["#3ddc84", "#ffc857", "#ff4d5e"]
          : ["#ff4d5e", "#ffc857", "#3ddc84"];
      // optional labels around the arc and a red limit line (e.g. a 1.5% threshold)
      const at = (v, rad) => pt(v / 100, rad).map((n) => n.toFixed(1));
      const labels = (e.ticks || [])
        .map((k) => {
          const [x, y] = at(k.value, R + 52);
          return `<text x="${x}" y="${y}" dy="8" text-anchor="middle" font-family="JetBrains Mono" font-size="24" fill="#9aa3b8">${h.esc(k.label)}</text>`;
        })
        .join("");
      const mark = e.mark
        ? (() => {
            const [x0, y0] = at(e.mark.value, R - 40),
              [x1, y1] = at(e.mark.value, R + 34),
              [lx, ly] = at(e.mark.value, R + 70);
            return `<g data-mark><line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="#ff4d5e" stroke-width="8" stroke-linecap="round" style="filter:drop-shadow(0 0 10px #ff4d5e)"/>${e.mark.label ? `<text x="${lx}" y="${ly}" dy="8" text-anchor="middle" font-family="JetBrains Mono" font-size="26" font-weight="700" fill="#ff6b78">${h.esc(e.mark.label)}</text>` : ""}</g>`;
          })()
        : "";
      const ls = e.labelSize || 40;
      const cap = e.label
        ? `<text x="${cx}" y="${cy + 100 + ls}" text-anchor="middle" font-family="Bebas Neue" font-size="${ls}" letter-spacing="2" fill="#f2f3f7">${h.esc(e.label)}</text>`
        : "";
      return `<svg width="${2 * cx}" height="${cy + 90 + (e.label ? ls + 30 : 0)}" style="overflow:visible"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${stops[0]}"/><stop offset="0.5" stop-color="${stops[1]}"/><stop offset="1" stop-color="${stops[2]}"/></linearGradient></defs>
        <path d="${arc(R)}" fill="none" stroke="#1e2232" stroke-width="54" stroke-linecap="round"/>
        <path data-fill d="${arc(R)}" fill="none" stroke="url(#${id})" stroke-width="54" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
        ${ticks}${labels}${mark}
        <text x="${cx - R}" y="${cy + 72}" text-anchor="middle" font-family="JetBrains Mono" font-size="22" fill="#8a90a2" letter-spacing="2">${h.esc(e.from || "NOISE")}</text>
        <text x="${cx + R}" y="${cy + 72}" text-anchor="middle" font-family="JetBrains Mono" font-size="22" fill="#8a90a2" letter-spacing="2">${h.esc(e.to || "PROOF")}</text>
        <g data-needle transform="translate(${cx} ${cy}) rotate(-90)"><path d="M-10 0 L0 -${R - 80} L10 0 Z" fill="#f2f3f7"/><circle r="22" fill="#f2f3f7"/><circle r="9" fill="#1e2232"/></g>${cap}</svg>
        ${
          e.showValue === false
            ? ""
            : (() => {
                // the value sits just outside the arc, where the needle lands
                const a = Math.PI * (1 + e.value / 100),
                  vr = R + 80;
                return `<div class="${p}-gval bebas" data-v style="left:${(cx + vr * Math.cos(a)).toFixed(0)}px;top:${(cy + vr * Math.sin(a)).toFixed(0)}px;transform:translate(-50%,-50%)">0%</div>`;
              })()
        }`;
    },
    setup: (node, e, c) => {
      const R = e.r || 310,
        cx = R + 40,
        cy = R + 40;
      const fill = node.querySelector("[data-fill]"),
        needle = node.querySelector("[data-needle]"),
        val = node.querySelector("[data-v]");
      const until = c.T(e.until, c.tIn + 1.6);
      const mark = node.querySelector("[data-mark]");
      const markAt = e.mark && e.mark.at ? c.T(e.mark.at, c.tIn) : null;
      const k0 = (e.start || 0) / 100;
      return (t) => {
        if (mark && markAt != null)
          mark.style.opacity = c.tw(t, markAt, markAt + 0.4).toFixed(3);
        const k =
          k0 +
          c.tw(t, c.tIn + 0.2, Math.max(c.tIn + 0.4, until), c.E.io3) *
            (e.value / 100 - k0);
        // a small settle wobble once it lands
        const after = Math.max(0, t - until);
        const wob =
          t > until ? Math.sin(after * 9) * Math.exp(-after * 4) * 0.02 : 0;
        fill.setAttribute("stroke-dashoffset", (100 - 100 * k).toFixed(2));
        needle.setAttribute(
          "transform",
          `translate(${cx} ${cy}) rotate(${(-90 + 180 * (k + wob)).toFixed(2)})`,
        );
        if (val) val.textContent = `${Math.round(100 * k)}%`;
      };
    },
  };

  // A grid of cartoon avatars (interviewees, users, a crowd), popping in one by one.
  const SKIN = [
    "#f1c27d",
    "#c68642",
    "#8d5524",
    "#e0ac69",
    "#ffdbac",
    "#a0674b",
  ];
  const HAIR = ["#2b1d14", "#5a3a1e", "#111", "#7a4a26", "#d9a441", "#3b2a20"];
  const SHIRT = [
    "#4f8cff",
    "#ff5c8a",
    "#3ddc84",
    "#a78bff",
    "#ff9f43",
    "#22d3ee",
    "#ffc857",
  ];
  const avatar = (p, i, mood, px) => {
    const sk = SKIN[i % 6],
      hr = HAIR[(i * 5 + 1) % 6],
      sh = SHIRT[(i * 3) % 7];
    const mouth =
      mood === "smile"
        ? `<path d="M41 58 Q50 67 59 58" fill="none" stroke="#3a2010" stroke-width="3" stroke-linecap="round"/>`
        : mood === "sad"
          ? `<path d="M41 63 Q50 55 59 63" fill="none" stroke="#3a2010" stroke-width="3" stroke-linecap="round"/>`
          : `<path d="M43 61 L57 61" stroke="#3a2010" stroke-width="3" stroke-linecap="round"/>`;
    const brow =
      mood === "smile"
        ? ""
        : `<path d="M36 40 L45 41 M55 41 L64 40" stroke="#3a2010" stroke-width="2.5" stroke-linecap="round"/>`;
    const cp = `${p}-av${i}${mood}${px}`;
    return `<svg width="${px}" height="${px}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="49" fill="#1d2234"/><clipPath id="${cp}"><circle cx="50" cy="50" r="49"/></clipPath><g clip-path="url(#${cp})">
      <path d="M14 104 C14 78 30 70 50 70 C70 70 86 78 86 104 Z" fill="${sh}"/><circle cx="50" cy="47" r="21" fill="${sk}"/><path d="M28 44 C28 24 72 24 72 44 C66 34 40 32 28 44 Z" fill="${hr}"/>
      <circle cx="42" cy="48" r="2.6" fill="#2a1a10"/><circle cx="58" cy="48" r="2.6" fill="#2a1a10"/>${brow}${mouth}</g></svg>`;
  };
  X.people = {
    markup: (e, p) => {
      const cols = e.cols || 5,
        px = e.size || 108,
        gap = e.gap != null ? e.gap : 20;
      return Array.from({ length: e.count || 20 }, (_, i) => {
        const mood =
          (e.moods && e.moods[i % e.moods.length]) ||
          e.mood ||
          (i % 3 ? "neutral" : "smile");
        return `<div data-i="${i}" style="position:absolute;left:${(i % cols) * (px + gap)}px;top:${Math.floor(i / cols) * (px + gap)}px;opacity:0">${avatar(p, i + (e.seed || 6), mood, px)}</div>`;
      }).join("");
    },
    setup: (node, e, c) => {
      const items = Array.from(node.querySelectorAll(`[data-i]`));
      return (t) =>
        items.forEach((el, i) => {
          const s = stagger(c, i, e.step != null ? e.step : 0.05);
          const k = c.tw(t, s, s + 0.4, c.E.outBack);
          el.style.opacity = c.tw(t, s, s + 0.2).toFixed(3);
          el.style.transform = `scale(${(0.4 + 0.6 * k).toFixed(3)})`;
        });
    },
  };

  // Hand-written sticky notes, slapped on one after another.
  const NOTE_COLORS = ["#ffe58a", "#ffd0a8", "#c9f2a8", "#ffc2d6", "#c8dcff"];
  X.notes = {
    css: (p) => `
      .${p}-stk { position: absolute; width: 150px; min-height: 96px; border-radius: 4px; padding: 8px 10px; font-size: 30px; line-height: 0.95; color: #2a2210; display: flex; align-items: center; justify-content: center; text-align: center; box-shadow: 0 10px 18px rgba(0,0,0,0.45); opacity: 0; }`,
    markup: (e, p, h) =>
      e.items
        .map(
          (n, i) =>
            `<div class="${p}-stk hand" data-i="${i}" style="left:${n.x}px;top:${n.y}px;background:${h.color(n.color, NOTE_COLORS[i % 5])}">${h.esc(n.text)}</div>`,
        )
        .join(""),
    setup: (node, e, c) => {
      const els = Array.from(node.querySelectorAll(`[data-i]`));
      const rot = e.items.map((n) =>
        n.rotate != null ? n.rotate : (c.r() - 0.5) * 12,
      );
      const times = e.items.map((n, i) =>
        c.T(n.at, stagger(c, i, e.step != null ? e.step : 0.15)),
      );
      return (t) =>
        els.forEach((el, i) => {
          const k = c.tw(t, times[i], times[i] + 0.3, c.E.outBack);
          el.style.opacity = c.tw(t, times[i], times[i] + 0.12).toFixed(3);
          el.style.transform = `translateY(${((1 - k) * -40).toFixed(1)}px) rotate(${rot[i].toFixed(2)}deg) scale(${(1.25 - 0.25 * k).toFixed(3)})`;
        });
    },
  };

  // A line chart that draws itself, with a glowing head, axis labels and an optional area fill.
  X["line-chart"] = {
    css: (p) => `
      .${p}-lct { font-size: 26px; white-space: nowrap; }
      .${p}-lcx { position: absolute; font-size: 20px; color: #8a90a2; white-space: nowrap; transform: translateX(-50%); }`,
    markup: (e, p, h) => {
      const W = e.w || 900,
        H = e.h || 360,
        v = e.values,
        max = e.max || Math.max(...v),
        min = e.min != null ? e.min : 0;
      const pts = v.map((y, i) => [
        (i / (v.length - 1)) * W,
        60 + H - ((y - min) / (max - min || 1)) * H,
      ]);
      const d = pts
        .map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)} ${q[1].toFixed(1)}`)
        .join(" ");
      const col = h.color(e.color, "#ff9f43");
      return `${e.title ? `<div class="${p}-lct mono" style="color:${h.color(e.titleColor, "#ffcf9a")}">${h.esc(e.title)}</div>` : ""}
        <svg width="${W}" height="${H + 80}" style="position:absolute;left:0;top:0;overflow:visible">
          <defs><linearGradient id="${p}-lg${e.__i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="0.35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>
          <clipPath id="${p}-lc${e.__i}"><rect data-clip x="0" y="0" width="0" height="${H + 80}"/></clipPath></defs>
          <line x1="0" y1="${60 + H}" x2="${W}" y2="${60 + H}" stroke="rgba(255,255,255,0.15)" stroke-width="2"/>
          ${e.area === false ? "" : `<path d="${d} L${W} ${60 + H} L0 ${60 + H} Z" fill="url(#${p}-lg${e.__i})" clip-path="url(#${p}-lc${e.__i})"/>`}
          <path data-line d="${d}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 10px ${col})"/>
          <circle data-head r="9" fill="#fff" stroke="${col}" stroke-width="4"/></svg>
        ${(e.labels || []).map((l, i, a) => `<div class="${p}-lcx mono" style="left:${(i / Math.max(1, a.length - 1)) * W}px;top:${H + 76}px">${h.esc(l)}</div>`).join("")}`;
    },
    setup: (node, e, c) => {
      const line = node.querySelector("[data-line]"),
        head = node.querySelector("[data-head]"),
        clip = node.querySelector("[data-clip]");
      const len = line.getTotalLength ? line.getTotalLength() : 1000;
      line.setAttribute("stroke-dasharray", `${len}`);
      const until = c.T(e.until, c.tIn + 2.4);
      return (t) => {
        const k = c.tw(t, c.tIn + 0.2, Math.max(c.tIn + 0.4, until), c.E.io3);
        line.setAttribute("stroke-dashoffset", (len * (1 - k)).toFixed(1));
        const q = line.getPointAtLength
          ? line.getPointAtLength(len * k)
          : { x: 0, y: 0 };
        head.setAttribute("cx", q.x.toFixed(1));
        head.setAttribute("cy", q.y.toFixed(1));
        head.style.opacity = k > 0 ? "1" : "0";
        if (clip) clip.setAttribute("width", q.x.toFixed(1));
      };
    },
  };

  // A matrix of dots that fills up: "11,195 signed up on day one".
  X.dots = {
    markup: (e) => {
      const cols = e.cols || 30,
        n = e.count || 300,
        s = e.size || 10,
        g = e.gap != null ? e.gap : 6;
      return `<svg width="${cols * (s + g)}" height="${Math.ceil(n / cols) * (s + g)}" style="overflow:visible">${Array.from({ length: n }, (_, i) => `<rect data-i="${i}" x="${(i % cols) * (s + g)}" y="${Math.floor(i / cols) * (s + g)}" width="${s}" height="${s}" rx="${s / 4}" fill="#2a3042"/>`).join("")}</svg>`;
    },
    setup: (node, e, c) => {
      const dots = Array.from(node.querySelectorAll(`[data-i]`));
      const on = c.color(e.color, "#ff5c8a");
      const fill = e.fill != null ? e.fill : 1;
      const until = c.T(e.until, c.tIn + 2);
      // colors: lit dots take each share's colour in turn (a waffle chart); off: lit dots switch
      // off one by one, in a fixed shuffled order, over offDur seconds from that beat
      const n = dots.length;
      const offAt = e.off != null ? c.T(e.off, null) : null;
      // a fixed shuffled order (seeded): the order lights go off, and where scattered colours fall
      const order = [];
      if (offAt != null || e.scatter) {
        const r = seeded(e.seed != null ? e.seed : 7);
        const idx = dots.map((_, i) => i);
        for (let i = idx.length - 1; i > 0; i--) {
          const j = Math.floor(r() * (i + 1));
          [idx[i], idx[j]] = [idx[j], idx[i]];
        }
        idx.forEach((d, k) => (order[d] = k));
      }
      const shades = e.colors
        ? dots.map((_, i) => {
            const k = e.scatter ? order[i] : i;
            let acc = 0;
            for (const s of e.colors) {
              acc += s.share;
              if (k < Math.round(acc * n)) return c.color(s.color, on);
            }
            return on;
          })
        : null;
      return (t) => {
        const lit = Math.floor(
          dots.length * fill * c.tw(t, c.tIn + 0.2, until, c.E.io3),
        );
        if (!shades && offAt == null) {
          dots.forEach((d, i) =>
            d.setAttribute("fill", i < lit ? on : "#2a3042"),
          );
          return;
        }
        const dark =
          offAt != null
            ? Math.floor(n * c.tw(t, offAt, offAt + (e.offDur || 2), c.E.lin))
            : 0;
        dots.forEach((d, i) =>
          d.setAttribute(
            "fill",
            i < lit && !(offAt != null && order[i] < dark)
              ? shades
                ? shades[i]
                : on
              : "#2a3042",
          ),
        );
      };
    },
  };

  // A time axis whose marker moves to each stop on cue: OCT 2010 -> DEC 2010 -> APR 2011.
  X.timeline = {
    css: (p) => `
      .${p}-tlx { position: absolute; top: 26px; font-size: 22px; color: #8a90a2; white-space: nowrap; transform: translateX(-50%); }`,
    markup: (e, p, h) => {
      const W = e.w || 1200,
        col = h.color(e.color, "#ff5c8a");
      return `<div style="position:absolute;left:0;top:0;width:${W}px;height:3px;background:#2a3042"></div>
        <div data-fill style="position:absolute;left:0;top:0;width:${W}px;height:3px;background:${col};transform-origin:0 50%;transform:scaleX(0)"></div>
        ${e.stops.map((s, i) => `<div style="position:absolute;left:${(s.pos != null ? s.pos : i / Math.max(1, e.stops.length - 1)) * W - 5}px;top:-4px;width:10px;height:10px;border-radius:50%;background:#2a3042"></div><div class="${p}-tlx mono" data-s="${i}" style="left:${(s.pos != null ? s.pos : i / Math.max(1, e.stops.length - 1)) * W}px">${h.esc(s.label)}</div>`).join("")}
        <div data-dot style="position:absolute;left:-9px;top:-8px;width:18px;height:18px;border-radius:50%;background:${col};box-shadow:0 0 18px ${col}"></div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1200,
        n = e.stops.length;
      const pos = e.stops.map((s, i) =>
        s.pos != null ? s.pos : i / Math.max(1, n - 1),
      );
      const times = e.stops.map((s, i) => c.T(s.at, c.tIn + 0.3 + i * 0.8));
      const fill = node.querySelector("[data-fill]"),
        dot = node.querySelector("[data-dot]"),
        labs = Array.from(node.querySelectorAll("[data-s]"));
      return (t) => {
        let x = pos[0];
        for (let i = 1; i < n; i++)
          x +=
            (pos[i] - pos[i - 1]) * c.tw(t, times[i] - 0.5, times[i], c.E.io3);
        fill.style.transform = `scaleX(${x.toFixed(4)})`;
        dot.style.transform = `translateX(${(x * W).toFixed(1)}px)`;
        labs.forEach(
          (l, i) =>
            (l.style.color = t >= times[i] - 0.1 ? "#f2f3f7" : "#8a90a2"),
        );
      };
    },
  };

  // A printed receipt: a kicker, a headline, line items and a total, fed out of a printer slot.
  X.receipt = {
    enter: "fade",
    css: (p) => `
      .${p}-rc { position: relative; padding: 28px 34px 40px; background: #f4f1ea; color: #1a1c24; box-shadow: 0 30px 70px rgba(0,0,0,0.55);
        -webkit-mask-image: linear-gradient(#000, #000), conic-gradient(from -45deg at 50% 100%, #000 90deg, transparent 0); -webkit-mask-size: 100% calc(100% - 14px), 28px 14px; -webkit-mask-position: top, bottom; -webkit-mask-repeat: no-repeat, repeat-x; }
      .${p}-rck { text-align: center; font-size: 22px; letter-spacing: 0.16em; color: #6d6a62; }
      .${p}-ru { text-align: center; font-size: 76px; margin-top: 14px; }
      .${p}-rl { display: flex; justify-content: space-between; font-size: 26px; margin-top: 14px; white-space: nowrap; }
      .${p}-rt { display: flex; justify-content: space-between; margin-top: 22px; padding-top: 16px; border-top: 2px dashed #9a958a; font-size: 50px; }`,
    markup: (e, p, h) => {
      const rows = (e.items || [])
        .map(
          (it) =>
            `<div class="${p}-rl code"><span>${h.esc(it.label)}</span><span>${h.esc(it.value)}</span></div>`,
        )
        .join("");
      // scroll: the lines run upwards in a window `h` tall, looping, with a magnifier gliding over them
      const sc = e.scroll ? (e.scroll === true ? {} : e.scroll) : null;
      const lines = sc
        ? `<div style="position:relative"><div data-rv style="position:relative;height:${sc.h || 560}px;overflow:hidden;-webkit-mask-image:linear-gradient(transparent, #000 12%, #000 86%, transparent)"><div data-rlist>${rows}${rows}</div></div>
          ${e.lens ? `<svg data-lens width="210" height="210" viewBox="-105 -105 210 210" style="position:absolute;left:0;top:0;overflow:visible;opacity:0"><circle r="84" fill="rgba(200,240,255,0.16)" stroke="#5ee0ff" stroke-width="5"/><path d="M-48 -44 A64 64 0 0 1 -6 -66" fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="5" stroke-linecap="round"/><path d="M60 60 L104 104" stroke="#8a90a8" stroke-width="14" stroke-linecap="round"/></svg>` : ""}</div>`
        : rows;
      return `<div class="${p}-rc" style="width:${e.w || 460}px">${e.kicker ? `<div class="${p}-rck mono">${h.esc(e.kicker)}</div>` : ""}${e.title ? `<div class="${p}-ru bebas">${h.esc(e.title)}</div>` : ""}
        ${lines}
        ${e.total ? `<div class="${p}-rt bebas"><span>${h.esc(e.total.label)}</span><span style="color:${h.color(e.total.color, "#d62436")}">${h.esc(e.total.value)}</span></div>` : ""}</div>`;
    },
    setup: (node, e, c) => {
      const paper = node.firstElementChild;
      const list = node.querySelector("[data-rlist]"),
        view = node.querySelector("[data-rv]"),
        lens = node.querySelector("[data-lens]");
      const sc = e.scroll ? (e.scroll === true ? {} : e.scroll) : {};
      const speed = sc.speed != null ? sc.speed : 90;
      const loop = list ? list.offsetHeight / 2 : 0;
      const lensAt = e.lens
        ? c.T(e.lens === true ? null : e.lens.at, c.tIn + 0.6)
        : 0;
      const vw = view ? view.offsetWidth : 0,
        vh = view ? view.offsetHeight : 0;
      const rows = list
        ? Array.from(list.children).map((el) => ({
            el,
            top: el.offsetTop - list.offsetTop,
            h: el.offsetHeight,
          }))
        : [];
      return (t) => {
        const k = c.tw(t, c.tIn, c.tIn + (e.printDur || 1.6), c.E.out2);
        paper.style.clipPath = `inset(0 0 ${((1 - k) * 100).toFixed(2)}% 0)`;
        paper.style.transform = `translateY(${((1 - k) * -60).toFixed(1)}px)`;
        if (list && loop > 0) {
          const off = (Math.max(0, t - c.tIn) * speed) % loop;
          list.style.transform = `translateY(${(-off).toFixed(1)}px)`;
          // a line crossing the window's edge is faint (the mask fades it out anyway)
          rows.forEach((q) => {
            const y = q.top - off;
            q.el.style.opacity = y < 0 || y + q.h > vh ? "0.3" : "1";
          });
        }
        if (lens) {
          // glides over the lines on a slow figure of eight
          const s = Math.max(0, t - lensAt);
          lens.style.opacity = c.tw(t, lensAt, lensAt + 0.4).toFixed(3);
          lens.style.transform = `translate(${(vw * (0.55 + 0.2 * Math.sin(s * 0.9)) - 105).toFixed(1)}px, ${(vh * (0.5 + 0.22 * Math.sin(s * 1.5 + 0.6)) - 105).toFixed(1)}px)`;
        }
      };
    },
  };

  // A user-story ticket on lined paper; its lines type out on cue.
  X.ticket = {
    enter: "pop",
    css: (p) => `
      .${p}-tk { position: relative; border-radius: 18px; background: #f6f1e4; box-shadow: 0 40px 90px rgba(0,0,0,0.55); overflow: hidden; }
      .${p}-tk .${p}-tm { position: absolute; left: 96px; top: 0; bottom: 0; width: 2px; background: rgba(255,77,94,0.55); }
      .${p}-tk .${p}-tg { position: absolute; right: 26px; top: 16px; font-size: 22px; letter-spacing: 0.2em; color: #9a8f74; }
      .${p}-tk .${p}-tr { position: absolute; left: 122px; font-size: 46px; font-weight: 600; color: #1c1f2a; white-space: nowrap; line-height: 1; }
      .${p}-tk .${p}-tr u { text-decoration: none; color: #a39d8c; }`,
    markup: (e, p, h) => {
      const W = e.w || 1130,
        gap = e.gap || 84,
        H = e.h || 80 + gap * e.lines.length;
      return `<div class="${p}-tk" style="width:${W}px;height:${H}px;background-image:repeating-linear-gradient(0deg, transparent 0, transparent ${gap - 2}px, rgba(79,140,255,0.22) ${gap - 2}px, rgba(79,140,255,0.22) ${gap}px)">
        <div class="${p}-tm"></div>${e.tag ? `<div class="${p}-tg mono">${h.esc(e.tag)}</div>` : ""}
        ${e.lines.map((l, i) => `<div class="${p}-tr" data-i="${i}" style="top:${54 + i * gap}px">${l.pre ? `<u>${h.esc(l.pre)} </u>` : ""}<span></span></div>`).join("")}</div>`;
    },
    setup: (node, e, c) => {
      const rows = Array.from(node.querySelectorAll("[data-i] span"));
      const times = e.lines.map((l, i) => c.T(l.at, c.tIn + 0.4 + i * 1.2));
      return (t) =>
        rows.forEach((s, i) => {
          const text = e.lines[i].text;
          const n = Math.round(
            text.length *
              c.tw(
                t,
                times[i],
                times[i] + Math.max(0.4, text.length * 0.035),
                c.E.lin,
              ),
          );
          s.textContent = text.slice(0, n);
        });
    },
  };

  // A checklist whose boxes tick on cue.
  X.checklist = {
    css: (p) => `
      .${p}-ckh { font-size: 24px; letter-spacing: 0.3em; margin-bottom: 14px; white-space: nowrap; }
      .${p}-ck { height: 60px; border-radius: 14px; background: rgba(21,26,38,0.92); border: 1.5px solid rgba(47,209,197,0.25); display: flex; align-items: center; gap: 20px; padding: 0 22px; font-size: 32px; white-space: nowrap; margin-top: 12px; opacity: 0; color: #e6e8f0; }
      .${p}-ckb { width: 36px; height: 36px; border-radius: 9px; border: 2.5px solid #5b6275; flex: none; position: relative; }
      .${p}-ckb svg { position: absolute; left: -2px; top: -4px; width: 38px; height: 38px; overflow: visible; }`,
    markup: (e, p, h) => {
      const col = h.color(e.color, "#2fd1c5");
      return `<div style="width:${e.w || 1130}px">${e.title ? `<div class="${p}-ckh mono" style="color:${col}">${h.esc(e.title)}</div>` : ""}
        ${e.items.map((it, i) => `<div class="${p}-ck" data-i="${i}"><div class="${p}-ckb"><svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="${col}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="26" stroke-dashoffset="26"/></svg></div>${h.esc(it.text)}</div>`).join("")}</div>`;
    },
    setup: (node, e, c) => {
      const rows = Array.from(node.querySelectorAll("[data-i]"));
      const times = e.items.map((it, i) =>
        c.T(it.at, stagger(c, i, e.step != null ? e.step : 0.5)),
      );
      return (t) =>
        rows.forEach((row, i) => {
          const k = c.tw(t, times[i] - 0.3, times[i] + 0.2, c.E.outExpo);
          row.style.opacity = k.toFixed(3);
          row.style.transform = `translateY(${((1 - k) * 20).toFixed(1)}px)`;
          row
            .querySelector("path")
            .setAttribute(
              "stroke-dashoffset",
              (
                26 *
                (1 - c.tw(t, times[i] + 0.2, times[i] + 0.5, c.E.out3))
              ).toFixed(1),
            );
        });
    },
  };

  // A pill, a round badge ("VS") or a gradient call-to-action button.
  X.badge = {
    enter: "pop",
    css: (p) => `
      .${p}-bd { display: inline-flex; align-items: center; justify-content: center; gap: 12px; white-space: nowrap; }
      .${p}-bdr { position: absolute; inset: 0; border-radius: 50%; box-sizing: border-box; }`,
    markup: (e, p, h) => {
      const col = h.color(e.color, "#ffc857");
      const size = e.size || 24;
      const blank = !String(e.text).trim();
      if (e.style === "ring") {
        // an outline ring (an alert ring); copies let expanding rings overlap when they repeat
        const x = e.expand || null;
        const n =
          x && x.every
            ? Math.min(6, Math.ceil((x.dur || 1.2) / x.every - 1e-6))
            : 1;
        const S = size * 4,
          bw = Math.max(2, Math.round(size / 8));
        const ring = `<div class="${p}-bdr" data-ring style="border:${bw}px solid ${col};box-shadow:0 0 ${size}px color-mix(in srgb, ${col} 70%, transparent), inset 0 0 ${Math.round(size * 0.7)}px color-mix(in srgb, ${col} 45%, transparent)"></div>`;
        return `<div style="position:relative;width:${S}px;height:${S}px">${ring.repeat(n)}${blank && !e.icon ? "" : `<div class="${p}-bd ${e.font === "sans" ? "" : "bebas"}" style="position:absolute;inset:0;color:${col};font-size:${size * 2}px;padding-top:${blank ? 0 : 6}px">${e.icon ? h.icon(e.icon, size * 2) : ""}${blank ? "" : h.esc(e.text)}</div>`}</div>`;
      }
      const tint = e.style === "circle" && e.color;
      const style =
        e.style === "circle"
          ? `box-sizing:border-box;width:${size * 4}px;height:${size * 4}px;border-radius:50%;background:${tint ? `color-mix(in srgb, ${col} 16%, #0e0c18)` : "#0e0c18"};border:2px solid ${tint ? `color-mix(in srgb, ${col} 70%, transparent)` : "rgba(255,255,255,0.25)"};font-size:${size * 2}px;font-family:'Bebas Neue',sans-serif;padding-top:${blank ? 0 : 6}px;color:${tint ? col : "#f2f3f7"}`
          : e.style === "cta"
            ? `height:${size * 2.7}px;padding:0 ${size * 1.2}px;border-radius:${size * 1.35}px;background:linear-gradient(90deg, #c2410c, #be185d 55%, #6d28d9);color:#fff;font-size:${size * 1.25}px;font-weight:700;box-shadow:0 0 40px rgba(190,24,93,0.45)`
            : `height:${size * 2.1}px;padding:0 ${size * 0.9}px;border-radius:${size * 1.05}px;background:color-mix(in srgb, ${col} 14%, transparent);border:2px solid color-mix(in srgb, ${col} 70%, transparent);color:${col};font-size:${size}px;letter-spacing:0.14em`;
      return `<div class="${p}-bd ${e.font === "sans" ? "" : e.style === "pill" || !e.style ? "mono" : ""}" style="${style}">${e.dot ? `<i style="width:10px;height:10px;border-radius:50%;background:${col};box-shadow:0 0 12px ${col}"></i>` : ""}${e.icon ? h.icon(e.icon, e.style === "circle" && blank ? size * 2 : size * 1.2) : ""}${blank && e.icon ? "" : h.esc(e.text)}</div>`;
    },
    setup: (node, e, c) => {
      if (e.style !== "ring" || !e.expand) return null;
      const rings = Array.from(node.querySelectorAll("[data-ring]"));
      const x = e.expand,
        to = x.to || 3,
        dur = x.dur || 1.2,
        every = x.every || 0;
      const until = x.until != null ? c.T(x.until, null) : null;
      const n = rings.length;
      const bw = Math.max(2, Math.round((e.size || 24) / 8));
      return (t) =>
        rings.forEach((ring, j) => {
          // ring j shows every n-th pulse: pulse k starts at tIn + k * every
          let k = every ? Math.floor((t - c.tIn) / every + 1e-6) : 0;
          if (every) k -= (((k - j) % n) + n) % n;
          const s = c.tIn + k * (every || 0);
          const u = (t - s) / dur;
          const live =
            k >= 0 && t >= s && u <= 1 && (until == null || s < until);
          const sc = 1 + (to - 1) * (live ? c.E.out3(u) : 0);
          ring.style.opacity = live ? Math.pow(1 - u, 1.3).toFixed(3) : "0";
          ring.style.transform = `scale(${sc.toFixed(4)})`;
          // the line stays a hairline as the ring grows (and thins as it fades)
          ring.style.borderWidth = `${((bw * (1.2 - 0.6 * Math.max(0, u))) / sc).toFixed(2)}px`;
        });
    },
  };

  // A framed photo of the series' procedural landscape: a polaroid, a bare image, a feed post or a
  // video frame. It can arrive chunk by chunk, start blurred and sharpen, wear a pixel grid, and
  // carry a label above and a size tag below.
