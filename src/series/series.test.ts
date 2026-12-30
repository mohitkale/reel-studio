import { lookNames } from "./stick-looks";
import { compileSeries } from "./compile";
import { siteStoryboard } from "./site-promo";
import { expandSceneRecipes } from "./compose/recipes";
import { describe, expect, it } from "vitest";

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";

import { formatComposition } from "./formats";
import {
  elementSchema,
  STICK_EXPRESSIONS,
  STICK_POSES,
  STICK_PROPS,
  STICK_SETS,
} from "./compose/schema";
import { composeKitSource } from "./compose/elements-source";
import { writeSeriesProject } from "./project";
import { seriesQualityFrame } from "@/library/series-render";
import { episodeSchema, STICK_STYLES, type SeriesEpisode } from "./schema";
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

  it("takes HUD labels up to 28 characters", () => {
    const hud = (label: string) => ({
      ...base,
      episode: { ...base.episode, hud: [{ label, keys: [["s02", 72]] }] },
    });
    expect(() =>
      episodeSchema.parse(hud("HOURS TO TELL REGULATOR")),
    ).not.toThrow();
    expect(() => episodeSchema.parse(hud("X".repeat(28)))).not.toThrow();
    expect(() => episodeSchema.parse(hud("X".repeat(29)))).toThrow();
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

describe("cast and per-speaker voices", () => {
  const skit = {
    ...base,
    series: "stickman",
    episode: { mark: "Stickman · Pilot" },
    cast: [
      {
        id: "ana",
        name: "Ana",
        style: "round",
        voice: { voiceId: "af_bella", speed: 1 },
      },
      { id: "bob", name: "Bob" },
    ],
    scenes: [
      {
        id: "s01",
        slug: "talk",
        format: "custom",
        src: "x.html",
        lines: [
          { text: "Ana one.", who: "ana" },
          { text: "Ana two.", who: "ana" },
          { text: "Bob speaks.", who: "bob" },
        ],
      },
    ],
  };

  it("rejects a line whose speaker is not in the cast", () => {
    const bad = structuredClone(skit);
    bad.scenes[0]!.lines[2]!.who = "zed";
    const r = episodeSchema.safeParse(bad);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["scenes", 0, "lines", 2, "who"]);
  });

  it("voices each run of lines with its speaker's voice and keeps who on the timeline", async () => {
    const ep = episodeSchema.parse(skit);
    const calls: string[] = [];
    const synth =
      (voice: string) =>
      async (text: string): Promise<Float32Array> => {
        calls.push(`${voice}:${text}`);
        const n = text.split(". ").length;
        return take(
          Array.from({ length: n }, (_, i) =>
            i
              ? ([[0.4, "pause"] as const, [1, "speech"] as const] as const)
              : [[1, "speech"] as const],
          ).flat() as Array<[number, "speech" | "pause"]>,
        );
      };
    const { timeline } = await voiceEpisode(ep, synth("episode"), {
      ttsFor: (v) => synth(v.voiceId),
    });
    // Ana's two lines are one flowing take in her voice; Bob has no voice, so the episode's.
    expect(calls).toContain("af_bella:Ana one. Ana two.");
    expect(calls).toContain("episode:Bob speaks.");
    const lines = timeline.scenes[0]!.lines;
    expect(lines.map((l) => l.who)).toEqual(["ana", "ana", "bob"]);
    // a turn gap between the speakers
    expect(lines[2]!.start - lines[1]!.end).toBeCloseTo(0.3, 2);
  });

  it("voices old episodes exactly as before (no who, one voice)", async () => {
    const ep = episodeSchema.parse(base);
    const synth = async (text: string) => take([[text.length / 10, "speech"]]);
    const plain = await voiceEpisode(ep, synth);
    const withCastHook = await voiceEpisode(ep, synth, {
      ttsFor: () => synth,
    });
    expect(withCastHook.timeline).toEqual(plain.timeline);
    expect(plain.timeline.scenes[1]!.lines[0]).not.toHaveProperty("who");
  });
});

describe("thumbnail card", () => {
  const card = episodeSchema.parse({
    ...base,
    scenes: [
      {
        id: "s00",
        slug: "thumb",
        format: "thumb",
        data: {
          lines: ["Most apps", "die here"],
          highlight: ["die"],
          badge: "0 LINES <of> CODE",
          expression: "angry",
          icon: "post",
        },
      },
      ...base.scenes,
    ],
  }).scenes[0]!;

  it("draws the whole card on frame 0 and only animates after the hold", () => {
    const html = formatComposition(card)!;
    expect(html).toContain('<span class="s00-hl">DIE</span>');
    expect(html).toContain("MOST APPS");
    // Nothing starts hidden: the headline has no opacity rule, and the only tween starts at HOLD.
    expect(html).not.toMatch(/#s00-head {[^}]*opacity/);
    expect(html).toMatch(/tl\.to\("#s00-card"[^)]*\}, HOLD\)/);
    expect(html).toContain('ICON("post"');
  });

  it("escapes the card's text and falls back to a known expression", () => {
    const html = formatComposition(card)!;
    expect(html).toContain("0 LINES &lt;of&gt; CODE");
    const odd = formatComposition({
      ...card,
      data: { ...card.data, expression: "zany" },
    })!;
    expect(odd).toContain('fill="#0b0d14" stroke'); // the default (shock) mouth
  });

  it("shows an uploaded cover instead of the generated card", () => {
    const html = formatComposition({
      ...card,
      data: { ...card.data, imageSrc: 'assets/cover/s00-cover.jpg"x' },
    })!;
    expect(html).toContain('src="assets/cover/s00-cover.jpg&quot;x"');
    expect(html).not.toContain("MOST APPS");
    expect(html).not.toContain('ICON("post"');
    expect(html).toMatch(/tl\.to\("#s00-card"[^)]*\}, HOLD\)/);
  });

  it("copies the cover next to the project and rejects other file types", () => {
    const work = mkdtempSync(path.join(os.tmpdir(), "series-cover-"));
    writeFileSync(path.join(work, "cover.png"), "png");
    writeFileSync(path.join(work, "cover.svg"), "<svg/>");
    mkdirSync(path.join(work, "scenes"));
    writeFileSync(
      path.join(work, "scenes", "s02-cold.html"),
      "<template></template>",
    );
    const episode = episodeSchema.parse({
      ...base,
      scenes: [
        { ...card, data: { ...card.data, image: "cover.png" } },
        ...base.scenes,
      ],
    });
    const timeline = {
      total: 2,
      scenes: [{ id: "s00", slug: "thumb", start: 0, dur: 2, lines: [] }],
    };
    const out = path.join(work, "project");
    writeSeriesProject({ episode, timeline, episodeDir: work, dir: out });
    expect(existsSync(path.join(out, "assets", "cover", "s00-cover.png"))).toBe(
      true,
    );
    expect(
      readFileSync(path.join(out, "compositions", "s00-thumb.html"), "utf8"),
    ).toContain('src="assets/cover/s00-cover.png"');
    const svg = episodeSchema.parse({
      ...base,
      scenes: [
        { ...card, data: { ...card.data, image: "cover.svg" } },
        ...base.scenes,
      ],
    });
    expect(() =>
      writeSeriesProject({
        episode: svg,
        timeline,
        episodeDir: work,
        dir: out,
      }),
    ).toThrow(/\.jpg, \.png or \.webp/);
    rmSync(work, { recursive: true, force: true });
  });

  it("renders a check as the 1920×1080 stage scaled into a 640×360 page", () => {
    const work = mkdtempSync(path.join(os.tmpdir(), "series-check-"));
    const episode = episodeSchema.parse({
      ...base,
      episode: { mark: "Glimpse" },
      scenes: [card],
    });
    const timeline = {
      total: 2,
      scenes: [{ id: "s00", slug: "thumb", start: 0, dur: 2, lines: [] }],
    };
    const out = path.join(work, "project");
    writeSeriesProject({
      episode,
      timeline,
      episodeDir: work,
      dir: out,
      scale: seriesQualityFrame("check").scale,
    });
    const html = readFileSync(path.join(out, "index.html"), "utf8");
    expect(html).toContain('data-width="640" data-height="360"');
    expect(html).toContain("transform: scale(0.3333");
    expect(html).toContain("width: 1920px; height: 1080px");
    rmSync(work, { recursive: true, force: true });
  });
});

