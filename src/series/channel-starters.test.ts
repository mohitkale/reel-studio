import { expect, it } from "vitest";
import { frameBox } from "./compose/recipes-packs";
import { expandSceneRecipes } from "./compose/recipes";
import { recipeSchema } from "./compose/schema";
import { seriesAddons } from "./project";
import { compileSeries } from "./compile";
import { starterContinuation } from "./continue-channels";
import { draftSceneTiming, scenePreviewPage } from "./preview";
import { episodeSchema } from "./schema";
import { missingCueWords } from "./line-edits";
import { productionFindings } from "./production-review";
import { SERIES_ASPECTS } from "./aspect";
import {
  exampleCopy,
  starterBoard,
  starters,
  defaultStyle,
  starterExamples,
  searchStarters,
  suggestStarter,
} from "./channel-starters";

it.each(starters)(
  "builds $name in every frame without production warnings",
  (s) => {
    const sample = starterExamples(s.id);
    expect(sample).toMatchObject({
      sampleJson: starterBoard(s, exampleCopy(s), defaultStyle(s)),
    });
    for (const format of SERIES_ASPECTS) {
      const b = starterBoard(
        s,
        exampleCopy(s),
        { ...defaultStyle(s), format },
        "The Weekly",
      );
      const { episode } = compileSeries(b);
      expect(episode.scenes).toHaveLength(3);
      const box = frameBox(format);
      const cover = expandSceneRecipes(episode.scenes[0], format);
      expect(cover?.elements).toMatchObject([
        {
          type: "illustrated-title",
          layer: "screen",
          x: box.l,
          y: box.t,
          w: box.w,
          h: box.h,
          illustration: { subject: s.id, episode: 1 },
        },
      ]);
      expect(seriesAddons(episode)).toContain("illustrated-title.js");
      expect(episode.episode.aspect).toEqual(format);
      expect(productionFindings(episode)).toEqual([]);
      expect(episode.channel?.continuation.number).toBe(1);
    }
  },
);
it("rejects missing, ambiguous and too long inputs instead of clipping the story", () => {
  const s = starters[0],
    style = defaultStyle(s),
    copy = exampleCopy(s);
  for (const points of [
    [],
    ["too", "few"],
    ["one", "ONE", "three"],
    ["one", "two", ""],
    ["x".repeat(17), "two", "three"],
  ])
    expect(() => starterBoard(s, { ...copy, points }, style)).toThrow();
  expect(() => starterBoard(s, copy, style, "../desk")).toThrow();
  expect(() =>
    starterBoard(s, copy, { ...style, handle: "x".repeat(41) }),
  ).toThrow(/handle/);
  expect(() =>
    starterBoard(s, copy, { ...style, handle: "first\nsecond" }),
  ).toThrow(/handle/);
  expect(starterBoard(s, copy, style).pack.channel).toBeUndefined();
});

it("separates the diagram, caption and spoken cue without changing compact Storyboard v1", () => {
  const tech = starters.find((s) => s.id === "tech")!;
  const copy = {
    ...exampleCopy(tech),
    points: ["Select", "Record", "Publish"],
  };
  const style = defaultStyle(tech);
  const original = starterBoard(tech, copy, style, "Daily");
  expect(
    starterBoard(
      tech,
      { ...copy, spoken: ["", "  ", ""] },
      style,
      "Daily",
      undefined,
      original.pack.channel!.profile.id,
    ),
  ).toEqual(original);
  const legacy = compileSeries(original).episode;
  expect(legacy.scenes[1].lines[0].text).toBe("Select. Record. Publish.");
  const line = "Record a voiceover for this step.";
  const edited = starterBoard(
    tech,
    { ...copy, spoken: ["", line, ""] },
    style,
    "Daily",
  );
  expect(edited.version).toBe(1);
  const saved = compileSeries(edited).episode;
  const reopened = episodeSchema.parse(JSON.parse(JSON.stringify(saved)));
  const body = reopened.scenes[1];
  const timing = draftSceneTiming(body);
  const script = "Select. " + line + " Publish.";
  expect(body.lines[0].text).toBe(script);
  expect(timing.lines[0].text).toBe(script);
  expect(body.compose!.elements[0]).toMatchObject({
    boxes: [
      { text: "Select", at: { line: 0, word: "Select." } },
      { text: "Record", at: { line: 0, word: line } },
      { text: "Publish", at: { line: 0, word: "Publish." } },
    ],
  });
  expect(missingCueWords(body).size).toBe(0);
  expect(
    scenePreviewPage({
      episode: reopened,
      sceneId: body.id,
      timing,
      kit: "/kit/",
    }),
  ).toContain(script);
  const next = starterContinuation(reopened)!;
  const sequel = compileSeries(
    starterBoard(
      next.starter,
      exampleCopy(next.starter),
      next.style,
      "",
      next.previous,
    ),
  ).episode;
  expect(sequel.channel?.continuation.number).toBe(2);
  expect(JSON.stringify(sequel)).not.toContain(line);
  expect(reopened).toEqual(saved);
});

