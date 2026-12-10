import { withSourceCards } from "./evidence";
// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { findSeriesFormat, formatOutline } from "./catalog";
import { expandRecipe } from "./compose/recipes";
import { frameBox } from "./compose/recipes-packs";
import { PACK_RECIPES, recipeSchema } from "./compose/schema";
import { buildScriptPrompt, episodeFromScript } from "./plan";
import { draftSceneTiming } from "./preview";
import { seriesAddons, seriesMediaFiles } from "./project";
import { episodeSchema } from "./schema";
import { SERIES_ASPECTS } from "./aspect";

const load = (file: string) =>
  episodeSchema.parse(JSON.parse(readFileSync(file, "utf8")));

type Placed = Record<string, unknown>;
/** Every placed element with a box stays inside the frame's safe box. */
function inside(els: unknown[], aspect: (typeof SERIES_ASPECTS)[number]) {
  const B = frameBox(aspect);
  for (const raw of els) {
    const e = raw as Placed;
    if (typeof e.x !== "number" || typeof e.y !== "number") continue;
    // a centred element's x is its middle
    const x =
      e.anchor === "center" && typeof e.w === "number" ? e.x - e.w / 2 : e.x;
    expect(x).toBeGreaterThanOrEqual(B.l - 1);
    expect(e.y).toBeGreaterThanOrEqual(B.t - 1);
    if (typeof e.w === "number") expect(x + e.w).toBeLessThanOrEqual(B.r + 1);
    if (typeof e.h === "number") expect(e.y + e.h).toBeLessThanOrEqual(B.b + 1);
  }
}

describe("format packs: chat story", () => {
  const chat = recipeSchema.parse({
    type: "recipe",
    recipe: "chat",
    title: "The missing cake",
    theme: "whatsapp",
    twist: { at: { line: 2 } },
  });

  it("lays the chat out inside the safe box of every frame", () => {
    for (const aspect of SERIES_ASPECTS)
      for (const layout of [1, 2] as const) {
        const els = expandRecipe(
          { ...chat, layout },
          { id: "s02", lines: 3 },
          0,
          aspect,
        );
        const m = els.find((e) => e.type === "messenger") as unknown as Placed;
        expect(m).toMatchObject({ theme: "whatsapp", in: { line: 0 } });
        // a phone on a wide frame, the full screen on a tall one
        expect(m.frame).toBe(aspect === "16:9" ? "phone" : "full");
        inside(els, aspect);
      }
  });

  it("loads chat.js only for episodes with a messenger", () => {
    expect(seriesAddons(load("examples/series/chat-story-demo.json"))).toEqual([
      "sets.js",
      "chat.js",
    ]);
    expect(
      seriesAddons(load("examples/series/recipes-demo.json")),
    ).not.toContain("chat.js");
  });

  it("is a format with a cast field, a guide and its own prompt", () => {
    const f = findSeriesFormat("chat-story")!;
    expect(f.prompt).toBe("series-chat");
    expect(f.fields.map((x) => x.key)).toContain("cast");
    const outline = formatOutline(f, {
      title: "Cake",
      topic: "a roommate ate the cake",
      cast: "Mia, Sam",
    });
    expect(outline).toContain('"chat" recipe');
    expect(outline).toContain("Cast: Mia, Sam");
  });

  it("plans a story spoken by the example's cast, in its frame", () => {
    const base = load("examples/series/chat-story-demo.json");
    const outline = {
      title: "Cake",
      text: "# Cake · 1:00\nA twist.",
      facts: [],
    };
    const prompt = buildScriptPrompt({ outline, base });
    expect(prompt).toContain('"mia": Mia');
    expect(prompt).not.toContain("One narrator");
    const script = {
      thumb: { lines: ["WHO ATE", "THE CAKE"] },
      scenes: Array.from({ length: 6 }, (_, i) => ({
        slug: `chat-${i + 1}`,
        title: "The cake",
        lines: [{ text: "Where is it?", who: "mia" }],
        visual: "A chat recipe.",
      })),
    };
    const ep = episodeFromScript({ script, outline, base });
    expect(ep.cast?.map((c) => c.id)).toEqual(["mia", "sam"]);
    expect(ep.episode.aspect).toBe("9:16");
    expect(episodeSchema.safeParse(ep).success).toBe(true);
  });
});

