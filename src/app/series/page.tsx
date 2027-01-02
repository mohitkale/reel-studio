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
  useSeriesEpisode,
  useSeriesEpisodes,
  useStartSeriesPlan,
} from "@/hooks/series-episodes";
import { PacePicker } from "@/components/series/script-start";
import type { ReelPace } from "@/series/reel-pace";
import { parseSeriesOutline } from "@/series/outline";
import { Input } from "@/components/ui/input";
import { outlineShows, type Continuity } from "@/series/outline-source";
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
import { CreatorReels } from "@/components/series/creator-reels";
import { StartBox } from "@/components/series/start-box";
import { BatchDialog } from "@/components/series/batch-dialog";

function NewEpisodeDialog() {
  const router = useRouter();
  const { data } = useSeriesEpisodes();
  const create = useCreateSeriesEpisode();
  const plan = useStartSeriesPlan();
  const [open, setOpen] = React.useState(false);
  const [showId, chooseShow] = React.useState("");
  const [previous, choosePrevious] = React.useState("");
  const [source, setSource] = React.useState("outline");
  const shows = outlineShows(data?.episodes ?? []);
  const sample = showId === "examples";
  const selected = sample ? undefined : shows.find((s) => s.id === showId) ?? (!showId ? shows[0] : undefined);
  const choices = sample ? data?.examples.filter((e) => /^glimpse-s\d+e\d+$/.test(e.id)) ?? []
    : selected?.episodes ?? [];
  const continues = choices.find((e) => e.id === previous)?.id ??
    (!previous && selected && selected.id !== "other" ? selected.episodes[0]?.id : "") ?? "";
  const saved = selected?.episodes.find((e) => e.id === continues);
  const detail = useSeriesEpisode(open && source === "outline" && saved ? saved.id : "");
  const preview = sample ? data?.examples.find((e) => e.id === continues)?.outlinePreview
    : detail.data?.outlinePreview;
  const [edited, setEdited] = React.useState<{ id: string; story: Continuity }>();
  const story = edited?.id === continues ? edited.story : preview?.continuity;
  const revise = (changes: Partial<Continuity>) => {
    if (story) setEdited({ id: continues, story: { ...story, ...changes } });
  };
  const image = saved?.coverUrl ?? saved?.latestThumbnailUrl;
  const [text, setText] = React.useState("");
  const [pace, setPace] = React.useState<ReelPace>("auto");
  const [duration, setDuration] = React.useState("");
  const detected = parseSeriesOutline(text).seconds;
  const invalidDuration = !!duration && (!Number.isInteger(Number(duration)) || Number(duration) < 1 || Number(duration) > 43200);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const examples = data?.examples ?? [];

  function submit() {
    if (source === "outline") {
      if (!continues || !preview || invalidDuration) return;
      plan.mutate(
        { outline: text, from: continues, continuity: story, ...(pace !== "auto" ? { pace } : {}), ...(duration ? { seconds: Number(duration) } : {}) },
        {
          onSuccess: ({ episode }) => {
            setOpen(false);
            setText("");
            setEdited(undefined);
            setDuration("");
            setPace("auto");
            toast.success("Planned from the outline", {
              description: "Write your script in Plan or copy the prompt.",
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
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New series episode</DialogTitle>
          <DialogDescription>
            Continue a saved show from an outline, bring your own script or explore an example.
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
              An outline (write it yourself or use a chat assistant)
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
            <div className="grid gap-2 sm:grid-cols-2">
              <label>Show
                <NativeSelect value={sample ? "examples" : selected?.id ?? ""}
                  onChange={(e) => { chooseShow(e.target.value); choosePrevious(""); }}>
                  {!selected && !sample && <option value="">Choose a show</option>}
                  {shows.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  <option value="examples">Bundled Glimpse examples</option>
                </NativeSelect>
              </label>
              <label>Continues from
                <NativeSelect id="series-continues" value={continues} onChange={(e) => choosePrevious(e.target.value)}>
                  <option value="">Choose an episode</option>
                  {choices.map((e, i) => <option key={e.id} value={e.id}>
                    {sample ? "Example · " : !i && selected?.id !== "other" ? "Latest · " : ""}{e.name}
                  </option>)}
                </NativeSelect>
              </label>
            </div>
            {preview ? <div className="bg-muted flex gap-3 rounded-lg p-3 text-sm">
              {image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image} className="h-20 w-24 rounded object-contain" alt="" />
              )}
              <div className="min-w-0 break-words">
                <strong>{preview.mark}</strong>
                <p>Voice · {preview.voice}</p>
                {preview.cast && <p>Cast · {preview.cast}</p>}
                <p>{preview.style}{preview.end && " · End card"}</p>
                {story && <fieldset className="mt-3 grid gap-2">
                  <legend className="font-medium">Review what carries forward</legend>
                  <p>These notes are for the new plan. The original stays unchanged.</p>
                  <label>Viewer question
                    <Textarea value={story.question} maxLength={2400} rows={2}
                      onChange={(e) => revise({ question: e.target.value })} />
                  </label>
                  <label>Closing hook or cliffhanger
                    <Textarea value={story.cliffhanger} maxLength={4800} rows={3}
                      onChange={(e) => revise({ cliffhanger: e.target.value })} />
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {story.counters.map((counter, i) => (
                      <label key={i}>Starting {counter.label}
                        <Input maxLength={120} value={counter.value} onChange={(e) => {
                          const raw = e.target.value;
                          const value = Number.isFinite(Number(raw)) && String(Number(raw)) === raw ? Number(raw) : raw;
                          revise({ counters: story.counters.map((c, j) => i === j ? { ...c, value } : c) });
                        }} />
                      </label>
                    ))}
                  </div>
                  {edited?.id === continues && <Button variant="outline" size="sm" onClick={() => setEdited(undefined)}>Restore previous details</Button>}
                </fieldset>}
              </div>
            </div> : <p role="status" className="text-sm">
              {detail.error ? "Could not load this episode. Choose another source." :
                continues ? "Loading previous episode…" : "Choose a saved episode or explicitly select a bundled example."}
            </p>}
            <div className="grid gap-2">
              <Label htmlFor="outline-duration">Target seconds (optional)</Label>
              <Input id="outline-duration" type="number" min={1} max={43200}
                value={duration} onChange={(e) => setDuration(e.target.value)}
                placeholder={detected ? String(detected) : "Automatic"} aria-invalid={invalidDuration} />
              <p className="text-muted-foreground text-xs" role="status">
                {invalidDuration ? "Enter 1 to 43200 whole seconds." : duration ? "Overrides the outline length." :
                  detected ? `Detected ${detected} seconds in the outline.` : "Use the previous target or series default."}
              </p>
              <PacePicker pace={pace} change={setPace} />
              <Label htmlFor="series-outline">Outline</Label>
              <Textarea
                id="series-outline"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={"# Who is real?\nCovers: how the team checks new accounts\nCliffhanger: a familiar face returns."}
                className="h-48 text-sm"
              />
              <p className="text-muted-foreground text-xs">
                A title line, then what it covers, the viewer&apos;s question,
                the cliffhanger and any real facts with sources. Free text works
                too.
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
                (source === "outline" && (!continues || !preview || invalidDuration)) ||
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
      <CreatorReels />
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
                    aria-label={`Open ${e.name}`}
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
                    {!!e.outline?.number && (
                      <p className="text-muted-foreground text-xs">{e.outline.name} · S{e.outline.season} · E{String(e.outline.number).padStart(2, "0")}</p>
                    )}
                    {e.promoCalendar && <Link className="text-sm underline" href={"/series/" + e.id + "?campaign=1"}>
                      Resume campaign · {e.promoCalendar.start}
                    </Link>}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {e.valid ? (
                        <Badge variant="secondary" className="text-[10px]">
                          {e.planStatus ?? "Ready"}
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
