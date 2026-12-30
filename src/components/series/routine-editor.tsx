"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { designs, type WorldBeat, type WorldSettings } from "@/series/world";
import {
  effects, formations, holds, preset, rates, routine, routineGrid, shots, steps, styles,
  type Phrase, type Routine,
} from "@/video/routine";
import { routinePlan, type Performer } from "@/video/routine-plan";
import { CinematicSoundtrack } from "./cinematic-soundtrack";

// Recast a slot without leaving a throw, cut or move override attached to
// the old actor. The identities and appearance sheets remain episode-wide.
export function swapPerformers(shot:WorldBeat,ids:string[],from:string,to:string):Partial<WorldBeat>{
  const r=shot.routine!;
  const swap=(id:string)=>id===from?to:id===to?from:id;
  return {
    focus:shot.focus && swap(shot.focus),
    actors:(shot.actors??ids.map(actor=>({actor}))).map(a=>({...a,actor:swap(a.actor)})),
    routine:{
      ...r,lead:swap(r.lead),partner:r.partner && swap(r.partner),
      moves:r.moves?.map(m=>({...m,parts:m.parts?.map(p=>({...p,actor:swap(p.actor)}))})),
      effects:r.effects?.map(e=>({...e,from:swap(e.from),target:e.target && swap(e.target)})),
      camera:r.camera?.map(c=>({...c,actor:c.actor && swap(c.actor)})),
    },
  };
}

type Cast = {id:string;name:string;color?:string}[];
type Options = {
  episodeId?: string;
  cast: Cast;
  lines: {speaker?:string;text:string}[];
  shot: WorldBeat;
  world: WorldSettings;
  locked: boolean;
  format: string;
  music: string;
  silent: boolean;
  sound: boolean;
  change: (shot:Partial<WorldBeat>, world?:WorldSettings, patch?:{format?:string;music?:string;silent?:boolean;sound?:boolean;cast?:Cast})=>void;
};

function Choice<T extends string>({label,value,items,set,empty,name}:{
  label:string; value?:T; items:readonly T[]; set:(item:T)=>void; empty?:()=>void; name?:(s:T)=>string;
}){
  return <label>{label}
    <NativeSelect value={value??""} onChange={e=>{
      const chosen=items.find(s=>s===e.target.value);
      if(chosen)set(chosen);else empty?.();
    }}>
      {empty && <option value="">Automatic</option>}
      {items.map(s=><option key={s} value={s}>{name?.(s)??s}</option>)}
    </NativeSelect>
  </label>;
}

function NumberField({label,value,set,min=0,max=512,step="any",clear}:{
  label:string;value?:number;set:(n:number)=>void;min?:number;max?:number;step?:number|"any";clear?:()=>void;
}){
  return <label>{label}
    <Input key={value??"auto"} type="number" min={min} max={max} step={step}
      defaultValue={value??""} placeholder="Automatic" onBlur={e=>{
        const field=e.currentTarget;
        if(field.value==="" && clear)clear();
        else if(field.value!=="" && field.validity.valid)set(field.valueAsNumber);
        else field.value=String(value??"");
      }}/>
  </label>;
}

function Action({children,run,disabled=false}:{children:string;run:()=>void;disabled?:boolean}){
  return <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={run}>{children}</Button>;
}

function replaced<T>(list:T[],i:number,patch:Partial<T>){
  return list.map((value,j)=>j===i?{...value,...patch}:value);
}
const columns="grid min-w-0 gap-3 sm:grid-cols-2";
const group="grid min-w-0 gap-3 rounded-md border p-3";
const row="flex flex-wrap items-end gap-2";
const hands=["left","right"] as const;

