"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LayoutGrid, Sparkles } from "lucide-react";
import { toast } from "sonner";

import {
  useCreateSeriesEpisode,
  useSeriesFormats,
  useStartSeriesPlan,
} from "@/hooks/series-episodes";
import type { SeriesFormatView } from "@/library/series-formats";
import { formatOutline, type SeriesFormatField } from "@/series/catalog";
import { WatchGeoExample } from "./geo-gallery";
import { SERIES_ASPECTS } from "@/series/aspect";
import { NativeSelect } from "@/components/ui/native-select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { QueryError } from "@/components/ui/query-error";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Values = Partial<Record<SeriesFormatField["key"], string>>;

/** One format: its thumbnail, what it is, its examples, and the two ways to start. */
function FormatCard({
  format,
  onDone,
}: {
  format: SeriesFormatView;
  onDone: (id: string) => void;
}) {
  const create = useCreateSeriesEpisode();
  const plan = useStartSeriesPlan();
  const [example, setExample] = React.useState(format.examples[0]!.id);
  const [planning, setPlanning] = React.useState(false);
  const [values, setValues] = React.useState<Values>({});
  const chosen =
    format.examples.find((e) => e.id === example) ?? format.examples[0]!;
  const busy = create.isPending || plan.isPending;

  const startFromExample = () =>
    create.mutate(
      { example: chosen.id },
      {
        onSuccess: (episode) => {
          toast.success(`Started from "${chosen.name}"`, {
            description:
              format.id === "cinematic-edits"
                ? "Adjust the tempo, camera and palette in Scenes."
                : "Change the words, visuals and voice in the editor.",
          });
          onDone(episode.id);
        },
        onError: (e) =>
          toast.error("Could not start from the example", {
            description: (e as Error).message,
          }),
      },
    );

  const planNew = () =>
    plan.mutate(
      {
        outline: formatOutline(format, values),
        from: chosen.id,
        ...(values.title?.trim() ? { name: values.title.trim() } : {}),
      },
      {
        onSuccess: ({ episode }) => {
          toast.success("Planned from the format", {
            description:
              "Copy the script prompt on the Plan tab into any chat assistant, or let an MCP agent use the format's prompt.",
          });
          onDone(episode.id);
        },
        onError: (e) =>
          toast.error("Could not plan the episode", {
            description: (e as Error).message,
          }),
      },
    );

  return (
    <div
      className="bg-card flex flex-col gap-3 rounded-xl border p-3"
      data-format={format.id}
    >
      <div className="bg-muted aspect-video overflow-hidden rounded-lg">
        {chosen.thumbUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={chosen.thumbUrl}
            alt={`A frame of ${chosen.name}`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="text-muted-foreground flex h-full items-center justify-center">
            <LayoutGrid className="size-7" />
          </div>
        )}
      </div>
      <div className="grid gap-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <h3 className="text-sm font-semibold">{format.name}</h3>
          {format.aspects.map((a) => (
            <Badge key={a} variant="outline" className="text-[10px]">
              {a}
            </Badge>
          ))}
          <span className="text-muted-foreground text-[10px]">
            about{" "}
            {format.minutes < 1
              ? `${Math.round(format.minutes * 60)} s`
              : `${format.minutes} min`}
          </span>
        </div>
        <p className="text-muted-foreground text-xs leading-snug">
          {format.description}
        </p>
      </div>
      {format.gallery && (
        <details>
          <summary>Reproducible stories</summary>
          {/* eslint-disable-next-line @next/next/no-img-element -- local gallery contact sheet */}
          <img
            loading="lazy"
            alt={"Sample frames from three " + format.name + " stories"}
            src={format.gallery.sheet}
          />
          <ul>
            {format.gallery.stories.map((title, index) => (
              <li key={title}>
                <a
                  className="underline"
                  href={
                    "/api/series-formats?format=" +
                    encodeURIComponent(format.id) +
                    "&gallery=" +
                    index
                  }
                  download={format.id + "-" + index + ".json"}
                >
                  {title} · JSON
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
      {format.examples.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="radiogroup">
          {format.examples.map((e) => (
            <button
              key={e.id}
              type="button"
              role="radio"
              aria-checked={e.id === chosen.id}
              onClick={() => setExample(e.id)}
              className={`rounded-md border px-2 py-0.5 text-[11px] ${e.id === chosen.id ? "border-primary bg-primary/10" : "text-muted-foreground"}`}
            >
              {e.name.replace(/^[^·]+·\s*/, "")}
            </button>
          ))}
        </div>
      )}
      {planning && (
        <div className="grid gap-2">
          {format.fields.map((f) => (
            <div key={f.key} className="grid gap-1">
              <Label htmlFor={`${format.id}-${f.key}`} className="text-xs">
                {f.label}
                {f.required ? "" : " (optional)"}
              </Label>
              {f.kind === "textarea" ? (
                <Textarea
                  id={`${format.id}-${f.key}`}
                  value={values[f.key] ?? ""}
                  placeholder={f.placeholder}
                  className="h-20 text-xs"
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [f.key]: e.target.value }))
                  }
                />
              ) : (
                <Input
                  id={`${format.id}-${f.key}`}
                  value={values[f.key] ?? ""}
                  placeholder={f.placeholder}
                  className="h-8 text-xs"
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [f.key]: e.target.value }))
                  }
                />
              )}
              {f.help && (
                <p className="text-muted-foreground text-[10px]">{f.help}</p>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-1.5">
        <Button size="sm" onClick={startFromExample} disabled={busy}>
          {create.isPending ? "Starting…" : "Use this example"}
        </Button>
        <WatchGeoExample id={chosen.id} />
        {format.fields.length > 0 &&
          (planning ? (
            <Button
              size="sm"
              variant="outline"
              onClick={planNew}
              disabled={
                busy ||
                format.fields.some((f) => f.required && !values[f.key]?.trim())
              }
            >
              <Sparkles className="size-3.5" />
              {plan.isPending ? "Planning…" : "Plan it"}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setPlanning(true)}
              disabled={busy}
            >
              New one like this…
            </Button>
          ))}
        <span className="text-muted-foreground ml-auto font-mono text-[10px]">
          MCP: {format.prompt}
        </span>
      </div>
    </div>
  );
}

/** New → From a format: a gallery of what the series engine makes. */
export function FormatGalleryDialog() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [topic, setTopic] = React.useState("");
  const [aspect, setAspect] = React.useState("");
  const [asset, setAsset] = React.useState("");
  const search = useDebouncedValue(topic, 250);
  const params = new URLSearchParams();
  if (search.trim()) params.set("topic", search.trim());
  if (aspect) params.set("aspect", aspect);
  if (asset) params.set("assets", asset);
  const { data, isLoading, isError, error, refetch, isFetching } =
    useSeriesFormats(params.toString());
  const done = (id: string) => {
    setOpen(false);
    router.push(`/series/${id}`);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <LayoutGrid />
          From a format
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Start from a format</DialogTitle>
          <DialogDescription>
            Pick what to make. Start from its example in one click and change
            it, or describe a new one and plan it with any chat assistant (no AI
            runs here).
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          <Input
            aria-label="Story topic"
            placeholder="Story topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
          <NativeSelect
            aria-label="Filter by frame"
            value={aspect}
            onChange={(e) => setAspect(e.target.value)}
          >
            <option value="">All frames</option>
            {SERIES_ASPECTS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Available local asset"
            value={asset}
            onChange={(e) => setAsset(e.target.value)}
          >
            <option value="">Bundled assets</option>
            {["cast", "image", "video", "table"].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </NativeSelect>
        </div>
        {data?.length === 0 && <p>No formats match these filters.</p>}
        {isError && (
          <QueryError
            title="Could not load the formats"
            error={error}
            retry={refetch}
            pending={isFetching}
          />
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {isLoading
            ? Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-72 w-full rounded-xl" />
              ))
            : data?.map((f) => (
                <div key={f.id}>
                  <FormatCard format={f} onDone={done} />
                  {params.size > 0 && (
                    <p className="text-muted-foreground text-xs">
                      {f.reasons?.join(" ")}
                    </p>
                  )}
                </div>
              ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
