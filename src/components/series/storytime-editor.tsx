"use client";

import { useState } from "react";
import { Amount, GuestEditor } from "./guest-editor";
import { StoryPerformance } from "./story-performance";
import { NativeSelect } from "@/components/ui/native-select";
import { builds, cel, drawingKey, effects, expressions, framings, hairstyles, poses, reveals,
  storyShot, transitions, wardrobes, type ModelSheet, type StoryShot } from "@/series/storytime";

type Key = StoryShot["keys"][number];

function Choice<T extends string>({label, value, options, change}:{
  label:string; value:T; options:readonly T[]; change:(next:T)=>void;
}) {
  return <label>{label}
    <NativeSelect value={value} onChange={e=>{
      const next=options.find(v=>v===e.target.value);
      if(next!==undefined) change(next);
    }}>
      {options.map(v=><option key={v} value={v}>{v || "None"}</option>)}
    </NativeSelect>
  </label>;
}

function Artwork({drawing, update}:{drawing:Key; update:(change:Partial<Key>)=>void}) {
  const [image,setImage]=useState("");
  const [error,setError]=useState("");
  function choose(input:HTMLInputElement) {
    setImage("");
    setError("");
    const file=input.files?.[0];
    if (!file) return;
    const invalid="Choose a PNG up to 135 KB and 3840 × 2160.";
    if(file.size>135000) return setError(invalid);
    const reader=new FileReader();
    reader.onload=()=>{
      if(input.files?.[0]!==file) return;
      const result=cel.safeParse(String(reader.result).split(",")[1]);
      if(result.success) setImage(result.data);
      else setError(invalid);
    };
    reader.onerror=()=>setError("Could not read this file.");
    reader.readAsDataURL(file);
  }
  return <details className="sm:col-span-2">
    <summary className="cursor-pointer">{drawing.cel?"Custom drawing attached":"Use a local drawing"}</summary>
    <p className="my-2 text-xs">A 16:9 PNG replaces the entire picture until the next key. It travels inside your JSON.</p>
    <input type="file" accept="image/png" aria-label="Local drawing" onChange={e=>choose(e.currentTarget)}/>
    {error && <p role="alert">{error}</p>}
    {image && <button type="button" className="underline" onClick={()=>update({cel:image})}>Use PNG</button>}
    {drawing.cel && <button type="button" className="ml-2 underline" onClick={()=>update({cel:undefined})}>Restore built-in drawing</button>}
  </details>;
}

