/* The story narration pack: a `post` element and a `satisfying` set. Only pages of episodes
   that use one load this file, so other projects are unchanged.
   - post: a forum post card (community, author, votes, title, body) whose body lights up word
     by word as it is read (default: the body is the spoken lines, word timings from them),
     scrolling when it is long; comments slide in under it on their beats; `source` and
     `credit` sit in its footer.
   - satisfying: a generated loop behind a story (`kind` marbles, runner or slime; no game
     footage): marbles rolling down ramps, a runner leaping across rooftops, or slime flowing.
   Every update is a pure function of t. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const S = (window.COMPOSE_SETS = window.COMPOSE_SETS || {});
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch],
    );
  const fmtVotes = (n) =>
    n >= 1e6
      ? `${(n / 1e6).toFixed(1)}M`
      : n >= 1e4
        ? `${Math.round(n / 1e3)}k`
        : n >= 1e3
          ? `${(n / 1e3).toFixed(1)}k`
          : String(n);
  const ARROW = (up, col) =>
    `<svg width="0.95em" height="0.95em" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="2.4" stroke-linejoin="round"><path d="${up ? "M12 4l8 9h-5v7H9v-7H4z" : "M12 20l8-9h-5V4H9v7H4z"}"/></svg>`;

  X.post = {
    css: (p) => `
      .${p}-xspo { position: relative; font-family: Inter, "Segoe UI", Roboto, sans-serif; }
      .${p}-xspc { border-radius: 0.7em; padding: 0.8em 0.95em 0.6em; box-shadow: 0 0.8em 2.2em rgba(0,0,0,0.45); display: flex; flex-direction: column; }
      .${p}-xsph { display: flex; align-items: center; gap: 0.5em; font-size: 0.72em; white-space: nowrap; overflow: hidden; }
      .${p}-xspa { width: 1.9em; height: 1.9em; border-radius: 50%; flex: none; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 800; }
      .${p}-xspt { font-weight: 800; line-height: 1.18; margin: 0.45em 0 0.35em; }
      .${p}-xspw { position: relative; overflow: hidden; flex: 1; }
      .${p}-xspb { line-height: 1.42; }
      .${p}-xspb span { border-radius: 0.2em; padding: 0 0.04em; }
      .${p}-xspf { display: flex; align-items: center; gap: 1.1em; font-size: 0.7em; font-weight: 700; padding-top: 0.55em; white-space: nowrap; }
      .${p}-xspv { display: flex; align-items: center; gap: 0.35em; border-radius: 1em; padding: 0.25em 0.6em; }
      .${p}-xsps { font-size: 0.58em; padding-top: 0.45em; opacity: 0.75; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .${p}-xspm { margin-top: 0.45em; border-radius: 0.6em; padding: 0.5em 0.75em; font-size: 0.8em; box-shadow: 0 0.5em 1.4em rgba(0,0,0,0.35); }
      .${p}-xspmh { font-size: 0.78em; font-weight: 700; opacity: 0.8; margin-bottom: 0.15em; }`,
    markup: (e, p, h) => {
      const dark = e.theme === "dark";
      const C = dark
        ? {
            card: "#1a1a1b",
            ink: "#d7dadc",
            sub: "#818384",
            pill: "#272729",
            mark: "rgba(255,214,10,0.38)",
          }
        : {
            card: "#ffffff",
            ink: "#1c1c1c",
            sub: "#576f76",
            pill: "#eef1f3",
            mark: "rgba(255,214,10,0.55)",
          };
      e.__c = C;
      const W = e.w || 900,
        H = e.h || 760,
        size = e.size || Math.round(W / 26);
      const acc = h.color(e.color, "#ff4500");
      const comm = e.community || "c/stories";
      const head = `<div class="${p}-xsph" style="color:${C.sub}"><div class="${p}-xspa" style="background:${acc}">${h.esc(
        comm
          .replace(/^[a-z]\//i, "")
          .slice(0, 1)
          .toUpperCase(),
      )}</div><b style="color:${C.ink}">${h.esc(comm)}</b><span>·</span><span>${h.esc(e.ago || "5h")}</span>${e.author ? `<span>·</span><span>${h.esc(e.author)}</span>` : ""}</div>`;
      const title = e.title
        ? `<div class="${p}-xspt" style="color:${C.ink};font-size:${(e.titleSize || 1.22).toFixed(2)}em">${h.esc(e.title)}</div>`
        : "";
      const foot = `<div class="${p}-xspf" style="color:${C.sub}"><div class="${p}-xspv" style="background:${C.pill}">${ARROW(true, acc)}<span data-vv style="color:${C.ink}">${fmtVotes(e.votes || 0)}</span>${ARROW(false, C.sub)}</div><div class="${p}-xspv" style="background:${C.pill}">💬 <span>${fmtVotes(e.commentCount != null ? e.commentCount : (e.comments || []).length)}</span></div><div class="${p}-xspv" style="background:${C.pill}">Share</div></div>`;
      const src =
        e.source || e.credit
          ? `<div class="${p}-xsps" style="color:${C.sub}">${e.source ? `Source: ${h.esc(e.source)}` : ""}${e.source && e.credit ? " · " : ""}${e.credit ? `Story by ${h.esc(e.credit)}` : ""}</div>`
          : "";
      const comments = (e.comments || [])
        .map(
          (m, i) =>
            `<div class="${p}-xspm" data-cm="${i}" style="background:${C.card};color:${C.ink};opacity:0"><div class="${p}-xspmh" style="color:${C.sub}">${h.esc(m.author || "u/reader")} · ▲ ${fmtVotes(m.votes || 0)}</div>${h.esc(m.text)}</div>`,
        )
        .join("");
      return `<div class="${p}-xspo" style="width:${W}px;height:${H}px;font-size:${size}px"><div class="${p}-xspc" data-card style="background:${C.card};height:100%;box-sizing:border-box">${head}${title}<div class="${p}-xspw" data-win><div class="${p}-xspb" data-body style="color:${C.ink}"></div></div>${foot}${src}</div><div data-cms style="position:absolute;left:0.6em;right:0.6em;bottom:0">${comments}</div></div>`;
    },
    setup: (node, e, c) => {
      const C = e.__c;
      const body = node.querySelector("[data-body]"),
        win = node.querySelector("[data-win]");
      // the words and when each is read: from the spoken lines, or spread over them
      const words = [];
      const span0 = c.lines.length ? c.lines[0].start : c.tIn + 0.3;
      const span1 = c.lines.length
        ? c.lines[c.lines.length - 1].end
        : c.DUR - 0.8;
      if (e.body) {
        const ws = e.body.split(/\s+/).filter(Boolean);
        const lens = ws.map((w) => w.length + 1),
          total = lens.reduce((a, b) => a + b, 0);
        let acc = 0;
        ws.forEach((w, i) => {
          words.push({ w, t: span0 + ((span1 - span0) * acc) / total });
          acc += lens[i];
        });
      } else
        c.lines.forEach((l) => {
          const ws = l.text.split(/\s+/).filter(Boolean);
          // A pronunciation override can change the number or order of spoken words.
          const norm = (w) => w.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
          const aligned = l.words?.length === ws.length &&
            ws.every((w, i) => norm(w) === norm(l.words[i].text));
          const total = ws.reduce((a, w) => a + w.length + 1, 0);
          let acc = 0;
          ws.forEach((w, i) => {
            const offset = aligned ? l.words[i].startSeconds : ((l.end - l.start) * acc) / total;
            words.push({ w, t: l.start + offset });
            acc += w.length + 1;
          });
        });
      if (e.title === "Update" && /^update:$/i.test(words[0]?.w)) words.shift();
      body.innerHTML = words.map((x) => `<span>${esc(x.w)}</span>`).join(" ");
      const spans = Array.from(body.children);
      // a short body grows to fill its window (a long one keeps its size and scrolls)
      for (let k = 1.7; k > 1; k -= 0.1) {
        body.style.fontSize = `${k.toFixed(1)}em`;
        if (body.scrollHeight <= win.clientHeight * 0.92) break;
        body.style.fontSize = "";
      }
      // Keep short posts compact. Reserve space for every future word before playback.
      if (!e.comments?.length && e.w && e.h && body.scrollHeight > 0) {
        const spare = win.clientHeight - body.scrollHeight - 16;
        if (spare > 0 && e.w < 800)
          node.querySelector("[data-card]").style.height = (e.h - spare) + "px";
      }
      const hl = e.highlight !== false;
      const cms = Array.from(node.querySelectorAll("[data-cm]")).map(
        (el, i) => {
          const m = e.comments[i];
          const n = e.comments.length;
          // default: the comments arrive over the last line
          const last = c.lines[c.lines.length - 1];
          const t =
            m.at != null
              ? c.T(m.at, 0)
              : last
                ? last.start + ((last.end - last.start) * i) / n
                : c.tIn + 1 + i;
          return { el, t };
        },
      );
      return (t) => {
        let cur = -1;
        words.forEach((w, i) => {
          if (t >= w.t) cur = i;
        });
        spans.forEach((sp, i) => {
          sp.style.background = hl && i === cur ? C.mark : "transparent";
          // Keep the text laid out while withholding the ending, including after a backward seek.
          // A separately authored body can describe something other than the voice.
          sp.style.opacity = hl && i > cur ? (e.body ? "0.55" : "0") : "1";
        });
        // the current word (one line under it) stays in view: the body scrolls up
        if (cur >= 0 && body.scrollHeight > win.clientHeight) {
          const sp = spans[cur];
          const want = sp.offsetTop + sp.offsetHeight * 2 - win.clientHeight;
          const y = Math.max(
            0,
            Math.min(body.scrollHeight - win.clientHeight, want),
          );
          body.style.transform = `translateY(${(-y).toFixed(1)}px)`;
        } else body.style.transform = "";
        // comments slide up over the card's lower part
        cms.forEach((q) => {
          const k = c.tw(t, q.t, q.t + 0.4, c.E.outBack);
          q.el.style.opacity = Math.min(1, k * 2).toFixed(2);
          q.el.style.transform = `translateY(${((1 - Math.min(1, k)) * 60).toFixed(1)}px)`;
        });
      };
    },
  };

  // ---------- satisfying: generated loops ----------
  const PAL = [
    "#ff6b6b",
    "#ffd43b",
    "#51cf66",
    "#339af0",
    "#cc5de8",
    "#ff922b",
  ];
  S.satisfying = (p, o) => {
    const kind = ["marbles", "runner", "slime"].includes(o.kind)
      ? o.kind
      : "marbles";
    const bg = { marbles: "#14121f", runner: "#ff9a6b", slime: "#170f26" }[
      kind
    ];
    return {
      world: "",
      screen: "",
      under: `<svg class="${p}-xssf" data-sf></svg><div class="${p}-xssfv"></div>`,
      css: `
        .${p}-xssf { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
        .${p}-xssfv { position: absolute; inset: 0; background: radial-gradient(ellipse 80% 70% at 50% 50%, rgba(0,0,0,0) 45%, rgba(0,0,0,${kind === "runner" ? 0.25 : 0.55}) 100%); }`,
      bg:
        kind === "runner"
          ? "linear-gradient(180deg, #ffb38a 0%, #ff7f6b 45%, #b3476d 100%)"
          : `radial-gradient(ellipse 90% 80% at 50% 40%, ${kind === "slime" ? "#2b1a45" : "#262040"} 0%, ${bg} 70%)`,
      ambience: false,
      setup: (root, { sceneStart = 0 } = {}) => {
        const svg = root.querySelector(`[data-sf]`);
        if (!svg) return null;
        const W = root.offsetWidth || 1920,
          H = root.offsetHeight || 1080;
        svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
        const NS = "http://www.w3.org/2000/svg";
        const add = (tag, attrs, parent) => {
          const el = document.createElementNS(NS, tag);
          Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
          (parent || svg).appendChild(el);
          return el;
        };
        const u = Math.min(W, H) / 1080;
        if (kind === "marbles") {
          // ramps zigzag down the frame; marbles roll along them and loop
          const n = 6,
            pts = [];
          for (let i = 0; i <= n; i++) {
            const y = H * (0.08 + (0.84 * i) / n);
            pts.push([i % 2 ? W * 0.84 : W * 0.16, y]);
          }
          const d = pts
            .map(
              (q, i) => `${i ? "L" : "M"}${q[0].toFixed(0)} ${q[1].toFixed(0)}`,
            )
            .join(" ");
          add("path", {
            d,
            fill: "none",
            stroke: "#3b3560",
            "stroke-width": 44 * u,
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
          });
          add("path", {
            d,
            fill: "none",
            stroke: "#5c548f",
            "stroke-width": 8 * u,
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            transform: `translate(0 ${18 * u})`,
          });
          const segs = pts.slice(1).map((q, i) => {
            const a = pts[i];
            return { a, b: q, len: Math.hypot(q[0] - a[0], q[1] - a[1]) };
          });
          const L = segs.reduce((s, g) => s + g.len, 0);
          const at = (s) => {
            s = ((s % L) + L) % L;
            for (const g of segs) {
              if (s <= g.len) {
                const k = s / g.len;
                return [
                  g.a[0] + (g.b[0] - g.a[0]) * k,
                  g.a[1] + (g.b[1] - g.a[1]) * k,
                ];
              }
              s -= g.len;
            }
            return pts[0];
          };
          const R = 26 * u;
          const balls = Array.from({ length: 14 }, (_, i) => {
            const g = add("g", {});
            add("circle", { r: R, fill: PAL[i % PAL.length] }, g);
            add(
              "circle",
              {
                r: R * 0.35,
                cx: -R * 0.35,
                cy: -R * 0.35,
                fill: "rgba(255,255,255,0.55)",
              },
              g,
            );
            return g;
          });
          const speed = 260 * u;
          return (t) =>
            balls.forEach((g, i) => {
              const [x, y] = at(t * speed + (i * L) / balls.length);
              g.setAttribute(
                "transform",
                `translate(${x.toFixed(1)} ${(y - R).toFixed(1)})`,
              );
            });
        }
        if (kind === "runner") {
          // rooftops scroll by; a runner keeps to them and leaps each gap
          const roofs = [];
          let x = 0,
            k = 0;
          const tile = W * 3;
          while (x < tile) {
            const w = W * (0.28 + (0.18 * ((k * 37) % 5)) / 4);
            // tall frames keep the roofs below the story card
            const top =
              H * ((H > W ? 0.77 : 0.62) + (0.06 * ((k * 53) % 3)) / 2);
            roofs.push({ x, w, top });
            x += w + W * (0.07 + 0.03 * (k % 2));
            k++;
          }
          const len = x;
          add("circle", {
            cx: W * 0.78,
            cy: H * 0.24,
            r: 90 * u,
            fill: "#fff3c4",
            opacity: 0.85,
          });
          const layer = add("g", {});
          [0, 1].forEach((copy) =>
            roofs.forEach((r) => {
              add(
                "rect",
                {
                  x: r.x + copy * len,
                  y: r.top,
                  width: r.w,
                  height: H,
                  fill: "#3a1d3f",
                },
                layer,
              );
              for (let wy = r.top + 40 * u; wy < H; wy += 70 * u)
                for (
                  let wx = r.x + 30 * u;
                  wx < r.x + r.w - 40 * u;
                  wx += 60 * u
                )
                  add(
                    "rect",
                    {
                      x: wx + copy * len,
                      y: wy,
                      width: 22 * u,
                      height: 30 * u,
                      fill: Math.floor(wx + wy) % 3 ? "#5a2f5e" : "#ffc978",
                      opacity: 0.8,
                    },
                    layer,
                  );
            }),
          );
          const man = add("g", {});
          const st = {
            stroke: "#160c1a",
            "stroke-width": 12 * u,
            "stroke-linecap": "round",
            fill: "none",
          };
          add(
            "circle",
            { cx: 0, cy: -150 * u, r: 22 * u, fill: "#160c1a" },
            man,
          );
          add("path", { d: `M0 ${-128 * u} L${6 * u} ${-70 * u}`, ...st }, man);
          const legs = [add("path", st, man), add("path", st, man)];
          const arms = [add("path", st, man), add("path", st, man)];
          const speed = 520 * u,
            mx = W * (H > W ? 0.3 : 0.1);
          const roofTop = (wx) => {
            const xx = ((wx % len) + len) % len;
            const r = roofs.find((q) => xx >= q.x && xx <= q.x + q.w);
            return r ? r.top : null;
          };
          return (t) => {
            // Continue the run across cuts and random seeks.
            t += sceneStart;
            const off = t * speed;
            layer.setAttribute(
              "transform",
              `translate(${(-(off % len)).toFixed(1)} 0)`,
            );
            // where the runner is over: a roof, or a gap to leap (a parabola between roof edges)
            const wx = off + mx;
            let y = roofTop(wx);
            if (y == null) {
              const xx = ((wx % len) + len) % len;
              const i = roofs.findIndex((q) => q.x > xx);
              const a = roofs[(i - 1 + roofs.length) % roofs.length],
                b = roofs[i >= 0 ? i : 0];
              const g0 = a.x + a.w,
                g1 = i >= 0 ? b.x : len;
              const q = (xx - g0) / Math.max(1, g1 - g0);
              y = a.top + (b.top - a.top) * q - Math.sin(Math.PI * q) * 160 * u;
            }
            const ph = t * 11;
            legs.forEach((l, i) => {
              const s = Math.sin(ph + i * Math.PI);
              l.setAttribute(
                "d",
                `M${6 * u} ${-70 * u} L${(6 + s * 34) * u} ${-34 * u} L${(s * 40 - 6) * u} 0`,
              );
            });
            arms.forEach((l, i) => {
              const s = Math.sin(ph + Math.PI + i * Math.PI);
              l.setAttribute(
                "d",
                `M${2 * u} ${-118 * u} L${s * 34 * u} ${-92 * u} L${(s * 44 + 12) * u} ${-104 * u}`,
              );
            });
            man.setAttribute(
              "transform",
              `translate(${mx.toFixed(1)} ${y.toFixed(1)}) rotate(8)`,
            );
          };
        }
        // slime: glossy blobs flow along a loop and merge (a goo filter)
        const defs = add("defs", {});
        const f = add("filter", { id: `${p}-goo` }, defs);
        add("feGaussianBlur", { in: "SourceGraphic", stdDeviation: 22 * u }, f);
        add(
          "feColorMatrix",
          { values: "1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 28 -11" },
          f,
        );
        const g = add("g", { filter: `url(#${p}-goo)` });
        const blobs = Array.from({ length: 16 }, (_, i) =>
          add(
            "circle",
            {
              r: (60 + (i % 4) * 22) * u,
              fill: ["#ff6fd8", "#7c4dff", "#3ddcff"][i % 3],
            },
            g,
          ),
        );
        const sheen = add("g", { opacity: 0.35 });
        const dots = blobs.map(() =>
          add("circle", { r: 14 * u, fill: "#fff" }, sheen),
        );
        return (t) =>
          blobs.forEach((b, i) => {
            const ph = (2 * Math.PI * i) / blobs.length + t * 0.35;
            const x =
              W / 2 + Math.cos(ph) * W * 0.32 + Math.sin(t * 0.9 + i) * 40 * u;
            const y =
              H * 0.55 +
              Math.sin(ph * 2) * H * 0.22 +
              Math.cos(t * 0.7 + i * 2) * 30 * u;
            b.setAttribute("cx", x.toFixed(1));
            b.setAttribute("cy", y.toFixed(1));
            dots[i].setAttribute("cx", (x - 24 * u).toFixed(1));
            dots[i].setAttribute("cy", (y - 24 * u).toFixed(1));
          });
      },
    };
  };
})();
