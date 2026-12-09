import { NextResponse } from "next/server";
import { z } from "zod";

import { authorizeRead } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { seriesPreviewFrames } from "@/library/series-preview";
import { anchorSchema } from "@/series/compose/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string; sceneId: string }> };

/**
 * POST /api/series-episodes/[id]/preview/[sceneId]/frames { at? }: JPEG frames
 * of one previewed scene at the given moments (seconds or `{ line, word }`;
 * default the middle of each line), with whether its timing is voiced or a draft.
 */
export async function POST(req: Request, context: Context) {
  try {
    authorizeRead(req);
    const { id, sceneId } = await context.params;
    const body = parseClientInput(
      z.object({ at: z.array(anchorSchema).max(8).optional() }),
      await readRequestJson(req),
    );
    return NextResponse.json(
      await seriesPreviewFrames({
        id,
        sceneId,
        at: body.at,
        origin: new URL(req.url).origin,
      }),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
