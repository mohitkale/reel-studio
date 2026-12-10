import { z } from "zod";
import { episodeSchema } from "@/series/schema";
import {
  seriesSpeechPreflight,
  prepareSeriesSpeech,
  cachedLineSample,
  permitSchema,
} from "@/library/series-cloud-takes";
import { authorizeRequest, authorizeProviderRequest } from "@/server/auth";
import {
  readRequestJson,
  parseClientInput,
  errorResponse,
} from "@/server/api-helpers";
import { ProviderError } from "@/providers/voice/types";
import { providerPolicyDecision } from "@/production/mcp-access";
export const runtime = "nodejs";
const line = z.string().regex(/^scenes\.\d+\.lines\.\d+$/);
const input = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("preflight"),
    episode: episodeSchema,
    line: line.optional(),
  }),
  z.strictObject({ action: z.literal("sample"), episode: episodeSchema, line }),
  z.strictObject({
    action: z.literal("prepare"),
    episode: episodeSchema,
    permit: permitSchema,
    line: line.optional(),
  }),
]);
export async function POST(req: Request) {
  try {
    const auth = authorizeRequest(req, "studio:read");
    const data = parseClientInput(input, await readRequestJson(req));
    const principal =
      auth.origin === "web"
        ? "web"
        : auth.token.kind === "named"
          ? auth.token.record.id
          : auth.token.kind;
    if (data.action === "sample") {
      authorizeRequest(req, "artifacts:read");
      const wav = await cachedLineSample(data.episode, data.line);
      return Response.json({
        mimeType: "audio/wav",
        audio: wav.toString("base64"),
      });
    }
    if (data.action === "preflight")
      return Response.json(
        await seriesSpeechPreflight(data.episode, principal, data.line),
      );
    authorizeRequest(req, "studio:write");
    return Response.json(
      await prepareSeriesSpeech(
        data.episode,
        data.permit,
        principal,
        async (p) => {
          await authorizeProviderRequest(req, [p]);
        },
        req.signal,
        data.line,
        (providers, count) => {
          if (auth.origin === "mcp") {
            if (auth.token.kind !== "named")
              throw new ProviderError(
                "Paid Series speech requires a named token with explicit paid allowances.",
                403,
              );
            const policy = auth.token.record,
              d = providerPolicyDecision(policy, providers);
            if (
              !d.allowed ||
              count > policy.paidRequestLimit - policy.paidRequestsUsed
            )
              throw new ProviderError(
                d.reason ?? "Insufficient paid-request allowance.",
                403,
              );
          }
        },
      ),
    );
  } catch (e) {
    return errorResponse(e);
  }
}
