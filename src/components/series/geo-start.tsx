"use client";

import { useMemo, useState } from "react";
import { MapPinned, Route, X } from "lucide-react";
import { SERIES_ASPECTS, type SeriesAspect } from "@/series/aspect";
import { mapStyleSchema, resolveStop, type AtlasMap } from "@/series/atlas";
import { geoBoard } from "@/series/geo-start";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { GeoPlace } from "./geo-place";
import { GeoPreview } from "./geo-preview";
import { useSaveStoryboard } from "./guided-start";

export function GeoStart({
  initialTitle,
  label = "Geo Stories",
}: { initialTitle?: string; label?: string } = {}) {
  const [stops, setStops] = useState<AtlasMap["stops"]>([]);
  const [format, setFormat] = useState<SeriesAspect>("9:16");
  const [style, setStyle] = useState<AtlasMap["style"]>("dark");
  const [heading, setHeading] = useState(initialTitle?.slice(0, 60));
  const [script, setScript] = useState<string>();
  const { save, busy, error } = useSaveStoryboard();

  const names = stops.map((s) => resolveStop(s).label);
  const start = names[0],
    end = names.at(-1);
  const pair = names.length > 1;
  const title =
    heading ??
    (start ? (pair ? start + " to " + end : start) : "").slice(0, 60);
  const narration =
    script ??
    (start
      ? pair
        ? "Follow the line from " + start + " to " + end + "."
        : "Our journey begins in " + start + "."
      : "");
  const board = useMemo(
    () => geoBoard(title, format, narration, style, stops),
    [title, format, narration, style, stops],
  );

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <MapPinned className="text-primary" aria-hidden />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-w-4xl gap-4 p-4 sm:p-6"
        onEscapeKeyDown={(e) => {
          if (document.activeElement?.getAttribute("aria-expanded") === "true")
            e.preventDefault();
        }}
      >
        <div className="min-w-0 space-y-1 pr-6">
          <DialogTitle className="flex items-center gap-2">
            <MapPinned className="text-primary size-5" aria-hidden />
            Geo Stories
          </DialogTitle>
          <DialogDescription>
            Pin a place or trace an illustrated route. The atlas works offline
            without an API key.
          </DialogDescription>
        </div>
        <div className="grid min-w-0 items-start gap-5 md:grid-cols-2">
          <fieldset disabled={busy} className="grid min-w-0 gap-3 text-sm">
            {!stops.length && (
              <div className="border-primary/20 bg-primary/5 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
                <span className="flex items-center gap-2 font-medium">
                  <Route aria-hidden className="text-primary size-4" /> Helsinki
                  → Tallinn
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setStops([
                      { place: "Helsinki", region: "FIN" },
                      { place: "Tallinn", region: "EST" },
                    ]);
                    setHeading(heading || "A paper boat on the Baltic");
                    setScript(
                      script ||
                        "Fold a map into a paper boat. Let it drift out of Helsinki at first light and follow it across the water to Tallinn.",
                    );
                  }}
                >
                  Load example
                </Button>
              </div>
            )}
            {stops.length < 8 && (
              <GeoPlace onAdd={(stop) => setStops([...stops, stop])} />
            )}
            {stops.length > 0 && (
              <div className="space-y-1">
                <p className="text-muted-foreground text-xs" role="status">
                  Route · {stops.length} of 8 places
                </p>
                <ol className="flex flex-wrap gap-1.5">
                  {stops.map((s, i) => (
                    <li
                      key={i}
                      className="bg-muted flex max-w-full items-center gap-1.5 rounded-lg pl-2 text-xs"
                    >
                      <span className="text-primary font-semibold">
                        {i + 1}
                      </span>
                      <span className="wrap-anywhere">
                        {names[i]}
                        {"region" in s && s.region ? " · " + s.region : ""}
                      </span>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        aria-label={"Remove " + names[i]}
                        onClick={() =>
                          setStops(stops.filter((_, k) => k !== i))
                        }
                      >
                        <X aria-hidden />
                      </Button>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <label className="grid gap-1 font-medium">
              Episode title
              <Input
                value={title}
                maxLength={60}
                placeholder="Name your journey"
                onChange={(e) => setHeading(e.target.value)}
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="grid gap-1 font-medium">
                Map style
                <NativeSelect
                  value={style}
                  onChange={(e) =>
                    setStyle(mapStyleSchema.parse(e.target.value))
                  }
                >
                  {mapStyleSchema.options.map((s) => (
                    <option key={s} value={s}>
                      {s[0].toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className="grid gap-1 font-medium">
                Frame
                <NativeSelect
                  value={format}
                  onChange={(e) => setFormat(e.target.value as SeriesAspect)}
                >
                  {SERIES_ASPECTS.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </NativeSelect>
              </label>
            </div>
            <label className="grid gap-1 font-medium">
              Narration
              <Textarea
                rows={4}
                maxLength={400}
                value={narration}
                onChange={(e) => setScript(e.target.value)}
                placeholder="What happens along the way?"
              />
            </label>
          </fieldset>
          <div className="bg-muted/35 grid min-w-0 gap-3 rounded-xl border p-3 md:sticky md:top-0">
            <GeoPreview storyboard={board} />
            {error && (
              <p
                role="alert"
                className="text-destructive text-sm wrap-anywhere"
              >
                {error}
              </p>
            )}
            <Button
              type="button"
              disabled={busy || !board}
              onClick={() => board && void save(() => board)}
            >
              {busy ? "Building…" : "Save and preview"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
