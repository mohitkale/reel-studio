import { describe, it, expect } from "vitest";

import {
  makeSilentWav,
  normalizeWavToTarget,
  parseWav,
  pcmToWav,
  resampleLinear,
  resampleSinc,
} from "./wav";

describe("wav", () => {
  it("round-trips PCM through a WAV header", () => {
    const pcm = Buffer.alloc(44100 * 2); // 1s of 16-bit mono @ 44100
    const wav = pcmToWav(pcm);
    const info = parseWav(wav);
    expect(info.sampleRate).toBe(44100);
    expect(info.channels).toBe(1);
    expect(info.bitsPerSample).toBe(16);
    expect(info.dataLength).toBe(pcm.length);
    expect(info.durationSeconds).toBeCloseTo(1, 5);
  });

  it("measures the duration of a silent WAV", () => {
    const wav = makeSilentWav(2.5);
    const info = parseWav(wav);
    expect(info.durationSeconds).toBeCloseTo(2.5, 3);
  });

  it("rejects non-WAV buffers", () => {
    expect(() => parseWav(Buffer.from("not a wav"))).toThrow();
  });

  it("normalizes a 24 kHz WAV up to 44.1 kHz", () => {
    const src = makeSilentWav(0.5, { sampleRate: 24000 });
    const out = normalizeWavToTarget(src);
    const info = parseWav(out);
    expect(info.sampleRate).toBe(44100);
    expect(info.channels).toBe(1);
    expect(info.durationSeconds).toBeCloseTo(0.5, 2);
  });
});

describe("resampleSinc", () => {
  /** Share of energy (dB) between two frequencies, by a plain DFT over bins. */
  function bandDb(x: Float32Array, rate: number, lo: number, hi: number) {
    const n = 4096;
    const start = Math.floor((x.length - n) / 2);
    let band = 0;
    let total = 0;
    for (let k = 1; k < n / 2; k++) {
      let re = 0;
      let im = 0;
      for (let t = 0; t < n; t++) {
        const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / (n - 1));
        const v = x[start + t]! * w;
        re += v * Math.cos((2 * Math.PI * k * t) / n);
        im -= v * Math.sin((2 * Math.PI * k * t) / n);
      }
      const p = re * re + im * im;
      const f = (k * rate) / n;
      total += p;
      if (f > lo && f < hi) band += p;
    }
    return 10 * Math.log10(band / total);
  }
  const tone = (freq: number, rate: number, seconds: number) =>
    Float32Array.from(
      { length: Math.round(rate * seconds) },
      (_, i) => Math.sin((2 * Math.PI * freq * i) / rate) * 0.5,
    );

  it("keeps 24 kHz speech free of the mirror images linear interpolation leaves", () => {
    const input = tone(9000, 24000, 0.5);
    const sinc = resampleSinc(input, 24000, 44100);
    const linear = resampleLinear(input, 24000, 44100);
    expect(sinc.length).toBe(linear.length);
    // The 9 kHz tone mirrors to 15 kHz: audible after linear interpolation.
    expect(bandDb(linear, 44100, 12500, 20000)).toBeGreaterThan(-40);
    expect(bandDb(sinc, 44100, 12500, 20000)).toBeLessThan(-60);
  });

  it("keeps a tone's level and returns the input when the rates match", () => {
    const input = tone(1000, 24000, 0.2);
    const out = resampleSinc(input, 24000, 44100);
    const peak = out
      .slice(2000, 6000)
      .reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(peak).toBeGreaterThan(0.48);
    expect(peak).toBeLessThan(0.52);
    expect(resampleSinc(input, 24000, 24000)).toBe(input);
  });
});
