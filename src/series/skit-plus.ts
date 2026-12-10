/**
 * Stickman, round two (M7): which episodes load the skit add-on
 * (`compose/skit-plus.js`). Only episodes that use one of its features load it,
 * so every other project builds byte-identical.
 */
import { isCloudVoice } from "./voice-selection";
import { SKIT_HOLDABLE, SKIT_PROPS, SKIT_SETS } from "./compose/schema";
import type { SeriesEpisode } from "./schema";

type Element = NonNullable<
  SeriesEpisode["scenes"][number]["compose"]
>["elements"][number];
type Skit = Extract<Element, { type: "skit" }>;

const NEW_PROPS = new Set<string>(SKIT_PROPS);
const NEW_HELD = new Set<string>(SKIT_HOLDABLE);
const NEW_SETS = new Set<string>(SKIT_SETS);
const heldKind = (h: unknown): string | undefined =>
  typeof h === "string"
    ? h
    : h && typeof h === "object" && "kind" in h
      ? String((h as { kind: unknown }).kind)
      : undefined;

/** Whether a skit uses a round-two feature. */
export function skitUsesPlus(skit: Skit): boolean {
  const held = [
    ...skit.cast.map((c) => heldKind(c.hold)),
    ...(skit.do ?? []).map((d) => heldKind(d.hold)),
  ];
  return (
    (skit.labels ?? []).some((l) => l.pause !== undefined) ||
    (skit.actions?.length ?? 0) > 0 ||
    (skit.reactions?.length ?? 0) > 0 ||
    (skit.props ?? []).some((p) => NEW_PROPS.has(p.kind)) ||
    held.some((k) => k !== undefined && NEW_HELD.has(k))
  );
}

/** Whether an episode loads the skit add-on. */
export function episodeUsesSkitPlus(episode: SeriesEpisode): boolean {
  const phonemes =
    episode.episode.lipSync === "phonemes" ||
    isCloudVoice(episode.voice) ||
    episode.cast?.some((c) => c.voice && isCloudVoice(c.voice));
  return episode.scenes.some((s) => {
    const set = s.compose?.set;
    if (
      set &&
      (NEW_SETS.has(set.type) ||
        (set.then ?? []).some((o) => NEW_SETS.has(o.type)))
    )
      return true;
    return (s.compose?.elements ?? []).some(
      (e) => e.type === "skit" && (phonemes || skitUsesPlus(e)),
    );
  });
}
