import { afterEach, beforeEach, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import {
  mkdtemp,
  rm,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import fixture from "../../examples/series/voices/local-english.json";
import ink from "../../examples/series/geo/ink-channel.json";
import geo from "../../examples/series/storyboards/geo-story.json";
import { compileSeries } from "@/series/compile";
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
it("freezes captions to the spoken time, verifies imports, and reuses the committed folder", async () => {
  const video = fixtureVideo(timeline.total);
  const result = await writeCreatorBundle(root, "approved", video, snapshot);
  const dir = path.join(root, "approved");
  expect((await verifyCreatorBundle(dir)).episode).toEqual(ep);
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
