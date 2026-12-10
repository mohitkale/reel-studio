// Regenerate bundled raster art from tracked Reel Studio icon paths and scene backdrops.
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import sharp from "sharp";
import puppeteer from "puppeteer";
import { episodeSchema } from "../src/series/schema";
import { draftTimeline } from "../src/series/draft";
import { draftSceneTiming, scenePreviewPage } from "../src/series/preview";
import { writeSeriesProject } from "../src/series/project";
import { SERIES_ASPECTS } from "../src/series/aspect";
const output = "public/series-art";
const icons = "src/series/compose/elements/01-helpers.js";
const props: Record<string, string[]> = {
  bank: ["finance", "branch"],
  safe: ["bank", "vault"],
  key: ["unlock"],
  lock: ["secure"],
  mail: ["letter"],
  bell: ["sound"],
  shirt: ["clothing"],
  bike: ["cycle"],
  ticket: ["entry"],
  faucet: ["water"],
  jar: ["container"],
  camera: ["photo"],
  suitcase: ["travel"],
  film: ["movie"],
  trophy: ["winner"],
  gift: ["present"],
  flag: ["marker"],
  bulb: ["light"],
  calendar: ["date"],
  clipboard: ["notes"],
  globe: ["world"],
  rocket: ["space"],
};
const sets: Record<string, string[]> = {
  office: ["bank", "workplace"],
  "coffee-shop": ["cafe"],
  "server-room": ["computing"],
  street: ["city"],
  stage: ["performance"],
  paper: ["texture"],
  mesh: ["gradient"],
  studio: ["lighting"],
};
async function main() {
  const manifest: Array<Record<string, unknown>> = [];
  await mkdir(output, { recursive: true });
  const source = await readFile(icons, "utf8");
  async function add(
    id: string,
    name: string,
    role: string,
    style: string,
    tags: string[],
    sourceFile: string,
    pixels: Buffer,
  ) {
    const file = id + ".png";
    await writeFile(path.join(output, file), pixels);
    manifest.push({
      id,
      name,
      role,
      style,
      tags,
      aspects: SERIES_ASPECTS,
      file,
      preview: "/series-art/" + file,
      sha256: createHash("sha256").update(pixels).digest("hex"),
      source: sourceFile,
      license: "MIT",
      attribution: "Mohit Kale · Reel Studio",
      version: 1,
    });
  }
  for (const [name, tags] of Object.entries(props)) {
    const body = source.match(
      new RegExp("^    " + name + ": `([^`]+)`,", "m"),
    )?.[1];
    if (!body) throw Error("Missing icon source for " + name);
    const svg =
      '<svg viewBox="-3 -3 30 30" width="256" height="256" xmlns="http://www.w3.org/2000/svg" fill="none" color="#579dcf" stroke="#579dcf" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      body +
      "</svg>";
    await add(
      "prop-" + name,
      name,
      "prop",
      "outline",
      tags,
      icons,
      await sharp(Buffer.from(svg)).png().toBuffer(),
    );
  }
  const dir = await mkdtemp(path.join(tmpdir(), "series-art-"));
  const browser = await puppeteer.launch({
    args: ["--no-sandbox", "--allow-file-access-from-files"],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 960, height: 540 });
    const episode = episodeSchema.parse({
      version: 1,
      kind: "series-episode",
      series: "glimpse",
      episode: { mark: "Art collection" },
      scenes: Object.keys(sets).map((name, i) => ({
        id: "s" + String(i + 1).padStart(2, "0"),
        slug: name,
        format: "compose",
        hold: 3,
        lines: [],
        compose: { set: { type: name }, elements: [] },
      })),
    });
    writeSeriesProject({
      dir,
      episode,
      episodeDir: dir,
      timeline: draftTimeline(episode),
    });
    for (const scene of episode.scenes) {
      const name = scene.slug;
      const role = ["paper", "mesh", "studio"].includes(name)
        ? "treatment"
        : "background";
      const file = path.join(dir, scene.id + ".html");
      await writeFile(
        file,
        scenePreviewPage({
          episode,
          sceneId: scene.id,
          timing: draftSceneTiming(scene),
          kit: "_kit",
        }),
      );
      await page.goto(pathToFileURL(file).href);
      await page.evaluate(() => {
        (
          window as unknown as { PREVIEW: { seek(t: number): void } }
        ).PREVIEW.seek(1.5);
      });
      const pixels = Buffer.from(await page.screenshot({ type: "png" }));
      await add(
        role + "-" + name,
        name.replaceAll("-", " "),
        role,
        role === "background" ? "illustrated" : name,
        sets[name]!,
        "src/series/compose/" +
          (role === "background" ? "stickman.js" : "sets.js"),
        pixels,
      );
    }
  } finally {
    await browser.close();
    await rm(dir, { force: true, recursive: true });
  }
  await writeFile(
    path.join(output, "index.json"),
    JSON.stringify({ version: 1, assets: manifest }, null, 2) + "\n",
  );
  console.log(manifest.length + " graphics written");
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