describe("format packs", () => {
  it("each pack recipe is used by a bundled example", () => {
    const used = new Set(
      readdirSync("examples/series")
        .filter((f) => f.endsWith(".json"))
        .flatMap((f) =>
          withSourceCards(load(`examples/series/${f}`)).scenes.flatMap((s) =>
            (s.compose?.elements ?? []).flatMap((e) =>
              e.type === "recipe" ? [e.recipe] : [],
            ),
          ),
        ),
    );
    for (const r of PACK_RECIPES) expect(used, r).toContain(r);
  });
});

describe("format packs: story narration", () => {
  const story = recipeSchema.parse({
    type: "recipe",
    recipe: "story",
    title: "Who broke the build?",
    community: "c/OfficeTales",
    clip: "media/run.mp4",
    source: "written for this test",
    credit: "Reel Studio",
  });

  it("lays the post (and a clip beside or under it) inside every frame", () => {
    for (const aspect of SERIES_ASPECTS)
      for (const layout of [1, 2] as const) {
        const els = expandRecipe(
          { ...story, layout },
          { id: "s01", lines: 4 },
          0,
          aspect,
        );
        expect(els.map((e) => e.type)).toEqual(["media", "post"]);
        expect(els[1]).toMatchObject({ source: "written for this test" });
        inside(els, aspect);
      }
  });

  it("loads story.js for a post or the satisfying set, and media.js for a recipe's clip", () => {
    const demo = load("examples/series/story-demo.json");
    expect(seriesAddons(demo)).toEqual(["story.js"]);
    const withClip = structuredClone(demo);
    withClip.scenes[0]!.compose!.elements = [story];
    expect(seriesAddons(withClip)).toEqual(["media.js", "story.js"]);
    expect(seriesMediaFiles(withClip)).toEqual(["media/run.mp4"]);
  });
});

describe("format packs: quiz", () => {
  const quiz = recipeSchema.parse({
    type: "recipe",
    recipe: "quiz",
    question: "Which planet has the shortest day?",
    options: [{ text: "Mercury" }, { text: "Jupiter" }, { text: "Mars" }],
    answer: 1,
    comment: "Comment your score",
  });

  it("reveals on the last line and ends on the comment prompt, in every frame", () => {
    for (const aspect of SERIES_ASPECTS) {
      const els = expandRecipe(quiz, { id: "s01", lines: 3 }, 0, aspect);
      expect(els[0]).toMatchObject({
        type: "quiz",
        answer: 1,
        revealAt: { line: 2 },
      });
      expect(els[0]).not.toHaveProperty("comment");
      expect(els[1]).toMatchObject({
        type: "badge",
        text: "Comment your score",
        in: { line: 2, at: "end" },
      });
      inside(els, aspect);
    }
  });

  it("takes true/false without options and no answer for would-you-rather", () => {
    expect(
      recipeSchema.safeParse({
        type: "recipe",
        recipe: "quiz",
        variant: "tf",
        question: "Honey never goes off.",
        answer: 0,
      }).success,
    ).toBe(true);
    expect(
      recipeSchema.safeParse({ ...quiz, options: [{ text: "only one" }] })
        .success,
    ).toBe(false);
    expect(seriesAddons(load("examples/series/quiz-demo.json"))).toContain(
      "quiz.js",
    );
  });
});

