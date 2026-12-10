"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import {
  mappedRig,
  rigCapabilities,
  rigProblem,
  roles,
  type Rig,
} from "@/series/rig";
import type { CharacterBundle } from "@/series/character";
import { z } from "zod";
const sourceSchema = z.looseObject({
  pack: z.looseObject({
    cast: z
      .array(z.looseObject({ id: z.string(), name: z.string() }))
      .optional(),
    characters: z.array(z.looseObject({ id: z.string() })).optional(),
  }),
  scenes: z.array(
    z.looseObject({
      headline: z.string(),
      staging: z.looseObject({ speaker: z.string().optional() }).optional(),
    }),
  ),
});

export function RigEditor({
  bundle,
  input,
  onEdit,
}: {
  bundle: CharacterBundle;
  input: string;
  onEdit: (s: string) => void;
}) {
  const [rig, setRig] = React.useState(() => mappedRig(bundle)),
    [who, setWho] = React.useState(""),
    [index, setIndex] = React.useState(0),
    [action, setAction] =
      React.useState<ReturnType<typeof rigCapabilities>[number]>("hold"),
    [error, setError] = React.useState("");
  const board = React.useMemo(() => {
    try {
      return sourceSchema.parse(JSON.parse(input));
    } catch {
      return undefined;
    }
  }, [input]);
  const members = board?.pack.cast ?? [],
    actor = who || members[0]?.id;
  const actions = rigCapabilities(rig);
  function update(i: number, delta: Partial<Rig["parts"][number]>) {
    setRig({
      ...rig,
      parts: rig.parts.map((p, j) => (i === j ? { ...p, ...delta } : p)),
    });
  }
  function apply() {
    if (!board || !actor) return;
    const issue = rigProblem(rig, bundle);
    if (issue) {
      setError(issue);
      return;
    }
    const next = structuredClone(board),
      member = next.pack.cast?.find((c) => c.id === actor);
    if (!member) return;
    const scene = next.scenes[index];
    if (!scene) return;
    const existing = next.pack.characters ?? [];
    if (!existing.some((c) => c.id === bundle.id))
      next.pack.characters = [...existing, bundle];
    member.rig = rig;
    const stage = scene.staging ?? {};
    stage.rigActions = [
      ...(Array.isArray(stage.rigActions) ? stage.rigActions : []).filter(
        (c) => c?.who !== actor || c?.line !== 0,
      ),
      {
        who: actor,
        line: 0,
        seconds: 1,
        action: actions.includes(action) ? action : "hold",
      },
    ];
    scene.staging = stage;
    setError("");
    onEdit(JSON.stringify(next, null, 2));
  }
  return (
    <details>
      <summary>Map joints and stage an action</summary>
      {rig.parts.map((p, i) => (
        <fieldset key={p.layer} className="grid grid-cols-2 gap-1">
          <legend>{p.layer}</legend>
          <label>
            Role
            <NativeSelect
              value={p.role}
              onChange={(e) =>
                update(i, { role: e.target.value as typeof p.role })
              }
            >
              {roles.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </NativeSelect>
          </label>
          <label>
            Parent
            <NativeSelect
              value={p.parent ?? ""}
              onChange={(e) =>
                update(i, { parent: e.target.value || undefined })
              }
            >
              <option value="">No parent</option>
              {rig.parts
                .filter((q) => q.layer !== p.layer)
                .map((q) => (
                  <option key={q.layer}>{q.layer}</option>
                ))}
            </NativeSelect>
          </label>
          {(["x", "y"] as const).map((a, n) => (
            <label key={a}>
              Pivot {a}
              <input
                type="number"
                min={0}
                max={128}
                value={p.pivot[n]}
                onChange={(e) => {
                  const pivot: [number, number] = [...p.pivot];
                  pivot[n] = Math.min(128, Math.max(0, Number(e.target.value)));
                  update(i, { pivot });
                }}
              />
            </label>
          ))}
        </fieldset>
      ))}
      {!members.length ? (
        <p>Open a storyboard with a named cast to stage this character.</p>
      ) : (
        <>
          <label>
            Cast member
            <NativeSelect
              aria-label="Cast member"
              value={actor}
              onChange={(e) => setWho(e.target.value)}
            >
              {members.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label>
            Action scene
            <NativeSelect
              aria-label="Action scene"
              value={index}
              onChange={(e) => setIndex(Number(e.target.value))}
            >
              {board?.scenes.map((s, i) => (
                <option value={i} key={i}>
                  {s.headline}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label>
            Action
            <NativeSelect
              aria-label="Action"
              value={actions.includes(action) ? action : "hold"}
              onChange={(e) => setAction(e.target.value as typeof action)}
            >
              {actions.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </NativeSelect>
          </label>
          <Button variant="outline" onClick={apply}>
            Stage mapped character
          </Button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
