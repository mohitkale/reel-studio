// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import ink from "../../examples/series/geo/ink-channel.json";
import city from "../../examples/series/geo/lantern-city.json";
import { compileSeries } from "./compile";
import { seriesBibliography } from "./evidence";
import { formatComposition } from "./formats";
import { historySchema } from "./history";

const extent = [-148, 14, -146, 16];
const journey = ink.scenes[1]!.staging.compose.elements[0]!.history;
const territory = ink.scenes[0]!.staging.compose.elements[0]!.history;

interface Renderer {
  markup(element: unknown, prefix: string, helpers: unknown): string;
  setup(
    root: HTMLElement,
    element: unknown,
    timing: unknown,
  ): (t: number) => void;
}

function player(input: unknown, index = 0) {
  const { episode } = compileSeries(input);
  const saved = compileSeries(JSON.parse(JSON.stringify(episode))).episode;
  const aspect = episode.episode.aspect;
  const html = formatComposition(saved.scenes[index]!, aspect)!;
  expect(html).toBe(formatComposition(episode.scenes[index]!, aspect));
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

it("requires a valid extent containing every survey vertex and stop, including across the date line", () => {
  for (const bounds of [
    undefined,
    [-181, 14, -146, 16],
    [-148, 16, -146, 14],
    [-148, 14, -147, 16],
  ]) {
    for (const layer of [territory, journey]) {
      expect(
        historySchema.safeParse({
          ...layer,
          comparison: { mode: "split", extent: bounds },
        }).success,
      ).toBe(false);
    }
  }
  const crossing = {
    ...journey,
    comparison: { mode: "split", extent: [178, 10, -178, 16] },
    frames: [
      { ...journey.frames[0], point: [179, 14] },
      { ...journey.frames[1], point: [-179, 15] },
    ],
  };
  expect(historySchema.safeParse(crossing).success).toBe(true);
  crossing.frames[1]!.point = [0, 14];
  expect(historySchema.safeParse(crossing).success).toBe(false);
  expect(
    historySchema.safeParse({
      ...journey,
      frames: journey.frames.slice(0, 1),
      comparison: { mode: "split", extent },
    }).success,
  ).toBe(false);
});

it("requires a short highlight annotation on a later supplied survey", () => {
  function accepts(index: number, annotation: string) {
    const frames = territory.frames.map((f, i) =>
      i === index ? { ...f, annotation } : f,
    );
    return historySchema.safeParse({
      ...territory,
      frames,
      comparison: { mode: "highlight", extent },
    }).success;
  }
  expect(accepts(0, "The original quay")).toBe(false);
  expect(accepts(1, "Missing outline")).toBe(false);
  expect(accepts(2, "x".repeat(37))).toBe(false);
  expect(accepts(2, "x".repeat(36))).toBe(true);
});

it("keeps a split journey's baseline, edited date, missing position and separate citations on reverse seeks", () => {
  const doc = structuredClone(ink);
  const history = doc.scenes[1]!.staging.compose.elements[0]!.history;
  Object.assign(history, { comparison: { mode: "split", extent } });
  history.frames[3]!.year = 1817;
  expect(
    seriesBibliography(compileSeries(doc).episode).historyCredits?.at(-1),
  ).toMatchObject({ year: 1817, sourceId: "Wake", excerptId: "Stamp" });
  const at = player(doc, 1);
  const end = at(9);
  expect(end.getAttribute("data-comparison")).toBe("split");
  expect(end.getAttribute("data-extent")).toBe(extent.join(","));
  expect(end.querySelector("[data-origin]")?.textContent).toMatch(
    /1812.*Wake.*Pier/,
  );
  expect(end.querySelector("[data-source]")?.textContent).toMatch(
    /1817.*Wake.*Stamp/,
  );
  expect(end.querySelector("[data-current] [data-segment='3']")).toBeNull();
  expect(end.querySelector("[data-current] [data-segment='1']")).not.toBeNull();
  const gap = at(5);
  expect(gap.querySelector("[data-current] [data-history-gap]")).not.toBeNull();
  expect(gap.querySelector("[data-current] circle")).toBeNull();
  expect(gap.querySelector("[data-before] circle")).not.toBeNull();
  expect(gap.querySelector("[data-source]")?.textContent).toMatch(
    /1816.*Wake.*Rain/,
  );
  expect(at(3).querySelector("[data-source]")?.textContent).toMatch(
    /1814.*Wake.*Fork/,
  );
  expect(at(9)).toBe(end);
});

it.each(["highlight", "expansion"])(
  "projects both %s layers on one extent and does not fill a missing interval",
  (mode) => {
    const doc = structuredClone(ink);
    const history = doc.scenes[0]!.staging.compose.elements[0]!.history;
    Object.assign(history, { comparison: { mode, extent } });
    Object.assign(history.frames[2]!, { annotation: "Wharf extends east" });
    const at = player(doc);
    const boundary = (frame: Element, side: string) =>
      frame
        .querySelector("[data-" + side + "] [data-boundary]")!
        .getAttribute("d");
    const start = boundary(at(0), "current");
    const end = at(9);
    expect(end.getAttribute("data-comparison")).toBe(mode);
    expect(boundary(end, "before")).toBe(start);
    const revised = boundary(end, "current")!;
    expect(revised).not.toBe(start);
    // The first quay vertex remained fixed while the eastern wharf changed.
    expect(revised.split("L")[0]).toBe(start!.split("L")[0]);
    if (mode === "highlight") {
      expect(
        end.querySelector("[data-change]")?.getAttribute("fill-rule"),
      ).toBe("evenodd");
      expect(end.querySelector("[data-annotation]")?.textContent).toContain(
        "Wharf extends east",
      );
    }
    const gap = at(4);
    expect(gap.querySelector("[data-history-gap]")).not.toBeNull();
    expect(gap.querySelector("[data-change], [data-boundary]")).toBeNull();
    expect(boundary(at(9), "current")).toBe(revised);
  },
);

it("follows all Lantern City surveys and holds a first-to-last comparison under reduced motion", () => {
  const doc = structuredClone(city);
  const history = doc.scenes[0]!.staging.compose.elements[0]!.history;
  const normal = player(doc);
  for (const frame of history.frames) {
    const current = normal(10 * frame.at);
    expect(current.getAttribute("data-comparison")).toBe("highlight");
    expect(current.querySelector("[data-source]")?.textContent).toContain(
      frame.excerptId,
    );
    expect(current.querySelector("[data-annotation]")?.textContent).toContain(
      frame.annotation,
    );
  }
  Object.assign(history.comparison!, {
    reducedMotion: true,
  });
  const at = player(doc);
  const still = at(0);
  expect(still.getAttribute("data-comparison")).toBe("split");
  expect(still.querySelectorAll("[data-boundary]")).toHaveLength(2);
  expect(still.querySelector("[data-origin]")?.textContent).toContain(
    String(history.frames[0]!.year),
  );
  expect(still.querySelector("[data-source]")?.textContent).toContain(
    String(history.frames.at(-1)!.year),
  );
  const captured = still.outerHTML;
  for (const t of [9, 5, 0]) expect(at(t).outerHTML).toBe(captured);
});
