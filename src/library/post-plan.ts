import { randomUUID } from "node:crypto";
import { z } from "zod";
import { localRecord, readClientWork } from "./client-work";
import { receiptFor } from "./postiz";
import { getCutReview } from "./cut-review";
import { prisma } from "./db";
import { listProjects } from "./repositories/projects";
import { getSeriesEpisode, listSeriesEpisodes } from "./series-episodes";
import {
  planAction,
  planWarnings,
  postSchema,
  slotInstant,
  type PlanWork,
  type PlanView,
  type PlanCut,
  type PlannedPost,
  type ResultSlot,
} from "@/lib/post-plan";
import { ProviderError } from "@/providers/voice/types";

export function savedPosts(change?: (posts: PlannedPost[]) => PlannedPost[]) {
  return localRecord("post-plan-v1", z.array(postSchema), [], change);
}
export function resultSlots(): ResultSlot[] {
  const work = readClientWork();
  return savedPosts().flatMap((post) => {
    const { id, cut, fingerprint, at, platform, local, zone } = post;
    if (!cut || !fingerprint || post.campaign !== work.active ||
      (work.links[post.key] ?? null) !== work.active || !cut.startsWith("episode:")) return [];
    const receipt = receiptFor(id);
    const scheduled = receipt?.postId && receipt.cut === cut && receipt.fingerprint === fingerprint &&
      receipt.at === at && receipt.platform === platform;
    return [{
      id, cut, fingerprint, at, platform, local, zone,
      scheduled: Boolean(scheduled), account: scheduled ? receipt.account : post.channel,
    }];
  });
}

async function sources() {
  const work = readClientWork();
  const [projects, episodes] = await Promise.all([
    listProjects(),
    listSeriesEpisodes(),
  ]);
  const works: PlanWork[] = [];
  for (const p of projects) {
    if (p.archivedAt || p.outputType === "voiceover" || !p.firstScriptId)
      continue;
    const key = "video:" + p.id;
    works.push({
      key,
      title: p.name,
      href: "/editor/" + p.firstScriptId,
      revision: p.updatedAt ?? p.createdAt,
      channel: p.series ?? "",
      campaign: work.links[key] ?? null,
    });
  }
  for (const ep of episodes) {
    const key = "episode:" + ep.id;
    works.push({
      key,
      title: ep.name,
      href: "/series/" + ep.id,
      revision: ep.updatedAt,
      channel: ep.show?.brand ?? ep.show?.name ?? "",
      campaign: work.links[key] ?? null,
    });
  }
  return works.sort((a, b) => b.revision.localeCompare(a.revision));
}
async function cutIds(key: string) {
  const [kind, id] = key.split(":");
  if (kind === "episode") {
    const ep = await getSeriesEpisode(id);
    return ep.renders
      .filter((r) => r.videoUrl)
      .map((r) => ({
        cut: key + ":" + r.jobId,
        label:
          (r.version ? "v" + r.version + " · " : "") +
          r.aspect +
          " · " +
          r.createdAt.slice(0, 16),
      }));
  }
  const scripts = await prisma.script.findMany({
    where: { projectId: id },
    select: { id: true },
  });
  const jobs = await prisma.productionJob.findMany({
    where: { state: "succeeded", kind: "video" },
    orderBy: { createdAt: "desc" },
    select: { id: true, inputSnapshot: true, createdAt: true },
  });
  return jobs.flatMap((job) => {
    try {
      const input = z
        .object({ scriptId: z.string() })
        .parse(JSON.parse(job.inputSnapshot));
      return scripts.some((s) => s.id === input.scriptId)
        ? [
            {
              cut: "video:" + job.id,
              label: job.createdAt.toISOString().slice(0, 16) + " UTC",
            },
          ]
        : [];
    } catch {
      return [];
    }
  });
}

