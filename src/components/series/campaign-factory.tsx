"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { campaign } from "@/library/series-campaign";
import { growth, show } from "./remix";

type Reply = Awaited<ReturnType<typeof campaign>>;
const fields = {
  product: ["Product", "One Tray"],
  problem: ["Opening question", "Where did I put that task?"],
  first: ["First demo step", "Drop a note into the tray."],
  next: ["Second demo step", "Drag it to Today."],
  benefit: ["Result", "See every task in one place."],
  call: ["Call to action", "Start with one task."],
};

export function CampaignFactory() {
  const [plan, setPlan] = useState<Reply>();
  const [busy, wait] = useState(false);
  const [error, tell] = useState("");
  return (
    <details className="rounded-xl border p-4">
      <summary className="cursor-pointer text-lg font-semibold">Campaign Factory</summary>
      <p className="my-3 text-sm">Turn one brief into up to 30 days of vertical promos.
        Start with an illustrated demo and add your recording in Storyboard.
        Dates are planning suggestions. Nothing is published.</p>
      <form
        onChange={() => { setPlan(undefined); tell(""); }}
        onSubmit={async (event) => {
          event.preventDefault();
          const values = Object.fromEntries(new FormData(event.currentTarget));
          wait(true);
          tell("");
          try {
            setPlan(await growth<Reply>({
              action: "campaign",
              brief: { ...values, days: Number(values.days) },
              accept: plan && "accept" in plan ? plan.accept : undefined,
            }));
          } catch (e) {
            tell(String(e));
          } finally {
            wait(false);
          }
        }}
      >
        <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
          {Object.entries(fields).map(([key, [label, sample]]) => (
            <label key={key}>{label}
              <Input required name={key} placeholder={sample} maxLength={key === "product" ? 26 : 60} />
            </label>
          ))}
          <label>Start date<Input required type="date" name="start" /></label>
          <label>Days<Input required type="number" name="days" min="1" max="30" defaultValue="30" /></label>
          {plan && <div className="max-h-64 overflow-auto rounded-lg border p-3 text-sm sm:col-span-2">
            {plan.batches.map((b, i) => (
              <div key={i} className="mb-2">
                <strong>Group {i + 1}</strong>
                {b.rows?.map((row) => <p key={row.name}>
                  {row.name.slice(0, 10)} · {row.changes.opening} · {row.changes.reaction}
                </p>)}
              </div>
            ))}
            {"warnings" in plan && plan.warnings.map((w) => <p key={w}>{w}</p>)}
          </div>}
          {plan && "id" in plan && plan.id ? (
            <Link className="underline sm:col-span-2" href={"/series/" + plan.id}>
              Open saved promo → Storyboard → Variations → Load campaign
            </Link>
          ) : <Button type="submit">{busy ? "Preparing…" : plan ? "Save editable campaign" : "Preview calendar"}</Button>}
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}

export function CampaignGroups({ id, edit }: {
  id: string;
  edit: (spec: string, revision: string) => void;
}) {
  const [value, load] = useState<Reply>();
  const [error, tell] = useState("");
  const revision = value && "revision" in value ? value.revision : undefined;
  return (
    <div className="grid gap-2">
      <Button type="button" variant="outline" onClick={async () => {
        tell("");
        try {
          load(await growth<Reply>({ action: "calendar", id }));
        } catch (e) {
          tell(String(e));
        }
      }}>Load campaign</Button>
      {value && revision && <>
        <p>Choose a group to replace the plan below. Review the hooks, then preview variations.</p>
        {value.batches.map((spec, i) => (
          <Button type="button" key={i} variant="outline" onClick={() => edit(show(spec), revision)}>
            Group {i + 1} · {spec.rows?.[0]?.name.slice(0, 10)} · {spec.rows?.length} cuts
          </Button>
        ))}
      </>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
