import { z } from "zod";

import { authorizeRequest } from "@/server/auth";
import { errorResponse, parseClientInput } from "@/server/api-helpers";
import { readPublishingKit, THUMBNAILS } from "@/library/export-folder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z
  .object({
    size: z.enum(["landscape", "vertical"]).default("landscape"),
    download: z.string().optional(),
  })
  .strict();

/**
 * GET /api/production-jobs/:id/thumbnail?size=landscape|vertical: a PNG
 * thumbnail (1280x720 or 1080x1920) with the storyboard's thumbnail text over a
 * frame of the finished video, in the theme's colours.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    authorizeRequest(req, "artifacts:read");
    const { id } = await context.params;
    const query = parseClientInput(
      querySchema,
      Object.fromEntries(new URL(req.url).searchParams),
    );
    const kit = await readPublishingKit(id);
    const png = await kit.read(THUMBNAILS[query.size === "vertical" ? 1 : 0]);
    return new Response(new Uint8Array(png), {
      headers: {
        "content-type": "image/png",
        "cache-control": "no-store",
        ...(query.download
          ? {
              "content-disposition": `attachment; filename="thumbnail-${query.size}.png"`,
            }
          : {}),
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
