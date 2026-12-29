/**
 * The series text check (plain ESM, so `node scripts/series-text-check.mjs` runs
 * it without a TypeScript loader and the studio imports it too). It loads each
 * compose scene of a built project on its own page (kit, timeline, compose
 * runtime, the scene's template), seeks to spoken lines, motion beats and
 * regular intervals, and reports
 *   - text wider than its own box (after the runtime's fit pass),
 *   - text cut by a box that hides overflow,
 *   - text outside a 9:16 or 1:1 frame's safe area, and burned-in captions
 *     outside portrait platform guides (measured on the project root),
 *   - text across a diagram's dashed frame,
 *   - text half on another element's box, under a see-through box, or on other text.
 * A title collision is significant even at a single handoff sample.
 *
 * Each issue says which compose element it is about (`element`, the index in the
 * scene's elements after recipes expand) and, where there is one, the element it
 * runs into (`other`), with both rectangles in frame pixels and `k`, the frame
 * pixels per element pixel (camera zoom, a 9:16 fit), so a fixer can move or
 * resize the element (src/series/layout-fix.ts).
 */
import { readFileSync, readdirSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** The frame and its safe area (src/series/aspect.ts SERIES_FRAMES). */
export const TEXT_CHECK_FRAMES = {
  "16:9": { w: 1920, h: 1080, safe: null },
  "9:16": { w: 1080, h: 1920, safe: { l: 90, r: 990, t: 250, b: 1400 } },
  "1:1": { w: 1080, h: 1080, safe: { l: 80, r: 1000, t: 110, b: 860 } },
};

/** Each platform's frame and safe area (src/series/platforms.ts, M9.4): `--platform`. */
export const TEXT_CHECK_PLATFORMS = {
  youtube: { aspect: "16:9", safe: { l: 160, r: 1760, t: 90, b: 900 } },
  shorts: { aspect: "9:16", safe: { l: 90, r: 960, t: 250, b: 1400 } },
  reels: { aspect: "9:16", safe: { l: 90, r: 960, t: 250, b: 1380 } },
  tiktok: { aspect: "9:16", safe: { l: 90, r: 930, t: 250, b: 1340 } },
  linkedin: { aspect: "1:1", safe: { l: 80, r: 1000, t: 110, b: 860 } },
};

// Runs in the page: what is wrong with the text on screen right now.
function inspect(safe, id, times) {
  if (times) {
    // One browser round trip per scene. Every seek is synchronous and
    // measurements are discarded before the next animation state.
    return times.map((t) => {
      window.__timelines[id].seek(t, false);
      return { t, issues: inspect(safe) };
    });
  }
  const memo = new Map();
  const vis = (el) => {
    if (!el || el.nodeType !== 1) return 1;
    if (memo.has(el)) return memo.get(el);
    const cs = getComputedStyle(el);
    const v =
      cs.display === "none" || cs.visibility === "hidden"
        ? 0
        : parseFloat(cs.opacity) * vis(el.parentElement);
    memo.set(el, v);
    return v;
  };
  // the glyphs' own boxes (not the padding a gradient span adds around its words)
  const measured = new Map();
  const textRect = (el) => {
    if (measured.has(el)) return measured.get(el);
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let box = null;
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.textContent.trim() || vis(n.parentElement) <= 0.35) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const b = r.getBoundingClientRect();
      box = box
        ? {
            left: Math.min(box.left, b.left),
            top: Math.min(box.top, b.top),
            right: Math.max(box.right, b.right),
            bottom: Math.max(box.bottom, b.bottom),
          }
        : { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    }
    box = box || { left: 0, top: 0, right: 0, bottom: 0 };
    const result = {
      ...box,
      width: box.right - box.left,
      height: box.bottom - box.top,
    };
    measured.set(el, result);
    return result;
  };
  const area = (r) => Math.max(0, r.width) * Math.max(0, r.height);
  const inter = (a, b) => ({
    width: Math.min(a.right, b.right) - Math.max(a.left, b.left),
    height: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
  });
  const stage = document.querySelector("[id$='-stage']") || document.body;
  const all = Array.from(stage.querySelectorAll("*"));
  const texts = all.filter(
    (el) =>
      el.firstChild &&
      // SVG groups span unrelated labels and whitespace. Only the actual
      // text nodes have useful collision bounds.
      (!(el instanceof SVGElement) || el.tagName === "text") &&
      !el.querySelector("div, svg, ul, img, canvas") &&
      el.textContent.trim() &&
      el.tagName !== "STYLE" &&
      el.tagName !== "SCRIPT" &&
      vis(el) > 0.35,
  );
  const boxes = all.filter((el) => {
    if (vis(el) <= 0.35) return false;
    const cs = getComputedStyle(el);
    // gradient type paints only its glyphs: it is text, not a box
    if (cs.backgroundClip === "text" || cs.webkitBackgroundClip === "text")
      return false;
    const solid =
      (cs.backgroundColor !== "rgba(0, 0, 0, 0)" &&
        cs.backgroundColor !== "transparent") ||
      cs.backgroundImage !== "none" ||
      parseFloat(cs.borderTopWidth) > 0;
    const r = el.getBoundingClientRect();
    return (
      solid && area(r) > 400 && area(r) < 1920 * 1080 * 0.5 && vis(el) > 0.35
    );
  });
  const issues = [];
  const frames = Array.from(stage.querySelectorAll("[data-frame]")).filter(
    (f) => vis(f) > 0.35,
  );
  // the compose element a node belongs to (its wrapper's id ends in "c-e<index>")
  const owner = (el) => {
    for (let n = el; n; n = n.parentElement) if (/c-e\d+$/.test(n.id)) return n;
    return null;
  };
  const indexOf = (el) => {
    const o = el && owner(el);
    return o ? +/c-e(\d+)$/.exec(o.id)[1] : null;
  };
  // overlays (stamps, slams, marks drawn on top on purpose) are not checked
  const overlay = (el) =>
    !!(owner(el) && owner(el).hasAttribute("data-overlay"));
  const alpha = (el) => {
    const m = getComputedStyle(el).backgroundColor.match(/rgba?\(([^)]+)\)/);
    if (!m) return 1;
    const v = m[1].split(",").map(parseFloat);
    return v.length > 3 ? v[3] : 1;
  };
  const label = (el) => el.textContent.trim().replace(/\s+/g, " ").slice(0, 40);
  const rect = (r) => ({
    l: Math.round(r.left),
    t: Math.round(r.top),
    r: Math.round(r.right),
    b: Math.round(r.bottom),
  });
  // all of an element's visible text, as one rectangle (what moves when it moves)
  const elementRect = (o) => {
    if (!o) return null;
    let box = null;
    // its painted boxes (a card row's panels) and its text
    for (const b of boxes)
      if (o.contains(b)) {
        const r = b.getBoundingClientRect();
        box = box
          ? {
              left: Math.min(box.left, r.left),
              top: Math.min(box.top, r.top),
              right: Math.max(box.right, r.right),
              bottom: Math.max(box.bottom, r.bottom),
            }
          : r;
      }
    for (const t of texts)
      if (o.contains(t)) {
        const r = textRect(t);
        if (area(r) < 50) continue;
        box = box
          ? {
              left: Math.min(box.left, r.left),
              top: Math.min(box.top, r.top),
              right: Math.max(box.right, r.right),
              bottom: Math.max(box.bottom, r.bottom),
            }
          : r;
      }
    const b = o.getBoundingClientRect();
    if (b.width * b.height > 400)
      box = box
        ? {
            left: Math.min(box.left, b.left),
            top: Math.min(box.top, b.top),
            right: Math.max(box.right, b.right),
            bottom: Math.max(box.bottom, b.bottom),
          }
        : b;
    return box ? rect(box) : null;
  };
  // frame pixels per layout pixel at this text (the camera's zoom, a 9:16 fit)
  const scaleAt = (el) =>
    el.offsetWidth > 0
      ? +(el.getBoundingClientRect().width / el.offsetWidth).toFixed(4)
      : 1;
  const add = (kind, message, t, other, extra) =>
    issues.push({
      kind,
      message,
      element: indexOf(t),
      other: other ? indexOf(other) : null,
      text: rect(textRect(t)),
      box: elementRect(owner(t)),
      otherBox: other
        ? elementRect(owner(other)) || rect(other.getBoundingClientRect())
        : null,
      k: scaleAt(t),
      fontPx: parseFloat(getComputedStyle(t).fontSize),
      ...extra,
    });
  // A backdrop and a foreground chart/notification are siblings in the
  // composition. Check the entire painted child, even if marked as an overlay.
  const cards = stage.querySelectorAll("[data-layout-card]");
  for (const card of cards) {
    if (vis(card) < 0.85) continue;
    const r = card.getBoundingClientRect();
    const other = owner(card);
    // A grid's width and height are per cell. Catch rows pushed completely
    // off the canvas, which a glyph-only check cannot see.
    if (other?.closest('[id$="c-world"]') || overlay(card)) continue;
    const spill = Math.max(
      -r.left,
      r.right - innerWidth,
      -r.top,
      r.bottom - innerHeight,
    );
    if (spill > 8)
      add("card-frame", `Card "${label(card)}" escapes the frame`, card, null, {
        need: Math.round(spill),
      });
    for (const sibling of cards) {
      if (sibling === card) break;
      if (vis(sibling) < 0.85 || owner(sibling) !== other) continue;
      const overlap = inter(r, sibling.getBoundingClientRect());
      if (overlap.width > 8 && overlap.height > 8)
        add(
          "card-overlap",
          `Cards "${label(sibling)}" and "${label(card)}" overlap`,
          card,
          sibling,
        );
    }
  }
  for (const child of stage.querySelectorAll('.nt, [data-kind="bars"]')) {
    if (
      vis(child) < 0.85 ||
      !owner(child) ||
      owner(child).hasAttribute("data-moving")
    )
      continue;
    const box = elementRect(owner(child));
    if (!box) continue;
    for (const card of cards) {
      if (vis(card) < 0.85 || card.contains(child)) continue;
      const r = card.getBoundingClientRect();
      const cx = (box.l + box.r) / 2,
        cy = (box.t + box.b) / 2;
      if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) continue;
      const spill = Math.max(
        r.left - box.l,
        box.r - r.right,
        r.top - box.t,
        box.b - r.bottom,
      );
      if (spill > -8)
        add(
          "card-inset",
          `${owner(child).dataset.kind === "bars" ? "Bar chart" : "Notification"} needs padding inside card "${label(card)}"`,
          child,
          card,
          { need: Math.ceil(spill + 8), otherBox: rect(r) },
        );
    }
  }
  for (const t of texts) {
    if (
      getComputedStyle(t).whiteSpace === "nowrap" &&
      t.clientWidth > 0 &&
      t.scrollWidth > t.clientWidth + 3
    )
      add(
        "overflow",
        `overflow: "${label(t)}" is ${t.scrollWidth - t.clientWidth}px wider than its box`,
        t,
        null,
        { need: t.scrollWidth - t.clientWidth, have: t.clientWidth },
      );
    const tr = textRect(t);
    if (area(tr) < 50) continue;
    // off the frame altogether: nobody sees it (a set's sign past the crop)
    const offFrame =
      tr.right <= 0 ||
      tr.bottom <= 0 ||
      tr.left >= innerWidth ||
      tr.top >= innerHeight;
    if (safe && !offFrame) {
      const out = Math.max(
        safe.l - tr.left,
        tr.right - safe.r,
        safe.t - tr.top,
        tr.bottom - safe.b,
      );
      if (out > 4)
        add(
          "outside-safe",
          `outside safe area: "${label(t)}" by ${Math.round(out)}px`,
          t,
          null,
          {
            // the shift (frame pixels) that brings it back inside
            dx:
              tr.left < safe.l
                ? safe.l - tr.left
                : tr.right > safe.r
                  ? safe.r - tr.right
                  : 0,
            dy:
              tr.top < safe.t
                ? safe.t - tr.top
                : tr.bottom > safe.b
                  ? safe.b - tr.bottom
                  : 0,
          },
        );
    }
    // A wrapped atlas key or credit can clip itself, or fit its own row
    // while the entire footer extends past the map. Check both boundaries.
    const mapFooter = t.closest(
      'section > svg[aria-label="Offline atlas"] ~ footer',
    );
    for (
      let n = mapFooter ? t : t.parentElement;
      n && n !== stage;
      n = n.parentElement
    ) {
      const cs = getComputedStyle(n);
      if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
      const r = n.getBoundingClientRect();
      // Receipt and checklist rows intentionally move through a vertical
      // viewport. Their horizontal edges still have to fit.
      const scrolling =
        n.hasAttribute("data-rv") || n.querySelector(":scope > [data-rows]");
      const cut = Math.max(
        r.left - tr.left,
        tr.right - r.right,
        scrolling ? 0 : Math.max(r.top - tr.top, tr.bottom - r.bottom),
      );
      if (cut > 2) {
        // cut by something outside its element (the stage, a framed column): it should move,
        // unless it is wider or taller than that box too
        const own = owner(t);
        const outer = !own || n.contains(own);
        add(
          "clipped",
          `clipped: "${label(t)}" is cut by ${Math.round(cut)}px at its box's edge`,
          t,
          null,
          {
            need: Math.round(cut),
            have: Math.round(r.width),
            outer,
            clip: rect(r),
            dx:
              tr.left < r.left
                ? r.left - tr.left
                : tr.right > r.right
                  ? r.right - tr.right
                  : 0,
            dy:
              tr.top < r.top
                ? r.top - tr.top
                : tr.bottom > r.bottom
                  ? r.bottom - tr.bottom
                  : 0,
          },
        );
      }
      if (!mapFooter || cut > 2 || n === mapFooter.parentElement) break;
    }
    // a diagram's dashed frame should hold what is near it, not run through it
    if (!overlay(t) && !/-dfl\b/.test(t.className))
      for (const f of frames) {
        const r = f.getBoundingClientRect();
        const i = inter(tr, r);
        if (i.width > 0 && i.height > 0 && area(i) < area(tr) * 0.95)
          add(
            "crosses-frame",
            `crosses frame: "${label(t)}" runs across a dashed frame's edge`,
            t,
            f,
            { otherBox: rect(r) },
          );
      }
    const mine = owner(t);
    if (overlay(t) && mine?.dataset.kind !== "title") continue;
    for (const b of boxes) {
      // the backdrop's props (pen, cup, steam) belong to no element
      if (
        b.contains(t) ||
        t.contains(b) ||
        owner(b) === mine ||
        !owner(b) ||
        overlay(b)
      )
        continue;
      const i = inter(tr, b.getBoundingClientRect());
      if (!(i.width > 0 && i.height > 0)) continue;
      const share = area(i) / area(tr);
      // a box painted after (above) the text hides it; one painted before sits under it
      const above =
        t.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
      if (above) {
        if (share > 0.3 && alpha(b) < 0.8 && vis(b) > 0.35)
          add(
            "shows-through",
            `shows through: "${label(t)}" under see-through ${b.className || b.tagName}`,
            t,
            b,
          );
      } else if (share > 0.15 && share < 0.9)
        // text half on, half off another element's box: it straddles the edge
        add(
          "straddles",
          `straddles: "${label(t)}" across the edge of ${b.className || b.tagName} "${label(b)}"`,
          t,
          b,
        );
    }
    for (const o of texts) {
      if (
        o === t ||
        o.contains(t) ||
        t.contains(o) ||
        label(o) < label(t) ||
        (label(o) === label(t) &&
          !(t.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING))
      )
        continue;
      const titlePair =
        mine?.dataset.kind === "title" && owner(o)?.dataset.kind === "title";
      if (owner(o) === mine || (overlay(o) && !titlePair)) continue;
      const i = inter(tr, textRect(o));
      if (
        i.width > 4 &&
        i.height > 4 &&
        area(i) > Math.min(area(tr), area(textRect(o))) * 0.2
      )
        add(
          "text-on-text",
          `text on text: "${label(t)}" / "${label(o)}"`,
          t,
          o,
          { titlePair },
        );
    }
  }
  return issues;
}

