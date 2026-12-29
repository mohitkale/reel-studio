"use client";

import { useState } from "react";
import { z } from "zod";
import { NativeSelect } from "@/components/ui/native-select";
import { physicsCueSchema, type PhysicsCue } from "@/video/physics";

const boardSchema = z.looseObject({
  pack: z.looseObject({ id: z.enum(["stickman-skit", "recipe-explainer"]) }),
  scenes: z.array(z.looseObject({
    headline: z.string(),
    staging: z.looseObject({
      physics: physicsCueSchema.optional(),
      locked: z.boolean().optional(),
    }).optional(),
  })),
});

function readBoard(input: string) {
  try {
    return boardSchema.safeParse(JSON.parse(input)).data;
  } catch {
    return undefined;
  }
}

const names = {
  bounce: "Bouncing ball",
  dominoes: "Domino chain",
  strike: "Knock down towers",
  pendulum: "Pendulum swing",
};

export function PhysicsEditor({ input, busy, onEdit }: {
  input: string;
  busy: boolean;
  onEdit: (text: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const board = readBoard(input);
  if (!board?.scenes.length || board.pack.cafe || board.pack.world) return null;
  const selected = Math.min(index, board.scenes.length - 1);
  const scene = board.scenes[selected];
  const staging = scene.staging;
  const cue = staging?.physics;
  const conflict = ["compose", "map", "experiment", "math", "trace", "practice",
    "caseFile", "subscription", "science"].some(key => staging?.[key]);
  const skit = board.pack.id === "stickman-skit";
  const edit = (next?: PhysicsCue) => {
    if (busy || staging?.locked || (conflict && next)) return;
    const scenes = board.scenes.map((entry, i) =>
      i === selected
        ? { ...entry, staging: { ...entry.staging, physics: next } }
        : entry,
    );
    onEdit(JSON.stringify({ ...board, scenes }, null, 2));
  };
  return (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Physics and reactions</summary>
      <div className="mt-3 grid gap-3">
        <NativeSelect aria-label="Physics scene" value={selected}
          onChange={(e) => setIndex(Number(e.target.value))}>
          {board.scenes.map((s, i) => (
            <option key={i} value={i}>{i + 1}. {s.headline}</option>
          ))}
        </NativeSelect>
        {staging?.locked ? <p>Unlock this scene to edit motion.</p> :
          conflict ? <p>Use a separate scene for physics.</p> :
          <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
            <label>Physics preset
              <NativeSelect value={cue?.preset ?? ""} onChange={(e) => {
                const preset = physicsCueSchema.shape.preset.safeParse(e.target.value);
                edit(preset.success ? { ...cue, preset: preset.data } : undefined);
              }}>
                <option value="">Off</option>
                {physicsCueSchema.shape.preset.options.map(p => (
                  <option key={p} value={p}>{names[p]}</option>
                ))}
              </NativeSelect>
            </label>
            {cue && skit && <label>Reaction on impact
              <NativeSelect value={cue.reaction ?? "none"} onChange={(e) => edit({
                ...cue, reaction: physicsCueSchema.shape.reaction.unwrap().parse(e.target.value),
              })}>
                <option value="none">None</option>
                <option value="jump">Jump</option>
                <option value="duck">Duck</option>
                <option value="fall">Fall and recover</option>
              </NativeSelect>
            </label>}
            {cue && ([
              ["at", "Release (seconds)", 0, 30, 0],
              ["gravity", "Gravity", 0.4, 2, 1],
              ["bounce", "Bounce", 0, 0.9, cue.preset === "bounce" ? 0.76 : 0.35],
            ] as const).map(([field, label, min, max, initial]) => (
              <label key={field}>{label} · {cue[field] ?? initial}
                <input type="range" className="block w-full" aria-label={label}
                  min={min} max={max} step={0.01} value={cue[field] ?? initial}
                  onChange={(e) => edit({ ...cue, [field]: e.target.valueAsNumber })}/>
              </label>
            ))}
            {cue && <p className="text-xs text-muted-foreground sm:col-span-2">
              Allow time for the release before the scene ends.
              {skit && " The speaker reacts unless you set an actor in JSON. Walks and pose tracks take priority."}
            </p>}
          </fieldset>}
      </div>
    </details>
  );
}
