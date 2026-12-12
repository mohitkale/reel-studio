import { NextResponse } from "next/server";
import { z } from "zod";
import { atlasMapSchema } from "@/series/atlas";
import { compileSeries, SeriesCompileError } from "@/series/compile";
import { withSourceCards } from "@/series/evidence";
import { historySchema } from "@/series/history";
import { draftSceneTiming, scenePreviewPage } from "@/series/preview";
import { authorizeRead } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { sceneSchema, videoStoryboardSchema } from "@/storyboard/schema";
import { packSceneSchema, seriesPackSchema } from "@/storyboard/series-pack";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The caller receives a playable srcdoc. Keep the input to one local map and
// exclude external media, arbitrary compositions and expanded episodes.
const map = atlasMapSchema.refine((m) => !m.raster, {
  path: ["raster"],
  message: "Save the episode and link the PNG before previewing imagery.",
});
const recipe = z.discriminatedUnion("recipe", [
  z.strictObject({
    type: z.literal("recipe"),
    recipe: z.literal("vector-map"),
    map,
  }),
  z.strictObject({
    type: z.literal("recipe"),
    recipe: z.literal("dated-history"),
    history: historySchema.refine(
      (h) => h.kind !== "family",
      "Choose a territory or journey.",
    ),
  }),
]);
const staging = packSceneSchema
  .pick({
    key: true,
    set: true,
    accent: true,
    evidence: true,
    locked: true,
  })
  .extend({
    map: map.optional(),
    compose: z
      .strictObject({
        set: z.strictObject({ type: z.string().max(24) }).optional(),
        elements: z.tuple([recipe]),
      })
      .optional(),
  })
  .refine((s) => !!s.map !== !!s.compose, "Supply exactly one map.");
const scene = z.strictObject({
  type: z.enum(["statement", "hook", "cta", "kinetic-text"]),
  headline: sceneSchema.shape.headline,
  narration: sceneSchema.shape.narration,
  body: sceneSchema.shape.body,
  durationHint: sceneSchema.shape.durationHint,
  staging,
});
const requestSchema = z.strictObject({
  storyboard: videoStoryboardSchema
    .pick({
      version: true,
      kind: true,
      title: true,
      format: true,
      seed: true,
      language: true,
    })
    .extend({
      pack: seriesPackSchema
        .pick({
          version: true,
          evidence: true,
          motion: true,
          profile: true,
        })
        .extend({
          id: z.enum(["recipe-explainer", "geo-stories", "geo-change"]),
        }),
      scenes: z.tuple([scene]),
    }),
});

export async function POST(req: Request) {
  try {
    authorizeRead(req);
    const { storyboard } = parseClientInput(
      requestSchema,
      await readRequestJson(req, { maxBytes: 512 * 1024 }),
    );
    const episode = withSourceCards(compileSeries(storyboard).episode);
    const first = episode.scenes[0]!;
    const timing = draftSceneTiming(first);
    const html = scenePreviewPage({
      episode,
      sceneId: first.id,
      timing,
      kit: "/api/series-preview/kit",
    });
    return NextResponse.json(
      { html, duration: timing.dur },
      {
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  } catch (error) {
    if (error instanceof SeriesCompileError)
      return NextResponse.json(
        { error: error.message, issues: error.issues },
        { status: 400 },
      );
    return errorResponse(error);
  }
}
