"use client";

import * as React from "react";
import { Download, Info, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";

import { useExportSeriesRender } from "@/hooks/series-episodes";
import type { SeriesRenderView } from "@/library/series-episodes";
import { SERIES_FRAMES, type SeriesAspect } from "@/series/aspect";
import type { SeriesQuality } from "@/hooks/series-episodes";
import { formatSeconds } from "./format";
import {
  SERIES_PLATFORMS,
  SERIES_PLATFORM_PRESETS,
  seriesPlatformFit,
  type SeriesPlatform,
} from "@/series/platforms";
import { HintTooltip } from "@/components/ui/hint-tooltip";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

/** Prefer the first destination that needs no reframing or shortening. */
export function ExportSummary({
  original,
  cut,
  platform,
  quality,
  seconds,
  onRecommend,
}: {
  original: SeriesAspect;
  cut: SeriesAspect | "";
  platform: SeriesPlatform | "";
  quality: SeriesQuality;
  seconds?: number;
  onRecommend: (destination: SeriesPlatform | "") => void;
}) {
  const recommended = SERIES_PLATFORMS.find(
    (p) =>
      SERIES_PLATFORM_PRESETS[p].aspect === original &&
      seriesPlatformFit(p, { aspect: original, seconds }).ok,
  );
  const preset = platform ? SERIES_PLATFORM_PRESETS[platform] : null;
  const aspect = preset?.aspect ?? (cut || original);
  const frame = SERIES_FRAMES[aspect];
  const scale = quality === "check" ? 1 / 3 : quality === "preview" ? 2 / 3 : 1;
  return (
    <div className="grid w-full min-w-0 gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">Recommended</span>
        <Button
          variant="outline"
          size="sm"
          className="h-auto whitespace-normal"
          onClick={() => onRecommend(recommended ?? "")}
        >
          {recommended
            ? SERIES_PLATFORM_PRESETS[recommended].name
            : "Just the video"}{" "}
          · Standard
        </Button>
      </div>
      <p className="text-sm" role="status">
        {preset?.name ?? "Local MP4"} · {quality} · {aspect} ·{" "}
        {Math.round(frame.w * scale)}×{Math.round(frame.h * scale)}
        {seconds !== undefined && " · about " + formatSeconds(seconds)}
      </p>
      {original !== aspect && (
        <p className="text-sm">
          This export reframes your {original} scenes to {aspect}. Check the
          framing in a preview export. Your original stays unchanged.
        </p>
      )}
      {preset && (quality === "check" || quality === "preview") && (
        <p className="text-sm">
          This smaller review copy skips the platform encode. Choose Standard
          for the full-size file.
        </p>
      )}
      {preset && seconds !== undefined && seconds > preset.maxSeconds && (
        <p role="alert" className="text-destructive text-sm">
          {preset.name} allows up to {formatSeconds(preset.maxSeconds)}. Shorten
          this episode or choose another destination.
        </p>
      )}
    </div>
  );
}

/** "Render for" (M9.4): a platform sets the frame, the caption style and the encode. */
export function PlatformPicker({
  value,
  onChange,
  aspect,
  estimatedSeconds,
  captions,
}: {
  value: SeriesPlatform | "";
  onChange: (p: SeriesPlatform | "") => void;
  /** The episode's own frame. */
  aspect: SeriesAspect;
  estimatedSeconds?: number;
  captions?: string;
}) {
  const fit = value
    ? seriesPlatformFit(value, {
        aspect,
        ...(estimatedSeconds !== undefined
          ? { seconds: estimatedSeconds }
          : {}),
        ...(captions ? { captions } : {}),
      })
    : null;
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center gap-1.5">
        <Label htmlFor="render-platform">Render for</Label>
        {fit && (
          <HintTooltip
            label={[
              SERIES_PLATFORM_PRESETS[fit.platform].note,
              ...fit.notes,
            ].join(" ")}
            align="start"
          >
            <button
              type="button"
              aria-label={
                SERIES_PLATFORM_PRESETS[fit.platform].name + " render details"
              }
              className={fit.ok ? "text-muted-foreground" : "text-destructive"}
            >
              <Info className="size-4" />
            </button>
          </HintTooltip>
        )}
      </div>
      <div className="w-56">
        <NativeSelect
          id="render-platform"
          value={value}
          onChange={(e) => onChange(e.target.value as SeriesPlatform | "")}
        >
          <option value="">Just the video</option>
          {SERIES_PLATFORMS.map((p) => (
            <option key={p} value={p}>
              {SERIES_PLATFORM_PRESETS[p].name} (
              {SERIES_PLATFORM_PRESETS[p].aspect})
            </option>
          ))}
        </NativeSelect>
      </div>
    </div>
  );
}

