/* COMPOSE element library: scene building blocks written as data.
   Each entry registers markup, CSS and a per-frame update for one element type:
     { absolute?, enter?, css(p), markup(e, p, h), setup(node, e, c) -> (t, vis) => void }
   `h` holds helpers (esc, color, icon); `c` is the scene context (T, tw, E, K, DUR, tIn,
   tOut, r, shake). Everything is a pure function of t, so frames render in any order.
   Loaded before runtime.js, which places, fades and times every element. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const stagger = (c, i, step) => c.tIn + i * (step == null ? 0.12 : step);

  // Big condensed heading; words can be highlighted or struck through.
  X.title = {
    css: (p) => `
      .${p}-title { line-height: 0.95; white-space: nowrap; }
      .${p}-title em { font-style: normal; }
      .${p}-title s { text-decoration: none; position: relative; }
      .${p}-title s i { position: absolute; left: -4%; top: 46%; width: 108%; height: 0.09em; border-radius: 0.05em; background: #ff4d5e; box-shadow: 0 0 18px rgba(255,77,94,0.7); transform-origin: 0 50%; }
      .${p}-tkick { font-size: 26px; letter-spacing: 0.3em; margin-bottom: 18px; }`,
    markup: (e, p, h) => {
      const hl = new Set((e.highlight || []).map((w) => w.toUpperCase()));
      const st = new Set((e.strike || []).map((w) => w.toUpperCase()));
      const words = String(e.text)
        .toUpperCase()
        .split(/(\s+)/)
        .map((w) => {
          const k = w.replace(/[^\p{L}\p{N}]/gu, "");
          if (st.has(k))
            return `<s style="color:${h.color(e.strikeColor, "#ff4d5e")}">${h.esc(w)}<i></i></s>`;
          if (hl.has(k))
            return `<em style="color:${h.color(e.accent, "#ffc857")}">${h.esc(w)}</em>`;
          return h.esc(w);
        })
        .join("");
      return `<div style="width:${e.w || 1920}px;text-align:${e.align || "center"}">
        ${e.kicker ? `<div class="${p}-tkick mono" style="color:${h.color(e.kickerColor, "#ffc857")}">${h.esc(e.kicker)}</div>` : ""}
        <div class="${p}-title bebas" style="font-size:${e.size || 110}px;color:${h.color(e.color, "#f2f3f7")}">${words.replace(/\n/g, "<br>")}</div></div>`;
    },
    setup: (node, e, c) => {
      const bars = Array.from(node.querySelectorAll("s i"));
      const at = c.T(e.strikeAt, c.tIn + 0.5);
      return (t) =>
        bars.forEach((b, i) => {
          b.style.transform = `scaleX(${c.tw(t, at + i * 0.15, at + i * 0.15 + 0.3, c.E.out3).toFixed(3)})`;
        });
    },
  };

  // A small letter-spaced label with an optional italic aside: "BUSINESS MODEL  how Glimpse pays".
  X.kicker = {
    enter: "left",
    css: (p) => `
      .${p}-kick { display: flex; align-items: baseline; gap: 22px; white-space: nowrap; }
      .${p}-kick b { font-size: 26px; letter-spacing: 0.32em; font-weight: 500; }
      .${p}-kick span { font-size: 40px; color: #c9ccd8; }`,
    markup: (e, p, h) =>
      `<div class="${p}-kick"><b class="mono" style="color:${h.color(e.color, "#ffc857")}">${h.esc(e.label)}</b>${e.text ? `<span class="serif">${h.esc(e.text)}</span>` : ""}</div>`,
  };

  // A speech bubble with a quote in it.
  X.quote = {
    enter: "pop",
    css: (p) => `
      .${p}-quote { position: relative; padding: 34px 56px 40px; border-radius: 40px; background: #f2f3f7; color: #10131d; font-size: 78px; line-height: 1.1; text-align: center; box-shadow: 0 40px 90px rgba(0,0,0,0.55); }
      .${p}-quote i { position: absolute; bottom: -30px; width: 0; height: 0; border-left: 26px solid transparent; border-right: 26px solid transparent; border-top: 34px solid #f2f3f7; }
      .${p}-qby { margin-top: 26px; font-size: 26px; letter-spacing: 0.2em; color: #a9aec0; text-align: center; }`,
    markup: (e, p, h) =>
      `<div style="width:${e.w || 900}px;text-align:center"><div class="${p}-quote serif" style="display:inline-block;${e.size ? `font-size:${e.size}px;` : ""}${String(e.text).length <= 34 ? "white-space:nowrap;" : ""}">${h.esc(e.text).replace(/\n/g, "<br>")}<i style="${e.tail === "right" ? "right:120px" : e.tail === "center" ? "left:calc(50% - 26px)" : "left:120px"}"></i></div>${e.by ? `<div class="${p}-qby mono">${h.esc(e.by)}</div>` : ""}</div>`,
  };

  // A phone with an app screen: a wordmark, a badge and a list of rows; one row can light up.
  X.phone = {
    enter: "rise",
    css: (p) => `
      .${p}-ph { position: relative; width: 340px; height: 640px; border-radius: 46px; border: 9px solid; box-shadow: 0 40px 90px rgba(0,0,0,0.6); overflow: hidden; }
      .${p}-ph .${p}-isl { position: absolute; left: 50%; top: 10px; width: 90px; height: 24px; margin-left: -45px; border-radius: 12px; background: #000; }
      .${p}-ph .${p}-wm { position: absolute; left: 22px; top: 44px; font-family: "Archivo Black", sans-serif; font-size: 32px; letter-spacing: -0.02em; white-space: nowrap; }
      .${p}-ph .${p}-bell { position: absolute; right: 22px; top: 48px; width: 34px; height: 34px; border-radius: 50%; background: #ff4d5e; color: #fff; font-size: 18px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
      .${p}-row { position: absolute; left: 11px; width: 300px; height: 64px; border-radius: 16px; display: flex; align-items: center; gap: 14px; padding: 0 16px; border: 2px solid; opacity: 0; }
      .${p}-row i { width: 30px; height: 30px; border-radius: 9px; flex: none; }
      .${p}-row b { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 40px; padding-top: 4px; letter-spacing: 0.03em; white-space: nowrap; }
      .${p}-row u { margin-left: auto; text-decoration: none; height: 26px; min-width: 26px; padding: 0 7px; border-radius: 13px; background: #ff4d5e; color: #fff; font-size: 16px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
      .${p}-plab { position: absolute; left: 0; top: -70px; width: 340px; text-align: center; font-size: 26px; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const warm = e.theme !== "cool";
      const bg = warm
        ? "linear-gradient(180deg, #1d1712, #120d09)"
        : "linear-gradient(180deg, #141824, #0b0d14)";
      const frame = warm ? "#3a2f26" : "#20242f";
      const rowBg = warm ? "#2a2119" : "#1b2133";
      const rowBd = warm ? "#4a3b2e" : "#2f3650";
      const ink = warm ? "#f2e6d6" : "#f2f3f7";
      const step = e.rowGap || 74;
      return `${e.label ? `<div class="${p}-plab mono" style="color:${h.color(e.labelColor, "#ffcf9a")}">${h.esc(e.label)}</div>` : ""}
        <div class="${p}-ph" style="background:${bg};border-color:${frame}"><div class="${p}-isl"></div>
        <div class="${p}-wm" style="color:${h.color(e.color, warm ? "#ffb35c" : "#4f8cff")}">${h.esc(e.title || "")}</div>
        ${e.badge != null ? `<div class="${p}-bell">${h.esc(e.badge)}</div>` : ""}
        ${(e.items || []).map((it, i) => `<div class="${p}-row" data-i="${i}" style="top:${110 + i * step}px;background:${rowBg};border-color:${rowBd}"><i style="background:${h.color(it.color, "#4f8cff")}"></i><b style="color:${ink}">${h.esc(it.text)}</b>${it.count != null ? `<u>${h.esc(it.count)}</u>` : ""}</div>`).join("")}
        </div>`;
    },
    setup: (node, e, c) => {
      const rows = Array.from(node.querySelectorAll(`[data-i]`));
      const hi = e.highlight ? c.T(e.highlight.at, null) : null;
      const hiItem = e.highlight ? e.highlight.item : -1;
      const hiColor = c.color(e.highlight && e.highlight.color, "#ff5c8a");
      return (t) =>
        rows.forEach((row, i) => {
          const k = c.tw(
            t,
            stagger(c, i, 0.1) + 0.2,
            stagger(c, i, 0.1) + 0.6,
            c.E.outExpo,
          );
          const h = hi != null ? c.tw(t, hi, hi + 0.35, c.E.out3) : 0;
          const lit = i === hiItem;
          row.style.opacity = (k * (lit ? 1 : 1 - 0.65 * h)).toFixed(3);
          row.style.transform = `translateX(${((1 - k) * -30).toFixed(1)}px) scale(${(lit ? 1 + 0.06 * h : 1).toFixed(3)})`;
          if (lit)
            row.style.boxShadow =
              h > 0
                ? `0 0 0 ${(3 * h).toFixed(2)}px ${hiColor}, 0 0 ${(40 * h).toFixed(0)}px ${hiColor}`
                : "";
        });
    },
  };

  // A bar chart: bars grow in turn and their values count up; one bar can be highlighted.
  X.bars = {
    css: (p) => `
      .${p}-bch { font-size: 26px; white-space: nowrap; }
      .${p}-bbase { position: absolute; height: 3px; }
      .${p}-bar { position: absolute; border-radius: 12px 12px 0 0; transform-origin: 50% 100%; transform: scaleY(0); }
      .${p}-bv { position: absolute; text-align: center; font-size: 40px; color: #f2f3f7; white-space: nowrap; }
      .${p}-bl { position: absolute; text-align: center; font-size: 22px; font-weight: 700; color: #c9b8a4; letter-spacing: 0.02em; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 960,
        H = e.h || 500,
        n = e.items.length;
      const slot = W / n,
        bw = Math.min(e.barWidth || 96, slot * 0.7);
      const max = e.max || Math.max(...e.items.map((it) => it.value), 1);
      return `${e.title ? `<div class="${p}-bch mono" style="color:${h.color(e.titleColor, "#ffcf9a")}">${h.esc(e.title)}</div>` : ""}
        <div class="${p}-bbase" style="left:0;top:${100 + H}px;width:${W}px;background:${e.baseColor || "#4a3b2e"}"></div>
        ${e.items
          .map((it, i) => {
            const bh = Math.max(4, (H * it.value) / max),
              x = i * slot + (slot - bw) / 2;
            return `<div class="${p}-bar" data-i="${i}" style="left:${x}px;top:${100 + H - bh}px;width:${bw}px;height:${bh}px;background:${h.color(it.color, "#4f8cff")}"></div>
            <div class="${p}-bv bebas" data-v="${i}" style="left:${i * slot}px;top:${100 + H - bh - 52}px;width:${slot}px">0</div>
            <div class="${p}-bl mono" style="left:${i * slot}px;top:${100 + H + 16}px;width:${slot}px">${h.esc(it.label)}</div>`;
          })
          .join("")}`;
    },
    setup: (node, e, c) => {
      const bars = Array.from(node.querySelectorAll(`[data-i]`));
      const vals = Array.from(node.querySelectorAll(`[data-v]`));
      const hi = e.highlight ? c.T(e.highlight.at, null) : null;
      const unit = e.unit || "";
      return (t) =>
        bars.forEach((b, i) => {
          const s = stagger(c, i, e.step != null ? e.step : 0.12) + 0.2;
          const k = c.tw(t, s, s + 0.8, c.E.out3);
          b.style.transform = `scaleY(${k.toFixed(4)})`;
          const lit = e.highlight && e.highlight.item === i;
          const dim = hi != null && !lit ? 1 - 0.6 * c.tw(t, hi, hi + 0.4) : 1;
          b.style.opacity = dim.toFixed(3);
          vals[i].style.opacity = (c.tw(t, s, s + 0.3) * dim).toFixed(3);
          const v = e.items[i].value;
          vals[i].textContent =
            e.items[i].display != null && k >= 1
              ? e.items[i].display
              : `${Number.isInteger(v) ? Math.round(v * k) : (v * k).toFixed(1)}${unit}`;
          if (lit && hi != null)
            b.style.filter = `drop-shadow(0 0 ${(30 * c.tw(t, hi, hi + 0.4)).toFixed(0)}px ${c.color(e.items[i].color, "#ff5c8a")})`;
        });
    },
  };

  // A big number that counts up, with a label above and a note below.
  X.stat = {
    enter: "rise",
    css: (p) => `
      .${p}-stat { white-space: nowrap; }
      .${p}-sk { font-size: 26px; letter-spacing: 0.3em; margin-bottom: 14px; }
      .${p}-sn { line-height: 0.9; }
      .${p}-ss { margin-top: 16px; font-size: 40px; color: #c9ccd8; }`,
    markup: (e, p, h) =>
      `<div class="${p}-stat" style="text-align:${e.align || "left"}">${e.label ? `<div class="${p}-sk mono" style="color:${h.color(e.labelColor, "#ffc857")}">${h.esc(e.label)}</div>` : ""}<div class="${p}-sn bebas" style="font-size:${e.size || 200}px;color:${h.color(e.color, "#f2f3f7")}">${h.esc(e.prefix || "")}<b style="font-weight:400">0</b>${h.esc(e.suffix || "")}</div>${e.note ? `<div class="${p}-ss serif">${h.esc(e.note)}</div>` : ""}</div>`,
    setup: (node, e, c) => {
      const b = node.querySelector("b");
      const dec = e.decimals || 0;
      return (t) => {
        const k = c.tw(t, c.tIn, c.tIn + (e.countDur || 1.4), c.E.out3);
        const v = (e.from || 0) + (e.value - (e.from || 0)) * k;
        b.textContent = dec ? v.toFixed(dec) : c.K.fmt(Math.round(v));
      };
    },
  };

  // Cards in a row or grid: pricing tiers, roles, options. Each card can arrive on its own cue.
  X.cards = {
    absolute: false,
    css: (p) => `
      .${p}-card { position: absolute; border-radius: 26px; background: linear-gradient(180deg, rgba(28,32,48,0.96), rgba(14,16,26,0.96)); border: 2px solid rgba(255,255,255,0.12); box-shadow: 0 30px 70px rgba(0,0,0,0.5); padding: 26px 28px; opacity: 0; overflow: hidden; }
      .${p}-card .${p}-ci { position: absolute; left: 24px; top: 26px; width: 64px; height: 64px; border-radius: 18px; display: flex; align-items: center; justify-content: center; font-family: "Bebas Neue", sans-serif; font-size: 42px; color: #fff; }
      .${p}-card .${p}-ct { font-size: 52px; line-height: 1; white-space: nowrap; padding-top: 4px; }
      .${p}-card .${p}-cs { margin-top: 8px; font-size: 26px; color: #e6e8f0; white-space: nowrap; }
      .${p}-card .${p}-cn { margin-top: 10px; font-size: 26px; color: #8a90a2; white-space: nowrap; }
      .${p}-card .${p}-ctag { position: absolute; right: 22px; top: 22px; height: 34px; padding: 0 14px; border-radius: 17px; font-size: 18px; display: flex; align-items: center; letter-spacing: 0.2em; }
      .${p}-card ul { list-style: none; margin-top: 18px; }
      .${p}-card li { display: flex; align-items: center; gap: 12px; font-size: 26px; color: #d9dbe5; margin-top: 10px; white-space: nowrap; }
      .${p}-card li i { width: 22px; height: 22px; border-radius: 50%; flex: none; }
      .${p}-card .${p}-cg { position: absolute; inset: -2px; border-radius: 26px; border: 3px solid; opacity: 0; }`,
    markup: (e, p, h) => {
      const cols = e.cols || e.items.length,
        w = e.w || 520,
        ch = e.h || 220,
        gap = e.gap || 40;
      return e.items
        .map((it, i) => {
          const col = i % cols,
            row = Math.floor(i / cols);
          const x = it.x != null ? it.x : col * (w + gap),
            y = it.y != null ? it.y : row * (ch + gap);
          const accent = h.color(it.color, "#ffc857");
          const pad = it.icon || it.letter ? 106 : 28;
          return `<div class="${p}-card" data-i="${i}" style="left:${x}px;top:${y}px;width:${w}px;height:${ch}px;padding-left:${pad}px">
          ${it.letter ? `<div class="${p}-ci" style="background:${accent}">${h.esc(it.letter)}</div>` : it.icon ? `<div class="${p}-ci" style="background:color-mix(in srgb, ${accent} 16%, transparent);color:${accent};border:2px solid ${accent}">${h.icon(it.icon, 36)}</div>` : ""}
          ${it.tag ? `<div class="${p}-ctag mono" style="color:${accent};border:1.5px solid ${accent}">${h.esc(it.tag)}</div>` : ""}
          ${it.kicker ? `<div class="mono" style="font-size:20px;color:#8a90a2;margin-bottom:10px">${h.esc(it.kicker)}</div>` : ""}
          <div class="${p}-ct bebas" style="color:${accent}">${h.esc(it.title)}</div>
          ${it.sub ? `<div class="${p}-cs">${h.esc(it.sub)}</div>` : ""}
          ${it.bullets ? `<ul>${it.bullets.map((b) => `<li><i style="background:${accent}"></i>${h.esc(b)}</li>`).join("")}</ul>` : ""}
          ${it.note ? `<div class="${p}-cn serif">${h.esc(it.note)}</div>` : ""}
          <div class="${p}-cg" style="border-color:${accent};box-shadow:0 0 50px ${accent}"></div></div>`;
        })
        .join("");
    },
    setup: (node, e, c) => {
      const cards = Array.from(node.querySelectorAll(`.${c.p}-card`));
      const times = e.items.map((it, i) =>
        c.T(it.at, stagger(c, i, e.step != null ? e.step : 0.18)),
      );
      const hi = e.highlight ? c.T(e.highlight.at, null) : null;
      return (t) =>
        cards.forEach((card, i) => {
          const k = c.tw(t, times[i], times[i] + 0.55, c.E.outExpo);
          const lit = e.highlight && e.highlight.item === i;
          const g = hi != null && lit ? c.tw(t, hi, hi + 0.4) : 0;
          const dim = hi != null && !lit ? 1 - 0.5 * c.tw(t, hi, hi + 0.4) : 1;
          card.style.opacity = (k * dim).toFixed(3);
          card.style.transform = `translateY(${((1 - k) * 40).toFixed(1)}px) scale(${(0.96 + 0.04 * k + 0.04 * g).toFixed(3)})`;
          card.lastElementChild.style.opacity = g.toFixed(3);
        });
    },
  };

  // A board: chips start in a pool and are sorted into columns on cue (MoSCoW, kanban).
  X.board = {
    absolute: true,
    css: (p) => `
      .${p}-col { position: absolute; border-radius: 24px; background: linear-gradient(180deg, rgba(24,30,48,0.92), rgba(12,15,25,0.92)); border: 2px solid rgba(255,255,255,0.1); opacity: 0; }
      .${p}-colh { position: absolute; left: 24px; right: 24px; top: 20px; display: flex; justify-content: space-between; align-items: baseline; white-space: nowrap; }
      .${p}-colh b { font-size: 52px; font-weight: 400; line-height: 1; }
      .${p}-colh span { font-size: 20px; color: #a9aec0; letter-spacing: 0.16em; }
      .${p}-chip { position: absolute; left: 0; top: 0; height: 50px; padding: 0 18px; border-radius: 12px; background: #1b2133; border: 2px solid #2f3650; display: flex; align-items: center; gap: 10px; font-size: 25px; font-weight: 600; color: #e6e8f0; white-space: nowrap; opacity: 0; }
      .${p}-chip i { width: 10px; height: 10px; border-radius: 50%; flex: none; }`,
    markup: (e, p, h) => {
      const cols = e.columns,
        n = cols.length;
      const L = e.x != null ? e.x : 130,
        top = e.y != null ? e.y : 470,
        W = e.w || 1660,
        H = e.h || 440,
        gap = 24;
      const cw = (W - gap * (n - 1)) / n;
      const pool = e.poolY != null ? e.poolY : 230;
      return (
        cols
          .map(
            (col, i) =>
              `<div class="${p}-col" data-c="${i}" style="left:${L + i * (cw + gap)}px;top:${top}px;width:${cw}px;height:${H}px"><div class="${p}-colh"><b class="bebas" style="color:${h.color(col.color, "#3ddc84")}">${h.esc(col.title)}</b><span class="mono">${h.esc(col.label || "")}</span></div></div>`,
          )
          .join("") +
        e.chips
          .map(
            (ch, i) =>
              `<div class="${p}-chip" data-i="${i}" data-pool="${pool}"><i style="background:${h.color(ch.color, h.color((cols[ch.col] || {}).color, "#4f8cff"))}"></i>${h.esc(ch.text)}</div>`,
          )
          .join("")
      );
    },
    setup: (node, e, c) => {
      const cols = e.columns,
        n = cols.length;
      const L = e.x != null ? e.x : 130,
        top = e.y != null ? e.y : 470,
        W = e.w || 1660,
        gap = 24;
      const cw = (W - gap * (n - 1)) / n;
      const pool = e.poolY != null ? e.poolY : 230;
      const colEls = Array.from(node.querySelectorAll(`[data-c]`));
      const chips = Array.from(node.querySelectorAll(`.${c.p}-chip`));
      // pool layout: rows centred across the frame, wrapped by measured width
      const widths = chips.map((ch) => ch.offsetWidth || 160);
      const poolPos = [];
      let row = [],
        rw = 0,
        y = pool;
      const flush = () => {
        let x = (1920 - rw + 16) / 2;
        row.forEach((i) => {
          poolPos[i] = [x, y];
          x += widths[i] + 16;
        });
        row = [];
        rw = 0;
        y += 66;
      };
      widths.forEach((w, i) => {
        if (rw + w + 16 > (e.poolW || 1660)) flush();
        row.push(i);
        rw += w + 16;
      });
      flush();
      // column slots, in the order chips are sorted
      const filled = cols.map(() => 0);
      const order = e.chips
        .map((ch, i) => ({
          i,
          t: c.T(ch.at, c.T(cols[ch.col] && cols[ch.col].at, null)),
        }))
        .filter((o) => o.t != null && e.chips[o.i].col != null)
        .sort((a, b) => a.t - b.t);
      const dest = [];
      order.forEach(({ i }) => {
        const ci = e.chips[i].col,
          k = filled[ci]++;
        dest[i] = [L + ci * (cw + gap) + 22, top + 92 + k * 62];
      });
      const sortT = e.chips.map(
        (_, i) => (order.find((o) => o.i === i) || {}).t,
      );
      const colT = cols.map((col, i) => c.T(col.at, c.tIn + 0.4 + i * 0.12));
      return (t) => {
        colEls.forEach((el, i) => {
          const k = c.tw(t, colT[i], colT[i] + 0.5, c.E.outExpo);
          el.style.opacity = k.toFixed(3);
          el.style.transform = `translateY(${((1 - k) * 40).toFixed(1)}px)`;
        });
        chips.forEach((ch, i) => {
          const a = c.tw(
            t,
            stagger(c, i, 0.05),
            stagger(c, i, 0.05) + 0.4,
            c.E.outExpo,
          );
          const st = sortT[i];
          const m = st != null ? c.tw(t, st, st + 0.6, c.E.io3) : 0;
          const [px, py] = poolPos[i] || [0, pool];
          const [dx, dy] = dest[i] || [px, py];
          const x = px + (dx - px) * m,
            yy = py + (dy - py) * m - Math.sin(Math.PI * m) * 60;
          // chips that never get a column fade out once sorting is done
          const gone =
            st == null && e.fadeUnsorted !== false && order.length
              ? c.tw(
                  t,
                  order[order.length - 1].t + 0.4,
                  order[order.length - 1].t + 1,
                )
              : 0;
          ch.style.opacity = (a * (1 - 0.85 * gone)).toFixed(3);
          ch.style.transform = `translate(${x.toFixed(1)}px,${(yy + (1 - a) * -20).toFixed(1)}px)`;
        });
      };
    },
  };

  // An architecture diagram: boxes that appear on cue and links that draw between them.
  X.diagram = {
    absolute: true,
    css: (p) => `
      .${p}-dn { position: absolute; height: 64px; padding: 0 20px; border-radius: 8px; display: flex; align-items: center; justify-content: center; gap: 12px; font-size: 26px; white-space: nowrap; opacity: 0; }
      .${p}-dn small { display: block; font-size: 18px; opacity: 0.7; }
      .${p}-dsub { position: absolute; width: 260px; text-align: center; font-size: 24px; color: #9fdcf0; opacity: 0; }
      .${p}-dsvg { position: absolute; left: 0; top: 0; overflow: visible; }`,
    markup: (e, p, h) => {
      const bp = e.style !== "dark";
      return (
        `<svg class="${p}-dsvg" width="1920" height="1080">${(e.links || []).map((_, i) => `<path data-l="${i}" fill="none" stroke="${bp ? "rgba(34,211,238,0.75)" : "rgba(255,255,255,0.35)"}" stroke-width="3" stroke-linecap="round"/>`).join("")}</svg>` +
        e.nodes
          .map(
            (n, i) =>
              `<div class="${p}-dn ${n.mono === false ? "" : "mono"}" data-n="${i}" style="left:${n.x}px;top:${n.y}px;${n.w ? `width:${n.w}px;` : ""}${bp ? `background:rgba(6,20,48,0.88);border:2px solid ${h.color(n.color, "#22d3ee")};color:#e8fbff;box-shadow:0 0 24px rgba(34,211,238,0.25)` : `background:#151a28;border:2px solid ${h.color(n.color, "#2f3650")};color:#f2f3f7`}">${n.icon ? h.icon(n.icon, 28) : ""}${h.esc(n.text)}</div>${n.sub ? `<div class="${p}-dsub serif" data-s="${i}" style="left:${n.x + (n.w || 200) / 2 - 130}px;top:${n.y + 74}px">${h.esc(n.sub)}</div>` : ""}`,
          )
          .join("")
      );
    },
    setup: (node, e, c) => {
      const nodes = Array.from(node.querySelectorAll(`[data-n]`));
      const subs = {};
      node.querySelectorAll(`[data-s]`).forEach((s) => (subs[s.dataset.s] = s));
      const byId = {};
      e.nodes.forEach((n, i) => (byId[n.id || n.text] = i));
      const nT = e.nodes.map((n, i) =>
        c.T(n.at, stagger(c, i, e.step != null ? e.step : 0.1)),
      );
      const paths = Array.from(node.querySelectorAll(`[data-l]`));
      const links = (e.links || []).map((l, i) => {
        const a = byId[l.from],
          b = byId[l.to];
        if (a == null || b == null)
          throw new Error(
            `COMPOSE diagram: link ${i} names a missing box (${l.from} -> ${l.to})`,
          );
        const A = nodes[a],
          B = nodes[b];
        const aw = A.offsetWidth || e.nodes[a].w || 200,
          bw = B.offsetWidth || e.nodes[b].w || 200;
        const ax = e.nodes[a].x + aw / 2,
          ay = e.nodes[a].y + (e.nodes[a].sub ? 112 : 64),
          bx = e.nodes[b].x + bw / 2,
          by = e.nodes[b].y;
        const flat = Math.abs(by - ay) < 40;
        const d = flat
          ? `M${e.nodes[a].x + aw} ${e.nodes[a].y + 32} L${e.nodes[b].x} ${e.nodes[b].y + 32}`
          : `M${ax} ${ay} C${ax} ${(ay + by) / 2} ${bx} ${(ay + by) / 2} ${bx} ${by}`;
        paths[i].setAttribute("d", d);
        const len = paths[i].getTotalLength ? paths[i].getTotalLength() : 400;
        paths[i].setAttribute("stroke-dasharray", `${len}`);
        return { len, t: c.T(l.at, Math.max(nT[a], nT[b]) + 0.3) };
      });
      return (t) => {
        nodes.forEach((n, i) => {
          const k = c.tw(t, nT[i], nT[i] + 0.45, c.E.outExpo);
          n.style.opacity = k.toFixed(3);
          n.style.transform = `translateY(${((1 - k) * 16).toFixed(1)}px) scale(${(0.92 + 0.08 * k).toFixed(3)})`;
          if (subs[i])
            subs[i].style.opacity = c
              .tw(t, nT[i] + 0.3, nT[i] + 0.8)
              .toFixed(3);
        });
        links.forEach((l, i) => {
          paths[i].setAttribute(
            "stroke-dashoffset",
            (l.len * (1 - c.tw(t, l.t, l.t + 0.6, c.E.out3))).toFixed(1),
          );
        });
      };
    },
  };

  // A browser window with a simple landing page: logo, headline, line, email box and button.
  X.browser = {
    enter: "rise",
    css: (p) => `
      .${p}-br { position: relative; border-radius: 20px; background: #0d1018; border: 1.5px solid #2a3042; box-shadow: 0 40px 90px rgba(0,0,0,0.6); overflow: hidden; }
      .${p}-brb { height: 50px; display: flex; align-items: center; gap: 9px; padding: 0 20px; border-bottom: 1px solid #222838; }
      .${p}-brb i { width: 13px; height: 13px; border-radius: 50%; }
      .${p}-url { margin-left: 18px; height: 30px; padding: 0 16px; border-radius: 15px; background: #161b28; font-size: 18px; color: #8a90a2; display: flex; align-items: center; }
      .${p}-pg { display: flex; flex-direction: column; align-items: center; padding-top: 60px; }
      .${p}-lg { width: 96px; height: 96px; border-radius: 26px; display: flex; align-items: center; justify-content: center; color: #fff; }
      .${p}-h1 { margin-top: 28px; font-family: "Archivo Black", sans-serif; font-size: 76px; color: #f2f3f7; letter-spacing: -0.02em; }
      .${p}-h2 { margin-top: 10px; font-size: 34px; color: #c9ccd8; }
      .${p}-fm { margin-top: 44px; display: flex; gap: 16px; }
      .${p}-in { width: 340px; height: 64px; border-radius: 32px; background: #161b28; border: 1.5px solid #2f3650; font-size: 22px; color: #6b7186; display: flex; align-items: center; padding: 0 26px; }
      .${p}-bt { height: 64px; padding: 0 34px; border-radius: 32px; background: linear-gradient(90deg, #ff9f43, #ff5c8a 55%, #a78bff); color: #fff; font-size: 24px; font-weight: 700; display: flex; align-items: center; white-space: nowrap; }`,
    markup: (e, p, h) =>
      `<div class="${p}-br" style="width:${e.w || 1200}px;height:${e.h || 640}px"><div class="${p}-brb"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i><span class="${p}-url code">${h.esc(e.url || "")}</span></div>
        <div class="${p}-pg"><div class="${p}-lg" style="background:${h.color(e.color, "linear-gradient(135deg, #ff9f43, #ff5c8a)")}">${h.icon(e.icon || "post", 56)}</div>
        <div class="${p}-h1">${h.esc(e.title || "")}</div>${e.text ? `<div class="${p}-h2">${h.esc(e.text)}</div>` : ""}
        ${e.button ? `<div class="${p}-fm">${e.input ? `<div class="${p}-in">${h.esc(e.input)}</div>` : ""}<div class="${p}-bt">${h.esc(e.button)}</div></div>` : ""}</div></div>`,
  };

  // Rows of name, explanation and tag: a stack, a feature list, a cost breakdown.
  X.list = {
    css: (p) => `
      .${p}-li { position: absolute; left: 0; height: 74px; border-radius: 12px; background: rgba(21,26,38,0.92); border: 1.5px solid rgba(255,255,255,0.08); display: flex; align-items: center; gap: 22px; padding: 0 24px; white-space: nowrap; opacity: 0; }
      .${p}-li > i { width: 8px; height: 40px; border-radius: 4px; flex: none; }
      .${p}-li b { font-size: 44px; font-weight: 400; padding-top: 4px; min-width: 300px; }
      .${p}-li span { font-size: 26px; color: #c9ccd8; }
      .${p}-li em { margin-left: auto; font-style: normal; font-size: 20px; }`,
    markup: (e, p, h) =>
      e.items
        .map(
          (it, i) =>
            `<div class="${p}-li" data-i="${i}" style="top:${i * (e.gap || 90)}px;width:${e.w || 1300}px"><i style="background:${h.color(it.color, "#4f8cff")}"></i><b class="bebas">${h.esc(it.title)}</b>${it.text ? `<span>${h.esc(it.text)}</span>` : ""}${it.tag ? `<em class="mono" style="color:${h.color(it.color, "#4f8cff")}">${h.esc(it.tag)}</em>` : ""}</div>`,
        )
        .join(""),
    setup: (node, e, c) => {
      const rows = Array.from(node.querySelectorAll(`[data-i]`));
      const times = e.items.map((it, i) =>
        c.T(it.at, stagger(c, i, e.step != null ? e.step : 0.2)),
      );
      return (t) =>
        rows.forEach((row, i) => {
          const k = c.tw(t, times[i], times[i] + 0.5, c.E.outExpo);
          row.style.opacity = k.toFixed(3);
          row.style.transform = `translateX(${((1 - k) * -40).toFixed(1)}px)`;
        });
    },
  };

  // ---------- backdrops ----------
  const TINTS = {
    navy: ["#171c36", "#0c0f1d"],
    blue: ["#16203a", "#0a0e1a"],
    violet: ["#1d1830", "#0c0c18"],
    warm: ["#2b1c12", "#150d08"],
    green: ["#10261f", "#08130f"],
    rose: ["#2a1420", "#120a10"],
    ink: ["#14161f", "#0a0b10"],
  };
  const glows = (p, list) =>
    (list || [])
      .map(
        (g) =>
          `<div class="${p}-glw" style="left:${g.x}px;top:${g.y}px;width:${g.w || 900}px;height:${g.h || 700}px;background:${COLOR(g.color, "#4f8cff")};opacity:${g.opacity != null ? g.opacity : 0.14}"></div>`,
      )
      .join("");
  let COLOR = (c, f) => c || f;
  window.COMPOSE_SETS = {
    /** A dark night backdrop with a tinted centre, optional grid, vertical lines and colour glows. */
    night: (p, o, color) => {
      COLOR = color;
      const [a, b] =
        TINTS[o.tint] ||
        (/^#/.test(o.tint || "") ? [o.tint, "#0a0b12"] : TINTS.navy);
      return {
        world: "",
        screen: "",
        under: `${o.grid ? `<div class="${p}-grd"></div>` : ""}${o.lines ? `<div class="${p}-lns"></div>` : ""}${glows(p, o.glows)}`,
        css: `
          .${p}-grd { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px); background-size: 60px 60px; -webkit-mask-image: radial-gradient(ellipse 70% 65% at 50% 50%, #000 30%, transparent 100%); }
          .${p}-lns { position: absolute; left: -100px; top: 0; width: 2120px; height: 1080px; background: repeating-linear-gradient(90deg, rgba(255,210,160,0.025) 0px, rgba(255,210,160,0.025) 2px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 120px); }
          .${p}-glw { position: absolute; border-radius: 50%; filter: blur(120px); }`,
        bg: `radial-gradient(ellipse 80% 75% at 50% 45%, ${a} 0%, ${b} 56%, #05060b 100%)`,
        ambience: false,
      };
    },
    /** A blueprint: deep blue with a cyan grid, for architecture diagrams. */
    blueprint: (p, o, color) => {
      COLOR = color;
      return {
        world: "",
        screen: "",
        under: `<div class="${p}-bpg"></div><div class="${p}-bpm"></div>${glows(p, o.glows)}`,
        css: `
          .${p}-bpg { position: absolute; inset: 0; background-image: linear-gradient(rgba(34,211,238,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.10) 1px, transparent 1px); background-size: 48px 48px; }
          .${p}-bpm { position: absolute; inset: 0; background-image: linear-gradient(rgba(34,211,238,0.16) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(34,211,238,0.16) 1.5px, transparent 1.5px); background-size: 240px 240px; }
          .${p}-glw { position: absolute; border-radius: 50%; filter: blur(120px); }`,
        bg: "radial-gradient(ellipse 85% 75% at 50% 45%, #10305c 0%, #0a2147 42%, #061430 78%, #040c1f 100%)",
        ambience: false,
      };
    },
  };
})();
