"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { apiPost } from "@/lib/api-client";
import type { editHook } from "@/library/series-hooks";
import type { HookRequest } from "@/series/hook-request";
import { SeriesPreviewPlayer } from "./preview-player";
type Result = Awaited<ReturnType<typeof editHook>>;
type Plan = Extract<Result, { kind: "plan" }>;
type Take = Extract<Result, { kind: "take" }>;
const label = (o: Plan["takes"][number]["opening"]) =>
  o.style === "silent"
    ? "Silent"
    : o.delivery?.preset === "deadpan"
      ? "Deadpan"
      : o.style === "comedy"
        ? "Quick"
        : o.style;
export function HookFactory({
  id,
  onSaved,
}: {
  id: string;
  onSaved: (episode: unknown) => void;
}) {
  const [plan, setPlan] = React.useState<Plan>(),
    [take, setTake] = React.useState<Take>();
  const [scene, select] = React.useState(""),
    [message, report] = React.useState(""),
    [busy, wait] = React.useState(false);
  const [revision, setRevision] = React.useState<string>(),
    [restore, setRestore] = React.useState(false);
  const [style, setStyle] = React.useState("comedy");
  const [copy, setCopy] = React.useState("");
  async function run(hook: HookRequest["hook"]) {
    wait(true);
    report("");
    try {
      const response = await apiPost<Result>("/api/series-episodes/start", {
        id,
        hook,
        revision: hook.action === "plan" ? undefined : revision,
      });
      if (response.kind === "plan") {
        setPlan(response);
        setRevision(response.revision);
        setRestore(response.canRestore);
        setTake(undefined);
      } else if (hook.action === "audition" && response.kind === "take") {
        select(response.sceneId);
        setTake(response);
      } else if ("id" in response) {
        if (hook.action === "copy") {
          setCopy(response.id);
          return;
        }
        onSaved(response.episode);
        setRevision(response.revision);
        setTake(undefined);
        setPlan(undefined);
        setRestore(hook.action === "apply");
        report(
          hook.action === "restore"
            ? "Original opening restored."
            : "Opening saved. The body is unchanged.",
        );
      }
    } catch (e) {
      report(e instanceof Error ? e.message : String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section
      aria-label="Hook Factory"
      className="grid min-w-0 grid-cols-1 gap-3 border-t py-3"
    >
      <div>
        <h3 className="font-semibold">Hook Factory</h3>
        <p className="text-muted-foreground text-sm">
          Try a different first scene with the saved cast. Listen to one take at
          a time.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void run({ action: "plan" })}
        >
          Compare openings
        </Button>
        {restore && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void run({ action: "restore" })}
          >
            Restore original opening
          </Button>
        )}
        {plan && (
          <Button
            disabled={busy}
            variant="ghost"
            onClick={() => {
              setPlan(undefined);
              setTake(undefined);
              report("");
            }}
          >
            Cancel comparison
          </Button>
        )}
      </div>
      {plan && (
        <>
          <div className="grid min-w-0 grid-cols-1 gap-2 md:grid-cols-3">
            {plan.takes.map((t) => (
              <article
                className="grid min-w-0 content-start gap-2 rounded-lg border p-3 text-sm"
                key={t.variant}
              >
                <strong>
                  {label(t.opening)} · ~{t.duration.toFixed(1)}s
                </strong>
                <p className="wrap-anywhere">
                  {t.opening.lines.map((l) => l.text).join(" ")}
                </p>
                <p>
                  {t.diff.camera} · {t.diff.sound} · captions {t.diff.captions}
                </p>
                <p>
                  {t.delta > 0 ? "+" : ""}
                  {t.delta.toFixed(2)}s to the next scene
                </p>
                <Button
                  disabled={busy}
                  variant="outline"
                  onClick={() =>
                    void run({ action: "audition", opening: t.opening })
                  }
                >
                  Preview {label(t.opening)}
                </Button>
              </article>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <NativeSelect
              value={style}
              aria-label="Opening style"
              onChange={(e) => setStyle(e.target.value)}
            >
              {plan.templates.map((t) => (
                <option key={t.style}>{t.style}</option>
              ))}
            </NativeSelect>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                void run({
                  action: "audition",
                  opening: plan.templates.find((t) => t.style === style)!,
                })
              }
            >
              Try template
            </Button>
          </div>
        </>
      )}
      {take && (
        <>
          <strong>
            {label(take.summary.opening)} · {take.summary.duration.toFixed(2)}s
            estimated
          </strong>
          <SeriesPreviewPlayer
            key={take.summary.variant}
            episodeId={id}
            draft={take.episode}
            selectedId={scene}
            onSelect={select}
            aspect={take.aspect}
            startMuted
            musicOnly={take.summary.opening.style === "silent"}
            onClose={() => setTake(undefined)}
          />
          <details>
            <summary>Changes, timing and mix</summary>
            <pre className="max-h-64 overflow-auto text-xs whitespace-pre-wrap">
              {JSON.stringify(
                {
                  changes: take.summary.diff,
                  timing: take.timing,
                  sound: take.sound,
                  review: take.summary.findings,
                },
                null,
                2,
              )}
            </pre>
          </details>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy}
              onClick={() =>
                void run({
                  action: "apply",
                  opening: take.summary.opening,
                  variant: take.summary.variant,
                })
              }
            >
              Update saved opening
            </Button>
            <Button
              disabled={busy}
              variant="outline"
              onClick={() =>
                void run({
                  action: "copy",
                  opening: take.summary.opening,
                  variant: take.summary.variant,
                  key: id + "-" + take.summary.variant,
                })
              }
            >
              Save take as copy
            </Button>
          </div>
        </>
      )}
      {copy && (
        <a className="underline" href={"/series/" + copy}>
          Open saved copy
        </a>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
