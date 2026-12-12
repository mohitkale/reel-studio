"use client";

import { useEffect, useRef, useState } from "react";
import { MapPinned, Pause, Play, RefreshCw } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";

const response = z.object({
  html: z.string(),
  duration: z.number().positive(),
});
type SceneWindow = Window & { PREVIEW?: { seek: (t: number) => void } };
function CaptionedMap({
  html,
  duration,
  aspect,
}: z.infer<typeof response> & { aspect: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const resume = useRef(0);
  const [playing, play] = useState(false);
  const [ready, setReady] = useState(false);
  const [position, setPosition] = useState(Math.min(duration * 0.45, 2.5));
  function seek(t: number) {
    const player = (frame.current?.contentWindow as SceneWindow | null)
      ?.PREVIEW;
    player?.seek(t);
    setPosition(t);
  }
  useEffect(() => {
    if (!playing) return;
    const start = performance.now();
    const offset = resume.current;
    let token = 0;
    function tick(now: number) {
      const next = Math.min(duration, offset + (now - start) / 1000);
      seek(next);
      resume.current = next >= duration ? 0 : next;
      if (next >= duration) play(false);
      else token = requestAnimationFrame(tick);
    }
    token = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(token);
  }, [playing, duration]);
  return (
    <div className="grid min-w-0 gap-2">
      <iframe
        ref={frame}
        srcDoc={html}
        title="Geo Stories preview"
        className="mx-auto block w-full rounded-lg bg-black"
        style={{ aspectRatio: aspect.replace(":", "/"), maxHeight: 445 }}
        onLoad={() => {
          const win = frame.current?.contentWindow as SceneWindow | null;
          if (!win?.PREVIEW) return;
          void win.document.fonts.ready.then(() => {
            if (frame.current?.contentWindow === win) {
              seek(position);
              setReady(true);
            }
          });
        }}
      />
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          type="button"
          disabled={!ready}
          onClick={() => {
            play(!playing);
          }}
        >
          {playing ? <Pause /> : <Play />}
          {playing ? "Pause map" : "Play map"}
        </Button>
        <input
          className="accent-primary min-w-0 flex-1"
          type="range"
          aria-label="Map playhead"
          min={0}
          max={duration}
          step={0.01}
          value={position}
          disabled={!ready}
          onChange={(e) => {
            play(false);
            resume.current = e.target.valueAsNumber;
            seek(e.target.valueAsNumber);
          }}
        />
        <span className="text-xs tabular-nums">{position.toFixed(1)}s</span>
      </div>
      <p className="text-muted-foreground text-xs">
        Caption preview · Draft timing · No voice needed
      </p>
    </div>
  );
}
export function GeoPreview({ storyboard }: { storyboard: unknown }) {
  const payload = storyboard ? JSON.stringify({ storyboard }) : "";
  const format = z.object({ format: z.string() }).safeParse(storyboard);
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{
    payload: string;
    attempt: number;
    scene?: z.infer<typeof response>;
    error?: string;
  }>();
  useEffect(() => {
    if (!payload) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/series-preview/geo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          signal: controller.signal,
        });
        const json: unknown = await res.json();
        if (!res.ok)
          throw Error(
            z.object({ error: z.string() }).safeParse(json).data?.error ??
              "Check the map and try again.",
          );
        if (!controller.signal.aborted)
          setResult({ payload, attempt, scene: response.parse(json) });
      } catch (error) {
        if (!controller.signal.aborted)
          setResult({
            payload,
            attempt,
            error:
              error instanceof Error ? error.message : "Unable to preview.",
          });
      }
    }, 280);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [payload, attempt]);
  const current =
    result?.payload === payload && result.attempt === attempt
      ? result
      : undefined;
  if (current?.scene)
    return (
      <CaptionedMap
        key={payload}
        {...current.scene}
        aspect={format.data?.format ?? "9:16"}
      />
    );
  return (
    <div
      role="status"
      className="bg-muted/60 text-muted-foreground flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-4 text-center text-sm"
    >
      <MapPinned className="size-8" aria-hidden />
      {!payload
        ? "Add a stop or load the example to see your map."
        : (current?.error ?? "Drawing the local map…")}
      {current?.error && (
        <Button
          type="button"
          variant="outline"
          onClick={() => retry(attempt + 1)}
        >
          <RefreshCw />
          Retry preview
        </Button>
      )}
    </div>
  );
}
