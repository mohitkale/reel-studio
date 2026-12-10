import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import puppeteer from "puppeteer";
import sharp from "sharp";
import { compileSeries } from "../src/series/compile";
import { resolveSeriesSlots } from "../src/library/series-media-slots";
import { draftTimeline } from "../src/series/draft";
import { draftSceneTiming, scenePreviewPage } from "../src/series/preview";
import { SERIES_ASPECTS, SERIES_FRAMES } from "../src/series/aspect";
import { SERIES_FORMATS } from "../src/series/catalog";
import { writeSeriesProject } from "../src/series/project";
const root = path.resolve("examples/series");
const read = async (f: string) =>
  JSON.parse(await readFile(path.join(root, f), "utf8"));
const entry = z.object({
  id: z.string(),
  sheet: z.string(),
  aspects: z.array(z.enum(SERIES_ASPECTS)),
  stories: z
    .array(
      z.object({ source: z.string(), episode: z.string(), title: z.string() }),
    )
    .length(3),
});
async function main() {
  const packs = entry.array().parse(await read("gallery/catalog.json"));
  assert.deepEqual(
    packs.map((p) => p.id),
    SERIES_FORMATS.map((p) => p.id),
  );
  const args = process.argv.slice(2),
    only = args.find((a) => !a.startsWith("--"));
  const selected = packs.filter((p) => !only || p.id === only);
  assert.ok(selected.length, "Unknown pack.");
  const browser = args.includes("--frames")
    ? await puppeteer.launch({
        args: ["--no-sandbox", "--allow-file-access-from-files"],
      })
    : null;
  const scratch = await mkdtemp(path.join(os.tmpdir(), "reel-gallery-"));
  try {
    const page = await browser?.newPage();
    for (const pack of selected) {
      if (args.includes("--write"))
        await mkdir(path.dirname(path.join(root, pack.sheet)), {
          recursive: true,
        });
      const tiles: { input: Buffer; top: number; left: number }[] = [];
      for (const [row, story] of pack.stories.entries()) {
        const board = await read(story.source);
        assert.equal(board.pack.id, pack.id);
        const { episode } = compileSeries(board);
        if (args.includes("--write"))
          await writeFile(
            path.join(root, story.episode),
            JSON.stringify(episode, null, 2) + "\n",
          );
        else
          assert.deepEqual(
            await read(story.episode),
            JSON.parse(JSON.stringify(episode)),
            story.source,
          );
        if (!page) continue;
        const base = path.dirname(path.join(root, story.source));
        for (const [col, aspect] of pack.aspects.entries()) {
          const normalized = compileSeries({
            ...board,
            format: aspect,
          }).episode;
          const resolved = resolveSeriesSlots(normalized, base).episode;
          const dir = path.join(scratch, pack.id + "-" + row + "-" + col);
          const template =
            resolved.scenes.find((s) => s.format === "compose") ??
            resolved.scenes[0]!;
          const timing = draftSceneTiming(template),
            frame = SERIES_FRAMES[aspect];
          writeSeriesProject({
            dir,
            episode: normalized,
            episodeDir: base,
            aspect,
            timeline: draftTimeline(normalized),
          });
          const file = path.join(dir, "frame.html");
          await writeFile(
            file,
            scenePreviewPage({
              episode: resolved,
              sceneId: template.id,
              timing,
              kit: "_kit",
              aspect,
            }),
          );
          await page.setViewport({ width: frame.w / 2, height: frame.h / 2 });
          await page.goto(pathToFileURL(file).href);
          await page.evaluate(() => document.fonts.ready.then(() => true));
          await page.evaluate(
            (t) =>
              (
                window as unknown as { PREVIEW: { seek(v: number): void } }
              ).PREVIEW.seek(t),
            timing.dur * 0.7,
          );
          const pic = await page.screenshot();
          tiles.push({
            input: await sharp(pic)
              .resize(352, 260, { fit: "contain", background: "#17212a" })
              .png()
              .toBuffer(),
            left: col * 356,
            top: row * 264,
          });
        }
      }
      if (page)
        await sharp({
          create: {
            width: pack.aspects.length * 356,
            height: 792,
            channels: 3,
            background: "#17212a",
          },
        })
          .composite(tiles)
          .jpeg({ quality: 86 })
          .toFile(path.join(root, pack.sheet));
      else if (!args.includes("--write")) {
        const meta = await sharp(path.join(root, pack.sheet)).metadata();
        assert.equal(meta.height, 792);
      }
      console.log(
        pack.id,
        pack.stories.length,
        "stories",
        tiles.length,
        "frames",
      );
    }
  } finally {
    await browser?.close();
    await rm(scratch, { recursive: true, force: true });
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
