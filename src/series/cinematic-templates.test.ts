import { expect, it } from "vitest";
import { cinematicTemplates } from "./cinematic-templates";
import { compileSeries } from "./compile";
import { cuts, environments, subjects } from "./cinematic-schema";
import { draftTimeline } from "./draft";
import { readDirection } from "./cinematic-edit";

it.each(cinematicTemplates)(
  "opens, retimes and reorders $id without changing its source",
  ({ id, board }) => {
    const original = JSON.stringify(board);
    const { episode } = compileSeries(board);
    const { shots } = readDirection(episode)!;
    const timeline = draftTimeline(episode);
    expect(timeline.total).toBeCloseTo(
      (shots.reduce((n, s) => n + s.beats, 0) * 60) / board.pack.cinematic.bpm,
      3,
    );
    expect(episode.scenes.map((s) => s.slug)).toEqual(
      board.scenes.map((s) => s.staging.key),
    );
    const other = compileSeries({
      ...board,
      scenes: [...board.scenes].reverse(),
      pack: {
        ...board.pack,
        cinematic: { ...board.pack.cinematic, bpm: 117.5 },
      },
    }).episode;
    expect(readDirection(other)?.shots).toEqual([...shots].reverse());
    expect(other.score.bpm).toBe(117.5);
    expect(JSON.stringify(board)).toBe(original);
    expect(id).toMatch(/^[a-z-]+$/);
  },
);
it("showcases every subject, backdrop and transition through the public schema", () => {
  const cutsUsed = cinematicTemplates.flatMap(
    ({ board }) => readDirection(compileSeries(board).episode)!.shots,
  );
  expect(new Set(cutsUsed.map((s) => s.subject))).toEqual(new Set(subjects));
  expect(new Set(cutsUsed.map((s) => s.environment))).toEqual(
    new Set(environments),
  );
  expect(new Set(cutsUsed.map((s) => s.transition))).toEqual(new Set(cuts));
  expect(cutsUsed.some((s) => s.camera.path?.length === 3)).toBe(true);
  const ids = cinematicTemplates.map((t) => t.id);
  expect(new Set(ids).size).toBe(ids.length);
});
