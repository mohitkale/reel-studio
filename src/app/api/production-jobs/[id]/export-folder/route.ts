import { NextResponse } from "next/server";
import { z } from "zod";

import { authorizeRequest } from "@/server/auth";
import { errorResponse, parseClientInput } from "@/server/api-helpers";
import { buildZip } from "@/lib/zip";
import { readPublishingKit, writeExportFolder } from "@/library/export-folder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.strictObject({
  download: z.enum(["kit", "storyboard"]).optional(),
});

/** Read the saved posting copy, or download the files exactly as rendered. */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    authorizeRequest(req, "artifacts:read");
    const { id } = await context.params;
    const { download } = parseClientInput(
      querySchema,
      Object.fromEntries(new URL(req.url).searchParams),
    );
    const { files, notes, read } = await readPublishingKit(id);
    if (download) {
      const storyboard = download === "storyboard";
      const data = storyboard
        ? await read("storyboard.json")
        : buildZip(
            await Promise.all(
              files.map(async (name) => ({ name, data: await read(name) })),
            ),
          );
      return new Response(new Uint8Array(data), {
        headers: {
          "content-type": storyboard ? "application/json" : "application/zip",
          "content-disposition": storyboard
            ? 'attachment; filename="storyboard.json"'
            : 'attachment; filename="publishing-kit.zip"',
          "cache-control": "no-store",
        },
      });
    }
    const text = async (name: string) =>
      files.includes(name)
        ? (await read(name)).toString("utf8").trimEnd()
        : null;
    const [title, description, hashtagLine] = await Promise.all([
      text("title.txt"),
      text("description.txt"),
      text("hashtags.txt"),
    ]);
    return NextResponse.json(
      { title, description, hashtagLine, files, notes },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * POST /api/production-jobs/:id/export-folder: write one folder for a finished
 * video (MP4, title, description, hashtags, storyboard, thumbnail) under
 * `media/exports/` and return its path. Safe to repeat.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    authorizeRequest(req, "artifacts:read");
    const { id } = await context.params;
    return NextResponse.json(await writeExportFolder(id));
  } catch (error) {
    return errorResponse(error);
  }
}