describe("format packs: top-N and facts", () => {
  it("counts down with a ladder, and lays out a fact with its hook, in every frame", () => {
    const place = recipeSchema.parse({
      type: "recipe",
      recipe: "countdown",
      n: 2,
      of: 5,
      title: "Cheetah",
      past: ["Horse", "Lion", "Pronghorn"],
    });
    const fact = recipeSchema.parse({
      type: "recipe",
      recipe: "fact",
      fact: "An octopus has three hearts: two for the gills, one for the body.",
      icon: "bulb",
      source: "a textbook",
      hook: "Watch again: count the hearts",
    });
    for (const aspect of SERIES_ASPECTS) {
      const [rank] = expandRecipe(place, { id: "s01", lines: 2 }, 0, aspect);
      expect(rank).toMatchObject({ type: "rank", n: 2, of: 5 });
      inside([rank], aspect);
      const els = expandRecipe(fact, { id: "s02", lines: 3 }, 0, aspect);
      expect(els.map((e) => e.type)).toEqual([
        "badge",
        "prop",
        "text",
        "text",
        "badge",
      ]);
      expect(els.at(-1)).toMatchObject({
        style: "cta",
        in: { line: 2, at: "end" },
      });
      inside(els, aspect);
    }
    expect(seriesAddons(load("examples/series/topn-demo.json"))).toEqual([
      "props.js",
      "sets.js",
      "topn.js",
    ]);
  });
});

describe("format packs: data race", () => {
  it("takes rows or csv, and lays out under its title in every frame", () => {
    const race = recipeSchema.parse({
      type: "recipe",
      recipe: "race",
      title: "Cups sold (demo data)",
      csv: "entity,period,value\nA,Jan,1\nB,Jan,2\nA,Feb,3\nB,Feb,2",
      commentary: [{ period: "Feb", text: "A takes the lead" }],
    });
    for (const aspect of SERIES_ASPECTS) {
      const els = expandRecipe(race, { id: "s01", lines: 2 }, 0, aspect);
      expect(els.map((e) => e.type)).toEqual(["title", "race"]);
      expect(els[1]).toMatchObject({ csv: (race as { csv?: string }).csv });
      inside(els, aspect);
    }
    expect(
      recipeSchema.safeParse({ type: "recipe", recipe: "race", title: "x" })
        .success,
    ).toBe(false);
    expect(seriesAddons(load("examples/series/race-demo.json"))).toEqual([
      "race.js",
    ]);
  });
});

describe("format packs: iceberg", () => {
  it("reuses the iceberg art, reveals a tier per line and sinks in 16:9", () => {
    const r = recipeSchema.parse({
      type: "recipe",
      recipe: "iceberg",
      title: "The iceberg of loading a page",
      tiers: [
        { name: "Surface", depth: "0 M", items: ["Tabs"] },
        { name: "DNS" },
        { name: "TLS" },
        { name: "Cables", depth: "THE ABYSS" },
      ],
    });
    const wide = expandRecipe(r, { id: "s01", lines: 4 }, 0, "16:9");
    const berg = wide.find((e) => e.type === "iceberg") as unknown as Placed;
    expect(berg).toMatchObject({ water: true, reveal: { length: 5 } });
    // the deeper tiers move the whole view up
    expect((berg.moves as unknown[]).length).toBeGreaterThan(0);
    for (const aspect of ["9:16", "1:1"] as const) {
      const els = expandRecipe(r, { id: "s01", lines: 4 }, 0, aspect);
      const names = els.filter((e) => e.type === "title").slice(1);
      expect(names.map((e) => (e as { text: string }).text)).toEqual([
        "SURFACE",
        "DNS",
        "TLS",
        "CABLES",
      ]);
      // one tier at a time under the berg
      expect(names[0]).toMatchObject({ in: { line: 0 }, out: { line: 1 } });
    }
  });
});

