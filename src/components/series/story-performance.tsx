"use client";

import { useState } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import { credit, storyShot, type StoryShot } from "@/series/storytime";
import type { WorldSettings } from "@/series/world";
import { Amount } from "./guest-editor";

type Take = NonNullable<StoryShot["take"]>;

function base64(bytes: Uint8Array) {
  let raw = "";
  for (let i=0; i<bytes.length; i+=8192)
    raw += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(raw);
}

async function readRecording(file: File): Promise<Take> {
  if (file.size > 12 * 1024 * 1024) throw new Error("Choose a file up to 12 MiB.");
  const audio = await new OfflineAudioContext(1,1,24000).decodeAudioData(await file.arrayBuffer());
  if (audio.duration < .1 || audio.duration > 30) throw new Error("Choose 0.1 to 30 seconds of audio.");
  const mix = new OfflineAudioContext(1,audio.length,24000);
  const source = mix.createBufferSource();
  source.buffer = audio;
  source.connect(mix.destination);
  source.start();
  const samples = (await mix.startRendering()).getChannelData(0);
  const bytes = new Uint8Array(samples.length*2);
  const view = new DataView(bytes.buffer);
  for (let i=0; i<samples.length; i++)
    view.setInt16(i*2,Math.round(Math.max(-1,Math.min(1,samples[i]!))*32767),true);
  return {pcm:base64(bytes),start:0,end:audio.duration};
}

export function StoryPerformance({shot,edit}:{
  shot: StoryShot;
  edit: (change:Partial<StoryShot>)=>void;
}) {
  const [pending,setPending]=useState<Take>();
  const [error,setError]=useState("");
  const {counter,present,pushIn,take}=shot;
  const portrait=shot.framing!=="full" && shot.framing!=="sheet";
  function save(change: Partial<StoryShot>) {
    const parsed=storyShot.safeParse({...shot,...change});
    if(!parsed.success){setError(parsed.error.issues[0]!.message);return;}
    setError("");
    edit(change);
  }
  return <details className="sm:col-span-2">
    <summary className="cursor-pointer">Performance · camera, gestures and voice</summary>
    <div className="my-3 grid gap-3 sm:grid-cols-2">
      {shot.prop==="box" && <label>Box style
        <NativeSelect value={shot.boxStyle??"gift"} onChange={e=>save({boxStyle:storyShot.shape.boxStyle.parse(e.target.value)})}>
          <option value="gift">Gift wrap</option><option value="shipping">Cardboard and tape</option>
        </NativeSelect>
      </label>}
      {portrait && <>
        {shot.set==="kitchen" && <label>Kitchen counter
          <NativeSelect value={counter?.item??""} onChange={e=>save({counter:e.target.value==="pet-bed"?
            {item:"pet-bed"}:e.target.value==="clear"?{item:"clear"}:undefined})}>
            <option value="">Toaster</option><option value="clear">Clear</option><option value="pet-bed">Pet bed</option>
          </NativeSelect>
        </label>}
        {counter?.item==="pet-bed" && <label>Price tag
          <input className="block rounded-md border p-2" maxLength={8} defaultValue={counter.price}
            onBlur={e=>save({counter:{...counter,price:e.target.value.trim()||undefined}})}/>
        </label>}
        {shot.animal==="kitten" && <Amount label="Meow at (s)" min={0} max={29}
          fallback="No meow" value={shot.meowAt} change={meowAt=>save({meowAt})}/>}
        {shot.prop==="none" && <label>Present with an open hand
          <NativeSelect value={present?present.side??"right":""} onChange={e=>{
            const side=e.target.value;
            save({present:side==="left"||side==="right"?{at:0,until:1.5,...present,side}:undefined});
          }}>
            <option value="">Relaxed</option><option value="left">Left before mirroring</option>
            <option value="right">Right before mirroring</option>
          </NativeSelect>
        </label>}
        {present && <>
          <Amount label="Raise at (s)" min={0} max={29} value={present.at} change={at=>save({present:{...present,at:at!}})}/>
          <Amount label="Lower by (s)" min={.3} max={30} value={present.until} change={until=>save({present:{...present,until:until!}})}/>
        </>}
        <label>Camera push-in
          <NativeSelect value={pushIn?.target??""} onChange={e=>{
            const target=e.target.value;
            save({pushIn:target==="face"||target==="prop"||target==="animal"?
              {at:.5,duration:.4,zoom:2.4,...pushIn,target}:undefined});
          }}>
            <option value="">None</option><option value="face">Face</option>
            {shot.prop!=="none" && <option value="prop">Held object</option>}
            {shot.animal && shot.animal!=="none" && !shot.guest?.keys?.some(k=>k.action==="hop") &&
              <option value="animal">Animal</option>}
          </NativeSelect>
        </label>
        {pushIn && <>
          <Amount label="Move at (s)" min={0} max={29} value={pushIn.at} change={at=>save({pushIn:{...pushIn,at:at!}})}/>
          <Amount label="Move duration (s)" min={.1} max={8} value={pushIn.duration} change={duration=>save({pushIn:{...pushIn,duration:duration!}})}/>
          <Amount label="Final zoom" min={1} max={3.5} value={pushIn.zoom} change={zoom=>save({pushIn:{...pushIn,zoom:zoom!}})}/>
        </>}
      </>}
      <label className="sm:col-span-2">Recorded dialogue for this cut
        <input type="file" accept="audio/*" className="block" onChange={async e=>{
          const file=e.target.files?.[0];
          setPending(undefined);
          setError("");
          if(!file)return;
          try{setPending(await readRecording(file));}
          catch{setError("Choose a playable audio file up to 12 MiB and 30 seconds.");}
        }}/>
      </label>
      <small className="sm:col-span-2">Includes pauses and sound effects. Audio stays in the JSON and travels with it. A recording overrides the selected voice until you remove it.</small>
      {pending && <button type="button" className="underline" onClick={()=>{save({take:pending});setPending(undefined);}}>Use recording ({pending.end.toFixed(2)} s)</button>}
      {take && <button type="button" className="underline" onClick={()=>save({take:undefined})}>Remove recording and use cast voice</button>}
      {error && <p role="alert">{error}</p>}
    </div>
  </details>;
}

