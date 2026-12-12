import { withSourceCards } from "../src/series/evidence";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Page } from "puppeteer";
import sharp from "sharp";
import { SERIES_FRAMES, type SeriesAspect } from "../src/series/aspect";
import { compileSeries } from "../src/series/compile";
import { draftSceneTiming, scenePreviewPage } from "../src/series/preview";
import { draftTimeline } from "../src/series/draft";
import { writeSeriesProject, seriesKitFile } from "../src/series/project";
import { checkGeoSeeks } from "./geo-seek";

// Use the real bundled stories. A row samples one moment per aspect.
// The three columns are portrait, square and landscape, respectively.
const cases: [string, string, number, number[], boolean?][] = [
  ["flight", "geo-fold", 0, [0.65, 1.28, 3.9]],
  ["seam", "geo-fold", 1, [1.25, 2.2, 4.2]],
  ["still", "geo-fold", 0, [0.67, 1.75, 4.1], true],
  ["density", "geo-crowd", 0, [2, 7, 12]],
  ["weather", "geo-weather", 0, [3, 9, 14.6]],
  ["survey", "geo-bridge", 0, [2, 7, 12]],
  ["legacy", "vector-atlas", 0, [1, 2.1, 3.4]],
  ["crowded", "vector-atlas", 0, [0.8, 1.9, 3.4]],
  ["flow", "weather-flow", 1, [1.1, 3.25, 6]],
  ["labels", "geo-night-mail", 0, [2.1, 4.5, 7.5]],
];

async function load(page: Page, file: string, aspect: SeriesAspect) {
  const { w, h } = SERIES_FRAMES[aspect];
  await page.setViewport({ width: w, height: h });
  await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready.then(() => true));
}
function composition(dir: string, id: string, slug: string) {
  // Mount the exported scene inside the real project and seek the paused
  // scene and root timelines together. The MP4 check covers the producer.
  const index = readFileSync(path.join(dir, "index.html"), "utf8");
  const body = readFileSync(
    path.join(dir, "compositions", id + "-" + slug + ".html"),
    "utf8",
  );
  assert(
    index.includes('id="fx"') &&
      body.includes("<template>") &&
      body.includes("</template>"),
  );
  const file = path.join(dir, "check.html");
  const template = body.slice(
    body.indexOf("<template>") + 10,
    body.lastIndexOf("</template>"),
  );
  writeFileSync(
    file,
    index.replace(
      '<div id="fx"',
      () =>
        "<script>window.__timelines={}</script>" + template + '<div id="fx"',
    ),
  );
  return file;
}

export async function runGeoVisual(
  out: string,
  only?: string[],
  video?: string,
) {
  mkdirSync(out, { recursive: true });
  const puppeteer = (await import("puppeteer")).default;
  const browser = await puppeteer.launch({
    executablePath:
      process.env.REEL_VERIFY_CHROME || (await puppeteer.executablePath()),
    args: [
      "--disable-gpu",
      "--allow-file-access-from-files",
      "--disable-background-networking",
    ],
  });
  try {
    if (video) {
      const { compareGeoDraft } = await import("./geo-decoded");
      console.log(
        JSON.stringify(await compareGeoDraft(browser, out, video), null, 2),
      );
      return 0;
    }
    const selected = cases.filter(([key]) => !only || only.includes(key));
    assert(
      selected.length || only?.includes("benchmark"),
      "Choose a Geo case from " + cases.map(([name]) => name).join(", "),
    );
    const pages = await Promise.all([browser.newPage(), browser.newPage()]);
    const errors: string[] = [];
    for (const page of pages) {
      page.on("pageerror", (err) => errors.push(String(err)));
      page.on("request", (r) => {
        if (/^https?:/.test(r.url()))
          errors.push("Network requested by local map");
      });
      await page.setOfflineMode(true);
    }
    const [preview, project] = pages;
    const width = 448,
      height = 448;
    const tiles: { input: Buffer; left: number; top: number }[] = [];
    const work = mkdtempSync(path.join(out, "run-"));
    for (const [key, story, index, times, reducedMotion] of selected) {
      const source = JSON.parse(
        readFileSync(
          path.join(
            "examples/series",
            key === "flow" ? "geo" : "storyboards",
            story + ".json",
          ),
          "utf8",
        ),
      ) as unknown;
      for (const aspect of ["9:16", "1:1", "16:9"] as const) {
        const { episode } = compileSeries(source);
        episode.episode.aspect = aspect;
        const scene = episode.scenes[index]!;
        const map = scene.compose!.elements[0]!;
        if (
          reducedMotion &&
          map.type === "recipe" &&
          map.recipe === "vector-map"
        )
          map.map.reducedMotion = true;
        if (
          key === "crowded" &&
          map.type === "recipe" &&
          map.recipe === "vector-map"
        ) {
          map.map.labels = "full";
          map.map.title = "Eight fictional stops near Suva";
          map.map.stops = [
            "Post office by the old harbour",
            "Tide gauge at the southern pier",
            "Open market",
            "Ferry terminal",
            "Observation deck",
            "Sailing club",
            "Library",
            "Night landing",
          ].map((label, i) => ({
            label,
            point: [178.4 + i * 0.02, -18.13 + i * 0.02],
          }));
        }
        const dir = path.join(work, key + "-" + aspect.replace(":", "x"));
        const timeline = draftTimeline(episode);
        if (key === "flight" && aspect === "9:16")
          writeFileSync(
            path.join(out, "timeline.json"),
            JSON.stringify(timeline),
          );
        writeSeriesProject({
          dir,
          episodeDir: path.resolve("examples/series"),
          episode,
          aspect,
          timeline,
        });
        writeFileSync(
          path.join(dir, "_kit", "guard.js"),
          seriesKitFile("guard.js")!.body,
        );
        const file = path.join(dir, "preview.html");
        writeFileSync(
          file,
          scenePreviewPage({
            episode: withSourceCards(episode),
            sceneId: scene.id,
            timing: draftSceneTiming(scene),
            kit: "_kit",
            aspect,
          }),
        );
        await Promise.all([
          load(preview, file, aspect),
          load(project, composition(dir, scene.id, scene.slug), aspect),
        ]);
        console.log(key, aspect, times.join(", "));
        await checkGeoSeeks(preview, project, scene.id, times, async (t) => {
          const png = await preview.screenshot({
            type: "png",
            path: path.join(dir, String(t) + ".png") as `${string}.png`,
          });
          if (t !== times[key === "flight" ? 0 : 1]) return;
          tiles.push({
            input: await sharp(png)
              .resize(width, height, { fit: "contain", background: "#0b1320" })
              .png()
              .toBuffer(),
            left: (tiles.length % 3) * width,
            top: Math.floor(tiles.length / 3) * height,
          });
        });
        assert.deepEqual(errors, []);
      }
    }
    if (tiles.length)
      await sharp({
        create: {
          width: 3 * width,
          height: selected.length * height,
          channels: 3,
          background: "#0b1320",
        },
      })
        .composite(tiles)
        .jpeg({ quality: 93 })
        .toFile(path.join(out, "preview.jpg"));
    await Promise.all(pages.map((p) => p.close()));
    if (!only || only.includes("benchmark")) {
      const { benchmarkGeo } = await import("./geo-benchmark");
      console.log(JSON.stringify(await benchmarkGeo(browser, out), null, 2));
    }
    return 0;
  } finally {
    await browser.close();
  }
}
