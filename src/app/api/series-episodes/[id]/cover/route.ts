import { NextResponse } from "next/server";
import { z } from "zod";

import { authorize } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { readBoundedFormData } from "@/server/request-body";
import { setSeriesCover } from "@/library/series-episodes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

const EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const MAX = 15 * 1024 * 1024;
const MAX_BASE64 = Math.ceil((MAX * 4) / 3) + 8;

/**
 * POST /api/series-episodes/[id]/cover: set the cover image (frame 0 and the
 * thumbnail). A form upload with `file`, or JSON { imageBase64, ext } (MCP).
 */
export async function POST(req: Request, context: Context) {
  try {
    authorize(req);
    const { id } = await context.params;
    let image: { bytes: Buffer; ext: string };
    const type = req.headers.get("content-type") ?? "";
    if (type.includes("multipart/form-data")) {
      const form = await readBoundedFormData(req, MAX + 512 * 1024);
      const file = form.get("file");
      if (!file || typeof file === "string")
        return NextResponse.json(
          { error: "file field required" },
          { status: 400 },
        );
      const ext = EXT[file.type];
      if (!ext)
        return NextResponse.json(
          { error: "The cover must be a JPEG, PNG or WebP image" },
          { status: 400 },
        );
      image = { bytes: Buffer.from(await file.arrayBuffer()), ext };
    } else {
      const body = parseClientInput(
        z.object({
          imageBase64: z.string().min(16).max(MAX_BASE64),
          ext: z.enum([".jpg", ".jpeg", ".png", ".webp"]),
        }),
        await readRequestJson(req, { maxBytes: MAX_BASE64 + 4096 }),
      );
      image = { bytes: Buffer.from(body.imageBase64, "base64"), ext: body.ext };
    }
    return NextResponse.json({ episode: await setSeriesCover(id, image) });
  } catch (error) {
    return errorResponse(error);
  }
}

/** DELETE /api/series-episodes/[id]/cover: go back to the episode's own thumbnail card. */
export async function DELETE(req: Request, context: Context) {
  try {
    authorize(req);
    const { id } = await context.params;
    return NextResponse.json({ episode: await setSeriesCover(id, null) });
  } catch (error) {
    return errorResponse(error);
  }
}
