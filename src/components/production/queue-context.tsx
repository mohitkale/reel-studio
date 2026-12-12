"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { FileVideo } from "lucide-react";
import { NativeSelect } from "@/components/ui/native-select";
import {
  type LibraryItem,
  libraryItems,
} from "@/components/projects/library-items";
import { useClientWork } from "@/hooks/client-work";
import { useProjects } from "@/hooks/script";
import { useSeriesEpisodes } from "@/hooks/series-episodes";
import type { ProductionJobView } from "@/hooks/production-jobs";
import type { ProductionBatchView } from "@/hooks/production-batches";
import {
  campaignLabel,
  clientLabel,
  campaignFor,
  emptyClientWork,
  type ClientWork,
} from "@/lib/client-work";

type Filters = {
  client: string;
  campaign: string;
  status: string;
  work: ClientWork;
};
const all = { client: "", campaign: "", status: "" };
const Context = createContext<Filters & { items: Map<string, LibraryItem> }>({
  ...all,
  work: emptyClientWork,
  items: new Map(),
});

export function useQueue() {
  return useContext(Context);
}

export function jobKey(job: ProductionJobView) {
  return job.revision ? "video:" + job.revision.projectId : job.queue?.key;
}

export function matchesJob(
  filters: Filters,
  job: ProductionJobView | null,
  state = job?.state,
) {
  const key = job && jobKey(job);
  const campaign = key ? campaignFor(filters.work, key) : undefined;
  if (filters.client && filters.client !== (campaign?.clientId ?? "solo"))
    return false;
  if (filters.campaign && filters.campaign !== campaign?.id) return false;
  return (
    !filters.status ||
    state === filters.status ||
    (filters.status === "failed" && state === "partial_failure")
  );
}

export function matchesBatch(
  filters: Filters,
  batch: ProductionBatchView | null,
) {
  if (!batch?.items.length)
    return matchesJob(filters, null, batch?.state ?? "failed");
  return (
    batch.items.some((item) => matchesJob(filters, item.job, item.state)) ||
    (filters.status === "failed" &&
      batch.state === "partial_failure" &&
      batch.items.some((i) => i.job === null && i.state === "failed") &&
      batch.items.some((i) => matchesJob(filters, i.job, batch.state)))
  );
}

export function ProductionQueue({ children }: { children: ReactNode }) {
  const work = useClientWork();
  const videos = useProjects(false);
  const episodes = useSeriesEpisodes(false);
  const items = new Map(
    libraryItems(videos.data, episodes.data?.episodes).map((i) => [i.key, i]),
  );
  const [choice, setChoice] = useState<{
    active: string | null;
    client: string;
    campaign: string;
  }>();
  const [status, setStatus] = useState("");
  const { client, campaign } =
    choice && choice.active === work.active
      ? choice
      : {
          client: campaignFor(work)?.clientId ?? "",
          campaign: work.active ?? "",
        };
  return (
    <Context.Provider value={{ client, campaign, status, work, items }}>
      <section className="space-y-2" aria-label="Queue filters">
        <h2 className="text-sm font-semibold">Find a run, batch or job</h2>
        <div className="grid gap-2 text-sm sm:grid-cols-3">
          <label>
            Client
            <NativeSelect
              value={client}
              onChange={(e) =>
                setChoice({
                  active: work.active,
                  client: e.target.value,
                  campaign: "",
                })
              }
            >
              <option value="">All clients</option>
              <option value="solo">Solo · Unassigned</option>
              {work.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {clientLabel(work, c.id)}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label>
            Campaign
            <NativeSelect
              value={campaign}
              disabled={client === "solo"}
              onChange={(e) =>
                setChoice({
                  active: work.active,
                  client,
                  campaign: e.target.value,
                })
              }
            >
              <option value="">All campaigns</option>
              {work.campaigns
                .filter((c) => !client || c.clientId === client)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {campaignLabel(work, c.id)}
                  </option>
                ))}
            </NativeSelect>
          </label>
          <label>
            Status
            <NativeSelect
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="awaiting_approval">Awaiting render review</option>
              <option value="queued">Queued</option>
              <option value="running">Running</option>
              <option value="failed">Failed or partially failed</option>
              <option value="canceled">Canceled</option>
              <option value="succeeded">Completed exports</option>
            </NativeSelect>
          </label>
        </div>
        <p className="text-muted-foreground text-xs">
          Filters apply to recent work. A matching batch includes all variants
          and batch actions affect the entire batch.
        </p>
      </section>
      {children}
    </Context.Provider>
  );
}

export function QueueIdentity({
  job,
  format,
}: {
  job: ProductionJobView;
  format?: string | null;
}) {
  const { work, items } = useQueue();
  const key = jobKey(job);
  const item = key ? items.get(key) : undefined;
  const campaign = key ? campaignFor(work, key) : undefined;
  const [failed, setFailed] = useState(false);
  const source =
    job.queue?.thumbnail ??
    job.scenePreviews?.[0]?.downloadUrl ??
    item?.thumbnailUrl;
  const title =
    job.queue?.title ||
    item?.name ||
    job.kind.replaceAll("_", " ") + " production";
  const target =
    format ||
    job.queue?.format ||
    job.outputs.map((o) => o.format.toUpperCase()).join(", ") ||
    "Format unavailable";
  const href = job.kind === "video" ? "/results/" + job.id : item?.href;
  return (
    <div className="flex min-w-0 items-start gap-2 text-xs">
      <div className="bg-muted relative flex h-14 w-16 shrink-0 items-center justify-center overflow-hidden rounded">
        {source && !failed ? (
          <Image
            fill
            unoptimized
            src={source}
            sizes="64px"
            alt=""
            className="object-contain"
            onError={() => setFailed(true)}
          />
        ) : (
          <FileVideo className="size-5" aria-hidden />
        )}
      </div>
      <div className="min-w-0 space-y-1 break-words">
        <p>{campaignLabel(work, campaign?.id ?? null)}</p>
        <p className="text-sm font-medium">{title}</p>
        <p className="text-muted-foreground">
          {job.revision
            ? "Revision " + job.revision.id.slice(-8)
            : "Cut " + job.id.slice(-8)}{" "}
          · {target} · {campaign?.due ? "Due " + campaign.due : "No due date"}
        </p>
        {href && (
          <Link href={href} className="underline">
            {job.kind !== "video"
              ? "Open source"
              : job.state === "succeeded"
                ? "Review export"
                : job.state === "failed"
                  ? "Inspect failure"
                  : "View job"}
          </Link>
        )}
        <details className="text-muted-foreground break-all">
          <summary className="cursor-pointer">Job details</summary>
          <p>
            {job.kind} · {job.id}
          </p>
          {job.revision && <p>Revision {job.revision.id}</p>}
          <p>{job.createdAt}</p>
        </details>
      </div>
    </div>
  );
}
