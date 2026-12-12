import { z } from "zod";
import {
  channelProfileSchema,
  channelRecordSchema,
  type ChannelProfile,
} from "./channel";
import { seasonManifestSchema } from "./season";
import type { geoBoard } from "./geo-start";

type Preferences = NonNullable<ChannelProfile["geo"]>;
type Options = Omit<Preferences, "aspect"> & {
  id: string;
  name: string;
  voiceId: string;
  accent: string;
  handle: string;
  updateDefaults: boolean;
};
export type GeoContinuation = {
  profile: ChannelProfile & { geo: Preferences };
  continuation: z.infer<typeof channelRecordSchema>["continuation"];
};
export function geoContinuation(raw: unknown): GeoContinuation | undefined {
  const result = z
    .object({ cut: z.undefined().optional(), channel: channelRecordSchema })
    .safeParse(raw);
  if (!result.success) return;
  const { profile, continuation, effective } = result.data.channel;
  if (
    !profile.geo ||
    profile.id !== continuation.channel ||
    continuation.number !== effective.number ||
    continuation.number >= 9999
  )
    return;
  return { profile: { ...profile, geo: profile.geo }, continuation };
}

// A continuation only supplies a portable profile and episode number.
// The new subject begins with a fresh board, never a prior episode spread.
export function geoChannelBoard(
  board: NonNullable<ReturnType<typeof geoBoard>>,
  options: Options,
  next?: GeoContinuation,
) {
  const {
    id,
    name,
    handle,
    accent,
    voiceId,
    style,
    labels,
    reducedMotion,
    updateDefaults,
  } = options;
  if (next && (id !== next.profile.id || next.continuation.channel !== id))
    throw new Error("Choose the same channel or start a new one.");
  const prior = next?.profile;
  const candidate = channelProfileSchema.parse({
    version: 1,
    id,
    name,
    revision: prior?.revision ?? 1,
    audience: "general",
    preferredPack: prior?.preferredPack ?? "geo-stories",
    set: "blueprint",
    accent,
    ...(handle.trim() ? { handle: handle.trim() } : {}),
    captionStyle: prior?.captionStyle ?? "line",
    cast: [{ id: "host", name: "Host", voiceId, color: accent }],
    opening: { props: [], relationships: [] },
    questions: [],
    geo: {
      sourceStory: prior?.geo.sourceStory ?? options.sourceStory,
      style,
      labels,
      reducedMotion,
      aspect: board.format,
    },
  });
  const profile = !prior
    ? candidate
    : updateDefaults && JSON.stringify(candidate) !== JSON.stringify(prior)
      ? { ...candidate, revision: prior.revision + 1 }
      : prior;
  return {
    ...board,
    voice: { voiceId },
    pack: {
      ...board.pack,
      profile: { set: profile.set, accent },
      channel: {
        profile,
        ...(handle.trim() !== (profile.handle ?? "")
          ? { signature: handle.trim() }
          : {}),
        ...(next ? { previous: next.continuation, reset: true } : {}),
      },
    },
    scenes: board.scenes.map((s) => ({
      ...s,
      staging: {
        ...s.staging,
        map: { ...s.staging.map, style, labels, reducedMotion },
      },
    })),
  };
}

export function geoSeason(id: string, boards: Record<string, unknown>[]) {
  let channel: string | undefined;
  return seasonManifestSchema.parse({
    version: 1,
    id,
    episodes: boards.map((storyboard, i) => {
      const pin = z
        .object({
          pack: z.object({
            channel: z.object({ profile: channelProfileSchema }),
          }),
        })
        .parse(storyboard).pack.channel;
      if (!pin.profile.geo || (channel && channel !== pin.profile.id))
        throw new Error(
          "Each map in a season must belong to the same Geo channel.",
        );
      channel = pin.profile.id;
      return {
        key: "map-" + (i + 1),
        storyboard,
        ...(i ? { sequelOf: "map-" + i } : {}),
      };
    }),
  });
}
