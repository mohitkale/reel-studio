"use client";

import { useState } from "react";
import type { marketingPlan } from "@/series/marketing";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { growth, show } from "./remix";
import { MarketingForm, readMarketing } from "./marketing-form";
import { MarketingHighlights } from "./marketing-highlights";

type Report = ReturnType<typeof marketingPlan> & { warnings: string[] };
const percent = (rate: number | null) => rate === null ? "no observations" : (rate * 100).toFixed(2) + "%";
function Download({ name, value, label }: { name:string; value:unknown; label:string }) {
  return <Button variant="outline" type="button" onClick={()=>{
    const a = document.createElement("a");
    a.download = name + ".json";
    a.href = URL.createObjectURL(new Blob([show(value) + "\n"],{ type:"application/json" }));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }}>{label} ↓</Button>;
}

export function MarketingEditor({ input, onEdit, busy, saved }: {
  input: string; onEdit:(value:string)=>void; busy:boolean; saved:boolean;
}) {
  const [review, setReview] = useState<{ input:string; data:Report; platform:string }>();
  const [pending, wait] = useState(false);
  const [dirty, mark] = useState(false);
  const [backup, store] = useState("");
  const [error, tell] = useState("");
  const source = readMarketing(input);
  const plan = review?.input === input && !dirty ? review.data : undefined;
  const active = plan?.posts.find(p => p.platform === review?.platform);
  async function preview(value:string, day:number, platform:string) {
    wait(true);
    tell("");
    try {
      const data = await growth<Report>({ action:"marketing", storyboard:JSON.parse(value), day, platform });
      if (input !== value) onEdit(value);
      mark(false);
      setReview({ input:value, data, platform });
    } catch (e) { tell(e instanceof Error ? e.message : "Unable to plan this campaign."); }
    finally { wait(false); }
  }
  if (!source) return backup ? <Button type="button" variant="outline" disabled={busy}
    onClick={()=>{onEdit(backup);store("");}}>Return to campaign master · discard cut edits</Button> : null;
  return <section className="grid min-w-0 gap-3 rounded-xl border bg-card p-4 text-sm" aria-label="Marketing Studio">
    <div>
      <h3 className="text-lg font-semibold">Marketing Studio</h3>
      <p className="text-muted-foreground">Make a campaign from five lines. Plan locally, then choose a day to open in the editor. Nothing posts automatically.</p>
    </div>
    <MarketingForm key={input} source={source} busy={busy || pending} error={tell}
      dirty={()=>{mark(true);tell("");}}
      apply={board=>void preview(show(board),1,board.pack.marketing.platforms[0]!)} />
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {dirty && <p role="status">Apply the changes above before saving the storyboard or editing its JSON.</p>}
    {plan && active && <div className="grid min-w-0 gap-3 rounded-lg bg-muted/50 p-3">
      <strong>{plan.days.length} days · {plan.posts.length} platforms</strong>
      <label>Planned cut<NativeSelect disabled={pending} value={plan.cut.day}
        onChange={e=>void preview(input,Number(e.target.value),active.platform)}>
        {plan.days.map(d=><option key={d.day} value={d.day}>{d.date} · {d.treatment} · {d.version} · {d.hook}</option>)}
      </NativeSelect></label>
      <ol className="list-decimal space-y-1 pl-5">
        {plan.storyboard.scenes.map((scene,i)=><li key={i}>{scene.narration}</li>)}
      </ol>
      {plan.warnings.map((w,i)=><p key={i}>{w}</p>)}
      {plan.inspiration.patterns.map((p,i)=><div key={i}>
        <strong>{p.label}</strong> · {p.words} words · {p.opening} · {p.evidence} · {p.close}
        {!!p.overlaps.length && <p role="alert">Check repeated wording in scenes {p.overlaps.join(", ")}.</p>}
      </div>)}
      {plan.inspiration.briefs.map(b=><details key={b.direction}>
        <summary className="cursor-pointer font-medium">{b.direction}</summary>
        <p>{b.audience} · {b.hook}</p><p>{b.demonstrate.join(" → ")}</p><p>{b.call}</p>
      </details>)}
      <label>Social copy<NativeSelect value={active.platform} disabled={pending}
        onChange={e=>void preview(input,plan.cut.day,e.target.value)}>
        {plan.posts.map(p=><option key={p.platform}>{p.platform}</option>)}
      </NativeSelect></label>
      <strong>{active.title}</strong>
      <Textarea readOnly aria-label="Post caption" rows={5} value={active.caption} onFocus={e=>e.target.select()} />
      <p>Tags · {active.tags.join(", ")}</p>
      {plan.insights.map(group=><article key={group.platform+group.hours} className="rounded-lg border bg-card p-3">
        <strong>{group.platform} · {group.hours}h · {group.metric}</strong>
        <p>{group.overall.posts} posts · {percent(group.overall.rate)}</p>
        {"a" in group && group.a && group.b && <p>A {percent(group.a.rate)} · B {percent(group.b.rate)}</p>}
        <p>{group.advice}</p>
      </article>)}
      <div className="flex flex-wrap gap-2">
        <Download value={source} name="campaign-master" label="Master JSON" />
        <Download value={plan.days} name="calendar" label="Calendar" />
        <Download value={plan.posts} name={"posts-day-"+plan.cut.day} label="Social kit" />
        <Download value={plan.storyboard} name={"day-"+plan.cut.day} label="Cut JSON" />
      </div>
      {saved && <p>Download a master copy first. Opening a cut keeps the current episode’s pinned footage. Saving the cut will replace this episode.</p>}
      <Button type="button" disabled={busy || pending} onClick={()=>{
        store(input); onEdit(show(plan.storyboard));
      }}>Open day {plan.cut.day} in editor</Button>
    </div>}
    {!dirty && source.pack.marketing.clipper && <MarketingHighlights key={input} input={input} />}
  </section>;
}
