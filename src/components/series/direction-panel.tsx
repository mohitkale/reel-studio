"use client";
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
  const [canUndo, setCanUndo] = React.useState(false);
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
        setCanUndo(direction.action === "apply");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="grid gap-2 border-t pt-3" aria-label="Scene direction">
      <NativeSelect
        aria-label="Scene to direct"
        disabled={busy}
        value={scene}
        onChange={(e) => {
          setScene(e.target.value);
          setResult(undefined);
          setError("");
          setCanUndo(false);
        }}
      >
        {scenes.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </NativeSelect>
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={busy || !scene}
          onClick={() => void run({ action: "compare", scene })}
        >
          Compare three shots
        </Button>
        {canUndo && (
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
          {result.choices.map((c) => (
            <div key={c.variant} className="grid gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={"data:image/jpeg;base64," + c.jpeg}
                alt={c.shot.shot + " framing of " + scene}
                className="h-36 w-full object-contain"
              />
              <p className="text-sm">{c.shot.reason}</p>
              <Button
                disabled={busy}
                variant="outline"
                onClick={() =>
                  void run({ action: "apply", scene, variant: c.variant })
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
