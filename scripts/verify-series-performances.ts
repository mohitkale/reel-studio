// Exercise the local composition at speech cues and after seeking. Uses synthetic storyboards.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import puppeteer from "puppeteer";
import sharp from "sharp";
import { compileSeries } from "../src/series/compile";
import { SERIES_ASPECTS, SERIES_FRAMES } from "../src/series/aspect";
import { draftTimeline } from "../src/series/draft";
import { writeSeriesProject } from "../src/series/project";
import { draftSceneTiming, scenePreviewPage } from "../src/series/preview";

async function main() {
  const files = process.argv.slice(2);
  if (!files.length) throw new Error("Supply compact storyboards.");
  const parent = path.resolve(".artifacts/performances");
  await mkdir(parent, { recursive: true });
  const root = await mkdtemp(path.join(parent, "run-"));
  const browser = await puppeteer.launch({
    args: ["--no-sandbox", "--allow-file-access-from-files"],
  });
  const tiles: { input: Buffer; left: number; top: number }[] = [];
  try {
    const page = await browser.newPage();
    for (const [row, file] of files.entries()) {
      const source = JSON.parse(await readFile(file, "utf8"));
      for (const [col, aspect] of SERIES_ASPECTS.entries()) {
        const { episode } = compileSeries({ ...source, format: aspect });
        const project = path.join(root, row + "-" + col);
        writeSeriesProject({
          episode,
          dir: project,
          episodeDir: root,
          timeline: draftTimeline(episode),
          aspect,
        });
        const f = SERIES_FRAMES[aspect];
        await page.setViewport({ width: f.w / 2, height: f.h / 2 });
        for (const [index, scene] of episode.scenes.entries()) {
          const timing = draftSceneTiming(scene);
          const html = path.join(project, scene.id + ".html");
          await writeFile(
            html,
            scenePreviewPage({
              episode,
              sceneId: scene.id,
              timing,
              kit: "_kit",
              aspect,
            }),
          );
          await page.goto(pathToFileURL(html).href);
          await page.evaluate(() => document.fonts.ready.then(() => true));
          const seek = (s: number) =>
            page.evaluate(
              (t) =>
                (
                  window as unknown as { PREVIEW: { seek(t: number): void } }
                ).PREVIEW.seek(t),
              s,
            );
          let at = Math.min(
            timing.dur - 0.05,
            (timing.lines[0]?.start ?? 0) + 0.7,
          );
          await seek(at);
          const rigs = episode.cast?.filter((c) => c.rig).length ?? 0;
          if (rigs) {
            assert.ok(
              (await page.$$eval(
                "[data-puppet] image",
                (nodes) => nodes.length,
              )) > 0,
              "No raster layers in " + scene.id,
            );
          }
          const card = scene.compose?.elements.find(
            (e) => e.type === "learning",
          );
          if (card) {
            const outcome = () =>
              page.$eval(
                "[data-learning-answer]",
                (el) => getComputedStyle(el).visibility,
              );
            assert.equal(await outcome(), "hidden");
            if (card.activity.kind === "count")
              assert.equal(
                await page.$$eval(
                  "[data-learning-object]",
                  (els) => els.length,
                ),
                card.activity.count,
              );
            at = timing.lines[1]!.start + 0.08;
            await seek(at);
            assert.equal(await outcome(), "visible");
            const bounds = await page.$eval("[data-learning-answer]", (el) => {
              const r = el.getBoundingClientRect();
              return {
                left: r.left,
                right: r.right,
                top: r.top,
                bottom: r.bottom,
              };
            });
            assert.ok(
              bounds.left >= 0 &&
                bounds.right <= f.w / 2 &&
                bounds.top >= 0 &&
                bounds.bottom < f.safe.b / 2,
              JSON.stringify({ file, aspect, bounds }),
            );
          }
          const first = await page.screenshot();
          const geometry = await page.$$eval("[data-head]", (nodes) =>
            nodes.map((n) => {
              const r = n.getBoundingClientRect();
              return { x: r.x, y: r.y, b: r.bottom, r: r.right, h: r.height };
            }),
          );
          for (const box of geometry) {
            assert.ok(
              box.h > 9 &&
                box.x >= -1 &&
                box.r <= f.w / 2 + 1 &&
                box.y >= -1 &&
                box.b < f.safe.b / 2,
              JSON.stringify({ file, aspect, scene: scene.id, box }),
            );
          }
          await seek(timing.dur - 0.02);
          await seek(0);
          await seek(at);
          if (rigs) {
            await page.reload();
            await page.evaluate(() => document.fonts.ready.then(() => true));
            await seek(at);
          }
          const final = await page.screenshot();
          const a = await sharp(first).raw().toBuffer(),
            b = await sharp(final).raw().toBuffer();
          let changed = 0;
          for (let k = 0; k < a.length; k++)
            if (Math.abs(a[k]! - b[k]!) > 20) changed++;
          assert.ok(
            changed / a.length < 0.005,
            `Seek changed ${file} ${scene.id} in ${aspect}: ${changed / a.length}`,
          );
          if (index === Math.min(1, episode.scenes.length - 1)) {
            tiles.push({
              input: await sharp(first)
                .resize(300, 225, { fit: "contain", background: "#161923" })
                .png()
                .toBuffer(),
              left: col * 310,
              top: row * 235,
            });
          }
        }
      }
      console.log(
        file,
        "three aspects, caption clearance and direct seek passed.",
      );
    }
  } finally {
    await browser.close();
  }
  const target = path.join(root, "contact-sheet.jpg");
  await sharp({
    create: {
      width: 930,
      height: files.length * 235,
      channels: 3,
      background: "#161923",
    },
  })
    .composite(tiles)
    .jpeg({ quality: 90 })
    .toFile(target);
  console.log(target);
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
