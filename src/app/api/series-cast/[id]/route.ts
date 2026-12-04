import { NextResponse } from "next/server";

import { authorize } from "@/server/auth";
import { errorResponse } from "@/server/api-helpers";
import { deleteSeriesCastMember } from "@/library/series-cast";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** DELETE /api/series-cast/[id]: remove a character from the library (episodes keep their copy). */
export async function DELETE(req: Request, context: Context) {
  try {
    authorize(req);
    const { id } = await context.params;
    if (!(await deleteSeriesCastMember(id)))
      return NextResponse.json(
        { error: `No character "${id}" in the cast library.` },
        { status: 404 },
      );
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
