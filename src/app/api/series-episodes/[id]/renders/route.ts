import { NextResponse } from "next/server";
import { z } from "zod";

import { authorizeRead, authorizeRequest } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import {
  getSeriesEpisode,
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
    return NextResponse.json({
      renders: (await getSeriesEpisode(id)).renders,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * POST /api/series-episodes/[id]/renders { quality? }: render the saved episode
 * to an MP4 on the local worker. Cancel with POST /api/production-jobs/[jobId]/cancel.
 */
export async function POST(req: Request, context: Context) {
  try {
    authorizeRequest(req, "production:submit");
    const { id } = await context.params;
    const { quality } = parseClientInput(
      z.object({ quality: seriesQualitySchema.optional() }),
      await readRequestJson(req, { allowEmpty: true }),
    );
    return NextResponse.json(
      { render: await submitSeriesRender(id, quality) },
      { status: 202 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
