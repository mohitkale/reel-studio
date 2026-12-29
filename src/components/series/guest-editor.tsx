import { NativeSelect } from "@/components/ui/native-select";
import { guestActions, guestKey, storyShot, type StoryShot } from "@/series/storytime";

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

export function GuestEditor({shot,edit}:{shot:StoryShot; edit:(patch:Partial<StoryShot>)=>void}){
  const {animal,prop,guest}=shot;
  const keys=guest?.keys??[];
  const start=keys.length?Math.round((keys.at(-1)!.at+.5)*100)/100:0;
  const set=(patch:Partial<Guest>)=>edit({guest:{...guest,...patch}});
  const update=(i:number,patch:Partial<Action>)=>set({keys:keys.map((k,j)=>i===j?{...k,...patch}:k)});
  return <>
    <label>Guest
      <NativeSelect value={animal??"none"} onChange={e=>{
        const next=storyShot.shape.animal.unwrap().parse(e.target.value);
        edit(next==="none"?{animal:next,guest:undefined,keys:shot.keys.map(k=>({...k,reveal:undefined}))}:
          {animal:next,guest:prop==="none"?{...guest,x:guest?.x??960}:guest});
      }}>
        {storyShot.shape.animal.unwrap().options.map(v=><option key={v}>{v}</option>)}
      </NativeSelect>
    </label>
    {animal && animal!=="none" && prop!=="pot" && shot.framing!=="sheet" &&
    <details className="sm:col-span-2">
      <summary className="cursor-pointer">Guest actions · {animal}</summary>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {prop==="none" && <Amount label="Floor position" value={guest?.x} min={64} max={1856} change={x=>set({x})}/>}
        <Amount label="Guest mass" value={guest?.mass} min={.08} max={2} fallback={animal==="kitten"?"0.37":"0.21"} change={mass=>set({mass})}/>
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
    </details>}
  </>;
}
