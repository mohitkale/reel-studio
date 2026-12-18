import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, expect, it } from "vitest";

import { mixEpisode } from "./score";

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
