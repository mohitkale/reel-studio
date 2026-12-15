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
/** JSON and form uploads accept local audio. Large clips go by form or asset. */
const MAX_BASE64 = Math.ceil(((25 * 1024 * 1024) / 3) * 4) + 8;

/**
 * POST /api/series-episodes/[id]/media: add a still, clip or soundtrack to the episode's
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
        name: file.name,keepAudio:form.get("keepAudio")==="true",
      });
      return NextResponse.json({ media });
    }
    const body = parseClientInput(
      z.union([
        z.object({
          keepAudio:z.boolean().optional(),base64: z.string().min(16).max(MAX_BASE64),
          name: z.string().min(3).max(120),
        }),
        z.object({ keepAudio:z.boolean().optional(),assetId: z.string().min(1).max(64) }),
      ]),
      await readRequestJson(req, { maxBytes: MAX_BASE64 + 4096 }),
    );
    const media = await addSeriesMedia(
      id,
      "assetId" in body
        ? { assetId: body.assetId,keepAudio:body.keepAudio }
        : { bytes: Buffer.from(body.base64, "base64"), name: body.name,keepAudio:body.keepAudio },
    );
    return NextResponse.json({ media });
  } catch (error) {
    return errorResponse(error);
  }
}
