import { reactionSeconds } from "./reaction";
import { z } from "zod";
import { hashSeed } from "@/video/variety";
import type { SeriesEpisode, SeriesScene, SeriesTimeline } from "./schema";
import type { ComposeSpec } from "./compose/schema";

const framing = z.enum(["wide", "medium", "detail", "reaction", "two-shot"]);
const beat = z.enum([
  "hook",
  "setup",
  "explanation",
  "reaction",
  "reveal",
  "closing",
]);
const transition = z.enum(["cut", "fade", "wipe", "match"]);
const cue = z.strictObject({
  line: z
    .number()
    .int()
    .min(0)
    .max(39)
    .describe("Zero-based line that cues the camera."),
  word: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .optional()
    .describe("Optional spoken word in that line."),
});
const constraints = {
  focus: z
    .tuple([z.number().min(0).max(1920), z.number().min(0).max(1080)])
    .optional()
    .describe(
      "Lock camera focus to this point on the landscape stage in pixels.",
    ),
  reducedMotion: z
    .boolean()
    .optional()
    .describe("Use fixed framing and a cut between scenes."),
  minHold: z
    .number()
    .min(1)
    .max(30)
    .optional()
    .describe("Minimum duration of this shot in seconds."),
};
export const beatInputSchema = z.strictObject({
  ...constraints,
  beat: beat.describe("Story purpose of this shot."),
  shot: framing.optional().describe("Explicit framing for this beat."),
  at: cue.optional().describe("Narration cue for the framing change."),
  transition: transition.optional().describe("How the scene opens."),
  hold: z
    .boolean()
    .optional()
    .describe("Keep the preceding shot and camera position."),
  variant: z
    .number()
    .int()
    .min(0)
    .max(9999)
    .optional()
    .describe("Local variation of this scene."),
});
type BeatInput = z.infer<typeof beatInputSchema>;
export const shotPlanSchema = z.strictObject({
  ...constraints,
  beat,
  shot: framing,
  transition,
  at: cue,
  held: z.boolean(),
  reason: z.string(),
  recipe: z.string(),
  zoom: z.number().min(0.3).max(4),
});
type Shot = z.infer<typeof shotPlanSchema>;
const choices: Record<BeatInput["beat"], Shot["shot"][]> = {
  hook: ["detail", "medium", "wide"],
  setup: ["wide", "two-shot", "medium"],
  explanation: ["medium", "detail", "two-shot"],
  reaction: ["reaction", "medium", "detail"],
  reveal: ["detail", "wide", "medium"],
  closing: ["wide", "medium", "two-shot"],
};
const zoom = {
  wide: 1,
  medium: 1.06,
  detail: 1.14,
  reaction: 1.1,
  "two-shot": 1.02,
};
const wordKey = (s: string) =>
  s.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
