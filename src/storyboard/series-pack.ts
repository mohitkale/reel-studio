import { physicsCueSchema } from "@/video/physics";
import { marketingSchema } from "./marketing";
import { cafeBeat, cafeSettings } from "@/series/cafe";
import { worldBeat, worldSettings } from "@/series/world";
import { lookNames } from "@/series/stick-looks";
import { stickSchema } from "@/series/stick-motion";
import { openingSchema } from "@/series/opening";
import { reactionSchema } from "@/series/reaction";
import { atlasMapSchema } from "@/series/atlas";
import { cinematicSettings, cinematicShot } from "@/series/cinematic-schema";
import { channelPinSchema, recurringCastSettings } from "@/series/channel";
import { scienceSchema } from "@/series/science";
import { subscriptionSchema } from "@/series/subscription";
import { caseSchema } from "@/series/case-files";
import { experimentSchema } from "@/series/experiment";
import { practiceSchema } from "@/series/practice";
import { teachingTraceSchema } from "@/series/teaching-trace";
import { mathInputSchema } from "@/series/worked-math";
import { essayBeatSchema } from "@/series/essay";
import { seriesEvidenceSchema, sceneEvidenceSchema } from "@/series/evidence";
import { learningSchema } from "@/series/learning-schema";
import { rigSchema, rigCuesSchema } from "@/series/rig";
import { characterBundleSchema } from "@/series/character";
import {
  appearanceSchema,
  continuitySchema,
  continuityEditSchema,
} from "@/series/continuity";
import { actingSchema } from "@/series/acting";
// Optional Storyboard v1 fields for the local Series compiler.
import { z } from "zod";
import { artPackSchema } from "@/series/art-pack";
import { slotSchema } from "@/series/media-slot";

import { beatInputSchema } from "@/series/direction";

const castId = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,23}$/)
  .describe("Short stable cast id, such as ana.");