describe("render qualities", () => {
  it("renders a check at 360p and half the frames, a preview at 720p", () => {
    expect(seriesQualityFrame("check")).toEqual({
      scale: 1 / 3,
      fps: 15,
      encode: "draft",
    });
    expect(seriesQualityFrame("preview")).toEqual({
      scale: 2 / 3,
      fps: 30,
      encode: "draft",
    });
    expect(seriesQualityFrame("high")).toEqual({
      scale: 1,
      fps: 30,
      encode: "high",
    });
  });
});

describe("episode sound cues", () => {
  const ep = episodeSchema.parse({
    ...base,
    scenes: [
      base.scenes[0],
      {
        ...base.scenes[1],
        sfx: [
          [0.5, "pop", 0.4],
          [1.0, "whoosh", 0.5],
          [0.2, "stamp", 0.9],
          { line: 1, word: "second", type: "bell" },
        ],
      },
    ],
  });
  const timeline = {
    total: 10,
    scenes: [
      { id: "s01", slug: "sting", start: 0, dur: 4, lines: [] },
      {
        id: "s02",
        slug: "cold",
        start: 4,
        dur: 6,
        lines: [
          { n: 0, text: "First line here.", start: 4.5, end: 6 },
          { n: 1, text: "And a second one.", start: 6.5, end: 8.2 },
        ],
      },
    ],
  };

  it("puts cues on the episode clock, anchors words to where they are spoken and keeps the strongest", async () => {
    const { episodeCues } = await import("./score");
    const cues = episodeCues(ep, timeline);
    // The quiet pop is dropped; the stamp outranks the whoosh 0.8 s from it.
    expect(cues.map((c) => c.type)).toEqual(["stamp", "bell"]);
    expect(cues[0]!.t).toBeCloseTo(4.2, 3);
    const word = 6.5 + ("And a second one.".indexOf("second") / 17) * 1.7;
    expect(cues[1]!.t).toBeCloseTo(word, 3);
  });
});

