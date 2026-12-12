"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Pause, Play, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type SceneWindow = Window & {
  PREVIEW?: { seek: (t: number) => void };
  COMPOSE_ERRORS?: unknown[];
};
/** A continuous clock for locally compiled silent preview pages. */
export function CaptionPlayer({
  scenes,
  title,
  kind,
  aspect,
}: {
  scenes: { html: string; duration: number }[];
  title: string;
  kind: "map" | "story" | "edit";
  aspect: string;
}) {
  const frames = useRef<(HTMLIFrameElement | null)[]>([]);
  let duration = 0;
  const starts: number[] = [];
  for (const scene of scenes) {
    starts.push(duration);
    duration += scene.duration;
  }
  const indexAt = (t: number) => starts.findLastIndex((start) => t >= start);
  const resume = useRef(0);
  const [playing, play] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState<Set<number>>(() => new Set());
  const ready = !failed && loaded.size === scenes.length;
  const [position, setPosition] = useState(
    kind === "map" ? Math.min(duration * 0.45, 2.5) : 0,
  );
  useEffect(() => {
    if (ready || failed) return;
    const timeout = setTimeout(() => setFailed(true), 30_000);
    return () => clearTimeout(timeout);
  }, [ready, failed]);
  function fail() {
    play(false);
    setFailed(true);
    return false;
  }
  function seek(t: number) {
    const index = indexAt(t);
    const win = frames.current[index]?.contentWindow as SceneWindow | null;
    if (!win?.PREVIEW?.seek) return fail();
    // At either end, hold a readable frame instead of the entry or exit fade.
    const visibleTime =
      kind === "edit"
        ? t
        : t >= duration - 0.01
          ? Math.max(starts[index]!, duration - 0.45)
          : t === 0
            ? 0.2
            : t;
    try {
      win.PREVIEW.seek(visibleTime - starts[index]!);
    } catch {
      return fail();
    }
    // The preview guard also records failures that occur during a seek.
    if (win.COMPOSE_ERRORS?.length) return fail();
    setPosition(t);
    return true;
  }
  const advance = useEffectEvent(seek);
  useEffect(() => {
    if (!playing) return;
    // A frame timestamp can precede the click in the same display refresh.
    // Use the first frame as the origin so we never seek before scene zero.
    let start: number | undefined;
    const offset = resume.current;
    let token = 0;
    function tick(now: number) {
      start ??= now;
      const next = Math.min(duration, offset + (now - start) / 1000);
      if (!advance(next)) return;
      resume.current = next >= duration ? 0 : next;
      if (next >= duration) play(false);
      else token = requestAnimationFrame(tick);
    }
    token = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(token);
  }, [playing, duration]);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2">
      <div
        className="relative overflow-hidden rounded-lg bg-black"
        style={{
          aspectRatio: aspect.replace(":", "/"),
          maxHeight: 445,
          width: "100%",
        }}
      >
        {failed ? (
          <div
            role="alert"
            className="bg-muted absolute inset-0 grid place-content-center gap-1 overflow-auto p-4 text-center text-sm"
          >
            <strong>Local preview unavailable</strong>
            <p>Check that Reel Studio is running and retry the preview.</p>
            {kind === "story" && <p>You can still create an editable copy.</p>}
          </div>
        ) : (
          scenes.map(({ html }, i) => {
            const active = i === indexAt(position);
            return (
              <iframe
                key={i}
                ref={(node) => {
                  frames.current[i] = node;
                }}
                srcDoc={html}
                title={active ? title : title + " · scene " + (i + 1)}
                aria-hidden={!active}
                tabIndex={-1}
                className={
                  "absolute inset-0 h-full w-full " +
                  (active ? "visible" : "invisible")
                }
                onLoad={async (event) => {
                  const frame = event.currentTarget;
                  const win = frame.contentWindow as SceneWindow | null;
                  // A missing map add-on can leave the clock running on an empty scene.
                  if (
                    !win?.PREVIEW?.seek ||
                    win.COMPOSE_ERRORS?.length ||
                    !win.document.querySelector(
                      kind === "edit"
                        ? "[data-aspect-screen] canvas"
                        : 'svg[aria-label="Offline atlas"], [data-history-frame]',
                    )
                  ) {
                    fail();
                    return;
                  }
                  await win.document.fonts.ready;
                  if (frames.current[i] !== frame) return;
                  if (active && !seek(position)) return;
                  setLoaded((current) => new Set(current).add(i));
                }}
              />
            );
          })
        )}
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          type="button"
          aria-disabled={!failed && !ready}
          onClick={() => {
            if (failed) {
              setLoaded(new Set());
              setFailed(false);
            } else if (ready) play(!playing);
          }}
        >
          {failed ? <RefreshCw /> : playing ? <Pause /> : <Play />}
          {failed
            ? "Retry preview"
            : playing
              ? "Pause " + kind
              : "Play " + kind}
        </Button>
        {!failed && (
          <input
            className="accent-primary min-w-0 flex-1"
            type="range"
            aria-label={
              kind === "edit"
                ? "Edit playhead"
                : kind === "map"
                  ? "Map playhead"
                  : "Story playhead"
            }
            min={0}
            max={duration}
            step={0.01}
            value={position}
            disabled={!ready}
            onChange={(e) => {
              play(false);
              const t = e.target.valueAsNumber;
              resume.current = t >= duration - 0.01 ? 0 : t;
              seek(t);
            }}
          />
        )}
        {!failed && (
          <span className="text-xs tabular-nums">{position.toFixed(1)}s</span>
        )}
      </div>
      <p className="text-muted-foreground text-xs">
        {!failed && !ready ? (
          <span role="status">Loading local preview…</span>
        ) : kind === "edit" ? (
          "Silent preview · Open the editor to hear the score."
        ) : (
          "Caption preview · Draft timing · No voice needed"
        )}
      </p>
    </div>
  );
}
