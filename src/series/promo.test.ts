import { expect, it } from "vitest";
import { compileSeries } from "./compile";
import { draftTimeline } from "./draft";
import { promoExamples } from "./promo-examples";
import { SERIES_ASPECTS } from "./aspect";
import { checkSeriesEpisode } from "@/library/series-episodes";

for (const fixture of Object.values(promoExamples))
  it.each(SERIES_ASPECTS)(fixture.title + " %s", (format) => {
    const { episode } = compileSeries({ ...fixture, format });
    expect(checkSeriesEpisode(episode).issues).toEqual([]);
    const replay = compileSeries(JSON.parse(JSON.stringify(episode))).episode;
    expect(replay).toEqual(episode);
    expect(draftTimeline(replay)).toEqual(draftTimeline(episode));
    expect(episode.promo).toMatchObject({
      credit: fixture.pack.promo.credit,
      illustrative: true,
    });
    expect(
      episode.scenes
        .slice(1)
        .map((s) => s.compose?.elements.find((e) => e.type === "title")?.text),
    ).toEqual(fixture.scenes.slice(1).map((s) => s.narration));
    expect(episode.scenes.some((s) => s.lines.length)).toBe(
      fixture.pack.promo.sound === "narrated",
    );
    if (fixture.pack.promo.sound === "silent") {
      expect(episode.scenes[0]?.direction).toBeUndefined();
      expect(
        episode.scenes[0]?.compose?.camera?.some(
          (k) => typeof k.at === "number",
        ),
      ).toBe(true);
    }
  });
it("rejects missing references, recursion and unbounded steps", () => {
  const board = promoExamples.reveal;
  for (const changes of [
    { ending: null },
    { demo: [{ ...board.pack.promo.demo[0], demo: board }] },
    { demo: [{ ...board.pack.promo.demo[0], seconds: -1 }] },
  ]) {
    expect(() =>
      compileSeries({
        ...board,
        pack: { ...board.pack, promo: { ...board.pack.promo, ...changes } },
      }),
    ).toThrow(/\/pack\/promo/);
  }
});
