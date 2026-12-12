"use client";
import { useEffect, useState } from "react";
import type { GeoExample } from "@/series/geo-examples";
import { Button } from "@/components/ui/button";
import { apiPost } from "@/lib/api-client";
import { CaptionPlayer } from "./caption-player";
import { sceneResponse } from "./geo-preview";

export function StoryPlayer({ example }: { example: GeoExample }) {
  return <Story key={example.id} example={example} />;
}
function Story({ example }: { example: GeoExample }) {
  const [result, setResult] = useState<
    { html: string; duration: number }[] | string
  >();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const { storyboard } = example;
    void Promise.all(
      storyboard.scenes.map(async (scene) => {
        const copy = structuredClone(scene);
        if (reduced) {
          const { staging } = copy;
          if ("map" in staging)
            Object.assign(staging.map, { reducedMotion: true });
          else
            for (const el of staging.compose.elements)
              if (el.history.comparison)
                Object.assign(el.history.comparison, { reducedMotion: true });
        }
        const json = await apiPost<unknown>("/api/series-preview/geo", {
          storyboard: { ...storyboard, scenes: [copy] },
        });
        return sceneResponse.parse(json);
      }),
    ).then(
      (scenes) => {
        if (live) setResult(scenes);
      },
      () => {
        if (live)
          setResult(
            "The local preview could not load. The editable story is still available.",
          );
      },
    );
    return () => {
      live = false;
    };
  }, [example, attempt]);
  if (typeof result === "string")
    return (
      <div className="grid gap-2 text-sm" role="alert">
        {result}
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setResult(undefined);
            setAttempt((a) => a + 1);
          }}
        >
          Retry story
        </Button>
      </div>
    );
  if (!result) return <p role="status">Preparing captions…</p>;
  return (
    <CaptionPlayer
      scenes={result}
      title="Geo Stories preview"
      kind="story"
      aspect={example.aspect}
    />
  );
}
