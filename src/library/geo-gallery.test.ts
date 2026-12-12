// @vitest-environment node
import { expect, it, vi } from "vitest";
import { geoExamples } from "@/series/geo-examples";
import { geoPacks } from "@/series/geo-packs";
import { compileSeries } from "@/series/compile";
import { seriesBibliography } from "@/series/evidence";
import { draftTimeline } from "@/series/draft";
import { formatComposition } from "@/series/formats";
import { listSeriesFormats, readGalleryStory } from "./series-formats";
import { readSeriesExample } from "./series-episodes";
it("opens six complete offline Geo stories from the same gallery IDs", async ({
  onTestFinished,
}) => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("Offline"));
  onTestFinished(() => fetch.mockRestore());
  const formats = await listSeriesFormats();
  const titles = new Set<string>(),
    aspects = new Set<string>();
  for (const pack of geoPacks) {
    expect(formats.find((f) => f.id === pack.id)?.examples).toHaveLength(3);
    for (const [i, ex] of pack.examples.entries()) {
      const item = await readGalleryStory(pack.id, i);
      const { episode, warnings } = compileSeries(item.storyboard);
      const saved = await readSeriesExample(ex.id);
      expect(warnings).toEqual([]);
      expect(saved).toEqual(item.episode);
      expect(JSON.parse(JSON.stringify(episode))).toEqual(item.episode);
      expect(episode.episode.mark).toBe(item.title);
      const book = seriesBibliography(episode);
      expect(book.issues).toEqual([]);
      expect(
        [...(book.mapCredits ?? []), ...(book.historyCredits ?? [])].length,
      ).toBeGreaterThan(0);
      expect(episode.scenes[0]!.lines[0]!.text).toContain("?");
      const card = geoExamples.find((item) => item.id === ex.id)!;
      expect(card.storyboard).toEqual(item.storyboard);
      expect(card.duration).toBeCloseTo(draftTimeline(episode).total, 3);
      for (const scene of episode.scenes)
        expect(formatComposition(scene, episode.episode.aspect)).toMatch(
          /geo-map|historical-panel/,
        );
      titles.add(item.title);
      aspects.add(episode.episode.aspect!);
    }
  }
  expect(titles.size).toBe(6);
  expect(aspects.size).toBe(3);
  expect(fetch).not.toHaveBeenCalled();
});