export function StorytimeEditor({shot, sheet, name, busy, locked, supporting, transfer, onChange, onStyle}:{
  supporting?:boolean; transfer?:boolean;
  shot:StoryShot; sheet:ModelSheet; name:string; busy:boolean; locked:boolean;
  onChange:(value:StoryShot)=>void; onStyle:(value:ModelSheet)=>void;
}) {
  const [index,setIndex]=useState(0);
  const {keys}=shot;
  const i=Math.min(index,keys.length-1);
  const key=keys[i]!;
  const last=keys[keys.length-1]!;
  const edit=(change:Partial<StoryShot>)=>{
    const next={...shot,...change};
    if(next.prop!=="box") delete next.boxStyle;
    if(next.prop!=="none") delete next.present;
    if(next.animal!=="kitten") delete next.meowAt;
    if(next.set!=="kitchen") delete next.counter;
    if(next.prop==="none" && next.pushIn?.target!=="face") delete next.pushIn;
    if(next.framing==="full" || next.framing==="sheet"){
      delete next.present;
      delete next.pushIn;
      delete next.counter;
      delete next.meowAt;
    }
    onChange(next);
  };
  const style=(change:Partial<ModelSheet>)=>onStyle({...sheet,...change});
  const update=(change:Partial<Key>)=>edit({keys:keys.map((k,n)=>n===i?{...k,...change}:k)});
  const fields=storyShot.shape;
  return <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
    <legend className="mb-2 font-semibold">Storytime · {name}</legend>
    {!supporting && <>
    <Choice label="Room" value={shot.set} options={fields.set.options} change={set=>edit({set})}/>
    <Choice label="Framing" value={shot.framing} options={framings} change={framing=>edit(
      framing==="full"?{framing}:{framing,animals:undefined,...(shot.guest?.x!==undefined?{animal:undefined,guest:undefined}:{})})}/>
    {shot.framing==="full"?
      <Choice label="Ball artwork" value={shot.ballArt??"basketball"} options={fields.ballArt.unwrap().options} change={ballArt=>edit({ballArt})}/>:
      <Choice label="Facing" value={shot.facing??"right"} options={fields.facing.unwrap().options} change={facing=>edit({facing})}/>}
    {!transfer && <>
    <Choice label="Held object" value={shot.prop} options={fields.prop.options} change={prop=>edit(prop==="none"?
      {prop,animal:undefined,guest:undefined,hands:undefined,dynamics:undefined,keys:keys.map(k=>({...k,reveal:undefined,squeeze:undefined}))}:
      prop==="pot"?{prop,guest:undefined,dynamics:undefined,keys:keys.map(k=>({...k,squeeze:undefined}))}:
      {prop,guest:shot.guest && {...shot.guest,x:undefined}})}/>
    {shot.prop!=="none" && <>
    <Choice label="Hold with" value={shot.hands??"both"} options={fields.hands.unwrap().options} change={hands=>edit({hands})}/>
    <small className="self-center text-muted-foreground">Left and right refer to the character’s hands.</small>
    {shot.framing!=="sheet" && (shot.prop==="mug" || shot.prop==="box") && <>
      {([
        ["mass","Object mass",.2,5,shot.prop==="mug"?"0.85":"1.55"],
        ["bounce","Bounce",0,.9,"0.16"],
        ["releaseAt","Release at (s)",.1,29,"Carry through cut"],
      ] as const).map(([field,label,min,max,fallback])=>
        <Amount key={field} label={label} min={min} max={max} fallback={fallback} value={shot.dynamics?.[field]}
          change={value=>edit({dynamics:{...shot.dynamics,[field]:value}})}/>
      )}
      <small className="self-center text-muted-foreground">Time the release from the start of this shot. Use the place pose to lower the object first.</small>
    </>}
    </>}
    </>}
    {(shot.prop!=="none" || shot.framing==="full") && <GuestEditor shot={shot} edit={edit}/>}
    <StoryPerformance shot={shot} edit={edit}/>
    <label>Drawings per second
      <NativeSelect value={shot.fps??12} onChange={e=>edit({fps:fields.fps.parse(Number(e.target.value))})}>
        {[12,15,24].map(n=><option key={n}>{n}</option>)}
      </NativeSelect>
    </label>
    <label><input type="checkbox" checked={!!shot.messy} onChange={e=>edit({messy:e.target.checked})}/> Start with foam</label>
    </>}
    <details className="sm:col-span-2">
      <summary className="cursor-pointer">Character sheet · all {name} shots</summary>
      {locked && <p>Unlock this actor’s other Storytime scenes to change the shared design.</p>}
      <fieldset disabled={locked} className="mt-2 grid gap-3 sm:grid-cols-2">
        <Choice label="Hairstyle" value={sheet.hair} options={hairstyles} change={hair=>style({hair})}/>
        <Choice label="Outfit" value={sheet.outfit} options={wardrobes} change={outfit=>style({outfit})}/>
        <Choice label="Build" value={sheet.build??"regular"} options={builds} change={build=>style({build})}/>
        <label>Hair color <input type="color" value={sheet.hairColor??"#402438"} onChange={e=>style({hairColor:e.target.value})}/></label>
        <label>Accent <input type="color" value={sheet.accent??"#ffcc51"} onChange={e=>style({accent:e.target.value})}/></label>
        <label><input type="checkbox" checked={!!sheet.glasses} onChange={e=>style({glasses:e.target.checked})}/> Glasses</label>
        <label><input type="checkbox" checked={sheet.freckles!==false} onChange={e=>style({freckles:e.target.checked})}/> Freckles</label>
      </fieldset>
    </details>
    {shot.framing==="sheet"?<p className="sm:col-span-2">Preview six poses together. Change framing to see the performance.</p>:<>
      <label>Drawing
        <NativeSelect value={i} onChange={e=>setIndex(Number(e.target.value))}>
          {keys.map((k,n)=><option key={k.at} value={n}>{k.at}s · {k.pose} · {k.face}</option>)}
        </NativeSelect>
      </label>
      <label>Time in seconds
        <input type="number" step="any" disabled={!i} key={i+"-"+key.at} defaultValue={key.at}
          className="block h-9 w-full rounded-md border px-2" onBlur={e=>{
            const at=e.currentTarget.valueAsNumber;
            if(i && at>keys[i-1]!.at && at<(keys[i+1]?.at??Infinity) && at<=29) update({at});
            else e.currentTarget.value=String(key.at);
          }}/>
      </label>
      <Choice label="Pose" value={key.pose} options={poses} change={pose=>update({pose})}/>
      <Choice label="Expression" value={key.face} options={expressions} change={face=>update({face})}/>
      <Choice label="Motion" value={key.motion??"ease"} options={transitions} change={motion=>update({motion})}/>
      <Choice label="Head angle" value={key.view??"three-quarter"} options={drawingKey.shape.view.unwrap().options} change={view=>update({view})}/>
      <Choice label="Look at" value={key.look??"prop"} options={drawingKey.shape.look.unwrap().options} change={look=>update({look})}/>
      {!supporting && (shot.prop==="box" || shot.prop==="mug") && <Amount label="Grip pressure" min={0} max={1}
        value={key.squeeze} fallback="0.45" change={squeeze=>update({squeeze})}/>}
      {shot.prop!=="none" && shot.animal && shot.animal!=="none" && <Choice label="Reveal" value={key.reveal??"hidden"} options={reveals} change={reveal=>update({reveal})}/>}
      <Choice label="Effect" value={key.effect??""} options={["",...effects] as const} change={effect=>update({effect:effect||undefined})}/>
      <Choice label="Sound" value={key.sound??""} options={["",...drawingKey.shape.sound.unwrap().options] as const} change={sound=>update({sound:sound||undefined})}/>
      {!supporting && <Artwork key={i} drawing={key} update={update}/>}
      <button type="button" className="rounded-md border p-2 disabled:opacity-50" disabled={keys.length>=24 || last.at>=29}
        onClick={()=>{
          const at=Math.min(29,last.at+.5);
          edit({keys:[...keys,{at,pose:last.pose,face:last.face,view:last.view,reveal:last.reveal,look:last.look}]});
          setIndex(keys.length);
        }}>Add drawing</button>
      <button type="button" className="rounded-md border p-2 disabled:opacity-50" disabled={!i}
        onClick={()=>{edit({keys:keys.filter((_,n)=>n!==i)});setIndex(i-1);}}>Remove drawing</button>
    </>}
  </fieldset>;
}
