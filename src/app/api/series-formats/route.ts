import { NextResponse } from "next/server";

import { authorizeRead } from "@/server/auth";
import { errorResponse } from "@/server/api-helpers";
import { listSeriesFormats } from "@/library/series-formats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/series-formats: the series formats (what the series engine makes),
 * each with its examples, their thumbnails, its form fields and its MCP prompt.
 */
export async function GET(req: Request) {
  try {
    authorizeRead(req);
    return NextResponse.json({ formats: await listSeriesFormats() });
  } catch (error) {
    return errorResponse(error);
  }
}