describe("score mute moments", () => {
  const scenes = [
    {
      id: "s01",
      slug: "a",
      format: "custom",
      src: "a.html",
      mood: { level: 2, progression: "Am", pad: 0.8 },
      sfx: [[2.5, "impact", 1]],
    },
    {
      id: "s02",
      slug: "b",
      format: "custom",
      src: "b.html",
      mood: { level: 2, progression: "dark", pad: 0.8 },
      lines: [{ text: "One." }, { text: "Two." }],
    },
  ];
  const timeline = {
    total: 8,
    scenes: [
      { id: "s01", slug: "a", start: 0, dur: 4, lines: [] },
      {
        id: "s02",
        slug: "b",
        start: 4,
        dur: 4,
        lines: [
          { n: 0, text: "One.", start: 4.3, end: 5 },
          { n: 1, text: "Two.", start: 6, end: 7 },
        ],
      },
    ],
  };
  const episode = (moments: unknown[]) =>
    episodeSchema.parse({
      ...base,
      score: { bpm: 100, moments },
      scenes,
    });
  /** 16-bit stereo samples of a WAV written by the synth. */
  const pcm = (file: string) => {
    const buf = readFileSync(file);
    return new Int16Array(
      buf.buffer,
      buf.byteOffset + 44,
      (buf.length - 44) / 2,
    );
  };

  it("finds mute windows by length, by toLine and from the scene end", () => {
    const ep = episode([
      { type: "mute", scene: "s01", offset: 2, length: 1 },
      { type: "mute", scene: "s02", line: 0, toLine: 1 },
      { type: "mute", scene: "s02", from: "end", offset: -0.5 },
    ]);
    return import("./score").then(({ musicMutes }) => {
      const w = musicMutes(ep, timeline);
      expect(w[0]).toEqual([2, 3]);
      expect(w[1]![0]).toBeCloseTo(4.3, 5);
      expect(w[1]![1]).toBeCloseTo(6, 5);
      expect(w[2]![0]).toBeCloseTo(7.5, 5);
      expect(w[2]![1]).toBeCloseTo(8, 5);
    });
  });

  it("scores illustrated dialogue with auto music and respects an explicit mute", async () => {
    const { scoreEpisode } = await import("./score");
    const { draftTimeline } = await import("./draft");
    const { default: board } = await import("../../examples/series/storyboards/five-stars.json");
    const dir = mkdtempSync(path.join(os.tmpdir(), "cartoon-score-"));
    try {
      for (const music of ["auto", "none"]) {
        const { episode } = compileSeries({ ...board, music });
        await scoreEpisode(episode, draftTimeline(episode), dir);
        expect(pcm(path.join(dir, "music.wav")).some(v => v !== 0)).toBe(music === "auto");
        expect(pcm(path.join(dir, "sfx.wav")).some(v => v !== 0)).toBe(true);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("silences the music in the window, leaves it unchanged elsewhere and keeps the sound effects", async () => {
    const { scoreEpisode } = await import("./score");
    const root = mkdtempSync(path.join(os.tmpdir(), "series-mute-"));
    try {
      const plain = path.join(root, "plain");
      const muted = path.join(root, "muted");
      await scoreEpisode(episode([]), timeline, plain);
      await scoreEpisode(
        episode([{ type: "mute", scene: "s01", offset: 2, length: 1 }]),
        timeline,
        muted,
      );
      const a = pcm(path.join(plain, "music.wav"));
      const b = pcm(path.join(muted, "music.wav"));
      expect(b.length).toBe(a.length);
      const at = (s: number) => Math.round(s * 44100) * 2;
      // the music plays in the window without the mute, and is silent with it
      const loud = a.subarray(at(2), at(3)).some((v) => Math.abs(v) > 100);
      expect(loud).toBe(true);
      expect(b.subarray(at(2), at(3)).every((v) => v === 0)).toBe(true);
      // before the short fade and after the window, every sample is the same
      expect(b.subarray(0, at(1.97))).toEqual(a.subarray(0, at(1.97)));
      expect(b.subarray(at(3))).toEqual(a.subarray(at(3)));
      // the sound effects (an impact inside the window) are untouched
      expect(readFileSync(path.join(muted, "sfx.wav"))).toEqual(
        readFileSync(path.join(plain, "sfx.wav")),
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});

describe("compose scenes (no scene code)", () => {
  const scene = {
    id: "s02",
    slug: "cold",
    format: "compose",
    lines: [{ text: "One line." }],
    compose: {
      set: { type: "desk" },
      camera: [{ zoom: 1 }, { at: { line: 0 }, zoom: 1.4, focus: [960, 500] }],
      elements: [
        {
          type: "note",
          layer: "world",
          x: 560,
          y: 240,
          title: "big app idea!!",
          items: ["1. Problem: ???"],
          stamps: [
            { text: "NOBODY </script> HAS", at: { line: 0, word: "line" } },
          ],
        },
        { type: "slam", text: "NO CODE TODAY.", in: { line: 0, at: "end" } },
      ],
    },
  };

  it("validates a compose scene and renders it as data handed to the runtime", () => {
    const ep = episodeSchema.parse({ ...base, scenes: [scene] });
    const html = formatComposition(ep.scenes[0]!)!;
    expect(html).toContain('<div id="s02-stage"');
    expect(html).toContain('COMPOSE("s02", {');
    // The spec is data: text cannot close the script.
    expect(html).not.toContain("NOBODY </script>");
    expect(html).toContain("\u003c/script>");
  });

  it("rejects an unknown element type and a compose scene without its data", () => {
    const bad = {
      ...scene,
      compose: { elements: [{ type: "laser", text: "x" }] },
    };
    expect(() => episodeSchema.parse({ ...base, scenes: [bad] })).toThrow();
    const empty = { id: "s02", slug: "cold", format: "compose" };
    expect(() => episodeSchema.parse({ ...base, scenes: [empty] })).toThrow(
      /needs compose/,
    );
  });
});

describe("compose element library", () => {
  it("has a demo episode for every element type and backdrop", () => {
    const eps = [
      "examples/series/glimpse-elements-demo.json",
      "examples/series/glimpse-elements-demo-2.json",
      "examples/series/glimpse-elements-demo-3.json",
      "examples/series/glimpse-s1e01.json",
      "examples/series/stickman-demo.json",
      "examples/series/count-stars.json",
      "examples/series/print-room-notes.json",
      "examples/series/math-plot.json",
      "examples/series/field-table.json",
      "examples/series/scale-planets.json",
      "examples/series/checkout-experiment.json",
      "examples/series/vector-atlas.json",
      "examples/series/river-archive.json",
      "examples/series/harbour-notes.json",
      "examples/series/vinyl-to-saturn.json",
    ].map((f) => episodeSchema.parse(JSON.parse(readFileSync(f, "utf8"))));
    // Website demos compile from paired captures. The existing docs images
    // are JPEGs despite the filenames. Keep the portable board in memory.
    const home = (suffix: string) =>
      "data:image/jpeg;base64," +
      readFileSync(`docs/assets/reel-studio-home${suffix}.png`, "base64");
    const features = ["Create with AI", "Create production"];
    const website = siteStoryboard(
      {
        site: {
          name: "Reel Studio",
          url: "https://mohitkale.github.io/reel-studio/",
          headline: "Turn your ideas into videos",
          button: "Start with your content",
          colors: ["#8974ff"],
          features,
          tour: {
            desktop: 720 / 1280,
            phone: 844 / 390,
            targets: features.map((text, i) => ({
              kind: "tool",
              text,
              desktop: [0.069 + i * 0.463, 0.256, 0.45, 0.33],
              phone: [0.041, 0.284 + i * 0.301, 0.918, i ? 0.306 : 0.282],
            })),
          },
        },
        images: { desktop: home(""), phone: home("-mobile") },
      },
      "9:16",
    );
    eps.push(compileSeries(website).episode);
    const scenes = eps.flatMap((ep) => ep.scenes);
    const types = new Set(
      scenes.flatMap((s) =>
        [
          ...(s.compose?.elements ?? []),
          ...(expandSceneRecipes(s)?.elements ?? []),
        ].map((e) => e.type),
      ),
    );
    // recipes expand to other elements at build time (recipes.ts), so no demo draws one
    const known = elementSchema.options.flatMap((o) =>
      "shape" in o ? [o.shape.type.value] : [],
    );
    const builtIn = [
      "note",
      "icon-grid",
      "code",
      "counter",
      "aside",
      "slam",
      "roadmap",
      "text",
    ];
    for (const t of known.filter((k) => !builtIn.includes(k)))
      expect(types, `no demo uses "${t}"`).toContain(t);
    const sets = new Set(scenes.map((s) => s.compose?.set.type));
    expect(sets).toContain("night");
    expect(sets).toContain("blueprint");
  });

  it("rejects a bar chart with no bars and a diagram box without a position", () => {
    const scene = (element: unknown) => ({
      id: "s02",
      slug: "x",
      format: "compose",
      lines: [{ text: "One line." }],
      compose: { elements: [element] },
    });
    expect(() =>
      episodeSchema.parse({
        ...base,
        scenes: [scene({ type: "bars", items: [] })],
      }),
    ).toThrow();
    expect(() =>
      episodeSchema.parse({
        ...base,
        scenes: [scene({ type: "diagram", nodes: [{ text: "API" }] })],
      }),
    ).toThrow();
  });
});

describe("stickman rig", () => {
  // stickman.js is a browser script; load it into a stand-in window
  const load = () => {
    const win: Record<string, unknown> = {};
    new Function(
      "window",
      readFileSync("src/series/compose/stickman.js", "utf8"),
    )(win);
    return win as {
      STICKMAN: {
        poses: string[];
        expressions: string[];
        styles: string[];
        props: string[];
      };
      COMPOSE_SETS: Record<string, unknown>;
    };
  };

  it("draws exactly the vocabulary the schema allows", () => {
    const w = load();
    expect([...w.STICKMAN.poses].sort()).toEqual([...STICK_POSES].sort());
    expect([...w.STICKMAN.expressions].sort()).toEqual(
      [...STICK_EXPRESSIONS].sort(),
    );
    expect([...w.STICKMAN.styles].sort()).toEqual([...STICK_STYLES].sort());
    expect([...w.STICKMAN.props].sort()).toEqual([...STICK_PROPS].sort());
    for (const set of STICK_SETS) expect(w.COMPOSE_SETS).toHaveProperty(set);
  });

  it("has a demo that uses every pose, expression, style, prop and set", () => {
    const ep = episodeSchema.parse(
      JSON.parse(readFileSync("examples/series/stickman-demo.json", "utf8")),
    );
    const scenes = [
      ...ep.scenes,
      ...lookNames.flatMap(
        (name) =>
          compileSeries(
            JSON.parse(
              readFileSync(
                "examples/series/stickman-2/" + name + ".json",
                "utf8",
              ),
            ),
          ).episode.scenes,
      ),
    ];
    const skits = scenes.flatMap((s) =>
      (s.compose?.elements ?? []).flatMap((e) =>
        e.type === "skit" ? [e] : [],
      ),
    );
    const poses = new Set(
      skits.flatMap((k) => [
        ...k.cast.map((c) => c.pose),
        ...(k.do ?? []).map((d) => d.pose),
      ]),
    );
    // walking is what a move does
    for (const p of STICK_POSES.filter((x) => x !== "walk"))
      expect(poses, `no demo pose "${p}"`).toContain(p);
    const faces = new Set(
      skits.flatMap((k) => (k.do ?? []).map((d) => d.expression)),
    );
    for (const x of STICK_EXPRESSIONS)
      expect(faces, `no demo face "${x}"`).toContain(x);
    expect(new Set(ep.cast?.map((c) => c.style))).toEqual(
      new Set(STICK_STYLES),
    );
    const props = new Set(
      skits.flatMap((k) => [
        ...(k.props ?? []).map((p) => p.kind),
        ...(k.do ?? []).flatMap((d) =>
          typeof d.hold === "string" ? [d.hold] : d.hold ? [d.hold.kind] : [],
        ),
        ...k.cast.flatMap((c) =>
          typeof c.hold === "string" ? [c.hold] : c.hold ? [c.hold.kind] : [],
        ),
      ]),
    );
    for (const p of STICK_PROPS)
      expect(props, `no demo prop "${p}"`).toContain(p);
    const sets = new Set(scenes.map((s) => s.compose?.set.type));
    for (const s of STICK_SETS) expect(sets, `no demo set "${s}"`).toContain(s);
  });
});

describe("compose runtime CSS", () => {
  it("never defines the same element class twice (a clash restyles another element)", () => {
    const css = composeKitSource();
    const names = [...css.matchAll(/\.\$\{p\}-([a-z0-9]+)\s*\{/g)].map(
      (m) => m[1],
    );
    const twice = names.filter((n, i) => names.indexOf(n) !== i);
    expect(twice).toEqual([]);
  });

  it("draws icon-grid icons through the same lookup as every other icon", () => {
    // COMPOSE_ICONS names (person, bell, lock) drew blank when the grid called the kit's ICON directly.
    const src = readFileSync("src/series/compose/runtime.js", "utf8");
    const grid = /"icon-grid": \([\s\S]*?\n {4}code:/.exec(src)![0];
    expect(grid).toContain("HELP.icon(");
    expect(grid).not.toMatch(/[^.]ICON\(/);
  });
});

describe("series voicing batches (kokoro_onnx port)", () => {
  it("cuts phonemes only at punctuation into batches under 510", async () => {
    const { splitPhonemes, phonemesOf } = await import("./voice");
    const clause = "a".repeat(200);
    const batches = splitPhonemes(`${clause}, ${clause}. ${clause}; end`);
    expect(batches).toEqual([`${clause}, ${clause}.`, `${clause}; end`]);
    expect(batches.every((b) => b.length < 510)).toBe(true);
    // punctuation stays between phonemized runs, and Kokoro's symbol fixes apply
    const ph = await phonemesOf("Hi, there.", async (t) => `[${t.trim()}r]`);
    expect(ph).toBe("[Hiɹ], [theɹeɹ].");
  });
});

describe("compose code panel", () => {
  // The runtime is a browser script; run its esc + highlight on their own.
  const src = readFileSync("src/series/compose/runtime.js", "utf8");
  const esc = /const esc = \(s\) =>[\s\S]*?;\n/.exec(src)![0];
  const fn = /function highlight\(line\) \{[\s\S]*?\n  \}\n/.exec(src)![0];
  const highlight = new Function(`${esc}${fn}return highlight;`)() as (
    l: string,
  ) => string;

  it("colours strings that hold keywords without breaking the markup", () => {
    const out = highlight('  "from": "you", class: 1');
    expect(out).toBe(
      '  <span class="s">"from"</span>: <span class="s">"you"</span>, <span class="k">class</span>: 1',
    );
    expect(highlight("await upload(post)")).toBe(
      '<span class="k">await</span> <span class="f">upload</span>(post)',
    );
  });
});