/** A finished render's platform encodes and thumbnails, and "Export for" the platforms of its frame. */
export function RenderExports({
  episodeId,
  render,
}: {
  episodeId: string;
  render: SeriesRenderView;
}) {
  const exportRender = useExportSeriesRender(episodeId);
  const [bundle, setBundle] = React.useState<{
      folder: string;
      files: string[];
      replacements: string[];
    }>(),
    [bundling, setBundling] = React.useState(false);
  async function createBundle() {
    setBundling(true);
    try {
      const res = await fetch(
        "/api/series-episodes/" +
          episodeId +
          "/renders/" +
          render.jobId +
          "/export",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bundle: true }),
        },
      );
      const result = await res.json();
      if (!res.ok) throw Error(result.error ?? "Bundle export failed.");
      setBundle(result);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBundling(false);
    }
  }
  const fits = SERIES_PLATFORMS.filter(
    (p) =>
      SERIES_PLATFORM_PRESETS[p].aspect === render.aspect &&
      !render.exports.some((e) => e.platform === p),
  );
  const [platform, setPlatform] = React.useState<SeriesPlatform | "">("");
  const chosen = platform && fits.includes(platform) ? platform : fits[0];
  const small = ["check", "preview"].includes(render.quality);
  return (
    <div className="grid gap-2" aria-label="Platform exports">
      <Button
        variant="outline"
        disabled={bundling}
        onClick={() => void createBundle()}
      >
        Export creator bundle
      </Button>
      {bundle && (
        <div aria-live="polite">
          <p>{bundle.folder}</p>
          <ul>
            {bundle.files.map((f) => (
              <li key={f}>
                <a
                  href={
                    "/media/series/" +
                    episodeId +
                    "/bundles/" +
                    render.jobId +
                    "/" +
                    f
                  }
                  download
                >
                  {f}
                </a>
              </li>
            ))}
          </ul>
          {bundle.replacements.map((r) => (
            <p key={r}>{r}</p>
          ))}
        </div>
      )}
      {render.exports.map((e) => (
        <div key={e.platform} className="grid gap-1">
          <span className="text-xs font-medium">{e.name}</span>
          <div className="flex flex-wrap gap-1.5">
            {e.videoUrl !== render.videoUrl && (
              <Button asChild size="sm" variant="outline">
                <a href={e.videoUrl} download>
                  <Download className="size-3.5" />
                  MP4
                </a>
              </Button>
            )}
            {e.thumbs.map((t) => (
              <Button key={t.name} asChild size="sm" variant="outline">
                <a href={t.url} download title={t.label}>
                  <Download className="size-3.5" />
                  {t.label.replace(/ [0-9].*$/, "")}
                </a>
              </Button>
            ))}
          </div>
        </div>
      ))}
      {!small && chosen && (
        <div className="flex items-center gap-1.5">
          <NativeSelect
            aria-label="Export for"
            className="h-8 text-xs"
            value={chosen}
            onChange={(e) => setPlatform(e.target.value as SeriesPlatform)}
          >
            {fits.map((p) => (
              <option key={p} value={p}>
                {SERIES_PLATFORM_PRESETS[p].name}
              </option>
            ))}
          </NativeSelect>
          <Button
            size="sm"
            variant="outline"
            disabled={exportRender.isPending}
            onClick={() =>
              exportRender.mutate(
                { jobId: render.jobId, platform: chosen },
                {
                  onSuccess: (r) =>
                    toast.success(`Encoded for ${r.export.name}`),
                  onError: (err) =>
                    toast.error("Could not export", {
                      description: (err as Error).message,
                    }),
                },
              )
            }
          >
            {exportRender.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Share2 className="size-3.5" />
            )}
            Export
          </Button>
        </div>
      )}
    </div>
  );
}
