import { createHash } from "node:crypto";
import path from "node:path";
import { z } from "zod";
import { campaignFor } from "@/lib/client-work";
import {
  cutId,
  reviewEvent,
  reviewIdentity,
  reviewRequest,
  reviewFilename,
  sameCut,
  type ReviewEvent,
  type ReviewState,
} from "@/lib/cut-review";
import { ProviderError } from "@/providers/voice/types";
import { localRecord, readClientWork } from "./client-work";
import { geoCutIdentity } from "./geo-cut";
import { getProductionJob } from "./repositories/production-jobs";
import { seriesRenderFilePath } from "./series-episodes";
import { getAssetStore } from "./storage";

const events = z.array(reviewEvent);

// A normal video job freezes its script in the submitted snapshot even when
// there is no separate editor revision. Never consult the current script.
const submittedVideo = z.object({
  scriptId: z.string().min(1),
  snapshot: z.object({
    script: z.object({
      id: z.string().min(1),
      projectId: z.string().regex(/^[\w-]{1,128}$/),
    }),
  }),
});

function submittedProject(raw: string) {
  try {
    const input = submittedVideo.safeParse(JSON.parse(raw)).data;
    if (input && input.scriptId === input.snapshot.script.id)
      return input.snapshot.script.projectId;
  } catch {
    return undefined;
  }
}

/** Use only the chosen finished file. A title, script ID or latest result is not a cut. */
export async function resolveCut(cut: string) {
  const [kind, id, jobId] = cutId.parse(cut).split(":");
  const root = path.resolve(process.cwd(), "media");
  let key: string;
  let video: string;
  let checksum: string | null = null;
  if (kind === "episode") {
    video = await seriesRenderFilePath(id, jobId);
    key = "episode:" + id;
  } else {
    const job = await getProductionJob(id);
    const output = job?.outputs.find(
      (o) => o.kind === "video" && o.format === "mp4",
    );
    if (job?.kind !== "video" || job.state !== "succeeded" || !output)
      throw new ProviderError("A finished video is required for review.", 409);
    const projectId =
      job.productionRevision?.projectId ?? submittedProject(job.inputSnapshot);
    if (!projectId)
      throw new ProviderError(
        "This older cut has no saved source to sign off.",
        409,
      );
    checksum = output.checksum;
    video = path.resolve(root, output.path);
    key = "video:" + projectId;
  }
  const relative = path.relative(root, video);
  if (
    !relative ||
    relative.startsWith("..") ||
    path.isAbsolute(relative) ||
    !relative.endsWith(".mp4")
  )
    throw new ProviderError("This cut has no local MP4.", 409);
  const store = getAssetStore();
  const file = await store.open(relative).catch(() => {
    throw new ProviderError("The saved MP4 is unavailable.", 404);
  });
  const hash = createHash("sha256");
  try {
    if (!file.size) throw new ProviderError("The saved video is empty.", 409);
    const reader = file.stream().getReader();
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      hash.update(chunk.value);
    }
  } finally {
    await file.close();
  }
  const fingerprint = hash.digest("hex");
  if (
    checksum &&
    checksum !== "sha256:" + fingerprint &&
    checksum !== fingerprint
  )
    throw new ProviderError(
      "The MP4 differs from the original export. Restore that file before reviewing this cut.",
      409,
    );
  const campaign = campaignFor(readClientWork(), key);
  return {
    key,
    video,
    videoUrl: store.url(relative),
    cut,
    fingerprint,
    campaignId: campaign?.id ?? null,
    brandKitId: campaign?.brandKitId ?? null,
    ...(kind === "episode"
      ? await geoCutIdentity(id, jobId, relative, campaign?.brandKitId)
      : {}),
  };
}

function state(
  current: Awaited<ReturnType<typeof resolveCut>>,
  history: ReviewEvent[],
): ReviewState {
  const notes = history.filter((e) => sameCut(e, current));
  const decision = notes.findLast((e) => e.action !== "note");
  return {
    ...reviewIdentity.parse(current),
    videoUrl: current.videoUrl,
    revision: history.length,
    history,
    notes,
    status:
      decision?.action === "approved"
        ? "approved"
        : decision?.action === "changes"
          ? "changes"
          : "pending",
  };
}

export async function getCutReview(cut: string) {
  const current = await resolveCut(cut);
  return state(current, localRecord("review:" + cut, events, []));
}

export async function openReviewCopy(cut: string, fingerprint: string) {
  const current = await resolveCut(cut);
  if (fingerprint !== current.fingerprint)
    throw new ProviderError(
      "The video changed. Reopen the cut before downloading.",
      409,
    );
  const relative = path.relative(
    path.resolve(process.cwd(), "media"),
    current.video,
  );
  const file = await getAssetStore().open(relative);
  return { file, filename: reviewFilename(cut, fingerprint) + ".mp4" };
}

export async function recordReview(raw: unknown) {
  const request = reviewRequest.parse(raw);
  const current = await resolveCut(request.cut);
  const { entry } = request;
  if (!sameCut(request, current))
    throw new ProviderError(
      "The MP4, source, campaign or brand changed. Reopen this cut before reviewing.",
      409,
    );
  if (entry.action === "import" && !sameCut(entry.file, current))
    throw new ProviderError(
      "These notes belong to a different cut, source, campaign or brand.",
      409,
    );
  const items = entry.action === "import" ? entry.file.notes : [entry];
  const recordedAt = new Date().toISOString();
  const additions = items.map((item) => ({
    ...reviewIdentity.parse(current),
    recordedAt,
    imported: entry.action === "import",
    action: item.action,
    author: item.author,
    at: item.action === "approved" ? null : item.at,
    text: item.action === "approved" ? "" : item.text,
  }));
  const history = localRecord("review:" + current.cut, events, [], (prior) => {
    if (prior.length !== request.revision)
      throw new ProviderError(
        "Feedback changed. Reload the review before saving.",
        409,
      );
    return [...prior, ...additions];
  });
  return state(current, history);
}
