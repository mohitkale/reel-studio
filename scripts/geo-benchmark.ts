import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Browser } from "puppeteer";
import atlas from "../examples/series/vector-atlas.json";
import flight from "../examples/series/storyboards/geo-fold.json";
import plain from "../examples/series/storyboards/checksum.json";
import { compileSeries } from "../src/series/compile";
import { draftTimeline } from "../src/series/draft";
import { draftSceneTiming, scenePreviewPage } from "../src/series/preview";
import { seriesKitFile, writeSeriesProject } from "../src/series/project";

const viewport = { width: 960, height: 540 };
const runs = 3,
  framesPerRun = 24;
const base = ["atlas-geometry.js", "geo-map.js"];
const fixtures = [
  { id: "vector-atlas", source: atlas, addons: base },
  {
    id: "geo-fold",
    source: flight,
    addons: [...base, "geo-globe.js", "geo-route.js"].sort(),
  },
  { id: "checksum", source: plain, addons: [] },
];
const isGeo = (file: string) => /^(atlas-geometry|geo-[\w-]+)\.js$/.test(file);

// Measure the real element callbacks separately from scene startup, which
// also includes script parsing, layout, font loading and the first paint.
const probe = `<script>
  const element = window.COMPOSE_ELEMENTS["geo-map"];
  window.mapInitMs = 0;
  for (const name of ["markup", "setup"]) {
    const original = element[name];
    element[name] = function (...args) {
      const start = performance.now();
      const result = original.apply(this, args);
      window.mapInitMs += performance.now() - start;
      return result;
    };
  }
</script>`;

type Preview = Window & {
  PREVIEW: { seek(t: number): void; dur: number };
  mapInitMs?: number;
  ATLAS_REGIONS?: unknown;
  COMPOSE_ERRORS?: unknown[];
};

function percentile(values: number[], p = 0.5) {
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.ceil(sorted.length * p) - 1]!.toFixed(2));
}

async function sample(browser: Browser, file: string, addons: string[]) {
  const page = await browser.newPage();
  try {
    await page.setViewport(viewport);
    await page.setCacheEnabled(false);
    const loaded = new Set<string>();
    const url = pathToFileURL(file);
    const kit = new URL("_kit/", url).href;
    const failures: string[] = [];
    page.on("pageerror", () => failures.push("script error"));
    page.on("requestfailed", (request) =>
      failures.push(
        (request.url().startsWith(kit)
          ? request.url().slice(kit.length)
          : "scene") +
          " " +
          request.failure()?.errorText,
      ),
    );
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const src = req.url();
      if (src.startsWith(kit)) {
        const name = src.slice(kit.length);
        if (isGeo(name)) loaded.add(name);
      } else if (src !== url.href && !src.startsWith("data:")) {
        failures.push("unexpected request");
        return void req.abort();
      }
      void req.continue();
    });
    await page.goto(url.href);
    const ready = await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      const w = window as unknown as Preview;
      return {
        readyMs: performance.now(),
        mapInitMs: w.mapInitMs ?? 0,
        atlas: !!w.ATLAS_REGIONS,
        map: !!document.querySelector("[data-stop]"),
        globe: !!document.querySelector("[data-globe]"),
      };
    });
    assert.deepEqual(
      [...loaded].sort(),
      addons,
      "Unexpected map scripts requested",
    );
    assert.equal(ready.atlas, !!addons.length);
    assert.equal(ready.map, !!addons.length);
    assert.equal(ready.globe, addons.includes("geo-globe.js"));
    if (addons.length) assert.ok(ready.mapInitMs > 0);

    const cdp = await page.createCDPSession();
    await cdp.send("HeapProfiler.collectGarbage");
    const { usedSize } = await cdp.send("Runtime.getHeapUsage");
    const retainedHeapMiB = usedSize / 2 ** 20;
    // Seek at equally spaced absolute times. Each subsequent animation frame
    // gives the compositor a paint opportunity and includes the refresh wait.
    const frames = await page.evaluate(async (count) => {
      const w = window as unknown as Preview;
      const timings = [];
      await new Promise(requestAnimationFrame);
      for (let i = 0; i < count; i++) {
        const start = performance.now();
        w.PREVIEW.seek((w.PREVIEW.dur * (i + 0.5)) / count);
        const seek = performance.now() - start;
        await new Promise(requestAnimationFrame);
        timings.push({ seek, seekPaint: performance.now() - start });
      }
      if (w.COMPOSE_ERRORS?.length)
        throw Error("Failed to render benchmark scene");
      return timings;
    }, framesPerRun);
    let replaySha256: string | undefined;
    if (!addons.length) {
      const hash = async (fraction: number) => {
        await page.evaluate((f) => {
          const p = (window as unknown as Preview).PREVIEW;
          p.seek(p.dur * f);
        }, fraction);
        return createHash("sha256")
          .update(await page.screenshot())
          .digest("hex");
      };
      // Replay exactly the same forward seek for the non-map control.
      const opening = await hash(0.08);
      replaySha256 = await hash(0.5);
      assert.notEqual(opening, replaySha256, "Non-map frame was frozen");
      assert.equal(await hash(0.08), opening, "Non-map opening changed");
      assert.equal(await hash(0.5), replaySha256, "Non-map replay changed");
    }
    assert.deepEqual(failures, []);
    return { ...ready, retainedHeapMiB, frames, replaySha256 };
  } finally {
    await page.close();
  }
}

