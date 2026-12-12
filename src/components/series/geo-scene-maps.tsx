"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { SeriesAspect } from "@/series/aspect";
import { atlasMapSchema } from "@/series/atlas";
import { historySchema, type History } from "@/series/history";
import { patch, read } from "@/series/geo-edit";
import { GeoEditor } from "./geo-editor";
import { GeoPreview } from "./geo-preview";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

function DateEditor({
  history: initial,
  update: apply,
}: {
  history: History;
  update: (next: History) => void;
}) {
  const [edit, update] = useState<History>();
  const history = edit ?? initial;
  const parsed = historySchema.safeParse(history);
  if (history.kind === "family") return null;
  const c = history.comparison;
  return (
    <fieldset className="grid min-w-0 gap-3 text-sm">
      <legend className="mb-2 font-medium">Archive dates</legend>
      {c && (
        <>
          <label>
            Comparison
            <NativeSelect
              value={c.mode}
              onChange={(e) =>
                update({
                  ...history,
                  comparison: { ...c, mode: e.target.value as typeof c.mode },
                })
              }
            >
              <option value="split">Before and after</option>
              <option value="expansion">Expansion</option>
              <option value="highlight">Highlight change</option>
            </NativeSelect>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={!!c.reducedMotion}
              onChange={(e) =>
                update({
                  ...history,
                  comparison: { ...c, reducedMotion: e.target.checked },
                })
              }
            />{" "}
            Reduced motion
          </label>
        </>
      )}
      {history.frames.map((f, i) => (
        <div key={i} className="grid gap-2 rounded-lg border p-2">
          <span>
            {f.label} · {f.status} · {f.sourceId} / {f.excerptId}
          </span>
          <div className="flex flex-wrap gap-2">
            {(["year", "from", "to"] as const).map(
              (field) =>
                f[field] !== undefined && (
                  <label key={field} className="min-w-20 flex-1 capitalize">
                    {field}
                    <Input
                      type="number"
                      value={f[field]}
                      onChange={(e) => {
                        if (Number.isInteger(e.target.valueAsNumber))
                          update(
                            patch(
                              history,
                              ["frames", String(i), field],
                              e.target.valueAsNumber,
                            ) as History,
                          );
                      }}
                    />
                  </label>
                ),
            )}
          </div>
          {c && (
            <label>
              Change note
              <Input
                maxLength={36}
                value={f.annotation ?? ""}
                onChange={(e) =>
                  update(
                    patch(
                      history,
                      ["frames", String(i), "annotation"],
                      e.target.value || undefined,
                    ) as History,
                  )
                }
              />
            </label>
          )}
        </div>
      ))}
      {edit && (
        <>
          {!parsed.success && (
            <p className="text-destructive" role="alert">
              {parsed.error.issues[0]!.message}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={!parsed.success}
              onClick={() => {
                if (parsed.success) apply(parsed.data);
              }}
            >
              Apply dates
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => update(undefined)}
            >
              Revert dates
            </Button>
          </div>
        </>
      )}
    </fieldset>
  );
}

type Props = {
  scene: { compose?: unknown; lines?: { text: string }[]; evidence?: unknown };
  aspect: SeriesAspect;
  evidence?: unknown;
  onChange: (compose: unknown) => void;
};
export function GeoSceneMaps({ scene, aspect, evidence, onChange }: Props) {
  const elements = read(scene, ["compose", "elements"]);
  if (!Array.isArray(elements)) return null;
  const lines = scene.lines ?? [];
  return elements.map((el, i) => {
    const kind = el?.recipe ?? el?.type;
    const isMap = kind === "geo-map" || kind === "vector-map";
    if (!isMap && kind !== "historical-panel" && kind !== "dated-history")
      return null;
    const field = isMap ? "map" : "history";
    const map = isMap ? atlasMapSchema.safeParse(el.map).data : undefined;
    const history = !isMap ? historySchema.safeParse(el.history) : null;
    if ((!map && !history?.success) || history?.data?.kind === "family")
      return null;
    const update = (value: unknown) =>
      onChange(patch(scene.compose, ["elements", String(i), field], value));
    const title = map?.title ?? history?.data?.title ?? "Map";
    const board = {
      version: 1,
      title,
      format: aspect,
      pack: { id: "recipe-explainer", version: 1, evidence },
      scenes: [
        {
          type: "statement",
          headline: title.slice(0, 60),
          narration: lines[0]?.text,
          staging: {
            key: "map",
            evidence: scene.evidence,
            ...(map
              ? { map }
              : {
                  compose: {
                    set: { type: "archive" },
                    elements: [
                      {
                        type: "recipe",
                        recipe: "dated-history",
                        history: history?.data,
                      },
                    ],
                  },
                }),
          },
        },
      ],
    };
    return (
      <div
        key={i}
        className="@container mb-5 grid min-w-0 gap-4 rounded-xl border p-3"
      >
        <h3 className="text-sm font-semibold">
          {isMap ? "Map direction" : "Dated records"}
        </h3>
        <div className="grid min-w-0 items-start gap-4 @2xl:grid-cols-[minmax(0,1fr)_minmax(220px,36%)]">
          {map && <GeoEditor map={map} lines={lines} onChange={update} />}
          {history?.data && (
            <DateEditor
              key={JSON.stringify(history.data)}
              history={history.data}
              update={update}
            />
          )}
          <div className="grid min-w-0 gap-2 @2xl:sticky @2xl:top-3">
            {map?.raster || lines.length !== 1 || lines[0].text.length > 400 ? (
              <p className="text-muted-foreground text-sm">
                Use Preview above to play this scene with its files and full
                narration.
              </p>
            ) : (
              <>
                <GeoPreview storyboard={board} />
                <p className="text-muted-foreground text-xs">
                  Isolated map. Use Preview above for the branded scene with its
                  layout and timing.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    );
  });
}
