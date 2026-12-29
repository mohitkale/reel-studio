"use client";
import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import marketingStarter from "../../../examples/series/growth/marketing.json";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { performances } from "@/series/reaction";
import { Input } from "@/components/ui/input";
import type { campaign } from "@/library/series-campaign";
import { growth, show } from "./remix";

type Reply = Awaited<ReturnType<typeof campaign>>;
const MarketingPanel = dynamic(() => import("./compile-panel").then(m => m.CompilePanel));
const fields = {
  product: ["Product", "One Tray"],
  problem: ["Opening question", "Where did I put that task?"],
  first: ["First demo step", "Drop a note into the tray."],
  next: ["Second demo step", "Drag it to Today."],
  benefit: ["Result", "See every task in one place."],
  call: ["Call to action", "Start with one task."],
};

export function CampaignFactory({ expanded = false }: { expanded?: boolean }) {
  const [studio, showStudio] = useState(false);
  const [opened, remember] = useState(false);
  const router = useRouter();
  const cache = useQueryClient();
  const [mode, changeMode] = useState("explore");
  const testing = mode !== "explore";
  const [plan, setPlan] = useState<Reply>();
  const [busy, wait] = useState(false);
  const [error, tell] = useState("");
  return (
    <details open={expanded} className="rounded-xl border p-4">
      <summary className="cursor-pointer text-lg font-semibold">Campaign Factory</summary>
      <Button type="button" variant="outline" className="my-3" aria-pressed={studio}
        onClick={()=>{remember(true);showStudio(!studio);}}>{studio ? "Back to quick campaign" : "Open Marketing Studio"}</Button>
      {opened && <div hidden={!studio}><MarketingPanel source={marketingStarter} /></div>}
      <div hidden={studio}>
      <p className="my-3 text-sm">Turn one brief into up to 30 days of vertical promos.
        Start with an illustrated demo and add your recording in Storyboard.
        Dates are planning suggestions. Nothing is published.</p>
      <form
        onChange={() => { setPlan(undefined); tell(""); }}
        onSubmit={async (event) => {
          event.preventDefault();
          const { alternate, reaction, otherReaction, metric, hours, ...values } =
            Object.fromEntries(new FormData(event.currentTarget));
          const test = testing
            ? { factor: mode, alternate, reaction, otherReaction, metric, hours: Number(hours) }
            : undefined;
          wait(true);
          tell("");
          try {
            const response = await growth<Reply>({
              action: "campaign",
              brief: { ...values, days: Number(values.days), test },
              accept: plan && "accept" in plan ? plan.accept : undefined,
            });
            setPlan(response);
            if ("id" in response && response.id) {
              void cache.invalidateQueries({ queryKey: ["series-episodes"] });
              router.push("/series/" + response.id + "?campaign=1");
            }
          } catch (e) {
            tell(String(e));
          } finally {
            wait(false);
          }
        }}
      >
        <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2">What do you want to learn?
            <NativeSelect value={mode} onChange={(e) => changeMode(e.target.value)}>
              <option value="explore">Explore different openings and reactions</option>
              <option value="opening">Test two opening lines</option>
              <option value="reaction">Test two animated reactions</option>
            </NativeSelect>
          </label>
          <p className="text-muted-foreground text-sm sm:col-span-2">
            {testing
              ? "Keep the demo, voice and call to action fixed. Alternate A and B on one platform. Measure at least 3 posts per option over the same window, 6 posts total. The result shows an observed lead, not proof of cause."
              : "Each day gets a different combination. Choose a test to measure one change at a time."}
          </p>
          {Object.entries(fields).map(([key, [label, sample]]) => (
            <label key={key}>{label}
              <Input required name={key} placeholder={sample} maxLength={key === "product" ? 26 : 60} />
            </label>
          ))}
          <label>Start date<Input required type="date" name="start" /></label>
          <label>Days<Input key={mode} required type="number" name="days" min={testing ? 6 : 1} max="30" defaultValue={testing ? 6 : 30} /></label>
          {testing && <>
            {mode === "opening" && <label>Opening B (the question above is A)
              <Input name="alternate" required maxLength={60} />
            </label>}
            {["reaction", ...(mode === "reaction" ? ["otherReaction"] : [])].map((key, i) => (
              <label key={key}>{mode === "opening" ? "Fixed animated reaction" : "Reaction " + (i ? "B" : "A")}
                <NativeSelect name={key} defaultValue={i ? "aha" : "desk-sigh"}>
                  {performances.map((r) => <option key={r.id} value={r.id}>{r.intent} · {r.id}</option>)}
                </NativeSelect>
              </label>
            ))}
            <label>Success measure
              <NativeSelect name="metric">
                <option value="signups/visits">Signups per visit</option>
                <option value="clicks/views">Clicks per view</option>
                <option value="downloads/visits">Downloads per visit</option>
              </NativeSelect>
            </label>
            <label>Hours after each post<Input type="number" name="hours" min="1" max="87600" defaultValue="48" required /></label>
          </>}
          {plan && <div className="max-h-64 overflow-auto rounded-lg border p-3 text-sm sm:col-span-2">
            {plan.days.map((row) => <p key={row.date}>
              {row.date} · {testing && row.name + " · "}{row.changes.opening} · {row.changes.reaction}
            </p>)}
            {"warnings" in plan && plan.warnings.map((w) => <p key={w}>{w}</p>)}
          </div>}
          {plan && "id" in plan && plan.id ? (
            <Link className="underline sm:col-span-2" href={"/series/" + plan.id + "?campaign=1"}>
              Open saved campaign
            </Link>
          ) : <Button type="submit">{busy ? "Preparing…" : plan ? "Save editable campaign" : "Preview calendar"}</Button>}
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
      </div>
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
