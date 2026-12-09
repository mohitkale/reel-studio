import { NextResponse } from "next/server";

import { authorizeRead } from "@/server/auth";
import { errorResponse } from "@/server/api-helpers";
import { findSeriesRender } from "@/library/series-episodes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/series-episodes/renders/[jobId]: a series render found by its job
 * alone, with the episode it belongs to (M10.2).
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ jobId: string }> },
) {
  try {
    authorizeRead(req);
    const { jobId } = await context.params;
    return NextResponse.json(await findSeriesRender(jobId));
  } catch (error) {
    return errorResponse(error);
  }
}
