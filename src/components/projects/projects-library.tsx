"use client";
import { QueryError } from "@/components/ui/query-error";
import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Plus,
  Clapperboard,
  Trash2,
  FileVideo,
  Archive,
  ArchiveRestore,
} from "lucide-react";
import { toast } from "sonner";

import {
  useProjects,
  useCreateProject,
  useDeleteProject,
  useOrganizeProject,
} from "@/hooks/script";
import {
  LISTING_GRID_6_CARDS,
  type ListingViewMode,
} from "@/lib/listing-layout";
import { cn } from "@/lib/utils";
import { useSeriesEpisodes } from "@/hooks/series-episodes";
import { filterLibrary, libraryItems, type LibraryItem } from "./library-items";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
  type Orientation,
  ORIENTATIONS,
  ORIENTATION_LABELS,
  DEFAULT_ORIENTATION,
} from "@/lib/orientation";
import { DEFAULT_VIDEO_ENGINE } from "@/engines/types";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shell/page-header";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ViewModeToggle } from "@/components/ui/view-mode-toggle";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";

function NewProjectDialog() {
  const router = useRouter();
  const create = useCreateProject();
  const [name, setName] = React.useState("");
  const [orientation, setOrientation] =
    React.useState<Orientation>(DEFAULT_ORIENTATION);
  const videoEngine = DEFAULT_VIDEO_ENGINE;
  const [open, setOpen] = React.useState(false);

  function submit() {
    const trimmed = name.trim();
    if (!trimmed) return;
    create.mutate(
      { name: trimmed, orientation, videoEngine },
      {
        onSuccess: ({ scriptId }) => {
          setOpen(false);
          setName("");

          toast.success("Video created");
          router.push(`/editor/${scriptId}`);
        },
        onError: (e) =>
          toast.error("Could not create video", {
            description: (e as Error).message,
          }),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Plus />
          Blank video
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Blank video</DialogTitle>
          <DialogDescription>
            Name your video and choose its format.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="project-name">Name</Label>
            <Input
              id="project-name"
              value={name}
              autoFocus
              placeholder="e.g. Launch teaser"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="project-orientation">Orientation</Label>
            <NativeSelect
              id="project-orientation"
              value={orientation}
              onChange={(event) =>
                setOrientation(event.target.value as Orientation)
              }
            >
              {ORIENTATIONS.map((value) => (
                <option key={value} value={value}>
                  {ORIENTATION_LABELS[value]}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button onClick={submit} disabled={!name.trim() || create.isPending}>
            {create.isPending ? "Creating..." : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function VideoThumbnail({
  item,
  compact = false,
}: {
  item: LibraryItem;
  compact?: boolean;
}) {
  const [failed, setFailed] = React.useState<string[]>([]);
  const source = [item.thumbnailUrl, item.thumbnailFallbackUrl].find(
    (url) => url && !failed.includes(url),
  );
  const isRender =
    !item.project ||
    (source === item.thumbnailUrl && item.thumbnailFallbackUrl !== undefined);
  return (
    <div
      className={cn(
        "from-primary/15 to-secondary text-primary relative flex items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br",
        compact ? "h-14 w-full shrink-0 sm:w-24" : "aspect-video",
      )}
    >
      {source ? (
        <Image
          key={source}
          fill
          unoptimized
          sizes={
            compact
              ? "96px"
              : "(min-width: 1280px) 16vw, (min-width: 640px) 33vw, 100vw"
          }
          src={source}
          alt=""
          className={isRender ? "bg-muted object-contain" : "object-cover"}
          onError={() => setFailed((urls) => [...urls, source])}
        />
      ) : compact ? (
        <FileVideo className="size-5" aria-hidden />
      ) : (
        <div className="px-4 text-center text-sm font-semibold">
          <span className="mb-2 block text-[10px] font-normal tracking-wider uppercase">
            {!item.project
              ? "Series episode"
              : item.project.openingText
                ? "Opening scene"
                : "Blank video"}
          </span>
          <span className="line-clamp-4">
            {item.project?.openingText || item.name}
          </span>
        </div>
      )}
    </div>
  );
}

function useLibrary() {
  const videos = useProjects();
  const series = useSeriesEpisodes();
  const items = React.useMemo(
    () => libraryItems(videos.data, series.data?.episodes),
    [videos.data, series.data],
  );
  return {
    items,
    loading: videos.isLoading || series.isLoading,
    failed: videos.isError || series.isError,
    notices: (
      <>
        {videos.isError && (
          <QueryError
            title="Could not load videos"
            error={videos.error}
            retry={videos.refetch}
            pending={videos.isFetching}
          />
        )}
        {series.isError && (
          <QueryError
            title="Could not load Series episodes"
            error={series.error}
            retry={series.refetch}
            pending={series.isFetching}
          />
        )}
        {(videos.isLoading || series.isLoading) && (
          <p className="text-muted-foreground text-sm" role="status">
            {videos.isLoading && series.isLoading
              ? "Loading videos and episodes…"
              : videos.isLoading
                ? "Loading videos…"
                : "Loading episodes…"}
          </p>
        )}
      </>
    ),
  };
}

function VideoTitle({ item }: { item: LibraryItem }) {
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <Badge variant="secondary">{item.type}</Badge>
        {item.renderLabel ?? (item.completed ? "Completed" : "Draft")}
      </div>
      <h3 className="line-clamp-2 text-sm leading-tight font-medium wrap-anywhere">
        {item.name}
      </h3>
      {item.group && (
        <p className="text-muted-foreground text-xs wrap-anywhere">
          {item.group.label}
          {item.episodeNumber && ` · Episode ${item.episodeNumber}`}
        </p>
      )}
      <p className="text-muted-foreground text-xs">
        Edited{" "}
        <time dateTime={item.edited}>
          {new Date(item.edited).toLocaleString(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </time>
      </p>
    </div>
  );
}

export function RecentVideos() {
  const { items, notices, loading, failed } = useLibrary();
  const recent = items
    .filter(
      (item) =>
        !item.project?.archivedAt && item.type !== "Voiceover" && item.href,
    )
    .slice(0, 3);
  if (!recent.length && !loading && !failed) return null;
  return (
    <section className="space-y-3" aria-labelledby="recent-videos">
      <h2 id="recent-videos" className="text-lg font-semibold">
        Recent videos
      </h2>
      {notices}
      <div className="grid gap-3 sm:grid-cols-3">
        {recent.map((item) => (
          <Link
            key={item.key}
            href={item.href!}
            className="focus-visible:ring-ring block min-w-0 space-y-2 rounded-lg border p-2 focus-visible:ring-2 focus-visible:outline-none"
          >
            <VideoThumbnail item={item} />
            <VideoTitle item={item} />
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Shared by Library and the Pro home screen. */
export function ProjectsLibrary() {
  const { items, notices, loading, failed } = useLibrary();
  const del = useDeleteProject();
  const organize = useOrganizeProject();
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("active");
  const [group, setGroup] = React.useState("");
  const filtered = filterLibrary(items, search, status, group);
  // A link from a rendered episode can arrive before the list has loaded.
  React.useEffect(() => {
    const target = window.location.hash.slice(1);
    if (target.startsWith("episode-"))
      document.getElementById(target)?.scrollIntoView({ block: "center" });
  }, [items]);
  const groups = new Map<string, string>();
  for (const item of items) {
    if (item.group) groups.set(item.group.value, item.group.label);
  }
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [view, setView] = React.useState<ListingViewMode>("grid");
  const compact = view === "list";
  const deletingProject = items.find(
    (item) => item.project?.id === deletingId,
  )?.project;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Your videos"
        description="Find videos and Series episodes, or start a blank video."
        actions={
          <>
            <NewProjectDialog />
            <ViewModeToggle value={view} onChange={setView} label="Videos" />
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Input
          aria-label="Search videos"
          placeholder="Search videos and episodes…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <NativeSelect
          aria-label="Video status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="active">Active videos</option>
          <option value="draft">Drafts</option>
          <option value="completed">Completed</option>
          <option value="ready">With narration</option>
          <option value="archived">Archived</option>
        </NativeSelect>
        <NativeSelect
          aria-label="Video group or channel"
          value={group}
          onChange={(event) => setGroup(event.target.value)}
        >
          <option value="">All groups and channels</option>
          {[...groups].map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </div>
      {notices}
      {!filtered.length && loading ? (
        <Skeleton className="h-36" />
      ) : !filtered.length && failed ? null : !filtered.length ? (
        <EmptyState
          icon={Clapperboard}
          title={items.length ? "No matching videos" : "No videos yet"}
          description={
            items.length
              ? "Try another title or change the filters."
              : "Start a video or episode on the Create screen."
          }
        />
      ) : (
        <div className={compact ? "space-y-2" : LISTING_GRID_6_CARDS}>
          {filtered.map((item) => {
            const p = item.project;
            return (
              <Card
                key={item.key}
                id={p ? undefined : item.key.replace("episode:", "episode-")}
                className="target:ring-primary flex min-w-0 flex-col overflow-hidden target:ring-2"
              >
                <CardContent
                  className={cn(
                    "flex flex-1 flex-col gap-3",
                    compact ? "p-3 sm:flex-row sm:items-center" : "p-4",
                  )}
                >
                  <VideoThumbnail item={item} compact={compact} />
                  <div className="min-w-0 flex-1 space-y-2">
                    <VideoTitle item={item} />
                    <p className="text-muted-foreground text-xs">
                      {item.scenes} scene{item.scenes === 1 ? "" : "s"}
                      {p &&
                        ` · ${p.scriptCount} script${p.scriptCount === 1 ? "" : "s"}`}
                    </p>
                    {p && !compact && (
                      <Input
                        key={p.series}
                        aria-label={`Video group for ${p.name}`}
                        placeholder="Add to group…"
                        defaultValue={p.series ?? ""}
                        maxLength={80}
                        onBlur={(event) => {
                          if (event.target.value.trim() !== (p.series ?? ""))
                            organize.mutate(
                              { id: p.id, series: event.target.value.trim() },
                              {
                                onError: (error) => toast.error(error.message),
                              },
                            );
                        }}
                        className="h-8 text-xs"
                      />
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {item.downloadUrl && (
                      <Button asChild variant="outline" size="sm">
                        <a href={item.downloadUrl} download aria-label={`Download MP4 for ${item.name}`}>
                          {item.renderLabel ? "Download previous MP4" : "Download MP4"}
                        </a>
                      </Button>
                    )}
                    {item.href ? (
                      <Button asChild size="sm" className="flex-1">
                        <Link
                          href={item.href}
                          aria-label={`Open ${item.type.toLowerCase()} ${item.name}`}
                        >
                          {p ? "Open" : "Open episode"}
                        </Link>
                      </Button>
                    ) : (
                      <Button disabled size="sm">
                        Open
                      </Button>
                    )}
                    {p && (
                      <>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={
                            p.archivedAt
                              ? `Restore ${p.name}`
                              : `Archive ${p.name}`
                          }
                          disabled={organize.isPending}
                          onClick={() =>
                            organize.mutate(
                              { id: p.id, archived: !p.archivedAt },
                              {
                                onError: (error) => toast.error(error.message),
                              },
                            )
                          }
                        >
                          {p.archivedAt ? (
                            <ArchiveRestore className="size-4" />
                          ) : (
                            <Archive className="size-4" />
                          )}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          aria-label={`Delete ${p.name}`}
                          onClick={() => setDeletingId(p.id)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!deletingId}
        onOpenChange={(open) => {
          if (!open) setDeletingId(null);
        }}
        title="Delete video?"
        description={`Delete "${deletingProject?.name}"? This will permanently remove the video, all its scenes, scripts, and recordings.`}
        confirmLabel="Delete video"
        onConfirm={() => {
          if (!deletingId) return;
          del.mutate(deletingId, {
            onSuccess: () => {
              toast.info("Video deleted");
              setDeletingId(null);
            },
          });
        }}
        isPending={del.isPending}
      />
    </div>
  );
}
