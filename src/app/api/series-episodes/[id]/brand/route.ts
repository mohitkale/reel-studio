import { NextResponse } from "next/server";
import { z } from "zod";

import { authorize } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { applySeriesBrandKit } from "@/library/series-brand";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * POST /api/series-episodes/[id]/brand { kitId, episode? }: put a brand kit on the
 * episode (M9.3): its colours, font, logo, handle and stings. kitId null
 * takes the brand off. With `episode` (an unsaved draft) the brand goes on
 * that JSON; either way the result is saved.
 */
export async function POST(req: Request, context: Context) {
  try {
    authorize(req);
    const { id } = await context.params;
    const body = parseClientInput(
      z.object({
        kitId: z.string().min(1).max(60).nullable(),
        episode: z.unknown().optional(),
      }),
      await readRequestJson(req),
    );
    return NextResponse.json(
      await applySeriesBrandKit(id, body.kitId, body.episode),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