function BeatStrip({r,at,seek,name,actors}:{r:Routine;at:number;seek:(n:number)=>void;name:(id:string)=>string;actors:Performer[]}){
  const grid=routineGrid(r);
  const position=Math.min(at,grid.total);
  const index=grid.moves.findLastIndex(m=>m.at<=position);
  const move=grid.moves[index]!;
  const plan=grid.total<=512 && actors.some(a=>a.actor===r.lead)?routinePlan(r,actors):undefined;
  const camera=r.camera?.findLast(c=>c.at<=position);
  return <div className={group}>
    <div className="flex flex-wrap justify-between gap-1 font-medium tabular-nums">
      <span>Beat {position} of {grid.total} · {move.step}</span>
      <span>{grid.time(position).toFixed(3)} / {grid.seconds.toFixed(3)} s</span>
    </div>
    <div className="flex h-7 overflow-hidden rounded-md">
      {grid.moves.map((m,i)=><button type="button" key={i}
        title={m.step+" · "+m.at} aria-label={"Go to "+m.step+" at beat "+m.at}
        className={"min-w-0 truncate border-r text-xs "+(m===move?"bg-primary text-primary-foreground":i%2?"bg-muted":"bg-accent")}
        style={{width:(100*m.beats/grid.total)+"%"}} onClick={()=>seek(m.at)}>{m.step}</button>)}
    </div>
    <input className="w-full" type="range" aria-label="Routine beat" min={0} max={grid.total}
      step={.25} value={position} onChange={e=>seek(e.currentTarget.valueAsNumber)}/>
    <p>{move.hold} hold · {camera?.shot??"wide"} · {r.effects?.filter(e=>Math.abs(e.at-position)<.13).map(e=>e.kind).join(", ")||"no contact cue"}</p>
    {plan?.roles.map(({actor:id,delay},i)=>{
      if(delay>position)return <p key={id}>{name(id)} · enters on beat {delay}</p>;
      const current=plan.moves.findLast(m=>m.at<=position-delay)!;
      const {step,feet:marks,x,to}=current.parts[i]!;
      const note=step==="slide" && x!==to?"Glide":
        step==="kneel" && x===to?"Kneel":undefined;
      const interval=marks.length>Math.ceil(current.beats)?current.beats/marks.length:1;
      return <div key={id} className="grid gap-1 text-xs">{name(id)} · {step}
        <div className={row}>{marks.map(({swing},j)=><button type="button" key={j}
          className={"rounded border px-2 py-1 "+(j===Math.min(marks.length-1,Math.floor((position-delay-current.at)/interval))?"bg-primary text-primary-foreground":"")}
          onClick={()=>seek(current.at+delay+j*interval)}>{j+1} {note??(swing>0?"L":swing<0?"R":"·")}</button>)}</div>
      </div>;
    })}
    <p className="text-xs text-muted-foreground">Cues start at beat 0. L or R steps while the opposite foot supports. A dot holds both feet.</p>
  </div>;
}

