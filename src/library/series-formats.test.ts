// @vitest-environment node
import { existsSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";

import {
  SERIES_FORMATS,
  findSeriesFormat,
  formatOutline,
} from "@/series/catalog";
import { listSeriesFormats } from "@/library/series-formats";

const bundled = readdirSync("examples/series")
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.replace(/\.json$/, ""));

it("puts every bundled example in exactly one format, with a thumbnail", () => {
  const listed = SERIES_FORMATS.flatMap((f) => f.examples.map((e) => e.id));
  expect([...listed].sort()).toEqual([...bundled].sort());
  for (const id of listed)
    expect(existsSync(`examples/series/thumbs/${id}.jpg`), id).toBe(true);
  expect(new Set(SERIES_FORMATS.map((f) => f.id)).size).toBe(
    SERIES_FORMATS.length,
  );
});

it("lists the formats with their examples, scene counts and thumbnail links", async () => {
  const formats = await listSeriesFormats();
  const skit = formats.find((f) => f.id === "stickman-skit")!;
  expect(skit.examples[0]).toMatchObject({
    id: "stickman-pilot",
    thumbUrl: "/api/series-formats/thumbs/stickman-pilot",
  });
  expect(skit.examples[0]!.scenes).toBeGreaterThan(3);
});

it("writes the planner's outline from a format's fields", () => {
  const outline = formatOutline(findSeriesFormat("explainer")!, {
    title: "Caches",
    topic: "why the second visit is fast",
    minutes: "2.5",
  });
  expect(outline.split("\n")[0]).toBe("# Caches · 2:30");
  expect(outline).toContain("Covers: why the second visit is fast");
});