// Runs in the page, for the review (M8.5): how many elements show, a signature
// of everything that moves (so two equal signatures mean a still frame), and
// text that sits on the caption band while a line is spoken.
function observe(zone) {
  const memo = new Map();
  const vis = (el) => {
    if (!el || el.nodeType !== 1) return 1;
    if (memo.has(el)) return memo.get(el);
    const cs = getComputedStyle(el);
    const v =
      cs.display === "none" || cs.visibility === "hidden"
        ? 0
        : parseFloat(cs.opacity) * vis(el.parentElement);
    memo.set(el, v);
    return v;
  };
  const stage = document.querySelector("[id$='-stage']") || document.body;
  const wrappers = Array.from(stage.querySelectorAll("*")).filter((n) =>
    /c-e\d+$/.test(n.id),
  );
  let visible = 0,
    biggest = null,
    biggestArea = 0;
  const sig = [];
  const over = [];
  for (const w of wrappers) {
    const index = +/c-e(\d+)$/.exec(w.id)[1];
    if (vis(w) <= 0.1) continue;
    let shown = false,
      area = 0;
    for (const n of w.querySelectorAll("*")) {
      const r = n.getBoundingClientRect();
      const a = r.width * r.height;
      if (a < 100 || vis(n) <= 0.1) continue;
      if (
        r.right <= 0 ||
        r.bottom <= 0 ||
        r.left >= innerWidth ||
        r.top >= innerHeight
      )
        continue;
      shown = true;
      area = Math.max(area, a);
    }
    if (!shown) continue;
    visible += 1;
    if (area > biggestArea) {
      biggestArea = area;
      biggest = index;
    }
    // what an element's update changes: inline styles, text, drawn paths
    sig.push(w.getAttribute("style") || "");
    for (const n of w.querySelectorAll("*")) {
      const st = n.getAttribute("style");
      if (st) sig.push(st);
      if (
        n.tagName === "path" ||
        n.tagName === "line" ||
        n.tagName === "circle"
      )
        sig.push(
          (n.getAttribute("d") || "") +
            (n.getAttribute("x2") || "") +
            (n.getAttribute("r") || ""),
        );
      if (!n.firstElementChild && n.textContent) sig.push(n.textContent);
    }
    if (zone && !w.hasAttribute("data-overlay")) {
      const walker = document.createTreeWalker(w, NodeFilter.SHOW_TEXT);
      for (let t = walker.nextNode(); t; t = walker.nextNode()) {
        if (!t.textContent.trim() || vis(t.parentElement) <= 0.35) continue;
        const range = document.createRange();
        range.selectNodeContents(t);
        const r = range.getBoundingClientRect();
        if (
          r.width * r.height > 50 &&
          r.bottom > zone.t &&
          r.top < zone.b &&
          r.right > zone.l &&
          r.left < zone.r
        ) {
          const host = t.parentElement;
          over.push({
            element: index,
            text: t.textContent.trim().replace(/\s+/g, " ").slice(0, 40),
            rect: {
              l: Math.round(r.left),
              t: Math.round(r.top),
              r: Math.round(r.right),
              b: Math.round(r.bottom),
            },
            k:
              host.offsetWidth > 0
                ? +(
                    host.getBoundingClientRect().width / host.offsetWidth
                  ).toFixed(4)
                : 1,
          });
          break;
        }
      }
    }
  }
  return { visible, biggest, sig: sig.join("|"), over };
}