const set = z.enum([
  "night",
  "blueprint",
  "desk",
  "office",
  "home",
  "coffee-shop",
  "classroom",
  "stage",
  "outdoors",
]);
export const packLookSchema = z.strictObject({
  set: set.optional().describe("Local backdrop for the action."),
  accent: z
    .string()
    .regex(/^#[\da-fA-F]{6}$/)
    .optional()
    .describe("Accent color in six-digit hexadecimal notation."),
});
export const packSceneSchema = packLookSchema.extend({
  world: worldBeat.optional().describe("Direct full-body actors, background extras and rigid bodies with pack.world."),
  cafe: cafeBeat.optional().describe("Illustrated café shot, actions and props. Requires pack.cafe."),
  physics: physicsCueSchema.optional().describe(
    "Local rigid bodies in Stickman or an explainer. Stickman can react at first contact.",
  ),
  stick: stickSchema.optional().describe("Opt-in Stickman 2.0 direction."),
  reaction: reactionSchema
    .optional()
    .describe("Versioned local performance for one actor in a skit."),
  shot: cinematicShot
    .optional()
    .describe(
      "Cinematic Edits only. Supply one directed shot per scene. Omit in the original one-scene vinyl pilot.",
    ),
  map: atlasMapSchema
    .optional()
    .describe(
      "An offline vector map with highlighted regions and named stops.",
    ),
  subscription: subscriptionSchema
    .optional()
    .describe(
      "Checked hypothetical monthly revenue from supplied plan counts and local prices.",
    ),
  science: scienceSchema
    .optional()
    .describe("Local size comparison, scale zoom or particle demonstration."),
  caseFile: caseSchema
    .optional()
    .describe("Evidence-aware clue sequence for the case-files pack."),
  experiment: experimentSchema
    .optional()
    .describe("A bounded local experiment that drives its chart and metrics."),
  practice: practiceSchema
    .optional()
    .describe("Local recall practice with supplied words and translations."),
  trace: teachingTraceSchema
    .optional()
    .describe("Data-only algorithm, memory or request trace."),
  math: mathInputSchema
    .optional()
    .describe("A locally checked worked example."),
  essayBeat: essayBeatSchema
    .optional()
    .describe("Role of this scene in a question-led essay."),
  evidence: sceneEvidenceSchema
    .optional()
    .describe("Frozen scene claim references and treatment."),
  activity: learningSchema
    .optional()
    .describe("Local count, shape or branching story activity."),
  rigActions: rigCuesSchema
    .optional()
    .describe("Line-anchored local character actions."),
  continuity: continuityEditSchema
    .optional()
    .describe("Pass a prop, reverse the shot or reset continuity."),
  acting: actingSchema
    .optional()
    .describe(
      "Direct speaking and listening performances with optional overrides.",
    ),
  mediaSlot: slotSchema
    .optional()
    .describe("Optional creator media with a pinned local fallback."),
  direction: beatInputSchema
    .optional()
    .describe("Plan a shot from a story beat and narration cue."),
  speaker: castId
    .optional()
    .describe("Cast id speaking this scene's narration."),
  additionalLines: z
    .array(
      z.strictObject({
        speaker: castId,
        text: z
          .string()
          .min(1)
          .max(400)
          .describe("Spoken dialogue and caption text."),
      }),
    )
    .max(12)
    .optional()
    .describe("Spoken turns following the scene narration."),
  compose: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      "Manual Series compose JSON, validated against the Series schema before saving.",
    ),
  locked: z
    .boolean()
    .optional()
    .describe("Retain this scene's manual edits when recompiling."),
  key: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{0,39}$/)
    .optional()
    .describe("Stable scene key for edits and reordering."),
});
import { promoSchema } from "@/series/promo";
import { sitePromoSchema } from "@/series/site-promo";
export const seriesPackSchema = z.strictObject({
  sitePromo: sitePromoSchema.optional().describe("Use explainer with reviewed website quotes and local phone and desktop pictures."),
  marketing: marketingSchema.optional().describe("Local campaign planning, creative references, measurements and clip settings. Use the marketing action to derive cuts."),
  world: worldSettings.optional().describe("Illustrated locations and recurring full-body cast for stickman-skit."),
  cafe: cafeSettings.optional().describe("Illustrated café for stickman-skit. Cast order is left barista, right barista, optional guest."),
  directShots: z
    .boolean()
    .optional()
    .describe(
      "Plan shot sizes, reactions, sound and pauses across a Stickman conversation. Preserve locked scenes and explicit direction.",
    ),
  autoStories: z
    .boolean()
    .optional()
    .describe(
      "Match English dialogue to local skit stories. Inspect storyChoices in the compile preview.",
    ),
  stickLook: z
    .enum(lookNames)
    .optional()
    .describe(
      "Stickman art direction across the episode. Explicit scene sets and cast overrides win.",
    ),
  promo: promoSchema
    .optional()
    .describe("A reaction-led demo with editable local steps and an ending."),
  opening: openingSchema
    .optional()
    .describe("Replace the first skit scene while keeping the body intact."),
  cinematic: cinematicSettings
    .optional()
    .describe(
      "For cinematic-edits only. Tempo in BPM, colour palette and camera intensity from locked (0) to full (1).",
    ),
  channel: channelPinSchema
    .optional()
    .describe(
      "Immutable public channel revision, predecessor state and episode overrides.",
    ),
  practiceFallback: z
    .string()
    .min(1)
    .max(40)
    .optional()
    .describe(
      "Explicit English local voice for unsupported practice languages or voices.",
    ),
  comicStyle: z
    .enum(["panels", "character"])
    .optional()
    .describe(
      "Stage the same everyday comic dialogue as paired speech panels or a character scene.",
    ),
  documentaryStyle: z
    .enum(["vintage", "editorial"])
    .optional()
    .describe(
      "Visual treatment for a history, biography or geography documentary.",
    ),
  essayCut: z
    .enum(["short", "chaptered"])
    .optional()
    .describe("Keep all chapters or omit optional uncited illustration beats."),
  evidence: seriesEvidenceSchema
    .optional()
    .describe("Supplied local evidence with ordered source excerpts."),
  childPacing: z
    .strictObject({
      largeObjects: z
        .boolean()
        .optional()
        .describe("Enlarge counting and shape objects in the activity card."),
      readingHold: z
        .number()
        .min(0.3)
        .max(10)
        .optional()
        .describe("Seconds to read after narration."),
      answerHold: z
        .number()
        .min(0.3)
        .max(10)
        .optional()
        .describe("Seconds to respond before the reveal."),
    })
    .optional()
    .describe("Pacing for preschool activities."),
  characters: z
    .array(characterBundleSchema)
    .max(6)
    .optional()
    .describe("Original normalized character layers, credits and checksums."),
  motion: z
    .enum(["full", "reduced"])
    .optional()
    .describe("Keep framing fixed and use restrained gestures."),
  continuity: continuitySchema
    .optional()
    .describe("Initial prop owners and relationships of the cast."),
  acting: z
    .literal("directed")
    .optional()
    .describe(
      "Automatically stage gestures, listening and reactions for dialogue.",
    ),
  artwork: artPackSchema
    .optional()
    .describe("Portable local artwork and its contributor credit."),
  id: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{0,39}$/)
    .describe("Public Series pack id from list_series_formats."),
  version: z.literal(1).describe("Pinned pack version, currently 1."),
  profile: packLookSchema
    .optional()
    .describe("Episode-wide defaults for the backdrop and accent."),
  cast: z
    .array(
      z.strictObject({
        id: castId,
        ...recurringCastSettings,
        rig: rigSchema
          .optional()
          .describe("Portable character selection and joint map."),
        appearance: appearanceSchema
          .optional()
          .describe("Character wardrobe, hair and proportions."),
        name: z
          .string()
          .min(1)
          .max(24)
          .describe("Speaker name displayed in the captions."),
        voiceId: z
          .string()
          .regex(/^[a-z][fm]_[a-z0-9_]+$/)
          .describe("Installed local Kokoro voice for this speaker."),
        color: z
          .string()
          .regex(/^#[\da-fA-F]{6}$/)
          .optional()
          .describe("Speaker color in six-digit hexadecimal notation."),
      }),
    )
    .min(1)
    .max(6)
    .optional()
    .describe("Recurring cast and their local voices."),
});
