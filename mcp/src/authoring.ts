/** Small, addressable slices of the actual authoring contracts. Server-side
 * compilers still enforce cross-field rules and the studio's permissions. */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

import gallery from "../../examples/series/gallery/catalog.json";
import { parseFeatures } from "../../src/production/feature-inventory";
import { SERIES_FORMATS } from "@/series/catalog";
import { starters } from "@/series/channel-starters";
import { styles, steps, routine, preset } from "@/video/routine";
import { isRoutineExample, stickExamples } from "@/series/stick-examples";
import { cinematicTemplates } from "@/series/cinematic-templates";
import {
  composeSchema,
  elementSchema,
  recipeSchema,
} from "@/series/compose/schema";
import {
  podcastStoryboardSchema,
  sceneSchema,
  videoStoryboardSchema,
} from "@/storyboard/schema";
import { packSceneSchema, seriesPackSchema } from "@/storyboard/series-pack";
import { apiGet } from "./client.js";

const root = path.resolve(import.meta.dirname, "..", "..");
const videoDir = path.join(root, "examples", "storyboards");
const workflows = [
  "video",
  "podcast",
  "series",
  "recording",
  "assets",
  "features",
] as const;
const selector = z.string().min(1).max(80);
export const optionQuery = z.strictObject({
  workflow: z.enum(workflows).optional(),
  format: selector.optional(),
  example: selector.optional(),
  field: selector.optional(),
  assetType: z.enum(["image", "video", "audio"]).optional(),
  offset: z.number().int().min(0).optional(),
});

const seriesGuide =
  "Write only Storyboard v1. Preserve stable staging.key values and locked scenes. Pass storyboard to create_series_episode with dryRun:true. Review paths, warnings, timing, sources and media fallbacks. For approved new work use a unique requestKey. For edits read get_series_episode with id, edit episode.authoring.source, dry run with id and send the returned revision on save without requestKey. Use preview_series_episode with id and sceneId, review_series_episode, then render_series_episode with id and quality draft. Poll with the same jobId.";
export const cinematicGuide =
  "Use pack.id cinematic-edits, version 1, format 9:16 and voice.enabled false. Use 1 to 30 scenes and direct each scenes[].staging.shot through subject, environment, beats, camera, light, effects, cue and transition. Write the visible text in shot.label. Headline and narration are production notes. Read list_options with field staging.shot and pack.cinematic separately. Use only the declared vocabulary. For custom movement give increasing keyframes from 0 to 1. Music, cuts and motion follow pack.cinematic.bpm. Keep the original one-scene Vinyl to Saturn preset (example vinyl-to-saturn) by omitting shot. For creator assets choose list_options workflow assets before add_series_media.";

const storyboardIds = () =>
  readdirSync(videoDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() &&
        /^[a-z0-9-]+\.json$/.test(entry.name) &&
        entry.name !== "podcast.json",
    )
    .map(({ name }) => name.slice(0, -5))
    .sort();
const templateIds = cinematicTemplates.map((t) => t.id);
const packIds = SERIES_FORMATS.map((f) => f.id);

export function authoringIndex() {
  return {
    workflows,
    formats: packIds,
    cinematicTemplates: templateIds,
    videoExamples: storyboardIds(),
    starters: starters.map((s) => s.id),
    prompt: "write-storyboard",
    next: "Call list_options with workflow series and format for a compact storyboard, workflow features for tool coverage, or field index for targeted JSON Schemas. Call list_series_formats with starter for a channel sample.",
  };
}

// Fine-grained controls and compact Storyboard fields can reach the same
// capability. Name the public route too, especially where a dedicated tool
// would require a different token or the manual editor.
const shortcuts: Record<string, string> = {
  PRJ01: "Use list_videos and open_studio with projectId.",
  CRT01: "Use list_options with workflow video, podcast, series or recording.",
  SCN01: "Use revise_video to edit ordered scenes.",
  STK01:
    "Read field scene.media and supply query. Stock access depends on Studio settings.",
  VOI01: "Read field video.voice. A standalone video can disable narration.",
  VOI02: "Call list_options without filters for recommended local voices.",
  CAP01: "Read field video.captions. Use Studio for manual cue edits.",
  CHP01: "Read field video.chapters for long videos.",
  MUS01: "Read video.music, video.sfx and video.beatSync separately.",
  DIR01: "Use video.motionFlow auto for the automatic visual director and dryRun:true to inspect the shot list. Smooth and punchy choose fixed timing. Read staging.direction, staging.shot and compose.camera separately.",
  SCN02: "Read scene.type and the matching scene fields.",
  BRD01: "Use brand_series_episode to apply an existing kit.",
  AST01:
    "Use workflow assets for approved library IDs and add_series_media for saved episodes.",
  LNG01: "Use video.language or translate_series_episode for a Series copy.",
  RND01:
    "Use get_job for standalone jobs and render_series_episode with jobId for Series.",
  POD02:
    "Use create_podcast for an audio package. Audiogram production requires the additional production tools.",
  GAL01:
    "Use list_options with workflow series and a format for gallery storyboards.",
  IMG01:
    "Read scene.media. A generate request needs a configured local model and may fall back to stock.",
  REC01: "Read workflow recording before importing a recording.",
  TRN01: "Call list_options without filters to check transcription readiness.",
  MED01: "Use authorized media links returned by the job.",
  MCP01: "Use field index to discover individual schemas.",
};

