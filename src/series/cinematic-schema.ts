import { cinematicTrack } from "./cinematic-track";
import { z } from "zod";

/** Shared by the authoring controls and the local, silent composition. */
export const cinematicLook = z.strictObject({
  palette: z
    .enum(["solar", "aurora", "noir"])
    .default("solar")
    .describe(
      "Choose gold and teal, green and violet, or monochrome with red accents.",
    ),
  motion: z
    .number()
    .min(0)
    .max(1)
    .default(1)
    .describe("Camera travel from 0 for fixed framing to 1 for the full dive."),
});

export const cinematicSettings = cinematicLook.extend({
  soundtrack: cinematicTrack
    .optional()
    .describe(
      "Use an imported local track on a saved directed edit. Review BPM and the first beat before applying.",
    ),
  loop: z
    .boolean()
    .optional()
    .describe("Blend the last procedural shot back into the opening pose."),
  bpm: z
    .number()
    .min(60)
    .max(180)
    .default(98)
    .describe(
      "Local score tempo in beats per minute. Each directed shot sets its own beat count. The original pilot lasts sixteen beats.",
    ),
});
export type CinematicSettings = z.infer<typeof cinematicSettings>;

export const subjects = [
  "planet",
  "atom",
  "temple",
  "turbine",
  "bloom",
  "city",
  "crystal",
  "portal",
  "droplet",
] as const;
export const environments = [
  "cosmos",
  "desert",
  "forest",
  "ocean",
  "neon",
  "foundry",
] as const;
export const movements = [
  "locked",
  "dolly",
  "orbit",
  "macro-push",
  "pullback",
  "crane",
  "tracking",
  "fpv-flight",
  "custom",
] as const;
export const cuts = [
  "cut",
  "match",
  "whip",
  "wipe",
  "zoom-through",
  "dive-through",
  "infinite-zoom",
  "dissolve",
] as const;
export const shotEffects = [
  "particles",
  "haze",
  "glow",
  "streaks",
  "vignette",
  "pulse",
] as const;
const focus = z
  .tuple([z.number().min(-1).max(1), z.number().min(-1).max(1)])
  .describe("Offset from frame centre in half widths and heights.");
const roll = z
  .number()
  .min(-720)
  .max(720)
  .describe("Rotation in degrees, from -720 to 720.");
const zoom = z
  .number()
  .min(0.6)
  .max(12)
  .describe("Lens magnification, 0.6 to 12.");
const speed = z.number().min(0.05).max(8);
const keyframe = z.strictObject({
  at: z.number().min(0).max(1).describe("Fraction of shot after easing."),
  zoom,
  focus,
  yaw: roll,
  pitch: z
    .number()
    .min(-40)
    .max(40)
    .describe("Vertical angle from -40 to 40 degrees."),
  roll,
});
export const cinematicCamera = z
  .strictObject({
    movement: z
      .enum(movements)
      .default("dolly")
      .describe("Camera move. Use custom for a timed path."),
    zoom: z
      .tuple([zoom, zoom])
      .optional()
      .describe("Start and end magnification."),
    focus: focus.optional(),
    roll: roll.optional(),
    degrees: roll.optional().describe("Signed orbital travel in degrees."),
    easing: z
      .enum(["linear", "smooth", "exponential", "ease-out"])
      .default("smooth")
      .describe("Interpolation over the shot."),
    speedRamp: z
      .tuple([speed, speed, speed])
      .optional()
      .describe("Relative speed at the start, middle and end."),
    path: z
      .array(keyframe)
      .min(2)
      .max(12)
      .optional()
      .describe(
        "Custom camera keyframes. Begin at 0, end at 1, strictly increasing. Angles in degrees.",
      ),
  })
  .superRefine((c, ctx) => {
    if (c.movement === "custom" && !c.path)
      ctx.addIssue({
        code: "custom",
        path: ["path"],
        message: "Provide at least two keyframes for custom motion.",
      });
    if (c.path && c.movement !== "custom")
      ctx.addIssue({
        code: "custom",
        path: ["movement"],
        message: "Choose custom to use a camera path.",
      });
    if (
      c.path &&
      (c.zoom || c.focus || c.degrees !== undefined || c.roll !== undefined)
    )
      ctx.addIssue({
        code: "custom",
        path: ["path"],
        message: "Put focus, zoom and angles in the custom keyframes.",
      });
    c.path?.forEach(({ at }, i, a) => {
      if (
        (i === 0 && at !== 0) ||
        (i === a.length - 1 && at !== 1) ||
        (i > 0 && at <= a[i - 1]!.at)
      )
        ctx.addIssue({
          code: "custom",
          path: ["path", i, "at"],
          message: "Keyframe times must increase from 0 to 1.",
        });
    });
  });
export const cinematicShot = z.strictObject({
  subject: z.enum(subjects).describe("Foreground geometry to animate."),
  environment: z
    .enum(environments)
    .describe("Surrounding world, independent of the subject."),
  beats: z
    .number()
    .int()
    .min(1)
    .max(32)
    .default(4)
    .describe("Length in whole beats, 1 to 32."),
  camera: cinematicCamera
    .prefault({})
    .describe("Shot framing, travel and timing."),
  light: z
    .enum(["dawn", "studio", "midnight"])
    .default("studio")
    .describe("Lighting for this shot."),
  effects: z
    .array(z.enum(shotEffects))
    .max(6)
    .default(["particles", "glow"])
    .describe("Optional atmosphere and pulse effects."),
  transition: z
    .enum(cuts)
    .default("cut")
    .describe("How this shot enters from the previous shot."),
  cue: z
    .enum(["groove", "rise", "drop", "chime", "quiet"])
    .default("groove")
    .describe("Musical event at the shot boundary."),
  label: z
    .string()
    .trim()
    .min(1)
    .max(48)
    .optional()
    .describe(
      "Optional visible caption. Headline and narration remain production notes.",
    ),
});
export type CinematicShot = z.infer<typeof cinematicShot>;
/** Freeze the neighbour for a self-contained dissolve, match or loop on random seeks. */
export const cinematicDirection = z.strictObject({
  shot: cinematicShot,
  startBeat: z.number().min(0).max(960),
  bpm: cinematicSettings.shape.bpm,
  previous: cinematicShot.optional(),
  returnTo: cinematicShot.optional(),
});