export async function planView(selected?: string | null): Promise<PlanView> {
  const works = await sources(),
    entries = savedPosts();
  const versions =
    selected && works.some((s) => s.key === selected)
      ? await cutIds(selected)
      : [];
  const checked = new Map<string, PlanCut>();
  // Read each selected or scheduled cut at most once, never on ordinary Library visits.
  for (const { cut, label } of [
    ...versions,
    ...entries
      .filter((p) => !p.posted)
      .map((p) => ({ cut: p.cut, label: p.title })),
  ]) {
    if (!cut || checked.has(cut)) continue;
    const r = await getCutReview(cut).catch(() => null);
    if (r)
      checked.set(cut, {
        cut,
        label,
        fingerprint: r.fingerprint,
        approved: r.status === "approved",
      });
  }
  const now = new Date().toISOString();
  return {
    works,
    cuts: versions.flatMap((v) => checked.get(v.cut) ?? []),
    posts: entries
      .map((p) => ({
        ...p,
        warnings: planWarnings(
          p,
          entries,
          works.find((s) => s.key === p.key),
          p.cut ? checked.get(p.cut) : undefined,
          now,
        ),
      }))
      .sort((a, b) => a.at.localeCompare(b.at)),
  };
}
export async function changePost(action: z.infer<typeof planAction>) {
  if (action.action === "posted") {
    return update(action.id, action.revision, (p) => ({
      ...p,
      posted: action.value ? new Date().toISOString() : null,
    }));
  }
  let at: string;
  try {
    at = slotInstant(action.local, action.zone);
  } catch (error) {
    throw new ProviderError((error as Error).message, 400);
  }
  const slot = {
    local: action.local,
    zone: action.zone,
    channel: action.channel,
    platform: action.platform,
    at,
  };
  if (action.action === "reschedule") {
    const previous = savedPosts().find(
      (p) => p.id === action.id && p.revision === action.revision,
    );
    let replacement: Partial<PlannedPost> = {};
    if (previous && action.replace) {
      const choice = action.replace;
      const view = await planView(previous.key);
      const source = view.works.find((w) => w.key === previous.key);
      const version = view.cuts.find((c) => c.cut === choice.cut);
      if (
        !source ||
        source.campaign !== previous.campaign ||
        !version ||
        version.fingerprint !== choice.fingerprint
      )
        throw new ProviderError(
          "The selected cut or campaign changed. Refresh before replacing this version.",
          409,
        );
      replacement = {
        title: source.title,
        cut: choice.cut,
        fingerprint: choice.fingerprint,
        sourceRevision: source.revision,
        href: choice.cut.startsWith("video:")
          ? "/results/" + choice.cut.slice(6)
          : source.href,
      };
    }
    return update(action.id, action.revision, (p) => {
      if (p.posted)
        throw new ProviderError(
          "Undo the posted mark before rescheduling.",
          409,
        );
      return { ...p, ...slot, ...replacement };
    });
  }
  const view = await planView(action.key);
  const source = view.works.find((s) => s.key === action.key);
  const version = view.cuts.find((c) => c.cut === action.cut);
  if (
    !source ||
    source.campaign !== action.campaign ||
    source.revision !== action.revision ||
    (action.cut && (!version || version.fingerprint !== action.fingerprint))
  )
    throw new ProviderError(
      "Source or campaign changed. Refresh and choose the version again.",
      409,
    );
  const post: PlannedPost = {
    ...slot,
    id: randomUUID(),
    key: source.key,
    campaign: source.campaign,
    sourceRevision: source.revision,
    revision: 1,
    title: source.title,
    cut: action.cut,
    fingerprint: version?.fingerprint ?? null,
    posted: null,
    href: action.cut?.startsWith("video:")
      ? "/results/" + action.cut.slice(6)
      : source.href,
  };
  savedPosts((posts) => [...posts, post]);
  return post;
}
function update(
  id: string,
  revision: number,
  fn: (p: PlannedPost) => PlannedPost,
) {
  const next = savedPosts((posts) => {
    if (!posts.some((p) => p.id === id && p.revision === revision))
      throw new ProviderError(
        "This post changed. Refresh before editing.",
        409,
      );
    return posts.map((p) =>
      p.id === id ? { ...fn(p), revision: p.revision + 1 } : p,
    );
  });
  return next.find((p) => p.id === id)!;
}
