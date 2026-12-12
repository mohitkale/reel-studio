// @vitest-environment node
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { expect, it, vi } from "vitest";
import pacific from "../../examples/series/storyboards/vector-atlas.json";
import { compileSeries } from "@/series/compile";
import { draftTimeline } from "@/series/draft";
import { writeSeriesProject } from "@/series/project";
import { resolveSeriesSlots } from "./series-media-slots";

const digest = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const png = (background: string) =>
  sharp({
    create: { width: 96, height: 64, channels: 3, background },
  })
    .png()
    .toBuffer();

const file = "media/private-sketch.png";
const scene = pacific.scenes[0]!;
const map = scene.staging.compose.elements[0]!.map;
function episode(bytes: Buffer, fields: object = {}, frame: object = {}) {
  const raster = {
    file,
    sha256: digest(bytes),
    projection: map.projection,
    extent: [165, -30, -150, 0],
    credit: "Studio cartography workshop",
    rights: "Synthetic local test image",
    kind: "synthetic",
    ...fields,
  };
  return compileSeries({
    ...pacific,
    scenes: [
      {
        ...scene,
        staging: { key: "pacific", map: { ...map, ...frame, raster } },
      },
    ],
  }).episode;
}

it("copies the verified Pacific image and credit without disclosing its original path", async ({
  onTestFinished,
}) => {
  const root = await mkdtemp(path.join(tmpdir(), "geo-copy-"));
  onTestFinished(() => rm(root, { recursive: true, force: true }));
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
    throw new Error("Offline");
  });
  onTestFinished(() => {
    fetch.mockRestore();
  });
  await mkdir(path.join(root, "media"));
  const bytes = await png("#5fbdc7");
  await writeFile(path.join(root, file), bytes);
  const input = episode(bytes);
  const result = resolveSeriesSlots(input, root);
  const sha256 = digest(bytes);
  const pinned = `slots/${sha256}.png`;
  expect(result.files.get(pinned)).toEqual(bytes);
  expect(result.credits).toMatchObject([
    {
      slot: "geo-raster",
      source: "local-raster",
      file: pinned,
      sha256,
      fallback: false,
      credit: "Studio cartography workshop",
      license: "Synthetic local test image",
    },
  ]);
  expect(result.episode.scenes[0]?.compose?.elements[0]).toMatchObject({
    map: { raster: { file: pinned, sha256 } },
  });
  const dir = path.join(root, "project");
  writeSeriesProject({
    episode: input,
    episodeDir: root,
    dir,
    timeline: draftTimeline(input),
  });
  const media = path.join(dir, "assets/media");
  expect(await readFile(path.join(media, pinned))).toEqual(bytes);
  const credits = await readFile(path.join(media, "credits.json"), "utf8");
  expect(JSON.parse(credits)).toEqual(result.credits);
  const plan = await readFile(
    path.join(dir, "compositions/s01-pacific.html"),
    "utf8",
  );
  expect(plan).toContain(pinned);
  const saved = await readFile(path.join(media, "episode.json"), "utf8");
  const exported = credits + plan + saved;
  expect(exported).not.toContain("private-sketch");
  expect(exported).not.toContain(root);
  await rm(path.join(root, file));
  const restored = compileSeries(JSON.parse(saved)).episode;
  expect(resolveSeriesSlots(restored, media).credits).toEqual(result.credits);
  const replay = path.join(root, "replay");
  writeSeriesProject({
    episode: restored,
    episodeDir: media,
    dir: replay,
    timeline: draftTimeline(restored),
  });
  expect(await readFile(path.join(replay, "assets/media", pinned))).toEqual(
    bytes,
  );
  expect(fetch).not.toHaveBeenCalled();
});

it("requires relink or chosen vector fallback for changed or absent imagery and recovers the original pin", async ({
  onTestFinished,
}) => {
  const root = await mkdtemp(path.join(tmpdir(), "geo-relink-"));
  onTestFinished(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "media"));
  const bytes = await png("#176f85");
  const original = episode(bytes);
  const optional = episode(bytes, { fallback: "vector" });
  const untouched = structuredClone(optional);
  const target = path.join(root, file);
  await writeFile(target, bytes);
  const valid = resolveSeriesSlots(optional, root);
  expect(valid.files.size).toBe(1);
  await writeFile(target, await png("#247a69"));
  for (const state of ["changed", "removed"]) {
    if (state === "removed") await rm(target);
    expect(() => resolveSeriesSlots(original, root)).toThrow(/relink.*vector/i);
    const fallback = resolveSeriesSlots(optional, root);
    const element = fallback.episode.scenes[0]!.compose!.elements[0]!;
    expect(element).toMatchObject({
      map: { vectorFallback: true, stops: map.stops },
    });
    expect(element).not.toHaveProperty("map.raster");
    expect(fallback.files.size).toBe(0);
    expect(fallback.credits).toEqual([]);
    expect(fallback.vectorFallbacks.join(" ")).toMatch(
      state === "changed" ? /changed/i : /missing/i,
    );
    expect(fallback.vectorFallbacks.join(" ")).not.toContain("private-sketch");
    expect(optional).toEqual(untouched);
  }
  await writeFile(target, bytes);
  expect(resolveSeriesSlots(optional, root)).toEqual(valid);
});

it("blocks forged PNG headers and invalid map coverage even if the digest matches", async ({
  onTestFinished,
}) => {
  const root = await mkdtemp(path.join(tmpdir(), "geo-bounds-"));
  onTestFinished(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "media"));
  const target = path.join(root, file);
  const bytes = await png("#176f85");
  const corrupt = Buffer.from(bytes);
  corrupt[corrupt.length - 1] = corrupt[corrupt.length - 1]! ^ 1;
  const oversized = await sharp(bytes).resize(4097, 4).png().toBuffer();
  for (const bad of [
    Buffer.from("invalid"),
    bytes.subarray(0, 33),
    corrupt,
    oversized,
  ]) {
    await writeFile(target, bad);
    expect(() => resolveSeriesSlots(episode(bad), root)).toThrow(
      /relink.*vector/i,
    );
  }
  await writeFile(target, bytes);
  for (const invalid of [
    { file: "../remote.png" },
    { file: "https://example.invalid/test.png" },
    { file: "slots/" + "a".repeat(64) + ".png" },
    { rights: "" },
    { credit: "" },
    { credit: "file:///private/fixture.png" },
    { rights: "password=synthetic" },
    { projection: "unknown" },
    { sha256: "invalid" },
  ]) {
    expect(() => episode(bytes, invalid)).toThrow(/raster/);
  }
  for (const input of [
    episode(bytes, { extent: [165, -30, -175, 0] }),
    episode(bytes, { projection: "mercator" }),
    episode(bytes, {}, { center: [0, 0] }),
  ])
    expect(() => resolveSeriesSlots(input, root)).toThrow(
      /projection.*coverage.*relink.*vector/i,
    );
});
