"use client";

/**
 * The series preview player: the editor's draft plays scene by scene before
 * any render. Each scene plays in its own page (the render's page for that
 * scene), seeked to the player's clock; the next scene is loaded behind it, so
 * scenes follow each other without a gap, like buffered video chunks. A scene
 * not voiced yet plays silently with draft timing; once voiced it plays with its
 * real timing and audio (from the next time it starts, so playback never jumps).
 * Edits are sent as they happen: visual edits show at once, edited lines are
 * voiced again in the background.
 */
import * as React from "react";
import { Loader2, Pause, Play, RotateCcw, X } from "lucide-react";

import { PreviewTransport } from "@/components/preview-transport";
import { nextCut, reviewWindow, sceneAt, stepFrame } from "@/video/preview-timing";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { apiGet, apiPost } from "@/lib/api-client";
import type { SeriesAspect } from "@/series/aspect";
import type { SeriesPreviewScene as PreviewScene } from "@/library/series-preview";
import { durationAdvice, previewAudio } from "./format";
import { PreviewEditor } from "./preview-editor";
import { reelAdvice } from "@/series/reel-review";
import { cn } from "@/lib/utils";

export interface PreviewTools {
  cues: PreviewScene["cues"];
  canListen: boolean;
  cue: (index: number, listen?: boolean) => void;
}
interface PreviewView {
  ok: boolean;
  issues: Array<{ path: string; message: string }>;
  scenes: PreviewScene[];
  busy: boolean;
}
/** What a scene plays with, fixed while it is playing. */
interface Pin {
  cues: PreviewScene["cues"];
  lessonSteps?: number[];
  page: string;
  audio?: string;
  dur: number;
}
interface PreviewFrame {
  PREVIEW?: { seek(t: number): void };
}

const fmt = (s: number) => s.toFixed(3) + "s";

// The server keeps one working draft per episode. Preserve submission order
// across player remounts, even if an earlier request needs a cold route build.
const writes = new Map<string, Promise<void>>();

