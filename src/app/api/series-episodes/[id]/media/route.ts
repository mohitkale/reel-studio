import { NextResponse } from "next/server";
import { z } from "zod";

import { authorize } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { readBoundedFormData } from "@/server/request-body";
import { addSeriesMedia } from "@/library/series-episodes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

const MAX = 200 * 1024 * 1024;
/** JSON uploads (MCP) are for screenshots and logos; clips go by form or asset. */
const MAX_BASE64 = Math.ceil(((25 * 1024 * 1024) / 3) * 4) + 8;

/**
 * POST /api/series-episodes/[id]/media: add an image or clip to the episode's
 * media/ folder and return the `src` a `media` element shows it with. A form
 * upload with `file`, JSON { base64, name } (MCP), or JSON { assetId } to copy
 * one from the assets library.
 */
export async function POST(req: Request, context: Context) {
  try {
    authorize(req);
    const { id } = await context.params;
    const type = req.headers.get("content-type") ?? "";
    if (type.includes("multipart/form-data")) {
      const form = await readBoundedFormData(req, MAX + 512 * 1024);
      const file = form.get("file");
      if (!file || typeof file === "string")
        return NextResponse.json(
          { error: "file field required" },
          { status: 400 },
        );
      const media = await addSeriesMedia(id, {
        bytes: Buffer.from(await file.arrayBuffer()),
        name: file.name,
      });
      return NextResponse.json({ media });
    }
    const body = parseClientInput(
      z.union([
        z.object({
          base64: z.string().min(16).max(MAX_BASE64),
          name: z.string().min(3).max(120),
        }),
        z.object({ assetId: z.string().min(1).max(64) }),
      ]),
      await readRequestJson(req, { maxBytes: MAX_BASE64 + 4096 }),
    );
    const media = await addSeriesMedia(
      id,
      "assetId" in body
        ? { assetId: body.assetId }
        : { bytes: Buffer.from(body.base64, "base64"), name: body.name },
    );
    return NextResponse.json({ media });
  } catch (error) {
    return errorResponse(error);
  }
}
