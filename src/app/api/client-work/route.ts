import { clientWorkSchema } from "@/lib/client-work";
import { readClientWork, updateClientWork } from "@/library/client-work";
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
    return Response.json(readClientWork(), {
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(req: Request) {
  try {
    requireWeb(req);
    const next = parseClientInput(clientWorkSchema, await readRequestJson(req));
    return Response.json(updateClientWork(() => next));
  } catch (error) {
    return errorResponse(error);
  }
}
