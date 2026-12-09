import { NextResponse } from "next/server";
import { z } from "zod";

import { authorizeRead } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { checkSeriesEpisode } from "@/library/series-episodes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/series-episodes/check { episode }: validate episode JSON without saving it. */
export async function POST(req: Request) {
  try {
    authorizeRead(req);
    const { episode } = parseClientInput(
      z.object({ episode: z.unknown() }),
      await readRequestJson(req),
    );
    const { ok, issues, warnings, stats } = checkSeriesEpisode(episode);
    return NextResponse.json({ ok, issues, warnings, stats });
  } catch (error) {
    return errorResponse(error);
  }
}
