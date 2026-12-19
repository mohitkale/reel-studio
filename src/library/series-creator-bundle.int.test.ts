import { afterEach, beforeEach, expect, it } from "vitest";
import sharp from "sharp";
import { portraitCover } from "@/series/portrait-cover";
import { writeCoverCrop } from "./series-platform-export";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtemp,
  rm,
  mkdir,
  readdir,
  readFile,
  rename,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import fixture from "../../examples/series/voices/local-english.json";
import ink from "../../examples/series/geo/ink-channel.json";
import geo from "../../examples/series/storyboards/geo-story.json";
import weather from "../../examples/series/storyboards/geo-weather.json";
import portrait from "../../examples/series/storyboards/portrait-star-index.json";
import { compileSeries } from "@/series/compile";
import { promoExamples } from "@/series/promo-examples";
import { episodeRevision } from "./series-episodes";
import { episodeSchema } from "@/series/schema";
import { draftTimeline } from "@/series/draft";
import { parseCaptions } from "@/lib/captions";
import {
  verifyCreatorBundle,
  writeCreatorBundle,
} from "./series-creator-bundle";
let root: string;
const ep = episodeSchema.parse(fixture),
  timeline = draftTimeline(ep);
const snapshot = {
  episode: ep,
  input: fixture,
  platform: null,
  quality: "check",
  timeline,
  credits: [],
  cover: false,
};
beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "reel-creator-test-"));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});
function fixtureVideo(seconds: number) {
  const video = path.join(root, "source.mp4");
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "color=c=orange:s=64x96:r=10",
    "-t",
    String(seconds),
    "-c:v",
    "libx264",
    video,
  ]);
  return video;
}
it("ships the same primary YouTube frame as Render and keeps alternative artwork", async () => {
  const video = fixtureVideo(timeline.total);
  const thumb = await sharp({ create: { width: 1280, height: 720, channels: 3, background: "#0a2047" } }).jpeg().toBuffer();
  await writeFile(path.join(root, "source.youtube.thumb.jpg"), thumb);
  await writeCreatorBundle(root, "landscape", video, {
    ...snapshot, episode: { ...ep, episode: { ...ep.episode, aspect: "16:9" } }, platform: "youtube",
  });
  const folder = path.join(root, "landscape");
  expect((await readFile(path.join(folder, "youtube.thumb.jpg"))).equals(thumb)).toBe(true);
  expect((await readFile(path.join(folder, "youtube.alternative.jpg"))).equals(thumb)).toBe(false);
});

