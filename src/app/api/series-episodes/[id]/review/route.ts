import { NextResponse } from "next/server";
import { z } from "zod";

import { savedProductionReview } from "@/library/series-production-review";
import { reviewOptions } from "@/series/production-review";
import { reviewChildEpisode } from "@/series/child-review";
import { episodeSchema } from "@/series/schema";
import { getSeriesEpisode } from "@/library/series-episodes";
import { authorize, authorizeRead, authorizeRequest } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { reviewSavedSeriesEpisode } from "@/library/series-layout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * POST /api/series-episodes/[id]/review { episode?, scenes?, aspect?, apply?, frames? }:
 * the review (M8.5). Runs the text check and its heuristics (empty frame,
 * nothing moving for more than 2 s, text over the captions) on a draft build,
 * and returns the issues with JSON paths, a frame at the first issues of each
 * scene, and the fixes as a diff and fixed JSON. apply=true saves the fixes.
 */
export async function POST(req: Request, context: Context) {
  try {
    authorizeRequest(req);
    const { id } = await context.params;
    const raw = await readRequestJson(req);
    if (raw && typeof raw === "object" && "production" in raw) {
      const body = parseClientInput(
        z.strictObject({
          production: reviewOptions,
          apply: z.boolean().default(false),
        }),
        raw,
      );
      if (body.apply) authorize(req);
      else authorizeRead(req);
      return NextResponse.json(
        await savedProductionReview(id, body.production, body.apply),
      );
    }
    if (raw && typeof raw === "object" && "childReview" in raw) {
      authorizeRead(req);
      const options = parseClientInput(
        z.strictObject({
          childReview: z.literal(true),
          episode: z.unknown().optional(),
        }),
        raw,
      );
      return NextResponse.json(
        reviewChildEpisode(
          parseClientInput(
            episodeSchema,
            options.episode ?? (await getSeriesEpisode(id)).json,
          ),
        ),
      );
    }
    authorize(req);
    const body = parseClientInput(
      z.object({
        episode: z.unknown().optional(),
        scenes: z
          .array(z.string().regex(/^s\d\d$/))
          .max(99)
          .optional(),
        aspect: z.enum(["16:9", "9:16", "1:1"]).optional(),
        apply: z.boolean().optional(),
        frames: z.number().int().min(0).max(4).optional(),
      }),
      raw,
    );
    return NextResponse.json({
      review: await reviewSavedSeriesEpisode(id, body),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
