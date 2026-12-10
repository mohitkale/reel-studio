import { NextResponse } from "next/server";
import { z } from "zod";

import { SERIES_PLATFORMS } from "@/series/platforms";
import { authorizeRequest } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { exportSavedCreatorBundle } from "@/library/series-creator-bundle";
import { exportSeriesRender } from "@/library/series-episodes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/series-episodes/[id]/renders/[jobId]/export { platform }: encode a
 * finished render for a platform (M9.4), at its frame and bitrate, with its
 * thumbnails. The render must already be in the platform's frame.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string; jobId: string }> },
) {
  try {
    authorizeRequest(req, "production:submit");
    const { id, jobId } = await context.params;
    const raw = await readRequestJson(req);
    if (raw && typeof raw === "object" && "bundle" in raw) {
      parseClientInput(z.strictObject({ bundle: z.literal(true) }), raw);
      return NextResponse.json(
        await exportSavedCreatorBundle(id, jobId, req.signal),
      );
    }
    const { platform } = parseClientInput(
      z.object({ platform: z.enum(SERIES_PLATFORMS) }),
      raw,
    );
    return NextResponse.json(await exportSeriesRender(id, jobId, platform));
  } catch (error) {
    return errorResponse(error);
  }
}
