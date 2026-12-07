"use client";

import * as React from "react";
import { CheckCircle2, Loader2, Wand2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useFixSeriesLayout } from "@/hooks/series-episodes";

/**
 * Fix layout (M8.1): runs the text check on the draft (built without voice),
 * shows what it found and the fixes as a diff of the JSON, and puts them into
 * the draft only when asked; saving stays a separate step.
 */
export function LayoutPanel({
  episodeId,
  draft,
  onUse,
  onClose,
}: {
  episodeId: string;
  draft: unknown;
  /** Put the fixed JSON into the editor's draft (not saved). */
  onUse: (json: unknown) => void;
  onClose: () => void;
}) {
  const fix = useFixSeriesLayout(episodeId);
  const result = fix.data;
  const count = (list: Array<{ issues: unknown[] }> | undefined) =>
    (list ?? []).reduce((n, s) => n + s.issues.length, 0);
  return (
    <Card>
      <CardContent className="grid gap-3 p-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">Fix layout</span>
          <span className="text-muted-foreground text-xs">
            Checks every compose scene for text that overflows, is cut off,
            leaves the safe area or lands on other elements, and suggests
            changes to x, y, w, size or scale.
          </span>
          <div className="ml-auto flex gap-1">
            <Button
              size="sm"
              onClick={() => fix.mutate({ episode: draft })}
              disabled={fix.isPending}
            >
              {fix.isPending ? <Loader2 className="animate-spin" /> : <Wand2 />}
              {result ? "Check again" : "Check the layout"}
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
              {count(result.before) === 0 ? (
                <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="size-4" />
                  No text issues: nothing to fix.
                </span>
              ) : (
                `${count(result.before)} text issue(s) found; ${count(result.after)} left after ${result.fixes.length} fix(es) in ${result.rounds} round(s).`
              )}
            </p>
            {result.fixes.length > 0 && (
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
                    onClick={() => {
                      onUse(result.json);
                      fix.reset();
                    }}
                  >
                    Use these changes
                  </Button>
                  <span className="text-muted-foreground text-xs">
                    They go into the draft; check them in Preview, then Save.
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
