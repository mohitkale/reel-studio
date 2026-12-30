"use client";

import { useState } from "react";
import Image from "next/image";
import { sceneAssets } from "@/series/scene-assets";
import { cn } from "@/lib/utils";
import { formatSeconds } from "./format";

export type SceneSummary = {
  id: string;
  slug: string;
  format: string;
  lines?: { text: string; say?: string; who?: string }[];
  compose?: unknown;
  director?: unknown;
  data?: Record<string, unknown>;
  lead?: number;
  tail?: number;
  hold?: unknown;
};

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** Locate the original editable field without rewriting the composition. */
export function sceneHeadline(scene: SceneSummary) {
  const elements =
    record(scene.compose) && Array.isArray(scene.compose.elements)
      ? scene.compose.elements
      : [];
  for (const [index, el] of elements.entries()) {
    if (!record(el)) continue;
    const nested =
      el.recipe === "vector-map" || el.type === "geo-map"
        ? "map"
        : el.recipe === "dated-history" || el.type === "historical-panel"
          ? "history"
          : undefined;
    if (nested) {
      const content = el[nested];
      if (record(content) && typeof content.title === "string")
        return { index, field: "title", nested, text: content.title };
    }
    const candidates =
      el.type === "title"
        ? ["text"]
        : el.recipe === "stat"
          ? ["kicker"]
          : el.recipe === "title-card" && typeof el.sub === "string" && /^(?:Cmd|Ctrl) \+ /.test(String(el.title))
            ? ["sub"]
          : el.recipe === "definition"
            ? ["term"]
            : el.recipe === "versus"
              ? ["verdict"]
              : ["headline", "title"];
    for (const field of candidates) {
      const text = el[field];
      if (typeof text === "string") return { index, field, text };
    }
  }
  if (scene.format !== "compose" && scene.data) {
    for (const field of ["title", "headline", "kicker"]) {
      const text = scene.data[field];
      if (typeof text === "string") return { index: -1, field, text };
    }
  }
}

export function sceneLabel(scene: SceneSummary) {
  return (
    sceneHeadline(scene)?.text ||
    scene.lines?.[0]?.text ||
    scene.slug?.replaceAll("-", " ") ||
    "Untitled scene"
  );
}

/** Edit the original field so preview and advanced edits preserve all other layout choices. */
export function editSceneHeadline<T extends SceneSummary>(scene: T, text: string): T {
  const headline = sceneHeadline(scene);
  if (!headline) return scene;
  const patch = { [headline.field]: text };
  if (headline.index < 0) return { ...scene, data: { ...scene.data, ...patch } };
  const compose = scene.compose;
  if (!record(compose) || !Array.isArray(compose.elements)) return scene;
  const elements = compose.elements.map((el, i) => {
    if (i !== headline.index) return el;
    return headline.nested
      ? { ...el, [headline.nested]: { ...el[headline.nested], ...patch } }
      : { ...el, ...patch };
  });
  return { ...scene, compose: { ...compose, elements } };
}

function seconds(scene: SceneSummary, speed: number) {
  const lines = scene.lines ?? [];
  const words = lines.reduce(
    (sum, line) =>
      sum + (line.say ?? line.text ?? "").split(/\s+/).filter(Boolean).length,
    0,
  );
  return Math.max(
    typeof scene.hold === "number" ? scene.hold : 0,
    (lines.length ? (scene.lead ?? 0.5) : 0) +
      (scene.tail ?? 0.7) +
      words / (3 * speed) +
      Math.max(0, lines.length - 1) * 0.2,
  );
}

function Thumbnail({ file, number }: { file?: string; number: number }) {
  const [missing, setMissing] = useState("");
  return (
    <span
      aria-hidden
      className="from-primary/15 to-secondary text-primary relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-md bg-gradient-to-br text-lg font-semibold tabular-nums"
    >
      {file && file !== missing ? (
        <Image
          unoptimized
          src={file}
          alt=""
          fill
          sizes="44px"
          className="object-cover"
          onError={() => setMissing(file)}
        />
      ) : (
        String(number).padStart(2, "0")
      )}
    </span>
  );
}

export function SceneStrip({
  episodeId,
  scenes,
  speed,
  index,
  issues,
  checking,
  onSelect,
}: {
  episodeId: string;
  scenes: SceneSummary[];
  speed?: unknown;
  index: number;
  issues: { path: string }[];
  checking: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <div
      className="flex min-w-0 gap-1.5 overflow-x-auto p-1 lg:grid lg:max-h-[70dvh] lg:overflow-y-auto"
      role="group"
      aria-label="Scene strip"
    >
      {scenes.map((scene, i) => {
        const image = sceneAssets(scene.compose).find(
          ({ file }) => !/\.(mp4|webm)$/i.test(file.src),
        )?.file.src;
        const issue = issues.some(
          ({ path }) =>
            path === "scenes." + i || path.startsWith("scenes." + i + "."),
        );
        const estimate = seconds(
          scene,
          typeof speed === "number" && speed > 0 ? speed : 1,
        );
        return (
          <button
            key={scene.id + "-" + i}
            type="button"
            aria-current={index === i ? "step" : undefined}
            tabIndex={index === i ? 0 : -1}
            onClick={() => onSelect(scene.id)}
            onKeyDown={(event) => {
              const next = {
                ArrowDown: i + 1,
                ArrowRight: i + 1,
                ArrowLeft: i - 1,
                ArrowUp: i - 1,
                Home: 0,
                End: scenes.length - 1,
              }[event.key];
              if (next === undefined) return;
              event.preventDefault();
              if (!scenes[next]) return;
              onSelect(scenes[next].id);
              event.currentTarget.parentElement
                ?.querySelectorAll("button")
                [next]?.focus();
            }}
            className={cn(
              "focus-visible:ring-ring flex w-60 shrink-0 items-center gap-2 rounded-lg border p-2 text-left text-sm focus-visible:ring-2 lg:w-full",
              i === index ? "border-primary bg-primary/5" : "hover:bg-muted/40",
            )}
          >
            <Thumbnail
              file={image ? `/media/series/${episodeId}/${image}` : undefined}
              number={i + 1}
            />
            <span className="min-w-0">
              <span className="line-clamp-2 font-medium wrap-anywhere">
                <span className="sr-only">Scene {i + 1} </span>
                {sceneLabel(scene)}
              </span>
              <span
                className={cn(
                  "block text-xs",
                  issue ? "text-destructive" : "text-muted-foreground",
                )}
              >
                {checking ? "Checking…" : issue ? "Needs attention" : "Ready"} ·
                ~{formatSeconds(estimate)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
