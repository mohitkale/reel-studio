import { cutId, reviewRequest, reviewIdentity } from "@/lib/cut-review";
import {
  getCutReview,
  recordReview,
  openReviewCopy,
} from "@/library/cut-review";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { requireWeb } from "@/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    requireWeb(req);
    const params = new URL(req.url).searchParams;
    const cut = parseClientInput(cutId, params.get("cut"));
    if (params.has("download")) {
      const fingerprint = parseClientInput(
        reviewIdentity.shape.fingerprint,
        params.get("download"),
      );
      const { file, filename } = await openReviewCopy(cut, fingerprint);
      return new Response(file.stream({ signal: req.signal }), {
        headers: {
          "content-type": "video/mp4",
          "content-disposition": 'attachment; filename="' + filename + '"',
          "content-length": String(file.size),
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
        },
      });
    }
    return Response.json(await getCutReview(cut), {
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(req: Request) {
  try {
    requireWeb(req);
    const input = parseClientInput(reviewRequest, await readRequestJson(req));
    return Response.json(await recordReview(input));
  } catch (error) {
    return errorResponse(error);
  }
}
