import path from "node:path";
import { z } from "zod";

import { getAssetStore } from "@/library/storage";
import {
  currentVideoRevisionHash,
  currentVideoRevisionHashes,
} from "@/library/production-revision";
import { videoProductionJobInputSchema } from "@/production/jobs";

function parse(value: string | null): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function assetKey(value: string): string {
  if (!path.isAbsolute(value)) return value;
  const mediaRoot = path.resolve(process.cwd(), "media");
  const relative = path.relative(mediaRoot, value);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return value;
  return relative;
}

// Select only short labels from the submitted cut. Legacy jobs and lightweight
// factory queries may have only a revision reference, or no snapshot at all.
const queueFields = z.object({
  label: z.string().optional(),
  storyboard: z.object({ title: z.string().optional() }).optional(),
  snapshot: z
    .object({
      script: z.object({
        name: z.string(),
        projectId: z.string(),
        width: z.number(),
        height: z.number(),
      }),
    })
    .optional(),
  orientation: z.string().optional(),
  episodeId: z
    .string()
    .regex(/^ep_[a-z0-9]{10}$/)
    .optional(),
  episode: z
    .object({
      episode: z
        .object({ mark: z.string().optional(), aspect: z.string().optional() })
        .optional(),
    })
    .optional(),
  platform: z.string().optional(),
  aspect: z.string().optional(),
  renderId: z
    .string()
    .regex(/^[\w-]+$/)
    .optional(),
});

function queueSummary(
  snapshot: unknown,
  finished: boolean,
  exportStep?: string | null,
) {
  const data = queueFields.safeParse(snapshot).data;
  if (!data) return;
  const script = data.snapshot?.script;
  const episode = data.episode?.episode;
  const dimensions =
    script &&
    (script.width === script.height
      ? "square"
      : script.width > script.height
        ? "landscape"
        : "portrait");
  const still =
    exportStep &&
    z
      .object({ thumbnail: z.string() })
      .safeParse(parse(exportStep))
      .data?.thumbnail.replaceAll("\\", "/");
  const thumbnail = data.renderId
    ? "/api/renders/" + data.renderId + "/poster"
    : data.episodeId &&
        still &&
        /^renders\/[\w.-]+\.(?:jpg|png|webp)$/i.test(still)
      ? "/media/series/" + data.episodeId + "/" + still
      : undefined;
  return {
    title: (
      data.storyboard?.title ||
      episode?.mark ||
      script?.name ||
      data.label
    )
      ?.trim()
      .slice(0, 200),
    key: data.episodeId
      ? "episode:" + data.episodeId
      : script && "video:" + script.projectId,
    format: [
      data.platform,
      data.orientation ||
        data.aspect ||
        (episode ? (episode.aspect ?? "16:9") : dimensions),
    ]
      .filter(Boolean)
      .join(" · "),
    thumbnail: finished ? thumbnail : undefined,
  };
}

