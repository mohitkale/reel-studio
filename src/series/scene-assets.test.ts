import { expect, it } from "vitest";
import {
  reuseSet,
  episodeFiles,
  placeFile,
  reviseFile,
  placements,
} from "./scene-assets";
it("reuses files without duplicating cues or changing other visuals", () => {
  const original = {
    set: { type: "night" },
    elements: [
      { type: "title", text: "Hello" },
      { type: "media", src: "media/test.jpg", in: { line: 1 } },
    ],
  };
  const copy = placeFile(original, "media/test.jpg");
  expect(episodeFiles([{ compose: original }, { compose: copy }])).toEqual([
    "media/test.jpg",
  ]);
  const changed = reviseFile(copy, 1, placements["Above cast"]);
  expect(changed.elements[1]).toMatchObject({ in: { line: 1 }, w: 680 });
  expect(copy.elements[2]).not.toHaveProperty("in");
  expect(changed.elements[0]).toEqual(original.elements[0]);
  expect(original.elements).toHaveLength(2);
  expect(() => placeFile(original, "media/../x.jpg")).toThrow();
});
it("keeps the destination set cues and leaves the original alone", () => {
  const target = { set: { type: "night", then: [{ at: 1 }] }, elements: [] };
  expect(
    reuseSet(target, { set: { type: "desk", then: [{ at: 4 }] }, elements: [] })
      .set,
  ).toEqual({ type: "desk", then: [{ at: 1 }] });
  expect(target.set.type).toBe("night");
});
