import { NextResponse } from "next/server";
import { z } from "zod";

import { authorize, authorizeRead } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { applySeriesScript, finishSeriesVisuals, getSeriesPlan } from "@/library/series-planner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** GET /api/series-episodes/[id]/plan: the plan, each scene's status and the script prompt. */
export async function GET(req: Request, context: Context) {
  try {
    authorizeRead(req);
    const { id } = await context.params;
    return NextResponse.json(await getSeriesPlan(id));
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * POST /api/series-episodes/[id]/plan { script }: apply the writer's script reply
 * (text around the JSON is fine). On problems nothing is saved and the response
 * lists them with a message to paste back.
 */
export async function POST(req: Request, context: Context) {
  try {
    authorize(req);
    const { id } = await context.params;
    const body = parseClientInput(
      z.union([
        z.strictObject({ plainScript: z.string().trim().min(1).max(400_000) }),
        z.strictObject({ finishVisuals: z.literal(true) }),
        z.object({ script: z.string().min(1).max(400_000) }),
      ]),
      await readRequestJson(req),
    );
    return NextResponse.json("finishVisuals" in body
      ? await finishSeriesVisuals(id)
      : "plainScript" in body ? await applySeriesScript(id, body.plainScript, "plain")
      : await applySeriesScript(id, body.script));
  } catch (error) {
    return errorResponse(error);
  }
}
