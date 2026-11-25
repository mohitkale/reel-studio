import { describe, expect, it } from "vitest";

import { formatComposition } from "./formats";
import { episodeSchema, type SeriesEpisode } from "./schema";
import {
  lineBounds,
  SERIES_VOICE_RATE,
  splitForKokoro,
  voiceEpisode,
} from "./voice";

const base = {
  version: 1,
  kind: "series-episode",
  series: "glimpse",
  episode: { mark: "Glimpse · S1 · E01 · The Napkin", markFrom: "s02" },
  scenes: [
    {
      id: "s01",
      slug: "sting",
      format: "sting",
      data: { kicker: "S1 · E01", sub: "THE NAPKIN" },
    },
    {
      id: "s02",
      slug: "cold",
      format: "custom",
      src: "scenes/s02-cold.html",
      lines: [{ text: "First line here." }, { text: "And a second one." }],
    },
  ],
};

/** Speech-like noise for `seconds`, silence elsewhere. */
function take(parts: Array<[number, "speech" | "pause"]>): Float32Array {
  const out: number[] = [];
  let seed = 7;
  for (const [seconds, kind] of parts)
    for (let i = 0; i < Math.round(seconds * SERIES_VOICE_RATE); i++) {
      seed = (seed * 1103515245 + 12345) >>> 0;
      out.push(kind === "speech" ? ((seed / 2 ** 32) * 2 - 1) * 0.4 : 0);
    }
  return Float32Array.from(out);
}

describe("episodeSchema", () => {
  it("accepts an episode and fills the voice and timing defaults", () => {
    const ep = episodeSchema.parse(base);
    expect(ep.voice).toEqual({ voiceId: "af_heart", speed: 1.04 });
    expect(ep.scenes[1]!.lead).toBe(0.5);
  });

  it("rejects references to scenes the episode does not have", () => {
    const bad = { ...base, episode: { ...base.episode, markTo: "s15" } };
    expect(() => episodeSchema.parse(bad)).toThrow(/s15 is referenced/);
  });

  it("needs src for a custom scene", () => {
    const bad = {
      ...base,
      scenes: [{ id: "s01", slug: "x", format: "custom" }],
    };
    expect(() => episodeSchema.parse(bad)).toThrow(/needs src/);
  });
});

describe("series formats", () => {
  const ep = episodeSchema.parse(base);
  it("builds the sting from its data, in the series scene contract", () => {
    const html = formatComposition(ep.scenes[0]!)!;
    expect(html).toContain('data-composition-id="s01"');
    expect(html).toContain('kicker: "S1 · E01"');
    expect(html).toContain('sub: "THE NAPKIN"');
    expect(html).toContain("window.__timelines[ID] = tl");
  });

  it("escapes data so it cannot break out of the script", () => {
    const scene = {
      ...ep.scenes[0]!,
      data: { kicker: "</script><b>", sub: "x" },
    };
    expect(formatComposition(scene)).not.toContain("</script><b>");
  });

  it("leaves custom scenes to their own file", () => {
    expect(formatComposition(ep.scenes[1]!)).toBeNull();
  });
});

describe("series voice", () => {
  it("splits long scene text at sentence ends for Kokoro", () => {
    const text = "One sentence here. ".repeat(30).trim();
    const groups = splitForKokoro(text, 120);
    expect(groups.length).toBeGreaterThan(1);
    expect(groups.every((g) => g.length <= 120)).toBe(true);
    expect(groups.join(" ")).toBe(text);
  });

  it("finds line boundaries at the pause nearest each expected break", () => {
    const flowing = take([
      [2, "speech"],
      [0.4, "pause"],
      [3, "speech"],
    ]);
    const [bound] = lineBounds(flowing, [2, 3]);
    expect(bound![0]).toBeGreaterThan(1.9);
    expect(bound![1]).toBeLessThan(2.5);
  });

  it("times every line inside its scene and lays the scenes end to end", async () => {
    const ep: SeriesEpisode = episodeSchema.parse(base);
    const synth = async (text: string) =>
      text.includes("First") && text.includes("second")
        ? take([
            [1.5, "speech"],
            [0.4, "pause"],
            [1.8, "speech"],
          ])
        : take([[text.includes("First") ? 1.5 : 1.8, "speech"]]);
    const { timeline, voice } = await voiceEpisode(ep, synth);
    const [sting, cold] = timeline.scenes;
    expect(sting!.start).toBe(0);
    expect(sting!.dur).toBeCloseTo(0.7, 3);
    expect(cold!.start).toBeCloseTo(sting!.dur, 3);
    expect(cold!.lines).toHaveLength(2);
    expect(cold!.lines[0]!.start).toBeCloseTo(cold!.start + 0.5, 2);
    expect(cold!.lines[0]!.end).toBeLessThan(cold!.lines[1]!.start);
    expect(cold!.lines[1]!.end).toBeLessThanOrEqual(cold!.start + cold!.dur);
    expect(timeline.total).toBeCloseTo(cold!.start + cold!.dur, 3);
    expect(voice.length).toBeGreaterThanOrEqual(
      Math.round(timeline.total * SERIES_VOICE_RATE),
    );
  });
});
