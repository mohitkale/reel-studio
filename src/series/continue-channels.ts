import { z } from "zod";
import { channelRecordSchema } from "./channel";
import {
  channelLooks,
  starterStyleSchema,
  starters,
  type Starter,
  type StarterStyle,
} from "./channel-starters";
import {
  seriesVoiceSchema,
  isCloudVoice,
  localHindiSpeech,
  type SeriesVoice,
} from "./voice-selection";
import { continuationFor } from "./skit-show";

type Channel = z.infer<typeof channelRecordSchema>;
export type ShowSummary = {
  id: string;
  name: string;
  number: number;
  kind: string;
  brand?: string;
  ambiguous?: boolean;
};

const savedStarter = z.object({
  cut: z.undefined().optional(),
  authoring: z
    .object({ starterDefaults: starterStyleSchema.optional() })
    .optional(),
  channel: channelRecordSchema,
  episode: z.object({
    aspect: starterStyleSchema.shape.format.default("16:9"),
    captions: z
      .object({ style: starterStyleSchema.shape.captionStyle.optional() })
      .optional(),
  }),
  voice: seriesVoiceSchema,
  score: z.object({ musicVolume: z.number().optional() }).optional(),
  brand: z
    .object({
      handle: starterStyleSchema.shape.handle,
      colors: z.object({ accent: starterStyleSchema.shape.accent }).optional(),
    })
    .optional(),
  scenes: z.array(
    z.object({
      slug: z.string().optional(),
      compose: z
        .object({
          elements: z
            .array(
              z.object({
                illustration: z
                  .object({ still: z.boolean().optional() })
                  .optional(),
              }),
            )
            .optional(),
        })
        .optional(),
    }),
  ),
});

function canContinue({ profile, continuation, effective }: Channel) {
  return (
    continuation.channel === profile.id &&
    continuation.number === effective.number &&
    continuation.number < 9999
  );
}

/** Recover the starter and the saved episode's own settings, independent of UI defaults. */
export function starterContinuation(raw: unknown):
  | {
      starter: Starter;
      style: StarterStyle;
      previous: Channel;
      replacementFor?: SeriesVoice;
    }
  | undefined {
  const saved = savedStarter.safeParse(raw);
  if (!saved.success) return;
  const { channel: previous, scenes, voice, score, episode } = saved.data;
  const { effective, profile } = previous;
  if (
    !canContinue(previous) ||
    effective.pack !== "recipe-explainer" ||
    profile.name.length > 40
  )
    return;
  const slug = scenes.find((s) => s.slug?.startsWith("starter-"))?.slug;
  const starter = starters.find((s) => "starter-" + s.id === slug);
  if (!starter) return;
  const look = Object.entries(channelLooks).find(
    ([, l]) => l.set === effective.set,
  );
  if (!look) return;
  const art = scenes
    .find((s) => s.slug === slug)
    ?.compose?.elements?.find((e) => e.illustration)?.illustration;
  const accent = saved.data.brand?.colors?.accent ?? effective.accent;
  const handle = saved.data.brand?.handle ?? profile.handle;
  // The guided recipe compiler uses Kokoro. Keep cloud and unavailable
  // local voices discoverable without implicitly submitting a paid request.
  const replace = isCloudVoice(voice) || localHindiSpeech(voice, undefined, "");
  const local = profile.cast[0]?.voiceId;
  const style = starterStyleSchema.safeParse({
    voiceId: replace
      ? local && !/^h[fm]_/.test(local)
        ? local
        : "af_heart"
      : voice.voiceId,
    speed: voice.speed,
    look: look[0],
    ...(art ? (art.still ? { motion: "still" } : {}) : { motion: "classic" }),
    ...(accent.toLowerCase() !== look[1].accent ? { accent } : {}),
    ...(handle ? { handle } : {}),
    format: episode.aspect,
    captionStyle: episode.captions?.style ?? effective.captionStyle,
    music: score?.musicVolume !== 0,
  });
  if (style.success)
    return {
      starter,
      style: saved.data.authoring?.starterDefaults ?? style.data,
      previous,
      ...(replace ? { replacementFor: voice } : {}),
    };
}

/** Keep scripts, cast and outstanding questions out of the library listing. */
export function showSummary(raw: unknown): ShowSummary | undefined {
  if (
    !raw ||
    typeof raw !== "object" ||
    !("channel" in raw) ||
    !raw.channel ||
    ("cut" in raw && raw.cut !== undefined)
  )
    return;
  const geo = channelRecordSchema.safeParse(raw.channel);
  if (geo.success && geo.data.profile.geo && canContinue(geo.data)) {
    const { profile, continuation } = geo.data;
    return {
      id: profile.id,
      name: profile.name,
      number: continuation.number,
      kind: "Geo Stories",
      brand: profile.handle || profile.accent,
    };
  }
  const starter = starterContinuation(raw);
  const channel = starter?.previous ?? continuationFor(raw)?.channel;
  if (!channel || !canContinue(channel)) return;
  return {
    id: channel.profile.id,
    name: channel.profile.name,
    number: channel.continuation.number,
    ...(starter && (starter.style.handle || starter.style.accent)
      ? { brand: starter.style.handle || starter.style.accent }
      : {}),
    kind: starter?.starter.name ?? "Stickman skit",
  };
}

/** Editing a pilot shouldn't make it the next episode's predecessor. */
export function latestShows<
  T extends { id: string; updatedAt: string; show?: ShowSummary },
>(rows: readonly T[]): (T & { show: ShowSummary })[] {
  const latest = new Map<string, T & { show: ShowSummary }>();
  // Older starters derived their identity from a title. Multiple saved copies
  // at the same position may belong to different creators. Never guess which.
  const positions = new Set<string>();
  const ambiguous = new Set<string>();
  for (const { show } of rows) {
    if (!show?.id.startsWith("guide-")) continue;
    const key = show.id + ":" + show.number;
    if (positions.has(key)) ambiguous.add(show.id);
    positions.add(key);
  }
  for (const row of rows) {
    const { show } = row;
    if (!show) continue;
    if (ambiguous.has(show.id)) {
      latest.set(show.id + ":" + row.id, {
        ...row,
        show: { ...show, ambiguous: true },
      });
      continue;
    }
    const prior = latest.get(show.id);
    if (
      !prior ||
      show.number > prior.show.number ||
      (show.number === prior.show.number && row.updatedAt > prior.updatedAt)
    )
      latest.set(show.id, { ...row, show });
  }
  return [...latest.values()].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}