describe("format packs: whiteboard", () => {
  const r = recipeSchema.parse({
    type: "recipe",
    recipe: "whiteboard",
    title: "How a message travels",
    steps: [
      { text: "You hit send", icon: "iphone" },
      { text: "The cell tower", icon: "globe" },
      { text: "The servers", icon: "server" },
      { text: "Locked", icon: "lock" },
      { text: "Delivered" },
    ],
    circle: 3,
  });

  it("draws the title, then per step an arrow, the icon and the label, in a box that fits", () => {
    for (const aspect of SERIES_ASPECTS) {
      const els = expandRecipe(r, { id: "s01", lines: 5 }, 0, aspect);
      expect(els).toHaveLength(1);
      inside(els, aspect);
      const sk = els[0] as unknown as {
        type: string;
        w: number;
        h: number;
        items: Array<{ draw: string; x: number; y: number; at?: unknown }>;
      };
      expect(sk.type).toBe("sketch");
      expect(sk.items.map((i) => i.draw)).toEqual([
        "text",
        "underline",
        "icon",
        "text",
        ...Array(3).fill(["arrow", "icon", "text"]).flat(),
        "arrow",
        "text",
        "circle",
      ]);
      // each arrow comes in on its step's line; every item sits in the box
      expect(
        sk.items.filter((i) => i.draw === "arrow").map((i) => i.at),
      ).toEqual([1, 2, 3, 4].map((line) => ({ line })));
      for (const i of sk.items) {
        expect(i.x).toBeGreaterThanOrEqual(0);
        expect(i.x).toBeLessThanOrEqual(sk.w);
        expect(i.y).toBeGreaterThanOrEqual(0);
        expect(i.y).toBeLessThanOrEqual(sk.h);
      }
    }
  });

  it("loads sketch.js for a sketch or the whiteboard set, and no other page does", () => {
    const ep = load("examples/series/whiteboard-demo.json");
    expect(seriesAddons(ep)).toContain("sketch.js");
    const story = load("examples/series/story-demo.json");
    expect(seriesAddons(story)).not.toContain("sketch.js");
    const onlySet = load("examples/series/story-demo.json");
    onlySet.scenes[0]!.compose!.set = { type: "whiteboard" };
    expect(seriesAddons(onlySet)).toContain("sketch.js");
  });
});

describe("format packs: documentary", () => {
  it("lays a dateline over a photo with the film look, or over a map that flies there", () => {
    const photo = recipeSchema.parse({
      type: "recipe",
      recipe: "dateline",
      date: "20 DECEMBER 1990",
      place: "The first web page",
      photo: "media/archive-desk.jpg",
      card: "card",
    });
    for (const aspect of SERIES_ASPECTS) {
      const els = expandRecipe(photo, { id: "s01", lines: 2 }, 0, aspect);
      expect(els.map((e) => e.type)).toEqual(["media", "archival", "dateline"]);
      expect(els[1]).toMatchObject({ tone: "sepia" });
      const card = els[2] as unknown as Placed;
      expect(card).toMatchObject({ style: "card" });
      inside([card], aspect);
    }
    const map = recipeSchema.parse({
      type: "recipe",
      recipe: "dateline",
      date: "MARCH 1989",
      place: "CERN, Geneva",
      map: { lon: 6.05, lat: 46.23, label: "CERN" },
    });
    const els = expandRecipe(map, { id: "s01", lines: 2 }, 0, "16:9");
    expect(els.map((e) => e.type)).toEqual(["atlas", "archival", "dateline"]);
    expect(els[0]).toMatchObject({
      stops: [{ lon: 6.05, zoom: 8, label: "CERN" }],
    });
    expect(els[1]).toMatchObject({ tone: "none" });
  });

  it("puts a chronicle's events on the lines, down the frame in 9:16", () => {
    const r = recipeSchema.parse({
      type: "recipe",
      recipe: "chronicle",
      title: "From a proposal to everyone",
      events: [
        { date: "1989", text: "A proposal" },
        { date: "1990", text: "The first page" },
        { date: "1993", text: "Free for all" },
      ],
    });
    for (const aspect of SERIES_ASPECTS) {
      const els = expandRecipe(r, { id: "s01", lines: 3 }, 0, aspect);
      const ch = els.find(
        (e) => e.type === "chronicle",
      ) as unknown as Placed & {
        events: Array<{ at: unknown }>;
      };
      expect(ch.events.map((e) => e.at)).toEqual([
        { line: 0 },
        { line: 1 },
        { line: 2 },
      ]);
      expect(ch.direction).toBe(aspect === "9:16" ? "down" : undefined);
      inside([ch], aspect);
      expect(els.at(-1)).toMatchObject({ type: "archival", tone: "none" });
    }
  });

  it("loads docu.js for its elements or the archive set, and copies the photo", () => {
    const ep = load("examples/series/docu-demo.json");
    expect(seriesAddons(ep)).toContain("docu.js");
    expect(seriesAddons(ep)).toContain("media.js");
    expect(seriesMediaFiles(ep)).toContain("media/archive-desk.jpg");
    expect(seriesAddons(load("examples/series/quiz-demo.json"))).not.toContain(
      "docu.js",
    );
  });
});

