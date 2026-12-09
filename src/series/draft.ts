/**
 * The draft timeline of a whole episode: each scene's draft timing (from its
 * word count, `draftSceneTiming`), one after another. What `series:draft`, the
 * layout fixer and the review loop build projects with, so nothing is voiced.
 */
import { draftSceneTiming } from "./preview";
import type { SeriesEpisode, SeriesTimeline } from "./schema";

export function draftTimeline(episode: SeriesEpisode): SeriesTimeline {
  let t = 0;
  const timeline: SeriesTimeline = { total: 0, scenes: [] };
  for (const scene of episode.scenes) {
    const d = draftSceneTiming(scene);
    timeline.scenes.push({
      ...d,
      start: +t.toFixed(3),
      lines: d.lines.map((l) => ({
        ...l,
        start: +(l.start + t).toFixed(3),
        end: +(l.end + t).toFixed(3),
      })),
    });
    t += d.dur;
  }
  timeline.total = +t.toFixed(3);
  return timeline;
}