export function RoutineEditor({episodeId,cast,lines,shot,world,locked,format,music,silent,sound,change}:Options){
  const [at,seek]=useState(0);
  const [message,notify]=useState("");
  const taps=useRef<number[]>([]);
  const actors:NonNullable<WorldBeat["actors"]>=shot.actors??cast.map(c=>({actor:c.id}));
  const ids=actors.map(a=>a.actor);
  const name=(id:string)=>cast.find(c=>c.id===id)?.name??id;
  const r=shot.routine;
  const selected=r?.style;
  const picker=<label>Dance or action preset
    <NativeSelect aria-label="Dance or action preset" value={selected??""} onChange={e=>{
      const style=styles.find(v=>v===e.target.value);
      if(!style)return change({routine:undefined});
      seek(0);
      change({routine:r?{...r,style,moves:undefined}:{
        style,lead:ids[0]!,partner:style==="salsa" || style==="bachata"?ids[1]:undefined,bpm:120,
      }});
    }}>
      <option value="">Off · Manual direction</option>
      {styles.map(s=><option key={s}>{s}</option>)}
    </NativeSelect>
  </label>;
  if(!r)return picker;
  const grid=routineGrid(r);
  const issues=routine.safeParse(r).error?.issues;
  const moves=r.moves??preset(r.style);
  const camera=r.camera??[],fx=r.effects??[],markers=r.markers??[];
  const dialogue=r.dialogueBeats??[];
  const bpm=r.bpm??120;
  const update=(patch:Partial<Routine>)=>change({routine:{...r,...patch}});
  function cueLine(index:number, beat:number|null){
    const next=Array.from({length:Math.max(dialogue.length,index+1)},(_,i)=>i===index?beat:dialogue[i]??null);
    while(next.at(-1)===null)next.pop();
    update({dialogueBeats:next.length?next:undefined});
  }
  const move=(i:number,p:Partial<Phrase>)=>update({moves:replaced(moves,i,p)});
  const reorder=(i:number,j:number)=>{
    const next=moves.slice();
    next.splice(j,0,...next.splice(i,1));
    update({moves:next});
  };
  const groupMode=["line","circle","mirror"].includes(r.formation??"");
  const cursor=Math.min(at,Math.max(0,grid.total-.25));
  function tap(){
    const now=performance.now();
    const history=taps.current;
    taps.current=now-(history.at(-1)??0)>2000?[now]:[...history,now].slice(-9);
    const values=taps.current;
    if(values.length<2)return notify("Tap again on the next beat.");
    const rate=Math.round(60000*(values.length-1)/(now-values[0]!));
    if(rate>=60 && rate<=180)update({bpm:rate});
    notify(rate>=60 && rate<=180?"Tapped "+rate+" BPM":"Tap a pulse between 60 and 180 BPM.");
  }
  const byBeat=(a:{at:number},b:{at:number})=>a.at-b.at;
  const pair=ids.filter(id=>id!==r.lead);
  const physics=shot.physics?.preset!=="clear"?shot.physics:undefined;
  return <div className={group}>
    {picker}
    <p className="text-xs text-muted-foreground">Choosing a preset replaces the move list. Keep camera and effects cues in range. Use manual direction for separate walks and prop transfers.</p>
    <div className={columns}>
      <Choice label="Lead" items={ids} name={name} value={r.lead} set={lead=>update({lead,partner:r.partner===lead?r.lead:r.partner})}/>
      <label>Partner
        <NativeSelect value={r.partner??""} onChange={e=>update({partner:e.target.value||undefined,
          formation:groupMode?r.formation:e.target.value?"pair":"solo"})}>
          <option value="">No partner</option>
          {pair.map(id=><option key={id} value={id}>{name(id)}</option>)}
        </NativeSelect>
      </label>
      <Choice label="Formation" items={formations} value={r.formation??(r.partner?"pair":"solo")} set={formation=>update({
        formation,partner:formation==="solo"?undefined:formation==="pair"?r.partner??pair[0]:r.partner,
        stagger:["solo","pair"].includes(formation)?undefined:r.stagger,
      })}/>
      {groupMode && <NumberField label="Entrance gap (beats)" value={r.stagger??0} max={8} set={stagger=>update({stagger})}/>}
      <NumberField label="BPM" min={60} max={180} value={bpm} set={bpm=>update({bpm})}/>
      <NumberField label="First beat (s)" max={30} value={r.offset??0} set={offset=>update({offset})}/>
      <NumberField label="Loops" min={1} max={16} step={1} value={r.loops??1} set={loops=>update({loops})}/>
      <fieldset disabled={locked}><Choice label="Frame" items={["16:9","9:16","1:1"]} value={format} set={format=>change({},world,{format})}/></fieldset>
      {!shot.storytime && <label>9:16 phone layout
        <NativeSelect disabled={locked} value={world.portrait??"split"} onChange={e=>
          change({},{...world,portrait:e.target.value==="fill"?"fill":"split"})}>
          <option value="split">Detail and overview</option>
          <option value="fill">Fill the screen</option>
        </NativeSelect>
      </label>}
      <Choice label="Effects quality" items={["full","light","off"] as const} value={r.quality??"full"} set={quality=>update({quality})}/>
      <label><input type="checkbox" checked={!!r.keepStains}
        onChange={e=>update({keepStains:e.target.checked||undefined})}/> Keep stains from previous scene</label>
      <NumberField label="Particle seed" value={r.seed??1} max={2147483647} step={1} set={seed=>update({seed})}/>
      <label><input type="checkbox" disabled={locked} checked={!!world.reduced} onChange={e=>change({},{...world,reduced:e.target.checked})}/> Reduced motion</label>
    </div>
    <div className={row}>
      <Action run={tap}>Tap tempo</Action>
      <Action disabled={bpm<120} run={()=>update({bpm:bpm/2})}>Half time</Action>
      <Action disabled={bpm>90} run={()=>update({bpm:bpm*2})}>Double time</Action>
      <span role="status">{message}</span>
    </div>
    <div className={row}>
      <label><input type="checkbox" disabled={locked || !!world.soundtrack} checked={silent}
        onChange={e=>change({},world,{silent:e.target.checked})}/> No narration</label>
      <label><input type="checkbox" disabled={locked} checked={sound} onChange={e=>change({},world,{sound:e.target.checked})}/> Sound effects</label>
      <label><input type="checkbox" disabled={locked} checked={music!=="none"}
        onChange={e=>change({},world,{music:e.target.checked?"auto":"none"})}/> Music</label>
    </div>
    {episodeId && silent && !locked?<CinematicSoundtrack episodeId={episodeId} bpm={bpm} soundtrack={world.soundtrack}
      onChange={(bpm,soundtrack)=>change({routine:{...r,bpm}},{...world,soundtrack},{music:"auto"})}/>:
      <p className="text-xs text-muted-foreground">Save a silent draft and reopen Storyboard to estimate beats and attach local audio. Choose a tempo or tap along if the pulse is uncertain.</p>}
    {issues?.map((issue,i)=><p key={i} role="alert">{issue.path.join(" / ")} · {issue.message}</p>)}
    <BeatStrip r={r} at={at} seek={seek} name={name} actors={actors.map(a=>({...a,scale:(world.characters?.find(c=>c.actor===a.actor)?.scale??1)*(cast.length>4?.84:1)}))}/>
    {(!silent || dialogue.length>0) && <details>
      <summary className="cursor-pointer">Dialogue timing · {lines.length} {lines.length===1?"line":"lines"}</summary>
      <p className="text-xs text-muted-foreground">Set the earliest beat for each line. Leave blank for automatic timing. The previous voice always finishes first.</p>
      <div className="mt-2 grid gap-2">
        {lines.map((line,i)=><div key={i} className={row}>
          <NumberField label={"Line "+(i+1)+" beat"} max={grid.total} value={dialogue[i]??undefined}
            set={beat=>cueLine(i,beat)} clear={()=>cueLine(i,null)}/>
          <Action run={()=>cueLine(i,cursor)}>Use playhead</Action>
          <span className="min-w-0 break-words">{line.speaker && name(line.speaker)} · {line.text}</span>
        </div>)}
        {dialogue.length>0 && <Action run={()=>update({dialogueBeats:undefined})}>Clear dialogue timing</Action>}
      </div>
    </details>}
    <details>
      <summary className="cursor-pointer">Timing markers · {markers.length}</summary>
      <div className="mt-2 grid gap-2">
        {markers.map((m,i)=><div key={i} className={row}>
          <NumberField label="Beat" value={m.at} set={at=>update({markers:replaced(markers,i,{at}).sort(byBeat)})}/>
          <NumberField label="Time (s)" min={.001} max={180} value={m.seconds} set={seconds=>update({markers:replaced(markers,i,{seconds})})}/>
          <Action run={()=>update({markers:markers.filter(v=>v!==m)})}>Remove marker</Action>
        </div>)}
        <Action disabled={at<=0 || at>grid.total || markers.length>=128 || markers.some(m=>m.at===at) || grid.time(at)>180}
          run={()=>update({markers:[...markers,{at,seconds:grid.time(at)}].sort(byBeat)})}>Pin playhead time</Action>
      </div>
    </details>
    <details>
      <summary className="cursor-pointer">Cast and starting marks</summary>
      {actors.map(({actor},i)=>{
        const a=shot.actors?.[i];
        const member=cast.find(c=>c.id===actor)!;
        const art=world.characters?.find(c=>c.actor===actor);
        function style(p:Partial<NonNullable<WorldSettings["characters"]>[number]>){
          change({},{...world,characters:[...(world.characters??[]).filter(c=>c.actor!==actor),{actor,design:designs[i]!,...art,...p}]});
        }
        const set=(p:Partial<NonNullable<WorldBeat["actors"]>[number]>)=>change({actors:replaced(actors,i,p)});
        return <div className={group} key={actor}>
          <Choice label={"Perform "+name(actor)+"’s part"} items={cast.map(c=>c.id)} name={name} value={actor}
            set={next=>change(swapPerformers(shot,ids,actor,next))}/>
          <div className={columns}>
            <NumberField label="Starting mark" min={-240} max={2160} value={a?.x} set={x=>set({x})} clear={()=>set({x:undefined})}/>
            <Choice label="Facing" items={hands} value={a?.facing} set={facing=>set({facing})} empty={()=>set({facing:undefined})}/>
            <NumberField label="Recover after landing (s)" max={5} value={a?.recover} set={recover=>set({recover})} clear={()=>set({recover:undefined})}/>
          </div>
          <fieldset className={columns} disabled={locked}>
            <label>Cast name<Input key={member?.name} defaultValue={member?.name} maxLength={24}
              onBlur={e=>{
                const name=e.currentTarget.value.trim();
                if(name && name!==member?.name)change({},world,{cast:cast.map(c=>c.id===actor?{...c,name}:c)});
                else e.currentTarget.value=member?.name??actor;
              }}/></label>
            <Choice label="Skin tone" items={["umber","honey","peach","copper","sand"] as const}
              value={art?.skin} set={skin=>style({skin})} empty={()=>style({skin:undefined})}/>
            <Choice label="Design" items={designs} value={art?.design??designs[i]} set={design=>style({design})}/>
            <NumberField label="Height scale" min={.65} max={1.16} value={art?.scale??1} set={scale=>style({scale})}/>
            <label>Costume colour<Input type="color" value={member?.color??"#087877"}
              onChange={e=>change({},world,{cast:cast.map(c=>c.id===actor?{...c,color:e.target.value}:c)})}/></label>
          </fieldset>
        </div>;
      })}
    </details>
    {physics && <details>
      <summary className="cursor-pointer">Prop physics · {physics.preset}</summary>
      <div className={columns}>
        <NumberField label="Release (s)" max={24} value={physics.at??.45} set={at=>change({physics:{...physics,at}})}/>
        <NumberField label="Gravity" min={.2} max={3} value={physics.gravity??1.45} set={gravity=>change({physics:{...physics,gravity}})}/>
        <NumberField label="Simulation speed" min={.35} max={1.5} value={physics.speed??1} set={speed=>change({physics:{...physics,speed}})}/>
      </div>
    </details>}
    <details>
      <summary className="cursor-pointer">Move sequence · {moves.length}</summary>
      {moves.map((m,i)=>{
        const parts=m.parts??[];
        return <details key={i} className="mt-2 rounded-md border p-2">
          <summary className="cursor-pointer">{i+1} · {m.step} · {m.beats??8} beats</summary>
          <div className={columns}>
            <Choice label="Move" items={steps} value={m.step} set={step=>move(i,{step})}/>
            <NumberField label="Beats" min={.25} max={64} step={.25} value={m.beats??8} set={beats=>move(i,{beats})}/>
            <Choice label="Hold" items={holds} value={m.hold} empty={()=>move(i,{hold:undefined})} set={hold=>move(i,{hold})}/>
          </div>
          <div className={row}>
            <Action disabled={!i} run={()=>reorder(i,i-1)}>Earlier</Action>
            <Action disabled={i===moves.length-1} run={()=>reorder(i,i+1)}>Later</Action>
            <Action disabled={moves.length===1} run={()=>update({moves:moves.filter((_,j)=>j!==i)})}>Remove move</Action>
          </div>
          {ids.map(actor=>{
            const part=parts.find(p=>p.actor===actor);
            function set(p:Partial<typeof parts[number]>){
              move(i,{parts:[...parts.filter(v=>v.actor!==actor),{actor,...part,...p}]});
            }
            return <div key={actor} className={columns}>
              <Choice label={name(actor)+" · Step"} items={steps} value={part?.step} empty={()=>set({step:undefined})} set={step=>set({step})}/>
              <Choice label="Hand" items={hands} value={part?.hand} empty={()=>set({hand:undefined})} set={hand=>set({hand})}/>
              <NumberField label="End mark" min={120} max={1800} value={part?.to} set={to=>set({to})} clear={()=>set({to:undefined})}/>
              {part && <Action run={()=>move(i,{parts:parts.filter(v=>v!==part)})}>Reset part</Action>}
            </div>;
          })}
        </details>;
      })}
      <Action disabled={moves.length>=64} run={()=>update({moves:[...moves,{step:"rest",beats:4}]})}>Add move</Action>
    </details>
    <details>
      <summary className="cursor-pointer">Camera cuts · {camera.length}</summary>
      {camera.map((c,i)=>{
        const cut=(patch:Partial<typeof c>)=>update({camera:replaced(camera,i,patch).sort(byBeat)});
        return <div className={group} key={i}>
          <div className={columns}>
            <NumberField label="Cut at beat" value={c.at} set={at=>cut({at})}/>
            <Choice label="Shot" items={shots} value={c.shot} set={shot=>cut({shot})}/>
            <Choice label="Focus" items={ids} name={name} value={c.actor} set={actor=>cut({actor})} empty={()=>cut({actor:undefined})}/>
            <Choice label="Visual time" items={rates} value={c.time} set={time=>cut({time})} empty={()=>cut({time:undefined})}/>
            <NumberField label="Window (beats)" min={.25} max={64} step={.25} value={c.beats??2} set={beats=>cut({beats})}/>
            <NumberField label="Shake" max={1} value={c.shake??0} set={shake=>cut({shake})}/>
          </div>
          <Action run={()=>update({camera:camera.filter(v=>v!==c)})}>Remove cut</Action>
        </div>;
      })}
      <Action disabled={camera.length>=64 || camera.some(c=>c.at===cursor)}
        run={()=>update({camera:[...camera,{at:cursor,shot:"wide" as const}].sort(byBeat)})}>Cut at playhead</Action>
    </details>
    <details>
      <summary className="cursor-pointer">Effect contacts · {fx.length}</summary>
      {fx.map((e,i)=>{
        const effect=(patch:Partial<typeof e>)=>update({effects:replaced(fx,i,patch)});
        return <div key={i} className={group}>
          <div className={columns}>
            <Choice label="Effect" items={effects} value={e.kind} set={kind=>effect({kind})}/>
            <NumberField label="Contact beat" value={e.at} set={at=>effect({at})}/>
            <Choice label="From" items={ids} value={e.from} name={name} set={from=>effect({from})}/>
            <Choice label="Hand" items={hands} value={e.hand} set={hand=>effect({hand})} empty={()=>effect({hand:undefined})}/>
            <Choice label="Target" items={ids} value={e.target} name={name} set={target=>effect({target})} empty={()=>effect({target:undefined})}/>
            <Choice label="Contact" items={["shirt","hand","umbrella","miss"] as const} value={e.hit} set={hit=>effect({hit})} empty={()=>effect({hit:undefined})}/>
            <NumberField label="Flight (beats)" max={8} value={e.flight} set={flight=>effect({flight})} clear={()=>effect({flight:undefined})}/>
            <Choice label="Layer" items={["front","back"] as const} value={e.layer} set={layer=>effect({layer})} empty={()=>effect({layer:undefined})}/>
            <label>Colour<Input type="color" value={e.color??(e.kind==="powder"?"#fa4082":"#42ccfc")} onChange={v=>effect({color:v.target.value})}/></label>
            <label><input type="checkbox" checked={!!e.stain} onChange={v=>effect({stain:v.target.checked})}/> Leave a stain</label>
          </div>
          <Action run={()=>update({effects:fx.filter(v=>v!==e)})}>Remove effect</Action>
        </div>;
      })}
      <Action disabled={fx.length>=96} run={()=>update({effects:[...fx,{at:cursor,kind:"powder",from:r.lead,target:r.partner}]})}>Add effect at playhead</Action>
    </details>
  </div>;
}
