import { z } from "zod";
import { adTranscript, marketingActions, highlights } from "./marketing-growth";
import { sitePromoAction } from "./site-promo";
import { marketingPlan } from "@/series/marketing";
import { compileSeries } from "@/series/compile";
import { ProviderError } from "@/providers/voice/types";
import marketingStarter from "../../examples/series/growth/marketing.json";
import { boardRequest, campaignBoard } from "@/library/campaign-board";
import { assetReactionRequest, importReactionAsset, footage, shelfRequest } from "@/library/reaction-shelf";
import { campaignRequest, calendarRequest, campaign } from "@/library/series-campaign";
import { remix, remixRequest } from "@/library/series-remix";
import { planRequest, variationPlan } from "@/library/series-variations";
import { authorize, authorizeRead, authorizeRequest, requireWeb } from "./auth";
import { parseClientInput } from "./api-helpers";
import { authorRequest, authorPack } from "@/library/community-author";
import { catalogRequest, managePacks } from "@/library/community-catalog";
import { inspectRequest, inspectPack } from "@/library/community-pack";
import {
  summaryRequest,
  replicateRequest,
  replicate,
  followRequest,
  insights,
  followUp,
} from "@/library/series-insights";
import { importRequest, importResults, csv } from "@/library/series-import";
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
  ...marketingActions,
  boardRequest,
  shelfRequest,
  assetReactionRequest,
  campaignRequest,
  calendarRequest,
  remixRequest,
  planRequest,
  authorRequest,
  catalogRequest,
  inspectRequest,
  summaryRequest,
  replicateRequest,
  followRequest,
  importRequest,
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
  if (x.action === "campaignBoard") return campaignBoard(x.id, cap);
  if (x.action === "schema") return z.toJSONSchema(actions);
  if (x.action === "marketingStarter") return { storyboard: marketingStarter };
  if (x.action === "sitePromo") return sitePromoAction(req, x);
  if (x.action === "adTranscript") return adTranscript(req, x.recordingId);
  if (x.action === "highlights" || x.action === "highlightStatus") return highlights(req, x);
  if (x.action === "marketing") {
    try {
      const plan = marketingPlan(x.storyboard, x.day, x.platform);
      const { warnings } = compileSeries(plan.storyboard);
      return { ...plan, warnings };
    } catch (error) {
      const detail = error instanceof z.ZodError ? error.issues[0]?.message : undefined;
      throw new ProviderError(detail ?? (error instanceof Error ? error.message : "Check the marketing storyboard."), 400);
    }
  }
  if (x.action === "reactionAsset") {
    requireWeb(req);
    return importReactionAsset(x);
  }
  if (x.action === "footage") {
    if (x.task.operation !== "search") authorize(req);
    if (x.task.operation === "use") authorizeRequest(req, "artifacts:read");
    return footage(x);
  }
  if (x.action === "campaign" || x.action === "calendar") {
    if (x.action === "campaign" && x.accept) authorize(req);
    return campaign(x, cap);
  }
  if (x.action === "plan")
    return (await variationPlan(x.id, x.spec, x.revision, cap)).report;
  if (x.action === "author") {
    if (x.accept) {
      authorize(req);
      authorizeRequest(req, "artifacts:read");
    }
    return authorPack(x);
  }
  if (x.action === "catalog") {
    if (x.accept) authorize(req);
    return managePacks(x, req.signal);
  }
  if (x.action === "inspectPack") return inspectPack(x.file);
  if (x.action === "insights") return insights(x);
  if (x.action === "replicate") return replicate(x, cap);
  if (x.action === "follow") return followUp(x, cap);
  if (x.action === "import") {
    if (x.accept) authorize(req);
    return importResults(x, req.signal);
  }
  if (x.action === "results") {
    if (!["read", "export"].includes(x.operation)) authorize(req);
    const value = await results(x);
    return x.operation === "export" ? { ...value, csv: csv(value) } : value;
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
