import { expect, it } from "vitest";
import { SERIES_ASPECTS, SERIES_FRAMES } from "./aspect";
import { episodeSchema } from "./schema";
import {
  defaultOutro,
  OUTRO_SECONDS,
  outroSchema,
  outroSvg,
  withSeriesOutro,
} from "./outro";
import { draftTimeline } from "./draft";
import { formatComposition } from "./formats";
import { trailerOpening, trailerOptions } from "@/library/series-trailer";

it("adds a silent final scene only to the chosen export and keeps authored credits", () => {
  const original = episodeSchema.parse({
    version: 1,
    kind: "series-episode",
    series: "glimpse",
    episode: { mark: "Demo" },
    scenes: [
      { id: "s99", slug: "credits", format: "end", data: { by: "Ana" } },
    ],
  });
  expect(withSeriesOutro(original)).toBe(original);
  const next = withSeriesOutro(original, defaultOutro);
  expect(next.scenes.map((s) => s.id)).toEqual(["s99", "s98"]);
  expect(original.scenes).toHaveLength(1);
  expect(next.scenes[0]).toEqual(original.scenes[0]);
  expect(draftTimeline(next).total - draftTimeline(original).total).toBeCloseTo(
    OUTRO_SECONDS,
  );
  expect(next.episode.noCaps).toContain("s98");
  expect(formatComposition(next.scenes[1]!)).toContain(defaultOutro.title);
});
it("allows either field to be omitted, escapes text and carries the brand to all frames", () => {
  for (const aspect of SERIES_ASPECTS) {
    const { w, h } = SERIES_FRAMES[aspect];
    const svg = outroSvg({ subtitle: "<script>&" }, aspect, {
      handle: "@team",
      font: "Archivo Black",
      colors: { accent: "#abcd12", background: "#111112" },
    });
    expect(svg).toContain(`viewBox="0 0 ${w} ${h}"`);
    for (const value of [
      "#abcd12",
      "#111112",
      "@team",
      "Archivo Black",
      "&lt;script&gt;&amp;",
    ])
      expect(svg).toContain(value);
    expect(svg).not.toContain(defaultOutro.title);
  }
  expect(outroSchema.safeParse({}).success).toBe(true);
  expect(outroSchema.safeParse({ title: "x".repeat(65) }).success).toBe(false);
});
it("keeps exact and automatic trailer options opt-in and avoids doubling an opening thumbnail", () => {
  const opts = { duration: 10, aspect: "9:16" };
  expect(trailerOptions.parse(opts).outro).toBeUndefined();
  expect(
    trailerOptions.parse({ ...opts, start: 12, outro: { title: "Follow" } })
      .outro,
  ).toEqual({ title: "Follow" });
  expect(trailerOpening(0, 1.6, true)).toBe(0);
  expect(trailerOpening(0.25, 1.6, true)).toBe(0);
  expect(trailerOpening(1.6, 1.6, true)).toBe(1.6);
  expect(trailerOpening(5, 8, false)).toBe(1.6);
  expect(trailerOpening(12, undefined, true)).toBe(1.6);
});
