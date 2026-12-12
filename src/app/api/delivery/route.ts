import { deliveryAction } from "@/lib/delivery";
import { deliver } from "@/library/delivery";
import { requireWeb } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    requireWeb(req);
    const action = parseClientInput(deliveryAction, await readRequestJson(req));
    return Response.json(await deliver(action));
  } catch (error) {
    return errorResponse(error);
  }
}
