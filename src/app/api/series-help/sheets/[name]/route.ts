import { authorizeMedia } from "@/server/auth";
import { errorResponse } from "@/server/api-helpers";
import { readSeriesHelpSheet } from "@/library/series-help";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ name: string }> };

/** GET /api/series-help/sheets/<demo>: a demo's frames sheet (JPEG), for help previews. */
export async function GET(req: Request, context: Context) {
  try {
    authorizeMedia(req);
    const { name } = await context.params;
    const body = await readSeriesHelpSheet(name);
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
