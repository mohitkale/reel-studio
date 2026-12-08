import { NextResponse } from "next/server";

import { authorizeRead } from "@/server/auth";
import { errorResponse } from "@/server/api-helpers";
import { listSeriesHelp } from "@/library/series-help";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/series-help: every compose element, scene recipe and format with
 * its fields, a JSON snippet from the bundled examples and a preview frame (M9.6).
 */
export async function GET(req: Request) {
  try {
    authorizeRead(req);
    return NextResponse.json({ entries: await listSeriesHelp() });
  } catch (error) {
    return errorResponse(error);
  }
}
