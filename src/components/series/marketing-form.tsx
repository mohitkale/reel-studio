"use client";

import { useState } from "react";
import { z } from "zod";
import { apiGet } from "@/lib/api-client";
import { growth } from "./remix";
import { marketingSchema, channels, treatments } from "@/storyboard/marketing";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { performances, reactionSchema } from "@/series/reaction";

const styles = ["classic", "round", "thick", "robot", "chibi"] as const;
const master = z.looseObject({
  title: z.string(),
  format: z.enum(["9:16","16:9","1:1"]).optional(),
  pack: z.looseObject({
    marketing: marketingSchema,
    promo: z.looseObject({ character:z.string() }),
    cast: z.array(z.looseObject({ id:z.string(), name:z.string(), voiceId:z.string(), style:z.enum(styles).optional() })).min(2),
  }),
  scenes: z.array(z.looseObject({
    narration: z.string(), headline: z.string(),
    staging: z.looseObject({ reaction:reactionSchema.optional() }),
  })).length(5),
});
type Master = z.infer<typeof master>;
export function readMarketing(text: string) {
  if (!text.includes('"marketing"')) return;
  try { return master.safeParse(JSON.parse(text)).data; }
  catch { return; }
}

function revise(source: Master, form: FormData) {
  const board = structuredClone(source);
  const { pack } = board;
  const text = (key:string) => String(form.get(key) ?? "").trim();
  const lines = (key:string) => text(key).split(/\r?\n/).map(t=>t.trim()).filter(Boolean);
  board.title = text("product");
  board.format = master.shape.format.parse(text("format"));
  board.scenes.forEach((s,i) => {
    const value = text("line" + i);
    if (s.narration !== value) s.headline = s.narration = value;
  });
  const reaction = board.scenes[0]!.staging.reaction;
  if (reaction) reaction.id = reactionSchema.shape.id.parse(text("reaction"));
  for (const actor of pack.cast) {
    actor.name = text("name-" + actor.id);
    actor.voiceId = text("voice-" + actor.id);
    const style = text("style-" + actor.id);
    if (style) actor.style = z.enum(styles).parse(style);
    else delete actor.style;
  }
  const refs = Array.from({length:8},(_,i) => ({
    label:text("label"+i) || "Ad " + (i+1), text:text("reference"+i),
  })).filter(r=>r.text);
  const results = lines("results").map(row => {
    const columns = row.split(",").map(v=>v.trim());
    if (columns.length !== 6 || columns.some(v=>!v)) throw new Error("Use six values in every measurement row.");
    const [day,platform,hours,views,clicks,signups] = columns;
    return { day:Number(day), platform, hours:Number(hours), views:Number(views), clicks:Number(clicks), signups:Number(signups) };
  });
  const parsed = marketingSchema.safeParse({
    audience:text("audience"), start:text("start"), days:Number(text("days")),
    mix:form.getAll("mix"), platforms:form.getAll("platforms"), test:text("test") || undefined,
    hooks:lines("hooks"), calls:lines("calls"), tags:text("tags").split(/[,\s]+/).filter(Boolean),
    references:refs, metric:text("metric"), results,
    quote:text("words") ? { words:text("words"), credit:text("credit"), permission:form.has("permission") } : undefined,
    clipper:{ topics:text("topics").split(",").map(t=>t.trim()).filter(Boolean), count:Number(text("count")),
      minSeconds:Number(text("min")), maxSeconds:Number(text("max")), reframe:text("reframe") },
  });
  if (!parsed.success) {
    const problem = parsed.error.issues[0]!;
    throw new Error(problem.path.join(" · ") + " — " + problem.message);
  }
  pack.marketing = parsed.data;
  return board;
}

const grid = "grid min-w-0 gap-3 sm:grid-cols-2";
const group = "grid min-w-0 gap-3 rounded-lg border p-3";
const labels = ["Opening", "First step", "Second step", "Result", "Call to action"];

