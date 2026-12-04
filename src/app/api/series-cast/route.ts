import { NextResponse } from "next/server";

import { authorize, authorizeRead } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { listSeriesCast, saveSeriesCastMember } from "@/library/series-cast";
import { castMemberSchema } from "@/series/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/series-cast: the cast library, characters saved once for every episode. */
export async function GET(req: Request) {
  try {
    authorizeRead(req);
    return NextResponse.json({ cast: await listSeriesCast() });
  } catch (error) {
    return errorResponse(error);
  }
}

/** POST /api/series-cast { id, name, style, color?, voice?, notes? }: save a character (replaces one with its id). */
export async function POST(req: Request) {
  try {
    authorize(req);
    const member = parseClientInput(
      castMemberSchema,
      await readRequestJson(req),
    );
    return NextResponse.json(
      { member: await saveSeriesCastMember(member) },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
