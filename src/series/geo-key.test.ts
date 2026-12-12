// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import { SERIES_ASPECTS, type SeriesAspect } from "./aspect";
import { atlasMapSchema } from "./atlas";
import { frameBox } from "./compose/recipes-packs";

interface MapRenderer {
  markup(element: unknown, prefix: string, helpers: unknown): string;
  setup(
    node: HTMLElement,
    element: unknown,
    cue: { tIn: number; tOut: number },
  ): (time: number) => void;
}

const ctx: { window: { COMPOSE_ELEMENTS?: Record<string, MapRenderer> } } = {
  window: {},
};
for (const file of ["atlas-geometry", "geo-map"]) {
  runInNewContext(readFileSync(`src/series/compose/${file}.js`, "utf8"), ctx);
}
const renderer = ctx.window.COMPOSE_ELEMENTS!["geo-map"]!;
const names = [
  "Portside archives and observation terrace",
  "दक्षिण घाट",
  "海辺の図書館",
  "Quai de l’île",
  "East <pier> & jetty",
  "مكتبة الميناء",
  "남쪽 전망대",
  "Market gardens beyond the harbour wall",
];
const citation =
  "Illustrative · Studio atlas workshop, island observation notebook and geographic reconstruction team · 2026 synthetic field exercise";

function render(aspect: SeriesAspect, options: object) {
  const map = atlasMapSchema.parse({
    dataset: "natural-earth-5.1.2",
    title: "Eight views from one island",
    projection: "mercator",
    center: [14.5, 35.9],
    zoom: 48,
    regions: ["MLT"],
    stops: names.map((label) => ({ point: [14.5, 35.9], label })),
    ...options,
  });
  const element = { ...frameBox(aspect), map: { ...map, citation } };
  const root = document.createElement("div");
  root.innerHTML = renderer.markup(element, "island", {
    esc: (s: string) =>
      s
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;"),
  });
  const seek = renderer.setup(root, element, { tIn: 2, tOut: 10 });
  const readKey = () =>
    [...root.querySelectorAll("[data-key]")].map((node) => ({
      number: node.getAttribute("data-key"),
      text: node.textContent?.trim(),
      current: node.getAttribute("aria-current") === "step",
    }));
  const positions = () =>
    [...root.querySelectorAll("[data-pin]")].map((node) => ({
      number: node.textContent,
      x: node.getAttribute("x"),
      y: node.getAttribute("y"),
    }));
  return { root, readKey, positions, seek };
}

it.each(SERIES_ASPECTS)(
  "keeps all displaced island labels in order and follows reverse seeks at %s",
  (aspect) => {
    const options = { style: "dark" };
    const { root, seek, readKey, positions } = render(aspect, options);
    const replay = render(aspect, options);
    expect(root.textContent).toContain(citation);
    expect(root.querySelector("pier")).toBeNull();
    expect(root.querySelectorAll("[data-map-label]").length).toBeLessThan(
      names.length,
    );
    for (const active of [0, 4, 7, 2, 0, 7]) {
      seek(2 + active + 0.5);
      replay.seek(10);
      replay.seek(2 + active + 0.5);
      expect(positions()).toHaveLength(names.length);
      expect(positions()).toEqual(replay.positions());
      const key = readKey();
      expect(key).toEqual(replay.readKey());
      expect(key).toHaveLength(names.length);
      for (const [i, row] of key.entries()) {
        expect(row.number).toBe(String(i));
        expect(row.text).toBe(`${i + 1}. ${names[i]}`);
        expect(row.current).toBe(i === active);
      }
      expect(root.querySelector("[data-active-name]")?.textContent).toContain(
        names[active],
      );
    }
  },
);

it.each(["compact", "full"])(
  "keeps a static %s key under reduced motion without requiring a palette",
  (labels) => {
    const { root, readKey, seek } = render("9:16", {
      labels,
      reducedMotion: true,
    });
    seek(2);
    const first = readKey();
    expect(first).toHaveLength(names.length);
    expect(first.some((row) => row.current)).toBe(false);
    expect(root.querySelector("[data-active-name]")?.textContent ?? "").toBe(
      "",
    );
    for (const time of [9.9, 4, 2]) {
      seek(time);
      expect(readKey()).toEqual(first);
      for (const leg of root.querySelectorAll<SVGElement>("[data-leg]"))
        expect(leg.style.visibility).not.toBe("hidden");
    }
  },
);
