import { z } from "zod";
import { channelRecordSchema, channelProfileSchema } from "./channel";
import { hashSeed } from "@/video/variety";
import { keepSides, parseDialogue, skitBoard } from "./skit";
import type { SeriesAspect } from "./aspect";
export function startShow(board: ReturnType<typeof skitBoard>, name: string) {
  if (!name.trim()) return board;
  const { pack } = board;
  const profile = channelProfileSchema.parse({
    version: 1,
    id: "show-" + hashSeed(name.trim()).toString(36),
    revision: 1,
    name: name.trim(),
    audience: "general",
    preferredPack: pack.id,
    set: pack.profile.set,
    accent: "#22d3ee",
    captionStyle: "comic",
    cast: pack.cast,
    opening: pack.continuity,
    questions: [],
  });
  return { ...board, pack: { ...pack, channel: { profile } } };
}
type Channel = z.infer<typeof channelRecordSchema>;
export function continuationFor(input: unknown) {
  const saved = z
    .object({
      channel: channelRecordSchema,
      episode: z.object({ aspect: z.enum(["9:16", "16:9", "1:1"]).optional() }),
    })
    .safeParse(input);
  if (!saved.success) return;
  const { channel, episode } = saved.data;
  if (
    channel.effective.pack !== "stickman-skit" ||
    channel.profile.cast.length !== 2 ||
    channel.profile.cast.some((c, i) => c.id !== channel.effective.cast[i])
  )
    return;
  return { channel, aspect: episode.aspect };
}
export function sequelBoard(
  channel: Channel,
  title: string,
  format: SeriesAspect,
  script: string,
  ask: string,
  resolve: string[],
) {
  const { profile, continuation: previous, effective } = channel;
  const { names, groups } = parseDialogue(script);
  const ids = names.map(
    (n) =>
      profile.cast.find((c) => c.name.toLowerCase() === n.toLowerCase())?.id,
  );
  if (ids.some((id) => !id) || ids[0] === ids[1])
    throw Error(
      "Use the saved cast names: " + profile.cast.map((c) => c.name).join(", "),
    );
  const pack = {
    id: "stickman-skit",
    version: 1,
    acting: "directed",
    profile: { set: effective.set, accent: effective.accent },
    continuity: previous.state,
    channel: {
      profile,
      previous,
      captionStyle: effective.captionStyle,
      ask: ask.trim() ? [ask.trim()] : [],
      resolve,
    },
  };
  return {
    version: 1,
    title,
    format,
    pack,
    scenes: groups.map((turns, i) => {
      const lines = turns.map((l) => ({
        ...l,
        speaker: ids[l.speaker === "a" ? 0 : 1]!,
      }));
      const [first, ...additionalLines] = lines;
      return {
        type: i ? "statement" : "hook",
        headline: title.slice(0, 60),
        narration: first.text,
        staging: {
          key: "scene-" + (i + 1),
          speaker: first.speaker,
          additionalLines,
          ...keepSides(
            lines.map((l) => l.speaker),
            profile.cast[0].id,
          ),
        },
      };
    }),
  };
}