/** Compare browser-side work only. Compilation and video encoding are outside the timer. */
export async function benchmarkGeo(browser: Browser, dir: string) {
  const results = [];
  for (const { id, source, addons } of fixtures) {
    const { episode } = compileSeries(source);
    const scene = episode.scenes[0]!;
    assert.equal(scene.id, "s01");
    const work = path.join(dir, id);
    writeSeriesProject({
      episode,
      dir: work,
      episodeDir: path.resolve("examples/series"),
      timeline: draftTimeline(episode),
      aspect: "16:9",
    });
    assert.deepEqual(
      (await readdir(path.join(work, "_kit"))).filter(isGeo).sort(),
      addons,
      "Unexpected map scripts packaged",
    );
    const page = scenePreviewPage({
      episode,
      sceneId: scene.id,
      timing: draftSceneTiming(scene),
      kit: "_kit",
      aspect: "16:9",
    });
    // Preview-only error handling is deliberately absent from export kits.
    const guard = seriesKitFile("guard.js");
    assert.ok(guard);
    await writeFile(path.join(work, "_kit", "guard.js"), guard.body);
    const file = path.join(work, "benchmark.html");
    await writeFile(
      file,
      addons.length ? page.replace("</head>", probe + "</head>") : page,
    );
    const samples = [];
    for (let i = 0; i < runs; i++)
      samples.push(await sample(browser, file, addons));
    const frames = samples.flatMap((s) => s.frames);
    const paint = frames.map((f) => f.seekPaint);
    const replaySha256 = samples[0]!.replaySha256;
    if (replaySha256)
      assert.ok(
        samples.every((s) => s.replaySha256 === replaySha256),
        "Non-map frame changed between runs",
      );
    results.push({
      id,
      scene: scene.id,
      addons,
      mapInitMs: percentile(samples.map((s) => s.mapInitMs)),
      readyMs: percentile(samples.map((s) => s.readyMs)),
      retainedHeapMiB: percentile(samples.map((s) => s.retainedHeapMiB)),
      seekMs: percentile(frames.map((f) => f.seek)),
      seekPaintMs: percentile(paint),
      p95SeekPaintMs: percentile(paint, 0.95),
      ...(replaySha256 ? { replaySha256 } : {}),
    });
  }
  return { viewport, runs, framesPerRun, results };
}
