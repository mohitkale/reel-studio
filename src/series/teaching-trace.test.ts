import { expect, it } from "vitest";
import { teachingTrace, teachingTraceSchema } from "./teaching-trace";
import { compileSeries } from "./compile";
import search from "../../examples/series/storyboards/trace-search.json";
import memory from "../../examples/series/storyboards/trace-memory.json";
import cache from "../../examples/series/storyboards/trace-cache.json";
import host from "../../examples/series/storyboards/trace-cache-presenter.json";
const read = (a: unknown) => teachingTrace(teachingTraceSchema.parse(a)).steps;
it("records each reference search bound, index, value and terminal result", () => {
  const q = search.scenes[0]!.staging.trace;
  expect(read(q).map((s) => [s.title, s.text, s.detail])).toEqual([
    ["Probe index 3", "low 0 · mid 3 · high 6", "values[3] = 9"],
    ["Probe index 5", "low 4 · mid 5 · high 6", "values[5] = 15"],
    ["Found", "Return index 5", "values[5] = 15"],
  ]);
  expect(read({ ...q, values: [] }).at(-1)?.title).toBe("Absent");
  expect(read({ ...q, target: 8 }).at(-1)?.title).toBe("Absent");
  expect(() => read({ ...q, values: [2, 1] })).toThrow(/ascending/);
});
it("replays every recorded assignment, listing line and cache path", () => {
  const m = memory.scenes[0]!.staging.trace,
    c = cache.scenes[0]!.staging.trace;
  expect(read(m).map((s) => [s.text, s.detail])).toEqual([
    ["cups = 2", "1 │ cups = 2"],
    ["cups = 2 · total = 3", "2 │ total = cups + 1"],
    ["cups = 4 · total = 3", "3 │ cups = 4"],
  ]);
  expect(() => read({ ...m, code: [] })).toThrow();
  expect(() => read({ ...m, code: ["one"] })).toThrow(/missing source line/);
  expect(read(c).map((s) => [s.title, s.text, s.detail])).toEqual([
    ["Miss · blue", "Cache (oldest first): blue", "Reader → Shelf → Store"],
    ["Miss · red", "Cache (oldest first): blue, red", "Reader → Shelf → Store"],
    ["Hit · blue", "Cache (oldest first): red, blue", "Reader → Shelf"],
    [
      "Miss · green",
      "Cache (oldest first): blue, green",
      "Reader → Shelf → Store",
    ],
    [
      "Miss · red",
      "Cache (oldest first): green, red",
      "Reader → Shelf → Store",
    ],
  ]);
  expect(() => read({ ...c, nodes: ["A", "B", "B"] })).toThrow(/unique/);
  expect(
    read({ ...m, code: ["throw new Error()"], events: [m.events[0]] })[0]
      ?.detail,
  ).toBe("1 │ throw new Error()");
});
it("uses the same event stream and spoken script with a presenter", () => {
  const parts = [cache, host].map((x) => compileSeries(x).episode.scenes[0]!);
  const board = parts.map((s) =>
    s.compose!.elements.find(
      (e) => e.type === "recipe" && e.recipe === "worked-board",
    ),
  );
  expect(board[1]).toMatchObject({ ...board[0], hosted: true });
  expect(parts[1]!.lines.map((l) => l.text)).toEqual(
    parts[0]!.lines.map((l) => l.text),
  );
  expect(parts[1]!.compose!.elements.some((e) => e.type === "skit")).toBe(true);
});
