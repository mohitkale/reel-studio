"use client";

import { useEffect, useState } from "react";
import { MapPinned, RefreshCw } from "lucide-react";
import { z } from "zod";
import { CaptionPlayer } from "./caption-player";
import { Button } from "@/components/ui/button";

export const sceneResponse = z.object({
  html: z.string(),
  duration: z.number().positive(),
});
export function GeoPreview({ storyboard }: { storyboard: unknown }) {
  const payload = storyboard ? JSON.stringify({ storyboard }) : "";
  const format = z.object({ format: z.string() }).safeParse(storyboard);
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{
    payload: string;
    attempt: number;
    scene?: z.infer<typeof sceneResponse>;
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
          setResult({ payload, attempt, scene: sceneResponse.parse(json) });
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
      <CaptionPlayer
        key={payload}
        scenes={[current.scene]}
        title="Geo Stories preview"
        kind="map"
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
