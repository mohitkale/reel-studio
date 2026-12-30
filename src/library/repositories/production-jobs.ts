import { setTimeout as delay } from "node:timers/promises";
import { Prisma, type PrismaClient } from "@prisma/client";

import { prisma } from "@/library/db";
import { isSqliteContention } from "@/library/sqlite-contention";
import {
  enqueueProductionJobSchema,
  type ClaimedProductionJob,
  type EnqueueProductionJob,
  type ProductionJobState,
  type ProductionStepKey,
  videoProductionJobInputSchema,
} from "@/production/jobs";
import { PAID_MCP_PROVIDERS } from "@/production/mcp-access";

function json(value: unknown): string {
  return JSON.stringify(value ?? null);
}

function parsed(value: string | null): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function hasUncertainPaidVideoWork(job: {
  inputSnapshot: string;
  steps?: Array<{ key: string; state: string }>;
}): boolean {
  const input = videoProductionJobInputSchema.safeParse(
    parsed(job.inputSnapshot),
  );
  const voice = input.success ? input.data.quickProduce?.voice : undefined;
  if (!voice?.enabled || !PAID_MCP_PROVIDERS.has(voice.providerId as never)) {
    return false;
  }
  return !job.steps?.some(
    (step) => step.key === "synthesize_audio" && step.state === "succeeded",
  );
}

