import { useState } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import { guestActions, guestKey, species, storyShot, type StoryShot } from "@/series/storytime";

type Guest = NonNullable<StoryShot["guest"]>;
type Action = NonNullable<Guest["keys"]>[number];

export function Amount({label,value,min,max,fallback,change}:{
  label:string; value?:number; min:number; max:number; fallback?:string;
  change:(n:number|undefined)=>void;
}){
  return <label>{label}
    <input key={value??"default"} type="number" min={min} max={max} step="any"
      defaultValue={value??""} placeholder={fallback} className="block h-9 w-full rounded-md border px-2"
      onBlur={e=>{
        const node=e.currentTarget;
        if(!node.validity.valid || (!fallback && !node.value)){
          node.value=String(value??"");
          return;
        }
        const n=node.value===""?undefined:node.valueAsNumber;
        if(n!==value) change(n);
      }}/>
  </label>;
}

type Props={shot:StoryShot; edit:(patch:Partial<StoryShot>)=>void};
type Member=NonNullable<StoryShot["animals"]>[number];

export function GuestEditor({shot,edit}:Props){
  const {animal,prop,guest,animals=[]}=shot;
  const [error,report]=useState("");
  const count=animals.length+(animal && animal!=="none"?1:0);
  function save(patch:Partial<StoryShot>){
    const checked=storyShot.safeParse({...shot,...patch});
    if(!checked.success){report(checked.error.issues[0]!.message);return;}
    report("");
    edit(patch);
  }
  function update(i:number,change:Partial<Member>){
    save({animals:animals.map((a,j)=>j===i?{...a,...change}:a)});
  }
  function mark(){
    const taken=[guest?.x,...animals.map(a=>a.x)];
    return [960,280,1640,580,1330,100,1810,760,1130].find(x=>taken.every(y=>y===undefined||Math.abs(x-y)>144))??960;
  }
  return <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
    <label>Guest
      <NativeSelect value={animal??"none"} onChange={e=>{
        const next=storyShot.shape.animal.unwrap().parse(e.target.value);
        save({
          animal:next,
          ...(next!=="kitten"?{meowAt:undefined}:{}),
          ...(next==="none" ? {guest:undefined,keys:shot.keys.map(k=>({...k,reveal:undefined})),
            ...(shot.pushIn?.target==="animal"?{pushIn:undefined}:{})} :
            {guest:prop==="none"?{...guest,x:guest?.x??mark()}:guest}),
        });
      }}>
        {storyShot.shape.animal.unwrap().options.map(v=><option key={v}>{v}</option>)}
      </NativeSelect>
    </label>
    {animal && animal!=="none" && prop!=="pot" && shot.framing!=="sheet" &&
      <Actions animal={animal} guest={guest} set={patch=>save({guest:{...guest,...patch}})}/>}
    {shot.framing==="full" && <>
      {animals.map((a,i)=><fieldset key={a.id} className="grid gap-2 rounded-md border p-3 sm:col-span-2 sm:grid-cols-2">
        <legend>{a.id}</legend>
        <label>Species
          <NativeSelect value={a.species} onChange={e=>{
            const next=species.find(s=>s===e.target.value);
            if(next)update(i,{species:next});
          }}>{species.map(v=><option key={v}>{v}</option>)}</NativeSelect>
        </label>
        <Amount label="Size" value={a.scale} min={.65} max={1.6} fallback="1" change={scale=>update(i,{scale})}/>
        <Actions animal={a.species} guest={a} set={patch=>update(i,patch)}/>
        <button type="button" className="underline" onClick={()=>save({animals:animals.filter(b=>b.id!==a.id)})}>Remove {a.id}</button>
      </fieldset>)}
      <button type="button" className="rounded-md border p-2 disabled:opacity-50" disabled={count>=6} onClick={()=>{
        let n=1;
        while(animals.some(a=>a.id==="pet-"+n))n++;
        save({animals:[...animals,{id:"pet-"+n,species:species[count]!,x:mark()}]});
      }}>Add floor animal</button>
    </>}
    {error && <p className="sm:col-span-2" role="alert">{error}</p>}
  </div>;
}

function Actions({animal,guest,set}:{animal:Member["species"]; guest?:Guest; set:(patch:Partial<Guest>)=>void}){
  const keys=guest?.keys??[];
  const start=keys.length?Math.round((keys.at(-1)!.at+.5)*100)/100:0;
  const update=(i:number,patch:Partial<Action>)=>set({keys:keys.map((k,j)=>i===j?{...k,...patch}:k)});
  return (
    <details className="sm:col-span-2">
      <summary className="cursor-pointer">Guest actions · {animal}</summary>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {guest?.x!==undefined && <Amount label="Floor position" value={guest.x} min={64} max={1856} change={x=>set({x})}/>}
        <Amount label="Guest mass" value={guest?.mass} min={.08} max={2} fallback="Species default" change={mass=>set({mass})}/>
        <Amount label="Guest bounce" value={guest?.bounce} min={0} max={.75} fallback="0.13" change={bounce=>set({bounce})}/>
        <small className="sm:col-span-2">Time each action from the cut. Hop jumps out of the prop or off a solid surface. Negative horizontal speed goes left.</small>
        {keys.map((key,i)=><fieldset key={i+"-"+key.at} className="grid gap-2 rounded-md border p-2 sm:col-span-2 sm:grid-cols-2">
          <Amount label="Guest time (s)" value={key.at} min={i?keys[i-1]!.at+.001:0} max={(keys[i+1]?.at??29.001)-.001}
            change={at=>update(i,{at:at!})}/>
          <label>Guest action
            <NativeSelect value={key.action} onChange={e=>{
              const action=guestKey.shape.action.parse(e.target.value);
              update(i,{action,vx:undefined,vy:undefined});
            }}>
              {guestActions.map(action=><option key={action}>{action}</option>)}
            </NativeSelect>
          </label>
          {key.action==="hop" && <>
            <Amount label="Horizontal speed" value={key.vx} min={-950} max={950} fallback="0" change={vx=>update(i,{vx})}/>
            <Amount label="Upward speed" value={key.vy} min={-900} max={-120} fallback="-440" change={vy=>update(i,{vy})}/>
          </>}
          <button type="button" className="underline" onClick={()=>set({keys:keys.filter((_,j)=>j!==i)})}>Remove action</button>
        </fieldset>)}
        <button type="button" className="rounded-md border p-2 disabled:opacity-50" disabled={keys.length>=16 || start>29}
          onClick={()=>set({keys:[...keys,{at:start,action:"wave"}]})}>Add guest action</button>
      </div>
    </details>
  );
}
