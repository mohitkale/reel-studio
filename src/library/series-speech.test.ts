// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { episodeSchema } from "@/series/schema";
import {
  breathSeconds,
  narrationPhrases,
  paceFactor,
} from "@/series/narration";
import { SERIES_VOICE_RATE } from "@/series/voice";
import { voiceSeries } from "./series-speech";
import { seriesSynth } from "./series-voice";

vi.mock("./series-voice", () => ({
  seriesSynth: vi.fn(),
  seriesPhonemes: vi.fn(),
}));
vi.mock("./series-cloud-takes", () => ({ readSeriesTake: vi.fn() }));

const sample = (seconds: number) =>
  new Float32Array(Math.round(seconds * SERIES_VOICE_RATE)).fill(0.2);
const synth = vi.mocked(seriesSynth);
const episode = (voiceId: string, lines: string[], data = {}) =>
  episodeSchema.parse({
    version: 1,
    kind: "series-episode",
    series: "glimpse",
    episode: { mark: "Pilot" },
    voice: { voiceId, speed: 1 },
    scenes: [
      {
        id: "s01",
        slug: "intro",
        format: "sting",
        lines: lines.map((text) => ({ text })),
        data,
      },
    ],
  });

beforeEach(() => {
  synth.mockReset();
});

it("splits long narration at punctuation without losing words, decimals or names", () => {
  const lines = [
    "When Dr. Kim checks the version, it still says 2.5.",
    "She tries one more time and suddenly the phone rings in the other room, but it is too late.",
  ];
  expect(narrationPhrases(lines.join(" "))).toEqual(lines);
  expect(
    narrationPhrases("What happened? That was unexpected! A surprise."),
  ).toEqual(["What happened?", "That was unexpected!", "A surprise."]);
  const long = "example ".repeat(65).trim();
  const parts = narrationPhrases(long);
  expect(parts.join(" ")).toBe(long);
  expect(parts.every((p) => p.split(" ").length <= 26)).toBe(true);
  expect(breathSeconds("Why?")).toBeGreaterThan(breathSeconds("Yes."));
  expect(breathSeconds("Yes.")).toBeGreaterThan(breathSeconds("First,"));
});

it.each(["am_fenrir", "af_heart", "bf_emma"])(
  "retries a rushed %s phrase once and uses its actual duration",
  async (voiceId) => {
    const text = "One two three four five six seven eight nine ten.";
    const progress = vi.fn();
    synth.mockImplementation(
      async (_, speed) => async () => sample(speed === 1 ? 2 : 3.3),
    );
    const { timeline } = await voiceSeries(episode(voiceId, [text]), progress);
    expect(synth.mock.calls).toEqual([
      [voiceId, 1, false],
      [voiceId, 0.8, false],
    ]);
    const line = timeline.scenes[0]!.lines[0]!;
    expect(line.end - line.start).toBeCloseTo(3.3, 3);
    expect(progress).toHaveBeenCalledTimes(1);
  },
);

it("keeps one caption per line, with a breath inside the line and a measured gap after it", async () => {
  const spoken: string[] = [];
  synth.mockImplementation(async () => async (t) => {
    spoken.push(t);
    return sample(2);
  });
  const { timeline, voice } = await voiceSeries(
    episode("am_michael", ["Really? Yes!", "It worked."]),
  );
  expect(spoken).toEqual(["Really?", "Yes!", "It worked."]);
  const [a, b] = timeline.scenes[0]!.lines;
  expect(a!.text).toBe("Really? Yes!");
  expect(a!.end - a!.start).toBeCloseTo(4.46);
  expect(voice[Math.round((a!.start + 2.2) * SERIES_VOICE_RATE)]).toBe(0);
  expect(b!.start - a!.end).toBeCloseTo(0.46);
});

it("respects deliberate fast delivery, short reactions, and authored spacing", async () => {
  expect(
    paceFactor("one two three four five six seven eight nine ten", 2.5, 1.25),
  ).toBe(1);
  expect(paceFactor("Quick!", 0.1, 1)).toBe(1);
  synth.mockImplementation(async () => async () => sample(1));
  const { timeline } = await voiceSeries(
    episode("af_bella", ["Go!", "Back."], { gap: 0.9 }),
  );
  const [a, b] = timeline.scenes[0]!.lines;
  expect(b!.start - a!.end).toBeCloseTo(0.9);
});

it("checks cancellation before synthesizing a slower take", async () => {
  const c = new AbortController();
  synth.mockImplementation(async () => async () => {
    c.abort();
    return sample(1);
  });
  await expect(
    voiceSeries(
      episode("af_bella", ["These words are coming out much too fast."]),
      undefined,
      c.signal,
    ),
  ).rejects.toMatchObject({ name: "AbortError" });
  expect(synth).toHaveBeenCalledTimes(1);
});
