"use client";
import { CinematicMediaSlot } from "./cinematic-media-slot";
import { CinematicSoundtrack } from "./cinematic-soundtrack";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import {
  subjects,
  environments,
  movements,
  cuts,
  shotEffects,
  cinematicShot,
  type CinematicShot,
} from "@/series/cinematic-schema";
import { readDirection, editDirection } from "@/series/cinematic-edit";
import { CinematicControls } from "./cinematic-editor";

function Choice<T extends string>({
  label,
  value,
  options,
  change,
}: {
  label: string;
  value: T;
  options: readonly T[];
  change: (v: T) => void;
}) {
  return (
    <label className="grid min-w-0 gap-1 text-xs">
      {label}
      <NativeSelect
        value={value}
        onChange={(e) => {
          const item = options.find((o) => o === e.target.value);
          if (item) change(item);
        }}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o.replaceAll("-", " ")}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}
function Range({
  label,
  value,
  set,
  min,
  max,
  step = 1,
}: {
  label: string;
  value: number;
  set: (n: number) => void;
  min: number;
  max: number;
  step?: number;
}) {
  return (
    <label className="grid min-w-0 gap-1 text-xs">
      <span className="flex justify-between gap-2">
        {label}
        <span className="tabular-nums">{value}</span>
      </span>
      <input
        type="range"
        className="accent-primary w-full min-w-0"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => set(e.target.valueAsNumber)}
      />
    </label>
  );
}
export function ShotEditor<T>({
  episodeId,
  draft,
  index,
  onChange,
}: {
  episodeId: string;
  draft: T;
  index: number;
  onChange: (d: T) => void;
}) {
  const edit = readDirection(draft);
  if (!edit) return null;
  const { settings, shots } = edit;
  const shot = shots[index]!;
  const c = shot.camera;
  const update = (patch: Partial<CinematicShot>) =>
    onChange(
      editDirection(draft, { change: { index, shot: { ...shot, ...patch } } }),
    );
  const camera = (patch: Partial<typeof c>) =>
    update({ camera: { ...c, ...patch } });
  const focus = c.focus ?? [0, 0];
  const magnification = c.zoom ??
    (
      {
        "macro-push": [0.94, 4],
        pullback: [2.5, 0.9],
        "fpv-flight": [0.7, 2.4],
        dolly: [0.86, 1.37],
      } as Record<string, [number, number]>
    )[c.movement] ?? [1, 1];
  const ramp = c.speedRamp ?? [1, 1, 1];
  return (
    <section className="grid gap-3" aria-label="Shot direction">
      <CinematicControls
        timeline={shots}
        value={settings}
        onChange={(value) =>
          onChange(editDirection(draft, { settings: value }))
        }
      />
      <CinematicSoundtrack
        episodeId={episodeId}
        bpm={settings.bpm}
        soundtrack={settings.soundtrack}
        onChange={(bpm, soundtrack) =>
          onChange(
            editDirection(draft, {
              settings: { ...settings, bpm, soundtrack },
            }),
          )
        }
      />
      <CinematicMediaSlot
        episodeId={episodeId}
        key={edit.draft.scenes[index]!.id}
        slot={edit.draft.scenes[index]!.mediaSlot}
        onChange={(slot) =>
          onChange(editDirection(draft, { media: { index, slot } }))
        }
      />
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="accent-primary"
          checked={settings.loop}
          onChange={(e) =>
            onChange(
              editDirection(draft, {
                settings: { ...settings, loop: e.target.checked },
              }),
            )
          }
        />
        Return to opening frame
      </label>
      <div className="grid gap-3 rounded-xl border p-3">
        <h3 className="text-sm font-semibold">
          Shot {index + 1} · {((60 * shot.beats) / settings.bpm).toFixed(2)} s
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Choice
            label="Subject"
            options={subjects}
            value={shot.subject}
            change={(subject) => update({ subject })}
          />
          <Choice
            label="Environment"
            options={environments}
            value={shot.environment}
            change={(environment) => update({ environment })}
          />
          <Choice
            label="Light"
            options={cinematicShot.shape.light.unwrap().options}
            value={shot.light}
            change={(light) => update({ light })}
          />
          <Choice
            label="Camera move"
            options={movements}
            value={c.movement}
            change={(movement) =>
              update({
                camera: {
                  movement,
                  easing: c.easing,
                  speedRamp: c.speedRamp,
                  ...(movement === "custom"
                    ? {
                        path: [
                          {
                            at: 0,
                            zoom: 1,
                            focus: [0, 0],
                            yaw: 0,
                            pitch: 0,
                            roll: 0,
                          },
                          {
                            at: 1,
                            zoom: 1.35,
                            focus: [0, 0],
                            yaw: 65,
                            pitch: 10,
                            roll: 5,
                          },
                        ],
                      }
                    : {}),
                },
              })
            }
          />
          <Choice
            label="Transition"
            options={cuts}
            value={shot.transition}
            change={(transition) => update({ transition })}
          />
          <Choice
            label="Sound cue"
            options={cinematicShot.shape.cue.unwrap().options}
            value={shot.cue}
            change={(cue) => update({ cue })}
          />
        </div>
        <Range
          label="Beats"
          min={1}
          max={32}
          value={shot.beats}
          set={(beats) => update({ beats })}
        />
        <div className="flex flex-wrap gap-3">
          {shotEffects.map((fx) => (
            <label key={fx} className="flex items-center gap-1 text-xs">
              <input
                type="checkbox"
                className="accent-primary"
                checked={shot.effects.includes(fx)}
                onChange={(e) =>
                  update({
                    effects: e.target.checked
                      ? [...shot.effects, fx]
                      : shot.effects.filter((x) => x !== fx),
                  })
                }
              />
              {fx}
            </label>
          ))}
        </div>
        <label className="grid gap-1 text-xs">
          On-screen label
          <Input
            maxLength={48}
            placeholder="Optional"
            value={shot.label ?? ""}
            onChange={(e) =>
              update({ label: e.target.value.trimStart() || undefined })
            }
          />
        </label>
        <details className="text-sm">
          <summary className="cursor-pointer">Camera path and speed</summary>
          <div className="mt-3 grid grid-cols-2 gap-4">
            <Choice
              label="Easing"
              options={["linear", "smooth", "ease-out", "exponential"] as const}
              value={c.easing}
              change={(easing) => camera({ easing })}
            />
            {c.path ? (
              <p className="text-muted-foreground text-xs">
                {c.path.length} keyframes · Edit timed poses in JSON.
              </p>
            ) : (
              <>
                <Range
                  label="Roll"
                  min={-720}
                  max={720}
                  value={c.roll ?? 0}
                  set={(roll) => camera({ roll })}
                />
                <Range
                  label="Orbital travel"
                  min={-720}
                  max={720}
                  value={
                    c.degrees ??
                    (c.movement === "orbit"
                      ? 160
                      : c.movement === "fpv-flight"
                        ? 70
                        : 0)
                  }
                  set={(degrees) => camera({ degrees })}
                />
                <Range
                  label="Horizontal focus"
                  min={-1}
                  max={1}
                  step={0.01}
                  value={focus[0]}
                  set={(n) => camera({ focus: [n, focus[1]] })}
                />
                <Range
                  label="Vertical focus"
                  min={-1}
                  max={1}
                  step={0.01}
                  value={focus[1]}
                  set={(n) => camera({ focus: [focus[0], n] })}
                />
                {(["Start zoom", "End zoom"] as const).map((label, i) => (
                  <Range
                    key={label}
                    label={label}
                    min={0.6}
                    max={12}
                    step={0.05}
                    value={magnification[i]!}
                    set={(n) =>
                      camera({
                        zoom: i ? [magnification[0], n] : [n, magnification[1]],
                      })
                    }
                  />
                ))}
              </>
            )}
            {["Initial speed", "Middle speed", "Final speed"].map(
              (label, i) => (
                <Range
                  key={label}
                  label={label}
                  min={0.05}
                  max={8}
                  step={0.05}
                  value={ramp[i]!}
                  set={(n) => {
                    const speedRamp: typeof ramp = [...ramp];
                    speedRamp[i] = n;
                    camera({ speedRamp });
                  }}
                />
              ),
            )}
          </div>
        </details>
      </div>
    </section>
  );
}
