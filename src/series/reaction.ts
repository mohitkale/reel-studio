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
  id: z
    .enum([
      "double-take",
      "freeze-frame",
      "slow-clap",
      "rimshot",
      "last-straw",
      "desk-sigh",
      "side-eye",
      "caught-you",
      "victory-hop",
      "small-win",
      "awkward-wave",
      "wrong-room",
      "aha",
      "closer-look",
      "plot-twist",
      "long-goodbye",
    ])
    .describe("Pinned local performance name."),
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
  {
    id: "freeze-frame",
    family: "shock",
    intent: "Hold still at surprising news",
    duration: 2.1,
    audio: "scratch",
    phases: [
      { fraction: 0, pose: "shrug", expression: "confused" },
      { fraction: 0.13, pose: "stand", expression: "shocked" },
      { fraction: 0.84, pose: "think", expression: "worried" },
    ],
  },
  {
    id: "slow-clap",
    family: "comedy",
    intent: "A dry response to a bad pun",
    duration: 1.9,
    audio: "off",
    phases: [
      { fraction: 0, pose: "cross", expression: "sleepy" },
      { fraction: 0.45, pose: "shrug", expression: "smug" },
      { fraction: 0.78, pose: "wave", expression: "happy" },
    ],
  },
  {
    id: "rimshot",
    family: "comedy",
    intent: "Land a punchline",
    duration: 1.1,
    audio: "boing",
    phases: [
      { fraction: 0, pose: "point", expression: "neutral" },
      { fraction: 0.2, pose: "celebrate", expression: "happy" },
      { fraction: 0.66, pose: "shrug", expression: "smug" },
    ],
  },
  {
    id: "last-straw",
    family: "frustration",
    intent: "Another missed deadline",
    duration: 1.7,
    audio: "thud",
    phases: [
      { fraction: 0, pose: "think", expression: "worried" },
      { fraction: 0.38, pose: "panic", expression: "angry" },
      { fraction: 0.68, pose: "cross", expression: "angry" },
    ],
  },
  {
    id: "desk-sigh",
    family: "frustration",
    intent: "A weary setback",
    duration: 2.3,
    audio: "error",
    phases: [
      { fraction: 0, pose: "stand", expression: "sad" },
      { fraction: 0.24, pose: "facepalm", expression: "worried" },
      { fraction: 0.75, pose: "shrug", expression: "sleepy" },
    ],
  },
  {
    id: "side-eye",
    family: "suspicion",
    intent: "Question a convenient excuse",
    duration: 1.8,
    audio: "off",
    phases: [
      { fraction: 0, pose: "stand", expression: "neutral" },
      { fraction: 0.56, pose: "cross", expression: "confused" },
      { fraction: 0.83, pose: "think", expression: "smug" },
    ],
  },
  {
    id: "caught-you",
    family: "suspicion",
    intent: "Spot a contradiction",
    duration: 1.25,
    audio: "scratch",
    phases: [
      { fraction: 0, pose: "think", expression: "confused" },
      { fraction: 0.21, pose: "point", expression: "angry" },
      { fraction: 0.63, pose: "cross", expression: "smug" },
    ],
  },
  {
    id: "victory-hop",
    family: "celebration",
    intent: "An unexpected win",
    duration: 1.35,
    audio: "boing",
    phases: [
      { fraction: 0, pose: "shrug", expression: "shocked" },
      { fraction: 0.18, pose: "jump", expression: "excited" },
      { fraction: 0.68, pose: "celebrate", expression: "happy" },
    ],
  },
  {
    id: "small-win",
    family: "celebration",
    intent: "A quiet personal best",
    duration: 2,
    audio: "off",
    phases: [
      { fraction: 0, pose: "think", expression: "worried" },
      { fraction: 0.49, pose: "wave", expression: "happy" },
      { fraction: 0.79, pose: "cross", expression: "smug" },
    ],
  },
  {
    id: "awkward-wave",
    family: "embarrassment",
    intent: "An awkward greeting",
    duration: 1.8,
    audio: "slip",
    phases: [
      { fraction: 0, pose: "wave", expression: "happy" },
      { fraction: 0.28, pose: "shrug", expression: "worried" },
      { fraction: 0.73, pose: "facepalm", expression: "sad" },
    ],
  },
  {
    id: "wrong-room",
    family: "embarrassment",
    intent: "An awkward interruption",
    duration: 2.2,
    audio: "off",
    phases: [
      { fraction: 0, pose: "stand", expression: "shocked" },
      { fraction: 0.52, pose: "facepalm", expression: "worried" },
      { fraction: 0.8, pose: "stand", expression: "sleepy" },
    ],
  },
  {
    id: "aha",
    family: "curiosity",
    intent: "Find the missing link",
    duration: 1.4,
    audio: "boing",
    phases: [
      { fraction: 0, pose: "think", expression: "confused" },
      { fraction: 0.47, pose: "point", expression: "excited" },
      { fraction: 0.74, pose: "wave", expression: "happy" },
    ],
  },
  {
    id: "closer-look",
    family: "curiosity",
    intent: "Inspect an unexpected clue",
    duration: 2.4,
    audio: "off",
    phases: [
      { fraction: 0, pose: "shrug", expression: "neutral" },
      { fraction: 0.22, pose: "think", expression: "confused" },
      { fraction: 0.66, pose: "point", expression: "shocked" },
    ],
  },
  {
    id: "plot-twist",
    family: "drama",
    intent: "Reveal a secret",
    duration: 1.95,
    audio: "thud",
    phases: [
      { fraction: 0, pose: "cross", expression: "smug" },
      { fraction: 0.32, pose: "panic", expression: "shocked" },
      { fraction: 0.81, pose: "stand", expression: "sad" },
    ],
  },
  {
    id: "long-goodbye",
    family: "drama",
    intent: "Let a farewell linger",
    duration: 2.8,
    audio: "off",
    phases: [
      { fraction: 0, pose: "wave", expression: "happy" },
      { fraction: 0.54, pose: "stand", expression: "worried" },
      { fraction: 0.85, pose: "cross", expression: "sad" },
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
  // The automatic end-of-line flourish must not steal the peak.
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
  const base = (skit.do ?? []).filter(
    (c) =>
      options.manual ||
      c.who !== actor ||
      typeof at === "number" ||
      typeof c.at !== "object" ||
      c.at.line !== at.line ||
      c.at.at !== "end",
  );
  skit.do = [...base, ...cues, recover];
  scene.reaction = {
    ...r,
    duration,
    intensity,
    phases,
    audio: r.audio ?? preset.audio,
  };
  if (scene.direction && !options.fixed && typeof at !== "number")
    scene.direction.at = at;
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
            { at: offset(0), zoom, dur: duration * 0.25 },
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

// Match compose/runtime.js T() and the score, including the local voice's
// text-based estimate when no individual word timing was supplied.
export function reactionSeconds(
  at: Reaction["anchor"],
  timed: import("./schema").SeriesTimeline["scenes"][number],
) {
  if (typeof at === "number") return timed.start + at;
  const line = timed.lines[at.line];
  if (!line) throw Error("Choose a spoken line for this reaction.");
  if (!at.word) return line.start;
  const index = line.text.indexOf(at.word);
  if (index < 0)
    throw Error("Choose a word still present in the reaction line.");
  return (
    line.start +
    (line.words?.find((w) => w.text === at.word)?.startSeconds ??
      (index / line.text.length) * (line.end - line.start))
  );
}
