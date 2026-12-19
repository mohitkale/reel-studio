import { expect, it } from "vitest";
import sample from "../../examples/series/glimpse-s1e03.json";
import { episodeSchema } from "./schema";
import { outlineShow, outlineShows, outlinePreview } from "./outline-source";
import { episodeCode } from "./plan";
import { parseSeriesOutline } from "./outline";

const base = episodeSchema.parse(sample);
function saved(id: string, mark: string, updatedAt: string) {
  return {
    id, name: mark, createdAt: updatedAt, updatedAt, valid: true, coverUrl: null,
    scenes: 3, estimatedSeconds: null, latestVideoUrl: null, latestThumbnailUrl: null,
    outline: outlineShow({ ...base, episode: { ...base.episode, mark } }),
  };
}

it("selects a saved season in order even after an older episode was edited", () => {
  const latest = saved("latest", "Glimpse · S2 · E01", "2026-01-01");
  const shows = outlineShows([
    latest, saved("pilot", "Glimpse · S1 · E10", "2026-01-02"),
    { ...saved("invalid", "Glimpse · S3 · E01", "2026-01-03"), valid: false },
    saved("other", "Orchard S1E04", "2026-01-04"),
  ]);
  expect(shows).toHaveLength(2);
  expect(shows.find((s) => s.name === "Glimpse")?.episodes[0]?.id).toBe("latest");
  expect(outlineShows([])).toEqual([]);
});
it("shows the saved voice, last counter, cliffhanger and correct next episode", () => {
  expect(outlinePreview(base)).toMatchObject({
    voice: "af_heart · 1.04×", question: "So how do we know who is real?",
    counters: "DAY 55, CODEBASES 1", end: true,
  });
  const story = outlinePreview(base).continuity;
  expect(story.question).toContain("ship small changes");
  expect(story.cliffhanger).toContain("Nine thousand of them are bots.");
  expect(story.cliffhanger).toContain("So how do we know who is real?");
  const source = { ...base, episode: { ...base.episode, mark: "Glimpse S2E09" } };
  expect(episodeCode(parseSeriesOutline("Next time"), source)).toMatchObject({ season: 2, number: 10 });
});