// Use the same inventory as the parity check. Never infer token permissions
// from tool registration, and never dispatch a name read from documentation.
function featureIndex(all: boolean) {
  const inv = parseFeatures(
    readFileSync(path.join(root, "docs", "FEATURES.md"), "utf8"),
  );
  const forId = (entries: Map<string, string>, id: string) =>
    [...entries].filter(([, owner]) => owner === id).map(([key]) => key);
  const inMode = (id: string, tool: string) =>
    all || id === "SBD01" || id === "SER01" || tool === "create_podcast";
  return {
    mode: all ? "all" : "core",
    permissions:
      "Tool availability is separate from authorization. Check scopes, local readiness, provider allowances and approval gates. Additional tools require REEL_STUDIO_MCP_TOOLS=all and a reconnect. Use Studio for controls without a tool.",
    features: [...inv.capabilities].map(([id, { name }]) => {
      const names = forId(inv.tools, id);
      const tools = names.filter((t) => inMode(id, t));
      const requiresAll = names.filter((t) => !inMode(id, t));
      const resources = forId(inv.resources, id);
      const pages = forId(inv.pages, id);
      return {
        id,
        name,
        tools,
        ...(shortcuts[id] ? { authoring: shortcuts[id] } : {}),
        ...(requiresAll.length ? { requiresAll } : {}),
        ...(resources.length ? { resources } : {}),
        ...(pages.length ? { studio: pages } : {}),
        ...(!names.length && !resources.length ? { directTool: false } : {}),
      };
    }),
  };
}

// Return one schema rather than sending the entire compose union for each
// authoring turn. A Map also prevents user-supplied prototype lookups.
function fields() {
  const schemas = new Map<string, z.ZodType>([
    ["podcast", podcastStoryboardSchema],
    ["staging.world.routine", routine],
  ]);
  for (const [prefix, shape] of [
    ["video", videoStoryboardSchema.shape],
    ["scene", sceneSchema.shape],
    ["pack", seriesPackSchema.shape],
    ["staging", packSceneSchema.shape],
    ["compose", composeSchema.shape],
  ] as const) {
    for (const [key, value] of Object.entries(shape)) {
      if (
        [
          "video.pack",
          "video.scenes",
          "scene.staging",
          "staging.compose",
          "compose.elements",
        ].includes(prefix + "." + key)
      )
        continue;
      schemas.set(prefix + "." + key, value);
    }
  }
  for (const option of elementSchema.options) {
    if (option instanceof z.ZodObject)
      schemas.set("element." + option.shape.type.value, option);
  }
  for (const option of recipeSchema.options)
    schemas.set("recipe." + option.shape.recipe.value, option);
  return schemas;
}
function required(shape: Record<string, z.ZodType>) {
  return Object.entries(shape)
    .filter(([, value]) => !value.safeParse(undefined).success)
    .map(([key]) => key);
}
function fieldSchema(field: string) {
  const shapes = fields();
  if (field === "index")
    return {
      fields: [...shapes.keys()],
      required: {
        video: required(videoStoryboardSchema.shape),
        scene: required(sceneSchema.shape),
        podcast: required(podcastStoryboardSchema.shape),
        pack: required(seriesPackSchema.shape),
      },
      usage:
        "Use video.* on the root (including video.motionFlow), scene.* on scenes[], pack.* on pack, staging.* on scenes[].staging, compose.* on staging.compose, and element.* or recipe.* inside compose.elements[]. Select one exact field per call. Additional fields depend on scene type and pack. Verify the complete storyboard with dryRun:true.",
    };
  const shape = shapes.get(field);
  if (!shape)
    throw Error(
      "Unknown field. Call list_options with field index for supported names.",
    );
  return {
    field,
    schema: z.toJSONSchema(shape, {
      io: "input",
      unrepresentable: "any",
      reused: "ref",
    }),
    check:
      "Run the matching create tool with dryRun:true to check the complete document and cross-field rules.",
  };
}

