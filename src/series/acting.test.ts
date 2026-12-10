import { expect, it } from "vitest";
import { compileSeries } from "./compile";
import { draftSceneTiming } from "./preview";
import comedy from "../../examples/series/storyboards/acting-comedy.json";
import classroom from "../../examples/series/storyboards/acting-classroom.json";
import solo from "../../examples/series/storyboards/acting-solo.json";

it.each([comedy, classroom, solo])(
  "stages the written lines of $title",
  (board) => {
    for (const format of ["9:16", "1:1", "16:9"]) {
      const { episode } = compileSeries({ ...board, format });
      expect(episode.episode.lipSync).toBe("phonemes");
      for (const [i, s] of episode.scenes.entries()) {
        const skit = s.compose!.elements.find((e) => e.type === "skit")!;
        expect(s.lines[0]!.text).toBe(board.scenes[i]!.narration);
        expect(JSON.stringify(s.compose)).not.toContain("DRAFT");
        expect(s.direction).toBeDefined();
        expect(
          new Set(skit.do!.map((c) => c.who + JSON.stringify(c.at))).size,
        ).toBe(skit.do!.length);
        expect(skit.do!.at(-1)!.at).toMatchObject({ at: "end" });
        expect(draftSceneTiming(s).dur).toBeGreaterThan(0);
      }
    }
  },
);
it("sets a pose, shot and voice pause independently", () => {
  const board = structuredClone(comedy);
  Object.assign(board.scenes[0]!.staging, {
    acting: { pose: "facepalm", hold: 1.6 },
    direction: { beat: "setup", shot: "wide" },
  });
  const s = compileSeries(board).episode.scenes[0]!;
  expect(s.direction!.shot).toBe("wide");
  expect(s.dialogueHolds).toEqual([{ line: 0, seconds: 1.6 }]);
  const skit = s.compose!.elements.find((e) => e.type === "skit")!;
  expect(skit.do![0]!.pose).toBe("facepalm");
  const timing = draftSceneTiming(s);
  expect(timing.lines[1]!.start - timing.lines[0]!.end).toBeGreaterThanOrEqual(
    1.59,
  );
});
