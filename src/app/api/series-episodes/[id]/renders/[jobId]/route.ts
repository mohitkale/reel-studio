import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";
import { NextResponse } from "next/server";

import {
  authorize,
  authorizeRead,
  authorizeRequest,
  requireWeb,
} from "@/server/auth";
import { creatorBundleFolder } from "@/library/series-creator-bundle";
import { createSeriesTrailer, trailerOptions } from "@/library/series-trailer";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import {
  deleteSeriesRender,
  getSeriesRender,
  seriesRenderFilePath,
  episodeRendersFolder,
} from "@/library/series-episodes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/series-episodes/[id]/renders/[jobId]: one render's state, progress and links. */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string; jobId: string }> },
) {
  try {
    const { id, jobId } = await context.params;
    if (new URL(req.url).searchParams.get("path") === "true") {
      authorizeRequest(req, "artifacts:read");
      return NextResponse.json({ path: await seriesRenderFilePath(id, jobId) });
    }
    authorizeRead(req);
    return NextResponse.json({ render: await getSeriesRender(id, jobId) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string; jobId: string }> },
) {
  try {
    authorize(req);
    const { id, jobId } = await context.params;
    await deleteSeriesRender(id, jobId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string; jobId: string }> },
) {
  try {
    requireWeb(req);
    const { id, jobId } = await context.params;
    const action = parseClientInput(
      z.discriminatedUnion("action", [
        z.object({ action: z.literal("open-folder") }),
        z.strictObject({ action: z.literal("open-bundle") }),
        trailerOptions.extend({ action: z.literal("trailer") }),
      ]),
      await readRequestJson(req),
    );
    if (action.action === "trailer")
      return NextResponse.json(
        await createSeriesTrailer(id, jobId, action, req.signal),
      );
    const folder = action.action === "open-bundle"
      ? await creatorBundleFolder(id, jobId)
      : await episodeRendersFolder(id, jobId);
    const opener =
      process.platform === "darwin"
        ? "open"
        : process.platform === "win32"
          ? "explorer.exe"
          : "xdg-open";
    try {
      await promisify(execFile)(opener, [folder], { timeout: 15_000 });
    } catch (error) {
      // Explorer commonly returns 1 after opening an existing directory.
      if (
        process.platform !== "win32" ||
        (error as { code?: number }).code !== 1
      )
        throw new Error(
          action.action === "open-bundle"
            ? "Could not open the bundle. Use the folder path or download individual files."
            : "Could not open the render folder. Use Copy path to locate the file.",
        );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
