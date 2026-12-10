// Capture the same local composition used by preview and export; compare direct and sequential seeks.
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
  const parent = path.resolve(".artifacts/v3-framing");
  await mkdir(parent, { recursive: true });
  const dir = await mkdtemp(path.join(parent, "run-"));
  const board = JSON.parse(
    await readFile("examples/series/storyboards/lantern-framing.json", "utf8"),
  );
  const browser = await puppeteer.launch({
    args: ["--no-sandbox", "--allow-file-access-from-files"],
  });
  const tiles: { input: Buffer; top: number; left: number }[] = [];
  try {
    const page = await browser.newPage();
    for (const [col, aspect] of SERIES_ASPECTS.entries()) {
      const { episode } = compileSeries({ ...board, format: aspect });
      const project = path.join(dir, aspect.replace(":", "x"));
      writeSeriesProject({
        episode,
        timeline: draftTimeline(episode),
        episodeDir: dir,
        dir: project,
        aspect,
      });
      const f = SERIES_FRAMES[aspect];
      await page.setViewport({ width: f.w / 2, height: f.h / 2 });
      for (const [i, s] of episode.scenes.entries()) {
        const timing = draftSceneTiming(s),
          file = path.join(project, s.id + ".html");
        await writeFile(
          file,
          scenePreviewPage({
            episode,
            sceneId: s.id,
            timing,
            kit: "_kit",
            aspect,
          }),
        );
        await page.goto(pathToFileURL(file).href);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        const seek = (at: number) =>
          page.evaluate(
            (t) =>
              (
                window as unknown as { PREVIEW: { seek(t: number): void } }
              ).PREVIEW.seek(t),
            at,
          );
        const target = timing.lines[0]!.start + 0.65;
        await seek(target);
        const direct = await page.screenshot();
        await seek(0);
        for (let at = 0.1; at < target; at += 0.1) await seek(at);
        await seek(target);
        const sequential = await page.screenshot();
        const a = await sharp(direct).raw().toBuffer(),
          b = await sharp(sequential).raw().toBuffer();
        let changed = 0;
        for (let j = 0; j < a.length; j++)
          if (Math.abs(a[j]! - b[j]!) > 20) changed++;
        assert.ok(
          changed / a.length < 0.005,
          "Frame mismatch " + aspect + " " + s.id + " " + changed / a.length,
        );
        const boxes = await page.$$eval(
          "[data-head], [data-tag], [data-prop], #cap",
          (nodes) =>
            nodes.map((n) => {
              const r = n.getBoundingClientRect();
              return {
                id:
                  n.getAttributeNames().find((k) => k.startsWith("data-")) ??
                  n.id,
                l: r.left,
                t: r.top,
                r: r.right,
                b: r.bottom,
              };
            }),
        );
        assert.ok(boxes.filter((b) => b.id === "data-head").length === i + 1);
        for (const box of boxes) {
          assert.ok(
            box.l >= -1 &&
              box.r <= f.w / 2 + 1 &&
              box.t >= -1 &&
              box.b <= f.h / 2 + 1,
            JSON.stringify({ aspect, scene: s.id, box }),
          );
          if (box.id !== "cap")
            assert.ok(
              box.b < f.safe.b / 2 + 15,
              "Caption clearance: " + JSON.stringify(box),
            );
        }
        const tile = async (row: number, data: Uint8Array) => {
          tiles.push({
            input: await sharp(data)
              .resize(300, 230, { fit: "contain", background: "#161923" })
              .png()
              .toBuffer(),
            top: row * 245,
            left: col * 310,
          });
        };
        await tile(i, direct);
        if (i === 0) {
          await seek(timing.dur - 0.2);
          await tile(3, await page.screenshot());
        }
        if (i === 1) {
          await seek(0.12);
          await tile(4, await page.screenshot());
          await seek(0.75);
          await tile(5, await page.screenshot());
        }
      }
    }
  } finally {
    await browser.close();
  }
  const out = path.join(dir, "contact-sheet.jpg");
  await sharp({
    create: { width: 920, height: 1460, channels: 3, background: "#161923" },
  })
    .composite(tiles)
    .jpeg({ quality: 90 })
    .toFile(out);
  console.log(out);
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
