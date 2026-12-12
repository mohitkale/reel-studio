"use client";
import {
  episodeFiles,
  sceneSet,
  reuseSet,
  sceneAssets,
  placeFile,
  placements,
  reviseFile,
} from "@/series/scene-assets";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
export function SceneAssets({
  scenes,
  compose,
  onEdit,
}: {
  scenes: { compose?: unknown }[];
  compose: unknown;
  onEdit: (next: unknown) => void;
}) {
  const files = episodeFiles(scenes);
  if (
    !compose ||
    typeof compose !== "object" ||
    !("elements" in compose) ||
    !Array.isArray(compose.elements)
  )
    return null;
  const elements: unknown[] = compose.elements;
  return (
    <div className="grid gap-3 rounded-lg border p-3 text-sm">
      <label>
        Reuse a backdrop
        <NativeSelect
          value=""
          onChange={(e) => {
            if (e.target.value)
              onEdit(reuseSet(compose, scenes[Number(e.target.value)].compose));
          }}
        >
          <option value="">Choose another scene…</option>
          {scenes.map((s, i) => {
            const set = sceneSet(s.compose);
            return set && s.compose !== compose ? (
              <option key={i} value={i}>
                Scene {i + 1} · {set.type}
              </option>
            ) : null;
          })}
        </NativeSelect>
      </label>
      {files.length > 0 && (
        <label>
          Reuse an upload in this episode
          <NativeSelect
            value=""
            onChange={(e) => {
              if (e.target.value) onEdit(placeFile(compose, e.target.value));
            }}
          >
            <option value="">Choose image or clip…</option>
            {files.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </NativeSelect>
        </label>
      )}
      {sceneAssets(compose).map(({ file, index }) => {
        const set = (patch: Record<string, unknown>) =>
          onEdit(reviseFile(compose, index, patch));
        const fade =
          file.layer === "world" &&
          Array.isArray(file.moves) &&
          file.moves.length === 1 &&
          file.moves[0]?.at === 0 &&
          typeof file.moves[0]?.opacity === "number"
            ? file.moves[0]
            : undefined;
        return (
          <fieldset key={index} className="grid min-w-0 gap-2 sm:grid-cols-3">
            <legend className="font-medium break-all">{file.src}</legend>
            <label>
              Place
              <NativeSelect
                value=""
                onChange={(e) => {
                  const selected =
                    placements[e.target.value as keyof typeof placements];
                  if (selected) set(selected);
                }}
              >
                <option value="">Move to…</option>
                {Object.keys(placements).map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </NativeSelect>
            </label>
            <label>
              Fit
              <NativeSelect
                value={String(file.fit ?? "cover")}
                onChange={(e) => set({ fit: e.target.value })}
              >
                <option value="contain">Show all</option>
                <option value="cover">Fill and crop</option>
              </NativeSelect>
            </label>
            <label>
              Frame
              <NativeSelect
                value={String(file.frame ?? "rounded")}
                onChange={(e) => set({ frame: e.target.value })}
              >
                {["rounded", "phone", "browser", "none"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </NativeSelect>
            </label>
            {fade && (
              <label>
                B-roll opacity
                <input
                  className="block w-full"
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(fade.opacity * 100)}
                  onChange={(e) =>
                    set({
                      moves: [
                        { ...fade, opacity: Number(e.target.value) / 100 },
                      ],
                    })
                  }
                />
              </label>
            )}
            <Button
              size="sm"
              variant="outline"
              className="self-end sm:col-span-2"
              onClick={() =>
                onEdit({
                  ...compose,
                  elements: elements.filter((_, i) => i !== index),
                })
              }
            >
              Remove from scene
            </Button>
          </fieldset>
        );
      })}
    </div>
  );
}
