import { z } from "zod";
import { remix, remixRequest } from "@/library/series-remix";
import { planRequest, variationPlan } from "@/library/series-variations";
import { authorize, authorizeRead, authorizeRequest } from "./auth";
import { parseClientInput } from "./api-helpers";

const actions = z.discriminatedUnion("action", [
  remixRequest,
  planRequest,
  z.strictObject({ action: z.literal("schema") }),
]);
export async function growthAction(req: Request, raw: unknown) {
  authorizeRead(req);
  const { growth: x } = parseClientInput(
    z.strictObject({ growth: actions }),
    raw,
  );
  const auth = authorizeRequest(req);
  const cap =
    auth.origin === "mcp" && auth.token.kind === "named"
      ? auth.token.record.maxBatchSize
      : 12;
  if (x.action === "schema") return z.toJSONSchema(actions);
  if (x.action === "plan")
    return (await variationPlan(x.id, x.spec, x.revision, cap)).report;

  if (x.requestKey) authorize(req);
  return remix(x);
}
