import { planAction } from "@/lib/post-plan";
import { changePost, planView, resultSlots } from "@/library/post-plan";
import { requireWeb } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    requireWeb(req);
    const query = new URL(req.url).searchParams;
    return Response.json(
      query.get("results") === "1" ? resultSlots() : await planView(query.get("key")),
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(req: Request) {
  try {
    requireWeb(req);
    const action = parseClientInput(planAction, await readRequestJson(req));
    return Response.json(await changePost(action));
  } catch (error) {
    return errorResponse(error);
  }
}
