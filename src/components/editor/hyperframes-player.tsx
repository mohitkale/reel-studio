"use client";

import * as React from "react";
import { PreviewTransport } from "@/components/preview-transport";
import { nextCut, reviewWindow, stepFrame } from "@/video/preview-timing";
import { Maximize2, Minimize2, Pause, Play } from "lucide-react";

import {
  coverFrames,
  REEL_WIDTH,
  REEL_HEIGHT,
  type ReelBeat,
  type ReelProps,
  type ReelScene,
} from "@/video/types";
import { defaultBrandTokens, type BrandTokens } from "@/video/tokens";
import type { EnergyId, StyleId } from "@/video/visual-style";
import type { ProductionPresetId } from "@/production/presets";
import { buildHyperframesCompositionHtml } from "@/engines/hyperframes/build-composition";
import { cn } from "@/lib/utils";
import type { Accent, Blink, MouthKey } from "@/video/visemes";

type PresenterTrackProp = {
  mouth: MouthKey[];
  blinks: Blink[];
  accents?: Accent[];
};
import { Button } from "@/components/ui/button";

export interface HyperFramesPlayerHandle {
  seekTo(frame: number): void;
  play(): void;
  pause(): void;
  getCurrentFrame(): number;
}

interface HyperFramesPlayerProps {
  scenes: ReelScene[];
  timeline: ReelBeat[];
  totalFrames: number;
  fps: number;
  width?: number;
  height?: number;
  audioUrl?: string;
  musicUrl?: string;
  musicVolume?: number;
  sfxCues?: Array<{ url: string; startFrame: number; volume: number }>;
  captions?: ReelProps["captions"];
  spokenWords?: ReelProps["spokenWords"];
  storySource?: ReelProps["storySource"];
  previewShot?: ReelProps["previewShot"];
  sequenceDirection?: ReelProps["sequenceDirection"];
  autoPlay?: boolean;
  onReady?(): void;
  onSelectScene?(id: string): void;
  safeZones?: boolean;
  loop?: boolean;
  tokens?: BrandTokens;
  coverUrl?: string;
  hideProgressBar?: boolean;
  previewQuality?: "standard" | "draft";
  styleId?: StyleId;
  energy?: EnergyId;
  preset?: { id: ProductionPresetId; version: string };
  /** The presenter's mouth, blinks and nods, when the video has a presenter. */
  presenterTrack?: PresenterTrackProp;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  return `${m}:${rem.toString().padStart(2, "0")}`;
}

type IframeApi = Window & {
  __reelSeek?: (t: number) => void;
  __reelPlay?: () => void;
  __reelPause?: () => void;
  __reelSetPlaying?: (playing: boolean) => void;
  __reelDuration?: number;
};

/** Resolve media URLs against the app origin — srcDoc iframes cannot load `/media/...`. */
function toAbsoluteUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("blob:") ||
    url.startsWith("data:")
  ) {
    return url;
  }
  if (typeof window === "undefined") return url;
  try {
    return new URL(url, window.location.origin).href;
  } catch {
    return url;
  }
}

/**
 * In-editor HyperFrames preview with transport controls.
 * The composition HTML letterboxes itself inside the iframe so portrait
 * canvases stay fully visible and centered in both inline and fullscreen modes.
 */
export const HyperFramesPlayer = React.forwardRef<
  HyperFramesPlayerHandle,
  HyperFramesPlayerProps
