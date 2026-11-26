import { NextResponse } from "next/server";

import { authorizeRead } from "@/server/auth";
import { errorResponse } from "@/server/api-helpers";
import { getSeriesRender } from "@/library/series-episodes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/series-episodes/[id]/renders/[jobId]: one render's state, progress and links. */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string; jobId: string }> },
) {
  try {
    authorizeRead(req);
    const { id, jobId } = await context.params;
    return NextResponse.json({ render: await getSeriesRender(id, jobId) });
  } catch (error) {
    return errorResponse(error);
  }
}
