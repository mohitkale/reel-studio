"use client";

import { useState } from "react";
import { z } from "zod";
import { NativeSelect } from "@/components/ui/native-select";
import { angles, blocking, checkActors, crowdActions, handoffTime, locations, moods, moves, storyLead, views, worldBeat, worldSettings, type WorldBeat } from "@/series/world";
import type { ModelSheet } from "@/series/storytime";
import { routine } from "@/video/routine";
import { RoutineEditor } from "./routine-editor";
import { StorytimeEditor } from "./storytime-editor";
import { StoryCredit } from "./story-performance";
import { worldPresets, worldPhysics } from "@/video/world-physics";

// Retain temporarily out-of-order cues while rearranging moves. The editor
// shows cross-field errors inline and the compiler enforces the full contract.
const editableBeat = worldBeat.extend({routine:z.strictObject(routine.shape).optional()});
const boardSchema = z.looseObject({
  voice:z.looseObject({enabled:z.boolean().optional()}).optional(),
  music:z.string().optional(),
  sfx:z.string().optional(),
  format:z.string().optional(),
  pack: z.looseObject({
    id: z.literal("stickman-skit"),
    world: worldSettings,
    cast: z.array(z.looseObject({ id:z.string(), name:z.string(), color:z.string().optional() })),
  }),
  scenes:z.array(z.looseObject({
    headline:z.string(),
    narration:z.string().optional(),
    staging:z.looseObject({
      speaker:z.string().optional(), world:editableBeat.optional(), locked:z.boolean().optional(),
      additionalLines:z.array(z.looseObject({speaker:z.string(),text:z.string()})).optional(),
    }).optional(),
  })),
});

function read(input: string) {
  try {
    return boardSchema.safeParse(JSON.parse(input)).data;
  } catch {
    return undefined;
  }
}

function Recovery({ name, delay, change }: {
  name:string;
  delay:number|undefined;
  change:(value:number|undefined)=>void;
}) {
  return <label>{name} · After landing
    <NativeSelect value={delay ?? ""} onChange={e=>change(e.target.value===""?undefined:Number(e.target.value))}>
      <option value="">Stay down</option>
      {[...new Set([0,.5,1,2,delay ?? .5])].sort((a,b)=>a-b).map(n=>(
        <option key={n} value={n}>{n===0?"Get up immediately":`Get up after ${n}s`}</option>
      ))}
    </NativeSelect>
  </label>;
}

