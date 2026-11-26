import { NextResponse } from "next/server";
import { z } from "zod";

import { authorize, authorizeRead } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { applySeriesScene, seriesScenePrompt } from "@/library/series-planner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string; sceneId: string }> };

/** GET /api/series-episodes/[id]/plan/[sceneId]: the prompt for that scene's visuals. */
export async function GET(req: Request, context: Context) {
  try {
    authorizeRead(req);
    const { id, sceneId } = await context.params;
    return NextResponse.json(await seriesScenePrompt(id, sceneId));
  } catch (error) {
    return errorResponse(error);
  }
}

/** POST /api/series-episodes/[id]/plan/[sceneId] { reply }: apply that scene's visuals. */
export async function POST(req: Request, context: Context) {
  try {
    authorize(req);
    const { id, sceneId } = await context.params;
    const { reply } = parseClientInput(
      z.object({ reply: z.string().min(1).max(400_000) }),
      await readRequestJson(req),
    );
    return NextResponse.json(await applySeriesScene(id, sceneId, reply));
  } catch (error) {
    return errorResponse(error);
  }
}
