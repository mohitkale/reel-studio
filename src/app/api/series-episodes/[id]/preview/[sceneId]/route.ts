import { authorizeMedia } from "@/server/auth";
import { errorResponse } from "@/server/api-helpers";
import { seriesPreviewPage } from "@/library/series-preview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string; sceneId: string }> };

/**
 * GET /api/series-episodes/[id]/preview/[sceneId]: the page one scene of the
 * previewed draft plays in (the editor's player loads it in a frame and seeks it).
 */
export async function GET(req: Request, context: Context) {
  try {
    authorizeMedia(req);
    const { id, sceneId } = await context.params;
    return new Response(await seriesPreviewPage(id, sceneId), {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
