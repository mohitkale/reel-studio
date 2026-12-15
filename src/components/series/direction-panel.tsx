"use client";
import { HookFactory } from "./hook-factory";
import { ReactionBrowser } from "./reaction-browser";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { apiPost } from "@/lib/api-client";
import type { editDirection } from "@/library/series-direction";
import type { DirectionAction } from "@/series/compile-request";

export function DirectionPanel({
  id,
  scenes,
  onSaved,
}: {
  id: string;
  scenes: string[];
  onSaved: (episode: unknown) => void;
}) {
  const [scene, setScene] = React.useState(scenes[0] ?? "");
  type Result = Awaited<ReturnType<typeof editDirection>>;
  const [result, setResult] = React.useState<Result>();
  const [lock, setLock] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  async function run(direction: DirectionAction["direction"]) {
    setError("");
    setBusy(true);
    try {
      const next = await apiPost<Result>("/api/series-episodes/start", {
        id,
        revision: direction.action === "compare" ? undefined : result?.revision,
        direction,
      });
      setResult(next);
      if ("id" in next) {
        onSaved(next.episode);
        setLock(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="grid gap-2 border-t pt-3" aria-label="Scene direction">
      <HookFactory id={id} onSaved={onSaved} />
      <h3 className="font-medium">Scene direction</h3>
      <p className="text-muted-foreground text-sm">
        Compare local previews of the saved scene. Framing changes leave the
        script, voices, branding and other scenes intact.
      </p>
      <NativeSelect
        aria-label="Scene to direct"
        disabled={busy}
        value={scene}
        onChange={(e) => {
          setScene(e.target.value);
          setResult(undefined);
          setError("");
          setLock(false);
        }}
      >
        {scenes.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </NativeSelect>
      <ReactionBrowser key={scene} id={id} scene={scene} onSaved={onSaved} />
      {result?.locked && (
        <p role="status">This scene is locked. Unlock it to compare shots.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={busy || !scene}
          onClick={() =>
            void run({ action: result?.locked ? "unlock" : "compare", scene })
          }
        >
          {result?.locked ? "Unlock scene" : "Compare three shots"}
        </Button>
        {result?.canUndo && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void run({ action: "undo", scene })}
          >
            Undo direction change
          </Button>
        )}
      </div>
      {result?.choices && (
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="flex items-start gap-2 text-sm sm:col-span-3">
            <input
              type="checkbox"
              disabled={busy}
              checked={lock}
              onChange={(event) => setLock(event.target.checked)}
            />
            Lock this scene when I choose a shot. Recompiling will keep the
            entire scene.
          </label>
          {result.choices.map((c) => (
            <div
              key={c.variant}
              className="grid min-w-0 grid-rows-[auto_1fr_auto] gap-1"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={"data:image/jpeg;base64," + c.jpeg}
                alt={c.shot.shot + " framing of " + scene}
                className="h-36 w-full object-contain"
              />
              <p className="text-sm">
                {
                  {
                    wide: "Keep the full setting in view.",
                    medium:
                      "Bring the subject closer with some room around it.",
                    detail: "Highlight a small detail with a tighter crop.",
                    reaction: "Move closer to emphasize a response.",
                    "two-shot": "Leave room for two subjects.",
                  }[c.shot.shot]
                }{" "}
                {c.zoom.toFixed(2)}×{" "}
                {c.shot.reducedMotion || c.zoom === 1
                  ? "fixed framing"
                  : c.shot.at.word
                    ? "on “" + c.shot.at.word + "”"
                    : "on line " + (c.shot.at.line + 1)}
              </p>
              <Button
                disabled={busy}
                variant="outline"
                onClick={() =>
                  void run({ action: "apply", scene, variant: c.variant, lock })
                }
              >
                Use {c.shot.shot} shot
              </Button>
            </div>
          ))}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
