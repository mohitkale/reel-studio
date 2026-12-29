"use client";

import { useState } from "react";
import { z } from "zod";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  cafeAction, cafeActions, cafeBeat, cafeCameras, cafeExpressions, cafeTargets,
  type CafeAction, type CafeBeat,
} from "@/series/cafe";

// Parse only the controls we edit. Retain every other field, even when a
// different part of the storyboard is still being written.
const boardSchema = z.looseObject({
  pack: z.looseObject({
    id: z.literal("stickman-skit"),
    cafe: z.looseObject({}),
    cast: z.array(z.looseObject({ id: z.string(), name: z.string() })).min(2).max(3),
  }),
  scenes: z.array(z.looseObject({
    headline: z.string(),
    narration: z.string(),
    staging: z.looseObject({
      speaker: z.string().optional(),
      locked: z.boolean().optional(),
      // Permit unfinished card text while editing. The compiler checks
      // trimmed lengths when the creator previews or saves.
      cafe: cafeBeat.extend({
        card: z.strictObject({
          heading: z.string(), text: z.string(), detail: z.string().optional(),
        }).optional(),
      }).optional(),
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

export function CafeEditor({ input, busy, onEdit }: {
  input: string;
  busy: boolean;
  onEdit: (text: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const board = read(input);
  if (!board?.scenes.length) return null;
  const selected = Math.min(index, board.scenes.length - 1);
  const scene = board.scenes[selected]!;
  const { cast } = board.pack;
  const beat = scene.staging?.cafe ?? {};
  const actions = beat.actions ?? [];
  const edit = (change: Partial<CafeBeat>, speaker = scene.staging?.speaker, narration = scene.narration) => {
    if (busy || scene.staging?.locked) return;
    const next = {
      ...scene, narration,
      staging: { ...scene.staging, speaker, cafe: { ...beat, ...change } },
    };
    const scenes = board.scenes.map((s, i) => i === selected ? next : s);
    onEdit(JSON.stringify({ ...board, scenes }, null, 2));
  };
  const update = (i: number, patch: Partial<CafeAction>) =>
    edit({ actions: actions.map((a, j) => j === i ? { ...a, ...patch } : a) });
  const targets = cafeTargets.filter(t => t !== "guest" || cast.length === 3);
  return (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Illustrated café · Direct a shot</summary>
      <div className="mt-3 grid gap-3">
        <NativeSelect aria-label="Café scene" value={selected} onChange={e => setIndex(Number(e.target.value))}>
          {board.scenes.map((s, i) => <option key={i} value={i}>{i + 1}. {s.headline}</option>)}
        </NativeSelect>
        {scene.staging?.locked ? <p>Unlock this scene to edit the performance.</p> :
          <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
            <label>Speaker
              <NativeSelect value={scene.staging?.speaker ?? ""} onChange={e => edit({}, e.target.value)}>
                {!scene.staging?.speaker && <option value="">Automatic</option>}
                {cast.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </NativeSelect>
            </label>
            <label>Camera
              <NativeSelect value={beat.camera ?? "auto"} onChange={e => {
                const camera = cafeBeat.shape.camera.parse(e.target.value);
                edit({ camera, ...(camera === "board" && !beat.card
                  ? { card: { heading: "ORDER", text: scene.headline.slice(0, 26) } }
                  : camera !== "board" && camera !== "auto" ? { card: undefined } : {}) });
              }}>
                {cafeCameras.filter(c => c !== "guest" || cast.length === 3).map(c => <option key={c}>{c}</option>)}
              </NativeSelect>
            </label>
            <label className="sm:col-span-2">Dialogue
              <Input value={scene.narration} maxLength={400} onChange={e => edit({}, scene.staging?.speaker, e.target.value)} />
            </label>
            <label>Expression
              <NativeSelect value={beat.expression ?? "smile"} onChange={e => edit({ expression: cafeBeat.shape.expression.parse(e.target.value) })}>
                {cafeExpressions.map(c => <option key={c}>{c}</option>)}
              </NativeSelect>
            </label>
            <label>Look at
              <NativeSelect value={beat.look ?? ""} onChange={e => edit({ look: cafeBeat.shape.look.parse(e.target.value || undefined) })}>
                <option value="">Automatic</option>
                {targets.map(t => <option key={t}>{t}</option>)}
              </NativeSelect>
            </label>
            {(["count", "rows"] as const).map(key => <label key={key}>{key === "count" ? "Cup count" : "Rows on shelves"}
              <Input type="number" min={0} max={key === "count" ? 9999 : 5} placeholder="Keep previous"
                value={beat[key] ?? ""} onChange={e => {
                  const parsed = cafeBeat.shape[key].safeParse(e.target.value === "" ? undefined : e.target.valueAsNumber);
                  if (parsed.success) edit({ [key]: parsed.data });
                }} />
            </label>)}
            <label>Counter stack
              <NativeSelect value={beat.stack === undefined ? "" : String(beat.stack)}
                onChange={e => edit({ stack: e.target.value === "" ? undefined : e.target.value === "true" })}>
                <option value="">Keep previous</option><option value="true">Build</option><option value="false">Clear</option>
              </NativeSelect>
            </label>
            {beat.card && (["heading", "text", "detail"] as const).map(key =>
              <label key={key}>Board {key}
                <Input value={beat.card?.[key] ?? ""} maxLength={{ heading:30, text:26, detail:40 }[key]}
                  onChange={e => edit({ card: { ...beat.card!, [key]: e.target.value } })} />
              </label>)}
            <p className="text-muted-foreground sm:col-span-2">Times start at the cut. Leave a time blank to start on speech.</p>
            {actions.map((cue,i) => (
              <div key={i} className="grid grid-cols-2 gap-2 rounded-md border p-2 sm:col-span-2 sm:grid-cols-3">
                <label>Action {i+1}
                  <NativeSelect value={cue.action} onChange={e => update(i, { action: cafeAction.shape.action.parse(e.target.value) })}>
                    {cafeActions.filter(a => cast.length === 3 || !["enter","exit"].includes(a)).map(a => <option key={a}>{a}</option>)}
                  </NativeSelect>
                </label>
                <label>Actor
                  <NativeSelect value={cue.actor ?? ""} onChange={e => update(i, { actor: cafeAction.shape.actor.parse(e.target.value || undefined) })}>
                    <option value="">Speaker</option>
                    {cast.slice(0,2).map((c,j) => <option key={c.id} value={j ? "right":"left"}>{c.name}</option>)}
                    {cast[2] && <option value="guest">{cast[2].name}</option>}
                  </NativeSelect>
                </label>
                <label>Seconds
                  <Input type="number" min={0} max={29} step={.05} value={cue.at ?? ""} placeholder="Speech"
                    onChange={e => {
                      const parsed = cafeAction.shape.at.safeParse(e.target.value === "" ? undefined : e.target.valueAsNumber);
                      if (parsed.success) update(i, { at: parsed.data });
                    }} />
                </label>
                {["hold","throw","drop"].includes(cue.action) && <label>Prop
                  <NativeSelect value={cue.prop ?? ""} onChange={e => update(i, { prop: cafeAction.shape.prop.parse(e.target.value || undefined) })}>
                    <option value="">Automatic</option>
                    {cafeAction.shape.prop.unwrap().options.map(p => <option key={p}>{p}</option>)}
                  </NativeSelect>
                </label>}
                {["look","throw"].includes(cue.action) && <label>Target
                  <NativeSelect value={cue.target ?? ""} onChange={e => update(i, { target: cafeAction.shape.target.parse(e.target.value || undefined) })}>
                    <option value="">Automatic</option>
                    {targets.filter(t => cue.action === "look" || t === "left" || t === "right").map(t => <option key={t}>{t}</option>)}
                  </NativeSelect>
                </label>}
                <Button type="button" variant="outline" onClick={() => edit({ actions: actions.filter((_,j) => j !== i) })}>Remove action</Button>
              </div>
            ))}
            <Button type="button" variant="outline" disabled={actions.length >= 10}
              onClick={() => edit({ actions: [...actions, { action:"wave" }] })}>Add action</Button>
          </fieldset>}
      </div>
    </details>
  );
}
