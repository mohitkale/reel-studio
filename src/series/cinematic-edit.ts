import { cinematicTrack } from "./cinematic-track";
import { slotSchema } from "./media-slot";
import { z } from "zod";
import { directShots } from "./cinematic";
import {
  cinematicDirection,
  cinematicLook,
  type CinematicSettings,
  type CinematicShot,
} from "./cinematic-schema";

const directedScene = z.looseObject({
  id: z.string(),
  slug: z.string(),
  mediaSlot: slotSchema.optional(),
  format: z.literal("compose"),
  lines: z.array(z.unknown()).length(0),
  sfx: z.array(z.unknown()),
  compose: z.looseObject({
    elements: z.tuple(
      [
        z.looseObject({
          type: z.literal("cinematic"),
          ...cinematicLook.shape,
          direction: cinematicDirection,
          seed: z.number(),
        }),
      ],
      z.unknown(),
    ),
  }),
});
const directedEpisode = z.looseObject({
  scenes: z.array(directedScene).min(1).max(30),
  score: z.looseObject({
    soundtrack: cinematicTrack.optional(),
    bpm: z.number().min(60).max(180),
    moments: z.array(z.looseObject({ scene: z.string(), type: z.string() })),
  }),
  episode: z.looseObject({}),
});
const author = z.looseObject({
  source: z.looseObject({
    pack: z.looseObject({ id: z.literal("cinematic-edits") }),
    scenes: z.array(
      z.looseObject({ staging: z.looseObject({ key: z.string().optional() }) }),
    ),
  }),
});
export function readDirection(input: unknown) {
  const draft = directedEpisode.safeParse(input).data;
  if (!draft) return;
  const film = draft.scenes[0]!.compose.elements[0];
  const settings: CinematicSettings = {
    bpm: draft.score.bpm,
    ...(draft.score.soundtrack && { soundtrack: draft.score.soundtrack }),
    palette: film.palette,
    motion: film.motion,
    loop: draft.scenes.some((s) => !!s.compose.elements[0].direction.returnTo),
  };
  const shots = draft.scenes.map((s) => s.compose.elements[0].direction.shot);
  return { draft, settings, shots, seed: film.seed };
}

type Edit = {
  settings?: CinematicSettings;
  media?: { index: number; slot?: z.infer<typeof slotSchema> };
  change?: { index: number; shot: CinematicShot };
  scenes?: unknown[];
};
/** Rebuild only managed timing and camera fields. Keep extra layers and custom cues. */
export function editDirection<T>(input: T, edit: Edit): T {
  const current = readDirection(input);
  if (!current) return input;
  const { draft, settings, shots, seed } = current;
  const entries = edit.scenes
    ? z.array(directedScene).min(1).max(30).safeParse(edit.scenes).data
    : draft.scenes;
  if (!entries) return input;
  const next = edit.settings ?? settings;
  const before = directShots(
    draft.scenes.map((s, i) => ({ id: s.id, shot: shots[i]! })),
    settings,
    seed,
  );
  const rows = entries.map((scene, i) => {
    const index = draft.scenes.findIndex((s) => s.id === scene.id);
    const original =
      index >= 0 ? index : draft.scenes.findIndex((s) => s.slug === scene.slug);
    const shot =
      edit.change?.index === i
        ? edit.change.shot
        : scene.compose.elements[0].direction.shot;
    return { id: scene.id, scene, original, shot };
  });
  const plan = directShots(rows, next, seed);
  const metadata = author.safeParse(draft.authoring).data;
  const seen = new Set<string>();
  const scenes = rows.map(({ scene, original }, i) => {
    const generated = plan.scenes[i]!;
    const { element, hold } = generated;
    const [film, ...overlays] = scene.compose.elements;
    const old = before.scenes[original]?.sfx ?? [];
    const extra = scene.sfx.filter(
      (c) => !old.some((o) => JSON.stringify(o) === JSON.stringify(c)),
    );
    let slug = scene.slug;
    if (seen.has(slug)) slug = scene.id;
    seen.add(slug);
    return {
      ...scene,
      ...(edit.media?.index === i ? { mediaSlot: edit.media.slot } : {}),
      slug,
      hold,
      sfx: [...generated.sfx, ...extra],
      compose: {
        ...scene.compose,
        elements: [{ ...film, ...element }, ...overlays],
      },
    };
  });
  if (metadata) {
    const source = metadata.source;
    source.pack.cinematic = next;
    if (next.motion > 0 && source.reduceMotion === true)
      source.reduceMotion = false;
    source.scenes = rows.map(({ original, shot }, i) => {
      const previous = source.scenes[original] ?? {
        type: "statement",
        headline: shot.subject,
        narration: "Follow the " + shot.subject + ".",
      };
      return {
        ...previous,
        staging: {
          ...("staging" in previous ? previous.staging : {}),
          key: scenes[i]!.slug,
          mediaSlot: scenes[i]!.mediaSlot,
          shot,
        },
      };
    });
  }
  const extra = draft.score.moments.filter(
    (m) =>
      scenes.some((s) => s.id === m.scene) &&
      !before.moments.some(
        (old) =>
          old.scene === m.scene &&
          old.type === m.type &&
          old.offset === m.offset &&
          old.length === m.length,
      ),
  );
  return {
    ...input,
    scenes,
    episode: { ...draft.episode, noCaps: scenes.map((s) => s.id) },
    score: {
      ...draft.score,
      bpm: next.bpm,
      soundtrack: next.soundtrack,
      moments: [...plan.moments, ...extra],
    },
    ...(metadata ? { authoring: metadata } : {}),
  };
}