const fileBoard = (file: string): unknown =>
  z
    .record(z.string(), z.unknown())
    .parse(JSON.parse(readFileSync(file, "utf8")));
function seriesOptions(format?: string, example?: string) {
  if (!format) {
    if (example) throw Error("Supply a Series format with the example.");
    return {
      formats: SERIES_FORMATS.map((f) => ({
        id: f.id,
        name: f.name,
        aspects: f.aspects,
      })),
      instructions: seriesGuide,
    };
  }
  const f = SERIES_FORMATS.find((f) => f.id === format);
  const pack = gallery.find((g) => g.id === format);
  if (!f || !pack)
    throw Error("Choose a Series format from " + packIds.join(", ") + ".");
  // Some formats use generic staging.compose. Their sampleOnly endpoint
  // returns an expanded episode, while every gallery includes compact source.
  const templates = format === "cinematic-edits" ? cinematicTemplates : [];
  const stick = format === "stickman-skit" ? stickExamples : [];
  const examples = [
    ...templates.map((t) => t.id),
    ...pack.stories.map((s) => path.basename(s.source, ".json")),
    ...stick.map((t) => t.id),
  ];
  const selected = example ?? examples[0]!;
  const template =
    templates.find((t) => t.id === selected) ??
    stick.find((t) => t.id === selected);
  const source = pack.stories.find(
    (s) => path.basename(s.source, ".json") === selected,
  )?.source;
  if (!template && !source)
    throw Error(
      "Choose a " + format + " example from " + examples.join(", ") + ".",
    );
  // Only read static catalog paths. Never concatenate client file names.
  const storyboard =
    template?.board ??
    fileBoard(path.join(root, "examples", "series", source!));
  return {
    format,
    aspects: f.aspects,
    example: selected,
    examples,
    storyboard,
    ...(format==="stickman-skit"?{routinePresets:styles.map(style=>({style,moves:preset(style)})),steps}:{}),
    guide:
      isRoutineExample(selected)
        ? "Set scenes[].staging.world.routine style, lead, optional partner and bpm. Omit moves for the preset. Camera and effects share zero-based beat positions. Use markers to pin exact seconds. Set pack.world.portrait to fill for a full-height phone camera. Set routine.keepStains to true to continue clothing marks from the previous scene. Choose visible actor IDs for parts, targets and holds. Use list_options field staging.world.routine, then create_series_episode dryRun:true for timing. Choose the -voiced example for local character voices, music and effects. Set routine.dialogueBeats to earliest beat positions in line order (narration then additionalLines), with null for automatic timing. Use pack.world.soundtrack for imported audio with voice disabled and music auto."
        : selected === "they-need-the-box"
        ? "Use staging.world.storytime for each shot. Direct an open hand with present.at and until, a kitchen counter with counter.item and price, or a shipping box with boxStyle. Use storytime.guest.keys for the animal, meowAt for a kitten, and pushIn to follow a face, prop or animal. Times are seconds from the cut. Use pack.world.portrait fill for 9:16. Set pack.world.credit for a watermark and storytime.outro for end card seconds. The cast voices run locally. Only use take or logo for assets a creator supplied."
        : selected === "extra-foam" || selected === "special-delivery"
        ? "Use stickman-skit and pack.world.characters[].sheet for recurring artwork. Direct the lead with staging.world.focus and staging.world.storytime. Choose set, prop, hands (both or the actor's left or right), animal and framing. A mug or box has automatic physics. Tune storytime.dynamics.mass and bounce, and key squeeze from 0 to 1 for grip pressure. Give the lead animal independent storytime.guest.keys with increasing at times and action look-left, look-right, blink, wave, hop or flutter. Hop uses optional vx and negative vy. Use guest.x to start on the floor with prop none and full framing. To put it down, use pose place then set dynamics.releaseAt in seconds from the cut. Stage up to six animals in full shots including the lead animal. Use storytime.animals with distinct id, species (kitten, chick, puppy, rabbit, fox, panda), x, optional scale and independent keys. For full framing add world.actors with action, x, to, facing and react. Give supporting actors their own acting keys. Use world.physics for contacts and ballArt for yarn or clock. For a physical handoff choose storytime.prop none and world.handling. Use sheet framing for a pose lineup. Give keys increasing at times in seconds from zero, pose and face. Try motion anticipate, hold or snap, reveal peek or up, and a timed effect and sound. Drawings are built in. An optional cel is your own base64 PNG. Query field staging.world for the schema."
        : selected === "the-shortcut" || selected === "one-small-push"
        ? "Use stickman-skit with pack.world. Choose a location, character designs and crowd. Give each scene narration and a speaker. Use staging.world to place actors, move, follow, react to collisions and switch sets. Positions are on a 1920 by 1080 stage. Times start at the cut. Try physics.preset chain, pendulum, catapult or custom bodies and joints. Set contact on a stationary kick or push to the ball or wheel ID. Use physics.at for contact time. Clear with preset clear. " +
          "For a held prop set staging.world.handling with actor, item (ball, cup, book or parcel), pickup (grab, catch or carry) and at. Add giveTo and passAt for a handoff, releaseAt to drop it. Fingers close automatically on contact. Set handling.grip to cradle, wrap or pinch to override the item default and staging.world.camera to hands for a close-up."
        : selected === "double-coffee" || selected === "last-bean"
        ? "Use stickman-skit with pack.cafe. Cast order is left, right, optional guest. Write a speaker and narration per scene. Set staging.cafe.camera, expression, look and actions. Times are seconds from this shot. Pair a throw with a later catch. Props stay put until reset. Use last-bean for a short handoff."
        : format === "cinematic-edits"
        ? cinematicGuide
        : (f.guide ?? f.description),
    ...(!f.compiler
      ? {
          staging:
            "Keep staging.compose or staging.map on every scene. Update the visual fields and spoken text together.",
        }
      : {}),
    instructions: seriesGuide,
  };
}

