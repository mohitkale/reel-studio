// @vitest-environment node
import { it, expect } from "vitest";
import studio from "../../examples/series/storyboards/notebook-subscriptions.json";
import buffer from "../../examples/series/storyboards/notebook-buffer.json";
import reversal from "../../examples/series/storyboards/notebook-reversal.json";
import { compileSeries } from "./compile";
import { episodeDataStories } from "./data-story";
import { seriesBibliography } from "./evidence";
it("reconciles a hypothetical month in integer minor units before producing the chart and narration", () => {
  const e = compileSeries(studio).episode;
  const [read] = episodeDataStories(e);
  expect(read).toMatchObject({
    unit: "USD",
    periods: [202504],
    rows: [
      { name: "Desk", value: 200 },
      { name: "Workshop", value: 150 },
    ],
  });
  expect(read!.assumptions).toContain("USD 350.00");
  expect(e.scenes.at(-1)!.lines.at(-1)!.text).toContain("2025-04: USD 350.00");
  const bad = structuredClone(studio);
  bad.scenes[2]!.staging.subscription!.plans[1]!.priceMinor++;
  expect(() => compileSeries(bad)).toThrow(/totalMinor/);
});
it("keeps literal source excerpts separate from original commentary and illustrations", () => {
  for (const board of [studio, buffer, reversal]) {
    const e = compileSeries(board).episode;
    expect(e.scenes.map((s) => s.evidence?.kind)).toEqual([
      "evidence",
      "opinion",
      "illustration",
    ]);
    expect(seriesBibliography(e).bibliography[0]!.excerpt).toBe(
      board.pack.evidence.sources[0]!.excerpts[0]!.text,
    );
  }
  const changed = structuredClone(buffer);
  const quote = changed.scenes[0]!.staging.compose.elements[0]!;
  if (!("excerpt" in quote)) throw Error("missing source excerpt");
  quote.excerpt = "Someone else's words.";
  expect(() => compileSeries(changed)).toThrow();
});
