import { NextResponse } from "next/server";

import { authorize } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import {
  reviseSeriesEpisode,
  seriesReviseInputSchema,
} from "@/library/series-revise";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * POST /api/series-episodes/[id]/revise { patch? | instructions?, scenes?,
 * checkOnly?, episode? }: revise the episode in place (M10.3). Instructions
 * without a patch return a prompt that answers with one; a patch (JSON Patch,
 * `/scenes/@<id>/…` paths, kept inside `scenes` when given) is checked and
 * saved, and says which scenes keep their voice and preview.
 */
export async function POST(req: Request, context: Context) {
  try {
    authorize(req);
    const { id } = await context.params;
    const body = parseClientInput(
      seriesReviseInputSchema,
      await readRequestJson(req),
    );
    return NextResponse.json(await reviseSeriesEpisode(id, body));
  } catch (error) {
    return errorResponse(error);
  }
}