it("packages the saved portrait cover and grid crop without sampling transitions", async () => {
  const video = fixtureVideo(1);
  const title = portraitCover("Tabs <tips> & shortcuts");
  expect(title).toContain("&lt;tips&gt;");
  const cover = path.join(root, "source.thumbnail.jpg");
  await sharp(Buffer.from(title)).jpeg().toFile(cover);
  const episode = { ...ep, episode: { ...ep.episode, aspect: "9:16" } };
  await writeCreatorBundle(root, "portrait", video, {
    ...snapshot, episode, platform: "reels",
  });
  for (const [name, h] of [["cover", 1920], ["grid", 1440]] as const) {
    const direct = path.join(root, name + ".jpg");
    await writeCoverCrop(cover, { w: 1080, h }, direct);
    const bundled = await readFile(path.join(root, "portrait", "reels." + name + ".jpg"));
    expect(bundled.equals(await readFile(direct))).toBe(true);
    expect((await sharp(bundled).stats()).channels[0]!.max).toBeGreaterThan(200);
  }
});
it("delivers a replayable generated promo with credits and subtitles", async () => {
  const input = promoExamples.solution,
    episode = compileSeries(input).episode,
    timing = draftTimeline(episode);
  const video = fixtureVideo(timing.total);
  await writeCreatorBundle(root, "promo", video, {
    ...snapshot,
    community: {
      id: "studio/daybreak",
      version: "1.0.0",
      sha256: "a".repeat(64),
      entry: "tray",
      credit: "Studio contributors",
      license: "MIT",
      requires: [],
    },
    input,
    episode,
    timeline: timing,
  });
  const dir = path.join(root, "promo");
  expect(
    JSON.parse(await readFile(path.join(dir, "credits.json"), "utf8")).community
      .credit,
  ).toBe("Studio contributors");
  expect((await verifyCreatorBundle(dir)).files).toEqual(
    expect.arrayContaining([
      "promo-inputs.json",
      "input.json",
      "captions.srt",
      "captions.vtt",
      "episode.mp4",
    ]),
  );
  expect(
    JSON.parse(await readFile(path.join(dir, "promo-inputs.json"), "utf8")),
  ).toMatchObject({ required: [], credit: input.pack.promo.credit });
  expect(
    compileSeries(
      JSON.parse(await readFile(path.join(dir, "input.json"), "utf8")),
    ).episode,
  ).toEqual(episode);
});
it("freezes captions to the spoken time, verifies imports, and reuses the committed folder", async () => {
  const video = fixtureVideo(timeline.total);
  const result = await writeCreatorBundle(root, "approved", video, snapshot);
  const dir = path.join(root, "approved");
  expect((await verifyCreatorBundle(dir)).episode).toEqual(ep);
  expect(result).not.toHaveProperty("snapshotHash");
  expect(result.files).not.toContain("bibliography.json");
  expect(await writeCreatorBundle(root, "approved", video, snapshot)).toEqual(
    result,
  );
  for (const ext of ["srt", "vtt"]) {
    const cues = parseCaptions(
      await readFile(path.join(dir, "captions." + ext), "utf8"),
      1000,
    );
    expect(cues.map((c) => [c.startFrame, c.endFrame, c.text])).toEqual(
      timeline.scenes.flatMap((s) =>
        s.lines.map((l) => [
          Math.round(l.start * 1000),
          Math.round(l.end * 1000),
          l.text,
        ]),
      ),
    );
  }
  await writeFile(path.join(dir, "title.txt"), "creator edit");
  await expect(
    writeCreatorBundle(root, "approved", video, snapshot),
  ).rejects.toThrow(/checksum/i);
  expect(await readFile(path.join(dir, "title.txt"), "utf8")).toBe(
    "creator edit",
  );
});
it("carries dated citations and portable map references without exporting private source text", async () => {
  const localText = "Synthetic private field note for a review exercise.";
  const file = "media/client-sketch.png";
  const sha256 = "c".repeat(64);
  const map = geo.scenes[0]!.staging.map;
  const source = {
    ...ink.pack.evidence.sources[0]!,
    publishedAt: "2026-01-04",
    sha256,
    excerpts: [
      { id: "route", text: localText },
      ...ink.pack.evidence.sources[0]!.excerpts,
    ],
  };
  const board = {
    ...ink,
    pack: {
      ...ink.pack,
      evidence: {
        ...ink.pack.evidence,
        sources: [source],
        reviewedClaims: ["link"],
        claims: [
          {
            id: "link",
            text: localText,
            references: [{ sourceId: "Ink", excerptId: "route" }],
          },
        ],
      },
    },
    scenes: [
      ink.scenes[0],
      {
        ...geo.scenes[0],
        staging: {
          key: "trip",
          evidence: { kind: "evidence", claims: ["link"] },
          map: {
            ...map,
            raster: {
              file,
              sha256,
              kind: "synthetic",
              projection: map.projection,
              extent: [-180, -90, 180, 90],
              credit: "Workshop",
              rights: "Synthetic image",
            },
            sources: [
              {
                layer: "route",
                sourceId: "Ink",
                kind: "measured",
                revision: source.revision,
                sha256,
              },
            ],
          },
        },
      },
    ],
  };
  const { episode } = compileSeries(board);
  const raw = {
    ...snapshot,
    episode,
    input: board,
    timeline: draftTimeline(episode),
    credits: [
      {
        scene: "trip",
        slot: "geo-raster",
        source: file,
        sha256,
        credit: "Workshop",
        license: "Synthetic image",
        fallback: false,
      },
    ],
  };
  const before = structuredClone(raw);
  const video = fixtureVideo(raw.timeline.total);
  const result = await writeCreatorBundle(root, "map", video, raw);
  const folder = path.join(root, "map");
  const checked = await verifyCreatorBundle(folder);
  expect(checked.manifest.originalEpisodeHash).toBe(episodeRevision(episode));
  expect(checked.manifest.snapshotHash).toBe(episodeRevision(raw));
  expect(result.manifestHash).toBe(episodeRevision(checked.manifest));
  expect(checked.manifest.episodeHash).not.toBe(
    checked.manifest.originalEpisodeHash,
  );
  expect(checked.episode.evidence).toMatchObject({
    strict: false,
    reviewedClaims: [],
  });
  expect(checked.episode.evidence!.sources[0]!.excerpts[0]!.text).toMatch(
    /^Original excerpt withheld · SHA-256 [a-f0-9]{64}$/,
  );
  expect(checked.manifest.replacements.join(" ")).toContain(
    "Restore the original source text",
  );
  for (const f of checked.files.filter((f) => !/\.(jpg|mp4)$/.test(f))) {
    const text = await readFile(path.join(folder, f), "utf8");
    expect(text).not.toContain("client-sketch");
    for (const item of source.excerpts) expect(text).not.toContain(item.text);
  }
  const input = JSON.parse(
    await readFile(path.join(folder, "input.json"), "utf8"),
  );
  expect(compileSeries(input).episode).toEqual(checked.episode);
  const credits = JSON.parse(
    await readFile(path.join(folder, "credits.json"), "utf8"),
  );
  expect(credits.media[0].source).toBe("local-raster");
  await expect(
    writeCreatorBundle(root, "private-credit", video, {
      ...raw,
      credits: [
        { ...raw.credits[0], credit: "Workshop (media/client-sketch.png)" },
      ],
    }),
  ).rejects.toThrow(/personal file path/);
  expect(
    JSON.parse(await readFile(path.join(folder, "bibliography.json"), "utf8")),
  ).toEqual(credits.sources);
  expect(credits.sources.issues).toEqual([]);
  const review = JSON.parse(
    await readFile(path.join(folder, "review.json"), "utf8"),
  );
  expect(review.findings).not.toContainEqual(
    expect.objectContaining({ rule: "source-gap" }),
  );
  expect(credits.sources.historyCredits[0]).toMatchObject({
    year: 1810,
    sourceId: "Ink",
    excerptId: "Seal",
    author: source.author,
    revision: source.revision,
    attribution: source.attribution,
    rights: source.rights,
    date: source.publishedAt,
    sha256,
  });
  expect(credits.sources.historyCredits[0]).not.toHaveProperty("excerpt");
  expect(credits.sources.bibliography[0]).not.toHaveProperty("excerpt");
  expect(credits.sources.mapCredits).toContainEqual(
    expect.objectContaining({
      layer: "route",
      scene: "trip",
      sourceId: "Ink",
      sha256,
      rights: source.rights,
    }),
  );
  expect(raw).toEqual(before);
  expect(await writeCreatorBundle(root, "map", video, raw)).toEqual(result);
  await writeFile(
    path.join(folder, "manifest.json"),
    JSON.stringify({
      ...checked.manifest,
      originalEpisodeHash: "f".repeat(64),
    }),
  );
  await expect(writeCreatorBundle(root, "map", video, raw)).rejects.toThrow(
    /another episode/,
  );
});
it("pins a platform cut and rejects rehashed substitutions without overwriting the saved files", async () => {
  const { episode } = compileSeries(weather);
  const raw = {
    ...snapshot,
    episode,
    input: weather,
    platform: "shorts",
    timeline: draftTimeline(episode),
    extraPin: "render-time detail",
  };
  const video = fixtureVideo(raw.timeline.total);
  const dir = path.join(root, "weather");
  const manifestFile = path.join(dir, "manifest.json");
  const save = () => writeCreatorBundle(root, "weather", video, raw);
  const result = await save();
  expect(result.snapshotHash).toBe(episodeRevision(raw));
  const { manifest } = await verifyCreatorBundle(dir);
  const source = weather.pack.evidence.sources[0]!;
  const text = await readFile(path.join(dir, "bibliography.json"), "utf8");
  expect(text).not.toMatch(/"rows"|"value"|"excerpts"|"file"/);
  expect(JSON.parse(text)).toMatchObject({
    datasets: [
      {
        scene: "geo-weather",
        sourceId: source.id,
        revision: source.revision,
        sha256: source.sha256,
        unit: weather.scenes[0]!.staging.map.data.unit,
        dates: ["2026-01-01", "2026-01-02", "2026-01-03"],
      },
    ],
    mapCredits: expect.arrayContaining([
      expect.objectContaining({
        layer: "basemap",
        revision: "5.1.2",
        sha256: expect.stringMatching(/^[a-f0-9]{64}$/),
        placesSha256: expect.stringMatching(/^[a-f0-9]{64}$/),
      }),
      expect.objectContaining({
        layer: "data",
        sourceId: source.id,
        attribution: source.attribution,
        rights: source.rights,
        sha256: source.sha256,
      }),
    ]),
  });
  await expect(
    writeCreatorBundle(root, "weather", video, { ...raw, extraPin: "new" }),
  ).rejects.toThrow(/another render snapshot/);
  await expect(
    writeCreatorBundle(root, "weather", video, { ...raw, platform: "youtube" }),
  ).rejects.toThrow(/rendered aspect/);
  await expect(
    writeCreatorBundle(root, "weather", video, raw, undefined, {
      quality: "check",
      platform: "reels",
      aspect: "9:16",
    }),
  ).rejects.toThrow(/saved render/);
  for (const key of [
    "credits.json",
    "bibliography.json",
    "captions.srt",
    "captions.vtt",
    "settings.json",
    "shorts.mp4",
  ]) {
    const file = path.join(dir, key);
    const original = await readFile(file);
    const substitute = Buffer.from("forged");
    await writeFile(file, substitute);
    await writeFile(
      manifestFile,
      JSON.stringify({
        ...manifest,
        files: {
          ...manifest.files,
          [key]: createHash("sha256").update(substitute).digest("hex"),
        },
      }),
    );
    await expect(save()).rejects.toThrow(/render snapshot|original cut/);
    expect(await readFile(file)).toEqual(substitute);
    await writeFile(file, original);
  }
  const thumb = "shorts.cover.jpg";
  await rename(path.join(dir, thumb), path.join(root, thumb));
  const files = { ...manifest.files };
  delete files[thumb];
  await writeFile(manifestFile, JSON.stringify({ ...manifest, files }));
  await expect(save()).rejects.toThrow(/missing or unexpected/);
  await rename(path.join(root, thumb), path.join(dir, thumb));
  await writeFile(manifestFile, JSON.stringify(manifest));
  expect(await save()).toEqual(result);
});
it("keeps a family-only source private without requiring Geo approval", async () => {
  const { episode } = compileSeries(portrait);
  const raw = {
    ...snapshot,
    episode,
    input: portrait,
    timeline: draftTimeline(episode),
  };
  const result = await writeCreatorBundle(
    root,
    "portrait",
    fixtureVideo(raw.timeline.total),
    raw,
  );
  expect(result).not.toHaveProperty("snapshotHash");
  expect(result.files).not.toContain("bibliography.json");
  const { episode: copy } = await verifyCreatorBundle(
    path.join(root, "portrait"),
  );
  expect(copy.evidence?.sources[0]?.excerpts[0]?.text).toContain(
    "Original excerpt withheld",
  );
});
it("retains unrelated folders, rolls back partial and canceled writes, and rejects private input", async () => {
  const video = path.join(root, "missing.mp4");
  await mkdir(path.join(root, "occupied"));
  await writeFile(path.join(root, "occupied", "my-file"), "untouched");
  await expect(
    writeCreatorBundle(root, "occupied", video, snapshot),
  ).rejects.toThrow();
  await expect(
    writeCreatorBundle(root, "failed", video, snapshot),
  ).rejects.toThrow();
  await expect(
    writeCreatorBundle(root, "canceled", video, snapshot, AbortSignal.abort()),
  ).rejects.toThrow();
  await expect(
    writeCreatorBundle(root, "private", video, {
      ...snapshot,
      input: { filename: "file:///fixture" },
    }),
  ).rejects.toThrow(/personal file path/);
  expect(await readdir(root)).toEqual(["occupied"]);
});
