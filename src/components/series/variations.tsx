"use client";
import * as React from "react";
import { CompareCuts } from "./compare-cuts";
import { CampaignGroups } from "./campaign-factory";
import type { Batch } from "@/library/series-variation-run";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { growth, show } from "./remix";
import type { variationPlan } from "@/library/series-variations";
type Plan = Awaited<ReturnType<typeof variationPlan>>["report"];
export function Variations({ id, initial }: {
  id: string;
  initial?: { plan?: Plan; view?: import("@/library/series-comparison").Comparison; index: number; date: string };
}) {
  const loaded = initial?.plan ?? initial?.view;
  const editor = React.useRef<HTMLButtonElement>(null);
  const [pin, pinTo] = React.useState<string | undefined>(loaded?.revision);
  const [manual, setManual] = React.useState(!initial);
  const [opening, editOpening] = React.useState("Still losing notes?");
  const [text, set] = React.useState(
    show(loaded?.spec ?? {
      version: 1,
      limit: 5,
      mode: "single",
      axes: { opening: ["Still losing notes?"] },
    }),
  );
  const [plan, review] = React.useState<Plan | undefined>(initial?.plan),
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
  const [batch, save] = React.useState<Batch | undefined>(initial?.view),
    [code, identify] = React.useState(initial?.view?.batch ?? "");
  function manage(operation: string, variants?: string[], selected?: string) {
    void run(async () => {
      const b = await growth<Batch>({
        action: "batch",
        id,
        operation,
        variants,
        ...(operation === "start"
          ? { spec: plan?.spec, revision: plan?.revision, batch: plan?.accept }
          : { batch: selected || code || localStorage.getItem("cuts-" + id) }),
      });
      save(b);
      identify(b.batch);
      localStorage.setItem("cuts-" + id, b.batch);
    });
  }
  return (
    <details open={!!initial} className="min-w-0 rounded-lg border p-3 text-sm">
      <summary>Variations · plan and compare</summary>
      <fieldset disabled={busy} className="grid min-w-0 gap-3 pt-3">
        {!initial && <CampaignGroups key={id} id={id} edit={(value, revision) => {
          setManual(false);
          set(value);
          pinTo(revision);
          review(undefined);
          save(undefined);
          identify("");
          editor.current?.focus();
        }} />}
        {manual && <label>Try a second opening against the original
          <Input value={opening} maxLength={120} onChange={(e) => {
            editOpening(e.target.value);
            set(show({ version: 1, limit: 5, mode: "single", axes: { opening: [e.target.value] } }));
            review(undefined);
          }} />
        </label>}
        <details className="space-y-2">
          <summary>Advanced · edit variation JSON</summary>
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
            setManual(false);
            set(e.target.value);
            review(undefined);
          }}
        />
        </details>
        <Button
          ref={editor}
          variant="outline"
          onClick={() =>
            void run(async () => {
              review(undefined);
              review(
                await growth<Plan>({
                  action: "plan",
                  revision: pin,
                  id,
                  spec: JSON.parse(text),
                }),
              );
            })
          }
        >
          Preview variations
        </Button>
        {pin && (
          <Button
            variant="outline"
            onClick={() => {
              pinTo(undefined);
              review(undefined);
            }}
          >
            Clear baseline pin and review current source
          </Button>
        )}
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
        {plan?.accept && (
          <>
            <Button onClick={() => manage("start")}>
              Render approved previews
            </Button>
            <Button type="button" variant="outline"
              onClick={() => manage("status", undefined, plan.accept ?? undefined)}>
              Reopen this group if already rendered
            </Button>
          </>
        )}
        <details>
          <summary>Advanced · open by batch digest</summary>
        <Input
          aria-label="Batch digest"
          placeholder="Batch digest or last opened"
          value={code}
          onChange={(e) => {
            identify(e.target.value);
            save(undefined);
          }}
        />
        </details>
        <Button variant="outline" onClick={() => manage("status")}>
          Open or refresh batch
        </Button>
        {batch && (
          <>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => manage("cancel")}>
                Cancel outstanding
              </Button>
              <Button variant="outline" onClick={() => manage("resume")}>
                Resume batch
              </Button>
            </div>
            <CompareCuts
              initial={initial?.view?.batch === batch.batch ? initial.view : undefined}
              startIndex={initial?.index}
              date={initial?.date}
              onDraft={(value, revision) => {
                review(undefined);
                setManual(false);
                set(value);
                pinTo(revision);
                editor.current?.focus();
              }}
              key={batch.batch}
              id={id}
              batch={batch.batch}
            />
            {batch.rows.map((r) => (
              <div key={r.variant}>
                <b>{r.name}</b> · {r.state} · attempt {r.attempt + 1}
                {r.error && <p>{r.error}</p>}
                {["failed", "missing", "cancelled", "canceled"].includes(
                  r.state,
                ) && (
                  <Button onClick={() => manage("retry", [r.variant])}>
                    Retry this cut
                  </Button>
                )}
              </div>
            ))}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </fieldset>
    </details>
  );
}