export async function enqueueProductionJob(
  input: EnqueueProductionJob,
  db: PrismaClient = prisma,
) {
  const data = enqueueProductionJobSchema.parse(input);
  try {
    return await db.productionJob.create({
      data: {
        kind: data.kind,
        state: data.state,
        idempotencyKey: data.idempotencyKey,
        inputSnapshot: json(data.inputSnapshot),
        priority: data.priority,
        batchItemId: data.batchItemId,
        productionRevisionId: data.productionRevisionId,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return db.productionJob.findUniqueOrThrow({
        where: { idempotencyKey: data.idempotencyKey },
      });
    }
    throw error;
  }
}

export async function claimProductionJob(
  args: { workerId: string; leaseMs?: number; now?: Date },
  db: PrismaClient = prisma,
): Promise<ClaimedProductionJob | null> {
  const now = args.now ?? new Date();
  const leaseExpiresAt = new Date(now.getTime() + (args.leaseMs ?? 30_000));
  // A dead owner cannot acknowledge cancellation. Do not leave these running.
  await db.productionJob.updateMany({
    where: {
      state: "running",
      cancelRequested: true,
      leaseExpiresAt: { lt: now },
    },
    data: {
      state: "canceled",
      finishedAt: now,
      leaseOwner: null,
      leaseExpiresAt: null,
      heartbeatAt: null,
    },
  });
  const interruptedVideos = await db.productionJob.findMany({
    where: {
      state: "running",
      kind: "video",
      leaseExpiresAt: { lt: now },
    },
    include: { steps: true },
  });
  for (const interrupted of interruptedVideos) {
    if (!hasUncertainPaidVideoWork(interrupted)) continue;
    await db.productionJob.updateMany({
      where: { id: interrupted.id, state: "running" },
      data: {
        state: "failed",
        error:
          "Worker interrupted paid provider work; inspect outputs before explicit retry",
        finishedAt: now,
        leaseOwner: null,
        leaseExpiresAt: null,
        heartbeatAt: null,
      },
    });
  }
  // Audio/podcast providers may have charged before the worker died. Require
  // explicit retry rather than replaying an uncertain external operation.
  await db.productionJob.updateMany({
    where: {
      state: "running",
      kind: { in: ["audio", "podcast", "editor_voice"] },
      leaseExpiresAt: { lt: now },
    },
    data: {
      state: "failed",
      error:
        "Worker interrupted provider work; inspect outputs before explicit retry",
      finishedAt: now,
      leaseOwner: null,
      leaseExpiresAt: null,
      heartbeatAt: null,
    },
  });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const candidate = await db.productionJob.findFirst({
      where: {
        cancelRequested: false,
        OR: [
          { state: "queued" },
          { state: "running", leaseExpiresAt: { lt: now } },
        ],
      },
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    });
    if (!candidate) return null;
    const claimed = await db.productionJob.updateMany({
      where: {
        id: candidate.id,
        cancelRequested: false,
        OR: [
          { state: "queued" },
          { state: "running", leaseExpiresAt: { lt: now } },
        ],
      },
      data: {
        state: "running",
        leaseOwner: args.workerId,
        leaseExpiresAt,
        heartbeatAt: now,
        startedAt: candidate.startedAt ?? now,
        attempt: { increment: 1 },
        error: null,
      },
    });
    if (claimed.count !== 1) continue;
    const job = await db.productionJob.update({
      where: { id: candidate.id },
      data: {},
      include: { steps: true, outputs: true },
    });
    await appendProductionJobEvent(
      job.id,
      candidate.state === "running" ? "lease_recovered" : "started",
      { workerId: args.workerId, attempt: job.attempt },
      db,
    );
    return {
      id: job.id,
      kind: job.kind,
      state: "running",
      inputSnapshot: parsed(job.inputSnapshot),
      attempt: job.attempt,
      cancelRequested: job.cancelRequested,
      leaseOwner: args.workerId,
      leaseExpiresAt,
    };
  }
  return null;
}

export async function heartbeatProductionJob(
  jobId: string,
  workerId: string,
  leaseMs = 30_000,
  now = new Date(),
  db: PrismaClient = prisma,
): Promise<boolean> {
  const result = await db.productionJob.updateMany({
    where: {
      id: jobId,
      state: "running",
      leaseOwner: workerId,
      cancelRequested: false,
    },
    data: {
      heartbeatAt: now,
      leaseExpiresAt: new Date(now.getTime() + leaseMs),
    },
  });
  return result.count === 1;
}

export async function requestProductionJobCancellation(
  jobId: string,
  db: PrismaClient = prisma,
) {
  return db.$transaction(async (tx) => {
    const job = await tx.productionJob.findUnique({ where: { id: jobId } });
    if (!job || ["succeeded", "failed", "canceled"].includes(job.state))
      return job;
    const immediate =
      job.state === "queued" || job.state === "awaiting_approval";
    const updated = await tx.productionJob.update({
      where: { id: jobId },
      data: immediate
        ? {
            state: "canceled",
            cancelRequested: true,
            finishedAt: new Date(),
            leaseOwner: null,
            leaseExpiresAt: null,
          }
        : { cancelRequested: true },
    });
    await tx.productionJobEvent.create({
      data: { jobId, type: immediate ? "canceled" : "cancel_requested" },
    });
    return updated;
  });
}

export async function finishProductionJob(
  jobId: string,
  workerId: string,
  state: Extract<ProductionJobState, "succeeded" | "failed" | "canceled">,
  error?: string,
  db: PrismaClient = prisma,
): Promise<boolean> {
  const result = await db.productionJob.updateMany({
    where: { id: jobId, state: "running", leaseOwner: workerId },
    data: {
      state,
      error: error?.slice(0, 2_000) ?? null,
      finishedAt: new Date(),
      leaseOwner: null,
      leaseExpiresAt: null,
      heartbeatAt: null,
    },
  });
  if (result.count === 1)
    await appendProductionJobEvent(
      jobId,
      state,
      error ? { error: error.slice(0, 2_000) } : undefined,
      db,
    );
  return result.count === 1;
}

export async function upsertProductionJobStep(
  jobId: string,
  key: ProductionStepKey,
  input: {
    state: string;
    progress: number;
    cacheKey?: string;
    leaseOwner?: string;
    progressUpdate?: boolean;
    detail?: unknown;
    error?: string;
  },
) {
  const timestamps =
    input.state === "running"
      ? { startedAt: new Date(), finishedAt: null }
      : ["succeeded", "failed", "canceled"].includes(input.state)
        ? { finishedAt: new Date() }
        : {};
  const write = async (tx: Prisma.TransactionClient, retry = false) => {
    if (input.leaseOwner) {
      const owned = await tx.productionJob.findFirst({
        where: { id: jobId, state: "running", leaseOwner: input.leaseOwner },
        select: { cancelRequested: true, leaseExpiresAt: true },
      });
      if (
        !owned ||
        (retry &&
          (owned.cancelRequested ||
            !owned.leaseExpiresAt ||
            owned.leaseExpiresAt.getTime() <= Date.now()))
      )
        throw new Error("Production lease lost");
    }
    return tx.productionJobStep.upsert({
      where: { jobId_key: { jobId, key } },
      create: {
        jobId,
        key,
        state: input.state,
        progress: input.progress,
        cacheKey: input.cacheKey,
        detailJson: input.detail === undefined ? null : json(input.detail),
        error: input.error?.slice(0, 2_000) ?? null,
        ...timestamps,
      },
      update: {
        state: input.state,
        progress: input.progress,
        cacheKey: input.cacheKey,
        detailJson: input.detail === undefined ? undefined : json(input.detail),
        error: input.error?.slice(0, 2_000) ?? null,
        ...(input.progressUpdate && input.state === "running"
          ? { finishedAt: null }
          : timestamps),
      },
    });
  };
  try {
    return await prisma.$transaction((tx) => write(tx));
  } catch (error) {
    if (!input.leaseOwner || input.progressUpdate || !isSqliteContention(error))
      throw error;
    // A concurrent commit can invalidate the lease read before the upsert.
    // Retry only this checkpoint in a new transaction, never the stage itself.
    await delay(50);
    return prisma.$transaction((tx) => write(tx, true));
  }
}

export async function appendProductionJobEvent(
  jobId: string,
  type: string,
  data?: unknown,
  db: PrismaClient = prisma,
) {
  return db.productionJobEvent.create({
    data: { jobId, type, dataJson: data === undefined ? null : json(data) },
  });
}

export async function listProductionJobEvents(jobId: string, afterId = 0) {
  return prisma.productionJobEvent.findMany({
    where: { jobId, id: { gt: afterId } },
    orderBy: { id: "asc" },
    take: 250,
  });
}

export async function addProductionJobOutput(
  jobId: string,
  output: {
    kind: string;
    format: string;
    path: string;
    checksum?: string;
    metadata?: unknown;
    leaseOwner?: string;
  },
  db: PrismaClient = prisma,
) {
  return db.$transaction(async (tx) => {
    if (output.leaseOwner) {
      const owned = await tx.productionJob.findFirst({
        where: {
          id: jobId,
          state: "running",
          leaseOwner: output.leaseOwner,
          cancelRequested: false,
        },
      });
      if (!owned)
        throw new Error("Production lease lost before output publication");
    }
    const data = {
      jobId,
      kind: output.kind,
      format: output.format,
      path: output.path,
      checksum: output.checksum,
      metadataJson:
        output.metadata === undefined ? null : json(output.metadata),
    };
    const existing = await tx.productionJobOutput.findFirst({
      where: {
        jobId,
        kind: output.kind,
        format: output.format,
        path: output.path,
      },
    });
    return existing
      ? tx.productionJobOutput.update({ where: { id: existing.id }, data })
      : tx.productionJobOutput.create({ data });
  });
}

export async function getProductionJob(id: string) {
  return prisma.productionJob.findUnique({
    where: { id },
    include: {
      steps: { orderBy: { createdAt: "asc" } },
      outputs: { orderBy: { createdAt: "asc" } },
      productionRevision: true,
    },
  });
}

export async function getProductionJobByIdempotencyKey(idempotencyKey: string) {
  return prisma.productionJob.findUnique({
    where: { idempotencyKey },
    include: {
      steps: { orderBy: { createdAt: "asc" } },
      outputs: { orderBy: { createdAt: "asc" } },
      productionRevision: true,
    },
  });
}

export async function listProductionJobs(limit = 50) {
  return prisma.productionJob.findMany({
    orderBy: { createdAt: "desc" },
    take: Math.max(1, Math.min(100, limit)),
    include: {
      steps: { orderBy: { createdAt: "asc" } },
      outputs: { orderBy: { createdAt: "asc" } },
      productionRevision: true,
    },
  });
}

export async function approveProductionJob(
  id: string,
  db: PrismaClient = prisma,
) {
  return db.$transaction(async (tx) => {
    const updated = await tx.productionJob.updateMany({
      where: { id, state: "awaiting_approval" },
      data: { state: "queued", error: null },
    });
    if (updated.count !== 1) return null;
    await tx.productionJobEvent.create({
      data: { jobId: id, type: "approved" },
    });
    return tx.productionJob.findUnique({ where: { id } });
  });
}

export async function retryProductionJob(
  id: string,
  db: PrismaClient = prisma,
  nextState:"queued"|"awaiting_approval"="queued",
) {
  return db.$transaction(async (tx) => {
    const job = await tx.productionJob.findUnique({ where: { id } });
    if (!job || !["failed", "canceled"].includes(job.state)) return null;
    // Keep successful stage snapshots so an explicit retry resumes reusable work.
    const updated = await tx.productionJob.update({
      where: { id },
      data: {
        state: nextState,
        cancelRequested: false,
        leaseOwner: null,
        leaseExpiresAt: null,
        heartbeatAt: null,
        error: null,
        startedAt: null,
        finishedAt: null,
      },
    });
    await tx.productionJobEvent.create({
      data: { jobId: id, type: "retried" },
    });
    return updated;
  });
}

export async function getProductionJobStep(
  jobId: string,
  key: ProductionStepKey,
) {
  return prisma.productionJobStep.findUnique({
    where: { jobId_key: { jobId, key } },
  });
}

/** Release interrupted local rendering without replaying uncertain providers. */
export async function releaseProductionJob(
  jobId: string,
  workerId: string,
  db: PrismaClient = prisma,
) {
  return db.$transaction(async (tx) => {
    const job = await tx.productionJob.findUnique({
      where: { id: jobId },
      include: { steps: true },
    });
    if (!job || job.leaseOwner !== workerId || job.state !== "running") return;
    const state = job.cancelRequested
      ? "canceled"
      : ["video", "audiogram"].includes(job.kind) &&
          !hasUncertainPaidVideoWork(job)
        ? "queued"
        : "failed";
    await tx.productionJob.update({
      where: { id: jobId },
      data: {
        state,
        leaseOwner: null,
        leaseExpiresAt: null,
        heartbeatAt: null,
        finishedAt: state === "queued" ? null : new Date(),
        error:
          state === "failed"
            ? "Worker interrupted provider work; inspect outputs before explicit retry"
            : null,
      },
    });
    await tx.productionJobEvent.create({
      data: { jobId, type: "worker_interrupted", dataJson: json({ state }) },
    });
  });
}
