import { expect, it } from "vitest";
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