// Runs once on the actual project root. Its timed caption layer is absent
// from every individual scene template. Measure the wrapped box and the text
// inside it (a popping word can temporarily extend past the box).
async function inspectCaptions(guides, only) {
  const cap = document.getElementById("cap");
  const stage =
    document.getElementById("stage") ?? document.getElementById("root");
  const frame = stage.getBoundingClientRect();
  const k = frame.width / stage.offsetWidth;
  const skip = new Set(window.EPISODE?.noCaps ?? []);
  const animated = ["pop", "karaoke"].includes(window.EPISODE?.captions?.style);
  const result = {};
  const range = document.createRange();
  for (const scene of window.TIMELINE.scenes) {
    if (skip.has(scene.id) || (only.length && !only.includes(scene.id)))
      continue;
    const phrases = scene.lines.flatMap(window.seriesCaptionPhrases);
    if (!phrases.length) continue;
    const sample = { issues: [], zones: [] };
    result[scene.id] = sample;
    for (const p of phrases) {
      // Word effects start 20ms before their cue. Step just inside the
      // animation so a later, settled sample cannot hide a brief overrun.
      const times = animated
        ? p.words.map((word) => Math.max(p.s, word.at - 0.019))
        : [(p.s + p.e) / 2];
      let zone;
      for (const time of times) {
        window.__timelines.main.seek(time, false);
        if (!cap.textContent) continue;
        // A silent lead-in means the caption font may only start loading now.
        let box = cap.getBoundingClientRect();
        if (document.fonts.status === "loading") {
          await document.fonts.ready;
          box = cap.getBoundingClientRect();
        }
        range.selectNodeContents(cap);
        const text = range.getBoundingClientRect();
        const rect = {
          l: (Math.min(box.left, text.left) - frame.left) / k,
          r: (Math.max(box.right, text.right) - frame.left) / k,
          t: (Math.min(box.top, text.top) - frame.top) / k,
          b: (Math.max(box.bottom, text.bottom) - frame.top) / k,
        };
        zone = zone
          ? {
              l: Math.min(zone.l, rect.l),
              r: Math.max(zone.r, rect.r),
              t: Math.min(zone.t, rect.t),
              b: Math.max(zone.b, rect.b),
            }
          : rect;
        for (const g of guides) {
          const spill = Math.max(
            g.l - rect.l,
            rect.r - g.r,
            g.t - rect.t,
            rect.b - g.b,
          );
          if (spill > 0.5 && !sample.issues.length)
            sample.issues.push({
              kind: "caption-outside-safe",
              message: `Caption outside safe area by ${Math.ceil(spill)}px: "${p.text.slice(0, 52)}"`,
              t: +(time - scene.start).toFixed(3),
              seen: 1,
              element: null,
              other: null,
              text: rect,
              box: g,
            });
        }
      }
      if (zone)
        sample.zones.push({
          start: p.s - scene.start,
          end: p.e - scene.start,
          zone,
        });
    }
  }
  return result;
}

