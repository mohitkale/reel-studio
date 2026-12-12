/**
 * Visual regression for the series elements (M8.4): every scene of every demo
 * episode (examples/series/*demo*.json), built as a draft (word-count timing,
 * no voice) and shot at fixed moments (the middles of up to three of its
 * lines), is compared tile by tile with the contact sheet stored in
 * tests/visual/series/. The diff is tolerant (src/series/visual-diff.ts): JPEG
 * noise and antialiasing pass, a moved, recoloured or missing element fails.
 *
 *   node --import tsx scripts/series-visual.ts [--only a,b] [--update]
 *     [--out <dir>] [--delta 48] [--ratio 0.01]
 *
 * --update  writes the sheets as the new baseline (after looking at them)
 * --out     where failing tiles go, as baseline | now | changed pixels
 *           (default .artifacts/series-visual)
 *
 * Exits 1 when a tile differs, a scene's moments changed, or a page throws.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { SERIES_FRAMES } from "../src/series/aspect";
import { draftTimeline } from "../src/series/draft";
import {
  draftSceneTiming,
  previewFrameTimes,
  scenePreviewPage,
} from "../src/series/preview";
import { writeSeriesProject } from "../src/series/project";
import { episodeSchema } from "../src/series/schema";
import {
  VISUAL_DELTA,
  VISUAL_RATIO,
  diffTile,
  sheetTile,
} from "../src/series/visual-diff";

const args = process.argv.slice(2);
const value = (flag: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const repo = process.cwd();
const examples = path.join(repo, "examples", "series");
const baselineDir = path.join(repo, "tests", "visual", "series");
const outDir = path.resolve(
  value("--out") ?? path.join(".artifacts", "series-visual"),
);
const update = args.includes("--update");
const only = value("--only")?.split(",");
const delta = Number(value("--delta") ?? VISUAL_DELTA);
const ratio = Number(value("--ratio") ?? VISUAL_RATIO);
const QUALITY = 85;

interface Moment {
  scene: string;
  t: number;
}
interface Manifest {
  aspect: string;
  tile: { w: number; h: number };
  cols: number;
  moments: Moment[];
}

/** Up to three of a scene's preview moments: first, middle and last. */
function fixedMoments(all: Array<{ t: number }>): number[] {
  if (all.length <= 3) return all.map((m) => m.t);
  return [0, Math.floor((all.length - 1) / 2), all.length - 1].map(
    (i) => all[i]!.t,
  );
}

