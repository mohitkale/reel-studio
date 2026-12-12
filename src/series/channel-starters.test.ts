import { expect, it } from "vitest";
import { frameBox } from "./compose/recipes-packs";
import { expandSceneRecipes } from "./compose/recipes";
import { recipeSchema } from "./compose/schema";
import { seriesAddons } from "./project";
import { compileSeries } from "./compile";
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
