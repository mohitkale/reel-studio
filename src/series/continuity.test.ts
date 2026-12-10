import { expect, it } from "vitest";
import { compileSeries } from "./compile";
import story from "../../examples/series/storyboards/borrowed-cup.json";
it("remembers the recipient in a reverse shot and restores the starting state for a flashback", () => {
  const a = compileSeries(story).episode;
  const [pass, reverse, reset] = a.scenes;
  expect(pass!.continuity!.after.props[0]!.owner).toBe("bob");
  expect(reverse!.continuity!.before).toEqual(pass!.continuity!.after);
  expect(reset!.continuity!.before).toEqual(story.pack.continuity);
  expect(
    reverse!
      .compose!.elements.find((e) => e.type === "skit")!
      .cast.find((c) => c.id === "bob")!.hold,
  ).toBe("coffee");
  expect(a.cast!.map((c) => c.appearance)).toEqual(
    story.pack.cast.map((c) => c.appearance),
  );
  expect(compileSeries(JSON.parse(JSON.stringify(a))).episode).toEqual(
    JSON.parse(JSON.stringify(a)),
  );
  expect(compileSeries(story).episode).toEqual(a);
});
it.each([
  ["from", "nobody"],
  ["from", "bob"],
  ["to", "ana"],
  ["line", 5],
])("rejects impossible handoffs at their %s pointer", (field, value) => {
  const board = structuredClone(story);
  Object.assign(board.scenes[0]!.staging.continuity.pass!, { [field]: value });
  expect(() => compileSeries(board)).toThrow(
    "/scenes/0/staging/continuity/pass/" + field,
  );
});
