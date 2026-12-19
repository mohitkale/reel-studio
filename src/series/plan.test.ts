// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { RECIPE_NAMES, elementSchema } from "./compose/schema";
import { parseSeriesOutline } from "./outline";
import {
  buildScenePrompt,
  buildScriptPrompt,
  elementCatalog,
  recipeCatalog,
  episodeFromScript,
  normaliseSceneReply,
  sceneReplySchema,
  seriesScriptSchema,
  similarScenes,
} from "./plan";
import { OUTLINE, SCRIPT } from "./plan.fixtures";
import { episodeSchema } from "./schema";

const base = episodeSchema.parse(
  JSON.parse(readFileSync("examples/series/glimpse-s1e02.json", "utf8")),
);
const e1 = episodeSchema.parse(
  JSON.parse(readFileSync("examples/series/glimpse-s1e01.json", "utf8")),
);

describe("outline", () => {
  it.each(["45 seconds", "45s", "45 sec", "45-second", "0:45"])("recognises %s without adding it to the title", (time) => {
    const outline = parseSeriesOutline("# One face, two names (" + time + ")");
    expect(outline).toMatchObject({ title: "One face, two names", seconds: 45 });
    expect(buildScriptPrompt({ outline, base })).toContain("Aim for 45 seconds");
  });

  it("understands a duration line and ignores unrelated time facts", () => {
    expect(parseSeriesOutline("# Demo\nDuration: 1 minute and 15 seconds").seconds).toBe(75);
    expect(parseSeriesOutline("# Demo\nCovers: The clock stopped for 45 seconds.").seconds).toBeUndefined();
  });

  it("reads an EP.md outline", () => {
    const o = parseSeriesOutline(OUTLINE);
    expect(o).toMatchObject({
      code: "S1E03",
      season: 1,
      number: 3,
      title: "The Engine Room",
      seconds: 329,
      call: "ship small many times a day, or one big release a month?",
      letter: "E",
      facts: [
        {
          claim: "Deploys backend code 30–50 times a day",
          source: "Instagram Engineering (2016)",
        },
      ],
    });
    expect(o.covers).toMatch(/^what happens in one tap/);
    expect(o.covers).not.toMatch(/Recap/);
    expect(o.cliffhanger).toMatch(/^10,000 overnight sign-ups/);
  });

  it("takes a free-form outline with only a title", () => {
    const o = parseSeriesOutline(
      "Why passwords are dying\nPasskeys, phones, 4 min",
    );
    expect(o.title).toBe("Why passwords are dying");
    expect(o.seconds).toBe(240);
    expect(o.facts).toEqual([]);
  });
});

describe("script", () => {
  const outline = parseSeriesOutline(OUTLINE);

  it("asks for the right length, the recurring scenes and the JSON shape", () => {
    const prompt = buildScriptPrompt({ outline, base });
    expect(prompt).toContain(OUTLINE);
    expect(prompt).toContain("About 905 words");
    expect(prompt).toContain('slug "recap"');
    expect(prompt).toContain("ship small many times a day");
    expect(prompt).toContain(
      "Previously on Glimpse. We turned a napkin sketch",
    );
    expect(prompt).toContain("DAY (it ended the last episode at 50)");
    expect(prompt).toContain('"thumb"');
  });

  it("makes a valid episode that renders as a rough cut", () => {
    expect(seriesScriptSchema.parse(SCRIPT)).toBeTruthy();
    const ep = episodeSchema.parse(
      episodeFromScript({ script: SCRIPT, outline, base }),
    );
    expect(ep.scenes.map((s) => `${s.id}:${s.slug}:${s.format}`)).toEqual([
      "s00:thumb:thumb",
      "s01:sting:sting",
      "s02:recap:compose",
      "s03:cold:compose",
      "s04:api:compose",
      "s05:cache:compose",
      "s06:call:compose",
      "s07:cliff:compose",
      "s08:end:end",
    ]);
    expect(ep.episode).toMatchObject({
      mark: "Glimpse · S1 · E03 · The Engine Room",
      markFrom: "s02",
      markTo: "s06",
      noCaps: ["s08"],
    });
    // the counters carry on from E02 and move where the script says
    expect(ep.episode.hud).toEqual([
      {
        label: "DAY",
        keys: [
          ["s02", 51],
          ["s05", 53],
        ],
      },
      { label: "CODEBASES", keys: [["s02", 1]] },
    ]);
    expect(ep.scenes[0]!.data).toMatchObject({
      lines: ["ONE TAP", "TEN SERVERS"],
      kicker: "GLIMPSE · S1 E03",
      expression: "shock",
    });
    expect(ep.scenes[1]!.data).toEqual({
      kicker: "S1 · E03",
      sub: "THE ENGINE ROOM",
    });
    expect(ep.scenes[8]).toMatchObject(
      base.scenes.find((s) => s.format === "end")!.data
        ? { lines: base.scenes.at(-1)!.lines }
        : {},
    );
    expect(ep.voice).toEqual(base.voice);
    // the title card shows the scene's title on its first line
    const card = ep.scenes[4]!.compose!.elements.map((e) => e.type);
    expect(card).toEqual(["kicker", "title", "text"]);
  });

  it("rejects a script that breaks the shape, with paths", () => {
    const bad = seriesScriptSchema.safeParse({
      thumb: { lines: ["ONE"] },
      scenes: [{ slug: "Bad Slug", title: "x", lines: [], visual: "" }],
    });
    expect(bad.success).toBe(false);
    const paths = bad.error!.issues.map((i) => i.path.join("."));
    expect(paths).toEqual(
      expect.arrayContaining([
        "thumb.lines",
        "scenes.0.slug",
        "scenes.0.lines",
        "scenes",
      ]),
    );
  });
});