const localAsset = z.object({
  id: z.string(),
  type: z.string(),
  name: z.string().nullable(),
});
export async function authoringOptions(
  query: z.infer<typeof optionQuery>,
  all: boolean,
) {
  const { workflow, format, example, field, assetType, offset } = query;
  if (field) {
    if (Object.keys(query).length !== 1)
      throw Error("Request one field without other filters.");
    return fieldSchema(field);
  }
  if (
    workflow !== "assets" &&
    (assetType !== undefined || offset !== undefined)
  )
    throw Error("Select workflow assets to request assetType or offset.");
  if (workflow !== "series" && format)
    throw Error("Select workflow series to request a Series format.");
  if (example && !["video", "series", "podcast"].includes(workflow ?? ""))
    throw Error("Select workflow video, podcast or series for an example.");
  switch (workflow) {
    case "features":
      return featureIndex(all);
    case "series":
      return seriesOptions(format, example);
    case "recording":
      return {
        instructions:
          "Check transcription in list_options with no filters. Only with permission, pass create_video a source containing an absolute recording path on the Studio device. Recording import starts work immediately. Review clips in /recordings.",
        dryRun: false,
      };
    case "assets": {
      const start = offset ?? 0;
      const items = z
        .array(localAsset)
        .parse(
          await apiGet("/api/assets" + (assetType ? "?type=" + assetType : "")),
        )
        .filter((a) => ["image", "video", "audio"].includes(a.type));
      return {
        assets: items.slice(start, start + 20),
        nextOffset: start + 20 < items.length ? start + 20 : null,
        instructions:
          "Choose an approved assetId or explicit local path for add_series_media with a saved episode id. Use bind {scene,slot,revision} for an image/video staging.mediaSlot. Review an audio proposal with the creator, then set pack.cinematic.bpm and pack.cinematic.soundtrack {file:src,downbeat:offsetSeconds}. Dry run and revise the saved source.",
      };
    }
    case "video":
    case "podcast": {
      const podcast = workflow === "podcast";
      const examples = podcast ? ["podcast"] : storyboardIds();
      const id = example ?? (podcast ? "podcast" : "explainer");
      if (!examples.includes(id))
        throw Error(
          "Choose a " + workflow + " example from " + examples.join(", ") + ".",
        );
      return {
        example: id,
        examples,
        storyboard: fileBoard(path.join(videoDir, id + ".json")),
        instructions: podcast
          ? "Use one to three speakers with stable ids and turns[].speaker. Check create_podcast with dryRun:true. After approval submit and poll get_job with jobId and podcastId."
          : "Use standalone Storyboard v1 without pack. Check create_video with dryRun:true. Review fixes and warnings before production. Poll get_job with jobId, review_video with projectId, and revise_video for changes.",
      };
    }
    default:
      throw Error("Choose a workflow or field.");
  }
}