async function main(): Promise<number> {
  if (args.includes("--geo")) {
    const { runGeoVisual } = await import("./geo-visual");
    return runGeoVisual(path.join(outDir, "geo"), only, value("--geo-video"));
  }
  const names = readdirSync(examples)
    .filter((f) => /demo.*\.json$/.test(f))
    .map((f) => f.replace(/\.json$/, ""))
    .filter((n) => !only || only.includes(n));
  if (!names.length) {
    console.error("No demo episodes match --only.");
    return 2;
  }
  const { default: puppeteer } = await import("puppeteer");
  const { default: sharp } = await import("sharp");
  const browser = await puppeteer.launch({
    executablePath:
      process.env.REEL_VERIFY_CHROME || (await puppeteer.executablePath()),
    args: ["--no-sandbox", "--allow-file-access-from-files"],
  });
  const work = mkdtempSync(path.join(os.tmpdir(), "reel-series-visual-"));
  let failures = 0;
  const started = Date.now();
  try {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    for (const name of names) {
      const file = path.join(examples, `${name}.json`);
      const episode = episodeSchema.parse(
        JSON.parse(readFileSync(file, "utf8")),
      );
      const aspect = episode.episode.aspect ?? "16:9";
      const frame = SERIES_FRAMES[aspect];
      const tile = { w: frame.w / 8, h: frame.h / 8 };
      const cols = aspect === "16:9" ? 8 : aspect === "1:1" ? 10 : 14;
      const dir = path.join(work, name);
      writeSeriesProject({
        episode,
        timeline: draftTimeline(episode),
        episodeDir: examples,
        dir,
        aspect,
      });
      await page.setViewport({ width: tile.w * 2, height: tile.h * 2 });
      const moments: Moment[] = [];
      const tiles: Buffer[] = [];
      const problems: string[] = [];
      for (const scene of episode.scenes) {
        const timing = draftSceneTiming(scene);
        const html = path.join(dir, `_visual-${scene.id}.html`);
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
        errors.length = 0;
        await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
        await page.waitForFunction(
          () => Boolean((window as { PREVIEW?: unknown }).PREVIEW),
          { timeout: 15_000 },
        );
        await page.evaluate(() => document.fonts.ready.then(() => true));
        for (const t of fixedMoments(previewFrameTimes(timing))) {
          await page.evaluate((s) => {
            (window as { PREVIEW?: { seek(t: number): void } }).PREVIEW!.seek(
              s,
            );
          }, t);
          await new Promise((r) => setTimeout(r, 60));
          const png = Buffer.from(await page.screenshot({ type: "png" }));
          tiles.push(
            await sharp(png)
              .resize(tile.w, tile.h)
              .removeAlpha()
              .raw()
              .toBuffer(),
          );
          moments.push({ scene: scene.id, t });
        }
        // the preview's guard (M8.2) boxes a failing element instead of throwing
        const failed = await page.evaluate(
          () =>
            (window as { COMPOSE_ERRORS?: Array<{ message?: string }> })
              .COMPOSE_ERRORS ?? [],
        );
        for (const e of [...errors, ...failed.map((f) => JSON.stringify(f))])
          problems.push(`${scene.id}: ${e.slice(0, 200)}`);
      }

      // the sheet, through the same JPEG round trip as the stored one
      const rows = Math.ceil(tiles.length / cols);
      const width = Math.min(cols, tiles.length) * tile.w;
      const jpeg = await sharp({
        create: {
          width,
          height: rows * tile.h,
          channels: 3,
          background: "#000",
        },
      })
        .composite(
          tiles.map((input, i) => ({
            input,
            raw: { width: tile.w, height: tile.h, channels: 3 as const },
            left: (i % cols) * tile.w,
            top: Math.floor(i / cols) * tile.h,
          })),
        )
        .jpeg({ quality: QUALITY })
        .toBuffer();
      const manifest: Manifest = { aspect, tile, cols, moments };
      const sheetFile = path.join(baselineDir, `${name}.jpg`);
      const manifestFile = path.join(baselineDir, `${name}.json`);
      const label = `${name} (${episode.scenes.length} scenes, ${moments.length} frames)`;
      if (problems.length) {
        failures += problems.length;
        console.log(`FAIL ${label}: the page threw`);
        for (const p of problems) console.log(`     ${p}`);
      }
      if (update) {
        mkdirSync(baselineDir, { recursive: true });
        writeFileSync(sheetFile, jpeg);
        writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 1)}\n`);
        console.log(`saved ${label}`);
        continue;
      }
      if (!existsSync(sheetFile) || !existsSync(manifestFile)) {
        failures += 1;
        console.log(`FAIL ${label}: no baseline (run with --update)`);
        continue;
      }
      const stored = JSON.parse(readFileSync(manifestFile, "utf8")) as Manifest;
      if (
        JSON.stringify(stored.moments) !== JSON.stringify(moments) ||
        JSON.stringify(stored.tile) !== JSON.stringify(tile) ||
        stored.cols !== cols
      ) {
        failures += 1;
        const was = new Set(stored.moments.map((m) => `${m.scene}@${m.t}`));
        const now = moments.map((m) => `${m.scene}@${m.t}`);
        console.log(
          `FAIL ${label}: the moments changed (scenes or timing), e.g. ${
            now.find((m) => !was.has(m)) ?? "fewer frames"
          }; check the frames, then --update`,
        );
        continue;
      }
      const decode = (buf: Buffer) =>
        sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const [a, b] = await Promise.all([
        decode(readFileSync(sheetFile)),
        decode(jpeg),
      ]);
      const bad: string[] = [];
      for (let i = 0; i < moments.length; i++) {
        const ta = sheetTile(a.data, a.info.width, tile, cols, i, 3);
        const tb = sheetTile(b.data, b.info.width, tile, cols, i, 3);
        const d = diffTile(ta, tb, 3, { delta, ratio });
        if (!d.failed) continue;
        const m = moments[i]!;
        bad.push(
          `${m.scene} at ${m.t.toFixed(2)} s: ${(d.changed * 100).toFixed(1)} % changed`,
        );
        // baseline | now | changed pixels in red
        mkdirSync(outDir, { recursive: true });
        const red = Buffer.alloc(tile.w * tile.h * 3);
        d.mask.forEach((v, p) => {
          if (v) red[p * 3] = 255;
        });
        await sharp({
          create: {
            width: tile.w * 3,
            height: tile.h,
            channels: 3,
            background: "#000",
          },
        })
          .composite(
            [ta, tb, red].map((px, k) => ({
              input: Buffer.from(px),
              raw: { width: tile.w, height: tile.h, channels: 3 as const },
              left: k * tile.w,
              top: 0,
            })),
          )
          .png()
          .toFile(
            path.join(outDir, `${name}-${m.scene}-${m.t.toFixed(2)}.png`),
          );
      }
      if (bad.length) {
        failures += bad.length;
        console.log(`FAIL ${label}: ${bad.length} frame(s) differ`);
        for (const line of bad.slice(0, 12)) console.log(`     ${line}`);
        writeFileSync(path.join(outDir, `${name}.jpg`), jpeg);
      } else if (!problems.length) console.log(`ok   ${label}`);
    }
  } finally {
    await browser.close();
    rmSync(work, { recursive: true, force: true });
  }
  const took = ((Date.now() - started) / 1000).toFixed(0);
  if (update) console.log(`\nBaseline written to ${baselineDir} in ${took} s.`);
  else if (failures)
    console.log(
      `\n${failures} difference(s) in ${took} s. Diffs: ${outDir}. If the change is meant, look at them and run with --update.`,
    );
  else console.log(`\nAll frames match the baseline (${took} s).`);
  return failures && !update ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
