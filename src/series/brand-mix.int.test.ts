import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, expect, it } from "vitest";

import { parseWav, pcmToWav } from "@/lib/wav";
import { mixEpisode } from "./score";
import { monoWav, SERIES_VOICE_RATE } from "./voice";

const dir = mkdtempSync(path.join(tmpdir(), "brand-mix-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const tone = (name: string, seconds: number, freq: number, volume = 0.3) => {
  const file = path.join(dir, name);
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-y",
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=${freq}:duration=${seconds}`,
    "-af",
    `volume=${volume}`,
    file,
  ]);
  return file;
};

/** Mean volume (dB) of a stretch of a file. */
const volumeAt = (
  file: string,
  from: number,
  length: number,
  filter = "",
): number => {
  const r = spawnSync(
    "ffmpeg",
    [
      "-ss",
      String(from),
      "-t",
      String(length),
      "-i",
      file,
      "-af",
      filter + "volumedetect",
      "-f",
      "null",
      "-",
    ],
    { encoding: "utf8" },
  );
  const m = /mean_volume: (-?[\d.]+) dB/.exec(r.stderr);
  return m ? Number(m[1]) : -120;
};

it("keeps the music level steady during and after narration", () => {
  const out = path.join(dir, "steady.wav");
  mixEpisode({
    voice: tone("speech.wav", 1, 200, 0.7),
    music: tone("bed.wav", 2.8, 3000),
    sfx: tone("silent.wav", 2.8, 440, 0),
    out,
    total: 2.8,
    musicVolume: 0.42,
    sfxVolume: 0.62,
  });
  // Isolate the music tone from the low-frequency voice fixture.
  const band = "bandpass=f=3000:width_type=h:w=50,";
  const during = volumeAt(out, 0.4, 0.5, band);
  const after = volumeAt(out, 2.2, 0.5, band);
  expect(after).toBeGreaterThan(-60);
  expect(Math.abs(during - after)).toBeLessThan(0.5);
});

it("matches episode loudness despite a brief voice peak, including after AAC encoding", () => {
  const bed = path.join(dir, "quiet-bed.wav");
  writeFileSync(bed, pcmToWav(Buffer.alloc(44100 * 3 * 4), { channels: 2 }));
  const levels = [1, 14].map((peak) => {
    const voice = path.join(dir, `line-${peak}.wav`);
    const out = path.join(dir, `episode-${peak}.wav`);
    const encoded = path.join(dir, `episode-${peak}.m4a`);
    // Same line with and without a six-millisecond transient.
    const samples = new Float32Array(SERIES_VOICE_RATE * 3);
    for (let i = 0; i < samples.length; i++) {
      const t = i / SERIES_VOICE_RATE;
      const gain = t >= 1.1 && t < 1.106 ? peak : 1;
      samples[i] = 0.0375 * Math.sin(2 * Math.PI * 440 * t) * gain;
    }
    writeFileSync(voice, monoWav(samples));
    mixEpisode({
      voice,
      music: bed,
      sfx: bed,
      out,
      total: 3,
      musicVolume: 0.22,
      sfxVolume: 0.62,
    });
    const wav = readFileSync(out);
    const { dataOffset, durationSeconds } = parseWav(wav);
    expect(durationSeconds).toBeCloseTo(3.05, 4);
    if (peak > 1) {
      // The first peak must still be at the original cue, without lookahead lag.
      const pcm = new Int16Array(wav.buffer, wav.byteOffset + dataOffset);
      const at = pcm.findIndex((sample) => Math.abs(sample) > 16000);
      expect(at / 2 / 44100).toBeCloseTo(1.1, 3);
    }
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-i",
      out,
      "-ar",
      "48000",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      encoded,
    ]);
    const measured = spawnSync(
      "ffmpeg",
      [
        "-i",
        encoded,
        "-af",
        "ebur128=peak=true:framelog=quiet",
        "-f",
        "null",
        "-",
      ],
      { encoding: "utf8" },
    );
    expect(measured.status).toBe(0);
    const peakDb = Number(measured.stderr.match(/Peak:\s+(-?[\d.]+)/)?.[1]);
    expect(peakDb).toBeLessThanOrEqual(-1.5);
    const lufs = Number(measured.stderr.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
    expect(lufs).toBeCloseTo(-16, 0);
    return lufs;
  });
  expect(Math.abs(levels[0]! - levels[1]!)).toBeLessThan(0.5);
});

it("leaves silent episodes silent", () => {
  const quiet = tone("silence.wav", 1, 440, 0);
  const out = path.join(dir, "silence-mix.wav");
  mixEpisode({
    voice: quiet,
    music: quiet,
    sfx: quiet,
    out,
    total: 1,
    musicVolume: 0,
    sfxVolume: 0,
  });
  const wav = readFileSync(out);
  const pcm = wav.subarray(parseWav(wav).dataOffset);
  expect(pcm.every((b) => b === 0)).toBe(true);
});

it("plays the brand intro at the start and ends the outro with the episode (M9.3)", () => {
  const quiet = (name: string) => tone(name, 6, 440, 0);
  const out = path.join(dir, "mix.wav");
  mixEpisode({
    voice: quiet("voice.wav"),
    music: quiet("music.wav"),
    sfx: quiet("sfx.wav"),
    out,
    total: 6,
    musicVolume: 0.4,
    sfxVolume: 0.6,
    stings: {
      intro: tone("intro.wav", 1, 880),
      outro: tone("outro.mp3", 1, 660),
    },
  });
  expect(volumeAt(out, 0.1, 0.7)).toBeGreaterThan(-40);
  expect(volumeAt(out, 2.5, 1)).toBeLessThan(-60);
  expect(volumeAt(out, 5.2, 0.6)).toBeGreaterThan(-40);
});