export function StoryCredit({settings,shot,locked,change,remove}:{
  settings:WorldSettings; shot:StoryShot; locked:boolean;
  change:(world:WorldSettings,shot:StoryShot)=>void;
  remove:()=>void;
}){
  const [logo,setLogo]=useState<string>();
  const [error,setError]=useState("");
  const brand=settings.credit;
  return <details>
    <summary className="cursor-pointer">Phone layout and branding</summary>
    <fieldset disabled={locked} className="mt-3 grid gap-3">
      <label>9:16 portrait scenes
        <NativeSelect value={settings.portrait??"split"} onChange={e=>change({...settings,portrait:e.target.value==="fill"?"fill":"split"},shot)}>
          <option value="split">Detail and overview</option><option value="fill">Fill the screen</option>
        </NativeSelect>
      </label>
      <label>Creator or brand
        <input className="block rounded-md border p-2" defaultValue={brand?.name} maxLength={44}
          placeholder="Optional" onBlur={e=>{
            const name=e.target.value.trim();
            if(name)change({...settings,credit:{...brand,name}},shot);
            else if(brand)e.target.value=brand.name;
          }}/>
      </label>
      {brand && <>
        <label>End card link
          <input className="block rounded-md border p-2" maxLength={80} defaultValue={brand.link}
            onBlur={e=>change({...settings,credit:{...brand,link:e.target.value.trim()||undefined}},shot)}/>
        </label>
        <Amount label="End card after this shot (s)" min={1} max={8} fallback="None" value={shot.outro}
          change={outro=>change(settings,{...shot,outro})}/>
        <label>Logo
          <input className="block" type="file" accept="image/png" onChange={async e=>{
            setLogo(undefined);
            setError("");
            const file=e.target.files?.[0];
            if(!file)return;
            const parsed=file.size<=270000 && credit.shape.logo.safeParse(base64(new Uint8Array(await file.arrayBuffer())));
            if(parsed && parsed.success)setLogo(parsed.data);
            else setError("Choose a transparent PNG up to 270 KB and 3840 × 2160.");
          }}/>
        </label>
        {logo && <button type="button" className="underline" onClick={()=>{change({...settings,credit:{...brand,logo}},shot);setLogo(undefined);}}>Use logo</button>}
        {brand.logo && <button type="button" className="underline" onClick={()=>change({...settings,credit:{...brand,logo:undefined}},shot)}>Use name instead of logo</button>}
        <button type="button" className="underline" onClick={remove}>Remove watermark and all end cards</button>
        {error && <p role="alert">{error}</p>}
      </>}
    </fieldset>
  </details>;
}
