"use client";
import {
  CreatorStarts,
  Channels,
  manualSuggestion,
} from "@/components/series/creator-starts";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clapperboard, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import {
  useCreateSeriesEpisode,
  useDeleteSeriesEpisode,
  useSeriesEpisodes,
  useStartSeriesPlan,
} from "@/hooks/series-episodes";
import { LISTING_GRID_6_CARDS } from "@/lib/listing-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { PageHeader } from "@/components/shell/page-header";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatSeconds } from "@/components/series/format";
import { FormatGalleryDialog } from "@/components/series/format-gallery";
import { GeoGallery } from "@/components/series/geo-gallery";
import { CompilePanel } from "@/components/series/compile-panel";
import { StartBox } from "@/components/series/start-box";
import { BatchDialog } from "@/components/series/batch-dialog";

function NewEpisodeDialog() {
  const router = useRouter();
  const { data } = useSeriesEpisodes();
  const create = useCreateSeriesEpisode();
  const plan = useStartSeriesPlan();
  const [open, setOpen] = React.useState(false);
  const [continues, setContinues] = React.useState("glimpse-s1e03");
  const [source, setSource] = React.useState<"paste" | string>("paste");
  const [text, setText] = React.useState("");
  const fileRef = React.useRef<HTMLInputElement>(null);
  const examples = data?.examples ?? [];

  function submit() {
    if (source === "outline") {
      plan.mutate(
        { outline: text, from: continues },
        {
          onSuccess: ({ episode }) => {
            setOpen(false);
            setText("");
            toast.success("Planned from the outline", {
              description: "Copy the script prompt on the Plan tab.",
            });
            router.push(`/series/${episode.id}`);
          },
          onError: (e) =>
            toast.error("Could not plan the episode", {
              description: (e as Error).message,
            }),
        },
      );
      return;
    }
    let body: { episode?: unknown; example?: string };
    if (source === "paste") {
      try {
        body = { episode: JSON.parse(text) };
      } catch (e) {
        toast.error("That is not valid JSON", {
          description: (e as Error).message,
        });
        return;
      }
    } else body = { example: source };
    create.mutate(body, {
      onSuccess: (episode) => {
        setOpen(false);
        setText("");
        if (!episode.ok)
          toast.warning("Saved, with issues to fix before it can render", {
            description: `${episode.issues.length} issue(s); they are listed in the editor.`,
          });
        else toast.success("Episode saved");
        router.push(`/series/${episode.id}`);
      },
      onError: (e) =>
        toast.error("Could not save the episode", {
          description: (e as Error).message,
        }),
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus />
          New episode
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>New series episode</DialogTitle>
          <DialogDescription>
            An episode is one JSON file: scenes, narration, visuals, music and
            sound effects. Write it from an outline with any chat assistant,
            paste or upload yours, or start from an example.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="series-source">Start from</Label>
          <NativeSelect
            id="series-source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          >
            <option value="compact">Compact storyboard JSON</option>
            <option value="outline">
              An outline (written with a chat assistant)
            </option>
            <option value="paste">My own JSON (paste or upload)</option>
            {examples.map((ex) => (
              <option key={ex.id} value={ex.id}>
                Example: {ex.name} ({ex.scenes} scenes)
              </option>
            ))}
          </NativeSelect>
        </div>
        {source === "compact" && <CompilePanel />}
        {source === "outline" && (
          <div className="grid gap-3">
            <div className="grid gap-2">
              <Label htmlFor="series-outline">Outline</Label>
              <Textarea
                id="series-outline"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  "# S1E03 · The Engine Room · 5:30\nCovers: what happens in one tap, APIs (a waiter), caches (the fridge)...\nYour call: ship small every day, or one big release a month?\nCliffhanger: 10,000 sign-ups overnight, 9,000 are bots."
                }
                className="h-48 text-sm"
              />
              <p className="text-muted-foreground text-xs">
                A title line, then what it covers, the viewer&apos;s question,
                the cliffhanger and any real facts with sources. Free text works
                too.
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="series-continues">Continues from</Label>
              <NativeSelect
                id="series-continues"
                value={continues}
                onChange={(e) => setContinues(e.target.value)}
              >
                {(data?.episodes ?? [])
                  .filter((e) => e.valid)
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                {examples
                  .filter((ex) => /^glimpse-s\d+e\d+$/.test(ex.id))
                  .map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      Example: {ex.name}
                    </option>
                  ))}
              </NativeSelect>
              <p className="text-muted-foreground text-xs">
                Its voice, counters, end card and style carry on.
              </p>
            </div>
          </div>
        )}
        {source === "paste" && (
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="series-json">Episode JSON</Label>
              <Button
                size="sm"
                variant="outline"
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="size-3.5" />
                Upload .json
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) setText(await file.text());
                }}
              />
            </div>
            <Textarea
              id="series-json"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder='{ "version": 1, "kind": "series-episode", "series": "glimpse", ... }'
              className="h-64 font-mono text-xs"
              spellCheck={false}
            />
          </div>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          {source !== "compact" && (
            <Button
              onClick={submit}
              disabled={
                create.isPending ||
                plan.isPending ||
                ((source === "paste" || source === "outline") && !text.trim())
              }
            >
              {create.isPending || plan.isPending
                ? "Saving…"
                : source === "outline"
                  ? "Plan episode"
                  : "Create"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function SeriesPage() {
  const { data, isLoading, isError, error, refetch, isFetching } =
    useSeriesEpisodes();
  const del = useDeleteSeriesEpisode();
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const episodes = data?.episodes;
  const deleting = episodes?.find((e) => e.id === deletingId);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Series"
        description="Write your script or remix a format. Voices, scenes, captions and music are produced on this computer."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <FormatGalleryDialog />
            <BatchDialog />
            <NewEpisodeDialog />
          </div>
        }
      />
      <div className="flex flex-wrap gap-2">
        <CreatorStarts />
      </div>
      <Channels episodes={episodes ?? []} />
      <StartBox suggestion={manualSuggestion} />
      <GeoGallery />
      {isError && (
        <QueryError
          title="Could not load series episodes"
          error={error}
          retry={refetch}
          pending={isFetching}
        />
      )}
      {isError && !episodes ? null : isLoading ? (
        <div className={LISTING_GRID_6_CARDS}>
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-56 w-full rounded-xl" />
          ))}
        </div>
      ) : !episodes?.length ? (
        <EmptyState
          icon={Clapperboard}
          title="No series episodes yet"
          description="Start from a format (an example in one click, or plan a new one), or create one from your episode JSON."
        />
      ) : (
        <div className={LISTING_GRID_6_CARDS}>
          {episodes.map((e) => {
            const image = e.coverUrl ?? e.latestThumbnailUrl;
            return (
              <Card key={e.id} className="flex flex-col">
                <CardContent className="flex flex-1 flex-col gap-3 p-4">
                  <Link
                    href={`/series/${e.id}`}
                    className="from-primary/15 to-secondary text-primary flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br"
                  >
                    {image ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={image}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Clapperboard className="size-7" />
                    )}
                  </Link>
                  <div className="flex-1">
                    <h3 className="line-clamp-2 text-sm leading-tight font-medium">
                      {e.name}
                    </h3>
                    {e.promoCalendar && <Link className="text-sm underline" href={"/series/" + e.id + "?campaign=1"}>
                      Resume campaign · {e.promoCalendar.start}
                    </Link>}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {e.valid ? (
                        <Badge variant="secondary" className="text-[10px]">
                          Ready
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="text-[10px]">
                          Needs fixes
                        </Badge>
                      )}
                      {e.latestVideoUrl && (
                        <Badge variant="outline" className="text-[10px]">
                          Rendered
                        </Badge>
                      )}
                      <span className="text-muted-foreground text-[10px]">
                        {e.scenes} scenes
                        {e.estimatedSeconds
                          ? ` · about ${formatSeconds(e.estimatedSeconds)}`
                          : ""}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button asChild size="sm" className="flex-1">
                      <Link href={`/series/${e.id}`}>Open</Link>
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      aria-label={`Delete ${e.name}`}
                      onClick={() => setDeletingId(e.id)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <ConfirmDialog
        open={deletingId !== null}
        onOpenChange={(open) => !open && setDeletingId(null)}
        title="Delete this episode?"
        description={
          deleting
            ? `"${deleting.name}", its cover and all its rendered videos are deleted.`
            : undefined
        }
        confirmLabel="Delete"
        destructive
        isPending={del.isPending}
        onConfirm={() =>
          deletingId &&
          del.mutate(deletingId, {
            onSuccess: () => {
              setDeletingId(null);
              toast.success("Episode deleted");
            },
            onError: (e) =>
              toast.error("Could not delete", {
                description: (e as Error).message,
              }),
          })
        }
      />
    </div>
  );
}
