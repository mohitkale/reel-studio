import { z } from "zod";
import { hashSeed } from "@/video/variety";
import { directDialogue } from "./acting";
import { reactionSchema, stageReaction } from "./reaction";
import type { SeriesEpisode } from "./schema";
import { composeSchema } from "./compose/schema";
export const hookStyles = [
  "comedy",
  "curiosity",
  "challenge",
  "dramatic",
  "pov",
  "spoiler",
  "silent",
] as const;
const text = z.string().trim().min(1).max(180);
const turn = z.strictObject({
  speaker: reactionSchema.shape.actor.describe("Onstage speaker ID."),
  text: text.describe("Displayed words."),
  say: text.optional().describe("Optional pronunciation of this line."),
});
export const openingSchema = z.strictObject({
  version: z.literal(1).describe("Opening format version."),
  sourceRevision: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .describe("SHA-256 of the saved source episode."),
  range: z
    .tuple([z.literal(0), z.literal(1)])
    .describe("Replace only the first scene. End is exclusive."),
  style: z
    .enum(hookStyles)
    .describe("Opening template to use with supplied facts."),
  lines: z
    .array(turn)
    .min(1)
    .max(4)
    .describe("Exact lines for this take. Silent uses one visual label."),
  seed: reactionSchema.shape.seed.describe("Stable take seed."),
  reaction: reactionSchema
    .optional()
    .describe("Optional local actor performance in the first shot."),
  camera: z.enum(["fixed", "push"]).describe("Opening framing."),
  captions: z
    .enum(["on", "off"])
    .describe("Caption visibility in this shot only."),
  budget: z.number().min(1).max(20).describe("Opening time budget in seconds."),
  sound: z
    .enum(["warm", "dark", "Am", "mute"])
    .describe("Local music mood or intentional mute."),
});
export type Opening = z.infer<typeof openingSchema>;
export function hookTemplates(
  sourceRevision: string,
  lines: Opening["lines"],
  seed = 17,
): Opening[] {
  const first = lines[0]!,
    fact = first.text;
  const copy = {
    comedy: fact,
    curiosity: "What happened? " + fact,
    challenge: "Can you spot the problem? " + fact,
    dramatic: "Then it happened. " + fact,
    pov: "POV. " + fact,
    spoiler: "Here is the twist. " + fact,
    silent: fact,
  };
  return hookStyles.map((style) => {
    const silent = style === "silent";
    return {
      version: 1,
      style,
      sourceRevision,
      range: [0, 1],
      lines:
        style === "comedy"
          ? lines
          : silent
            ? [{ speaker: first.speaker, text: fact }]
            : [
                { speaker: first.speaker, text: copy[style] },
                ...lines.slice(1),
              ],
      seed,
      budget: 6,
      captions: silent ? "off" : "on",
      camera: style === "pov" ? "fixed" : "push",
      sound: silent ? "mute" : style === "dramatic" ? "dark" : "warm",
      reaction: {
        id: style === "dramatic" ? "plot-twist" : "double-take",
        version: 1,
        seed,
        actor: lines[1]?.speaker ?? first.speaker,
        anchor: silent ? 0.35 : { line: 0 },
        ...(silent ? { audio: "off" as const } : {}),
      },
    };
  });
}
type Fail = (path: string, message: string) => never;
export function directOpening(
  episode: SeriesEpisode,
  h: Opening,
  reduced: boolean,
  fail: Fail,
) {
  const scene = episode.scenes[0]!,
    compose = scene.compose,
    skit = compose?.elements.find((e) => e.type === "skit");
  if (!compose || !skit || !scene.direction)
    return fail(
      "/pack/opening",
      "Choose a directed skit with a spoken opening.",
    );
  if (
    episode.scenes[1]?.direction?.held ||
    episode.scenes[1]?.direction?.transition === "match"
  )
    return fail(
      "/scenes/1/staging/direction",
      "Release the linked shot or match cut across the opening.",
    );
  const silent = h.style === "silent";
  if (
    silent &&
    (h.lines.length !== 1 ||
      h.lines[0]!.say ||
      h.sound !== "mute" ||
      h.captions !== "off" ||
      (h.reaction &&
        (typeof h.reaction.anchor !== "number" || h.reaction.audio !== "off")))
  )
    return fail(
      "/pack/opening",
      "Use one visual label, a scene-time anchor, mute and no captions or effect.",
    );
  const actors = skit.cast.map((c) => c.id);
  const lines = h.lines.map(({ speaker, text, say }, i) => {
    if (!actors.includes(speaker))
      return fail(
        "/pack/opening/lines/" + i + "/speaker",
        "Choose a member of the opening cast.",
      );
    return { who: speaker, text, say };
  });
  const before = scene.lines;
  scene.lines = silent ? [] : lines;
  scene.dialogueHolds = [];
  scene.hold = silent ? h.budget : undefined;
  const acting = directDialogue(lines, {}, actors, false);
  skit.do = silent ? [] : acting.skit.do;
  if (silent) {
    const label = composeSchema.parse({
      elements: [
        {
          type: "title",
          text: lines[0]!.text,
          x: 960,
          y: 185,
          size: 60,
          w: 920,
          anchor: "center",
        },
      ],
    }).elements[0]!;
    compose.elements.push(label);
    delete scene.direction;
  } else {
    scene.direction.at = { line: 0 };
    scene.direction.beat = "hook";
  }
  const fixed = reduced || h.camera === "fixed";
  compose.steadyCamera = true;
  compose.camera = fixed
    ? [{ zoom: 1 }]
    : [{ zoom: 1 }, { at: 0.25, zoom: 1.07, dur: 0.4 }];
  if (scene.direction) scene.direction.zoom = fixed ? 1 : 1.07;
  const caps = episode.episode.noCaps.filter((id) => id !== scene.id);
  episode.episode.noCaps = h.captions === "off" ? [...caps, scene.id] : caps;
  const r = h.reaction;
  if (r && episode.cast?.find((c) => c.id === r.actor)?.rig)
    return fail("/pack/opening/reaction/actor", "Choose a bundled actor.");
  const reaction = r
    ? stageReaction(
        scene,
        {
          ...r,
          camera: fixed ? "fixed" : h.camera,
          audio: h.sound === "mute" ? "off" : r.audio,
        },
        {
          reduced,
          manual: false,
          fixed: false,
          path: "/pack/opening/reaction",
          fail,
        },
      )
    : undefined;
  const id = "hook-" + hashSeed(JSON.stringify(h)).toString(16);
  scene.opening = h;
  return {
    id,
    style: h.style,
    range: h.range,
    sourceRevision: h.sourceRevision,
    reaction,
    diff: {
      before,
      after: scene.lines,
      camera: h.camera,
      captions: h.captions,
      sound: h.sound,
      budget: h.budget,
    },
  };
}
