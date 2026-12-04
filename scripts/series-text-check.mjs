#!/usr/bin/env node
/**
 * Check the text of a built series project's compose scenes, frame by frame:
 *   - text wider than its own box (after the runtime's fit pass),
 *   - text sitting on another element's box it does not belong to,
 *   - two texts overlapping.
 * Each compose scene is loaded on its own page (kit, timeline, compose runtime,
 * the scene's template), sought to each spoken line and every second between.
 *
 *   node scripts/series-text-check.mjs <projectDir> [sceneId ...]
 * A 9:16 or 1:1 project (index.html says so) is checked in its own frame, and
 * text must also stay inside that frame's safe area (above the captions, clear
 * of the platform's buttons).
 * Only issues seen at two or more sample times are reported (a crossfade is brief).
 * Exits 1 when it finds an issue. Build the project first (series-render --build-only).
 */
import { readFileSync, readdirSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import puppeteer from "puppeteer";

const [projectDir, ...only] = process.argv.slice(2);
if (!projectDir) {
  console.error(
    "Usage: node scripts/series-text-check.mjs <projectDir> [sceneId ...]",
  );
  process.exit(2);
}
const dir = path.resolve(projectDir);
const index = readFileSync(path.join(dir, "index.html"), "utf8");
const head = index.slice(0, index.indexOf("</style>") + "</style>".length);
// the frame and its safe area (src/series/aspect.ts SERIES_FRAMES)
const FRAMES = {
  "16:9": { w: 1920, h: 1080, safe: null },
  "9:16": { w: 1080, h: 1920, safe: { l: 90, r: 990, t: 250, b: 1400 } },
  "1:1": { w: 1080, h: 1080, safe: { l: 80, r: 1000, t: 110, b: 860 } },
};
const frame =
  FRAMES[/<meta name="series-aspect" content="([^"]+)"/.exec(index)?.[1]] ??
  FRAMES["16:9"];
const scenes = readdirSync(path.join(dir, "compositions"))
  .filter((f) => f.endsWith(".html"))
  .map((f) => ({
    id: f.slice(0, 3),
    file: f,
    html: readFileSync(path.join(dir, "compositions", f), "utf8"),
  }))
  .filter(
    (s) => s.html.includes("COMPOSE(") && (!only.length || only.includes(s.id)),
  );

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
  for (const t of texts) {
    if (
      getComputedStyle(t).whiteSpace === "nowrap" &&
      t.clientWidth > 0 &&
      t.scrollWidth > t.clientWidth + 3
    )
      issues.push(
        `overflow: "${label(t)}" is ${t.scrollWidth - t.clientWidth}px wider than its box`,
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
        issues.push(`outside safe area: "${label(t)}" by ${Math.round(out)}px`);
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
      if (cut > 2)
        issues.push(
          `clipped: "${label(t)}" is cut by ${Math.round(cut)}px at its box's edge`,
        );
      break;
    }
    // a diagram's dashed frame should hold what is near it, not run through it
    if (!overlay(t) && !/-dfl\b/.test(t.className))
      for (const f of frames) {
        const r = f.getBoundingClientRect();
        const i = inter(tr, r);
        if (i.width > 0 && i.height > 0 && area(i) < area(tr) * 0.95)
          issues.push(
            `crosses frame: "${label(t)}" runs across a dashed frame's edge`,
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
          issues.push(
            `shows through: "${label(t)}" under see-through ${b.className || b.tagName}`,
          );
      } else if (share > 0.15 && share < 0.9)
        // text half on, half off another element's box: it straddles the edge
        issues.push(
          `straddles: "${label(t)}" across the edge of ${b.className || b.tagName} "${label(b)}"`,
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
        issues.push(`text on text: "${label(t)}" / "${label(o)}"`);
    }
  }
  return issues;
}

const browser = await puppeteer.launch({
  args: ["--allow-file-access-from-files"],
  protocolTimeout: 120000,
});
const page = await browser.newPage();
await page.setViewport({ width: frame.w, height: frame.h });
let total = 0;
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
  process.stdout.write(`${s.id} … `);
  const errors = [];
  page.removeAllListeners("pageerror");
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
  await page.evaluate(async () => {
    await document.fonts.ready;
    return true;
  });
  const times = await page.evaluate((id) => {
    const { DUR, sc, at, end } = window.KIT.scene(id);
    const ts = new Set();
    sc.lines.forEach((_, n) => {
      ts.add(+(at(n) + 0.6).toFixed(2));
      ts.add(+(end(n) - 0.2).toFixed(2));
    });
    for (let t = 0.5; t < DUR - 0.3; t += 1) ts.add(+t.toFixed(2));
    return [...ts].filter((t) => t > 0 && t < DUR - 0.05).sort((a, b) => a - b);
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
    for (const issue of new Set(await page.evaluate(inspect, frame.safe))) {
      const f = found.get(issue) ?? { t, seen: 0 };
      f.seen += 1;
      found.set(issue, f);
    }
  }
  rmSync(file);
  // a crossfade puts two things in one place for a moment; report what lasts
  for (const [issue, f] of found)
    if (f.seen < 2 && !issue.startsWith("overflow")) found.delete(issue);
  for (const e of errors) found.set(`page error: ${e}`, { t: 0, seen: 1 });
  if (found.size) {
    console.log(`(${s.file})`);
    for (const [issue, f] of found)
      console.log(`  ${f.t.toFixed(1).padStart(5)} s  ${issue}`);
  } else console.log("ok");
  total += found.size;
}
await browser.close();
console.log(total ? `${total} text issue(s)` : "No text issues.");
process.exit(total ? 1 : 0);
