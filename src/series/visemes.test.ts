// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { sceneAudioKey, sceneEpisode } from "./preview";
import { seriesAddons } from "./project";
import { episodeSchema, type SeriesEpisode } from "./schema";
import { phonemeShapes, visemeTrack, VIS_RATE } from "./visemes";
import { voiceEpisode, SERIES_VOICE_RATE } from "./voice";

const R = SERIES_VOICE_RATE;
/** Sound for each [seconds, loud] stretch. */
const take = (parts: Array<[number, boolean]>) => {
  const n = parts.reduce((s, [d]) => s + Math.round(d * R), 0);
  const a = new Float32Array(n);
  let i = 0;
  for (const [d, loud] of parts) {
    const m = Math.round(d * R);
    for (let k = 0; k < m; k++) a[i + k] = loud ? 0.3 * Math.sin(k / 7) : 0;
    i += m;
  }
  return a;
};

const episode = (lipSync?: "letters" | "phonemes"): SeriesEpisode =>
  episodeSchema.parse({
    version: 1,
    kind: "series-episode",
    series: "stickman",
    episode: { mark: "Stickman · Test", ...(lipSync ? { lipSync } : {}) },
    cast: [
      { id: "ana", name: "Ana", style: "classic" },
      { id: "bob", name: "Bob", style: "round" },
    ],
    scenes: [
      {
        id: "s01",
        slug: "test",
        format: "compose",
        lines: [
          { who: "ana", text: "Me. It was me." },
          { who: "bob", text: "Oh no." },
        ],
        compose: {
          set: { type: "office" },
          elements: [{ type: "skit", cast: [{ id: "ana" }, { id: "bob" }] }],
        },
      },
    ],
  });

describe("phoneme lip sync (M7.6)", () => {
  it("reads IPA as the rig's mouth shapes", () => {
    // "Me. It was me." as Kokoro's phonemizer writes it
    expect(
      phonemeShapes("mˈiː. ɪt wʌz mˈiː.")
        .map((s) => s.v)
        .join(""),
    ).toBe("miiluasmi");
    const [m, i] = phonemeShapes("mˈiː");
    expect(m!.w).toBeLessThan(i!.w); // a long vowel holds longer than a consonant
  });

  it("spreads the phonemes over the voiced time and rests in the pauses", () => {
    // 0.5 s of voice, 0.3 s quiet, 0.5 s of voice
    const a = take([
      [0.5, true],
      [0.3, false],
      [0.5, true],
    ]);
    const track = visemeTrack("mˈiː. mˈiː", a, 0, 1.3);
    expect(track).toHaveLength(Math.round(1.3 * VIS_RATE));
    // the quiet middle is rest
    const mid = track.slice(
      Math.ceil(0.52 * VIS_RATE),
      Math.floor(0.78 * VIS_RATE),
    );
    expect(mid.trim()).toBe("");
    // each half says one "me": closed lips, then ee
    expect(track.slice(0, 12).replace(/ /g, "")).toMatch(/^m+i+$/);
    expect(track.slice(20).replace(/ /g, "")).toMatch(/^m+i+$/);
  });

  it("gives each voiced line a track only when the episode asks for it", async () => {
    const synth = async (text: string) =>
      take([[text.split(" ").length * 0.3, true]]);
    const phonemes = async (text: string) =>
      text === "Oh no." ? "ˈoʊ nˈoʊ." : "mˈiː. ɪt wʌz mˈiː.";
    const plain = await voiceEpisode(episode(), synth, { phonemes });
    expect(plain.timeline.scenes[0]!.lines.some((l) => "vis" in l)).toBe(false);
    const letters = await voiceEpisode(episode("letters"), synth, { phonemes });
    expect(letters.timeline).toEqual(plain.timeline);
    const ph = await voiceEpisode(episode("phonemes"), synth, { phonemes });
    const [l0, l1] = ph.timeline.scenes[0]!.lines;
    expect(l0!.vis).toHaveLength(Math.round((l0!.end - l0!.start) * VIS_RATE));
    expect(l0!.vis).toMatch(/^[mi]/);
    expect(l1!.vis!.replace(/ /g, "")).toMatch(/^[oul]+$/);
    // the timing is the same; only the mouths are added
    expect(
      ph.timeline.scenes[0]!.lines.map((l) => ({ ...l, vis: undefined })),
    ).toEqual(plain.timeline.scenes[0]!.lines);
  });

  it("loads the add-on and changes the audio key only when on", () => {
    const off = episode();
    const on = episode("phonemes");
    expect(seriesAddons(off)).not.toContain("skit-plus.js");
    expect(seriesAddons(on)).toContain("skit-plus.js");
    expect(sceneAudioKey(episode("letters"), off.scenes[0]!)).toBe(
      sceneAudioKey(off, off.scenes[0]!),
    );
    expect(sceneAudioKey(on, on.scenes[0]!)).not.toBe(
      sceneAudioKey(off, off.scenes[0]!),
    );
    expect(sceneEpisode(on, on.scenes[0]!).episode.lipSync).toBe("phonemes");
    expect(sceneEpisode(off, off.scenes[0]!).episode).not.toHaveProperty(
      "lipSync",
    );
  });

  it("hands the rig the track in place of the text", () => {
    const seen: string[] = [];
    const win: Record<string, unknown> = {
      COMPOSE_ELEMENTS: {
        skit: {
          css: () => "",
          markup: () => "",
          setup: (
            _n: unknown,
            _e: unknown,
            c: { lines: Array<{ text: string }> },
          ) => {
            seen.push(...c.lines.map((l) => l.text));
            return () => {};
          },
        },
      },
      TIMELINE: {
        scenes: [
          {
            id: "s01",
            lines: [
              { n: 0, text: "Me.", vis: "mmii  " },
              { n: 1, text: "Oh." },
            ],
          },
        ],
      },
    };
    const doc = {
      getElementById: () => null,
      createElementNS: () => ({}),
      createElement: () => ({}),
    };
    new Function(
      "window",
      "document",
      readFileSync("src/series/compose/skit-plus.js", "utf8"),
    )(win, doc);
    const skit = (
      win.COMPOSE_ELEMENTS as Record<
        string,
        { setup: (n: object, e: object, c: object) => unknown }
      >
    ).skit;
    const node = { querySelector: () => null };
    skit.setup(
      node,
      { cast: [{ id: "ana" }], __chars: [] },
      {
        p: "s01c",
        T: (_a: unknown, d: number) => d,
        DUR: 3,
        shake: () => {},
        lines: [
          { n: 0, text: "Me.", who: "ana", start: 0.5, end: 0.75 },
          { n: 1, text: "Oh.", who: "ana", start: 1, end: 1.3 },
        ],
      },
    );
    expect(seen).toEqual(["mmii  ", "Oh."]);
  });
});
