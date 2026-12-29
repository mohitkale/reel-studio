import { z } from "zod";
import { videoStoryboardSchema } from "@/storyboard/schema";
import { channels } from "@/storyboard/marketing";
import { getClipJob, getRecording, startClips, suggestRecordingClips } from "@/library/recording-repurpose";
import { episodeRevision } from "@/library/series-episodes";
import { ProviderError } from "@/providers/voice/types";
import { authorize, authorizeRequest } from "./auth";
import { parseClientInput } from "./api-helpers";
import { seriesRenderAccess } from "./series-render-access";
import { siteAction } from "./site-promo";

const storyboard = z.record(z.string(), z.unknown());
const recordingId = z.string().regex(/^[a-z0-9-]{8,40}$/);
export const marketingActions = [
  siteAction,
  z.strictObject({ action: z.literal("marketingStarter") }),
  z.strictObject({ action: z.literal("adTranscript"), recordingId }),
  z.strictObject({
    action: z.literal("marketing"), storyboard,
    day: z.number().int().min(1).max(30).optional(),
    platform: z.enum(channels).optional(),
  }),
  z.strictObject({
    action: z.literal("highlights"), recordingId, storyboard,
    accept: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  }),
  z.strictObject({ action: z.literal("highlightStatus"), recordingId }),
] as const;
export const marketingAction = z.discriminatedUnion("action", marketingActions);

/** Read only the reference explicitly selected in the user's local library. */
export async function adTranscript(req: Request, id: string) {
  authorizeRequest(req, "artifacts:read");
  const recording = await getRecording(id);
  if (recording.status !== "ready") throw new ProviderError("Wait for a ready local transcript.", 409);
  const text = recording.words.map(word => word.text).join(" ").trim();
  if (!text) throw new ProviderError("No speech detected. Supply the ad copy or a description.", 400);
  return { text:text.slice(0,3000).replace(/[\uD800-\uDBFF]$/, ""), truncated:text.length > 3000 };
}

export async function highlights(req: Request,
  input: Extract<z.infer<typeof marketingAction>, { action: "highlights" | "highlightStatus" }>,
) {
  authorizeRequest(req, "artifacts:read");
  const id = input.recordingId;
  if (input.action === "highlightStatus") return { job: getClipJob(id) ?? null };
  const board = parseClientInput(videoStoryboardSchema, input.storyboard);
  const settings = board.pack?.marketing?.clipper;
  if (!settings) throw new ProviderError("Add pack.marketing.clipper to the storyboard.", 400);
  const recording = await getRecording(id);
  if (recording.status !== "ready") throw new ProviderError("Wait for a ready local transcript.", 409);
  const suggestions = await suggestRecordingClips(id, settings.count, settings);
  const request = {
    clips: suggestions.map(({startWord, endWord, title}) => ({startWord, endWord, title})),
    reframe: settings.reframe, format: "9:16", trimSilence: true, removeFillers: true,
  };
  const accept = episodeRevision([id, recording.createdAt, settings, suggestions, request]);
  if (!input.accept) return { suggestions, accept };
  authorize(req);
  const access = seriesRenderAccess(req);
  if (access.approval || suggestions.length > (access.maxRows ?? 10) ||
      suggestions.some(s => s.seconds > (access.maxSeconds ?? Infinity)))
    throw new ProviderError("Review in Studio or use an automatic production token with sufficient clip limits.", 403);
  if (!suggestions.length || accept !== input.accept)
    throw new ProviderError("No matching approved clips. Preview the current highlights first.", 409);
  if (getClipJob(id)?.state === "running") throw new ProviderError("This recording is already exporting.", 409);
  return { job: await startClips(id, request) };
}