export function productionJobView(
  job: {
    id: string;
    kind: string;
    state: string;
    priority: number;
    attempt: number;
    cancelRequested: boolean;
    error: string | null;
    createdAt: Date;
    updatedAt: Date;
    startedAt: Date | null;
    finishedAt: Date | null;
    inputSnapshot?: string;
    steps: Array<{
      key: string;
      state: string;
      progress: number;
      detailJson: string | null;
      error: string | null;
      startedAt?: Date | null;
      finishedAt?: Date | null;
    }>;
    outputs: Array<{
      id: string;
      kind: string;
      format: string;
      path: string;
      checksum: string | null;
      metadataJson: string | null;
      createdAt: Date;
    }>;
    productionRevision?: {
      id: string;
      projectId: string;
      scriptId: string;
      revisionHash: string;
      source: string;
      createdAt: Date;
    } | null;
  },
  options?: { currentRevisionHash?: string | null },
) {
  const progress =
    job.state === "succeeded"
      ? 1
      : job.steps.length
        ? job.steps.reduce((sum, step) => sum + step.progress, 0) / 8
        : 0;
  const snapshot = parse(job.inputSnapshot ?? null) as {
    quality?: unknown;
    storyboard?: { warnings?: unknown };
  } | null;
  // What the linter and planner said about a storyboard video, so a reviewer can
  // see, for example, which scenes asked for a picture and did not get one.
  const storyboardWarnings = Array.isArray(snapshot?.storyboard?.warnings)
    ? snapshot.storyboard.warnings.filter(
        (w): w is string => typeof w === "string",
      )
    : undefined;
  const quality =
    snapshot?.quality === "draft" ||
    snapshot?.quality === "standard" ||
    snapshot?.quality === "high"
      ? snapshot.quality
      : undefined;
  const scenePreviews = job.outputs.flatMap((output) => {
    if (output.kind !== "scene-preview") return [];
    const metadata = parse(output.metadataJson);
    if (
      !metadata ||
      typeof metadata !== "object" ||
      !("sceneId" in metadata) ||
      typeof metadata.sceneId !== "string"
    )
      return [];
    return [
      {
        sceneId: metadata.sceneId,
        downloadUrl: getAssetStore().url(assetKey(output.path)),
      },
    ];
  });
  return {
    id: job.id,
    queue: queueSummary(
      snapshot,
      job.state === "succeeded",
      job.steps.find((step) => step.key === "render_export")?.detailJson,
    ),
    kind: job.kind,
    quality,
    ...(storyboardWarnings
      ? { storyboard: { warnings: storyboardWarnings } }
      : {}),
    state: job.state,
    progress,
    priority: job.priority,
    attempt: job.attempt,
    cancelRequested: job.cancelRequested,
    error: job.error,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
    startedAt: job.startedAt?.toISOString() ?? null,
    finishedAt: job.finishedAt?.toISOString() ?? null,
    revision: job.productionRevision
      ? {
          id: job.productionRevision.id,
          projectId: job.productionRevision.projectId,
          scriptId: job.productionRevision.scriptId,
          submittedHash: job.productionRevision.revisionHash,
          currentHash: options?.currentRevisionHash ?? null,
          conflict:
            typeof options?.currentRevisionHash === "string" &&
            options.currentRevisionHash !== job.productionRevision.revisionHash,
          source: job.productionRevision.source,
          createdAt: job.productionRevision.createdAt.toISOString(),
        }
      : null,
    steps: job.steps.map((step) => ({
      key: step.key,
      state: step.state,
      progress: step.progress,
      detail: parse(step.detailJson),
      error: step.error,
      startedAt: step.startedAt?.toISOString() ?? null,
      finishedAt: step.finishedAt?.toISOString() ?? null,
    })),
    ...(scenePreviews.length > 0 ? { scenePreviews } : {}),
    outputs: job.outputs
      .filter((output) => output.kind !== "scene-preview")
      .map((output) => ({
        id: output.id,
        kind: output.kind,
        format: output.format,
        checksum: output.checksum,
        metadata: parse(output.metadataJson),
        downloadUrl: getAssetStore().url(assetKey(output.path)),
        createdAt: output.createdAt.toISOString(),
      })),
  } as const;
}

export async function productionJobViewWithRevision(
  job: Parameters<typeof productionJobView>[0] & { inputSnapshot: string },
) {
  if (!job.productionRevision || job.productionRevision.source === "factory")
    return productionJobView(job);
  const input = videoProductionJobInputSchema.safeParse(
    parse(job.inputSnapshot),
  );
  let currentRevisionHash: string | null = null;
  if (input.success) {
    currentRevisionHash = await currentVideoRevisionHash(
      input.data.scriptId,
      input.data.voiceTakeId,
    ).catch(() => null);
  }
  return productionJobView(job, { currentRevisionHash });
}

export async function productionJobViewsWithRevisions(
  jobs: Array<Parameters<typeof productionJobViewWithRevision>[0]>,
) {
  const inputs = jobs.map((job) =>
    job.productionRevision && job.productionRevision.source !== "factory"
      ? videoProductionJobInputSchema.safeParse(parse(job.inputSnapshot))
      : null,
  );
  const hashes = await currentVideoRevisionHashes(
    inputs.flatMap((input) => (input?.success ? [input.data] : [])),
  );
  return jobs.map((job, index) => {
    const input = inputs[index];
    const currentRevisionHash = input?.success
      ? (hashes.get(
          JSON.stringify([input.data.scriptId, input.data.voiceTakeId ?? null]),
        ) ?? null)
      : null;
    return productionJobView(job, { currentRevisionHash });
  });
}
