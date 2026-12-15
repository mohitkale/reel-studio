import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  mkdirSync,
  writeFileSync,
  renameSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { compileSeries } from "@/series/compile";
import { draftTimeline } from "@/series/draft";
import { promoExamples } from "@/series/promo-examples";
import {
  checkPromoFiles,
  inspectPromoFile,
  promoAudio,
} from "./series-promo-media";
import { mixEpisode } from "@/series/score";
import { monoWav } from "@/series/voice";
it("checks the pin, trims, focus and explicit audio of an episode-local demo", ({
  onTestFinished,
}) => {
  const root = mkdtempSync(path.join(tmpdir(), "promo-media-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, "media"));
  const src = "media/tone.mp4",
    f = path.join(root, src);
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=320x180:rate=30",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=523",
    "-t",
    "1",
    "-c:v",
    "libx264",
    "-c:a",
    "aac",
    f,
  ]);
  const pin = inspectPromoFile(root, src);
  expect(pin).toMatchObject({ width: 320, height: 180, audio: true });
  const clip = {
    ...pin,
    scene: "demo-1",
    credit: "Synthetic bars",
    fit: "cover",
    focus: [0.15, 0.02],
    start: 0.1,
    end: 0.8,
  };
  const board = promoExamples.reveal;
  const episode = (changes = {}) =>
    compileSeries({
      ...board,
      pack: {
        ...board.pack,
        promo: { ...board.pack.promo, clips: [{ ...clip, ...changes }] },
      },
    }).episode;
  expect(() => episode({ end: 3 })).toThrow(/end/);
  expect(() => episode({ file: "media/../other.mp4" })).toThrow(/file/);
  expect(checkPromoFiles(episode(), root)[0]?.note).toContain("contain");
  const ep = episode({ volume: 0.4 }),
    timeline = draftTimeline(ep);
  expect(promoAudio(episode(), root, timeline)).toHaveLength(0);
  const sources = promoAudio(ep, root, timeline),
    at = timeline.scenes[1]!.start;
  expect(sources[0]!.at).toBe(at);
  const silent = path.join(root, "silent.wav"),
    out = path.join(root, "mix.wav");
  writeFileSync(
    silent,
    monoWav(new Float32Array(Math.ceil(timeline.total * 24000))),
  );
  mixEpisode({
    voice: silent,
    music: silent,
    sfx: silent,
    out,
    total: timeline.total,
    musicVolume: 0,
    sfxVolume: 0,
    sources,
  });
  const buf = execFileSync("ffmpeg", [
    "-v",
    "error",
    "-i",
    out,
    "-ac",
    "1",
    "-ar",
    "8000",
    "-f",
    "s16le",
    "-",
  ]);
  const samples = new Int16Array(buf.buffer, buf.byteOffset, buf.length / 2);
  expect(
    Math.abs(samples.findIndex((x) => Math.abs(x) > 30) / 8000 - at),
  ).toBeLessThan(0.04);
  expect(
    samples.slice(Math.round((at + 0.8) * 8000)).every((x) => Math.abs(x) < 30),
  ).toBe(true);
  expect(() =>
    checkPromoFiles(episode({ sha256: "0".repeat(64) }), root),
  ).toThrow(/changed/);
  renameSync(f, f + ".moved");
  expect(() => checkPromoFiles(ep, root)).toThrow(/Relink/);
  expect(
    checkPromoFiles(episode({ fallback: true }), root)[0]?.substitution,
  ).toMatch(/fallback/);
  writeFileSync(f, "not a clip");
  expect(() => inspectPromoFile(root, src)).toThrow(/unreadable/);
}, 60000);