it.each(starters)(
  "uses the spoken cue for $name without changing reveal order",
  (s) => {
    const copy = exampleCopy(s);
    const spoken = copy.points.map((_, i) => "Spoken point " + (i + 1));
    const { episode } = compileSeries(
      starterBoard(s, { ...copy, spoken }, defaultStyle(s)),
    );
    const body = episode.scenes[1];
    expect(missingCueWords(body).size).toBe(0);
    expect(body.lines[0].text.match(/Spoken point \d/g)).toEqual(
      s.recipe === "ranked-list" ? [...spoken].reverse() : spoken,
    );
    expect(JSON.stringify(body.compose)).toContain(copy.points[0]);
  },
);

it("rejects overlong or conflicting spoken cues before saving", () => {
  const tech = starters[0];
  const make = (spoken: string[]) =>
    starterBoard(tech, { ...exampleCopy(tech), spoken }, defaultStyle(tech));
  expect(() => make(["", "x".repeat(111), ""])).toThrow(
    /Spoken line for Process/,
  );
  expect(() => make(["Repeat.", "Repeat.", ""])).toThrow(
    /distinct spoken line/,
  );
});
it("keeps pinned profiles immutable and creates a revision for a new look", () => {
  const s = starters[0],
    style = defaultStyle(s),
    copy = exampleCopy(s);
  const previous = compileSeries(starterBoard(s, copy, style, "Desk")).episode
    .channel!;
  const same = starterBoard(s, copy, style, "Desk", previous);
  expect(same.pack.channel?.profile).toEqual(previous.profile);
  const changed = starterBoard(
    s,
    copy,
    { ...style, look: "Daybook" },
    "Desk",
    previous,
  );
  expect(compileSeries(changed).episode.channel?.profile).toMatchObject({
    revision: 2,
    set: "desk",
  });
  expect(previous.profile.revision).toBe(1);
});
it("matches category or keyword and avoids substring matches in topic suggestions", () => {
  expect(searchStarters("  cooking  ")[0].id).toBe("food");
  expect(searchStarters("books music")[0].id).toBe("culture");
  expect(suggestStarter("A CRICKET recap")?.id).toBe("sports");
  expect(suggestStarter("A rainy day")).toBeUndefined();
  expect(suggestStarter("top three meal ideas for cooking")).toMatchObject({
    id: "food",
  });
});

it("keeps legacy titles independent of illustration assets and rejects conflicting options", () => {
  const s = starters[0];
  const { episode } = compileSeries(
    starterBoard(
      s,
      exampleCopy(s),
      { ...defaultStyle(s), motion: "classic" },
      "Desk",
    ),
  );
  expect(seriesAddons(episode)).not.toContain("illustrated-title.js");
  const plain = episode.scenes[0].compose!.elements[0];
  expect(plain).not.toHaveProperty("illustration");
  const art = { ...plain, illustration: { subject: s.id } };
  expect(recipeSchema.safeParse(art).success).toBe(true);
  for (const extra of [
    { sub: "Second title" },
    { subAt: 0 },
    { illustration: { subject: "../unknown" } },
    { illustration: { subject: s.id, episode: 0 } },
  ])
    expect(recipeSchema.safeParse({ ...art, ...extra }).success).toBe(false);
});
