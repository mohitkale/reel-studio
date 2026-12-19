import { reactionPreview } from "@/library/reaction-shelf";
import { digest } from "@/library/series-remix";
import { authorizeMedia } from "@/server/auth";
import { errorResponse, parseClientInput } from "@/server/api-helpers";
import { parseByteRange } from "@/server/byte-range";

export async function GET(req: Request, context: { params: Promise<{ sha256: string }> }) {
  try {
    authorizeMedia(req);
    const hash = parseClientInput(digest, (await context.params).sha256);
    const { bytes, type } = reactionPreview(hash);
    const total = bytes.length;
    const value = req.headers.get("range");
    const range = value ? parseByteRange(value, total) : undefined;
    const headers = new Headers({
      "Content-Type": type, "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes", "X-Content-Type-Options": "nosniff",
    });
    if (range === null) {
      headers.set("Content-Range", "bytes */" + total);
      return new Response(null, { status: 416, headers });
    }
    const start = range?.start ?? 0;
    const end = range?.end ?? total - 1;
    headers.set("Content-Length", String(end - start + 1));
    if (range) headers.set("Content-Range", "bytes " + start + "-" + end + "/" + total);
    return new Response(new Uint8Array(bytes.subarray(start, end + 1)), { status: range ? 206 : 200, headers });
  } catch (error) {
    return errorResponse(error);
  }
}
