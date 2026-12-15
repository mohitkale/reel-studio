import { it, expect } from "vitest";
import { compileSeries } from "./compile";
import { draftTimeline } from "./draft";
import { hookTemplates } from "./opening";
import source from "../../examples/series/growth/lost-phone.json";
const base = compileSeries(source).episode;
const options = hookTemplates(
  "a".repeat(64),
  base.scenes[0].lines.map((l) => ({ speaker: l.who!, text: l.text })),
);
const board = (opening: unknown) => ({
  ...source,
  pack: { ...source.pack, opening },
});
it.each(options)("compiles $style without rewriting the body", (option) => {
  const plan = compileSeries(board(option));
  expect(plan.opening?.id).toEqual(compileSeries(board(option)).opening?.id);
  expect(plan.episode.scenes.slice(1)).toEqual(base.scenes.slice(1));
  const a = draftTimeline(base),
    b = draftTimeline(plan.episode);
  expect(b.scenes[2].start - a.scenes[2].start).toBeCloseTo(
    b.scenes[0].dur - a.scenes[0].dur,
    3,
  );
  if (option.style === "silent")
    expect(plan.episode.scenes[0].lines).toEqual([]);
});
it("keeps pronunciation separate and rejects empty, locked and cross-boundary changes", () => {
  const input = board({
    ...options[0],
    lines: [{ speaker: "mina", text: "Hello", say: "Hello!" }],
  });
  expect(compileSeries(input).episode.scenes[0].lines[0]).toMatchObject({
    text: "Hello",
    say: "Hello!",
  });
  expect(() => compileSeries(board({ ...options[0], range: [0, 2] }))).toThrow(
    /range/,
  );
  expect(() => compileSeries(board({ ...options[0], lines: [] }))).toThrow(
    /lines/,
  );
  const locked = structuredClone(input);
  locked.scenes[0].staging.locked = true;
  expect(() => compileSeries(locked)).toThrow(/locked/);
  const linked = structuredClone(input);
  Object.assign(linked.scenes[1].staging, {
    direction: { beat: "hook", hold: true },
  });
  expect(() => compileSeries(linked)).toThrow(/linked/);
});
