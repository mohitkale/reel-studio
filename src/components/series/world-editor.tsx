"use client";

import { useState } from "react";
import { z } from "zod";
import { NativeSelect } from "@/components/ui/native-select";
import { angles, blocking, crowdActions, locations, moves, worldBeat, worldSettings, type WorldBeat } from "@/series/world";
import { worldPresets, worldPhysics } from "@/video/world-physics";

const boardSchema = z.looseObject({
  pack: z.looseObject({
    id: z.literal("stickman-skit"),
    world: worldSettings,
    cast: z.array(z.looseObject({ id:z.string(), name:z.string() })),
  }),
  scenes:z.array(z.looseObject({
    headline:z.string(),
    staging:z.looseObject({ world:worldBeat.optional(), locked:z.boolean().optional() }).optional(),
  })),
});

function read(input: string) {
  try {
    return boardSchema.safeParse(JSON.parse(input)).data;
  } catch {
    return undefined;
  }
}

export function WorldEditor({ input, busy, onEdit }: {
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
  function edit(change:Partial<WorldBeat>) {
    if (!board || busy || scene.staging?.locked) return;
    const next = { ...scene, staging:{ ...scene.staging, world:{ ...beat,...change } } };
    onEdit(JSON.stringify({...board, scenes:board.scenes.map((s,i)=>i===selected ? next : s)},null,2));
  }
  return (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Illustrated world · Direct a shot</summary>
      <div className="mt-3 grid gap-3">
        <NativeSelect aria-label="World scene" value={selected} onChange={e=>setIndex(Number(e.target.value))}>
          {board.scenes.map((s,i)=><option key={i} value={i}>{i+1}. {s.headline}</option>)}
        </NativeSelect>
        {scene.staging?.locked ? <p>Unlock this scene to edit the performance.</p> :
          <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
            <label>Location
              <NativeSelect value={beat.environment ?? ""} onChange={e=>edit({environment:worldBeat.shape.environment.parse(e.target.value || undefined)})}>
                <option value="">Default · {defaults.environment}</option>
                {locations.map(v=><option key={v}>{v}</option>)}
              </NativeSelect>
            </label>
            <label>Camera
              <NativeSelect value={beat.camera ?? "auto"} onChange={e=>edit({camera:worldBeat.shape.camera.parse(e.target.value)})}>
                {angles.map(v=><option key={v}>{v}</option>)}
              </NativeSelect>
            </label>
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
            </>}
            {actors.map((actor,i)=>{
              const name=board.pack.cast.find(c=>c.id===actor.actor)?.name ?? actor.actor;
              return (
                <div key={actor.actor} className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
                  <label>{name}
                    <NativeSelect value={actor.action ?? ""} onChange={e=>edit({
                      actors:actors.map((a,j)=>i===j ? {...a,contact:undefined,action:blocking.shape.action.parse(e.target.value || undefined)} : a),
                    })}>
                      <option value="">Automatic</option>
                      {moves.map(v=><option key={v}>{v}</option>)}
                    </NativeSelect>
                  </label>
                  <label>{name} · On impact
                    <NativeSelect value={actor.react ?? "none"} disabled={actor.action==="fall"} onChange={e=>edit({
                      actors:actors.map((a,j)=>i===j ? {...a,react:blocking.shape.react.parse(e.target.value)} : a),
                    })}>
                      {blocking.shape.react.unwrap().options.map(v=>(
                        <option key={v} value={v}>{v==="fall"?"Fall (ragdoll)":v}</option>
                      ))}
                    </NativeSelect>
                  </label>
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
                  <option value="">Continue in this location</option>
                  {worldPresets.filter(v=>v!=="custom").map(v=><option key={v}>{v}</option>)}
                </NativeSelect>
              </label>}
          </fieldset>}
      </div>
    </details>
  );
}
