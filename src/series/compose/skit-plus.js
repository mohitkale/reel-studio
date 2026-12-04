/* SKIT PLUS: stickman, round two (M7). Loaded after stickman.js only by episodes that use one of
   its features (so every other project builds byte-identical). It wraps the `skit` element:
   the new fields are turned into cues, labels and props the stickman rig already understands,
   and what the rig cannot do is drawn after it on each frame, still a pure function of time:
   - labels with `pause`: the freeze lasts while the voice is silent after the label's line.
   - actions between two characters (hand-over, high-five, handshake, push, hug, a phone call
     in split view, sitting at one table): they step together, face each other, and their arms
     reach for each other (a two-bone reach drawn over the rig's arms). */
(function () {
  const X = window.COMPOSE_ELEMENTS || {};
  const base = X.skit;
  if (!base || base.__plus) return;
  const clamp = (x, a, b) =>
    Math.min(b == null ? 1 : b, Math.max(a == null ? 0 : a, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = (k) =>
    k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const f1 = (n) => n.toFixed(1);
  const lineOf = (at) =>
    at && typeof at === "object" && Number.isInteger(at.line) ? at.line : null;
  const SPOT = {
    "far-left": 260,
    left: 560,
    "center-left": 760,
    center: 960,
    "center-right": 1160,
    right: 1360,
    "far-right": 1660,
  };
  const spotX = (v, fallback) =>
    typeof v === "number" ? v : SPOT[v] != null ? SPOT[v] : fallback;
  // how a held prop hangs from the hand (stickman.js: HOLD scale and the drop below the hand)
  const HOLD = {
    laptop: 0.55,
    phone: 0.75,
    coffee: 0.8,
    padlock: 0.55,
    sign: 0.7,
    database: 0.4,
    cloud: 0.4,
    server: 0.25,
  };
  const heldDrop = (o) => {
    const kind = typeof o === "string" ? o : o && o.kind;
    const s = HOLD[kind] || 0.5;
    return kind === "sign" ? 40 * s : kind === "laptop" ? 20 : 12;
  };
  const nums = (s) =>
    (String(s || "").match(/-?\d+(\.\d+)?/g) || []).map(Number);

  // how far apart two characters stand for each action, how long it lasts by default
  const ACT = {
    handshake: { gap: 150, dur: 1.6 },
    "high-five": { gap: 150, dur: 1.1 },
    "hand-over": { gap: 170, dur: 1.4 },
    push: { gap: 130, dur: 0.9 },
    hug: { gap: 64, dur: 2.2 },
    call: { gap: null, dur: null },
    table: { gap: 330, dur: null },
  };

  // The element the rig sees: a copy with what it already understands filled in.
  const derive = (e) => {
    const d = Object.assign({}, e);
    d.labels = (e.labels || []).map((l) => Object.assign({}, l));
    d.do = (e.do || []).slice();
    d.props = (e.props || []).slice();
    return d;
  };

  X.skit = Object.assign({}, base, {
    __plus: true,
    css: (p) =>
      base.css(p) +
      `
      .${p}-qxs { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: visible; pointer-events: none; }`,
    markup: (e, p) => {
      const d = derive(e);
      e.__plus = d;
      const html = base.markup(d, p);
      e.__chars = d.__chars;
      return html;
    },
    setup: (node, e, c) => {
      const d = e.__plus || derive(e);
      if (!d.__chars) d.__chars = e.__chars;
      const chars = d.__chars || [];
      const ids = chars.map((ch) => ch.id);
      const floor = e.floor || 820;
      const scale0 = e.scale || 1;
      const DUR = c.DUR;

      // a label that pauses the voice freezes until the silence after its line ends
      d.labels.forEach((l) => {
        if (!l.pause || l.until != null || l.dur != null) return;
        const n = lineOf(l.at);
        const ln = n != null ? c.lines[n] : null;
        if (!ln) return;
        l.dur = Math.max(0.5, ln.end + l.pause - c.T(l.at, ln.start));
      });
      // the rig holds still while a label freezes it (as stickman.js does)
      const freezes = d.labels
        .filter((l) => l.freeze !== false)
        .map((l) => {
          const a = c.T(l.at, 0);
          return [a, l.until != null ? c.T(l.until, a + 3) : a + (l.dur || 3)];
        });
      const rigT = (t) => {
        for (const [a, b] of freezes) if (t >= a && t < b) return a;
        return t;
      };

      // ---------- where each character is: their spot, then their moves (for planning) ----------
      const plan = chars.map((ch, i) => {
        const spec = e.cast[i];
        const x0 = spotX(spec.at, 300 + i * 400);
        return {
          id: ch.id,
          i,
          x0,
          moves: [],
          spec,
          S: ch.S,
          sc: (spec.scale || 1) * scale0,
        };
      });
      const byId = (id) => plan[ids.indexOf(id)];
      (e.do || []).forEach((q) => {
        const P0 = byId(q.who);
        if (P0 && q.move != null)
          P0.moves.push({ t: c.T(q.at, 0), to: spotX(q.move, P0.x0) });
      });
      const planX = (P0, t) => {
        let x = P0.x0;
        P0.moves
          .slice()
          .sort((a, b) => a.t - b.t)
          .forEach((m) => {
            if (m.t <= t) x = m.to;
          });
        return x;
      };
      const heldAt = (P0, t) => {
        let v = P0.spec.hold || null;
        d.do.forEach((q) => {
          if (q.who === P0.id && q.hold !== undefined && c.T(q.at, 0) <= t)
            v = q.hold === "none" ? null : q.hold;
        });
        return v;
      };
      const cue = (t, who, o) =>
        d.do.push(Object.assign({ at: +t.toFixed(3), who }, o));

      // ---------- actions: steps, looks, holds and poses for the rig; arm reaches for later ----------
      const actions = (e.actions || [])
        .map((a) => ({ a, t0: c.T(a.at, 0) }))
        .sort((p, q) => p.t0 - q.t0)
        .map(({ a, t0 }) => {
          const A = byId(a.who),
            B = byId(a.with);
          if (!A || !B || A === B) return null;
          const kind = ACT[a.type] ? a.type : "handshake";
          const xa = planX(A, t0),
            xb = planX(B, t0);
          const side = xb >= xa ? 1 : -1;
          const m = a.x != null ? a.x : (xa + xb) / 2;
          let tArr = t0;
          const gap = ACT[kind].gap;
          if (gap != null) {
            const ta = m - (side * gap) / 2,
              tb = m + (side * gap) / 2;
            const far = Math.max(Math.abs(ta - xa), Math.abs(tb - xb));
            if (far > 24) {
              const dur = Math.max(0.5, far / 380);
              if (Math.abs(ta - xa) > 4) cue(t0, A.id, { move: ta, dur });
              if (Math.abs(tb - xb) > 4) cue(t0, B.id, { move: tb, dur });
              A.moves.push({ t: t0, to: ta });
              B.moves.push({ t: t0, to: tb });
              tArr = t0 + dur;
            }
          }
          const t1 =
            a.until != null
              ? Math.max(tArr + 0.5, c.T(a.until, DUR))
              : ACT[kind].dur || a.dur
                ? tArr + (a.dur || ACT[kind].dur)
                : DUR + 1;
          // they face each other for the action, then go back to watching whoever talks
          cue(t0, A.id, { look: B.id });
          cue(t0, B.id, { look: A.id });
          if (t1 < DUR) {
            cue(t1, A.id, { look: "auto" });
            cue(t1, B.id, { look: "auto" });
          }
          const act = { a, kind, A, B, side, m, t0, tArr, t1 };
          if (kind === "hand-over") {
            const item = a.item || heldAt(A, t0) || "coffee";
            if (!heldAt(A, t0)) cue(t0, A.id, { hold: item });
            act.tx = tArr + 0.45;
            cue(act.tx, A.id, { hold: "none" });
            cue(act.tx, B.id, { hold: item, expression: "happy" });
          } else if (kind === "high-five") {
            act.tc = tArr + 0.35;
            cue(act.tc, A.id, { expression: "excited" });
            cue(act.tc, B.id, { expression: "excited" });
          } else if (kind === "handshake" || kind === "hug") {
            cue(tArr, A.id, { expression: "happy" });
            cue(tArr, B.id, { expression: "happy" });
          } else if (kind === "push") {
            act.tp = tArr + 0.14;
            cue(act.tp, B.id, {
              move: m + side * (gap / 2 + 230),
              dur: 0.35,
              expression: "shocked",
              ...(a.fall ? { pose: "fall" } : {}),
            });
            B.moves.push({ t: act.tp, to: m + side * (gap / 2 + 230) });
            cue(tArr, A.id, { expression: "angry" });
          } else if (kind === "call") {
            act.held = [A, B].map((P0) => {
              const own = heldAt(P0, t0);
              if (!own) {
                cue(t0, P0.id, { hold: "phone" });
                if (t1 < DUR) cue(t1, P0.id, { hold: "none" });
              }
              return !own;
            });
          } else if (kind === "table") {
            cue(tArr, A.id, { pose: "sit" });
            cue(tArr, B.id, { pose: "sit" });
            if (t1 < DUR) {
              cue(t1, A.id, { pose: "stand" });
              cue(t1, B.id, { pose: "stand" });
            }
          }
          return act;
        })
        .filter(Boolean);

      const draw = base.setup(node, d, c);

      // ---------- what the rig cannot draw: overlays and the arm reaches ----------
      const svg = node.querySelector("svg");
      const back = svg && svg.querySelector("[data-back]");
      const front = svg && svg.querySelector("[data-front]");
      const NS = "http://www.w3.org/2000/svg";
      const add = (parent, html) => {
        const g = document.createElementNS(NS, "g");
        g.innerHTML = html;
        parent.appendChild(g);
        return g;
      };
      actions.forEach((act) => {
        if (act.kind === "table" && front)
          act.el = add(
            front,
            `<g transform="translate(${f1(act.m)} ${floor})"><ellipse cx="0" cy="-150" rx="130" ry="18" fill="#8a6a45"/><rect x="-130" y="-150" width="260" height="14" fill="#6b4a2e"/>
              <path d="M0 -136 V -6 M-50 0 H 50" stroke="#4a3220" stroke-width="14" stroke-linecap="round"/>
              <path d="M-60 -168 h26 v-26 h-26 Z M40 -168 h22 v-30 h-22 Z" fill="#f2ebe0" opacity="0.9"/></g>`,
          );
        if (act.kind === "call" && back) {
          const mx = act.m;
          act.el = add(
            back,
            `<rect data-cl x="${f1(act.side > 0 ? mx : -400)}" y="-200" width="${f1(act.side > 0 ? 2320 - mx : mx + 400)}" height="1480" fill="${chars[act.B.i].col}" opacity="0.08"/>
              <rect data-cl x="${f1(act.side > 0 ? -400 : mx)}" y="-200" width="${f1(act.side > 0 ? mx + 400 : 2320 - mx)}" height="1480" fill="${chars[act.A.i].col}" opacity="0.06"/>
              <path data-cd d="M${f1(mx)} -40 L${f1(mx + 18)} 200 L${f1(mx - 18)} 420 L${f1(mx + 18)} 640 L${f1(mx - 18)} 860 L${f1(mx)} 1120" fill="none" stroke="#f2f3f7" stroke-width="12" stroke-linejoin="round"/>`,
          );
          act.waves = add(
            svg,
            `<path d="M0 -18 a18 18 0 0 1 0 36 M10 -34 a34 34 0 0 1 0 68" fill="none" stroke="#f2f3f7" stroke-width="5" stroke-linecap="round"/>`,
          );
        }
        if (act.kind === "high-five")
          act.star = add(
            svg,
            `<path d="M0 -46 L11 -14 L44 -14 L17 6 L28 40 L0 19 L-28 40 L-17 6 L-44 -14 L-11 -14 Z" fill="#ffc857" stroke="#0d1018" stroke-width="4"/>`,
          );
      });
      // per character: the parts the reaches redraw
      const rig = chars.map((ch, i) => {
        const n = node.querySelector(`[data-char="${i}"]`);
        return {
          ch,
          n,
          flip: n && n.querySelector("[data-flip]"),
          head: n && n.querySelector("[data-head]"),
          armF: n && n.querySelector('[data-limb="armF"]'),
          armB: n && n.querySelector('[data-limb="armB"]'),
          held: n && n.querySelector("[data-held]"),
        };
      });
      // frame point -> the character's own drawing coordinates (mirrored when facing left)
      const frameOf = (R) => {
        const tr = nums(R.n.getAttribute("transform"));
        const fl = nums(R.flip.getAttribute("transform"));
        return { x: tr[0] || 0, y: tr[1] || 0, a: fl[0] || 1, b: fl[1] || 1 };
      };
      const toLocal = (F, X0, Y0) => [(X0 - F.x) / F.a, (Y0 - F.y) / F.b];
      // two-bone reach: the shoulder stays, the elbow bends down, the hand goes to the target
      const reach = (R, limb, target, k) => {
        const el = R[limb];
        if (!el || k <= 0.001) return null;
        const pts = nums(el.getAttribute("d"));
        if (pts.length < 6) return null;
        const S = R.ch.S;
        const [sx, sy] = pts;
        const U = S.upper,
          Fo = S.fore;
        let dx = target[0] - sx,
          dy = target[1] - sy;
        const raw = Math.hypot(dx, dy) || 1;
        const dist = clamp(raw, Math.abs(U - Fo) + 1, U + Fo - 0.5);
        dx /= raw;
        dy /= raw;
        const th = Math.atan2(dy, dx);
        const A = Math.acos(
          clamp((U * U + dist * dist - Fo * Fo) / (2 * U * dist), -1, 1),
        );
        const e1 = [sx + U * Math.cos(th + A), sy + U * Math.sin(th + A)];
        const e2 = [sx + U * Math.cos(th - A), sy + U * Math.sin(th - A)];
        const elb = e1[1] >= e2[1] ? e1 : e2;
        const hand = [sx + dx * dist, sy + dy * dist];
        const ex = lerp(pts[2], elb[0], k),
          ey = lerp(pts[3], elb[1], k),
          hx = lerp(pts[4], hand[0], k),
          hy = lerp(pts[5], hand[1], k);
        el.setAttribute(
          "d",
          `M${f1(sx)} ${f1(sy)} L${f1(ex)} ${f1(ey)} L${f1(hx)} ${f1(hy)}`,
        );
        return [hx, hy];
      };
      // body heights in frame pixels for a character standing on the floor
      const heights = (P0) => {
        const S = P0.S,
          s = P0.sc;
        const hip = floor - s * (S.thigh + S.shin);
        return {
          hand: hip - s * S.torso * 0.32,
          chest: hip - s * S.torso * 0.72,
          over: hip - s * (S.torso + S.neck + 2 * S.head) - 6,
        };
      };
      const win = (t, a, b, inn, out) =>
        ease(clamp((t - a) / inn)) * (1 - ease(clamp((t - (b - out)) / out)));

      return (t) => {
        draw(t);
        const tr = rigT(t);
        actions.forEach((act) => {
          const { A, B, kind } = act;
          const RA = rig[A.i],
            RB = rig[B.i];
          if (!RA.n || !RB.n) return;
          const FA = frameOf(RA),
            FB = frameOf(RB);
          // mid-turn (facing edge-on), the arms stay as the rig drew them
          const ok = (F) => Math.abs(F.a) > 0.3 * Math.abs(F.b);
          const hA = heights(A),
            hB = heights(B);
          const live = tr >= act.t0 - 0.01 && tr < act.t1 + 0.4;
          if (act.el)
            act.el.setAttribute(
              "opacity",
              (kind === "call"
                ? win(tr, act.t0, act.t1, 0.35, 0.35)
                : win(tr, act.tArr - 0.2, act.t1 + 0.3, 0.3, 0.3)
              ).toFixed(3),
            );
          if (act.star) {
            const k = clamp((tr - act.tc) / 0.3);
            const on = tr >= act.tc && tr < act.tc + 0.3;
            act.star.setAttribute("opacity", on ? (1 - k).toFixed(3) : "0");
            act.star.setAttribute(
              "transform",
              `translate(${f1(act.m)} ${f1((hA.over + hB.over) / 2 - 30)}) scale(${(0.6 + 0.8 * k).toFixed(3)})`,
            );
          }
          if (!live) return;
          const hold = (R, F, hand) => {
            if (!hand || !R.held || !R.held.firstChild) return;
            const v = heldAt(R === RA ? A : B, t);
            if (!v) return;
            R.held.setAttribute(
              "transform",
              `translate(${f1(hand[0])} ${f1(hand[1] + heldDrop(v))})`,
            );
          };
          const both = (fn) => {
            [
              [RA, FA, A, 1],
              [RB, FB, B, -1],
            ].forEach(([R, F, P0, sgn]) => ok(F) && fn(R, F, P0, sgn));
          };
          if (kind === "handshake") {
            const k = win(tr, act.tArr, act.t1, 0.3, 0.3);
            const pump =
              12 *
              Math.sin((tr - act.tArr) * 14) *
              clamp((tr - act.tArr - 0.3) / 0.2);
            const y = (hA.hand + hB.hand) / 2 + pump;
            both((R, F, P0, sgn) =>
              hold(
                R,
                F,
                reach(R, "armF", toLocal(F, act.m - act.side * sgn * 4, y), k),
              ),
            );
          } else if (kind === "high-five") {
            const k = win(tr, act.tArr, act.t1, 0.3, 0.35);
            const y = (hA.over + hB.over) / 2;
            const near = 30 * (1 - clamp((tr - act.tArr) / 0.35));
            // a hand that holds something stays down; the other one slaps
            both((R, F, P0, sgn) => {
              const free = !heldAt(P0, t);
              const hand = reach(
                R,
                free ? "armF" : "armB",
                toLocal(F, act.m - act.side * sgn * (near + 4), y),
                k,
              );
              if (free) hold(R, F, hand);
            });
          } else if (kind === "hand-over") {
            const y = (hA.hand + hB.hand) / 2 - 10;
            if (ok(FA))
              hold(
                RA,
                FA,
                reach(
                  RA,
                  "armF",
                  toLocal(FA, act.m - act.side * 10, y),
                  win(tr, act.tArr, act.tx + 0.35, 0.3, 0.3),
                ),
              );
            if (ok(FB))
              hold(
                RB,
                FB,
                reach(
                  RB,
                  "armF",
                  toLocal(FB, act.m + act.side * 10, y),
                  win(tr, act.tArr + 0.15, act.tx + 0.6, 0.3, 0.4),
                ),
              );
          } else if (kind === "push") {
            const k = win(tr, act.tArr, act.tp + 0.45, 0.14, 0.3);
            if (ok(FA)) {
              const px = FB.x - act.side * 20;
              hold(RA, FA, reach(RA, "armF", toLocal(FA, px, hB.chest), k));
              reach(RA, "armB", toLocal(FA, px, hB.chest + 24), k);
            }
          } else if (kind === "hug") {
            const k = win(tr, act.tArr, act.t1, 0.35, 0.35);
            const sway = 3 * Math.sin((tr - act.tArr) * 3);
            both((R, F, P0, sgn) => {
              const O = sgn > 0 ? FB : FA,
                h = sgn > 0 ? hB : hA,
                dir = sgn > 0 ? act.side : -act.side;
              hold(
                R,
                F,
                reach(R, "armF", toLocal(F, O.x + dir * 26 + sway, h.chest), k),
              );
              reach(
                R,
                "armB",
                toLocal(F, O.x + dir * 12 + sway, h.chest + 30),
                k,
              );
            });
          } else if (kind === "call") {
            const k = win(tr, act.t0, act.t1, 0.35, 0.35);
            both((R, F, P0) => {
              const hd = nums(R.head && R.head.getAttribute("transform"));
              const r = P0.S.head;
              hold(
                R,
                F,
                reach(R, "armF", [hd[0] + r * 1.0, hd[1] + r * 1.1], k),
              );
            });
            // signal waves by the phone of whoever is talking
            let who = null;
            for (const l of c.lines)
              if (t >= l.start && t <= l.end) who = l.who;
            const P0 = who === A.id ? A : who === B.id ? B : null;
            if (act.waves) {
              if (P0 && k > 0.5) {
                const F = P0 === A ? FA : FB;
                const R = rig[P0.i];
                const hd = nums(R.head && R.head.getAttribute("transform"));
                const r = P0.S.head;
                const gx = F.x + F.a * (hd[0] + r * 1.5),
                  gy = F.y + F.b * (hd[1] + r * 0.1);
                act.waves.setAttribute(
                  "transform",
                  `translate(${f1(gx)} ${f1(gy)}) scale(${(Math.sign(F.a) * (0.9 + 0.15 * Math.sin(t * 9))).toFixed(3)} 1)`,
                );
                act.waves.setAttribute("opacity", "0.85");
              } else act.waves.setAttribute("opacity", "0");
            }
          }
        });
      };
    },
  });
  // for the planner and tests: the vocabulary the add-on understands
  window.SKIT_PLUS = { actions: Object.keys(ACT) };
})();