function wordIndex(text: string, word: string) {
  const key = wordKey(word);
  return key
    ? text
        .trim()
        .split(/\s+/)
        .findIndex((w) => wordKey(w) === key)
    : -1;
}
export function planBeat(
  input: BeatInput,
  seed: string | number,
  slug: string,
  previous: Shot | undefined,
  lines: { text: string; say?: string }[],
  compose: ComposeSpec,
  pointer: string,
): Shot {
  const at = input.at ?? { line: 0 };
  const line = lines[at.line];
  if (!line)
    throw new Error(pointer + "/at/line: choose an existing spoken line.");
  if (at.word && wordIndex(line.say ?? line.text, at.word) < 0)
    throw new Error(pointer + "/at/word: choose a word spoken in that line.");
  if (input.hold && (!previous || (input.shot && input.shot !== previous.shot)))
    throw new Error(
      pointer + "/hold: a held shot needs a matching preceding shot.",
    );
  const options = choices[input.beat];
  const offset =
    (hashSeed(String(seed) + "|" + slug) + (input.variant ?? 0)) %
    options.length;
  const ranked = [...options.slice(offset), ...options.slice(0, offset)];
  const selectable = [
    ...new Set([...choices[input.beat], ...framing.options]),
  ].filter((s) => s !== previous?.shot);
  const shot = input.hold
    ? previous!.shot
    : input.variant !== undefined
      ? selectable[
          (hashSeed(String(seed) + "|" + slug) + input.variant) %
            selectable.length
        ]!
      : (input.shot ?? ranked.find((s) => s !== previous?.shot)!);
  const first = compose.elements[0];
  return {
    focus: input.focus ?? (input.hold ? previous?.focus : undefined),
    reducedMotion: input.reducedMotion,
    minHold: input.minHold,
    beat: input.beat,
    shot,
    at,
    held: input.hold ?? false,
    zoom: zoom[shot],
    transition: input.reducedMotion
      ? "cut"
      : (input.transition ??
        (input.hold ? "cut" : input.beat === "closing" ? "fade" : "cut")),
    recipe:
      first?.type === "recipe" ? first.recipe : (first?.type ?? "backdrop"),
    reason:
      input.variant !== undefined
        ? input.beat + " variation " + input.variant + ": " + shot + " framing."
        : input.hold
          ? "Hold the preceding framing."
          : input.shot
            ? "Explicit scene framing."
            : input.beat + " beat, seeded " + shot + " framing.",
  };
}
export function timedShot(
  scene: SeriesScene,
  timed: SeriesTimeline["scenes"][number] | undefined,
  i: number,
) {
  const shot = scene.direction;
  if (!shot) return undefined;
  const line = timed?.lines[shot.at.line];
  const pointer = "/scenes/" + i + "/direction/at";
  if (!timed || timed.id !== scene.id || !line)
    throw new Error(pointer + "/line: no matching line in the timeline.");
  let cueSeconds = line.start;
  if (shot.at.word) {
    const target = wordKey(shot.at.word);
    const measured = line.words?.find((w) => wordKey(w.text) === target);
    const text = scene.lines[shot.at.line]?.say ?? line.text;
    const index = wordIndex(text, shot.at.word);
    if (index < 0)
      throw new Error(pointer + "/word: word is missing in the timeline.");
    cueSeconds +=
      measured?.startSeconds ??
      ((line.end - line.start) * index) / text.trim().split(/\s+/).length;
  }
  const anchor = scene.reaction?.anchor;
  if (
    anchor !== undefined &&
    typeof anchor !== "number" &&
    anchor.line === shot.at.line &&
    anchor.word === shot.at.word
  )
    cueSeconds = reactionSeconds(anchor, timed);
  if (cueSeconds < timed.start || cueSeconds > timed.start + timed.dur)
    throw new Error(pointer + ": cue falls outside the shot.");
  return {
    scene: scene.slug,
    ...shot,
    start: timed.start,
    end: timed.start + timed.dur,
    cueSeconds,
  };
}

export function shotTimeline(episode: SeriesEpisode, timeline: SeriesTimeline) {
  return episode.scenes.flatMap(
    (scene, i) => timedShot(scene, timeline.scenes[i], i) ?? [],
  );
}
/** Resolve only the planned cue. Manually authored camera keys keep their original semantics. */
export function applyShotTiming(
  scene: SeriesScene,
  timed: SeriesTimeline["scenes"][number],
  i: number,
): SeriesScene {
  const shot = timedShot(scene, timed, i);
  if (!shot || !scene.compose) return scene;
  const camera = scene.compose.camera.map((k) => {
    if (
      typeof k.at === "object" &&
      k.at.line === shot.at.line &&
      k.at.word === shot.at.word &&
      k.at.at === undefined &&
      k.at.offset === undefined &&
      k.at.t === undefined &&
      k.at.end === undefined
    )
      return { ...k, at: shot.cueSeconds - shot.start };
    return k;
  });
  return { ...scene, compose: { ...scene.compose, camera } };
}
