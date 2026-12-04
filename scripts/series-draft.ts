/**
 * A series episode without its voice, for the fast loop: a project timed from
 * the word count (the preview's draft timing), frames of its scenes, and a
 * contact sheet. Nothing is voiced or rendered, so it takes seconds.
 *
 *   node --import tsx scripts/series-draft.ts <episode.json> --project <dir>
 *     [--frames <dir>] [--scenes s01,s02] [--sheet <file.jpg>]
 *     [--thumb <file.jpg> --scene s03 [--at 2.5]] [--aspect 9:16|1:1]
 *
 * --project   writes the project (index.html, compositions, kit); the text check
 *             runs on it: node scripts/series-text-check.mjs <dir>
 * --frames    one JPEG per line middle of each scene (or of --scenes) into <dir>
 * --sheet     the same frames on one contact sheet
 * --thumb     one small frame (480 x 270) of --scene at --at seconds (default: the
 *             middle of its second line, or of the scene): a format's thumbnail
 * --aspect    build and shoot in this frame instead of the episode's own (a
 *             vertical cut of a 16:9 episode)
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { SERIES_FRAMES, isSeriesAspect } from "../src/series/aspect";
import { draftSceneTiming, previewFrameTimes } from "../src/series/preview";
import { writeSeriesProject } from "../src/series/project";
import { scenePreviewPage } from "../src/series/preview";
import { episodeSchema, type SeriesTimeline } from "../src/series/schema";

const args = process.argv.slice(2);
const value = (flag: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const file = args.find(
  (a, i) => a.endsWith(".json") && !args[i - 1]?.startsWith("--"),
);
const projectDir = value("--project");
if (!file || !projectDir) {
  console.error(
    "Usage: series-draft.ts <episode.json> --project <dir> [--frames <dir>] [--scenes s01,s02] [--sheet out.jpg] [--thumb out.jpg --scene s03 [--at 2.5]]",
  );
  process.exit(2);
}
const episode = episodeSchema.parse(JSON.parse(readFileSync(file, "utf8")));
const aspectArg = value("--aspect");
if (aspectArg !== undefined && !isSeriesAspect(aspectArg)) {
  console.error(`--aspect must be 16:9, 9:16 or 1:1 (got "${aspectArg}")`);
  process.exit(2);
}
const aspect = aspectArg ?? episode.episode.aspect ?? "16:9";
const frame = SERIES_FRAMES[aspect];
const dir = path.resolve(projectDir);

// the draft timeline: each scene's draft timing, one after another
let t = 0;
const timeline: SeriesTimeline = { total: 0, scenes: [] };
for (const scene of episode.scenes) {
  const d = draftSceneTiming(scene);
  timeline.scenes.push({
    ...d,
    start: +t.toFixed(3),
    lines: d.lines.map((l) => ({
      ...l,
      start: +(l.start + t).toFixed(3),
      end: +(l.end + t).toFixed(3),
    })),
  });
  t += d.dur;
}
timeline.total = +t.toFixed(3);
rmSync(dir, { recursive: true, force: true });
writeSeriesProject({
  episode,
  timeline,
  episodeDir: path.dirname(path.resolve(file)),
  dir,
  aspect,
});
console.log(`Draft project (${timeline.total.toFixed(1)} s): ${dir}`);

const framesDir = value("--frames");
const sheet = value("--sheet");
const thumb = value("--thumb");
if (framesDir || sheet || thumb)
  shoot().catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  });

async function shoot(): Promise<void> {
  const only = value("--scenes")?.split(",");
  const thumbScene = value("--scene");
  const { default: puppeteer } = await import("puppeteer");
  const browser = await puppeteer.launch({
    executablePath:
      process.env.REEL_VERIFY_CHROME || (await puppeteer.executablePath()),
    args: ["--no-sandbox", "--allow-file-access-from-files"],
  });
  const shots: Array<{ name: string; jpeg: Buffer }> = [];
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: frame.w / 2, height: frame.h / 2 });
    const scenes = episode.scenes.filter((s) =>
      thumb ? s.id === thumbScene : !only || only.includes(s.id),
    );
    if (thumb && !scenes.length)
      throw new Error(`No scene "${thumbScene}" for --thumb`);
    for (const scene of scenes) {
      const timing = draftSceneTiming(scene);
      const html = path.join(dir, `_draft-${scene.id}.html`);
      writeFileSync(
        html,
        scenePreviewPage({
          episode,
          sceneId: scene.id,
          timing,
          kit: "_kit",
          aspect,
        }),
      );
      await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
      await page.waitForFunction(
        () => Boolean((window as { PREVIEW?: unknown }).PREVIEW),
        {
          timeout: 15_000,
        },
      );
      await page.evaluate(() => document.fonts.ready.then(() => true));
      const at = value("--at");
      const moments = thumb
        ? at !== undefined
          ? [{ t: Number(at), label: `${at}s` }]
          : (([a, b]) => [b ?? a!])(previewFrameTimes(timing))
        : previewFrameTimes(timing);
      for (const [k, m] of moments.entries()) {
        await page.evaluate((s) => {
          (window as { PREVIEW?: { seek(t: number): void } }).PREVIEW!.seek(s);
        }, m.t);
        await new Promise((r) => setTimeout(r, 80));
        const jpeg = Buffer.from(
          await page.screenshot({ type: "jpeg", quality: 78 }),
        );
        shots.push({ name: `${scene.id}-${k}`, jpeg });
      }
    }
  } finally {
    await browser.close();
  }
  const { default: sharp } = await import("sharp");
  if (thumb) {
    mkdirSync(path.dirname(path.resolve(thumb)), { recursive: true });
    await sharp(shots[0]!.jpeg)
      .resize(frame.w / 4, frame.h / 4)
      .jpeg({ quality: 74, mozjpeg: true })
      .toFile(thumb);
    console.log(`Thumbnail: ${thumb}`);
  }
  if (framesDir) {
    mkdirSync(framesDir, { recursive: true });
    for (const s of shots)
      writeFileSync(path.join(framesDir, `${s.name}.jpg`), s.jpeg);
    console.log(`${shots.length} frame(s): ${framesDir}`);
  }
  if (sheet) {
    const cols = aspect === "9:16" ? 6 : aspect === "1:1" ? 5 : 4;
    const w = frame.w / 4;
    const h = frame.h / 4;
    const rows = Math.ceil(shots.length / cols);
    const tiles = await Promise.all(
      shots.map(async (s, i) => ({
        input: await sharp(s.jpeg).resize(w, h).toBuffer(),
        left: (i % cols) * w,
        top: Math.floor(i / cols) * h,
      })),
    );
    await sharp({
      create: {
        width: cols * w,
        height: rows * h,
        channels: 3,
        background: "#000",
      },
    })
      .composite(tiles)
      .jpeg({ quality: 80 })
      .toFile(sheet);
    console.log(`Contact sheet: ${sheet}`);
  }
}
