import { outroSchema } from "@/series/outro";
import { seriesRenderAccess } from "@/server/series-render-access";
import { NextResponse } from "next/server";
import { z } from "zod";

import { SERIES_ASPECTS } from "@/series/aspect";
import { SERIES_PLATFORMS } from "@/series/platforms";
import { authorizeRead } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import {
  getSeriesEpisode,
  savedSeriesReadiness,
  seriesQualitySchema,
  submitSeriesRender,
} from "@/library/series-episodes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** GET /api/series-episodes/[id]/renders: every render of the episode, newest first. */
export async function GET(req: Request, context: Context) {
  try {
    authorizeRead(req);
    const { id } = await context.params;
    if (new URL(req.url).searchParams.get("readiness") === "true")
      return NextResponse.json(await savedSeriesReadiness(id));
    return NextResponse.json({
      renders: (await getSeriesEpisode(id)).renders,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * POST /api/series-episodes/[id]/renders { quality?, aspect?, platform? }: render
 * the saved episode to an MP4 on the local worker; `aspect` ("9:16", "1:1",
 * "16:9") makes a cut in that frame instead of the episode's own; `platform`
 * (youtube, shorts, reels, tiktok, linkedin) renders in its frame and caption
 * style and encodes it with its thumbnails (M9.4). Cancel with POST
 * /api/production-jobs/[jobId]/cancel.
 */
export async function POST(req: Request, context: Context) {
  try {
    const access = seriesRenderAccess(req);
    const { id } = await context.params;
    const { quality, aspect, platform, outro, requestKey } = parseClientInput(
      z.object({
        requestKey: z.string().min(1).max(120).optional(),
        quality: seriesQualitySchema.optional(),
        aspect: z.enum(SERIES_ASPECTS).optional(),
        platform: z.enum(SERIES_PLATFORMS).optional(),
        outro: outroSchema.optional(),
      }),
      await readRequestJson(req, { allowEmpty: true }),
    );
    return NextResponse.json(
      {
        render: await submitSeriesRender(id, quality, aspect, platform, {
          ...access,
          requestKey,
          outro,
        }),
      },
      { status: 202 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