>(function HyperFramesPlayer(
  {
    scenes,
    timeline,
    totalFrames,
    fps,
    width = REEL_WIDTH,
    height = REEL_HEIGHT,
    audioUrl,
    musicUrl,
    musicVolume,
    sfxCues,
    captions,
    spokenWords,
    storySource,
    previewShot,
    sequenceDirection,
    autoPlay,
    onReady,
    onSelectScene,
    safeZones,
    previewQuality,
    loop = true,
    tokens,
    coverUrl,
    hideProgressBar,
    styleId,
    energy,
    preset,
    presenterTrack,
  },
  ref,
) {
  const iframeRef = React.useRef<HTMLIFrameElement>(null);
  const shellRef = React.useRef<HTMLDivElement>(null);
  const selectionRef = React.useRef({ onSelectScene, scenes });
  React.useEffect(() => {
    selectionRef.current = { onSelectScene, scenes };
  }, [onSelectScene, scenes]);
  const frameRef = React.useRef(0);
  const timeRef = React.useRef(0);
  const playingRef = React.useRef(false);
  const posterRef = React.useRef(true);
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState(1);
  const [review, setReview] = React.useState<ReturnType<typeof reviewWindow> | null>(null);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [fullscreen, setFullscreen] = React.useState(false);
  const [ready, setReady] = React.useState(false);
  const resolvedTokens = tokens ?? defaultBrandTokens;

  const durationSec = Math.max(
    1 / Math.max(1, fps),
    totalFrames / Math.max(1, fps),
  );

  const html = React.useMemo(() => {
    const absScenes = scenes.map((scene) => ({
      ...scene,
      background: scene.background
        ? {
            ...scene.background,
            url: toAbsoluteUrl(scene.background.url) ?? scene.background.url,
          }
        : undefined,
    }));
    return buildHyperframesCompositionHtml(
      {
        scenes: absScenes,
        timeline,
        audioUrl: toAbsoluteUrl(audioUrl),
        musicUrl: toAbsoluteUrl(musicUrl),
        musicVolume,
        sfxCues: (sfxCues ?? []).map((c) => ({
          ...c,
          url: toAbsoluteUrl(c.url) ?? c.url,
        })),
        captions,
        spokenWords,
        storySource,
        previewShot,
        sequenceDirection,
        tokens: resolvedTokens,
        coverUrl: toAbsoluteUrl(coverUrl),
        width,
        height,
        fps,
        hideProgressBar,
        styleId,
        energy,
        preset,
        previewQuality,
      },
      { presenterTrack },
    );
  }, [
    scenes,
    timeline,
    audioUrl,
    musicUrl,
    musicVolume,
    sfxCues,
    captions,
    spokenWords,
    storySource,
    previewShot,
    sequenceDirection,
    resolvedTokens,
    coverUrl,
    width,
    height,
    fps,
    hideProgressBar,
    styleId,
    energy,
    preset,
    previewQuality,
    presenterTrack,
  ]);

  React.useEffect(() => {
    if (!ready) return;
    iframeRef.current?.contentDocument?.querySelectorAll<HTMLMediaElement>("video,audio").forEach((media) => {
      media.defaultPlaybackRate = speed;
      media.playbackRate = speed;
    });
  }, [ready, speed, html]);

  const seekIframe = React.useCallback((seconds: number) => {
    const win = iframeRef.current?.contentWindow as IframeApi | null;
    win?.__reelSeek?.(seconds);
  }, []);

  const seekToTime = React.useCallback(
    (seconds: number) => {
      const next = Math.max(0, Math.min(durationSec, seconds));
      posterRef.current = false;
      timeRef.current = next;
      frameRef.current = Math.round(next * fps);
      setCurrentTime(next);
      seekIframe(next);
    },
    [durationSec, fps, seekIframe],
  );

  const setIframePlaying = React.useCallback((next: boolean) => {
    const win = iframeRef.current?.contentWindow as IframeApi | null;
    win?.__reelSetPlaying?.(next);
  }, []);

  const play = React.useCallback(() => {
    // A paused first look shows the opening's readable hold. Playback and any
    // deliberate seek still start at the exact requested timeline position.
    if (posterRef.current) {
      seekIframe(timeRef.current);
      posterRef.current = false;
    }
    playingRef.current = true;
    setPlaying(true);
    // Kick audio inside the iframe from the user gesture (autoplay policy).
    setIframePlaying(true);
  }, [setIframePlaying, seekIframe]);

  const pause = React.useCallback(() => {
    playingRef.current = false;
    setPlaying(false);
    setIframePlaying(false);
    const win = iframeRef.current?.contentWindow as IframeApi | null;
    win?.__reelPause?.();
  }, [setIframePlaying]);

  const togglePlay = React.useCallback(() => {
    if (playingRef.current) pause();
    else {
      if (timeRef.current >= durationSec - 0.05) seekToTime(0);
      play();
    }
  }, [durationSec, pause, play, seekToTime]);

  React.useImperativeHandle(
    ref,
    () => ({
      seekTo(frame: number) {
        setReview(null);
        seekToTime(frame / Math.max(1, fps));
      },
      play,
      pause,
      getCurrentFrame() {
        return frameRef.current;
      },
    }),
    [fps, pause, play, seekToTime],
  );

  React.useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      let next = timeRef.current + dt * speed;
      if (review && next >= review.end) {
        next = review.start;
      } else if (next >= durationSec) {
        if (loop) {
          next = 0;
        } else {
          seekToTime(durationSec);
          pause();
          return;
        }
      }
      timeRef.current = next;
      frameRef.current = Math.round(next * fps);
      setCurrentTime(next);
      seekIframe(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, durationSec, fps, loop, review, speed, pause, seekIframe, seekToTime]);

  React.useEffect(() => {
    setReady(false);
    setReview(null);
    pause();
    seekToTime(0);
    posterRef.current = true;
  }, [html]); // eslint-disable-line react-hooks/exhaustive-deps -- reset when composition rebuilds

  React.useEffect(() => {
    if (!autoPlay || !ready) return;
    const id = window.setTimeout(() => play(), 80);
    return () => window.clearTimeout(id);
  }, [autoPlay, ready, play, html]);

  React.useEffect(() => {
    function onFsChange() {
      setFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  async function toggleFullscreen() {
    const el = shellRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      /* browser blocked fullscreen — ignore */
    }
  }

  const aspectRatio = `${width} / ${height}`;
  const frameClass = height > width ? "max-w-[280px]" : "max-w-[520px]";

  if (scenes.length === 0) {
    return (
      <div
        className={`mx-auto flex w-full ${frameClass} text-muted-foreground items-center justify-center rounded-2xl border border-dashed text-center text-sm`}
        style={{ aspectRatio }}
      >
        Add a scene to preview
      </div>
    );
  }

  const reviewAt = (seconds: number) => {
    const range = reviewWindow(seconds, durationSec);
    setReview(range);
    seekToTime(range.start);
    play();
  };
  const progressPct = Math.min(100, (currentTime / durationSec) * 100);

  return (
    <div
      ref={shellRef}
      className={cn(
        "flex flex-col overflow-hidden bg-black shadow-sm",
        fullscreen
          ? "h-screen w-screen max-w-none rounded-none"
          : cn("mx-auto w-full rounded-2xl border", frameClass),
      )}
    >
      <div
        className={cn(
          "relative flex min-h-0 flex-1 items-center justify-center bg-black",
          !fullscreen && "w-full",
        )}
        style={fullscreen ? undefined : { aspectRatio }}
      >
        {safeZones && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[8%] inset-y-[12%] z-10 border-2 border-dashed border-amber-400"
          />
        )}
        <iframe
          ref={iframeRef}
          title="HyperFrames preview"
          srcDoc={html}
          sandbox="allow-scripts allow-same-origin"
          className="h-full w-full border-0 bg-black"
          onLoad={() => {
            if (onSelectScene) {
              iframeRef.current?.contentDocument?.addEventListener(
                "click",
                (event) => {
                  const target = event.target as Element | null;
                  const id = target
                    ?.closest?.("[data-scene-id]")
                    ?.getAttribute("data-scene-id");
                  if (
                    id &&
                    selectionRef.current.scenes.some((scene) => scene.id === id)
                  )
                    selectionRef.current.onSelectScene?.(id);
                },
              );
            }
            setReady(true);
            const first = timeline[0];
            const posterTime = first
              ? first.startFrame / fps +
                Math.min(1.2, (first.durationFrames / fps) * 0.65)
              : 0;
            seekIframe(
              posterRef.current && !autoPlay && !coverUrl
                ? posterTime
                : timeRef.current,
            );
            onReady?.();
          }}
        />
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-white/10 bg-zinc-950 px-2 py-1.5 text-zinc-100">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-8 shrink-0 text-zinc-100 hover:bg-white/10 hover:text-white"
          aria-label={playing ? "Pause" : "Play"}
          onClick={togglePlay}
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </Button>

        <input
          type="range"
          min={0}
          max={durationSec}
          step={1 / Math.max(1, fps)}
          value={currentTime}
          aria-label="Seek"
          className="accent-primary h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-zinc-700"
          style={{
            background: `linear-gradient(to right, var(--primary) ${progressPct}%, rgb(63 63 70) ${progressPct}%)`,
          }}
          onChange={(e) => {
            const next = Number(e.target.value);
            setReview(null);
            if (playingRef.current) pause();
            seekToTime(next);
          }}
        />

        <span className="shrink-0 text-[11px] text-zinc-400 tabular-nums">
          {formatClock(currentTime)} / {formatClock(durationSec)}
        </span>

        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-8 shrink-0 text-zinc-100 hover:bg-white/10 hover:text-white"
          aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
          onClick={() => void toggleFullscreen()}
        >
          {fullscreen ? (
            <Minimize2 className="size-4" />
          ) : (
            <Maximize2 className="size-4" />
          )}
        </Button>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-2 bg-zinc-950 px-1 pb-1.5 text-zinc-100">
        <PreviewTransport
          speed={speed}
          disabled={!ready}
          looping={!!review}
          onSpeed={setSpeed}
          onStep={(direction) => {
            pause();
            setReview(null);
            seekToTime(stepFrame(timeRef.current, direction, fps, durationSec));
          }}
          onCut={timeline.length > 1 ? () => {
            const cover = coverFrames(fps, !!coverUrl);
            const cuts = timeline.slice(1).map((beat) => (beat.startFrame + cover) / fps);
            const cut = nextCut(cuts, review?.anchor ?? timeRef.current);
            if (cut !== undefined) reviewAt(cut);
          } : undefined}
          onLoop={() => review ? setReview(null) : reviewAt(timeRef.current)}
        />
        <span className="font-mono text-[11px] text-zinc-400">{currentTime.toFixed(3)}s</span>
      </div>
    </div>
  );
});
