import { runExperiment } from "../src/series/experiment";
// Capture each authored beat in three aspects and verify seek/replay at the same time.
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import puppeteer from "puppeteer";
import sharp from "sharp";
import { compileSeries } from "../src/series/compile";
import { resolveSeriesSlots } from "../src/library/series-media-slots";
import { SERIES_ASPECTS, SERIES_FRAMES } from "../src/series/aspect";
import { writeSeriesProject } from "../src/series/project";
import { draftTimeline } from "../src/series/draft";
import { draftSceneTiming, scenePreviewPage } from "../src/series/preview";
async function main() {
  const [file, out, ...selection] = process.argv.slice(2);
  if (!file || !out)
    throw new Error(
      "Supply the storyboard, contact-sheet output path and optional scene IDs.",
    );
  const dir = path.dirname(path.resolve(file)),
    src = JSON.parse(await readFile(file, "utf8"));
  const parent = path.resolve(".artifacts/story-frames");
  await mkdir(parent, { recursive: true });
  const root = await mkdtemp(path.join(parent, "run-"));
  const tiles: { input: Buffer; left: number; top: number }[] = [];
  const browser = await puppeteer.launch({
    args: ["--no-sandbox", "--allow-file-access-from-files"],
  });
  let height = 0;
  try {
    const page = await browser.newPage();
    for (const [col, aspect] of SERIES_ASPECTS.entries()) {
      const compiled = compileSeries({ ...src, format: aspect }).episode;
      const { episode } = resolveSeriesSlots(compiled, dir);
      const proj = path.join(root, String(col)),
        f = SERIES_FRAMES[aspect];
      writeSeriesProject({
        episode: compiled,
        episodeDir: dir,
        dir: proj,
        timeline: draftTimeline(episode),
        aspect,
      });
      await page.setViewport({ width: f.w / 2, height: f.h / 2 });
      let row = 0;
      for (const scene of episode.scenes) {
        if (selection.length && !selection.includes(scene.id)) continue;
        const timing = draftSceneTiming(scene),
          html = path.join(proj, scene.id + ".html");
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
        const seek = (v: number) =>
          page.evaluate(
            (t) =>
              (
                window as unknown as { PREVIEW: { seek(t: number): void } }
              ).PREVIEW.seek(t),
            v,
          );
        if (await page.$("[data-lesson-board]")) {
          const reveal = timing.lines[1]?.start;
          assert.ok(reveal !== undefined, "A lesson needs an answer line.");
          const shown = () =>
            page.$$eval(
              "[data-lesson-step]",
              (nodes) => nodes.filter((n) => !(n as HTMLElement).hidden).length,
            );
          await seek(reveal - 0.05);
          assert.equal(
            await shown(),
            0,
            "The answer appeared before the hold ended.",
          );
          await seek(reveal + 0.05);
          assert.equal(
            await shown(),
            1,
            "The answer did not appear on its spoken line.",
          );
        }
        if (await page.$("[data-practice-answer]")) {
          const el = scene.compose?.elements.find(
            (e) => e.type === "recipe" && e.recipe === "worked-board",
          );
          if (
            el?.type !== "recipe" ||
            el.recipe !== "worked-board" ||
            !el.lesson.answerLine
          )
            throw new Error("Missing practice answer cue.");
          const at = timing.lines[el.lesson.answerLine]!.start;
          const hidden = () =>
            page.$eval(
              "[data-practice-answer]",
              (el) => (el as HTMLElement).hidden,
            );
          await seek(at - 0.04);
          assert.equal(await hidden(), true);
          await seek(at + 0.04);
          assert.equal(await hidden(), false);
        }
        const historyFrames = await page.$$("[data-history-frame]");
        if (historyFrames.length) {
          const active = () =>
            page.$eval("[data-history-frame]:not([hidden])", (n) =>
              Number((n as HTMLElement).dataset.historyFrame),
            );
          const indices = [];
          for (let i = 0; i <= 40; i++) {
            await seek(((timing.dur - 0.01) * i) / 40);
            indices.push(await active());
          }
          assert.deepEqual(
            [...new Set(indices)],
            historyFrames.map((_, i) => i),
          );
          for (let i = 40; i >= 0; i--) {
            await seek(((timing.dur - 0.01) * i) / 40);
            assert.equal(await active(), indices[i]);
          }
        }
        const experiment = scene.compose?.elements.find(
          (e) => "experiment" in e,
        );
        const clock = experiment
          ? await page.$eval("[data-model-time]", (el) => ({
              start: Number((el as HTMLElement).dataset.start),
              end: Number((el as HTMLElement).dataset.end),
            }))
          : { start: 0, end: timing.dur };
        const first = clock.start;
        const atTick = (tick: number, ticks: number) =>
          first + ((clock.end - first) * (tick + 0.5)) / ticks;
        const solution = scene.compose?.elements.find(
          (e) =>
            e.type === "recipe" &&
            e.recipe === "worked-board" &&
            e.lesson.answerLine !== undefined,
        );
        const answer =
          solution?.type === "recipe" && solution.recipe === "worked-board"
            ? timing.lines[solution.lesson.answerLine ?? -1]?.start
            : undefined;
        const science = scene.compose?.elements.find(
          (e) => e.type === "recipe" && e.recipe === "science-lab",
        );
        const scienceTimes: number[] = [];
        if (science?.type === "recipe" && science.recipe === "science-lab") {
          for (const [i, line] of timing.lines.slice(1).entries()) {
            await seek(line.start + 0.02);
            const step = await page.$eval("[data-science]", (n) =>
              Number((n as HTMLElement).dataset.step),
            );
            assert.equal(
              step,
              i,
              "The model event should follow the spoken cue.",
            );
            const fits = await page.$eval("[data-science]", (n) => {
              const section = n.getBoundingClientRect(),
                footer = n.querySelector("footer")!.getBoundingClientRect(),
                diagram = n.querySelector("svg")!.getBoundingClientRect();
              return (
                footer.bottom <= section.bottom + 1 &&
                diagram.height >= section.height * 0.2
              );
            });
            assert.ok(
              fits,
              "The model and its reference note must fit the science board.",
            );
            scienceTimes.push(Math.min(timing.dur - 0.1, line.start + 0.35));
          }
        }
        const targets = scienceTimes.length
          ? scienceTimes
          : experiment && "experiment" in experiment
            ? [
                Math.max(0, experiment.experiment.change.tick - 1),
                experiment.experiment.change.tick,
                experiment.experiment.ticks - 2,
              ].map((t) => atTick(t, experiment.experiment.ticks))
            : answer !== undefined
              ? [
                  Math.max(0, answer - 0.2),
                  Math.min(timing.dur - 0.05, answer + 0.45),
                ]
              : [Math.min(timing.dur - 0.12, Math.max(timing.dur * 0.65, 1.7))];
        for (const at of targets) {
          await seek(at);
          if (experiment && "experiment" in experiment) {
            const model = runExperiment(experiment.experiment);
            const frame = await page.$eval("[data-experiment]", (n) => ({
              tick: Number(
                n.querySelector<HTMLElement>("[data-model-time]")!.dataset.tick,
              ),
              values: [...n.querySelectorAll("b")].map((v) =>
                Number(v.textContent),
              ),
            }));
            assert.deepEqual(frame.values, model.series[frame.tick]!.values);
            assert.equal(
              frame.tick,
              Math.floor(
                ((at - first) / (clock.end - first)) * model.series.length,
              ),
            );
          }
          const before = await page.screenshot();
          const labels = await page.$$eval(
            "[data-editorial] footer, [data-experiment] footer",
            (nodes) =>
              nodes.map((n) => {
                const r = n.getBoundingClientRect();
                return {
                  top: r.top,
                  bottom: r.bottom,
                  left: r.left,
                  right: r.right,
                  clipped: n.scrollWidth > n.clientWidth + 2,
                };
              }),
          );
          for (const box of labels)
            assert.ok(
              !box.clipped &&
                box.bottom <= f.safe.b / 2 + 2 &&
                box.left >= 0 &&
                box.right <= f.w / 2 + 1,
              JSON.stringify({ aspect, scene: scene.id, box }),
            );
          await seek(timing.dur - 0.02);
          await seek(0);
          await seek(at);
          const final = await page.screenshot(),
            a = await sharp(before).raw().toBuffer(),
            b = await sharp(final).raw().toBuffer();
          let diff = 0;
          for (let n = 0; n < a.length; n++)
            if (Math.abs(a[n]! - b[n]!) > 24) diff++;
          if (diff / a.length >= 0.005) {
            await writeFile(path.join(proj, scene.id + "-first.png"), before);
            await writeFile(path.join(proj, scene.id + "-replay.png"), final);
            console.error("Compare frames in " + proj);
          }
          assert.ok(
            diff / a.length < 0.005,
            `Unstable seek: ${scene.id} ${aspect} ${diff / a.length}`,
          );
          tiles.push({
            input: await sharp(final)
              .resize(360, 270, { fit: "contain", background: "#15202b" })
              .png()
              .toBuffer(),
            left: col * 364,
            top: row * 274,
          });
          row++;
        }
      }
      height = Math.max(height, row * 274);
    }
  } finally {
    await browser.close();
  }
  assert.ok(height, "No matching scenes.");
  await sharp({
    create: { width: 1092, height, channels: 3, background: "#15202b" },
  })
    .composite(tiles)
    .jpeg({ quality: 88 })
    .toFile(out);
  console.log(tiles.length + " frames passed replay. " + out);
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
