import { withSourceCards } from "../src/series/evidence";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempDisposableSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Browser } from "puppeteer";
import sharp from "sharp";
import { z } from "zod";
import fold from "../examples/series/geo-fold.json";
import { draftTimeline } from "../src/series/draft";
import { draftSceneTiming, scenePreviewPage } from "../src/series/preview";
import { seriesKitFile, writeSeriesProject } from "../src/series/project";
import { episodeSchema } from "../src/series/schema";
import { diffTile } from "../src/series/visual-diff";

// Absolute zero-based frame indices in the 30 fps, word-timed geo-fold cut.
const moments = [
  [18, "Globe"],
  [26, "Handoff"],
  [57, "Route fit"],
  [116, "Pago Pago"],
  [177, "First leg"],
  [189, "180° meridian"],
  [219, "Second leg"],
  [285, "Arrival"],
] as const;
const fps = 30;
const tile = { width: 360, height: 640, channels: 3 as const };
const limits = { mae: 5, delta: 48, ratio: 0.02 };
type Sample = {
  frame: number;
  scene: string;
  seconds: number;
  mae: number;
  changed: number;
};
type Pair = Sample & { label: string; preview: Buffer; decoded: Buffer };

function decode(video: string, total: number) {
  const {
    streams: [stream],
  } = z
    .object({
      streams: z.tuple([
        z.object({
          width: z.literal(1080),
          height: z.literal(1920),
          avg_frame_rate: z.literal("30/1"),
          nb_frames: z.coerce.number().int().positive(),
        }),
      ]),
    })
    .parse(
      JSON.parse(
        execFileSync(
          "ffprobe",
          [
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=width,height,avg_frame_rate,nb_frames",
            "-of",
            "json",
            video,
          ],
          { encoding: "utf8", timeout: 30_000 },
        ),
      ),
    );
  // The project pads the timeline by 50 ms. Permit rounding at either end.
  assert(
    Math.abs(stream.nb_frames / fps - total) < 0.12,
    "Unexpected draft duration",
  );
  const bytes = stream.width * stream.height * 3;
  const output = execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-nostdin",
      "-i",
      video,
      "-map",
      "0:v:0",
      "-vf",
      "select=" + moments.map(([n]) => "eq(n\\," + n + ")").join("+"),
      "-fps_mode",
      "passthrough",
      "-frames:v",
      String(moments.length),
      "-pix_fmt",
      "rgb24",
      "-f",
      "rawvideo",
      "pipe:1",
    ],
    { maxBuffer: bytes * (moments.length + 1), timeout: 60_000 },
  );
  assert.equal(
    output.length,
    bytes * moments.length,
    "Incomplete decoded frame set",
  );
  return {
    width: stream.width,
    height: stream.height,
    frames: stream.nb_frames,
    fps,
    image: (i: number) =>
      sharp(output.subarray(i * bytes, (i + 1) * bytes), {
        raw: { width: stream.width, height: stream.height, channels: 3 },
      }),
  };
}

// Compare both inputs after the same 3:1 reduction. This suppresses grain and
// chroma subsampling while preserving the position of type, pins and land.
const pixels = (image: ReturnType<typeof sharp>) =>
  image.removeAlpha().resize(tile.width, tile.height).raw().toBuffer();

