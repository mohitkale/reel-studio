"use client";

import { useMemo, useRef, useState } from "react";
import { MapPinned, Route, X } from "lucide-react";
import { SERIES_ASPECTS, type SeriesAspect } from "@/series/aspect";
import { mapStyleSchema, resolveStop, type AtlasMap } from "@/series/atlas";
import { remixGuide, remixMovement } from "@/series/geo-remix";
import type { GeoExample } from "@/series/geo-examples";
import { geoBoard } from "@/series/geo-start";
import { newStarterId } from "@/series/channel-starters";
import { geoChannelBoard, type GeoContinuation } from "@/series/geo-channel";
import { GALLERY_VOICES } from "@/providers/voice/voice-catalog";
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
  remix,
  initialTitle,
  label = "Geo Stories",
  next,
  defaultOpen,
}: {
  remix?: GeoExample;
  initialTitle?: string;
  label?: string;
  next?: GeoContinuation;
  defaultOpen?: boolean;
} = {}) {
  const guide = useMemo(() => (remix ? remixGuide(remix) : undefined), [remix]);
  const profile = next?.profile;
  const defaults = profile?.geo;
  const channelId = useRef(profile?.id);
  const [channel, setChannel] = useState(!!next || !!remix);
  const [name, setName] = useState(profile?.name ?? "");
  const [handle, setHandle] = useState(profile?.handle ?? "");
  const [accent, setAccent] = useState(profile?.accent ?? "#14887f");
  const [voiceId, setVoice] = useState(profile?.cast[0]?.voiceId ?? "af_heart");
  const [labels, setLabels] = useState<"full" | "compact">(
    defaults?.labels ?? "full",
  );
  const [reducedMotion, setReduced] = useState(
    defaults?.reducedMotion ?? false,
  );
  const [updateDefaults, setUpdate] = useState(false);
  const [stops, setStops] = useState<AtlasMap["stops"]>([]);
  const [format, setFormat] = useState<SeriesAspect>(
    defaults?.aspect ?? remix?.aspect ?? "9:16",
  );
  const [style, setStyle] = useState<NonNullable<AtlasMap["style"]>>(
    defaults?.style ?? guide?.style ?? "dark",
  );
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
  const board = useMemo(() => {
    const base = geoBoard(title, format, narration, style, stops);
    if (channel && base) {
      const map = base.scenes[0].staging.map;
      map.labels = labels;
      map.reducedMotion = reducedMotion;
    }
    return base && remix ? remixMovement(base, remix) : base;
  }, [
    remix,
    title,
    format,
    narration,
    style,
    stops,
    channel,
    labels,
    reducedMotion,
  ]);
  function submit() {
    if (!board) return;
    void save(() => {
      if (!channel) return board;
      // One identity per draft, including a retry after a failed save.
      channelId.current ??= newStarterId();
      return geoChannelBoard(
        board,
        {
          id: channelId.current,
          sourceStory: remix?.id,
          name: name.trim(),
          handle: handle.trim(),
          accent,
          voiceId,
          style,
          labels,
          reducedMotion,
          updateDefaults,
        },
        next,
      );
    });
  }

  return (
    <Dialog defaultOpen={defaultOpen}>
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
            {next
              ? next.profile.name +
                " · Episode " +
                (next.continuation.number + 1)
              : remix
                ? "Change subject"
                : "Geo Stories"}
          </DialogTitle>
          <DialogDescription>
            {next
              ? "Start with your channel style. Choose new places and add this episode’s own sources and files in the editor."
              : "Pin a place or trace an illustrated route. The atlas works offline without an API key."}
          </DialogDescription>
        </div>
        <div className="grid min-w-0 items-start gap-5 md:grid-cols-2">
          <fieldset disabled={busy} className="grid min-w-0 gap-3 text-sm">
            {guide && (
              <div
                role="alert"
                className="bg-muted grid gap-1 rounded-xl p-3 text-sm wrap-anywhere"
              >
                <strong>Replace these details from the original</strong>
                <p>{guide.places.join(" · ")}</p>
                {guide.values.length > 0 && <p>{guide.values.join(", ")}</p>}
                <p>Retired citations — {guide.sources.join(", ")}.</p>
                <p>
                  Only the look carries over. Add new stops below, then add this
                  story’s own layers and evidence in Scenes. The route is
                  illustrative.
                </p>
              </div>
            )}
            {!stops.length && !remix && (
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
            <div className="grid min-w-0 grid-cols-1 gap-3 rounded-xl border p-3">
              {!next && !remix && (
                <label className="flex items-center gap-2 font-medium">
                  <input
                    className="accent-primary size-4"
                    type="checkbox"
                    checked={channel}
                    onChange={(e) => setChannel(e.target.checked)}
                  />
                  Start a channel
                </label>
              )}
              {channel && (
                <>
                  <label className="grid gap-1">
                    Channel name
                    <Input
                      value={name}
                      readOnly={!!next}
                      maxLength={48}
                      placeholder="Postcards from the Baltic"
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                  <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-2">
                    <label className="grid min-w-0 gap-1">
                      Handle
                      <Input
                        maxLength={40}
                        value={handle}
                        placeholder="@postcards"
                        onChange={(e) => setHandle(e.target.value)}
                      />
                    </label>
                    <label className="grid gap-1">
                      Accent
                      <Input
                        type="color"
                        className="cursor-pointer p-1"
                        value={accent}
                        onChange={(e) => setAccent(e.target.value)}
                      />
                    </label>
                  </div>
                  <label className="grid min-w-0 grid-cols-1 gap-1">
                    Voice
                    <NativeSelect
                      aria-label="Voice"
                      value={voiceId}
                      onChange={(e) => setVoice(e.target.value)}
                    >
                      {GALLERY_VOICES.filter((v) => v.language !== "hi").map(
                        (v) => (
                          <option key={v.id} value={v.id}>
                            {v.name} · {v.languageLabel}
                          </option>
                        ),
                      )}
                    </NativeSelect>
                    <span className="text-muted-foreground text-xs">
                      Local Kokoro narration
                    </span>
                  </label>
                  <label className="grid gap-1">
                    Map labels
                    <NativeSelect
                      value={labels}
                      onChange={(e) =>
                        setLabels(
                          e.target.value === "full" ? "full" : "compact",
                        )
                      }
                    >
                      <option value="full">Full names</option>
                      <option value="compact">Numbered pins</option>
                    </NativeSelect>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      className="accent-primary size-4"
                      type="checkbox"
                      checked={reducedMotion}
                      onChange={(e) => setReduced(e.target.checked)}
                    />
                    Reduced motion
                  </label>
                  {next && (
                    <label className="flex items-center gap-2 border-t pt-3 font-medium">
                      <input
                        className="accent-primary size-4"
                        type="checkbox"
                        checked={updateDefaults}
                        onChange={(e) => setUpdate(e.target.checked)}
                      />
                      Update channel defaults
                    </label>
                  )}
                  <p
                    className="text-muted-foreground text-xs"
                    aria-live="polite"
                  >
                    {next && !updateDefaults
                      ? "Changes apply to this episode only."
                      : "Future episodes will start with this map style, frame, labels, motion, voice and branding. Each story starts with fresh places and sources."}
                  </p>
                </>
              )}
            </div>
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
              disabled={busy || !board || (channel && !name.trim())}
              onClick={submit}
            >
              {busy ? "Building…" : "Save and preview"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
