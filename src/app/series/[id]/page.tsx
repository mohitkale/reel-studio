"use client";

import { use } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { showSummary } from "@/series/continue-channels";
import { useSeriesEpisode } from "@/hooks/series-episodes";
import { CampaignBoard } from "@/components/series/campaign-board";
import { EpisodeWorkspace } from "@/components/series/episode-workspace";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function SeriesEpisodePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const query = useSearchParams();
  const { data: episode, isLoading, error } = useSeriesEpisode(id);

  if (isLoading)
    return (
      <div className="flex w-full flex-col gap-4">
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  if (error || !episode)
    return (
      <EmptyState
        title="Episode not found"
        description="It may have been deleted."
        action={
          <Button asChild variant="secondary">
            <Link href="/series">
              <ArrowLeft className="size-4" />
              Back to series
            </Link>
          </Button>
        }
      />
    );
  // A new key per episode resets the editor's unsaved draft when switching episodes.
  const channel = showSummary(episode.json);
  return (
    <>
      <nav
        aria-label="Episode location"
        className="mb-3 flex flex-wrap items-center gap-3 text-sm"
      >
        <Link href="/library" className="underline">
          Video library
        </Link>
        <Link href="/series" className="underline">
          Series
        </Link>
        {channel && (
          <Link className="underline" href={"/series#channel-" + channel.id}>
            {channel.name}
          </Link>
        )}
      </nav>
      {query.get("campaign") === "1" && (
        <CampaignBoard key={id} id={id} updated={episode.updatedAt} />
      )}
      <EpisodeWorkspace
        key={episode.id}
        episode={episode}
        startPreview={query.get("preview") === "1"}
        startNext={query.get("next") === "1"}
      />
    </>
  );
}