export function SeriesPreviewPlayer({
  targetSeconds,
  words,
  episodeId,
  draft,
  selectedId,
  onSelect,
  aspect,
  onClose,
  musicOnly = false,
  startMuted = false,
  editor,
}: {
  episodeId: string;
  targetSeconds?: number;
  words?: number;
  draft: unknown;
  selectedId: string;
  onSelect: (id: string) => void;
  aspect: SeriesAspect;
  onClose: () => void;
  musicOnly?: boolean;
  startMuted?: boolean;
  editor?: Omit<React.ComponentProps<typeof PreviewEditor>, "tools">;
}) {
  const editable = !!editor;
  const advice = React.useMemo(() => editable ? reelAdvice(draft) : [], [draft, editable]);
  const [muted, setMuted] = React.useState(startMuted);
  const [view, setView] = React.useState<PreviewView | null>(null);
  const [pins, setPins] = React.useState<Record<string, Pin>>({});
  const playingId = React.useRef(selectedId);
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState(1);
  const [review, setReview] = React.useState<ReturnType<typeof reviewWindow> | null>(null);
  const [shown, setShown] = React.useState(0);
  const [error, setError] = React.useState<string>();
  const [applied, setApplied] = React.useState<unknown>();
  const [retry, setRetry] = React.useState(0);
  const local = React.useRef(0);
  const stopAt = React.useRef<number | null>(null);
  const frames = React.useRef(new Map<string, HTMLIFrameElement>());
  const audios = React.useRef(new Map<string, HTMLAudioElement>());
  const player = React.useId();
  React.useEffect(() => {
    const pauseOther = (event: Event) => {
      if (event instanceof CustomEvent && event.detail !== player) {
        audios.current.forEach((audio) => audio.pause());
        setPlaying(false);
      }
    };
    window.addEventListener("series-play", pauseOther);
    return () => window.removeEventListener("series-play", pauseOther);
  }, [player]);

  // Elements that failed in a scene's page (M8.2): the page draws a box in their
  // place and posts each failure here; kept per page, so a fixed draft clears them.
  const [failed, setFailed] = React.useState<
    Record<string, { page: string; list: string[] }>
  >({});
  React.useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const d = ev.data as {
        type?: string;
        scene?: string;
        element?: number | null;
        elementType?: string;
        message?: string;
      };
      if (d?.type !== "series-preview-error" || !d.scene) return;
      const frame = frames.current.get(d.scene);
      if (!frame || frame.contentWindow !== ev.source) return;
      const page = frame.getAttribute("src") ?? "";
      const what =
        d.element == null
          ? `the scene: ${d.message}`
          : `element ${d.element} (${d.elementType}): ${d.message}`;
      setFailed((prev) => {
        const had = prev[d.scene!];
        const list = had && had.page === page ? had.list : [];
        return list.includes(what)
          ? prev
          : { ...prev, [d.scene!]: { page, list: [...list, what] } };
      });
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const scenes = React.useMemo(() => view?.scenes ?? [], [view]);
  const current = Math.max(
    0,
    scenes.findIndex((s) => s.id === selectedId),
  );
  const scene = scenes[current];
  React.useLayoutEffect(() => {
    if (playingId.current !== selectedId) {
      audios.current.forEach((audio) => {
        audio.pause();
        audio.currentTime = 0;
      });
      local.current = 0;
      stopAt.current = null;
      playingId.current = selectedId;
      setReview(null);
    }
  }, [selectedId]);
  const pinOf = React.useCallback(
    (s: PreviewScene | undefined): Pin | undefined =>
      s
        ? (pins[s.id] ?? {
            page: s.page,
            audio: s.audio,
            dur: s.dur,
            cues: s.cues,
            lessonSteps: s.lessonSteps,
          })
        : undefined,
    [pins],
  );

  // A fresh view updates every scene's pin, except the one playing right now.
  const take = React.useCallback(
    (next: PreviewView, edited = false) => {
      setView(next);
      setPins((prev) => {
        const out: Record<string, Pin> = {};
        for (const s of next.scenes)
          out[s.id] =
            !edited && playing && s.id === scene?.id && prev[s.id]
              ? prev[s.id]!
              : {
                  page: s.page,
                  audio: s.audio,
                  dur: s.dur,
                  cues: s.cues,
                  lessonSteps: s.lessonSteps,
                };
        return out;
      });
    },
    [playing, scene?.id],
  );

  // Send the draft as it changes (and when the player opens).
  const debounced = useDebouncedValue(draft, 700);
  const focus = selectedId;
  const focusRef = React.useRef(focus);
  React.useEffect(() => {
    focusRef.current = focus;
  }, [focus]);
  React.useEffect(() => {
    let live = true;
    const pending = (writes.get(episodeId) ?? Promise.resolve())
      .then(async () => {
        if (!live) return;
        const v = await apiPost<PreviewView>(
          `/api/series-episodes/${episodeId}/preview`,
          {
            episode: debounced,
            ...(focusRef.current ? { focus: focusRef.current } : {}),
          },
        );
        if (!live) return;
        setError(undefined);
        if (!v.ok)
          setView((prev) => (prev ? { ...prev, issues: v.issues } : v));
        else {
          setApplied(debounced);
          take(v, true);
        }
      })
      .catch((e: Error) => live && setError(e.message));
    const done = pending.then(() => {
      if (writes.get(episodeId) === done) writes.delete(episodeId);
    });
    writes.set(episodeId, done);
    return () => {
      live = false;
    };
    // `take` changes with playback; only a new draft should send it again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, episodeId, retry]);

  // Follow the background voicing until every scene is ready.
  React.useEffect(() => {
    if (!view?.busy || draft !== applied) return;
    let live = true;
    let fetching = false;
    const timer = setInterval(() => {
      if (fetching) return;
      fetching = true;
      apiGet<PreviewView>(`/api/series-episodes/${episodeId}/preview`)
        .then((v) => {
          if (live) {
            take(v);
            setError(undefined);
          }
        })
        .catch((e: Error) => live && setError(e.message))
        .finally(() => {
          fetching = false;
        });
    }, 1500);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [view?.busy, episodeId, take, draft, applied]);

  // where each scene starts in the episode
  const offsets = React.useMemo(
    () =>
      scenes.map((_, i) =>
        scenes.slice(0, i).reduce((n, s) => n + pinOf(s)!.dur, 0),
      ),
    [scenes, pinOf],
  );
  const total = scenes.reduce((n, s) => n + pinOf(s)!.dur, 0);

  const audioOf = (s: PreviewScene | undefined) =>
    s && pinOf(s)?.audio ? audios.current.get(s.id) : undefined;

  const paint = React.useCallback((id: string, time: number) => {
    const win = frames.current.get(id)?.contentWindow as (Window & PreviewFrame) | null | undefined;
    win?.PREVIEW?.seek(time);
  }, []);

  const go = React.useCallback(
    (index: number, at = 0, play = playing) => {
      audios.current.forEach((a) => a.pause());
      stopAt.current = null;
      local.current = at;
      const s = scenes[index];
      if (s) {
        playingId.current = s.id;
        paint(s.id, at);
        setShown((offsets[index] ?? 0) + at);
        onSelect(s.id);
      }
      const a = s && pins[s.id]?.audio ? audios.current.get(s.id) : undefined;
      if (a) {
        a.playbackRate = speed;
        a.currentTime = at;
        if (play) void a.play().catch(() => {});
      }
    },
    [playing, scenes, pins, onSelect, offsets, paint, speed],
  );

  const range = review && review.end <= total ? review : null;
  // The clock: the scene's audio when it has some, else the wall clock.
  React.useEffect(() => {
    if (!playing) {
      if (scene) {
        paint(scene.id, local.current);
        setShown((offsets[current] ?? 0) + local.current);
      }
      return;
    }
    let raf = 0;
    let last = performance.now();
    let shownAt = 0;
    const tick = (now: number) => {
      const dt = (now - last) * speed / 1000;
      last = now;
      const s = scenes[current];
      const pin = pinOf(s);
      if (s && pin) {
        const a = audioOf(s);
        if (a && !a.paused) local.current = a.currentTime;
        else {
          local.current += dt;
          // Seeking outside the buffered scenes can mount a fresh audio element.
          if (a && !a.ended) {
            if (Math.abs(a.currentTime - local.current) > 0.04) a.currentTime = local.current;
            void a.play().catch(() => {});
          }
        }
        if (stopAt.current !== null && local.current >= stopAt.current - 0.02) {
          a?.pause();
          local.current = stopAt.current;
          stopAt.current = null;
          setPlaying(false);
        } else if (range && stopAt.current === null &&
                   (offsets[current] ?? 0) + local.current >= range.end - 0.001) {
          const start = sceneAt(offsets, range.start);
          go(start.index, start.local, true);
          if (start.index === current) raf = requestAnimationFrame(tick);
          return;
        } else if (local.current >= pin.dur - (range ? 0.001 : 0.02)) {
          if (current < scenes.length - 1) {
            go(current + 1, 0, true);
            return;
          }
          a?.pause();
          local.current = Math.max(0, pin.dur - 0.02);
          setPlaying(false);
        }
        paint(s.id, local.current);
      }
      if (now - shownAt > 100) {
        shownAt = now;
        setShown((offsets[current] ?? 0) + local.current);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // audioOf and pinOf read the latest pins through their deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenes, current, playing, pins, offsets, go, paint, range, scene, speed]);

  const toggle = () => {
    stopAt.current = null;
    const a = audioOf(scene);
    if (playing) {
      a?.pause();
      setPlaying(false);
      return;
    }
    window.dispatchEvent(new CustomEvent("series-play", { detail: player }));
    if (
      scene &&
      local.current >= (pinOf(scene)?.dur ?? 0) - 0.05 &&
      current === scenes.length - 1
    )
      go(0, 0, true);
    else if (a) {
      a.currentTime = local.current;
      void a.play().catch(() => {});
    }
    setPlaying(true);
  };

  const stepLesson = (direction: 1 | -1) => {
    const times = pinOf(scene)?.lessonSteps ?? [],
      at = local.current;
    const next =
      direction === 1
        ? times.find((t) => t > at + 0.04)
        : [...times].reverse().find((t) => t < at - 0.04);
    if (next !== undefined) {
      setPlaying(false);
      setReview(null);
      go(current, next + 0.01, false);
    }
  };
  const seekTo = (t: number, play = playing) => {
    setReview(null);
    const position = sceneAt(offsets, t);
    go(position.index, position.local, play);
  };

  const reviewAt = (at: number) => {
    const next = reviewWindow(at, total);
    const start = sceneAt(offsets, next.start);
    window.dispatchEvent(new CustomEvent("series-play", { detail: player }));
    setReview(next);
    setPlaying(true);
    go(start.index, start.local, true);
  };

  // Keep the loop start buffered even when the window crosses a cut.
  const loopIndex = range ? sceneAt(offsets, range.start).index : -1;
  const loaded = scenes.filter((_, i) => i === current || i === current + 1 || i === loopIndex);
  const audioStatus = previewAudio(
    scenes, draft === applied && !error && !!view?.ok && !view.issues.length,
    !!view?.busy, musicOnly,
  );
  const pin = pinOf(scene);
  const voiced = Boolean(pin?.audio);
  const canListen = voiced && draft === applied && !error && !view?.issues.length && !musicOnly;
  const tools: PreviewTools = {
    cues: scene?.id === selectedId ? pin?.cues ?? [] : [],
    canListen,
    cue(index, listen = false) {
      if (scene?.id !== selectedId) return;
      const line = pin?.cues?.[index];
      const play = Boolean(listen && line && canListen);
      if (play) {
        window.dispatchEvent(new CustomEvent("series-play", { detail: player }));
        setMuted(false);
      }
      setPlaying(play);
      setReview(null);
      go(current, line ? (play ? line.start : (line.start + line.end) / 2) : 0, play);
      if (play && line) stopAt.current = line.end;
    },
  };
  const failures =
    scene && pin && failed[scene.id]?.page === pin.page
      ? failed[scene.id]!.list
      : [];

  return (
    <Card>
      <CardContent className="grid min-w-0 grid-cols-1 gap-3 p-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">Preview</span>
          <Button
            variant="outline"
            size="sm"
            aria-pressed={!muted}
            onClick={() => setMuted(!muted)}
          >
            {muted ? "Enable sound" : "Mute sound"}
          </Button>
          <span className="text-muted-foreground text-xs" role="status">
            {error || view?.issues.length
              ? "Preview out of date"
              : draft === applied
                ? <><span>Preview current</span> · Scene layout</>
                : "Updating preview…"}
          </span>
          {(error || audioStatus.retry) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRetry((n) => n + 1)}
            >
              Retry preview
            </Button>
          )}
          <span className="text-muted-foreground text-xs" role="status">
            {error || view?.issues.length ? "Preview audio out of date" : audioStatus.message}
            {audioStatus.complete && !voiced && " · Restart this scene to hear the new audio"}
          </span>
          {view?.busy && <Loader2 className="size-3.5 animate-spin" />}
          <div className="ml-auto flex gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => seekTo(0)}
              aria-label="Back to the start"
            >
              <RotateCcw className="size-3.5" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              onClick={onClose}
              aria-label="Close the preview"
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
        {targetSeconds && !musicOnly && !error && draft === applied && view?.ok && !view.issues.length && scenes.length > 0 && (
          <p className="text-sm">
            {durationAdvice(targetSeconds, scenes.reduce((sum, s) => sum + s.dur, 0),
              audioStatus.complete ? "Voiced preview" : "Estimate", words)}
          </p>
        )}
        {(error || (view && view.issues.length > 0)) && (
          <p className="text-destructive text-xs" role="alert">
            {error ??
              `The draft has issues, so the preview shows the last good version: ${view!.issues
                .slice(0, 3)
                .map((i) => `${i.path || "episode"}: ${i.message}`)
                .join("; ")}`}
          </p>
        )}
        {failures.length > 0 && (
          <p className="text-destructive text-xs" role="alert">
            {`${scene!.id}: ${failures.length === 1 ? "an element fails" : `${failures.length} elements fail`} and show${failures.length === 1 ? "s" : ""} as a red box (a render stops on ${failures.length === 1 ? "it" : "them"}): `}
            {failures.slice(0, 3).join("; ")}
          </p>
        )}
        <div className={cn("grid min-w-0 grid-cols-1 items-start gap-3", editor && "md:grid-cols-2")}>
        <div
          className={cn(
            "relative mx-auto w-full overflow-hidden rounded-lg bg-black",
            aspect === "9:16"
              ? editor ? "aspect-[9/16] max-w-[min(21rem,30dvh)]" : "aspect-[9/16] max-w-[min(22rem,38dvh)]"
              : aspect === "1:1"
                ? "aspect-square max-w-[min(34rem,65dvh)]"
                : "aspect-video max-w-[min(56rem,96dvh)]",
          )}
        >
          {loaded.map((s) => {
            const p = pinOf(s)!;
            return (
              <iframe
                key={`${s.id}|${p.page}`}
                ref={(el) => {
                  if (el) frames.current.set(s.id, el);
                  else frames.current.delete(s.id);
                }}
                onLoad={() => paint(s.id, s.id === playingId.current ? local.current : 0)}
                src={p.page}
                title={`Scene ${s.id} preview`}
                className={cn(
                  "absolute inset-0 h-full w-full border-0",
                  s.id !== scene?.id && "invisible",
                )}
              />
            );
          })}
          {loaded.map((s) => {
            const p = pinOf(s)!;
            return p.audio ? (
              <audio
                key={`${s.id}|${p.audio}`}
                ref={(el) => {
                  if (el) {
                    if (el.playbackRate !== speed) el.playbackRate = speed;
                    if (el.defaultPlaybackRate !== speed) el.defaultPlaybackRate = speed;
                    audios.current.set(s.id, el);
                  } else audios.current.delete(s.id);
                }}
                muted={muted}
                src={p.audio}
                preload="auto"
              />
            ) : null;
          })}
          {scene && !voiced && (
            <span className="absolute top-2 left-2 rounded bg-black/70 px-2 py-1 text-[11px] text-white">
              {scene.state === "error"
                ? `Could not prepare audio: ${scene.error ?? ""}`
                : musicOnly
                  ? "Mixing music and effects…"
                  : "Draft timing, no sound yet: this scene is being voiced"}
            </span>
          )}
        </div>
        {editor && <div className="order-last min-w-0 space-y-2 md:order-none">
          <PreviewEditor key={editor.scene.id} {...editor} tools={tools} />
          {advice.length > 0 && <details className="rounded-lg border p-2 text-sm">
            <summary className="cursor-pointer">Before you export · {advice.length} suggestions</summary>
            <ul className="list-disc space-y-1 p-3">{advice.map((note) => <li key={note}>{note}</li>)}</ul>
          </details>}
        </div>}
        <div className="col-span-full flex flex-wrap items-center gap-2">
          <Button
            size="icon"
            className="size-9 shrink-0"
            onClick={toggle}
            disabled={!scenes.length}
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? (
              <Pause className="size-4" />
            ) : (
              <Play className="size-4" />
            )}
          </Button>
          <PreviewTransport
            speed={speed}
            disabled={!scenes.length}
            looping={!!range}
            onSpeed={setSpeed}
            onStep={(direction) => {
              setPlaying(false);
              seekTo(stepFrame((offsets[current] ?? 0) + local.current, direction, 30, total), false);
            }}
            onCut={offsets.length > 1 ? () => {
              const cut = nextCut(offsets.slice(1), range?.anchor ?? ((offsets[current] ?? 0) + local.current));
              if (cut !== undefined) reviewAt(cut);
            } : undefined}
            onLoop={() => range ? setReview(null) : reviewAt((offsets[current] ?? 0) + local.current)}
          />
          {pin?.lessonSteps && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => stepLesson(-1)}
              >
                Previous step
              </Button>
              <Button size="sm" variant="outline" onClick={() => stepLesson(1)}>
                Next step
              </Button>
            </>
          )}
          <span className="text-muted-foreground shrink-0 font-mono text-xs">
            {fmt(shown)} / {fmt(total)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(0.1, total)}
            step={1 / 30}
            value={Math.min(shown, total)}
            onChange={(e) => seekTo(Number(e.target.value))}
            className="min-w-24 flex-1"
            aria-label="Position in the episode"
          />
        </div>
        <div
          className="col-span-full flex min-w-0 gap-1 overflow-x-auto p-1"
          role="group"
          aria-label="Scene timing"
        >
          {scenes.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-current={i === current ? "step" : undefined}
              title={`${s.id} ${s.slug} · ${s.state === "ready" ? "audio ready" : s.state}`}
              onClick={() => seekTo(offsets[i] ?? 0)}
              style={{ flexGrow: Math.max(0.5, pinOf(s)!.dur) }}
              className={cn(
                "min-w-24 basis-0 truncate rounded px-2 py-1 text-left text-xs tabular-nums",
                s.state === "ready"
                  ? "bg-emerald-700 text-white"
                  : s.state === "voicing"
                    ? "animate-pulse bg-amber-500/70 text-white"
                    : s.state === "error"
                      ? "bg-destructive/70 text-white"
                      : "bg-muted text-muted-foreground",
                i === current && "ring-primary ring-2",
              )}
            >
              <span className="block font-medium">{i + 1} · {pinOf(s)!.dur.toFixed(1)}s</span>
              <span className="block text-[11px]">{pinOf(s)!.audio ? "Sound ready" : s.state}</span>
            </button>
          ))}
        </div>
        </div>
        <p className="text-muted-foreground text-[11px]">
          {musicOnly
            ? "Play once the score is ready to hear the local mix. Camera and colour edits keep the same audio."
            : "Green scenes play with sound. Grey scenes use estimated timing until the audio is ready. Only edited lines are voiced again."}
        </p>
      </CardContent>
    </Card>
  );
}
