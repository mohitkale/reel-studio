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
            return `<em style="${h.ink(e.accent, "#ffc857")}">${h.esc(w)}</em>`;
          return h.esc(w);
        })
        .join("");
      return `<div style="width:${e.w || 1920}px;text-align:${e.align || "center"}">
        ${e.kicker ? `<div class="${p}-tkick mono" style="color:${h.color(e.kickerColor, "#ffc857")}">${h.esc(e.kicker)}</div>` : ""}
        <div class="${p}-title bebas" style="font-size:${e.size || 110}px;${h.ink(e.color, "#f2f3f7")}">${words.replace(/\n/g, "<br>")}</div></div>`;
    },
    setup: (node, e, c) => {
      const bars = Array.from(node.querySelectorAll("s i"));
      const at = c.T(e.strikeAt, c.tIn + 0.5);
      const typer = window.COMPOSE_TYPER(
        node.querySelector(`.${c.p}-title`),
        e,
        c,
      );
      return (t) => {
        bars.forEach((b, i) => {
          b.style.transform = `scaleX(${c.tw(t, at + i * 0.15, at + i * 0.15 + 0.3, c.E.out3).toFixed(3)})`;
        });
        if (typer) typer(t);
      };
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
      // each row arrives on its own cue, or in turn after the phone
      const rowT = (e.items || []).map((it, i) =>
        c.T(it.at, stagger(c, i, 0.1) + 0.2),
      );
      return (t) =>
        rows.forEach((row, i) => {
          const k = c.tw(t, rowT[i], rowT[i] + 0.4, c.E.outExpo);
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
      .${p}-bbar { position: absolute; border-radius: 12px 12px 0 0; transform-origin: 50% 100%; transform: scaleY(0); }
      .${p}-bv { position: absolute; text-align: center; font-size: 40px; color: #f2f3f7; white-space: nowrap; }
      .${p}-bl { position: absolute; text-align: center; font-size: 22px; font-weight: 700; color: #c9b8a4; letter-spacing: 0.02em; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 960,
        H = e.h || 500,
        n = e.items.length;
      const slot = W / n,
        bw = Math.min(e.barWidth || 96, slot * 0.7);
      const total = (it) =>
        it.segments ? it.segments.reduce((a, g) => a + g.value, 0) : it.value;
      const max = e.max || Math.max(...e.items.map(total), 1);
      return `${e.title ? `<div class="${p}-bch mono" style="color:${h.color(e.titleColor, "#ffcf9a")}">${h.esc(e.title)}</div>` : ""}
        <div class="${p}-bbase" style="left:0;top:${100 + H}px;width:${W}px;background:${e.baseColor || "#4a3b2e"}"></div>
        ${e.items
          .map((it, i) => {
            const bh = Math.max(4, (H * total(it)) / max),
              x = i * slot + (slot - bw) / 2;
            return `<div class="${p}-bbar" data-i="${i}" style="left:${x}px;top:${100 + H - bh}px;width:${bw}px;height:${bh}px;background:${it.segments ? "none" : h.color(it.color, "#4f8cff")};display:flex;flex-direction:column-reverse;overflow:hidden">${it.segments ? it.segments.map((g) => `<span style="display:block;flex:none;width:100%;border-radius:0;height:${((g.value / total(it)) * 100).toFixed(2)}%;background:${h.color(g.color, "#4f8cff")}"></span>`).join("") : ""}</div>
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
          vals[i].style.opacity = (
            e.showValues === false ? 0 : c.tw(t, s, s + 0.3) * dim
          ).toFixed(3);
          const v = e.items[i].segments
            ? e.items[i].segments.reduce((a, g) => a + g.value, 0)
            : e.items[i].value;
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
      `<div class="${p}-stat" style="text-align:${e.align || "left"}">${e.label ? `<div class="${p}-sk mono" style="color:${h.color(e.labelColor, "#ffc857")}">${h.esc(e.label)}</div>` : ""}<div class="${p}-sn bebas" style="font-size:${e.size || 200}px;${h.ink(e.color, "#f2f3f7")}">${h.esc(e.prefix || "")}<b style="font-weight:400">0</b>${h.esc(e.suffix || "")}</div>${e.note ? `<div class="${p}-ss serif">${h.esc(e.note)}</div>` : ""}</div>`,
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
  // A sparkline path filling w x h (values scaled to their own range), for a dashboard card.
  const spark = (vals, w, h, col) => {
    const lo = Math.min(...vals),
      hi = Math.max(...vals),
      d = vals
        .map(
          (v, i) =>
            `${i ? "L" : "M"}${((i / (vals.length - 1)) * w).toFixed(1)} ${(h - ((v - lo) / Math.max(1e-6, hi - lo)) * h).toFixed(1)}`,
        )
        .join(" ");
    return `<svg width="${w}" height="${h}" style="position:absolute;left:24px;bottom:26px;overflow:visible"><path data-spark d="${d}" fill="none" stroke="${col}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 6px ${col})"/></svg>`;
  };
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
      .${p}-card .${p}-cg { position: absolute; inset: -2px; border-radius: 26px; border: 3px solid; opacity: 0; }
      .${p}-cstp { position: absolute; padding: 8px 30px 0; border-radius: 16px; border: 6px solid; background: rgba(42,10,16,0.88); white-space: nowrap; line-height: 1.1; opacity: 0; box-shadow: 0 0 60px rgba(255,77,94,0.35); }`,
    markup: (e, p, h) => {
      const kickRow = e.items.some((it) => it.kicker);
      const cols = e.cols || e.items.length,
        w = e.w || 520,
        ch = e.h || 220,
        gap = e.gap || 40;
      const rows = Math.ceil(e.items.length / cols);
      const stamp = e.stamp
        ? (() => {
            const sc = h.color(e.stamp.color, "#ff4d5e");
            return `<div class="${p}-cstp bebas" data-stamp data-overlay style="left:${((cols * w + (cols - 1) * gap) / 2 + (e.stamp.dx || 0)).toFixed(0)}px;top:${((rows * ch + (rows - 1) * gap) / 2 + (e.stamp.dy || 0)).toFixed(0)}px;font-size:${e.stamp.size || 88}px;color:${sc};border-color:${sc}">${h.esc(e.stamp.text)}</div>`;
          })()
        : "";
      return (
        e.items
          .map((it, i) => {
            const col = i % cols,
              row = Math.floor(i / cols);
            const x = it.x != null ? it.x : col * (w + gap),
              y = it.y != null ? it.y : row * (ch + gap);
            const accent = h.color(it.color, "#ffc857");
            const pad = it.icon || it.letter ? (e.letterSize || 64) + 42 : 28;
            return `<div class="${p}-card" data-layout-card data-i="${i}" style="left:${x}px;top:${y}px;width:${w}px;height:${ch}px;padding-left:${pad}px">
          ${it.letter ? `<div class="${p}-ci" style="background:${accent}${e.letterSize ? `;width:${e.letterSize}px;height:${e.letterSize}px;font-size:${Math.round(e.letterSize * 0.66)}px;border-radius:${Math.round(e.letterSize * 0.28)}px` : ""}">${h.esc(it.letter)}</div>` : it.icon ? `<div class="${p}-ci" style="background:color-mix(in srgb, ${accent} 16%, transparent);color:${accent};border:2px solid ${accent}">${h.icon(it.icon, 36)}</div>` : ""}
          ${it.tag ? `<div class="${p}-ctag mono" style="color:${accent};border:1.5px solid ${accent}">${h.esc(it.tag)}</div>` : ""}
          <div data-card-copy>
          ${kickRow ? `<div class="mono" style="font-size:20px;line-height:1.2;height:24px;color:#8a90a2;margin-bottom:10px;white-space:nowrap">${it.kicker ? h.esc(it.kicker) : ""}</div>` : ""}
          <div class="${p}-ct bebas" style="${h.ink(it.titleColor || e.titleColor || it.color, "#ffc857")}">${h.esc(it.title)}</div>
          ${it.sub ? `<div class="${p}-cs">${h.esc(it.sub)}</div>` : ""}
          ${it.bullets ? `<ul>${it.bullets.map((b) => `<li><i style="background:${accent}"></i>${h.esc(b)}</li>`).join("")}</ul>` : ""}
          ${it.note ? `<div class="${p}-cn serif">${h.esc(it.note)}</div>` : ""}${it.spark && it.spark.length > 1 ? spark(it.spark, w - 48, Math.round(Math.min(110, ch * 0.32)), accent) : ""}
          </div><div class="${p}-cg" style="border-color:${accent};box-shadow:0 0 50px ${accent}"></div></div>`;
          })
          .join("") + stamp
      );
    },
    setup: (node, e, c) => {
      const cards = Array.from(node.querySelectorAll(`.${c.p}-card`));
      const times = e.items.map((it, i) =>
        c.T(it.at, stagger(c, i, e.step != null ? e.step : 0.18)),
      );
      const hi = e.highlight ? c.T(e.highlight.at, null) : null;
      const stampEl = node.querySelector("[data-stamp]");
      const stampAt = e.stamp ? c.T(e.stamp.at, c.tIn + 1) : 0;
      if (stampEl) c.shake(stampAt);
      // tone: a card's accent (border, tint, icon, tag, title, glow) blends to a new colour on a beat
      const tones = (e.tone || [])
        .map((k) => ({
          t: c.T(k.at, c.tIn),
          col: rgbOf(c.color(k.color, "#ffc857")),
          item: k.item,
        }))
        .sort((a, b) => a.t - b.t);
      const toned = cards.map((card, i) => {
        const keys = tones.filter((k) => k.item == null || k.item === i);
        if (!keys.length) return null;
        const it = e.items[i];
        return {
          keys,
          from: rgbOf(c.color(it.color, "#ffc857")),
          title:
            !it.titleColor && !e.titleColor && it.color !== "gradient"
              ? card.querySelector(`.${c.p}-ct`)
              : null,
          ci: card.querySelector(`.${c.p}-ci`),
          letter: !!it.letter,
          tag: card.querySelector(`.${c.p}-ctag`),
          dots: Array.from(card.querySelectorAll("li i")),
          spark: card.querySelector("[data-spark]"),
          glow: card.lastElementChild,
        };
      });
      const tone = (card, z, t) => {
        let col = z.from,
          m = 0;
        z.keys.forEach((k) => {
          const q = c.tw(t, k.t, k.t + 0.5, c.E.io3);
          col = mixRgb(col, k.col, q);
          m = Math.max(m, q);
        });
        const bd = mixRgb([255, 255, 255], col, m);
        card.style.borderColor = rgba(bd, 0.12 + 0.5 * m);
        card.style.background = `linear-gradient(180deg, ${rgba(mixRgb([28, 32, 48], col, 0.22 * m), 0.96)}, ${rgba(mixRgb([14, 16, 26], col, 0.08 * m), 0.96)})`;
        const a = rgba(col);
        if (z.title) z.title.style.color = a;
        if (z.ci) {
          if (z.letter) z.ci.style.background = a;
          else {
            z.ci.style.color = a;
            z.ci.style.borderColor = a;
            z.ci.style.background = rgba(col, 0.16);
          }
        }
        if (z.tag) {
          z.tag.style.color = a;
          z.tag.style.borderColor = a;
        }
        z.dots.forEach((d) => (d.style.background = a));
        if (z.spark) z.spark.setAttribute("stroke", a);
        z.glow.style.borderColor = a;
        z.glow.style.boxShadow = `0 0 50px ${a}`;
      };
      // sparklines draw themselves just after their card lands
      const sparks = cards.map((card) => {
        const s = card.querySelector("[data-spark]");
        if (!s) return null;
        const L = s.getTotalLength ? s.getTotalLength() : 600;
        s.setAttribute("stroke-dasharray", `${L.toFixed(1)} ${L.toFixed(1)}`);
        return { s, L };
      });
      return (t) => {
        if (stampEl) {
          const q = c.tw(t, stampAt - 0.12, stampAt, c.E.in3);
          stampEl.style.opacity = q.toFixed(3);
          stampEl.style.transform = `translate(-50%,-50%) rotate(${e.stamp.rotate != null ? e.stamp.rotate : -8}deg) scale(${(2.3 - 1.3 * q).toFixed(3)})`;
        }
        cards.forEach((card, i) => {
          const k = c.tw(t, times[i], times[i] + 0.55, c.E.outExpo);
          if (sparks[i])
            sparks[i].s.setAttribute(
              "stroke-dashoffset",
              (
                sparks[i].L *
                (1 - c.tw(t, times[i] + 0.3, times[i] + 1.4, c.E.io3))
              ).toFixed(1),
            );
          const lit = e.highlight && e.highlight.item === i;
          const g = hi != null && lit ? c.tw(t, hi, hi + 0.4) : 0;
          const dim = hi != null && !lit ? 1 - 0.5 * c.tw(t, hi, hi + 0.4) : 1;
          card.style.opacity = (k * dim).toFixed(3);
          card.style.transform = `translateY(${((1 - k) * 40).toFixed(1)}px) scale(${(0.96 + 0.04 * k + 0.04 * g).toFixed(3)})`;
          card.lastElementChild.style.opacity = g.toFixed(3);
          if (toned[i]) tone(card, toned[i], t);
        });
      };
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
      .${p}-chip i { width: 10px; height: 10px; border-radius: 50%; flex: none; }
      .${p}-chip.${p}-card2 { height: auto; display: block; padding: 12px 18px 10px 26px; border-radius: 14px; background: #f6f1e4; border: none; color: #1c1f2a; box-shadow: 0 14px 34px rgba(0,0,0,0.45); overflow: hidden; }
      .${p}-chip.${p}-card2 i { position: absolute; left: 0; top: 0; bottom: 0; width: 9px; height: auto; border-radius: 0; }
      .${p}-chip.${p}-card2 small { display: block; margin-top: 4px; font-size: 17px; color: #8a8270; letter-spacing: 0.16em; font-weight: 500; }
      .${p}-colg { position: absolute; inset: -3px; border-radius: 26px; border: 3px solid; opacity: 0; }`,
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
              `<div class="${p}-col" data-c="${i}" style="left:${L + i * (cw + gap)}px;top:${top}px;width:${cw}px;height:${H}px"><div class="${p}-colh"><b class="bebas" style="color:${h.color(col.color, "#3ddc84")}">${h.esc(col.title)}</b><span class="mono">${h.esc(col.label || "")}</span></div><div class="${p}-colg" style="border-color:${h.color(col.color, "#3ddc84")};box-shadow:0 0 50px ${h.color(col.color, "#3ddc84")}"></div></div>`,
          )
          .join("") +
        e.chips
          .map(
            (ch, i) =>
              `<div class="${p}-chip${e.chipStyle === "card" ? ` ${p}-card2` : ""}" data-i="${i}" data-pool="${pool}"${e.chipStyle === "card" && e.chipW ? ` style="width:${e.chipW}px"` : ""}><i style="background:${h.color(ch.color, h.color((cols[ch.col] || {}).color, "#4f8cff"))}"></i>${h.esc(ch.text)}${ch.sub ? `<small class="mono">${h.esc(ch.sub)}</small>` : ""}</div>`,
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
        dest[i] = [
          L + ci * (cw + gap) + 22,
          top + 92 + k * (e.chipStyle === "card" ? e.chipGap || 96 : 62),
        ];
      });
      const sortT = e.chips.map(
        (_, i) => (order.find((o) => o.i === i) || {}).t,
      );
      const colT = cols.map((col, i) => c.T(col.at, c.tIn + 0.4 + i * 0.12));
      const hiT = e.highlight ? c.T(e.highlight.at, null) : null;
      const glows = colEls.map((el) => el.querySelector(`.${c.p}-colg`));
      return (t) => {
        const hk = hiT != null ? c.tw(t, hiT, hiT + 0.4) : 0;
        colEls.forEach((el, i) => {
          const k = c.tw(t, colT[i], colT[i] + 0.5, c.E.outExpo);
          const lit = e.highlight && e.highlight.col === i;
          el.style.opacity = (
            k * (lit || !e.highlight ? 1 : 1 - 0.6 * hk)
          ).toFixed(3);
          if (glows[i]) glows[i].style.opacity = (lit ? hk : 0).toFixed(3);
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
          const dimC =
            e.highlight &&
            e.chips[i].col != null &&
            e.chips[i].col !== e.highlight.col
              ? 1 - 0.6 * hk
              : 1;
          ch.style.opacity = (a * (1 - 0.85 * gone) * dimC).toFixed(3);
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
      .${p}-dsvg { position: absolute; left: 0; top: 0; overflow: visible; }
      .${p}-dn > .${p}-dt { position: absolute; inset: -1px; border-radius: 8px; background: linear-gradient(135deg, #ff9f43, #ff5c8a 55%, #a78bff); opacity: 0; }
      .${p}-dn > .${p}-dx { position: relative; min-width: 0; max-width: 100%; display: flex; align-items: center; gap: 12px; }
      .${p}-dn > .${p}-dl { position: absolute; right: -15px; top: -17px; width: 34px; height: 34px; border-radius: 50%; background: #061430; border: 2px solid #ffc857; display: flex; align-items: center; justify-content: center; opacity: 0; }
      .${p}-dfl { position: absolute; font-size: 20px; letter-spacing: 0.3em; color: #9beeff; white-space: nowrap; padding: 2px 14px; background: #061430; transform: translateX(-50%); opacity: 0; }
      .${p}-dcy { position: absolute; left: 0; top: 0; overflow: visible; }
      .${p}-dspot { position: absolute; opacity: 0; background: linear-gradient(180deg, rgba(255,236,214,0) 0%, rgba(255,236,214,0.07) 40%, rgba(255,236,214,0.2) 100%); clip-path: polygon(43% 0, 57% 0, 100% 100%, 0 100%); }
      .${p}-dpool { position: absolute; opacity: 0; border-radius: 50%; background: radial-gradient(ellipse, rgba(255,236,214,0.3), rgba(255,236,214,0) 70%); }`,
    markup: (e, p, h) => {
      const bp = e.style !== "dark";
      const lock = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffc857" stroke-width="2.6" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path data-sh d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
      const box = frameBox(e);
      // a database cylinder drawn to fill the node's box: a body, two bands and a lit top
      const cyl = (n, W, H) => {
        const col = h.color(n.color, bp ? "#22d3ee" : "#ff4d5e");
        const ry = Math.round(Math.min(H * 0.14, W * 0.2)),
          rx = W / 2 - 1.5;
        const band = (y) =>
          `<path d="M1.5 ${y.toFixed(1)} A${rx} ${ry} 0 0 0 ${W - 1.5} ${y.toFixed(1)}" fill="none" stroke="${col}" stroke-width="2" stroke-opacity="0.6"/>`;
        return `<svg class="${p}-dcy" width="${W}" height="${H}" style="filter:drop-shadow(0 0 16px color-mix(in srgb, ${col} 55%, transparent))"><path d="M1.5 ${ry} V${H - ry} A${rx} ${ry} 0 0 0 ${W - 1.5} ${H - ry} V${ry}" fill="color-mix(in srgb, ${col} 16%, #0c1122)" stroke="${col}" stroke-width="3"/>${band(ry + (H - 2 * ry) / 3)}${band(ry + ((H - 2 * ry) * 2) / 3)}<ellipse cx="${W / 2}" cy="${ry}" rx="${rx}" ry="${ry}" fill="color-mix(in srgb, ${col} 30%, #141a30)" stroke="${col}" stroke-width="3"/></svg>`;
      };
      const size = (n) =>
        n.shape === "cylinder"
          ? [n.w || 160, n.h || 170]
          : [n.w || 200, n.h || 64];
      // a spotlight: a cone of light from above, and a pool of light under the box
      const spots = e.nodes
        .map((n, i) => {
          if (n.spot == null) return "";
          const [W, H] = size(n);
          const cw = Math.round(W * 1.9),
            top = Math.max(-200, n.y - 520);
          return `<div class="${p}-dspot" data-spot="${i}" style="left:${n.x + W / 2 - cw / 2}px;top:${top}px;width:${cw}px;height:${n.y + H * 0.92 - top}px"></div><div class="${p}-dpool" data-pool="${i}" style="left:${n.x + W / 2 - cw * 0.6}px;top:${n.y + H * 0.92 - 40}px;width:${cw * 1.2}px;height:80px"></div>`;
        })
        .join("");
      // packets: dots that travel along a link on a beat (one, or a train of `count`)
      const packets = (e.links || [])
        .map((l, i) =>
          (l.packets || [])
            .map((k, j) =>
              Array.from(
                { length: k.count || 1 },
                (_, m) =>
                  `<circle data-pk="${i}:${j}:${m}" r="${k.size || 7}" fill="${h.color(k.color, k.back ? "#3ddc84" : bp ? "#7ff0ff" : "#ffc857")}" opacity="0" style="filter:drop-shadow(0 0 8px ${h.color(k.color, k.back ? "#3ddc84" : bp ? "#7ff0ff" : "#ffc857")})"/>`,
              ).join(""),
            )
            .join(""),
        )
        .join("");
      return (
        spots +
        `<svg class="${p}-dsvg" width="1920" height="1080">${box ? `<rect data-frame x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="10" fill="none" stroke="rgba(155,238,255,0.55)" stroke-width="2" stroke-dasharray="10 9"/>` : ""}${(e.links || []).map((_, i) => `<path data-l="${i}" fill="none" stroke="${bp ? "rgba(34,211,238,0.75)" : "rgba(255,255,255,0.35)"}" stroke-width="3" stroke-linecap="round"/>`).join("")}${packets}</svg>` +
        (box && e.frame.label
          ? `<div class="${p}-dfl mono" style="left:${box.x + box.w / 2}px;top:${box.y + box.h - 14}px">${h.esc(e.frame.label)}</div>`
          : "") +
        e.nodes
          .map((n, i) => {
            const cy = n.shape === "cylinder";
            const [W, H] = size(n);
            const ry = Math.round(Math.min(H * 0.14, W * 0.2));
            const look = cy
              ? `width:${W}px;height:${H}px;padding:${ry * 2}px 8px 0;box-sizing:border-box;background:none;border:none;color:${bp ? "#e8fbff" : "#f2f3f7"};`
              : `${n.w ? `width:${n.w}px;` : ""}${n.h ? `height:${n.h}px;` : ""}`;
            const skin = cy
              ? ""
              : bp
                ? `background:rgba(6,20,48,0.88);border:2px solid ${h.color(n.color, "#22d3ee")};color:#e8fbff;box-shadow:0 0 24px rgba(34,211,238,0.25)`
                : `background:#151a28;border:2px solid ${h.color(n.color, "#2f3650")};color:#f2f3f7`;
            return `<div class="${p}-dn ${n.display ? "bebas" : n.mono === false ? "" : "mono"}" data-n="${i}" style="left:${n.x}px;top:${n.y}px;${n.w && n.w < 150 ? "padding-inline:6px;" : ""}${look}${n.display ? `font-size:${n.size || 34}px;padding-top:${cy ? ry * 2 + 4 : 4}px;` : n.size ? `font-size:${n.size}px;` : ""}${skin}">${cy ? cyl(n, W, H) : ""}<i class="${p}-dt"${cy ? ' style="display:none"' : ""}></i><span class="${p}-dx"${n.icon && !n.text.trim() ? ` style="color:${h.color(n.color, bp ? "#22d3ee" : "#f2f3f7")}"` : ""}>${n.icon ? (n.text.trim() ? h.icon(n.icon, 28) : h.icon(n.icon, Math.round(Math.min(n.w || 64, n.h || 64) * 0.72), 1.5)) : ""}${n.text.trim() ? h.esc(n.text) : ""}</span>${e.locks ? `<b class="${p}-dl">${lock}</b>` : ""}</div>${n.sub ? `<div class="${p}-dsub serif" data-s="${i}" style="left:${n.x + (n.w || (cy ? W : 200)) / 2 - 130}px;top:${n.y + (cy ? H + 10 : 74)}px">${h.esc(n.sub)}</div>` : ""}`;
          })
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
        const ah = A.offsetHeight || e.nodes[a].h || 64,
          bh = B.offsetHeight || e.nodes[b].h || 64;
        const ax = e.nodes[a].x + aw / 2,
          ay = e.nodes[a].y + ah + (e.nodes[a].sub ? 48 : 0),
          bx = e.nodes[b].x + bw / 2,
          by = e.nodes[b].y;
        // side by side only when the two boxes share a row; otherwise a curve from bottom to top
        const flat = by < ay - 4 && e.nodes[b].y + bh > e.nodes[a].y + 4;
        const left = e.nodes[b].x < e.nodes[a].x;
        // "side": leave from the side facing the other box and arrive at its side, as an S-curve
        const sx = left ? e.nodes[a].x : e.nodes[a].x + aw,
          sy = e.nodes[a].y + ah / 2,
          tx = left ? e.nodes[b].x + bw : e.nodes[b].x,
          ty = e.nodes[b].y + bh / 2;
        const d =
          l.route === "side"
            ? `M${sx} ${sy} C${(sx + tx) / 2} ${sy} ${(sx + tx) / 2} ${ty} ${tx} ${ty}`
            : flat
              ? `M${left ? e.nodes[a].x : e.nodes[a].x + aw} ${e.nodes[a].y + ah / 2} L${left ? e.nodes[b].x + bw : e.nodes[b].x} ${e.nodes[b].y + bh / 2}`
              : `M${ax} ${ay} C${ax} ${(ay + by) / 2} ${bx} ${(ay + by) / 2} ${bx} ${by}`;
        paths[i].setAttribute("d", d);
        const len = paths[i].getTotalLength ? paths[i].getTotalLength() : 400;
        paths[i].setAttribute("stroke-dasharray", `${len}`);
        return { len, t: c.T(l.at, Math.max(nT[a], nT[b]) + 0.3) };
      });
      // frame, padlocks that snap on, then open one by one into the gradient
      const frame = node.querySelector("[data-frame]");
      const flab = node.querySelector(`.${c.p}-dfl`);
      let fLen = 0;
      if (frame) {
        fLen = frame.getTotalLength ? frame.getTotalLength() : 4000;
        frame.style.strokeDasharray = `${fLen}`;
      }
      const fT = e.frame ? c.T(e.frame.at, Math.max(...nT) + 0.4) : 0;
      const L = e.locks || null;
      const lockT = L ? c.T(L.at, Math.max(...nT) + 0.5) : 0;
      const openT = L && L.open != null ? c.T(L.open, null) : null;
      const step = L ? (L.step != null ? L.step : 0.085) : 0;
      const locks = nodes.map((n) => n.querySelector(`.${c.p}-dl`));
      // a box with its own `open` opens on that beat; with no diagram-wide `open` the rest stay locked
      const nOpen = e.nodes.map((n) =>
        n.open != null ? c.T(n.open, null) : null,
      );
      const tints = nodes.map((n) => n.querySelector(`.${c.p}-dt`));
      const spots = Array.from(node.querySelectorAll("[data-spot]")).map(
        (s) => ({
          s,
          pool: node.querySelector(`[data-pool="${s.dataset.spot}"]`),
          t: c.T(e.nodes[+s.dataset.spot].spot, c.tIn),
        }),
      );
      // packets: [link, spec, index in its train] -> a dot gliding along the link's path
      const pk = Array.from(node.querySelectorAll("[data-pk]")).map((el) => {
        const [i, j, m] = el.dataset.pk.split(":").map(Number);
        const k = e.links[i].packets[j];
        const dur = k.dur || 0.7;
        const t0 = c.T(k.at, links[i].t + 0.4) + m * (k.gap || 0.18);
        return {
          el,
          path: paths[i],
          len: links[i].len,
          t0,
          dur,
          back: !!k.back,
          stop: k.stop != null ? k.stop : 1,
          // a train that stops short queues up, each dot a little behind the one ahead
          queue: k.stop != null && k.stop < 1 ? m * 2.4 * (k.size || 7) : 0,
          hold: k.stop != null && k.stop < 1,
        };
      });
      return (t) => {
        spots.forEach(({ s, pool, t: st }) => {
          const k = c.tw(t, st, st + 0.6, c.E.out3);
          s.style.opacity = k.toFixed(3);
          if (pool) pool.style.opacity = k.toFixed(3);
        });
        pk.forEach((q) => {
          if (t < q.t0) {
            q.el.setAttribute("opacity", "0");
            return;
          }
          const u = c.tw(t, q.t0, q.t0 + q.dur, c.E.lin);
          const d = Math.max(0, q.len * q.stop * u - q.queue * u);
          const at = q.back ? q.len - d : d;
          const pt = q.path.getPointAtLength
            ? q.path.getPointAtLength(Math.max(0, Math.min(q.len, at)))
            : { x: 0, y: 0 };
          q.el.setAttribute("cx", pt.x.toFixed(1));
          q.el.setAttribute("cy", pt.y.toFixed(1));
          const fadeIn = c.tw(t, q.t0, q.t0 + 0.12);
          const fadeOut = q.hold
            ? 0
            : c.tw(t, q.t0 + q.dur, q.t0 + q.dur + 0.25);
          q.el.setAttribute("opacity", (fadeIn * (1 - fadeOut)).toFixed(3));
        });
        if (frame) {
          const k = c.tw(t, fT, fT + 1.2, c.E.io3);
          frame.style.strokeDashoffset = (fLen * (1 - k)).toFixed(1);
          if (k >= 1) frame.style.strokeDasharray = "10 9";
          else frame.style.strokeDasharray = `${fLen}`;
          if (flab) flab.style.opacity = c.tw(t, fT + 0.8, fT + 1.2).toFixed(3);
        }
        if (L)
          nodes.forEach((n, i) => {
            const on = c.tw(
              t,
              lockT + i * 0.04,
              lockT + i * 0.04 + 0.25,
              c.E.outBack,
            );
            const o0 =
              nOpen[i] != null
                ? nOpen[i]
                : openT != null
                  ? openT + i * step
                  : null;
            const op = o0 != null ? c.tw(t, o0, o0 + 0.35, c.E.out3) : 0;
            if (locks[i]) {
              locks[i].style.opacity = (Math.min(1, on) * (1 - op)).toFixed(3);
              locks[i].style.transform =
                `scale(${(1.6 - 0.6 * Math.min(1, on) + 0.4 * op).toFixed(3)}) rotate(${(op * 25).toFixed(1)}deg)`;
            }
            if (tints[i]) tints[i].style.opacity = op.toFixed(3);
          });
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

  // The box around every node of a diagram, padded, for its dashed frame.
  function frameBox(e) {
    if (!e.frame) return null;
    // an explicit rectangle wins: a frame meant to hold labels and notes as well as the boxes
    const f = e.frame;
    if (f.x != null && f.y != null && f.w != null && f.h != null)
      return { x: f.x, y: f.y, w: f.w, h: f.h };
    const pad = e.frame.pad != null ? e.frame.pad : 40;
    const xs = e.nodes.map((n) => n.x),
      ys = e.nodes.map((n) => n.y),
      xe = e.nodes.map((n) => n.x + (n.w || 200)),
      ye = e.nodes.map((n) => n.y + (n.h || 64));
    const x = Math.min(...xs) - pad,
      y = Math.min(...ys) - pad;
    return { x, y, w: Math.max(...xe) + pad - x, h: Math.max(...ye) + pad - y };
  }

  // A browser window with a simple landing page: logo, headline, line, email box and button.
  X.browser = {
    enter: "rise",
    css: (p) => `
      .${p}-br { position: relative; border-radius: 20px; background: #0d1018; border: 1.5px solid #2a3042; box-shadow: 0 40px 90px rgba(0,0,0,0.6); overflow: hidden; }
      .${p}-brb { height: 50px; display: flex; align-items: center; gap: 9px; padding: 0 20px; border-bottom: 1px solid #222838; }
      .${p}-brb i { width: 13px; height: 13px; border-radius: 50%; }
      .${p}-url { margin-left: 18px; height: 30px; padding: 0 16px; border-radius: 15px; background: #161b28; font-size: 18px; color: #8a90a2; display: flex; align-items: center; }
      .${p}-pg { height: calc(100% - 50px); box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px 32px 36px; }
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
      .${p}-li { position: absolute; left: 0; height: 74px; border-radius: 12px; background: rgba(21,26,38,0.92); border: 1.5px solid rgba(255,255,255,0.08); display: flex; align-items: center; gap: min(22px, 4%); padding: 0 24px; white-space: nowrap; opacity: 0; }
      .${p}-li > i { width: 8px; height: min(40px, 70%); border-radius: 4px; flex: none; }
      .${p}-li b { font-size: min(44px, var(--row-type)); font-weight: 400; padding-top: 4px; min-width: 0; flex: 1 1 40%; }
      .${p}-li b:has(+ span) { flex: 0 1 min(300px, 40%); }
      .${p}-li span { min-width: 0; font-size: 26px; color: #c9ccd8; }
      .${p}-li em { min-width: 0; margin-left: auto; font-style: normal; font-size: 20px; }`,
    markup: (e, p, h) => {
      const gap = e.gap || 90;
      const height = Math.min(74, gap - 10);
      // Keep compact rows centered in the original slot for scanner overlays.
      const inset = (Math.min(74, gap) - height) / 2;
      return e.items
        .map(
          (it, i) =>
            `<div class="${p}-li" data-i="${i}" style="top:${i * gap + inset}px;height:${height}px;--row-type:${Math.round(gap * 0.62)}px;width:${e.w || 1300}px"><i style="background:${h.color(it.color, "#4f8cff")}"></i><b class="bebas">${h.esc(it.title)}</b>${it.text ? `<span>${h.esc(it.text)}</span>` : ""}${it.tag ? `<em class="mono" style="color:${h.color(it.color, "#4f8cff")}">${h.esc(it.tag)}</em>` : ""}</div>`,
        )
        .join("");
    },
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

