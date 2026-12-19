import { NextResponse } from "next/server";
import { z } from "zod";

import { authorize } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { startSeriesPlan } from "@/library/series-planner";
import {
  mergeCast,
  resolveSeriesCast,
  SeriesCastMissing,
} from "@/library/series-cast";
import { continuitySchema } from "@/series/outline-source";
import { SERIES_ASPECTS } from "@/series/aspect";
import { castMemberSchema } from "@/series/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/series-episodes/plan { outline, from?, name?, cast?, castFrom? }: start an episode
 * from an outline. `from` is the episode it continues (an episode id or a bundled
 * example; the series' latest bundled episode by default); `castFrom` adds characters
 * from the cast library by id. Returns the new
 * episode, its plan and the script prompt for any writer.
 */
export async function POST(req: Request) {
  try {
    authorize(req);
    const body = parseClientInput(
      z.object({
        outline: z.string().min(1).max(20_000),
        continuity: continuitySchema.optional(),
        pace: z.enum(["auto", "quick", "standard"]).optional(),
        seconds: z.number().int().positive().max(43200).optional(),
        aspect: z.enum(SERIES_ASPECTS).optional(),
        from: z.string().max(80).optional(),
        name: z.string().max(120).optional(),
        /** Characters for a stickman episode (they replace the base episode's cast). */
        cast: z.array(castMemberSchema).min(1).max(6).optional(),
        /** Cast library ids to add to the cast. */
        castFrom: z.array(z.string().min(1).max(24)).min(1).max(6).optional(),
      }),
      await readRequestJson(req),
    );
    const { castFrom, ...rest } = body;
    const cast = castFrom
      ? mergeCast(rest.cast, await resolveSeriesCast(castFrom))
      : rest.cast;
    if (cast && cast.length > 6)
      return NextResponse.json(
        { error: "A cast has at most 6 characters." },
        { status: 400 },
      );
    return NextResponse.json(
      await startSeriesPlan({ ...rest, ...(cast ? { cast } : {}) }),
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof SeriesCastMissing)
      return NextResponse.json({ error: error.message }, { status: 404 });
    return errorResponse(error);
  }
}