/**
 * Check a built project. Returns each compose scene's issues (the first sample
 * time each was seen, and how often) and the element types that place
 * themselves (their x and y do nothing).
 * @param {string} projectDir
 * With `review`, also the review's heuristics (empty frame, nothing moving for
 * more than 2 s, text over the captions); with `frames: n`, a JPEG of the frame
 * at each of the first n issue moments of a scene.
 * With `safe` ({ l, r, t, b } in frame pixels), text must stay inside that area
 * instead of the frame's own (a platform's, M9.4).
 * @param {{ only?: string[], launch?: object, review?: boolean, frames?: number, safe?: { l: number, r: number, t: number, b: number }, onScene?: (id: string, issues: object[], file: string) => void }} [options]
 */
export async function checkSeriesProjectText(projectDir, options = {}) {
  const only = options.only ?? [];
  const dir = path.resolve(projectDir);
  const index = readFileSync(path.join(dir, "index.html"), "utf8");
  const head = index.slice(0, index.indexOf("</style>") + "</style>".length);
  const aspect =
    /<meta name="series-aspect" content="([^"]+)"/.exec(index)?.[1] ?? "16:9";
  const frame = TEXT_CHECK_FRAMES[aspect] ?? TEXT_CHECK_FRAMES["16:9"];
  const illustrated = index.includes('<meta name="series-art" content="cafe">');
  const scenes = (illustrated ? [] : readdirSync(path.join(dir, "compositions")))
    .filter((f) => f.endsWith(".html"))
    .map((f) => ({
      id: f.slice(0, 3),
      file: f,
      html: readFileSync(path.join(dir, "compositions", f), "utf8"),
    }))
    .filter(
      (s) =>
        s.html.includes("COMPOSE(") && (!only.length || only.includes(s.id)),
    );
  const { default: puppeteer } = await import("puppeteer");
  const browser = await puppeteer.launch({
    args: ["--allow-file-access-from-files"],
    protocolTimeout: 120000,
    ...(options.launch ?? {}),
  });
  const out = { aspect, absolute: [], scenes: [] };
  try {
    const page = await browser.newPage();
    // a TypeScript loader (tsx, the Next.js server) may wrap named functions in
    // __name(...) when it serialises them for the page: give the page that helper
    await page.evaluateOnNewDocument(
      "window.__name = function (f) { return f; };",
    );
    await page.setViewport({ width: frame.w, height: frame.h });
    if (illustrated) {
      // The actors and camera share a single timeline. Seek it in place so
      // checking a later shot preserves props from the previous shots.
      await page.goto(pathToFileURL(path.join(dir,"index.html")).href);
      const guide = options.safe ?? frame.safe ?? { l:0,t:0,r:frame.w,b:frame.h };
      const rows = await page.evaluate(async (only, guide, width) => {
        await document.fonts.ready;
        const k = document.getElementById("root").clientWidth / width;
        const cap = document.getElementById("caption");
        return window.CAFE_SHOTS.filter(s => !only.length || only.includes(s.id)).map(s => {
          const issues = [];
          for (const line of s.lines) {
            if (!line.caption) continue;
            const steps = Math.ceil((line.end-line.at)*5);
            for (let i=0; i<steps; i++) {
              const time = line.at+(line.end-line.at)*(i+.5)/steps;
              window.__timelines.main.seek(time,false);
              const r = cap.getBoundingClientRect();
              const rect = { l:r.left/k, r:r.right/k, t:r.top/k, b:r.bottom/k };
              if (!cap.textContent || rect.l<guide.l-.5 || rect.r>guide.r+.5 || rect.t<guide.t-.5 || rect.b>guide.b+.5) {
                issues.push({
                  kind:"caption-outside-safe", message:"Check caption placement for "+line.text.slice(0,52),
                  t: time-s.start, seen:1, element:null, other:null, text:rect, box:guide,
                });
                break;
              }
            }
          }
          return { id:s.id, file:"index.html", issues };
        });
      },only,guide,frame.w);
      for (const row of rows) options.onScene?.(row.id,row.issues,row.file);
      return { ...out, scenes: rows };
    }
    let captions = {};
    // Wide and square reserve a separate caption strip below the scene guides.
    // Measure it for overlap reviews. Only portrait guides cover both layers.
    if ((aspect === "9:16" || options.review) && index.includes('id="cap-wrap"')) {
      await page.goto(pathToFileURL(path.join(dir, "index.html")).href);
      const guides = aspect !== "9:16" ? [] : options.safe
        ? [options.safe]
        : Object.values(TEXT_CHECK_PLATFORMS)
            .filter((p) => p.aspect === aspect)
            .map((p) => p.safe);
      captions = await page.evaluate(inspectCaptions, guides, only);
    }
    for (const s of scenes) {
      const tpl = s.html.slice(
        s.html.indexOf("<template>") + 10,
        s.html.lastIndexOf("</template>"),
      );
      const file = path.join(dir, `.check-${s.id}.html`);
      writeFileSync(
        file,
        // the series root normally creates the timeline registry before any scene runs
        `<script>window.__timelines = {};</script>${head}</head><body><div id="root" style="position:relative;width:${frame.w}px;height:${frame.h}px;overflow:hidden">${tpl}</div></body></html>`,
      );
      const errors = [];
      page.removeAllListeners("pageerror");
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
      await page.evaluate(async () => {
        await document.fonts.ready;
        return true;
      });
      if (!out.absolute.length)
        out.absolute = await page.evaluate(() => [
          "roadmap",
          "icon-grid",
          ...Object.entries(window.COMPOSE_ELEMENTS || {})
            .filter(([, x]) => x && x.absolute)
            .map(([k]) => k),
        ]);
      const times = await page.evaluate((id) => {
        const { DUR, sc, at, end } = window.KIT.scene(id);
        const ts = new Set();
        const stage = document.getElementById(id + "-stage");
        for (const beat of JSON.parse(stage?.dataset.layoutBeats ?? "[]")) {
          for (const offset of [-0.1, 0.1, 0.27])
            ts.add(+(beat + offset).toFixed(2));
        }
        sc.lines.forEach((_, n) => {
          ts.add(+(at(n) + 0.6).toFixed(2));
          ts.add(+(end(n) - 0.2).toFixed(2));
        });
        for (let t = 0.5; t < DUR - 0.3; t += 1) ts.add(+t.toFixed(2));
        return [...ts]
          .filter((t) => t > 0 && t < DUR - 0.05)
          .sort((a, b) => a - b);
      }, s.id);
      const found = new Map();
      const samples = await page.evaluate(
        inspect,
        options.safe ?? frame.safe,
        s.id,
        times,
      );
      for (const { t, issues } of samples) {
        const now = new Map();
        for (const issue of issues)
          now.set(
            JSON.stringify([
              issue.kind,
              issue.element,
              issue.other,
              issue.message.replace(/\bby \d+px/, "by Npx"),
            ]),
            issue,
          );
        for (const [message, issue] of now) {
          const f = found.get(message) ?? { ...issue, t, seen: 0 };
          f.seen += 1;
          if (issue.need > f.need) Object.assign(f, issue, { t });
          found.set(message, f);
        }
      }
      rmSync(file);
      // a crossfade puts two things in one place for a moment; report what lasts
      for (const [message, f] of found)
        if (f.seen < 2 && f.kind !== "overflow" && !f.titlePair)
          found.delete(message);
      const { issues: captionIssues = [], zones = [] } = captions[s.id] ?? {};
      delete captions[s.id];
      const issues = [...found.values(), ...captionIssues];
      if (options.review)
        issues.push(...(await reviewScene(page, s.id, zones)));
      for (const e of errors)
        issues.push({
          kind: "page-error",
          message: `page error: ${e}`,
          element: null,
          other: null,
          t: 0,
          seen: 1,
        });
      // a frame at each issue's moment (the first few), to look at
      const frames = [];
      if (options.frames)
        for (const t of [...new Set(issues.map((i) => i.t))].slice(
          0,
          options.frames,
        )) {
          await page.evaluate(
            (id, t) => {
              window.__timelines[id].seek(t, false);
            },
            s.id,
            t,
          );
          frames.push({
            t,
            jpeg: Buffer.from(
              await page.screenshot({ type: "jpeg", quality: 70 }),
            ).toString("base64"),
          });
        }
      out.scenes.push({
        id: s.id,
        file: s.file,
        issues,
        ...(frames.length ? { frames } : {}),
      });
      options.onScene?.(s.id, issues, s.file);
    }
    // Non-compose scenes still use the project's caption overlay.
    for (const [id, { issues }] of Object.entries(captions)) {
      if (!issues.length) continue;
      out.scenes.push({ id, file: "index.html", issues });
      options.onScene?.(id, issues, "index.html");
    }
  } finally {
    await browser.close();
  }
  return out;
}

