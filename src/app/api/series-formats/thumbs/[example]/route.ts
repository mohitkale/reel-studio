import { authorizeMedia } from "@/server/auth";
import { errorResponse } from "@/server/api-helpers";
import { readSeriesExampleThumb } from "@/library/series-formats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ example: string }> };

/** GET /api/series-formats/thumbs/<example>: a bundled example's thumbnail (JPEG). */
export async function GET(req: Request, context: Context) {
  try {
    authorizeMedia(req);
    const { example } = await context.params;
    const body = await readSeriesExampleThumb(example);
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
