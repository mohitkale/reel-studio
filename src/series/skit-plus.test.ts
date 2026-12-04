// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { draftSceneTiming, sceneAudioKey } from "./preview";
import { seriesAddons } from "./project";
import { episodeSchema, type SeriesEpisode } from "./schema";
import { scenePauses } from "./skit-pause";
import { voiceEpisode, SERIES_VOICE_RATE } from "./voice";

const load = (file: string) =>
  episodeSchema.parse(JSON.parse(readFileSync(file, "utf8")));
const pilot = load("examples/series/stickman-pilot.json");
const demo = load("examples/series/stickman-two-demo.json");

/** A skit episode with one scene of three lines and the given skit fields. */
const skitEpisode = (skit: Record<string, unknown>): SeriesEpisode =>
  episodeSchema.parse({
    version: 1,
    kind: "series-episode",
    series: "stickman",
    episode: { mark: "Stickman · Test" },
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
          { who: "ana", text: "A cache keeps a copy close." },
          { who: "ana", text: "So the second visit is fast." },
          { who: "bob", text: "Oh, nice." },
        ],
        compose: {
          set: { type: "office" },
          elements: [
            {
              type: "skit",
              cast: [
                { id: "ana", at: "left" },
                { id: "bob", at: "right" },
              ],
              ...skit,
            },
          ],
        },
      },
    ],
  });

describe("skit add-on loading", () => {
  it("is left out of episodes that use no round-two feature", () => {
    expect(seriesAddons(pilot)).not.toContain("skit-plus.js");
    expect(seriesAddons(skitEpisode({}))).not.toContain("skit-plus.js");
  });
});

describe("freeze that pauses the voice (M7.2)", () => {
  const paused = skitEpisode({
    labels: [
      {
        at: { line: 0, word: "cache" },
        term: "CACHE",
        text: "A copy kept close.",
        pause: 2,
      },
    ],
  });

  it("needs a label on a line", () => {
    const bad = episodeSchema.safeParse({
      ...paused,
      scenes: [
        {
          ...paused.scenes[0],
          compose: {
            ...paused.scenes[0]!.compose,
            elements: [
              {
                ...paused.scenes[0]!.compose!.elements[0],
                labels: [{ at: 1.5, term: "CACHE", pause: 2 }],
              },
            ],
          },
        },
      ],
    });
    expect(bad.success).toBe(false);
  });

  it("adds the silence after the label's line in the draft timing", () => {
    expect(scenePauses(paused.scenes[0]!)).toEqual(new Map([[0, 2]]));
    const plain = draftSceneTiming(skitEpisode({}).scenes[0]!);
    const timed = draftSceneTiming(paused.scenes[0]!);
    expect(timed.lines[0]).toEqual(plain.lines[0]);
    expect(timed.lines[1]!.start - plain.lines[1]!.start).toBeCloseTo(2, 3);
    expect(timed.dur - plain.dur).toBeCloseTo(2, 3);
    expect(seriesAddons(paused)).toContain("skit-plus.js");
  });

  it("breaks the take after the line and leaves the voice silent", async () => {
    const tone = (seconds: number) => {
      const a = new Float32Array(Math.round(seconds * SERIES_VOICE_RATE));
      for (let i = 0; i < a.length; i++) a[i] = 0.3 * Math.sin(i / 7);
      return a;
    };
    const takes: string[] = [];
    const synth = async (text: string) => {
      takes.push(text);
      return tone(text.split(" ").length * 0.3);
    };
    const plain = await voiceEpisode(skitEpisode({}), synth);
    takes.length = 0;
    const { timeline, voice } = await voiceEpisode(paused, synth);
    // line 0 is read on its own (not in one take with line 1)
    expect(takes).toContain("A cache keeps a copy close.");
    expect(takes).not.toContain(
      "A cache keeps a copy close. So the second visit is fast.",
    );
    const [l0, l1, l2] = timeline.scenes[0]!.lines;
    expect(l1!.start - l0!.end).toBeGreaterThanOrEqual(2);
    // the bob turn is as before, after the pause
    const [, p1, p2] = plain.timeline.scenes[0]!.lines;
    expect(l2!.start - l1!.end).toBeCloseTo(p2!.start - p1!.end, 2);
    // silence in the gap
    const mid = Math.round(((l0!.end + l1!.start) / 2) * SERIES_VOICE_RATE);
    expect(Math.abs(voice[mid]!)).toBe(0);
  });

  it("keeps the audio key of scenes without a pause", () => {
    // the key the pilot's third scene had before M7 (ad43a88)
    expect(sceneAudioKey(pilot, pilot.scenes[2]!)).toBe("29c08c56c202299e7833");
    expect(sceneAudioKey(paused, paused.scenes[0]!)).not.toBe(
      sceneAudioKey(skitEpisode({}), skitEpisode({}).scenes[0]!),
    );
  });

  it("is in the demo", () => {
    expect(
      demo.scenes.some((s) => scenePauses(s).size > 0),
      "a demo scene with a pause",
    ).toBe(true);
  });
});

describe("two-character actions (M7.3)", () => {
  // the add-on is a browser script; load it over a stand-in skit element
  const addon = () => {
    const win: Record<string, unknown> = {
      COMPOSE_ELEMENTS: { skit: { css: () => "", markup: () => "" } },
    };
    new Function(
      "window",
      readFileSync("src/series/compose/skit-plus.js", "utf8"),
    )(win);
    return win as { SKIT_PLUS: { actions: string[] } };
  };

  it("draws exactly the actions the schema allows", async () => {
    const { SKIT_ACTIONS } = await import("./compose/schema");
    expect([...addon().SKIT_PLUS.actions].sort()).toEqual(
      [...SKIT_ACTIONS].sort(),
    );
  });

  it("needs two different characters and loads the add-on", () => {
    const one = skitEpisode({
      actions: [{ at: { line: 0 }, type: "hug", who: "ana", with: "bob" }],
    });
    expect(seriesAddons(one)).toContain("skit-plus.js");
    expect(() =>
      skitEpisode({
        actions: [{ at: { line: 0 }, type: "hug", who: "ana", with: "ana" }],
      }),
    ).toThrow(/two different characters/);
  });

  it("has a demo of every action", async () => {
    const { SKIT_ACTIONS } = await import("./compose/schema");
    const used = new Set(
      demo.scenes.flatMap((s) =>
        (s.compose?.elements ?? []).flatMap((e) =>
          e.type === "skit" ? (e.actions ?? []).map((a) => a.type) : [],
        ),
      ),
    );
    for (const a of SKIT_ACTIONS) expect(used, a).toContain(a);
  });
});