/**
 * The review's heuristics for one scene (M8.5), sampled every half second:
 * nothing on screen for a second or more, nothing moving for more than 2 s,
 * and text on the caption band while a line is spoken.
 */
async function reviewScene(page, id, zones) {
  const DUR = await page.evaluate((id) => window.KIT.scene(id).DUR, id);
  const samples = [];
  for (let t = 0.75; t < DUR - 0.35; t += 0.5) {
    await page.evaluate(
      (id, t) => {
        window.__timelines[id].seek(t, false);
      },
      id,
      t,
    );
    const zone = zones.find((p) => t >= p.start && t < p.end)?.zone;
    samples.push({
      t: +t.toFixed(2),
      zone,
      ...(await page.evaluate(observe, zone)),
    });
  }
  const issues = [];
  const span = (from, to) => `${from.toFixed(1)}–${to.toFixed(1)} s`;
  // runs of samples where a test holds: [first index, last index]
  const runs = (test) => {
    const out = [];
    let start = null;
    samples.forEach((x, i) => {
      if (test(x, i)) {
        if (start == null) start = i;
      } else if (start != null) {
        out.push([start, i - 1]);
        start = null;
      }
    });
    if (start != null) out.push([start, samples.length - 1]);
    return out;
  };
  for (const [a, b] of runs((x) => x.visible === 0)) {
    const from = samples[a].t,
      to = samples[b].t;
    if (to - from < 1) continue;
    issues.push({
      kind: "empty",
      message: `empty frame: nothing on screen ${span(from, to)}`,
      element: null,
      other: null,
      t: from,
      until: to,
      seen: b - a + 1,
    });
  }
  // still: a sample whose signature equals the one before it
  for (const [a, b] of runs(
    (x, i) => i > 0 && x.visible > 0 && x.sig === samples[i - 1].sig,
  )) {
    const from = samples[a - 1].t,
      to = samples[b].t;
    if (to - from <= 2) continue;
    const mid = samples[Math.floor((a - 1 + b) / 2)];
    issues.push({
      kind: "still",
      message: `still frame: nothing moves ${span(from, to)}`,
      element: mid.biggest,
      other: null,
      t: from,
      until: to,
      at: +((from + to) / 2).toFixed(2),
      seen: b - a + 2,
    });
  }
  const over = new Map();
  for (const x of samples) {
    if (!x.zone) continue;
    for (const o of x.over) {
      const key = `${o.element}|${o.text}`;
      const f = over.get(key) ?? { ...o, t: x.t, seen: 0, top: x.zone.t };
      f.seen += 1;
      over.set(key, f);
    }
  }
  for (const o of over.values())
    if (o.seen >= 2)
      issues.push({
        kind: "over-captions",
        message: `over captions: "${o.text}" sits where the captions show`,
        element: o.element,
        other: null,
        text: o.rect,
        box: o.rect,
        k: o.k,
        // up until its bottom clears the caption band
        dx: 0,
        dy: o.top - 12 - o.rect.b,
        t: o.t,
        seen: o.seen,
      });
  return issues;
}
