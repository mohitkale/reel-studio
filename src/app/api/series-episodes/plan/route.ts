import { NextResponse } from "next/server";
import { z } from "zod";

import { authorize } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { startSeriesPlan } from "@/library/series-planner";
import { castMemberSchema } from "@/series/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/series-episodes/plan { outline, from?, name?, cast? }: start an episode
 * from an outline. `from` is the episode it continues (an episode id or a bundled
 * example; the series' latest bundled episode by default). Returns the new
 * episode, its plan and the script prompt for any writer.
 */
export async function POST(req: Request) {
  try {
    authorize(req);
    const body = parseClientInput(
      z.object({
        outline: z.string().min(1).max(20_000),
        from: z.string().max(80).optional(),
        name: z.string().max(120).optional(),
        /** Characters for a stickman episode (they replace the base episode's cast). */
        cast: z.array(castMemberSchema).min(1).max(6).optional(),
      }),
      await readRequestJson(req),
    );
    return NextResponse.json(await startSeriesPlan(body), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
