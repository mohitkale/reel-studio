import { NextResponse } from "next/server";
import { z } from "zod";

import { authorize, authorizeRead } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import {
  deleteSeriesEpisode,
  getSeriesEpisode,
  updateSeriesEpisode,
} from "@/library/series-episodes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** GET /api/series-episodes/[id]: the episode JSON, its issues, stats, cover and renders. */
export async function GET(req: Request, context: Context) {
  try {
    authorizeRead(req);
    const { id } = await context.params;
    return NextResponse.json({ episode: await getSeriesEpisode(id) });
  } catch (error) {
    return errorResponse(error);
  }
}

/** PUT /api/series-episodes/[id] { episode?, name? }: save the episode JSON or rename it. */
export async function PUT(req: Request, context: Context) {
  try {
    authorize(req);
    const { id } = await context.params;
    const body = parseClientInput(
      z.object({
        episode: z.unknown().optional(),
        revision: z
          .string()
          .regex(/^[a-f0-9]{64}$/)
          .optional(),
        name: z.string().trim().min(1).max(120).optional(),
      }),
      await readRequestJson(req),
    );
    return NextResponse.json({ episode: await updateSeriesEpisode(id, body) });
  } catch (error) {
    return errorResponse(error);
  }
}

/** DELETE /api/series-episodes/[id]: delete the episode, its cover and its renders. */
export async function DELETE(req: Request, context: Context) {
  try {
    authorize(req);
    const { id } = await context.params;
    await deleteSeriesEpisode(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
