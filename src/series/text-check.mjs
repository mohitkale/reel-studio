/**
 * The series text check (plain ESM, so `node scripts/series-text-check.mjs` runs
 * it without a TypeScript loader and the studio imports it too). It loads each
 * compose scene of a built project on its own page (kit, timeline, compose
 * runtime, the scene's template), seeks to each spoken line and every second
 * between, and reports
 *   - text wider than its own box (after the runtime's fit pass),
 *   - text cut by a box that hides overflow,
 *   - text outside a 9:16 or 1:1 frame's safe area,
 *   - text across a diagram's dashed frame,
 *   - text half on another element's box, under a see-through box, or on other text.
 * Only issues seen at two or more sample times are kept (a crossfade is brief).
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

// Runs in the page: what is wrong with the text on screen right now.
function inspect(safe) {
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
  const textRect = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let box = null;
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.textContent.trim()) continue;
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
    return {
      ...box,
      width: box.right - box.left,
      height: box.bottom - box.top,
    };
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
    // clipped: an ancestor that hides overflow cuts the text (the scene's own frame excepted)
    for (let n = t.parentElement; n && n !== stage; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
      const r = n.getBoundingClientRect();
      const cut = Math.max(
        r.left - tr.left,
        tr.right - r.right,
        r.top - tr.top,
        tr.bottom - r.bottom,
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
      break;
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
    if (overlay(t)) continue;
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
      if (o === t || o.contains(t) || t.contains(o) || label(o) <= label(t))
        continue;
      if (owner(o) === mine || overlay(o)) continue;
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
        );
    }
  }
  return issues;
}

/**
 * Check a built project. Returns each compose scene's issues (the first sample
 * time each was seen, and how often) and the element types that place
 * themselves (their x and y do nothing).
 * @param {string} projectDir
 * @param {{ only?: string[], launch?: object, onScene?: (id: string, issues: object[], file: string) => void }} [options]
 */
export async function checkSeriesProjectText(projectDir, options = {}) {
  const only = options.only ?? [];
  const dir = path.resolve(projectDir);
  const index = readFileSync(path.join(dir, "index.html"), "utf8");
  const head = index.slice(0, index.indexOf("</style>") + "</style>".length);
  const aspect =
    /<meta name="series-aspect" content="([^"]+)"/.exec(index)?.[1] ?? "16:9";
  const frame = TEXT_CHECK_FRAMES[aspect] ?? TEXT_CHECK_FRAMES["16:9"];
  const scenes = readdirSync(path.join(dir, "compositions"))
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
      for (const t of times) {
        await page.evaluate(
          (id, t) => {
            window.__timelines[id].seek(t, false);
          },
          s.id,
          t,
        );
        const now = new Map();
        for (const issue of await page.evaluate(inspect, frame.safe))
          if (!now.has(issue.message)) now.set(issue.message, issue);
        for (const [message, issue] of now) {
          const f = found.get(message) ?? { ...issue, t, seen: 0 };
          f.seen += 1;
          found.set(message, f);
        }
      }
      rmSync(file);
      // a crossfade puts two things in one place for a moment; report what lasts
      for (const [message, f] of found)
        if (f.seen < 2 && f.kind !== "overflow") found.delete(message);
      const issues = [...found.values()];
      for (const e of errors)
        issues.push({
          kind: "page-error",
          message: `page error: ${e}`,
          element: null,
          other: null,
          t: 0,
          seen: 1,
        });
      out.scenes.push({ id: s.id, file: s.file, issues });
      options.onScene?.(s.id, issues, s.file);
    }
  } finally {
    await browser.close();
  }
  return out;
}