async function sheet(dir: string, pairs: Pair[], matched: boolean) {
  const w = matched ? 252 : 360,
    h = (w * 16) / 9,
    gap = 24;
  const cell = matched ? 2 * w + 8 : w;
  const width = 4 * cell + 5 * gap,
    height = 120 + 2 * (h + 82) + gap;
  const layers: Array<{ input: Buffer; left?: number; top?: number }> = [];
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="sans-serif">
    <rect width="100%" height="100%" fill="#0b1626"/>
    <text x="24" y="34" font-size="16" fill="#80e2d3" letter-spacing="3" font-weight="bold">GEO STORIES   /   ${matched ? "PREVIEW AND DECODED MP4" : "DECODED MP4"}</text>
    <text x="24" y="84" fill="white" font-size="40" font-weight="bold">Eastbound to the West</text>
    <text x="${width - gap}" y="36" text-anchor="end" fill="white" font-size="20">1080 × 1920   /   30 fps   /   Draft timing</text>
    <text x="${width - gap}" y="80" text-anchor="end" fill="#adc3d9" font-size="18">${matched ? "Mean absolute RGB error (0–255)   ·   Changed pixels exceed 48 in any channel at 360 × 640" : "Eight frames from the exported video   ·   Time from start"}</text>`,
  ];
  for (const [i, p] of pairs.entries()) {
    const x = gap + (i % 4) * (cell + gap),
      y = 120 + Math.floor(i / 4) * (h + 82);
    const images = matched ? [p.preview, p.decoded] : [p.decoded];
    for (const [j, buffer] of images.entries()) {
      const left = x + j * (w + 8);
      layers.push({
        left,
        top: y + 34,
        input: await sharp(buffer, { raw: tile }).resize(w, h).png().toBuffer(),
      });
      const before = matched && !j;
      svg.push(
        `<text x="${left}" y="${y + 20}" font-size="15" font-weight="bold" letter-spacing="1" fill="${before ? "#80e2d3" : "#ffca84"}">${matched ? (before ? "STUDIO PREVIEW" : "DECODED MP4") : p.label.toUpperCase()}</text>`,
      );
    }
    svg.push(
      `<text x="${x}" y="${y + h + 60}" fill="#edf5ff" font-size="17">${p.seconds.toFixed(3)} s   ·   Frame ${p.frame}</text>`,
    );
    if (matched)
      svg.push(
        `<text x="${x + cell}" y="${y + h + 60}" fill="#adc3d9" text-anchor="end" font-size="17">MAE ${p.mae.toFixed(2)}   ·   ${(100 * p.changed).toFixed(2)}% changed</text>`,
      );
  }
  layers.unshift({ input: Buffer.from(svg.join("") + "</svg>") });
  await sharp({ create: { width, height, channels: 3, background: "#0b1626" } })
    .composite(layers)
    .jpeg({ quality: 94, chromaSubsampling: "4:4:4" })
    .toFile(path.join(dir, matched ? "matched.jpg" : "decoded.jpg"));
}

export async function compareGeoDraft(
  browser: Browser,
  dir: string,
  video: string,
) {
  const episode = episodeSchema.parse(fold);
  const timeline = draftTimeline(episode);
  const { image, ...stats } = decode(path.resolve(video), timeline.total);
  const pairs: Pair[] = [];
  const work = mkdtempDisposableSync(path.join(dir, "geo-preview-"));
  const page = await browser.newPage();
  try {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push("Unexpected network request");
    });
    await page.setOfflineMode(true);
    await page.setViewport({
      width: stats.width,
      height: stats.height,
      deviceScaleFactor: 1,
    });
    writeSeriesProject({
      dir: work.path,
      episodeDir: path.resolve("examples/series"),
      episode,
      timeline,
    });
    writeFileSync(
      path.join(work.path, "_kit", "guard.js"),
      seriesKitFile("guard.js")!.body,
    );
    for (const [i, [frame, label]] of moments.entries()) {
      const seconds = frame / fps;
      const slot = timeline.scenes.find(
        (s) => s.start <= seconds && seconds < s.start + s.dur,
      )!;
      if (pairs.at(-1)?.scene !== slot.id) {
        const scene = episode.scenes.find((s) => s.id === slot.id)!;
        const file = path.join(work.path, slot.id + ".html");
        writeFileSync(
          file,
          scenePreviewPage({
            episode: withSourceCards(episode),
            sceneId: slot.id,
            timing: draftSceneTiming(scene),
            kit: "_kit",
          }),
        );
        await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready.then(() => true));
      }
      await page.evaluate(async (t) => {
        const win = window as Window & {
          PREVIEW?: { seek(t: number): void };
          COMPOSE_ERRORS?: unknown[];
        };
        if (!win.PREVIEW) throw Error("Missing preview player");
        win.PREVIEW.seek(t);
        await new Promise((resolve) => requestAnimationFrame(resolve));
        if (
          win.COMPOSE_ERRORS?.length ||
          !document.querySelector('svg[aria-label="Offline atlas"]')
        )
          throw Error("Missing atlas or invalid scene");
      }, seconds - slot.start);
      const preview = await pixels(
        sharp(await page.screenshot({ type: "png" })),
      );
      const decoded = await pixels(image(i));
      const { changed } = diffTile(preview, decoded, 3, limits);
      const mae =
        decoded.reduce((total, v, k) => total + Math.abs(v - preview[k]!), 0) /
        decoded.length;
      pairs.push({
        frame,
        seconds,
        scene: slot.id,
        label,
        preview,
        decoded,
        mae,
        changed,
      });
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
    work.remove();
  }
  await sheet(dir, pairs, false);
  await sheet(dir, pairs, true);
  const samples = pairs.map(({ frame, scene, seconds, mae, changed }) => ({
    frame,
    scene,
    seconds,
    mae,
    changed,
  }));
  console.table(samples);
  for (const p of samples)
    assert(
      p.mae <= limits.mae && p.changed <= limits.ratio,
      `Frame ${p.frame} differs from preview. Inspect matched.jpg`,
    );
  return { ...stats, samples };
}
