import { z } from "zod";
import { remix, remixRequest } from "@/library/series-remix";
import { planRequest, variationPlan } from "@/library/series-variations";
import { authorize, authorizeRead, authorizeRequest } from "./auth";
import { parseClientInput } from "./api-helpers";
import { resultsRequest, results } from "@/library/series-results";
import {
  compareRequest,
  chooseRequest,
  deliverRequest,
  comparison,
  selectCut,
} from "@/library/series-comparison";
import { batchRequest, runBatch } from "@/library/series-variation-run";
import { seriesRenderAccess } from "./series-render-access";
const actions = z.discriminatedUnion("action", [
  remixRequest,
  planRequest,
  resultsRequest,
  compareRequest,
  chooseRequest,
  deliverRequest,
  batchRequest,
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
  if (x.action === "results") {
    if (!["read", "export"].includes(x.operation)) authorize(req);
    return results(x);
  }
  if (x.action === "compare") return comparison(x);
  if (x.action === "choose" || x.action === "deliver") {
    authorize(req);
    if (x.action === "deliver" && x.operation === "bundle")
      authorizeRequest(req, "artifacts:read");
    return selectCut(
      x,
      x.action === "deliver" && x.operation === "render"
        ? seriesRenderAccess(req)
        : {},
    );
  }
  if (x.action === "batch") {
    if (x.operation === "cancel") authorizeRequest(req, "production:cancel");
    if (["cancel", "status"].includes(x.operation)) return runBatch(x);
    authorize(req);
    return runBatch(x, seriesRenderAccess(req));
  }
  if (x.requestKey) authorize(req);
  return remix(x);
}
