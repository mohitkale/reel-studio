// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";
import archive from "../../examples/series/storyboards/river-archive.json";
import { compileSeries } from "./compile";
import { seriesBibliography } from "./evidence";
import { formatComposition } from "./formats";
import { historySchema } from "./history";

const territory = archive.scenes[0]!.staging.compose.elements[0]!.history;
const journey = archive.scenes[2]!.staging.compose.elements[0]!.history;

interface Renderer {
  markup(element: unknown, prefix: string, helpers: unknown): string;
  setup(
    root: HTMLElement,
    element: unknown,
    timing: unknown,
  ): (t: number) => void;
}

function player(html: string) {
  const ctx: { window: { COMPOSE_ELEMENTS?: Record<string, Renderer> } } = {
    window: {},
  };
  runInNewContext(readFileSync("src/series/compose/history.js", "utf8"), ctx);
  const renderer = ctx.window.COMPOSE_ELEMENTS!["historical-panel"]!;
  const spec = JSON.parse(html.match(/COMPOSE\([^,]+, (\{.*\})\);/)![1]!) as {
    elements: Array<{ type: string }>;
  };
  const element = spec.elements.find((el) => el.type === "historical-panel")!;
  const root = document.createElement("div");
  root.innerHTML = renderer.markup(element, "archive", {
    esc: (s: string) => s,
  });
  const seek = renderer.setup(root, element, { tIn: 0, DUR: 10 });
  return (t: number) => {
    seek(t);
    const visible = root.querySelectorAll("[data-history-frame]:not([hidden])");
    expect(visible).toHaveLength(1);
    return visible[0]!;
  };
}

it("reports empty, crossed, collinear and repeated historical vertices at the outline", () => {
  for (const outline of [
    [],
    [
      [0, 0],
      [3, 3],
      [0, 3],
      [2, 0],
    ],
    [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
    [
      [0, 0],
      [2, 1],
      [0, 0],
      [3, 4],
    ],
    [
      [179, 0],
      [-179, 2],
      [179, 2],
      [-179, 0],
    ],
  ]) {
    const result = historySchema.safeParse({
      ...territory,
      frames: [{ ...territory.frames[0], outline }],
    });
    expect(result.error?.issues[0]?.path).toEqual(["frames", 0, "outline"]);
  }
});

it("draws a closed historical outline across the date line and clears it on a missing survey", () => {
  const doc = structuredClone(archive);
  const frames = doc.scenes[0]!.staging.compose.elements[0]!.history.frames;
  Object.assign(frames[0]!, {
    outline: [
      [179, 0],
      [-179, 0],
      [-179, 2],
      [179, 2],
      [179, 0],
    ],
  });
  frames.pop();
  const { episode } = compileSeries(doc);
  const at = player(formatComposition(episode.scenes[0]!, "9:16")!);
  const d = at(0).querySelector("[data-boundary]")!.getAttribute("d")!;
  const [west, , east] = d.slice(1, -1).split(/[L ]/).map(Number);
  expect(east).toBeGreaterThan(west!);
  const gap = at(4);
  expect(gap.querySelector("[data-boundary]")).toBeNull();
  expect(gap.querySelector("[data-history-gap]")?.textContent).toMatch(
    /outline unavailable/,
  );
  expect(at(0).querySelector("[data-boundary]")?.getAttribute("d")).toBe(d);
});

it("requires paired inclusive journey years and omits points only for unavailable frames", () => {
  const check = (change: object) =>
    historySchema.safeParse({
      ...journey,
      frames: [{ ...journey.frames[0], ...change }, ...journey.frames.slice(1)],
    });
  expect(check({}).success).toBe(true);
  expect(check({ from: 1842, to: 1842 }).success).toBe(true);
  expect(check({ status: "unavailable", point: undefined }).success).toBe(true);
  for (const change of [
    { from: 1841 },
    { to: 1843 },
    { from: 1843, to: 1845 },
    { from: 1840, to: 1841 },
    { status: "unavailable" },
    { point: undefined },
  ])
    expect(check(change).success).toBe(false);
});

it("replays a dated edit offline, switching citations without joining a gap on backward seeks", ({
  onTestFinished,
}) => {
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
    throw new Error("Offline");
  });
  onTestFinished(() => {
    fetch.mockRestore();
  });
  const doc = structuredClone(archive);
  doc.pack.evidence.sources[0]!.excerpts.push({
    id: "errata",
    kind: "source_text",
    text: "Synthetic correction of the final survey dates.",
  });
  const [start, mill, hill] = journey.frames;
  Object.assign(doc.scenes[2]!.staging.compose.elements[0]!.history, {
    frames: [
      start,
      { ...mill, at: 0.2, status: "reconstruction" },
      {
        ...mill,
        point: undefined,
        at: 0.4,
        year: 1844,
        label: "Lost record",
        status: "unavailable",
      },
      { ...hill, at: 0.6, year: 1846, status: "documented" },
      {
        ...hill,
        at: 0.8,
        year: 1847,
        from: 1846,
        to: 1849,
        point: [15, 43],
        label: "North slope",
        excerptId: "errata",
      },
    ],
  });
  const { episode } = compileSeries(doc);
  const saved = compileSeries(JSON.parse(JSON.stringify(episode))).episode;
  const html = formatComposition(saved.scenes[2]!, "9:16")!;
  expect(html).toEqual(formatComposition(episode.scenes[2]!, "9:16"));
  expect(seriesBibliography(saved).historyCredits?.at(-1)).toMatchObject({
    year: 1847,
    from: 1846,
    to: 1849,
    status: "disputed",
    sourceId: "river-archive",
    excerptId: "errata",
  });
  const at = player(html);
  const end = at(9);
  expect(end.querySelector("h3")?.textContent).toContain("1847");
  expect(end.querySelector("footer")?.textContent).toMatch(
    /DISPUTED.*illustrative route.*1846–1849.*river-archive \/ errata/,
  );
  const segments = end.querySelectorAll("[data-segment]");
  expect(
    Array.from(segments, (e) => [
      e.getAttribute("data-segment"),
      e.getAttribute("data-status"),
    ]),
  ).toEqual([
    ["1", "reconstruction"],
    ["4", "disputed"],
  ]);
  expect(segments[0]!.getAttribute("stroke-dasharray")).not.toEqual(
    segments[1]!.getAttribute("stroke-dasharray"),
  );
  const gap = at(4);
  expect(gap.querySelector("path,circle")).toBeNull();
  expect(gap.querySelector("[data-history-gap]")?.textContent).toMatch(
    /location unavailable/,
  );
  expect(gap.querySelector("footer")?.textContent).toMatch(
    /UNAVAILABLE.*river-archive \/ record/,
  );
  expect(at(0).querySelector("[data-segment]")).toBeNull();
  expect(at(6).querySelectorAll("[data-segment]")).toHaveLength(1);
  expect(at(9)).toBe(end);
  expect(fetch).not.toHaveBeenCalled();
});
