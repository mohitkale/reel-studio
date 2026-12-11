import { it, expect } from "vitest";
import { defaultSkit, parseDialogue, skitBoard } from "./skit";
import { compileSeries } from "./compile";
import { SERIES_ASPECTS } from "./aspect";
it.each(SERIES_ASPECTS)(
  "preserves stage order and props across speaker changes in %s",
  (format) => {
    const { episode } = compileSeries(
      skitBoard("Just checking", format, defaultSkit),
    );
    expect(episode.scenes).toHaveLength(3);
    for (const scene of episode.scenes) {
      const actors = scene.compose!.elements.find(
        (e) => e.type === "skit",
      )!.cast;
      expect(actors.find((a) => a.id === "a")).toMatchObject({
        at: 780,
        hold: "phone",
      });
      expect(actors.find((a) => a.id === "b")!.at).toBe(1140);
    }
    expect(episode.scenes[2].dialogueHolds?.[0].seconds).toBe(0.8);
  },
);
it("keeps colons, normalizes names and rejects ambiguous scripts", () => {
  expect(parseDialogue("A: At 2:30\nB: Yes\na: OK").names).toEqual(["A", "B"]);
  expect(() => parseDialogue("Bob\nAna: Hi")).toThrow(/line 1/);
  expect(() => parseDialogue("X: a\nY: b\nZ: c")).toThrow(/two speakers/);
});
