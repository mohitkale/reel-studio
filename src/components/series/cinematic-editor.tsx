"use client";

import { useId } from "react";
import { z } from "zod";
import { cinematicTiming } from "@/series/cinematic";
import {
  cinematicLook,
  type CinematicSettings,
  type CinematicShot,
} from "@/series/cinematic-schema";

const palettes = [
  { id: "solar", name: "Solar", colors: ["#f55738", "#f9bc52", "#7df2dc"] },
  { id: "aurora", name: "Aurora", colors: ["#38f545", "#52f9a6", "#cd7df2"] },
  { id: "noir", name: "Noir", colors: ["#ed4050", "#a1a5aa", "#b3b6bc"] },
] as const;
const shots = [
  [0, "Record"],
  [4, "Tunnel"],
  [8, "Saturn"],
  [14, "Return"],
] as const;

export function CinematicControls({
  value,
  timeline,
  onChange,
}: {
  value: CinematicSettings;
  timeline?: CinematicShot[];
  onChange: (next: CinematicSettings) => void;
}) {
  const group = useId();
  const { bpm, motion, palette } = value;
  const length = timeline?.reduce((n, s) => n + s.beats, 0) ?? 16;
  const marks =
    timeline?.map(
      (shot, i) =>
        [
          timeline.slice(0, i).reduce((n, s) => n + s.beats, 0),
          shot.subject,
        ] as const,
    ) ?? shots;
  const camera =
    motion === 0
      ? "Locked"
      : motion === 1
        ? "Full"
        : Math.round(motion * 100) + "%";
  const time = (beat: number) => ((beat * 60) / bpm).toFixed(2) + " s";
  return (
    <div className="@container grid min-w-0 gap-3 rounded-xl border p-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">Cinematic Edits</h3>
        <span className="text-muted-foreground text-xs tabular-nums">
          {length} beats · {time(length)}
        </span>
      </div>
      <div className="grid min-w-0 gap-x-5 gap-y-2 @sm:grid-cols-2">
        <label className="min-w-0">
          <span className="flex justify-between gap-2">
            Tempo <span className="tabular-nums">{bpm} BPM</span>
          </span>
          <input
            aria-label="Tempo"
            aria-valuetext={bpm + " BPM"}
            className="accent-primary block h-7 w-full min-w-0"
            type="range"
            min={60}
            max={180}
            value={bpm}
            onChange={(e) =>
              onChange({ ...value, bpm: e.target.valueAsNumber })
            }
          />
        </label>
        <label className="min-w-0">
          <span className="flex justify-between gap-2">
            Camera intensity <span className="tabular-nums">{camera}</span>
          </span>
          <input
            aria-label="Camera intensity"
            aria-valuetext={camera}
            className="accent-primary block h-7 w-full min-w-0"
            type="range"
            min={0}
            max={100}
            value={Math.round(motion * 100)}
            onChange={(e) =>
              onChange({ ...value, motion: e.target.valueAsNumber / 100 })
            }
          />
        </label>
      </div>
      <fieldset className="flex min-w-0 flex-wrap gap-2">
        <legend className="mb-1">Palette</legend>
        {palettes.map(({ id, name, colors }) => (
          <label
            key={id}
            className="has-checked:border-primary has-checked:bg-primary/5 flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border px-2 py-2 text-xs font-medium"
          >
            <input
              type="radio"
              name={group}
              className="accent-primary"
              checked={palette === id}
              onChange={() => onChange({ ...value, palette: id })}
            />
            <span aria-hidden className="flex overflow-hidden rounded-sm">
              {colors.map((color) => (
                <span
                  key={color}
                  className="h-4 w-2"
                  style={{ backgroundColor: color }}
                />
              ))}
            </span>
            {name}
          </label>
        ))}
      </fieldset>
      <ol
        aria-label="Shot timing"
        className="grid grid-cols-2 gap-2 text-xs tabular-nums @sm:grid-cols-4"
      >
        {marks.map(([beat, name]) => (
          <li
            key={beat}
            className="border-primary/60 grid gap-1 border-l-2 pl-2"
          >
            <span>
              <span className="text-primary font-medium">
                {String(beat + 1).padStart(2, "0")}
              </span>{" "}
              {name}
            </span>
            <span className="text-muted-foreground">{time(beat)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Only the one-scene, music-only pilot owns the full episode clock.
const pilot = z.object({
  score: z.looseObject({
    bpm: z.number().min(60).max(180),
    moments: z.array(z.looseObject({ type: z.string() })),
  }),
  scenes: z.tuple([
    z.looseObject({
      id: z.string(),
      format: z.literal("compose"),
      lines: z.array(z.unknown()).length(0),
      sfx: z.array(z.unknown()),
      compose: z.looseObject({
        elements: z.tuple(
          [
            z.looseObject({
              type: z.literal("cinematic"),
              ...cinematicLook.shape,
            }),
          ],
          z.unknown(),
        ),
      }),
    }),
  ]),
});
const source = z.looseObject({
  source: z.looseObject({
    pack: z.looseObject({ id: z.literal("cinematic-edits") }),
  }),
});

export function CinematicEditor<
  T extends { scenes: unknown[]; authoring?: unknown },
>({ draft, onChange }: { draft: T; onChange: (next: T) => void }) {
  if (draft.scenes.length !== 1) return null;
  const data = pilot.safeParse(draft).data;
  if (!data || data.scenes[0].compose.elements[0].direction) return null;
  const {
    scenes: [scene],
    score,
  } = data;
  const [film, ...overlays] = scene.compose.elements;
  const value = { bpm: score.bpm, motion: film.motion, palette: film.palette };
  function update({ bpm, ...look }: CinematicSettings) {
    const authoring = source.safeParse(draft.authoring).data;
    const next = {
      ...draft,
      scenes: [
        {
          ...scene,
          compose: {
            ...scene.compose,
            elements: [{ ...film, ...look }, ...overlays],
          },
        },
      ],
    };
    if (authoring) {
      authoring.source.pack.cinematic = { bpm, ...look };
      if (look.motion > 0 && authoring.source.reduceMotion === true)
        authoring.source.reduceMotion = false;
    }
    const edited = authoring ? { ...next, authoring } : next;
    if (bpm === score.bpm) return onChange(edited);

    // Only move generated cues. Leave added cues, deleted cues, custom gains
    // and the creator's music and effect volume settings intact.
    const before = cinematicTiming(score.bpm, scene.id);
    const after = cinematicTiming(bpm, scene.id);
    const moments = score.moments.map((cue) => {
      const i = before.score.moments.findIndex(
        (m) =>
          m.type === cue.type &&
          m.scene === cue.scene &&
          m.offset === cue.offset &&
          m.length === cue.length,
      );
      const match = after.score.moments[i];
      return match
        ? {
            ...cue,
            offset: match.offset,
            ...(match.length !== undefined && { length: match.length }),
          }
        : cue;
    });
    const sfx = scene.sfx.map((cue) => {
      if (!Array.isArray(cue)) return cue;
      const i = before.sfx.findIndex(
        (old) => Array.isArray(old) && old[0] === cue[0] && old[1] === cue[1],
      );
      const match = after.sfx[i];
      return Array.isArray(match) ? [match[0], ...cue.slice(1)] : cue;
    });
    onChange({
      ...edited,
      score: { ...score, bpm, moments },
      scenes: [{ ...next.scenes[0], hold: after.hold, sfx }],
    });
  }
  return <CinematicControls value={value} onChange={update} />;
}