export function WorldEditor({ input, busy, onEdit, episodeId }: {
  episodeId?: string;
  input: string;
  busy: boolean;
  onEdit: (text:string) => void;
}) {
  const [index, setIndex] = useState(0);
  const board = read(input);
  if (!board?.scenes.length) return null;
  const selected = Math.min(index,board.scenes.length-1);
  const scene = board.scenes[selected]!;
  const defaults = board.pack.world;
  const beat = scene.staging?.world ?? {};
  const crowd = beat.crowd ?? defaults.crowd ?? {count:0};
  const actors: NonNullable<WorldBeat["actors"]> = beat.actors ?? board.pack.cast.map(c=>({actor:c.id}));
  const handling=beat.handling;
  const {item,pickup,grip}=worldBeat.shape.handling.unwrap().shape;
  const ids=board.pack.cast.map(c=>c.id);
  const nameOf=(id:string)=>board.pack.cast.find(c=>c.id===id)?.name ?? id;
  const allowed=(cue:NonNullable<WorldBeat["handling"]>)=>
    !checkActors(defaults,ids,[{actors,handling:cue}]).some(issue=>issue.path.includes("handling"));
  const start=(actor:string)=>({actor,item:"ball",pickup:"carry",at:0} as const);
  const pickupTime=(mode:string)=>mode==="carry"?0:handling?.at || .6;
  const lastGrip=handling?.giveTo?handoffTime(beat):handling?.at ?? 0;
  const releases=[.75,1.5,2.5].map(delay=>Math.round((lastGrip+delay)*100)/100).filter(t=>t<=30);
  if(handling?.releaseAt!==undefined) releases.push(handling.releaseAt);
  const full=beat.storytime?.framing==="full";
  const visible=full?actors.map(a=>a.actor):ids;
  const member=storyLead(beat,visible,scene.staging?.speaker);
  const characters=defaults.characters ?? [];
  function styleFor(id:string){
    const design=characters.find(c=>c.actor===id);
    const locked=!!board?.scenes.some(({staging})=>staging?.locked && staging.world?.storytime &&
      (staging.world.storytime.framing==="full" ? !staging.world.actors || staging.world.actors.some(a=>a.actor===id)
        : (staging.world.focus ?? staging.speaker ?? ids[0])===id));
    const sheet:ModelSheet=design?.sheet??{hair:"bun",outfit:"hoodie"};
    return {
      name:nameOf(id), busy, locked, sheet,
      onStyle:(sheet:ModelSheet)=>{
        if(!locked) edit({}, {...defaults,characters:design?
          characters.map(c=>c===design?{...c,sheet}:c):[...characters,{actor:id,design:"curls",sheet}]});
      },
    };
  }
  function edit(change:Partial<WorldBeat>, world=defaults, patch?:{
    format?:string;music?:string;silent?:boolean;sound?:boolean;cast?:{id:string;name:string;color?:string}[];
  }) {
    if (!board || busy || scene.staging?.locked) return;
    const next = { ...scene, staging:{ ...scene.staging, world:{ ...beat,...change } } };
    onEdit(JSON.stringify({...board,
      ...(patch?.format && {format:patch.format}),
      ...(patch?.music && {music:patch.music}),
      ...(patch?.sound!==undefined && {sfx:patch.sound?"auto":"off"}),
      ...(patch?.silent!==undefined && {voice:{...board.voice,enabled:!patch.silent}}),
      pack:{...board.pack,world,...(patch?.cast && {cast:patch.cast})},
      scenes:board.scenes.map((s,i)=>i===selected ? next : s)},null,2));
  }
  return (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Illustrated world · Direct a shot</summary>
      <div className="mt-3 grid gap-3">
        <NativeSelect aria-label="World scene" value={selected} onChange={e=>setIndex(Number(e.target.value))}>
          {board.scenes.map((s,i)=><option key={i} value={i}>{i+1}. {s.headline}</option>)}
        </NativeSelect>
        {scene.staging?.locked ? <p>Unlock this scene to edit the performance.</p> :
          <>
          {(!beat.storytime || full || beat.routine) && <fieldset className="min-w-0" disabled={busy}>
            <RoutineEditor key={selected} shot={beat} world={defaults} cast={board.pack.cast}
              lines={[{speaker:scene.staging?.speaker??beat.routine?.lead,text:scene.narration??""},
                ...scene.staging?.additionalLines??[]]}
              episodeId={episodeId} change={edit} format={board.format??"16:9"}
              locked={board.scenes.some(s=>!!s.staging?.locked)} music={board.music??"auto"}
              silent={board.voice?.enabled===false} sound={board.sfx!=="off"}/>
          </fieldset>}
          {beat.storytime && <>
            <StoryCredit key={selected+"-"+Boolean(defaults.credit)} settings={defaults} shot={beat.storytime}
              locked={busy || board.scenes.some(s=>!!s.staging?.locked)}
              remove={()=>{
                const scenes=board.scenes.map(s=>{
                  const world=s.staging?.world;
                  if(!world?.storytime?.outro)return s;
                  return {...s,staging:{...s.staging,world:{...world,storytime:{...world.storytime,outro:undefined}}}};
                });
                onEdit(JSON.stringify({...board,pack:{...board.pack,world:{...defaults,credit:undefined}},scenes},null,2));
              }}
              change={(world,storytime)=>edit({storytime},world)}/>
            {visible.length>1 && <label>Focus
              <NativeSelect disabled={busy} value={member} onChange={e=>{
                const focus=e.target.value;
                const acting=beat.actors?.find(a=>a.actor===focus)?.acting;
                edit({focus,actors:beat.actors?.map(a=>a.actor===focus?{...a,acting:undefined}:a.actor===member?{...a,acting}:a)});
              }}>
                {visible.map(id=><option key={id} value={id}>{nameOf(id)}</option>)}
              </NativeSelect>
            </label>}
            <StorytimeEditor key={selected+"-"+member} {...styleFor(member)}
              shot={beat.storytime} transfer={!!handling}
              onChange={storytime=>{
                if(full && storytime.framing!=="full" && (beat.actors || handling || beat.physics || beat.storytime?.guest?.x!==undefined || beat.storytime?.animals?.length)){
                  if(window.confirm("Changing to a portrait removes this shot’s full-body directions, floor guest, supporting keys and physics. Continue?"))
                    edit({storytime,actors:undefined,physics:undefined,handling:undefined});
                } else edit({storytime});
              }}/>
          </>}
          {(!beat.storytime || full) && <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
            {full && <legend className="mb-2 font-semibold">Full-body direction</legend>}
            {(!full || beat.routine) && <>
            <label>Location
              <NativeSelect value={beat.environment ?? ""} onChange={e=>edit({environment:worldBeat.shape.environment.parse(e.target.value || undefined)})}>
                <option value="">Default · {defaults.environment}</option>
                {locations.map(v=><option key={v}>{v}</option>)}
              </NativeSelect>
            </label>
            {!full && <label>Camera
              <NativeSelect value={beat.camera ?? "auto"} onChange={e=>edit({camera:worldBeat.shape.camera.parse(e.target.value)})}>
                {angles.map(v=><option key={v}>{v}</option>)}
              </NativeSelect>
            </label>}
            <label>Extras
              <NativeSelect value={crowd.count} onChange={e=>{
                const count=Number(e.target.value);
                edit({crowd:{...crowd,count,ragdolls:crowd.ragdolls?.slice(0,count)}});
              }}>
                {Array.from({length:37},(_,n)=><option key={n}>{n}</option>)}
              </NativeSelect>
            </label>
            <label>Crowd action
              <NativeSelect value={crowd.action ?? "watch"} onChange={e=>edit({crowd:{...crowd,action:z.enum(crowdActions).parse(e.target.value)}})}>
                {crowdActions.map(v=><option key={v}>{v}</option>)}
              </NativeSelect>
            </label>
            {!!crowd.count && <>
              <label>Extras on the action floor
                <NativeSelect value={crowd.ragdolls?.length ?? 0} onChange={e=>{
                  const n=Number(e.target.value);
                  const spacing=Math.min(310,1680/Math.max(1,n-1));
                  const ragdolls=Array.from({length:n},(_,i)=>960+(i-(n-1)/2)*spacing);
                  edit({crowd:{...crowd,ragdolls:n?ragdolls:undefined}});
                }}>
                  {Array.from({length:Math.min(9,crowd.count)+1},(_,n)=><option key={n}>{n}</option>)}
                </NativeSelect>
              </label>
              <p className="self-center text-muted-foreground">Floor extras can fall on contact. Adjust their starting positions in <code>crowd.ragdolls</code> in the JSON.</p>
              <label>Spectator reaction
                <NativeSelect value={crowd.react===false?"off":crowd.mood ?? "mixed"} onChange={e=>{
                  const on=e.target.value!=="off";
                  edit({crowd:{...crowd,react:on,mood:on?z.enum(moods).parse(e.target.value):crowd.mood}});
                }}>
                  <option value="off">Off</option>
                  {moods.map(v=><option key={v}>{v}</option>)}
                </NativeSelect>
              </label>
              {!!crowd.ragdolls?.length && <>
                <label className="self-center">
                  <input type="checkbox" checked={crowd.avoid ?? false}
                    onChange={e=>edit({crowd:{...crowd,avoid:e.target.checked}})} /> Give the cast room to pass
                </label>
                <Recovery name="Floor extras" delay={crowd.recover} change={recover=>edit({crowd:{...crowd,recover}})} />
              </>}
            </>}
            </>}
            {(!full || beat.storytime?.prop==="none")?<label>Prop carrier
              <NativeSelect value={handling?.actor ?? ""} onChange={e=>{
                const actor=e.target.value;
                edit({actors,handling:actor ? (handling?{...handling,actor}:start(actor)) : undefined});
              }}>
                <option value="">No held prop</option>
                {actors.map(({actor})=><option key={actor} value={actor}
                  disabled={!allowed(handling?{...handling,actor}:start(actor))}>{nameOf(actor)}</option>)}
              </NativeSelect>
            </label>:<p className="sm:col-span-2 text-muted-foreground">Choose “none” under Held object to pick up or pass a simulated prop.</p>}
            {handling && <>
              <label>Held prop
                <NativeSelect value={handling.item} onChange={e=>edit({
                  handling:{...handling,item:item.parse(e.target.value)},
                })}>
                  {item.options.map(v=><option key={v}>{v}</option>)}
                </NativeSelect>
              </label>
              <label>Pickup
                <NativeSelect value={handling.pickup} onChange={e=>edit({
                  handling:{...handling,pickup:pickup.parse(e.target.value),at:pickupTime(e.target.value)},
                })}>
                  {pickup.options.map(v=><option key={v} disabled={!allowed({...handling,pickup:v,at:pickupTime(v)})}>{v}</option>)}
                </NativeSelect>
              </label>
              <label>Hand over to
                <NativeSelect value={handling.giveTo ?? ""} onChange={e=>edit({
                  handling:{...handling,giveTo:e.target.value || undefined,passAt:e.target.value?handling.passAt:undefined},
                })}>
                  <option value="">Keep the prop</option>
                  {actors.map(({actor})=><option key={actor} value={actor}
                    disabled={!allowed({...handling,giveTo:actor})}>{nameOf(actor)}</option>)}
                </NativeSelect>
              </label>
              <label>Finger grip
                <NativeSelect value={handling.grip ?? ""} onChange={e=>edit({
                  handling:{...handling,grip:grip.parse(e.target.value || undefined)},
                })}>
                  <option value="">Automatic for item</option>
                  {grip.unwrap().options.map(mode=><option key={mode}>{mode}</option>)}
                </NativeSelect>
              </label>
              <label>Prop mass
                <NativeSelect value={handling.mass ?? ""} onChange={e=>edit({
                  handling:{...handling,mass:e.target.value?Number(e.target.value):undefined},
                })}>
                  <option value="">Default for item</option>
                  {[...new Set([.5,1,2,4,handling.mass ?? 1])].sort((a,b)=>a-b).map(m=>
                    <option key={m} value={m}>{m}</option>)}
                </NativeSelect>
              </label>
              <label>Release from grip
                <NativeSelect value={handling.releaseAt ?? ""} onChange={e=>edit({
                  handling:{...handling,releaseAt:e.target.value?Number(e.target.value):undefined},
                })}>
                  <option value="">Hold through cut</option>
                  {[...new Set(releases)].sort((a,b)=>a-b).map(t=>
                    <option key={t} value={t}>Drop at {t}s</option>)}
                </NativeSelect>
              </label>
              <p className="sm:col-span-2 text-muted-foreground">Use a standing recipient. Edit times in <code>world.handling</code> and <code>world.actors</code> below.</p>
            </>}
            {actors.map((actor,i)=>{
              const name=nameOf(actor.actor);
              const setActor=(patch:Partial<typeof actor>)=>edit({actors:actors.map((a,j)=>j===i?{...a,...patch}:a)});
              const holding=actor.actor===handling?.actor || actor.actor===handling?.giveTo;
              return (
                <div key={actor.actor} className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
                  <label>{name}
                    <NativeSelect value={actor.action ?? ""} disabled={holding} onChange={e=>edit({
                      actors:actors.map((a,j)=>i===j ? {...a,contact:undefined,action:blocking.shape.action.parse(e.target.value || undefined)} : a),
                    })}>
                      <option value="">Automatic</option>
                      {moves.map(v=><option key={v}>{v}</option>)}
                    </NativeSelect>
                  </label>
                  <label>{name} · On impact
                    <NativeSelect value={actor.react ?? "none"} disabled={holding || actor.action==="fall"} onChange={e=>edit({
                      actors:actors.map((a,j)=>i===j ? {...a,react:blocking.shape.react.parse(e.target.value)} : a),
                    })}>
                      {blocking.shape.react.unwrap().options.map(v=>(
                        <option key={v} value={v}>{v==="fall"?"Fall (ragdoll)":v}</option>
                      ))}
                    </NativeSelect>
                  </label>
                  {full && <>
                    <label>{name} · Facing
                      <NativeSelect value={actor.facing??""} onChange={e=>setActor({facing:blocking.shape.facing.parse(e.target.value||undefined)})}>
                        <option value="">Automatic</option><option>left</option><option>right</option>
                      </NativeSelect>
                    </label>
                    {(["x","to","at","duration"] as const).map(field=>(
                      <label key={field}>{name} · {({x:"Start X",to:"End X",at:"Start (s)",duration:"Duration (s)"})[field]}
                        <input className="block h-9 w-full rounded-md border px-2" type="number" step="any"
                          disabled={field==="to" && (!!actor.contact || actor.actor===handling?.giveTo)}
                          key={selected+"-"+actor[field]} defaultValue={actor[field]??""} placeholder="Automatic" onBlur={e=>{
                            const input=e.currentTarget;
                            const next=blocking.shape[field].safeParse(input.value===""?undefined:input.valueAsNumber);
                            if(next.success && actor[field]!==next.data) setActor({[field]:next.data});
                            else input.value=String(actor[field]??"");
                          }}/>
                      </label>
                    ))}
                    {actor.actor!==member && beat.storytime && <details className="sm:col-span-2">
                      <summary className="cursor-pointer">{name} · Acting and appearance</summary>
                      <StorytimeEditor supporting key={selected+"-"+actor.actor} {...styleFor(actor.actor)}
                        shot={{...beat.storytime,prop:"none",animal:undefined,keys:actor.acting??[{at:0,pose:"rest",face:"curious"}]}}
                        onChange={part=>setActor({acting:part.keys.map(k=>({at:k.at,pose:k.pose,face:k.face,view:k.view,look:k.look,motion:k.motion,effect:k.effect,sound:k.sound}))})}/>
                    </details>}
                  </>}
                  <label>{name} · View
                    <NativeSelect value={actor.view ?? "front"} onChange={e=>edit({
                      actors:actors.map((a,j)=>i===j ? {...a,view:blocking.shape.view.parse(e.target.value)} : a),
                    })}>
                      {views.map(v=><option key={v} disabled={(holding || full) && v==="back"}>{v}</option>)}
                    </NativeSelect>
                  </label>
                  {(actor.action==="fall" || actor.react==="fall") &&
                    <Recovery name={name} delay={actor.recover} change={recover=>edit({
                      actors:actors.map((a,j)=>i===j ? {...a,recover} : a),
                    })} />}
                </div>
              );
            })}
            {beat.physics?.preset==="custom" ?
              <p className="sm:col-span-2">Custom physics · Edit the bodies and joints in the JSON below.</p> :
              <label>Physics
                <NativeSelect value={beat.physics?.preset ?? ""} onChange={e=>edit({
                  actors:beat.actors?.map(a=>({...a,contact:undefined})),
                  physics:e.target.value==="clear" ? {preset:"clear"} :
                    e.target.value ? worldPhysics.parse({...beat.physics,preset:e.target.value}) : undefined,
                })}>
                  <option value="">{full?"No physics setup":"Continue in this location"}</option>
                  {worldPresets.filter(v=>v!=="custom").map(v=><option key={v}>{v}</option>)}
                </NativeSelect>
              </label>}
          </fieldset>}
          </>}
      </div>
    </details>
  );
}
