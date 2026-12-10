// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { historySchema } from "./history";
import { compileSeries } from "./compile";
import { seriesBibliography } from "./evidence";
const input = () =>
  JSON.parse(
    readFileSync("examples/series/storyboards/river-archive.json", "utf8"),
  );
describe("dated archive layers", () => {
  it("keeps missing geometry explicit and preserves dates, uncertainty and references in the exported credits", () => {
    const episode = compileSeries(input()).episode,
      notes = seriesBibliography(episode);
    expect(notes.historyCredits).toHaveLength(9);
    expect(notes.historyCredits?.[1]).toMatchObject({
      year: 1855,
      status: "unavailable",
      from: 1851,
      to: 1859,
      sourceId: "river-archive",
    });
    expect(notes.issues).toEqual([]);
  });
  it("rejects a missing historical source even outside strict mode", () => {
    const doc = input();
    doc.pack.evidence.strict = false;
    doc.scenes[0].staging.compose.elements[0].history.frames[0].excerptId =
      "lost";
    expect(() => compileSeries(doc)).toThrow(/original source/);
  });
  it("checks validity intervals, coordinates, absence of missing outlines and chronological cue order", () => {
    const h = input().scenes[0].staging.compose.elements[0].history;
    const f = h.frames[0];
    for (const change of [
      { to: 1800 },
      { from: 1900 },
      { year: 1890 },
      { status: "unavailable" },
      {
        outline: [
          [181, 20],
          [20, 30],
          [20, 40],
        ],
      },
      { outline: undefined },
    ]) {
      expect(
        historySchema.safeParse({ ...h, frames: [{ ...f, ...change }] })
          .success,
      ).toBe(false);
    }
    expect(
      historySchema.safeParse({
        ...h,
        frames: [f, { ...f, year: 1839, at: 0.5 }],
      }).success,
    ).toBe(false);
  });
  it("rejects cycles, missing parents and impossible life dates", () => {
    const h = input().scenes[1].staging.compose.elements[0].history;
    const first = h.people[0];
    for (const [changes, reason] of [
      [{ parents: ["ren"] }, /cycle/],
      [{ parents: ["other"] }, /parent/],
      [{ died: 1750 }, /Death/],
    ] as const) {
      expect(() =>
        historySchema.parse({
          ...h,
          people: [{ ...first, ...changes }, ...h.people.slice(1)],
        }),
      ).toThrow(reason);
    }
  });
});