describe("format packs: motivation and calm", () => {
  it("centres a verse in its band, with a breathing guide under it when asked", () => {
    for (const aspect of SERIES_ASPECTS) {
      const plain = expandRecipe(
        recipeSchema.parse({ type: "recipe", recipe: "verse", by: "Demo" }),
        { id: "s01", lines: 2 },
        0,
        aspect,
      );
      expect(plain.map((e) => e.type)).toEqual(["verse"]);
      // no text: the spoken lines are the quote
      expect(plain[0]).not.toHaveProperty("text");
      inside(plain, aspect);
      const both = expandRecipe(
        recipeSchema.parse({
          type: "recipe",
          recipe: "verse",
          text: "Let the rain do the busy work for a while.",
          breathe: true,
        }),
        { id: "s01", lines: 0 },
        0,
        aspect,
      );
      expect(both.map((e) => e.type)).toEqual(["verse", "breathe"]);
      inside(both, aspect);
      const [v, b] = both as unknown as Array<{ y: number; h?: number }>;
      expect(v!.y + v!.h!).toBeLessThanOrEqual(b!.y + 1);
    }
  });

  it("holds a scene with no lines for as long as asked, in every estimate", () => {
    const ep = load("examples/series/calm-demo.json");
    const held = ep.scenes.find((s) => s.id === "s02")!;
    expect(held.lines).toEqual([]);
    expect(draftSceneTiming(held).dur).toBe(24);
    // a short scene with lines is unchanged, a hold only ever lengthens it
    const s01 = ep.scenes[0]!;
    expect(draftSceneTiming({ ...s01, hold: 1 }).dur).toBe(
      draftSceneTiming(s01).dur,
    );
    expect(seriesAddons(ep)).toContain("calm.js");
    expect(seriesAddons(load("examples/series/race-demo.json"))).not.toContain(
      "calm.js",
    );
  });
});

describe("format packs: POV and the comparison formats", () => {
  const r = recipeSchema.parse({
    type: "recipe",
    recipe: "pov",
    pov: "you push to main at 5 pm on a Friday",
    beats: [
      { text: "Tests pass", emoji: "✅" },
      { text: "Bag packed", emoji: "🎒" },
    ],
    twist: { text: "On call: you" },
  });

  it("shows the situation, then one beat at a time and the twist on its own line", () => {
    for (const aspect of SERIES_ASPECTS) {
      const els = expandRecipe(r, { id: "s01", lines: 3 }, 0, aspect);
      inside(els, aspect);
      expect(els[0]).toMatchObject({ type: "badge", text: "POV" });
      const beatsIn = els
        .filter((e) => e.type === "text" && e.color === "paper")
        .slice(1);
      // each beat leaves when the next comes in
      expect(beatsIn.map((e) => [e.in, e.out])).toEqual([
        [{ line: 0 }, { line: 1 }],
        [{ line: 1 }, { line: 2 }],
      ]);
      expect(els.at(-1)).toMatchObject({ type: "slam", in: { line: 2 } });
    }
  });

  it("packages versus, before-after, myth-fact and pov as formats with prompts and examples", () => {
    for (const id of ["versus", "before-after", "myth-fact", "pov"]) {
      const f = findSeriesFormat(id)!;
      expect(f.prompt).toBe(`series-${id}`);
      expect(f.guide).toBeTruthy();
      const ep = load(`examples/series/${f.examples[0]!.id}.json`);
      const used = ep.scenes.flatMap((s) =>
        (s.compose?.elements ?? []).map((e) =>
          e.type === "recipe" ? e.recipe : e.type,
        ),
      );
      expect(used).toContain(id);
    }
  });
});
