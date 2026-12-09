import { NextResponse } from "next/server";
import { z } from "zod";

import { authorize } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { fixSavedSeriesLayout } from "@/library/series-layout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * POST /api/series-episodes/[id]/layout { episode?, scenes?, aspect?, apply? }:
 * auto-fix layout (M8.1). Builds a draft project of the saved episode (or the
 * draft given), runs the text check, and returns the fixes as a diff, the fixed
 * JSON and the issues before and after. apply=true saves the fixed JSON.
 */
export async function POST(req: Request, context: Context) {
  try {
    authorize(req);
    const { id } = await context.params;
    const body = parseClientInput(
      z.object({
        episode: z.unknown().optional(),
        scenes: z
          .array(z.string().regex(/^s\d\d$/))
          .max(99)
          .optional(),
        aspect: z.enum(["16:9", "9:16", "1:1"]).optional(),
        apply: z.boolean().optional(),
      }),
      await readRequestJson(req),
    );
    return NextResponse.json({
      layout: await fixSavedSeriesLayout(id, body),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
