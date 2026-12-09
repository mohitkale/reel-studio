import { NextResponse } from "next/server";
import { z } from "zod";

import { authorize, authorizeRead } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { getSeriesPreview, startSeriesPreview } from "@/library/series-preview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** GET /api/series-episodes/[id]/preview: each scene's preview state (draft, voicing, ready). */
export async function GET(req: Request, context: Context) {
  try {
    authorizeRead(req);
    const { id } = await context.params;
    return NextResponse.json(await getSeriesPreview(id));
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * POST /api/series-episodes/[id]/preview { episode, focus? }: preview the
 * editor's draft (saved or not). Every scene plays at once with draft timing;
 * the scenes are voiced in the background from `focus` on. A draft with issues
 * comes back with them and is not previewed.
 */
export async function POST(req: Request, context: Context) {
  try {
    authorize(req);
    const { id } = await context.params;
    const body = parseClientInput(
      z.object({
        episode: z.unknown(),
        focus: z
          .string()
          .regex(/^s\d{2}$/)
          .optional(),
      }),
      await readRequestJson(req),
    );
    return NextResponse.json(
      await startSeriesPreview(id, body.episode, body.focus),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
