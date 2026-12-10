// @vitest-environment node
import {
  mkdtemp,
  writeFile,
  readFile,
  rm,
  symlink,
  mkdir,
  copyFile,
  truncate,
  cp,
} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { it, expect } from "vitest";
import fixture from "../../examples/series/storyboards/camera-slot.json";
import { compileSeries } from "@/series/compile";
import { draftTimeline } from "@/series/draft";
import { writeSeriesProject } from "@/series/project";
import { episodeSchema } from "@/series/schema";
import { resolveSeriesSlots } from "./series-media-slots";
const episode = compileSeries(fixture).episode;
it("resolves, moves and reproduces slots with pinned crops, credits and timing", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "slot-")),
    media = path.join(dir, "media");
  await mkdir(media);
  try {
    const base = resolveSeriesSlots(episode, dir);
    expect(base.credits[0]).toMatchObject({
      fallback: true,
      source: "prop-camera",
      license: "MIT",
    });
    const source = path.join(media, "lens.png");
    await copyFile("public/series-art/prop-globe.png", source);
    const user = resolveSeriesSlots(episode, dir);
    expect(user.credits[0]).toMatchObject({
      fallback: false,
      fit: "contain",
      credit: "Studio fixture artist",
    });
    expect(user.credits[0]!.sha256).not.toBe(base.credits[0]!.sha256);
    const project = path.join(dir, "proj");
    writeSeriesProject({
      episode,
      dir: project,
      episodeDir: dir,
      timeline: draftTimeline(episode),
    });
    const moved = path.join(dir, "moved");
    await cp(path.join(project, "assets/media"), moved, { recursive: true });
    const portable = episodeSchema.parse(
      JSON.parse(await readFile(path.join(moved, "episode.json"), "utf8")),
    );
    expect(draftTimeline(portable)).toEqual(draftTimeline(episode));
    expect(portable.scenes[0]!.compose).toEqual(
      user.episode.scenes[0]!.compose,
    );
    expect(
      JSON.parse(await readFile(path.join(moved, "credits.json"), "utf8")),
    ).toEqual(user.credits);
    expect(await readFile(path.join(moved, user.credits[0]!.file))).toEqual(
      await readFile(source),
    );
    writeSeriesProject({
      episode: portable,
      dir: path.join(dir, "replayed"),
      episodeDir: moved,
      timeline: draftTimeline(portable),
    });
    await rm(source);
    expect(resolveSeriesSlots(episode, dir).credits).toEqual(base.credits);
    const clip = structuredClone(episode);
    clip.scenes[0]!.mediaSlot!.file = "media/lens.mp4";
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=blue:s=160x90:r=12",
      "-t",
      "1",
      "-pix_fmt",
      "yuv420p",
      path.join(media, "lens.mp4"),
    ]);
    writeSeriesProject({
      episode: clip,
      dir: path.join(dir, "clip"),
      episodeDir: dir,
      timeline: draftTimeline(clip),
    });
    expect(resolveSeriesSlots(clip, dir).credits[0]?.fallback).toBe(false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
it("rejects unsafe and unavailable inputs before producing project files", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "slot-bad-")),
    media = path.join(dir, "media");
  await mkdir(media);
  try {
    const strict = structuredClone(episode);
    strict.scenes[0]!.mediaSlot!.strict = true;
    expect(() => resolveSeriesSlots(strict, dir)).toThrow(
      /subject.*media\/lens.png/,
    );
    for (const file of ["../other.png", "https://example.invalid/image.png"]) {
      const s = structuredClone(fixture);
      s.scenes[0]!.staging.mediaSlot.file = file;
      expect(() => compileSeries(s)).toThrow(/mediaSlot\/file/);
    }
    const f = path.join(media, "lens.png");
    await writeFile(f, "wrong signature");
    expect(() => resolveSeriesSlots(episode, dir)).toThrow(/signature/);
    await truncate(f, 21 * 1024 * 1024);
    expect(() => resolveSeriesSlots(episode, dir)).toThrow(/size/);
    if (process.platform !== "win32") {
      await rm(f);
      await symlink(path.resolve("public/series-art/prop-bank.png"), f);
      expect(() => resolveSeriesSlots(episode, dir)).toThrow(/linked/);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
