import { mkdtemp, readFile, rm, writeFile, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import original from "../../examples/series/vinyl-to-saturn.json";
import { pcmToWav, TARGET_SAMPLE_RATE as rate } from "@/lib/wav";
import { cinematicTrack } from "@/series/cinematic-track";
import { sceneAudioKey, trackOffset } from "@/series/preview";
import { episodeSchema } from "@/series/schema";
import { resolveSeriesSlots } from "./series-media-slots";
import { buildSeriesEpisode } from "./series-render";
import {
  importSeriesTrack,
  resolveSeriesTrack,
  seriesTrackMix,
} from "./series-soundtrack";

// Distinct impulses in both channels. Twelve beats plus a partial beat.
function clicks() {
  const pcm = Buffer.alloc(Math.round(rate * 6.32) * 4);
  for (let i = 0; i < 13; i++) {
    const frame = Math.round((0.12 + i * 0.5) * rate);
    for (let j = 0; j < 441; j++) {
      pcm.writeInt16LE(16000 + i, (frame + j) * 4);
      pcm.writeInt16LE(-8000 - i, (frame + j) * 4 + 2);
    }
  }
  return pcmToWav(pcm, { channels: 2 });
}

function directed(file: string) {
  const scene = { ...original.scenes[0], hold: 4, sfx: [] };
  return episodeSchema.parse({
    ...original,
    score: { bpm: 120, soundtrack: { file, downbeat: 0.12 } },
    scenes: [scene, { ...scene, id: "s02", slug: "return" }],
  });
}

it("detects a likely grid, then uses the reviewed downbeat continuously in preview and export", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "series-grid-"));
  try {
    const uploaded = await importSeriesTrack(root, clicks(), ".wav");
    expect(uploaded?.proposal).toMatchObject({ bpm: 120, offsetSeconds: 0.12 });
    expect(uploaded?.proposal?.confidence).toBeGreaterThan(0.8);
    expect(await importSeriesTrack(root, clicks(), ".wav")).toEqual(uploaded);
    const episode = directed(uploaded!.src);
    const second = episode.scenes[1]!;
    const start = trackOffset(episode, second);
    expect(start).toBe(4);
    const slice = seriesTrackMix(episode, root, 4, start)!;
    expect(slice.readInt16LE(44)).toBe(16008);
    expect(slice.readInt16LE(46)).toBe(-8008);
    expect(slice.readInt16LE(44 + 2 * rate * 4)).toBe(16000);
    const projectDir = path.join(root, "project");
    const { audioPath, timeline } = await buildSeriesEpisode({
      episode,
      episodeDir: root,
      projectDir,
    });
    expect(timeline.total).toBe(8);
    const track = await readFile(path.join(projectDir, "audio", "music.wav"));
    expect(
      track.subarray(44 + start * rate * 4).equals(slice.subarray(44)),
    ).toBe(true);
    expect(
      (await readFile(audioPath!)).subarray(100).some((x) => x !== 0),
    ).toBe(true);

    const key = sceneAudioKey(episode, second);
    episode.scenes[0]!.hold = 2;
    expect(sceneAudioKey(episode, second)).not.toBe(key);
    episode.scenes[0]!.hold = 4;
    episode.score.soundtrack!.downbeat = 0.62;
    expect(sceneAudioKey(episode, second)).not.toBe(key);
    expect(seriesTrackMix(episode, root, 1)!.readInt16LE(44)).toBe(16001);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it("requires an intact local recording and rejects unusable sources without blocking muted playback", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "series-grid-check-"));
  try {
    expect(
      cinematicTrack.safeParse({ file: "media/../untrusted.wav" }).success,
    ).toBe(false);
    expect(
      cinematicTrack.safeParse({ file: "https://example.invalid/a.wav" })
        .success,
    ).toBe(false);
    expect(
      await importSeriesTrack(root, Buffer.alloc(10), ".png"),
    ).toBeUndefined();
    await expect(
      importSeriesTrack(root, Buffer.from("invalid"), ".wav"),
    ).rejects.toThrow(/decode/);
    const silent = await importSeriesTrack(
      root,
      pcmToWav(Buffer.alloc(rate * 5 * 2)),
      ".wav",
    );
    expect(silent?.proposal).toBeUndefined();
    const uploaded = await importSeriesTrack(root, clicks(), ".wav");
    const episode = directed(uploaded!.src);
    const file = path.join(root, uploaded!.src);
    episode.score.soundtrack!.downbeat = 6.2;
    expect(() => resolveSeriesTrack(episode, root)).toThrow(/full beat/);
    episode.score.soundtrack!.downbeat = 0;
    await writeFile(file, clicks().subarray(0, 200));
    expect(() => resolveSeriesTrack(episode, root)).toThrow(/changed/);
    await rm(file);
    expect(() => resolveSeriesTrack(episode, root)).toThrow(/missing/);
    episode.score.musicVolume = 0;
    expect(seriesTrackMix(episode, root, 3)).toBeUndefined();
    if (process.platform !== "win32") {
      episode.score.musicVolume = 1;
      await symlink(path.join(root, silent!.src), file);
      expect(() => resolveSeriesTrack(episode, root)).toThrow(/linked/);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it("centres a missing inset inside the portrait safety margins and preserves strict slot failures", () => {
  const episode = episodeSchema.parse(original);
  const scene = episode.scenes[0]!;
  scene.mediaSlot = {
    id: "inset",
    file: "media/optional.mp4",
    fallback: "prop-camera",
    fit: "cover",
    focus: [0.15, 0.8],
  };
  const { episode: resolved, credits } = resolveSeriesSlots(episode);
  expect(credits[0]?.fallback).toBe(true);
  expect(resolved.scenes[0]!.compose!.elements.at(-1)).toMatchObject({
    type: "media",
    x: 60,
    y: 630,
    w: 600,
    h: 300,
    fit: "cover",
    focus: [0.15, 0.8],
  });
  scene.mediaSlot.strict = true;
  expect(() => resolveSeriesSlots(episode)).toThrow(/required slot/);
});
