import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  checkSeriesProjectText,
  TEXT_CHECK_PLATFORMS,
} from "../src/series/text-check.mjs";

// Camera crops, decorative overlays and platform guides remain review notes.
// Only actionable failures block the expensive capture.
export function blockingLayoutIssues(scenes) {
  return scenes.flatMap(({ id, issues }) =>
    issues
      .filter(
        (i) =>
          i.kind === "page-error" ||
          i.kind === "caption-outside-safe" ||
          (i.kind === "overflow" && i.need > 6) ||
          (i.kind === "clipped" && !i.outer && i.need > 8) ||
          (i.kind === "card-inset" && i.need > 8) ||
          (i.kind === "card-frame" && i.seen >= 3) ||
          (i.kind === "card-overlap" && i.seen >= 3) ||
          (i.kind === "text-on-text" && (i.titlePair || i.seen >= 3)),
      )
      .map((i) => id + " at " + i.t + "s — " + i.message),
  );
}

// Regular reels have a single seekable timeline. Inspect the actual generated
// project with local fonts, including the first and last beats of each scene.
async function checkReel(dir, html, launch, signal) {
  const { default: puppeteer } = await import("puppeteer");
  const browser = await puppeteer.launch(launch);
  const file = path.join(dir, `.layout-${randomUUID()}.html`);
  try {
    // In the producer, /_runtime resolves against the project server. In a
    // local file the same URL would point at the root of the disk.
    writeFileSync(file, html.replaceAll("/_runtime/", "./_runtime/"));
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on("request", (req) =>
      /^https?:/.test(req.url()) ? req.abort() : req.continue(),
    );
    await page.setViewport({
      width: Number(/data-width="(\d+)"/.exec(html)?.[1] ?? 1920),
      height: Number(/data-height="(\d+)"/.exec(html)?.[1] ?? 1080),
    });
    await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    signal.throwIfAborted();
    return await page.evaluate(() => {
      const issues = new Set();
      for (const scene of document.querySelectorAll(".scene[data-scene-id]")) {
        const id = scene.dataset.sceneId;
        const start = Number(scene.dataset.start),
          duration = Number(scene.dataset.duration);
        const hits = new Map();
        const text = [
          ...scene.querySelectorAll(
            ".fx-line-inner, [data-graph-text], .am-item-copy, .sg-label, .sg-detail, .sg-headline",
          ),
        ].filter((n) => !n.closest("[data-layout-allow-overlap]"));
        for (const fraction of [0.08, 0.25, 0.55, 0.85, 0.95]) {
          const time = start + duration * fraction;
          window.__timelines.reel.seek(time, true);
          const visible = [];
          for (const node of text) {
            let opacity = 1;
            for (let p = node; p && p !== scene; p = p.parentElement) {
              const style = getComputedStyle(p);
              opacity *=
                style.visibility === "hidden" ? 0 : Number(style.opacity);
            }
            if (opacity < 0.7 || !node.textContent.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            const r = range.getBoundingClientRect();
            if (!r.width || !r.height) continue;
            const label = node.textContent.trim().slice(0, 36);
            const report = (msg) => {
              const count = (hits.get(msg) ?? 0) + 1;
              hits.set(msg, count);
              if (count === 2)
                issues.add(id + " at " + time.toFixed(2) + "s — " + msg);
            };
            const container =
              node.closest("[data-graph-text],.sg-node,.fx-plate,.am-window") ??
              scene;
            const b = container.getBoundingClientRect();
            if (
              Math.max(
                b.left - r.left,
                r.right - b.right,
                b.top - r.top,
                r.bottom - b.bottom,
              ) > Math.max(8, 0.25 * r.height)
            )
              report("Text escapes its container: " + label);
            for (const other of visible) {
              if (other.node.contains(node) || node.contains(other.node))
                continue;
              const o = other.r;
              const w = Math.min(r.right, o.right) - Math.max(r.left, o.left);
              const h = Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top);
              if (
                w > 4 &&
                h > 4 &&
                w * h > 0.3 * Math.min(r.width * r.height, o.width * o.height)
              )
                report("Text collision: " + other.label + " / " + label);
            }
            visible.push({ node, r, label });
          }
        }
      }
      return [...issues];
    });
  } finally {
    rmSync(file, { force: true });
    await browser.close();
  }
}

export async function verifyRenderLayout(dir, signal) {
  const file = path.join(dir, "index.html");
  const html = readFileSync(file, "utf8");
  const launch = {
    ...(process.env.REEL_VERIFY_CHROME
      ? { executablePath: process.env.REEL_VERIFY_CHROME }
      : {}),
    // Chrome refuses to start as root with its sandbox on (Docker, cloud
    // machines). HyperFrames' own capture already passes --no-sandbox.
    args: [
      "--allow-file-access-from-files",
      "--disable-gpu",
      ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []),
    ],
  };
  let failures = [];
  if (
    html.includes('data-composition-id="main"') &&
    html.includes('src="_kit/compose.js"')
  ) {
    const result = await checkSeriesProjectText(dir, {
      launch,
      safe: html.includes('name="series-aspect"')
        ? undefined
        : TEXT_CHECK_PLATFORMS.youtube.safe,
      onScene: () => signal.throwIfAborted(),
    });
    failures = blockingLayoutIssues(result.scenes);
  } else if (html.includes('data-composition-id="reel"')) {
    failures = await checkReel(dir, html, launch, signal);
  }
  signal.throwIfAborted();
  if (failures.length)
    throw new Error(
      "Layout check failed before capture. " + failures.slice(0, 5).join(" | "),
    );
}
