/* The chat story pack: a `messenger` element. Only pages of episodes that use it load this
   file, so other projects are unchanged.
   - Themes: "imessage", "whatsapp" or "discord", light or `dark`, in a phone `frame` or
     filling its box ("full").
   - Messages arrive on their beats (default: one per spoken line, from the line's speaker),
     with typing dots before the other side's messages, a picture card (`image`), read
     receipts under the last sent message, and the list scrolls up as it fills.
   - A `twist` slams a card over the chat on its beat and shakes the scene.
   Names and colours come from the episode cast (window.CAST) when `from` is a cast id.
   Every update is a pure function of t. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const THEMES = {
    imessage: {
      light: {
        bg: "#ffffff",
        head: "#f6f6f8",
        headInk: "#111",
        me: "#0a84ff",
        meInk: "#fff",
        them: "#e9e9eb",
        themInk: "#111",
        sub: "#8e8e93",
        bar: "#f6f6f8",
        line: "#d8d8dc",
      },
      dark: {
        bg: "#000000",
        head: "#1c1c1e",
        headInk: "#f2f2f7",
        me: "#0a84ff",
        meInk: "#fff",
        them: "#262628",
        themInk: "#f2f2f7",
        sub: "#8e8e93",
        bar: "#1c1c1e",
        line: "#2c2c2e",
      },
    },
    whatsapp: {
      light: {
        bg: "#efeae2",
        head: "#008069",
        headInk: "#fff",
        me: "#d9fdd3",
        meInk: "#111b21",
        them: "#ffffff",
        themInk: "#111b21",
        sub: "#667781",
        bar: "#f0f2f5",
        line: "#d1d7db",
      },
      dark: {
        bg: "#0b141a",
        head: "#202c33",
        headInk: "#e9edef",
        me: "#005c4b",
        meInk: "#e9edef",
        them: "#202c33",
        themInk: "#e9edef",
        sub: "#8696a0",
        bar: "#202c33",
        line: "#2a3942",
      },
    },
    discord: {
      light: {
        bg: "#ffffff",
        head: "#f2f3f5",
        headInk: "#060607",
        me: "transparent",
        meInk: "#2e3338",
        them: "transparent",
        themInk: "#2e3338",
        sub: "#5c5e66",
        bar: "#ebedef",
        line: "#e3e5e8",
      },
      dark: {
        bg: "#313338",
        head: "#2b2d31",
        headInk: "#f2f3f5",
        me: "transparent",
        meInk: "#dbdee1",
        them: "transparent",
        themInk: "#dbdee1",
        sub: "#949ba4",
        bar: "#383a40",
        line: "#1f2023",
      },
    },
  };
  const PALETTE = [
    "#f23f43",
    "#23a55a",
    "#f0b232",
    "#5865f2",
    "#eb459e",
    "#00a8fc",
  ];
  const cast = () => window.CAST || {};
  const nameOf = (id) =>
    (cast()[id] && cast()[id].name) ||
    String(id || "")
      .replace(/[-_]/g, " ")
      .replace(/^./, (s) => s.toUpperCase());

  X.messenger = {
    css: (p) => `
      .${p}-ms { position: relative; overflow: hidden; font-family: Inter, "Segoe UI", Roboto, sans-serif; }
      .${p}-ms-phone { border-radius: 56px; padding: 14px; background: #0c0d12; box-shadow: 0 0 0 3px #2a2e3c, 0 40px 90px rgba(0,0,0,0.6); }
      .${p}-ms-scr { position: relative; width: 100%; height: 100%; overflow: hidden; display: flex; flex-direction: column; }
      .${p}-ms-phone .${p}-ms-scr { border-radius: 44px; }
      .${p}-ms-hd { flex: none; display: flex; align-items: center; gap: 0.6em; padding: 0.7em 0.9em; }
      .${p}-ms-av { flex: none; width: 2.1em; height: 2.1em; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 700; font-size: 0.9em; }
      .${p}-ms-nm { font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .${p}-ms-st { font-size: 0.7em; opacity: 0.8; white-space: nowrap; }
      .${p}-ms-ls { position: relative; flex: 1; overflow: hidden; }
      .${p}-ms-in { position: absolute; left: 0; right: 0; bottom: 0; padding: 0.4em 0.75em 0.6em; }
      .${p}-ms-w { overflow: hidden; }
      .${p}-ms-m { display: flex; flex-direction: column; padding-top: 0.32em; }
      .${p}-ms-m.me { align-items: flex-end; }
      .${p}-ms-b { max-width: 76%; padding: 0.42em 0.72em; border-radius: 1.05em; line-height: 1.28; overflow-wrap: anywhere; transform-origin: 0 100%; }
      .${p}-ms-m.me .${p}-ms-b { transform-origin: 100% 100%; }
      .${p}-ms-who { font-size: 0.68em; font-weight: 700; margin: 0 0 0.15em 0.8em; }
      .${p}-ms-rc { font-size: 0.62em; margin: 0.2em 0.4em 0 0; }
      .${p}-ms-tk { font-size: 0.7em; margin-left: 0.45em; letter-spacing: -0.2em; }
      .${p}-ms-b > span:first-child + .${p}-ms-tk, .${p}-ms-b span + .${p}-ms-tk { float: right; margin-top: 0.42em; }
      .${p}-ms-img { width: 9em; height: 6.4em; border-radius: 0.6em; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.2em; color: #fff; font-size: 0.8em; margin: 0.1em 0; }
      .${p}-ms-dots { display: inline-flex; gap: 0.28em; padding: 0.62em 0.8em; border-radius: 1.05em; }
      .${p}-ms-dots i { width: 0.5em; height: 0.5em; border-radius: 50%; background: currentColor; }
      .${p}-ms-dc { display: flex; gap: 0.7em; padding-top: 0.55em; }
      .${p}-ms-dc .${p}-ms-av { width: 2.2em; height: 2.2em; }
      .${p}-ms-dn { font-weight: 700; font-size: 0.86em; }
      .${p}-ms-dt { font-size: 0.6em; margin-left: 0.5em; font-weight: 400; }
      .${p}-ms-bar { flex: none; display: flex; align-items: center; gap: 0.5em; padding: 0.55em 0.8em 0.8em; }
      .${p}-ms-fld { flex: 1; height: 1.9em; border-radius: 0.95em; padding: 0 0.8em; display: flex; align-items: center; font-size: 0.78em; }
      .${p}-ms-tw { position: absolute; left: 6%; right: 6%; top: 38%; padding: 0.4em 0.5em 0.25em; text-align: center; font-family: "Bebas Neue", sans-serif; font-size: 2.4em; letter-spacing: 0.04em; color: #fff; border-radius: 0.3em; border: 0.12em solid #fff; opacity: 0; box-shadow: 0 0.4em 1.2em rgba(0,0,0,0.5); }
      .${p}-ms-fl { position: absolute; inset: 0; opacity: 0; pointer-events: none; }`,
    markup: (e, p, h) => {
      // setup draws the messages (they may come from the spoken lines): keep the helpers
      e.__h = h;
      const theme = THEMES[e.theme] ? e.theme : "imessage";
      const C = THEMES[theme][e.dark ? "dark" : "light"];
      const phone = (e.frame || "phone") === "phone";
      const W = e.w || 520,
        H = e.h || 820,
        size = e.size || Math.round(W / 19);
      const title = e.title || (e.group ? "Group" : nameOf(e.with || "them"));
      // without a title, setup names the chat after the first other speaker
      const nm = e.title || e.with ? "" : " data-nm";
      const avCol = h.color(e.avatar, "#8e8e93");
      const status =
        e.status || (theme === "whatsapp" && !e.group ? "online" : "");
      const head =
        theme === "discord"
          ? `<div class="${p}-ms-hd" style="background:${C.head};color:${C.headInk};border-bottom:2px solid ${C.line}"><span style="opacity:0.6;font-size:1.3em">#</span><div class="${p}-ms-nm"${nm}>${h.esc(title)}</div></div>`
          : `<div class="${p}-ms-hd" style="background:${C.head};color:${C.headInk};${phone ? "padding-top:1.6em;" : ""}${theme === "imessage" ? "flex-direction:column;gap:0.25em;border-bottom:1px solid " + C.line : ""}"><div class="${p}-ms-av"${nm ? " data-ai" : ""} style="background:${avCol}">${h.esc(title.slice(0, 1).toUpperCase())}</div><div style="${theme === "imessage" ? "text-align:center" : ""}"><div class="${p}-ms-nm"${nm} style="${theme === "imessage" ? "font-size:0.72em;font-weight:500" : ""}">${h.esc(title)}</div>${status ? `<div class="${p}-ms-st" data-st>${h.esc(status)}</div>` : theme === "imessage" ? `<div class="${p}-ms-st" data-st></div>` : ""}</div></div>`;
      const bar = `<div class="${p}-ms-bar" style="background:${C.bar};border-top:1px solid ${C.line}"><div class="${p}-ms-fld" style="background:${theme === "discord" ? C.line : C.bg};color:${C.sub}">${theme === "discord" ? `Message #${h.esc(title)}` : theme === "whatsapp" ? "Message" : "iMessage"}</div></div>`;
      const pattern =
        theme === "whatsapp"
          ? `background-image:radial-gradient(${e.dark ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.045)"} 1.5px, transparent 1.6px);background-size:22px 22px;`
          : "";
      const twist = e.twist
        ? `<div class="${p}-ms-fl" data-fl style="background:${h.color(e.twist.color, "#ff4d5e")}"></div><div class="${p}-ms-tw" data-tw style="background:${h.color(e.twist.color, "#ff4d5e")}">${h.esc(e.twist.text || "PLOT TWIST")}</div>`
        : "";
      return `<div class="${p}-ms${phone ? ` ${p}-ms-phone` : ""}" style="width:${W}px;height:${H}px;font-size:${size}px;${phone ? "" : "border-radius:18px;"}"><div class="${p}-ms-scr" style="background:${C.bg};${pattern}">${head}<div class="${p}-ms-ls" data-ls><div class="${p}-ms-in" data-in></div></div>${bar}</div>${twist}</div>`;
    },
    setup: (node, e, c) => {
      const p = c.p;
      const theme = THEMES[e.theme] ? e.theme : "imessage";
      const C = THEMES[theme][e.dark ? "dark" : "light"];
      const inner = node.querySelector("[data-in]");
      const statusEl = node.querySelector("[data-st]");
      const esc = (s) =>
        String(s).replace(
          /[&<>"]/g,
          (ch) =>
            ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch],
        );
      // the messages: the ones written, or one per spoken line from its speaker
      const msgs = (
        e.messages && e.messages.length
          ? e.messages.map((m) => ({ ...m, t: c.T(m.at, null) }))
          : c.lines.map((l) => ({
              from: l.who || (l.n % 2 ? "them" : "me"),
              text: l.text,
              t: l.start,
            }))
      ).map((m, i) => ({
        ...m,
        // a message without a beat follows the one before it
        t: m.t != null ? m.t : i ? null : c.tIn + 0.3,
      }));
      msgs.forEach((m, i) => {
        if (m.t == null) m.t = msgs[i - 1].t + 1.2;
      });
      // the phone's owner: `me`, else the cast's first member when they write here, else the first sender
      const first = Object.keys(cast())[0];
      const me =
        e.me ||
        (first && msgs.some((m) => m.from === first) ? first : null) ||
        (msgs[0] && msgs[0].from) ||
        "me";
      const people = [...new Set(msgs.map((m) => m.from))];
      const other = people.find((x) => x !== me);
      if (other)
        node
          .querySelectorAll("[data-nm]")
          .forEach((el) => (el.textContent = nameOf(other)));
      node.querySelectorAll("[data-ai]").forEach(
        (el) =>
          (el.textContent = nameOf(other || "them")
            .slice(0, 1)
            .toUpperCase()),
      );
      const group = e.group != null ? e.group : people.length > 2;
      const colOf = (id, k) =>
        (cast()[id] && cast()[id].color) || PALETTE[k % PALETTE.length];
      const receipts = e.receipts !== false;
      const lastMine = msgs.reduce((n, m, i) => (m.from === me ? i : n), -1);
      const html = msgs
        .map((m, i) => {
          const mine = m.from === me;
          const img = m.image
            ? `<div class="${p}-ms-img" style="background:linear-gradient(135deg,${c.color(m.image.color, "#5865f2")},#1b1f2e)">${m.image.icon ? `<div data-ic="${esc(m.image.icon)}"></div>` : ""}${m.image.label ? `<div>${esc(m.image.label)}</div>` : ""}</div>`
            : "";
          const text = m.text ? `<span>${esc(m.text)}</span>` : "";
          if (theme === "discord") {
            const k = people.indexOf(m.from);
            return `<div class="${p}-ms-w" data-w><div class="${p}-ms-dc"><div class="${p}-ms-av" style="background:${colOf(m.from, k)}">${esc(nameOf(m.from).slice(0, 1))}</div><div style="min-width:0;color:${C.themInk}"><div class="${p}-ms-dn" style="color:${colOf(m.from, k)}">${esc(nameOf(m.from))}<span class="${p}-ms-dt" style="color:${C.sub}">Today</span></div>${text}${img}</div></div></div>`;
          }
          const bg = mine ? C.me : C.them,
            ink = mine ? C.meInk : C.themInk;
          const who =
            group && !mine
              ? `<div class="${p}-ms-who" style="color:${colOf(m.from, people.indexOf(m.from))}">${esc(nameOf(m.from))}</div>`
              : "";
          const ticks =
            theme === "whatsapp" && mine && receipts
              ? `<span class="${p}-ms-tk" data-tk style="color:${C.sub}">✓✓</span>`
              : "";
          const rc =
            theme === "imessage" && mine && receipts && i === lastMine
              ? `<div class="${p}-ms-rc" data-rc style="color:${C.sub}">Delivered</div>`
              : "";
          const dots =
            !mine && m.typing !== false
              ? `<div data-dt style="display:none"><span class="${p}-ms-dots" style="background:${C.them};color:${C.sub}"><i></i><i></i><i></i></span></div>`
              : "";
          return `<div class="${p}-ms-w" data-w>${dots}<div class="${p}-ms-m${mine ? " me" : ""}" data-m>${who}<div class="${p}-ms-b" style="background:${bg};color:${ink}${theme === "whatsapp" ? ";border-radius:0.5em;box-shadow:0 1px 0.5px rgba(0,0,0,0.13)" : ""}${m.image && !m.text ? ";padding:0.18em;width:max-content" : ""}">${img}${text}${ticks}</div>${rc}</div></div>`;
        })
        .join("");
      inner.innerHTML = html;
      inner.querySelectorAll("[data-ic]").forEach((el) => {
        el.outerHTML = e.__h ? e.__h.icon(el.dataset.ic, 44, 1.8) : "";
      });
      const wraps = Array.from(inner.querySelectorAll("[data-w]"));
      const parts = wraps.map((w, i) => ({
        w,
        m: w.querySelector("[data-m]") || w.firstElementChild,
        b: w.querySelector(`.${p}-ms-b`),
        dots: w.querySelector("[data-dt]"),
        tk: w.querySelector("[data-tk]"),
        rc: w.querySelector("[data-rc]"),
        t: msgs[i].t,
        mine: msgs[i].from === me,
        // the other side types for a moment first
        dt:
          msgs[i].from !== me && msgs[i].typing !== false
            ? Math.max(c.tIn, msgs[i].t - 1.1)
            : null,
      }));
      // read: when the other side next starts typing or writes (or `readAt`)
      const readAt = (i) => {
        if (e.readAt != null) return c.T(e.readAt, Infinity);
        const next = parts.find((q, k) => k > i && !q.mine);
        return next ? (next.dt != null ? next.dt : next.t) - 0.2 : Infinity;
      };
      parts.forEach((q, i) => {
        q.read = q.mine ? readAt(i) : Infinity;
        // the typing bubble's height, for the slide from it to the message
        q.dh = 0;
        if (q.dots) {
          q.dots.style.display = "block";
          q.dh = q.dots.offsetHeight;
          q.dots.style.display = "none";
        }
      });
      const twT = e.twist ? c.T(e.twist.at, null) : null;
      if (twT != null && c.shake) c.shake(twT);
      const tw = node.querySelector("[data-tw]"),
        fl = node.querySelector("[data-fl]");
      return (t) => {
        let typing = false;
        parts.forEach((q) => {
          const showDots = q.dt != null && t >= q.dt && t < q.t;
          if (q.dots) q.dots.style.display = showDots ? "block" : "none";
          if (showDots) {
            typing = true;
            q.dots.querySelectorAll("i").forEach((d, k) => {
              const s = Math.sin((t - q.dt) * 7 - k * 0.9);
              d.style.opacity = (0.45 + 0.4 * Math.max(0, s)).toFixed(2);
              d.style.transform = `translateY(${(-0.12 * Math.max(0, s)).toFixed(3)}em)`;
            });
          }
          const k = c.tw(t, q.t, q.t + 0.32, c.E.outBack);
          q.m.style.display = t >= q.t ? "" : "none";
          if (q.b) {
            q.b.style.transform = `scale(${(0.6 + 0.4 * Math.min(1.05, k)).toFixed(3)})`;
            q.b.style.opacity = Math.min(1, k * 2).toFixed(2);
          } else q.m.style.opacity = Math.min(1, k * 2).toFixed(2);
          if (q.tk) q.tk.style.color = t >= q.read ? "#53bdeb" : C.sub;
          if (q.rc) q.rc.textContent = t >= q.read ? "Read" : "Delivered";
          // the wrapper grows as the message arrives, so the list slides up smoothly
          const kh = c.tw(t, q.t, q.t + 0.28, c.E.io3);
          const full =
            (showDots ? q.dots.offsetHeight : 0) +
            (t >= q.t ? q.m.offsetHeight : 0);
          const prev = q.dh;
          q.w.style.height = `${(t >= q.t ? prev + (full - prev) * kh : full).toFixed(1)}px`;
        });
        if (statusEl && !e.status)
          statusEl.textContent = typing
            ? "typing…"
            : theme === "whatsapp"
              ? "online"
              : "";
        if (tw && twT != null) {
          const a = c.tw(t, twT, twT + 0.18, c.E.outBack);
          tw.style.opacity = Math.min(1, a * 2).toFixed(2);
          tw.style.transform = `rotate(-4deg) scale(${(1.8 - 0.8 * Math.min(1, a)).toFixed(3)})`;
          fl.style.opacity = (
            0.55 *
            (1 - c.tw(t, twT, twT + 0.5, c.E.lin)) *
            (t >= twT ? 1 : 0)
          ).toFixed(3);
        }
      };
    },
  };
})();