function ReferenceText({ index, initial, dirty }: {index:number; initial?:string; dirty:()=>void}) {
  const [text, setText] = useState(initial ?? "");
  const [files, setFiles] = useState<{id:string; name:string}[]>();
  const [busy, wait] = useState(false);
  const [note, tell] = useState("");
  async function load(id?:string) {
    wait(true);
    tell("");
    try {
      if (!id) {
        const {recordings} = await apiGet<{recordings:{id:string;name:string;status:string}[]}>("/api/recordings");
        const ready = recordings.filter(f=>f.status === "ready");
        setFiles(ready);
        if (!ready.length) tell("Import an ad in Recordings and finish local transcription first.");
      } else {
        const result = await growth<{text:string;truncated:boolean}>({action:"adTranscript",recordingId:id});
        setText(result.text);
        dirty();
        if (result.truncated) tell("Showing the first 3,000 characters. Review the excerpt.");
      }
    } catch (e) { tell(e instanceof Error ? e.message : "Unable to read this recording."); }
    finally { wait(false); }
  }
  return <>
    <label>Ad {index+1} transcript<Textarea name={"reference"+index} readOnly={busy} maxLength={3000}
      value={text} onChange={e=>setText(e.target.value)}/></label>
    {!text && (!files?.length
      ? <Button variant="outline" type="button" disabled={busy} onClick={()=>void load()}>Use a local ad transcript</Button>
      : <NativeSelect value="" aria-label={"Choose recording for ad "+(index+1)} disabled={busy}
          onChange={e=>void load(e.target.value)}>
          <option value="">Choose a recording</option>
          {files.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
        </NativeSelect>)}
    {note && <p role="status">{note}</p>}
  </>;
}

export function MarketingForm({ source, apply, dirty, busy, error }: {
  source: Master; apply:(board:Master)=>void; dirty:()=>void; busy:boolean; error:(message:string)=>void;
}) {
  const m = source.pack.marketing;
  const reaction = source.scenes[0]?.staging.reaction;
  return <form onChange={dirty} onSubmit={event=>{
    event.preventDefault();
    try { apply(revise(source,new FormData(event.currentTarget))); }
    catch (e) { error(e instanceof Error ? e.message : "Check your brief."); }
  }}>
    <fieldset disabled={busy} className="grid min-w-0 gap-3">
      <div className={grid}>
        <label>Product<Input name="product" required maxLength={26} defaultValue={source.title}/></label>
        <label>Audience<Input name="audience" required maxLength={60} defaultValue={m.audience}/></label>
      </div>
      <label>Video frame<NativeSelect name="format" defaultValue={source.format ?? "9:16"}>
        <option value="9:16">Portrait · 9:16</option><option value="16:9">Landscape · 16:9</option>
        <option value="1:1">Square · 1:1</option>
      </NativeSelect></label>
      <div className={group}>
        {source.scenes.map((s,i)=><label key={i}>{labels[i]}
          <Input name={"line"+i} required maxLength={60} defaultValue={s.narration}/></label>)}
        <details>
          <summary className="cursor-pointer font-medium">Creator voices and reactions</summary>
          {source.pack.cast.map(actor => <div className="my-3 grid gap-2 sm:grid-cols-3" key={actor.id}>
            <label>{actor.id===source.pack.promo.character ? "Reactor" : "Creator"}
              <Input name={"name-"+actor.id} required maxLength={24} defaultValue={actor.name}/></label>
            <label>Kokoro voice<Input name={"voice-"+actor.id} required defaultValue={actor.voiceId}/></label>
            <label>Style<NativeSelect name={"style-"+actor.id} defaultValue={actor.style ?? ""}>
              <option value="">Use episode style</option>
              {styles.map(s=><option key={s}>{s}</option>)}</NativeSelect></label>
          </div>)}
          {reaction && <label>Opening reaction<NativeSelect name="reaction" defaultValue={reaction.id}>
            {performances.map(p=><option key={p.id} value={p.id}>{p.intent}</option>)}</NativeSelect></label>}
          <p className="mt-2 text-muted-foreground">For real footage, save the promo and use Replace footage in Storyboard. Only use clips with permission.</p>
        </details>
      </div>
      <div className={grid}>
        <label>Start date<Input type="date" name="start" required defaultValue={m.start}/></label>
        <label>Days<Input type="number" name="days" min={1} max={30} required defaultValue={m.days}/></label>
      </div>
      <fieldset><legend>Rotate through</legend><div className="flex flex-wrap gap-3">
        {[...m.mix,...treatments.filter(t=>!m.mix.includes(t))].map(t=>
          <label key={t}><input type="checkbox" value={t} name="mix" defaultChecked={m.mix.includes(t)}/> {t}</label>)}
      </div></fieldset>
      <fieldset><legend>Prepare copy for</legend><div className="flex flex-wrap gap-3">
        {[...m.platforms,...channels.filter(t=>!m.platforms.includes(t))].map(t=>
          <label key={t}><input type="checkbox" value={t} name="platforms" defaultChecked={m.platforms.includes(t)}/> {t}</label>)}
      </div></fieldset>
      <details className={group}>
        <summary className="cursor-pointer font-medium">Testimonial · Verbatim, with permission</summary>
        <label>Customer’s words<Input name="words" maxLength={60} defaultValue={m.quote?.words}/></label>
        <label>Public credit<Input name="credit" maxLength={24} defaultValue={m.quote?.credit}/></label>
        <label><input type="checkbox" name="permission" defaultChecked={m.quote?.permission}/> I have permission to use this quote and credit.</label>
      </details>
      <details className={group}>
        <summary className="cursor-pointer font-medium">Hooks, closing lines and A/B tests</summary>
        <label>Vary<NativeSelect name="test" defaultValue={m.test ?? ""}>
          <option value="">Explore the mix</option><option value="opening">Opening only</option><option value="cta">Call to action only</option>
        </NativeSelect></label>
        <p>For A/B, choose one treatment. A uses the script. B uses the first different line below or a generated alternative.</p>
        <label>Alternative openings · one per line<Textarea name="hooks" defaultValue={m.hooks?.join("\n")}/></label>
        <label>Alternative closing lines · one per line<Textarea name="calls" defaultValue={m.calls?.join("\n")}/></label>
        <label>Tags · comma separated<Input name="tags" defaultValue={m.tags?.join(", ")}/></label>
      </details>
      <details className={group}>
        <summary className="cursor-pointer font-medium">Ad inspiration · Analyze supplied copy</summary>
        <p>Paste ad text or transcripts. Only structure and overlap are analyzed. References stay in this master file.</p>
        {Array.from({length:Math.max(2, Math.min(8,(m.references?.length ?? 0)+1))},(_,i)=>
          <div key={i}>
            <label>Ad {i+1} label<Input name={"label"+i} maxLength={60} defaultValue={m.references?.[i]?.label}/></label>
            <ReferenceText index={i} dirty={dirty} initial={m.references?.[i]?.text}/>
          </div>)}
      </details>
      <details className={group}>
        <summary className="cursor-pointer font-medium">Social results · Compare equal windows</summary>
        <NativeSelect aria-label="Conversion rate" name="metric" defaultValue={m.metric}>
          <option value="clicks/views">Clicks per view</option><option value="signups/clicks">Signups per click</option>
        </NativeSelect>
        <label>Day, platform, hours, views, clicks, signups
          <Textarea name="results" placeholder="1,shorts,48,500,40,6" defaultValue={m.results?.map(r=>[r.day,r.platform,r.hours,r.views,r.clicks,r.signups].join(",")).join("\n")}/></label>
      </details>
      <details className={group}>
        <summary className="cursor-pointer font-medium">Smart Clipper settings</summary>
        <label>Topics · comma separated<Input name="topics" defaultValue={m.clipper?.topics?.join(", ")}/></label>
        <div className="grid grid-cols-3 gap-2">
          <label>Min seconds<Input type="number" name="min" min="3" max="90" defaultValue={m.clipper?.minSeconds ?? 15}/></label>
          <label>Max seconds<Input type="number" name="max" min="3" max="90" defaultValue={m.clipper?.maxSeconds ?? 45}/></label>
          <label>Clips<Input name="count" type="number" min="1" max="10" defaultValue={m.clipper?.count ?? 3}/></label>
        </div>
        <label>Vertical framing<NativeSelect name="reframe" defaultValue={m.clipper?.reframe}>
          <option value="auto">Automatic motion crop</option><option value="blur">Whole picture</option><option value="fill">Center crop</option>
        </NativeSelect></label>
      </details>
      <Button type="submit">{busy ? "Planning…" : "Apply to JSON and plan campaign"}</Button>
    </fieldset>
  </form>;
}
