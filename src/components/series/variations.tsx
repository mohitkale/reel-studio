"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { growth, show } from "./remix";
import type { variationPlan } from "@/library/series-variations";
type Plan = Awaited<ReturnType<typeof variationPlan>>["report"];
export function Variations({ id }: { id: string }) {
  const [text, set] = React.useState(
    show({
      version: 1,
      limit: 5,
      mode: "single",
      axes: { opening: ["Still losing notes?"] },
    }),
  );
  const [plan, review] = React.useState<Plan>(),
    [error, tell] = React.useState(""),
    [busy, wait] = React.useState(false);
  async function run(fn: () => Promise<void>) {
    wait(true);
    tell("");
    try {
      await fn();
    } catch (e) {
      tell(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <details className="min-w-0 rounded-lg border p-3 text-sm">
      <summary>Variations · plan and compare</summary>
      <fieldset disabled={busy} className="grid min-w-0 gap-3 pt-3">
        <p>
          Use single for one change per cut, grid for combinations, or rows for
          named changes. Edit opening, reaction, caption, voice, camera or
          aspect.
        </p>
        <Textarea
          aria-label="Variation plan"
          value={text}
          rows={8}
          onChange={(e) => {
            set(e.target.value);
            review(undefined);
          }}
        />
        <Button
          variant="outline"
          onClick={() =>
            void run(async () => {
              review(undefined);
              review(
                await growth<Plan>({
                  action: "plan",
                  id,
                  spec: JSON.parse(text),
                }),
              );
            })
          }
        >
          Preview variations
        </Button>
        {plan && (
          <>
            <p>
              {plan.total} cuts · about {Math.ceil(plan.seconds)} seconds
            </p>
            {plan.issues.map((s, i) => (
              <p role="alert" key={i}>
                {s}
              </p>
            ))}
            {plan.rows.map((r, i) => (
              <div key={i}>
                <strong>{i ? r.name : "Baseline · " + r.name}</strong>
                <p>
                  {r.diff
                    .map((d) => d.field + " " + d.from + " → " + d.to)
                    .join(", ")}
                </p>
              </div>
            ))}
            <details>
              <summary>Revision, resource estimates and files</summary>
              <pre className="break-all whitespace-pre-wrap">{show(plan)}</pre>
            </details>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </fieldset>
    </details>
  );
}
