"use client";

import * as React from "react";
import { Download, Info, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";

import { useExportSeriesRender } from "@/hooks/series-episodes";
import type { SeriesRenderView } from "@/library/series-episodes";
import type { SeriesAspect } from "@/series/aspect";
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
