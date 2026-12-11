"use client";

import * as React from "react";
import { CheckCircle2, Loader2, ScanEye, Wand2, X } from "lucide-react";

import { ProductionReview } from "./production-review";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useFixSeriesLayout } from "@/hooks/series-episodes";

/**
 * Fix layout (M8.1) and the review (M8.5): runs the text check on the draft
 * (built without voice), with `review` also its heuristics (empty frame,
 * nothing moving for more than 2 s, text over the captions) and a frame at the
 * first issue of each scene. Shows what it found and the fixes as a diff of
 * the JSON, and uses them only when asked.
 */
export function LayoutPanel({
  episodeId,
  dirty,
  onTimingSaved,
  draft,
  scenes,
  review: reviewDefault = false,
  autoRun = false,
  saveOnUse = false,
  onUse,
  onClose,
}: {
  episodeId: string;
  dirty?: boolean;
  onTimingSaved?: (lead: number) => void;
  /** The draft to check; undefined checks the saved episode. */
  draft?: unknown;
  /** Only these scenes. */
  scenes?: string[];
  /** Start in review mode. */
  review?: boolean;
  /** Run once on open. */
  autoRun?: boolean;
  /** "Use these changes" saves them (the Plan tab) instead of filling the draft. */
  saveOnUse?: boolean;
  /** The fixed JSON: put into the editor's draft, or saved already with saveOnUse. */
  onUse: (json: unknown) => void;
  onClose: () => void;
}) {
  const fix = useFixSeriesLayout(episodeId);
  const [review, setReview] = React.useState(reviewDefault);
  const result = fix.data;
  const count = (list: Array<{ issues: unknown[] }> | undefined) =>
    (list ?? []).reduce((n, s) => n + s.issues.length, 0);
  const input = React.useMemo(
    () => ({
      ...(draft !== undefined ? { episode: draft } : {}),
      ...(scenes?.length ? { scenes } : {}),
      review,
    }),
    [draft, scenes, review],
  );
  const { mutate } = fix;
  const ran = React.useRef(false);
  React.useEffect(() => {
    if (autoRun && !ran.current) {
      ran.current = true;
      mutate(input);
    }
  }, [autoRun, input, mutate]);
  const what = review ? "issue" : "text issue";
  return (
    <Card>
      <CardContent className="grid gap-3 p-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">
            {review ? "Review" : "Fix layout"}
            {scenes?.length ? ` ${scenes.join(", ")}` : ""}
          </span>
          <span className="text-muted-foreground text-xs">
            {review
              ? "Checks the layout, plus frames with nothing on screen, nothing moving for more than 2 s and text over the captions; suggests moves, size changes and a pulse where it stands still."
              : "Checks every compose scene for text that overflows, is cut off, leaves the safe area or lands on other elements, and suggests changes to x, y, w, size or scale."}
          </span>
          <div className="ml-auto flex items-center gap-1">
            <label className="text-muted-foreground mr-1 flex items-center gap-1 text-xs">
              <input
                type="checkbox"
                checked={review}
                onChange={(e) => {
                  setReview(e.target.checked);
                  fix.reset();
                }}
              />
              Motion and captions
            </label>
            <Button
              size="sm"
              onClick={() => fix.mutate(input)}
              disabled={fix.isPending}
            >
              {fix.isPending ? (
                <Loader2 className="animate-spin" />
              ) : review ? (
                <ScanEye />
              ) : (
                <Wand2 />
              )}
              {result ? "Check again" : review ? "Review" : "Check the layout"}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              onClick={onClose}
              aria-label="Close the layout check"
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
        <ProductionReview
          id={episodeId}
          dirty={dirty}
          onTimingSaved={onTimingSaved}
        />
        {fix.isPending && (
          <p className="text-muted-foreground text-xs">
            Building the draft and checking each scene (a few seconds per
            scene)…
          </p>
        )}
        {fix.error && (
          <p className="text-destructive text-xs" role="alert">
            {fix.error.message}
          </p>
        )}
        {result && !fix.isPending && (
          <>
            <p className="text-xs">
              {result.applied ? (
                <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="size-4" />
                  Saved {result.fixes.length} fix(es).
                </span>
              ) : count(result.before) === 0 ? (
                <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="size-4" />
                  No {what}s: nothing to fix.
                </span>
              ) : (
                `${count(result.before)} ${what}(s) found; ${count(result.after)} left after ${result.fixes.length} fix(es) in ${result.rounds} round(s).`
              )}
            </p>
            {result.frames && result.frames.length > 0 && (
              <div className="flex gap-2 overflow-x-auto" aria-label="Frames">
                {result.frames.map((f) => (
                  <figure key={`${f.scene}${f.t}`} className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a data URL from the review */}
                    <img
                      src={`data:image/jpeg;base64,${f.jpeg}`}
                      alt={`${f.scene} at ${f.t.toFixed(1)} s`}
                      className="h-24 rounded border"
                    />
                    <figcaption className="text-muted-foreground text-[11px]">
                      {f.scene} · {f.t.toFixed(1)} s
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
            {review && count(result.before) > 0 && (
              <ul className="space-y-0.5 text-xs">
                {result.before.flatMap((s) =>
                  s.issues.slice(0, 6).map((i, n) => (
                    <li key={`b${s.scene}${n}`}>
                      {s.scene} at {i.t.toFixed(1)} s: {i.message}
                      {i.path && (
                        <span className="text-muted-foreground font-mono">
                          {" "}
                          ({i.path})
                        </span>
                      )}
                    </li>
                  )),
                )}
              </ul>
            )}
            {result.fixes.length > 0 && !result.applied && (
              <>
                <pre
                  className="bg-muted max-h-72 overflow-auto rounded p-2 font-mono text-[11px] leading-snug whitespace-pre-wrap"
                  aria-label="Layout changes"
                >
                  {result.diff}
                </pre>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    disabled={fix.isPending}
                    onClick={async () => {
                      if (saveOnUse) {
                        // a failure shows as fix.error
                        const saved = await fix
                          .mutateAsync({ ...input, apply: true })
                          .catch(() => null);
                        if (saved?.applied) onUse(saved.json);
                        return;
                      }
                      onUse(result.json);
                      fix.reset();
                    }}
                  >
                    {saveOnUse ? "Save these changes" : "Use these changes"}
                  </Button>
                  <span className="text-muted-foreground text-xs">
                    {saveOnUse
                      ? "Checks again and saves the fixes."
                      : "They go into the draft; check them in Preview, then Save."}
                  </span>
                </div>
              </>
            )}
            {(result.skipped.length > 0 || result.after.length > 0) && (
              <ul className="list-disc space-y-0.5 pl-5 text-xs text-amber-600 dark:text-amber-400">
                {result.skipped.slice(0, 8).map((s, n) => (
                  <li key={`s${n}`}>
                    {s.scene}: {s.message} — not fixed: {s.why}
                  </li>
                ))}
                {result.after.flatMap((s) =>
                  s.issues.slice(0, 4).map((i, n) => (
                    <li key={`${s.scene}${n}`}>
                      {s.scene} at {i.t.toFixed(1)} s, still: {i.message}
                    </li>
                  )),
                )}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