describe("scene visuals", () => {
  it("lists every element type with its own fields", () => {
    const catalog = elementCatalog();
    // every element type but the recipe, which recipeCatalog lists one by one
    const types =
      (elementSchema as unknown as { options: unknown[] }).options.length - 1;
    expect(catalog.split("\n").filter((l) => l.startsWith("- "))).toHaveLength(
      types,
    );
    expect(
      recipeCatalog()
        .split("\n")
        .filter((l) => l.startsWith("- ")),
    ).toHaveLength(RECIPE_NAMES.length);
    expect(catalog).toMatch(
      /- diagram: style \(blueprint\|dark\).*nodes\[\]\{id, text/,
    );
    expect(catalog).toMatch(/^Every element also takes: x, y,/);
  });

  it("picks finished scenes that match the role and the words", () => {
    const library = [...e1.scenes, ...base.scenes];
    const recap = similarScenes(
      { slug: "recap", lines: [{ text: "Previously on Glimpse." }], brief: "" },
      library,
    );
    expect(recap[0]!.slug).toBe("recap");
    const blueprint = similarScenes(
      {
        slug: "engine",
        lines: [{ text: "Behind the API gateway, services and a database." }],
        brief: "the blueprint diagram with the gateway and services",
      },
      library,
    );
    expect(blueprint.map((s) => s.slug)).toContain("blueprint");
  });

  it("gives the writer the exact lines, the brief, the elements and examples", () => {
    const ep = episodeFromScript({
      script: SCRIPT,
      outline: parseSeriesOutline(OUTLINE),
      base,
    });
    const prompt = buildScenePrompt({
      episode: episodeSchema.parse(ep),
      sceneId: "s05",
      brief: "A fridge by the door; the popular post is inside.",
      examples: [base.scenes[2]!],
      guide: "### Compose scenes\nThe frame is 1920 × 1080.",
    });
    expect(prompt).toContain("  0: A cache is the fridge by the door.");
    expect(prompt).toContain(
      "A fridge by the door; the popular post is inside.",
    );
    expect(prompt).toContain('Before it: s04 "api"');
    expect(prompt).toContain('After it: s06 "call"');
    expect(prompt).toContain("- diagram:");
    expect(prompt).toContain('"slug":"recap"');
  });

  it("accepts { compose, sfx } or a bare compose object", () => {
    const compose = {
      set: { type: "dark" },
      elements: [{ type: "title", text: "Hi" }],
    };
    expect(sceneReplySchema.parse(normaliseSceneReply(compose))).toMatchObject({
      compose: { elements: [{ type: "title" }] },
    });
    const both = sceneReplySchema.parse(
      normaliseSceneReply({
        compose,
        sfx: [{ line: 0, word: "Hi", type: "pop" }],
      }),
    );
    expect(both.sfx).toHaveLength(1);
  });
});

describe("stickman skits", () => {
  const pilot = episodeSchema.parse(
    JSON.parse(readFileSync("examples/series/stickman-pilot.json", "utf8")),
  );
  const outline = parseSeriesOutline(
    "# Why are passwords hashed? · 2:00\nCovers: hashing, salt, a breach.",
  );
  const script = {
    thumb: { lines: ["WHY HASH", "PASSWORDS?"], highlight: ["PASSWORDS?"] },
    scenes: [
      ["cold-open", "office", "bob", "We got breached. Are the passwords out?"],
      ["hashing", "a server room with racks", "ana", "Only their hashes."],
      ["salt", "a coffee shop", "bob", "So what is salt?"],
      ["habits", "on stage", "ana", "Use a slow hash, with salt."],
      ["tease", "street", "bob", "Next time: passkeys."],
      ["end-tag", "office", "ana", "Bye."],
    ].map(([slug, where, who, text]) => ({
      slug: slug!,
      title: slug!.toUpperCase(),
      lines: [
        { who: who!, text: text! },
        { who: who === "ana" ? "bob" : "ana", text: "Okay." },
      ],
      visual: `In the ${where}.`,
    })),
  };

  it("writes a dialogue prompt with the cast and their personalities", () => {
    const prompt = buildScriptPrompt({ outline, base: pilot });
    expect(prompt).toContain("stickman skit");
    expect(prompt).toContain('"ana": Ana, a classic stickman');
    expect(prompt).toContain("Junior developer");
    expect(prompt).toContain("bob: Ana! The site is down.");
    expect(prompt).not.toContain('slug "recap"');
  });

  it("makes a talking rough cut: a title card, skits on the sets the briefs name, an end card", () => {
    const ep = episodeSchema.parse(
      episodeFromScript({
        script: seriesScriptSchema.parse(script),
        outline,
        base: pilot,
      }),
    );
    expect(ep.series).toBe("stickman");
    expect(ep.cast?.map((c) => c.id)).toEqual(["ana", "bob"]);
    expect(
      ep.scenes[0]!.compose!.elements.find((e) => e.type === "title"),
    ).toMatchObject({ highlight: ["PASSWORDS"] });
    expect(ep.scenes[0]).toMatchObject({
      slug: "title",
      format: "compose",
      data: { thumbnail: true },
    });
    expect(ep.scenes.map((s) => s.compose?.set.type)).toEqual([
      "office",
      "office",
      "server-room",
      "coffee-shop",
      "stage",
      "street",
      "office",
      undefined,
    ]);
    const skit = ep.scenes[2]!.compose!.elements.find((e) => e.type === "skit");
    expect(skit).toMatchObject({ cast: [{ id: "ana" }, { id: "bob" }] });
    expect(ep.scenes[2]!.lines[0]!.who).toBe("ana");
    expect(ep.scenes.at(-1)!.format).toBe("end");
    expect(ep.episode.hud).toEqual([]);
  });

  it("asks for a scene's skit with the vocabulary and the cast", () => {
    const ep = episodeSchema.parse(
      episodeFromScript({
        script: seriesScriptSchema.parse(script),
        outline,
        base: pilot,
      }),
    );
    const prompt = buildScenePrompt({
      episode: ep,
      sceneId: "s02",
      brief: "Ana points at a hash on the whiteboard.",
      examples: pilot.scenes.slice(5, 6),
      guide: "GUIDE",
    });
    expect(prompt).toContain("THE SKIT");
    expect(prompt).toContain("facepalm");
    expect(prompt).toContain("server-room");
    expect(prompt).toContain("0: ana: Only their hashes.");
    expect(prompt).not.toContain("10 to 35 elements");
  });

  it("finds lines without a speaker or with one outside the cast", async () => {
    const { skitScriptIssues } = await import("./skit-plan");
    const bad = structuredClone(script);
    delete (bad.scenes[0]!.lines[0] as { who?: string }).who;
    bad.scenes[1]!.lines[1]!.who = "zed";
    expect(skitScriptIssues(bad, pilot.cast!).map((i) => i.path)).toEqual([
      "scenes.0.lines.0.who",
      "scenes.1.lines.1.who",
    ]);
  });
});
