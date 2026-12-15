import { z } from "zod";
import {
  STICK_EXPRESSIONS,
  STICK_POSES,
  STICK_STYLE_NAMES,
} from "./compose/schema";
import type { SeriesScene } from "./schema";

const phase = z.strictObject({
  fraction: z
    .number()
    .min(0)
    .max(0.95)
    .describe("Start as a fraction of the performance duration."),
  pose: z.enum(STICK_POSES).describe("Gesture on the bundled stick rig."),
  expression: z
    .enum(STICK_EXPRESSIONS)
    .describe("Expression held until the next phase."),
});
const anchor = z.union([
  z.number().min(0).max(120),
  z.strictObject({
    line: z.number().int().min(0).max(39).describe("Zero-based caption line."),
    word: z
      .string()
      .regex(/^[\p{L}\p{N}’'-]{1,60}$/u)
      .optional()
      .describe("Unique word in that caption, including case."),
  }),
]);
const audio = z.enum(["boing", "thud", "scratch", "slip", "error", "off"]);
export const reactionSchema = z.strictObject({
  id: z.enum(["double-take"]).describe("Pinned local performance name."),
  version: z.literal(1).describe("Reaction format version."),
  actor: z
    .string()
    .regex(/^[a-z][a-z0-9-]{0,23}$/)
    .describe("On-stage cast id."),
  anchor: anchor.describe("Scene seconds or a spoken line and optional word."),
  seed: z
    .number()
    .int()
    .min(0)
    .max(2147483647)
    .describe("Stable gesture variation seed."),
  duration: z
    .number()
    .min(0.6)
    .max(5)
    .optional()
    .describe("Seconds from notice to release."),
  intensity: z
    .enum(["soft", "normal", "bold"])
    .optional()
    .describe("Controls emphasis, camera and gain."),
  phases: z
    .array(phase)
    .min(2)
    .max(6)
    .optional()
    .describe("Replace the preset gestures in increasing order from zero."),
  camera: z
    .enum(["push", "fixed"])
    .optional()
    .describe("Local camera move, restrained by framing and motion settings."),
  audio: audio.optional().describe("Bundled synth effect or a quiet reaction."),
});
export type Reaction = z.infer<typeof reactionSchema>;
export const compatibleStyles = STICK_STYLE_NAMES;
export const performances = [
  {
    id: "double-take",
    family: "shock",
    intent: "Notice an impossible detail twice",
    duration: 1.6,
    audio: "boing",
    phases: [
      { fraction: 0, pose: "think", expression: "confused" },
      { fraction: 0.26, pose: "panic", expression: "shocked" },
      { fraction: 0.58, pose: "shrug", expression: "confused" },
      { fraction: 0.76, pose: "cross", expression: "shocked" },
    ],
  },
] satisfies Array<{
  id: Reaction["id"];
  family: string;
  intent: string;
  duration: number;
  audio: NonNullable<Reaction["audio"]>;
  phases: z.infer<typeof phase>[];
}>;
type Fail = (path: string, message: string) => never;
export function stageReaction(
  scene: SeriesScene,
  r: Reaction,
  options: {
    reduced: boolean;
    manual: boolean;
    fixed: boolean;
    path: string;
    fail: Fail;
  },
) {
  const { actor, anchor: at } = r;
  const { path, fail, reduced } = options;
  const skit = scene.compose?.elements.find(
    (e) => e.type === "skit" && e.cast.some((c) => c.id === actor),
  );
  if (skit?.type !== "skit" || !scene.compose)
    return fail(path + "/actor", "Choose an actor on stage in a skit.");
  if (typeof at !== "number") {
    const line = scene.lines[at.line];
    if (!line)
      return fail(
        path + "/anchor/line",
        "Choose an existing spoken line or use scene seconds.",
      );
    if (
      at.word &&
      line.text.split(/[^\p{L}\p{N}’'-]+/u).filter((w) => w === at.word)
        .length !== 1
    )
      return fail(
        path + "/anchor/word",
        "Choose a unique word with matching case or omit word.",
      );
  }
  if (
    skit.actions?.some((c) => c.who === actor || c.with === actor) ||
    skit.reactions?.some((c) => !c.who || c.who === actor) ||
    (options.manual &&
      skit.do?.some(
        (c) => c.who === actor && (c.pose || c.expression || c.move),
      ))
  )
    return fail(
      path + "/actor",
      "Move this actor's manual action to a separate beat or remove the preset.",
    );
  const preset = performances.find((p) => p.id === r.id)!;
  const duration = r.duration ?? preset.duration,
    intensity = r.intensity ?? "normal";
  const phases = r.phases ?? preset.phases;
  const offset = (seconds: number) =>
    typeof at === "number"
      ? +(at + seconds).toFixed(3)
      : { ...at, offset: +seconds.toFixed(3) };
  const cues = phases.map(({ fraction, pose, expression }, i) => {
    if (i === 0 ? fraction !== 0 : fraction <= phases[i - 1]!.fraction)
      return fail(
        path + "/phases/" + i + "/fraction",
        "Start at zero and increase each fraction.",
      );
    if (["walk", "run", "fall"].includes(pose))
      return fail(
        path + "/phases/" + i + "/pose",
        "Use an in-place gesture such as shrug.",
      );
    return {
      at: offset(duration * fraction),
      who: actor,
      pose: reduced || intensity === "soft" ? ("stand" as const) : pose,
      expression,
    };
  });
  const original = skit.cast.find((c) => c.id === actor)!;
  const prior = skit.do?.filter(
    (c) =>
      c.who === actor &&
      typeof at !== "number" &&
      typeof c.at === "object" &&
      c.at.line === at.line &&
      !c.at.at,
  );
  const recover = {
    who: actor,
    at: offset(duration),
    pose: prior?.findLast((c) => c.pose)?.pose ?? original.pose ?? "stand",
    expression:
      prior?.findLast((c) => c.expression)?.expression ??
      original.expression ??
      "neutral",
  };
  skit.do = [...(skit.do ?? []), ...cues, recover];
  if (typeof at === "number")
    scene.hold = Math.max(scene.hold ?? 1, at + duration + 0.32);
  else
    scene.dialogueHolds = [
      ...(scene.dialogueHolds ?? []),
      { line: at.line, seconds: duration },
    ];
  const effect = r.audio ?? preset.audio;
  const gain = { soft: 0.48, normal: 0.8, bold: 1.1 }[intensity];
  if (effect !== "off")
    scene.sfx.push(
      typeof at === "number"
        ? [at, effect, gain, 0.5]
        : { ...at, type: effect, gain, dur: 0.5, offset: 0 },
    );
  const camera = options.fixed
    ? "manual"
    : reduced || intensity === "soft" || r.camera === "fixed"
      ? "fixed"
      : "push";
  if (camera !== "manual") {
    const zoom = (intensity === "bold" ? 1.15 : 1.08) + (r.seed % 4) / 100;
    scene.compose.camera =
      camera === "fixed"
        ? [{ zoom: 1 }]
        : [
            { zoom: 1 },
            { at, zoom, dur: duration * 0.25 },
            { at: offset(duration * 0.74), zoom: 1, dur: duration * 0.26 },
          ];
    scene.compose.steadyCamera = true;
    if (scene.direction) scene.direction.zoom = camera === "fixed" ? 1 : zoom;
  }
  return {
    scene: scene.slug,
    id: r.id,
    actor,
    duration,
    intensity,
    anchor: at,
    cues,
    recover,
    camera,
    effect,
    reduced,
    seed: r.seed,
  };
}
