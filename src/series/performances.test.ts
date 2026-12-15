import { expect, it } from "vitest";
import { compileSeries } from "./compile";
import { draftTimeline } from "./draft";
import { cueReport } from "./score";
import { timedShot } from "./direction";
import { performances } from "./reaction";
import { SERIES_ASPECTS } from "./aspect";
import board from "../../examples/series/growth/lost-phone.json";
it("stages two distinct performances in every family", () => {
  const pairs = Object.groupBy(performances, (p) => p.family);
  expect(Object.keys(pairs)).toHaveLength(8);
  for (const pair of Object.values(pairs)) {
    expect(pair).toHaveLength(2);
    expect(pair![0].phases).not.toEqual(pair![1].phases);
  }
});
it.each(SERIES_ASPECTS)(
  "keeps the phone, actors and anchored camera through the cut in %s",
  (format) => {
    for (const p of performances) {
      const b = structuredClone(board);
      b.format = format;
      b.scenes[0].staging.reaction!.id = p.id;
      const { episode } = compileSeries(b),
        s = episode.scenes[0],
        skit = s.compose!.elements.find((e) => e.type === "skit")!;
      expect(skit.cast.find((c) => c.id === "mina")?.hold).toBe("phone");
      expect(s.lines[0].who).toBe("mina");
      const timeline = draftTimeline(episode),
        t = timeline.scenes[0];
      for (const shift of [0, 0.2]) {
        t.lines[0].start += shift;
        t.lines[0].end += shift;
        const at = timedShot(s, t, 0)!.cueSeconds;
        const effect = cueReport(episode, timeline).kept[0];
        if (p.audio === "off") expect(effect).toBeUndefined();
        else expect(Math.abs(at - effect.t)).toBeLessThan(1 / 30);
        expect(at + p.duration).toBeLessThan(timeline.scenes[1].start);
      }
    }
  },
);
it("retains expression in reduced motion and reports collisions without changing the score", () => {
  const b = structuredClone(board);
  Object.assign(b.pack, { motion: "reduced" });
  const { episode, reactions } = compileSeries(b);
  expect(reactions![0].cues.every((c) => c.pose === "stand")).toBe(true);
  expect(reactions![0].cues[1].expression).toBe("shocked");
  expect(episode.scenes[0].compose!.camera).toEqual([{ zoom: 1 }]);
  episode.scenes[0].sfx.push([1, "impact", 1, 0.3]);
  const report = cueReport(episode, draftTimeline(episode));
  expect(report.suppressed[0].path).toEqual("/scenes/0/sfx/0");
});
