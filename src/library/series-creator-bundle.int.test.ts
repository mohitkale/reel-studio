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
it("freezes captions to the spoken time, verifies imports, and reuses the committed folder", async () => {
  const video = path.join(root, "source.mp4");
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "color=c=orange:s=64x96:r=10",
    "-t",
    String(timeline.total),
    "-c:v",
    "libx264",
    video,
  ]);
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
