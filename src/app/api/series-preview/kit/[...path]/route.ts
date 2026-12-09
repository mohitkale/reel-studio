import { NextResponse } from "next/server";

import { authorizeMedia } from "@/server/auth";
import { errorResponse } from "@/server/api-helpers";
import { seriesKitFile } from "@/series/project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ path: string[] }> };

/**
 * GET /api/series-preview/kit/<file>: the series kit a preview page loads (GSAP,
 * the kit scripts, the compose runtime, fonts), read from the source.
 */
export async function GET(req: Request, context: Context) {
  try {
    authorizeMedia(req);
    const { path } = await context.params;
    const file = seriesKitFile(path.join("/"));
    if (!file)
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    return new Response(new Uint8Array(file.body), {
      headers: {
        "Content-Type": file.type,
        "Cache-Control": "private, max-age=60",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
