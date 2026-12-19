// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { draftSceneTiming, sceneAudioKey } from "./preview";
import { composeKitSource } from "./compose/elements-source";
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

  it("invalidates older preview mixes and still distinguishes a pause", () => {
    const key = sceneAudioKey(pilot, pilot.scenes[2]!);
    expect(key).not.toBe("29c08c56c202299e7833");
    expect(key).not.toBe("d6308fc5c7df910ce04f");
    const previousMix = {
      ...pilot,
      score: { ...pilot.score, musicVolume: 0.42 },
    };
    const previousKey = sceneAudioKey(previousMix, pilot.scenes[2]!);
    expect(previousKey).not.toBe("1693d49e56cf42c0a48c");
    expect(previousKey).toBe("752fdcd67a429a43205d");
    expect(key).not.toBe(previousKey);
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
    return win as {
      SKIT_PLUS: { actions: string[]; props: string[]; sets: string[] };
      COMPOSE_SETS: Record<string, unknown>;
    };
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

describe("more sets and props (M7.4)", () => {
  const addon = () => {
    const win: Record<string, unknown> = {
      COMPOSE_ELEMENTS: { skit: { css: () => "", markup: () => "" } },
    };
    new Function(
      "window",
      readFileSync("src/series/compose/skit-plus.js", "utf8"),
    )(win);
    return win as {
      SKIT_PLUS: { props: string[]; sets: string[] };
      COMPOSE_SETS: Record<string, (p: string, o: object) => { css: string }>;
    };
  };

  it("draws exactly the sets and props the schema allows", async () => {
    const { SKIT_PROPS, SKIT_SETS, SKIT_HOLDABLE } =
      await import("./compose/schema");
    const w = addon();
    expect([...w.SKIT_PLUS.props].sort()).toEqual([...SKIT_PROPS].sort());
    expect([...w.SKIT_PLUS.sets].sort()).toEqual([...SKIT_SETS].sort());
    for (const h of SKIT_HOLDABLE) expect(SKIT_PROPS).toContain(h);
    for (const set of SKIT_SETS) expect(w.COMPOSE_SETS).toHaveProperty(set);
  });

  it("never reuses a class name of the compose runtime or another set", () => {
    const core = composeKitSource();
    const names = (css: string) =>
      [...css.matchAll(/\.\$\{p\}-([a-z0-9]+)\s*[{,:]/g)].map((m) => m[1]);
    const taken = new Set(names(core));
    const w = addon();
    const mine = Object.values(w.COMPOSE_SETS).flatMap((set) =>
      [...set("P", {}).css.matchAll(/\.P-([a-z0-9]+)/g)].map((m) => m[1]),
    );
    const own = new Set(mine);
    for (const n of own) expect(taken.has(n), n).toBe(false);
    // each set's classes are its own (qxm..., qxc..., ...)
    const bySet = Object.values(w.COMPOSE_SETS).map(
      (set) =>
        new Set(
          [...set("P", {}).css.matchAll(/\.P-([a-z0-9]+)/g)].map((m) => m[1]),
        ),
    );
    bySet.forEach((a, i) =>
      bySet.forEach((b, j) => {
        if (i < j) for (const n of a) expect(b.has(n), n).toBe(false);
      }),
    );
  });

  it("loads the add-on for a new set alone, a new prop or a new held prop", () => {
    const withSet = structuredClone(skitEpisode({}));
    withSet.scenes[0]!.compose!.set = { type: "airport" };
    withSet.scenes[0]!.compose!.elements = [];
    expect(seriesAddons(withSet)).toContain("skit-plus.js");
    expect(
      seriesAddons(skitEpisode({ props: [{ kind: "rocket", x: 1500 }] })),
    ).toContain("skit-plus.js");
    expect(
      seriesAddons(
        skitEpisode({
          do: [{ at: { line: 0 }, who: "ana", hold: { kind: "trophy" } }],
        }),
      ),
    ).toContain("skit-plus.js");
    expect(
      seriesAddons(skitEpisode({ props: [{ kind: "server", x: 1500 }] })),
    ).not.toContain("skit-plus.js");
  });

  it("has a demo of every new set, prop, held prop and effect", async () => {
    const { SKIT_PROPS, SKIT_SETS, SKIT_HOLDABLE, SKIT_PROP_FX } =
      await import("./compose/schema");
    const skits = demo.scenes.flatMap((s) =>
      (s.compose?.elements ?? []).flatMap((e) =>
        e.type === "skit" ? [e] : [],
      ),
    );
    const sets = new Set(
      demo.scenes.flatMap((s) =>
        s.compose
          ? [
              s.compose.set.type,
              ...(s.compose.set.then ?? []).map((o) => o.type),
            ]
          : [],
      ),
    );
    for (const x of SKIT_SETS) expect(sets, x).toContain(x);
    const props = new Set(
      skits.flatMap((k) => (k.props ?? []).map((p) => p.kind)),
    );
    for (const x of SKIT_PROPS.filter(
      (p) => !SKIT_HOLDABLE.includes(p as never),
    ))
      expect(props, x).toContain(x);
    const held = new Set(
      skits.flatMap((k) =>
        (k.do ?? []).map((d) =>
          typeof d.hold === "string" ? d.hold : d.hold?.kind,
        ),
      ),
    );
    for (const x of SKIT_HOLDABLE) expect(held, x).toContain(x);
    const fx = new Set(
      skits.flatMap((k) =>
        (k.props ?? []).flatMap((p) => (p.fx ?? []).map((f) => f.type)),
      ),
    );
    for (const x of [...SKIT_PROP_FX, "open"]) expect(fx, x).toContain(x);
  });

  it("picks a round-two set from a brief", async () => {
    const { setFromBrief } = await import("./skit-plan");
    expect(setFromBrief("They meet at the airport gate")).toBe("airport");
    expect(setFromBrief("A picnic in the park")).toBe("outdoors");
    expect(setFromBrief("Ana at her desk")).toBe("office");
  });
});

describe("meme reactions (M7.5)", () => {
  const addon = () => {
    const win: Record<string, unknown> = {
      COMPOSE_ELEMENTS: { skit: { css: () => "", markup: () => "" } },
    };
    new Function(
      "window",
      readFileSync("src/series/compose/skit-plus.js", "utf8"),
    )(win);
    return win as { SKIT_PLUS: { reactions: string[] } };
  };

  it("draws exactly the reactions the schema allows", async () => {
    const { SKIT_REACTIONS } = await import("./compose/schema");
    expect([...addon().SKIT_PLUS.reactions].sort()).toEqual(
      [...SKIT_REACTIONS].sort(),
    );
  });

  it("loads the add-on for a reaction alone", () => {
    expect(
      seriesAddons(
        skitEpisode({ reactions: [{ at: { line: 0 }, type: "shake" }] }),
      ),
    ).toContain("skit-plus.js");
    expect(() =>
      skitEpisode({ reactions: [{ at: { line: 0 }, type: "wink" }] }),
    ).toThrow();
  });

  it("turns a record scratch into a freeze card beside its character", () => {
    const win = {
      COMPOSE_ELEMENTS: {
        skit: { css: () => "", markup: (d: unknown) => JSON.stringify(d) },
      },
    } as Record<string, unknown>;
    new Function(
      "window",
      readFileSync("src/series/compose/skit-plus.js", "utf8"),
    )(win);
    const skit = (
      win.COMPOSE_ELEMENTS as Record<
        string,
        { markup: (e: object, p: string) => string }
      >
    ).skit;
    const e = {
      cast: [
        { id: "ana", at: "left" },
        { id: "bob", at: "right" },
      ],
      reactions: [{ at: { line: 1 }, type: "record-scratch", who: "bob" }],
    };
    const d = JSON.parse(skit.markup(e, "P")) as {
      labels: Array<{ term: string; dur: number; x: number }>;
    };
    expect(d.labels).toHaveLength(1);
    expect(d.labels[0]).toMatchObject({ term: "Yep, that's me.", dur: 2.2 });
    // bob stands right, so the card sits to his left
    expect(d.labels[0]!.x).toBeLessThan(960);
  });

  it("has a demo of every reaction", async () => {
    const { SKIT_REACTIONS } = await import("./compose/schema");
    const used = new Set(
      demo.scenes.flatMap((s) =>
        (s.compose?.elements ?? []).flatMap((e) =>
          e.type === "skit" ? (e.reactions ?? []).map((a) => a.type) : [],
        ),
      ),
    );
    for (const a of SKIT_REACTIONS) expect(used, a).toContain(a);
  });
});
