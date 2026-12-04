/**
 * Stickman, round two (M7): which episodes load the skit add-on
 * (`compose/skit-plus.js`). Only episodes that use one of its features load it,
 * so every other project builds byte-identical.
 */
import type { SeriesEpisode } from "./schema";

type Element = NonNullable<
  SeriesEpisode["scenes"][number]["compose"]
>["elements"][number];
type Skit = Extract<Element, { type: "skit" }>;

/** Whether a skit uses a round-two feature. */
export function skitUsesPlus(skit: Skit): boolean {
  return (
    (skit.labels ?? []).some((l) => l.pause !== undefined) ||
    (skit.actions?.length ?? 0) > 0
  );
}

/** Whether an episode loads the skit add-on. */
export function episodeUsesSkitPlus(episode: SeriesEpisode): boolean {
  return episode.scenes.some((s) =>
    (s.compose?.elements ?? []).some(
      (e) => e.type === "skit" && skitUsesPlus(e),
    ),
  );
}
