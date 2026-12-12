import { mapStyleSchema } from "./atlas";
import { SERIES_ASPECTS } from "./aspect";
import { z } from "zod";
import { STICK_STYLE_NAMES } from "./compose/schema";
import {
  continuitySchema,
  initialContinuity,
  appearanceSchema,
} from "./continuity";
const slug = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
const revision = z.number().int().min(1).max(9999);
const ink = z.string().regex(/^#[a-f0-9]{6}$/i);
const prose = (n: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(n)
    .regex(/^[^/\\\r\n]+$/, "Use a portable display label.");
const questions = z.array(prose(100)).max(5);
const captions = z.enum(["line", "comic", "pop", "karaoke"]);
export const recurringCastSettings = {
  style: z
    .enum(STICK_STYLE_NAMES)
    .optional()
    .describe("Stickman drawing style."),
  speed: z
    .number()
    .min(0.7)
    .max(1.3)
    .optional()
    .describe("Local voice speed for this speaker, overriding episode speed."),
};
export const channelProfileSchema = z
  .strictObject({
    version: z.literal(1).describe("Portable profile schema version."),
    id: slug.describe("Stable channel ID."),
    revision: revision.describe("Immutable sequential profile revision."),
    name: prose(48).describe("Public channel name."),
    handle: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[^\r\n]+$/)
      .optional()
      .describe("Public signature for this show."),
    audience: z.enum(["general", "preschool"]).describe("Intended audience."),
    geo: z
      .strictObject({
        sourceStory: slug
          .optional()
          .describe("Original example to reopen from a remixed channel."),
        style: mapStyleSchema.describe("Default map palette."),
        labels: z
          .enum(["full", "compact"])
          .describe("Default stop label treatment."),
        reducedMotion: z
          .boolean()
          .describe("Hold map movements for a still comparison."),
        aspect: z
          .enum(SERIES_ASPECTS)
          .describe("Default frame for a new map episode."),
      })
      .optional()
      .describe(
        "Reusable geography preferences without places, data, media or sources.",
      ),
    preferredPack: slug.describe(
      "Default Series pack when starting an episode.",
    ),
    set: z
      .enum([
        "night",
        "office",
        "home",
        "blueprint",
        "classroom",
        "outdoors",
        "desk",
        "stage",
        "coffee-shop",
      ])
      .describe("Recurring set."),
    accent: ink.describe("Public brand accent."),
    captionStyle: captions.describe("Default caption treatment."),
    cast: z
      .array(
        z.strictObject({
          id: slug.describe("Recurring actor ID."),
          name: prose(24).describe("Public actor name."),
          voiceId: z
            .string()
            .regex(/^[a-z][fm]_[a-z0-9_]+$/)
            .describe("Local Kokoro voice ID."),
          color: ink.describe("Public speaker color."),
          ...recurringCastSettings,
          appearance: appearanceSchema
            .optional()
            .describe("Selected portable character appearance."),
        }),
      )
      .min(1)
      .max(6)
      .describe("Selected cast and local voices."),
    opening: continuitySchema.describe(
      "Initial prop ownership and relationships.",
    ),
    questions: questions.describe(
      "Unresolved questions at the beginning of the channel.",
    ),
  })
  .superRefine((p, ctx) => {
    if (new Set(p.cast.map((c) => c.id)).size !== p.cast.length)
      ctx.addIssue({
        code: "custom",
        path: ["cast"],
        message: "Duplicate channel actor.",
      });
    try {
      initialContinuity(
        p.opening,
        p.cast.map((c) => c.id),
      );
    } catch (e) {
      ctx.addIssue({
        code: "custom",
        path: ["opening"],
        message: (e as Error).message,
      });
    }
  });
export type ChannelProfile = z.infer<typeof channelProfileSchema>;
const continuation = z.strictObject({
  channel: slug.describe("Originating channel."),
  number: revision.describe("Completed episode number."),
  state: continuitySchema.describe("Final prop owners and relationships."),
  questions: questions.describe("Unresolved questions after this episode."),
});
export const channelPinSchema = z.strictObject({
  profile: channelProfileSchema.describe("Frozen portable profile revision."),
  previous: continuation.optional().describe("A prior episode's continuation."),
  number: revision
    .optional()
    .describe("Expected episode number; defaults to the next number."),
  reset: z
    .boolean()
    .optional()
    .describe("Intentionally restart continuity from the profile."),
  signature: z
    .string()
    .trim()
    .max(40)
    .regex(/^[^\/\\\r\n]*$/)
    .optional()
    .describe(
      "Override the signature on this episode only. Empty hides the handle.",
    ),
  captionStyle: captions.optional().describe("Episode caption override."),
  resolve: questions
    .optional()
    .describe("Existing questions answered in this episode."),
  ask: questions.optional().describe("New questions carried to the sequel."),
});
export const channelRecordSchema = z.object({
  profile: channelProfileSchema,
  continuation,
  effective: z.object({
    pack: z.string(),
    set: z.string(),
    accent: ink,
    captionStyle: captions,
    audience: z.enum(["general", "preschool"]),
    cast: z.array(slug),
    number: revision,
  }),
});
export type ChannelPin = z.infer<typeof channelPinSchema>;
export function channelOpening(
  pin: ChannelPin,
  explicit?: z.infer<typeof continuitySchema>,
) {
  const { profile, previous } = pin;
  if (previous && previous.channel !== profile.id)
    throw Error("Previous episode belongs to a different channel.");
  const number = (previous?.number ?? 0) + 1;
  if (pin.number !== undefined && number !== pin.number)
    throw Error("Unexpected next episode number, expected " + number + ".");
  const opening = !pin.reset && previous ? previous.state : profile.opening;
  if (
    explicit &&
    !pin.reset &&
    JSON.stringify(explicit) !== JSON.stringify(opening)
  )
    throw Error("Conflicting opening state. Provide an intentional reset.");
  const unanswered = new Set(
    !pin.reset && previous ? previous.questions : profile.questions,
  );
  for (const q of pin.resolve ?? [])
    if (!unanswered.delete(q)) throw Error("Unknown open question: " + q);
  for (const q of pin.ask ?? []) unanswered.add(q);
  if (unanswered.size > 5)
    throw Error("Keep at most five unanswered questions.");
  return { number, opening: explicit ?? opening, questions: [...unanswered] };
}
export const channelActionSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("save"), profile: channelProfileSchema }),
  z.strictObject({
    action: z.literal("get"),
    id: slug,
    revision: revision.optional(),
  }),
  z.strictObject({ action: z.literal("list") }),
]);
