"use client";

/**
 * The stickman parts of the series editor: the Cast tab (characters with a
 * style, a colour, a Kokoro voice and personality notes) and, on a skit
 * scene's lines, the speaker and a pose and expression for that line. Both edit
 * the same draft JSON the JSON tab shows, which stays the source of truth.
 */
import * as React from "react";
import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  STICK_EXPRESSIONS,
  STICK_POSES,
  STICK_STYLE_NAMES,
} from "@/series/compose/schema";

type Json = Record<string, unknown>;
export interface CastDraft {
  id: string;
  name: string;
  style?: string;
  color?: string;
  voice?: { voiceId: string; speed?: number };
  notes?: string;
}

const PALETTE = [
  "#22d3ee",
  "#ff9f43",
  "#a78bff",
  "#3ddc84",
  "#ff5c8a",
  "#ffc857",
];
const isObject = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** The cast of a draft episode (empty when it has none). */
export function castOf(draft: Json): CastDraft[] {
  return Array.isArray(draft.cast)
    ? (draft.cast.filter(
        (c) => isObject(c) && typeof c.id === "string",
      ) as unknown as CastDraft[])
    : [];
}

const idFrom = (name: string, taken: string[]) => {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^[^a-z]+/, "")
      .slice(0, 20) || "char";
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}${n}`;
  return id;
};

export function CastTab({
  draft,
  setDraft,
  voices,
}: {
  draft: Json;
  setDraft: (d: Json) => void;
  voices: string[];
}) {
  const cast = castOf(draft);
  const setCast = (next: CastDraft[]) =>
    setDraft({
      ...draft,
      // a cast makes the episode a stickman skit; no cast keeps it as it was
      ...(next.length ? { series: "stickman", cast: next } : {}),
      ...(next.length ? {} : { cast: undefined }),
    });
  const update = (i: number, patch: Partial<CastDraft>) =>
    setCast(cast.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  return (
    <div className="grid gap-4">
      <p className="text-muted-foreground text-sm">
        The characters of a stickman skit. A line spoken by a character uses
        their voice, their mouth moves and their name tag lights up. Put them in
        a scene with a <span className="font-mono">skit</span> element (see the
        guide); the JSON tab shows everything.
      </p>
      {cast.map((c, i) => (
        <Card key={`${c.id}-${i}`}>
          <CardContent className="grid gap-3 p-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
              <div className="grid gap-1.5">
                <Label htmlFor={`cast-name-${i}`}>Name</Label>
                <Input
                  id={`cast-name-${i}`}
                  value={c.name}
                  maxLength={24}
                  onChange={(e) => update(i, { name: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Id (for lines)</Label>
                <Input value={c.id} disabled className="font-mono" />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`cast-style-${i}`}>Style</Label>
                <NativeSelect
                  id={`cast-style-${i}`}
                  value={c.style ?? "classic"}
                  onChange={(e) => update(i, { style: e.target.value })}
                >
                  {STICK_STYLE_NAMES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`cast-color-${i}`}>Colour</Label>
                <Input
                  id={`cast-color-${i}`}
                  type="color"
                  className="h-9 p-1"
                  value={c.color ?? PALETTE[i % PALETTE.length]}
                  onChange={(e) => update(i, { color: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`cast-voice-${i}`}>Voice</Label>
                <NativeSelect
                  id={`cast-voice-${i}`}
                  value={c.voice?.voiceId ?? ""}
                  onChange={(e) =>
                    update(i, {
                      voice: e.target.value
                        ? {
                            voiceId: e.target.value,
                            speed: c.voice?.speed ?? 1,
                          }
                        : undefined,
                    })
                  }
                >
                  <option value="">Episode voice</option>
                  {[
                    ...voices,
                    ...(c.voice && !voices.includes(c.voice.voiceId)
                      ? [c.voice.voiceId]
                      : []),
                  ].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`cast-speed-${i}`}>Speed</Label>
                <Input
                  id={`cast-speed-${i}`}
                  type="number"
                  step="0.02"
                  min={0.7}
                  max={1.3}
                  disabled={!c.voice}
                  value={c.voice?.speed ?? 1}
                  onChange={(e) =>
                    c.voice &&
                    update(i, {
                      voice: {
                        ...c.voice,
                        speed: Number(e.target.value) || 1,
                      },
                    })
                  }
                />
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Textarea
                rows={2}
                aria-label={`${c.name} personality notes`}
                placeholder="Personality notes for the planner (not shown on screen)"
                value={c.notes ?? ""}
                maxLength={400}
                onChange={(e) =>
                  update(i, { notes: e.target.value || undefined })
                }
              />
              <Button
                size="icon"
                variant="ghost"
                className="size-8 shrink-0"
                aria-label={`Remove ${c.name}`}
                onClick={() => setCast(cast.filter((_, j) => j !== i))}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
      <div>
        <Button
          size="sm"
          variant="outline"
          disabled={cast.length >= 6}
          onClick={() => {
            const name = `Character ${cast.length + 1}`;
            setCast([
              ...cast,
              {
                id: idFrom(
                  name,
                  cast.map((c) => c.id),
                ),
                name,
                style:
                  STICK_STYLE_NAMES[cast.length % STICK_STYLE_NAMES.length],
                color: PALETTE[cast.length % PALETTE.length],
              },
            ]);
          }}
        >
          <Plus className="size-3.5" />
          Add a character
        </Button>
      </div>
    </div>
  );
}

type Cue = Json & {
  at?: unknown;
  who?: string;
  pose?: string;
  expression?: string;
};

/** The first skit element of a compose scene, if it has one. */
function skitOf(compose: unknown): (Json & { do?: Cue[] }) | null {
  if (!isObject(compose) || !Array.isArray(compose.elements)) return null;
  const el = compose.elements.find((e) => isObject(e) && e.type === "skit");
  return isObject(el) ? (el as Json & { do?: Cue[] }) : null;
}

/** The cue a line's pickers edit: at the start of line n, for that speaker. */
const isLineCue = (c: Cue, n: number, who: string) =>
  c.who === who &&
  isObject(c.at) &&
  c.at.line === n &&
  c.at.word === undefined &&
  c.at.offset === undefined &&
  c.at.at === undefined;

/**
 * A line of a skit scene: who says it, and the pose and expression they take as
 * it starts (a `do` cue on the scene's skit). Other cues stay on the JSON.
 */
export function SkitLinePickers({
  cast,
  line,
  n,
  compose,
  onLine,
  onCompose,
}: {
  cast: CastDraft[];
  line: { who?: string };
  n: number;
  compose: unknown;
  onLine: (who: string | undefined) => void;
  onCompose: (compose: unknown) => void;
}) {
  const skit = skitOf(compose);
  const who = line.who;
  const cue =
    skit && who ? (skit.do ?? []).find((c) => isLineCue(c, n, who)) : undefined;
  const setCue = (patch: { pose?: string; expression?: string }) => {
    if (!skit || !who || !isObject(compose) || !Array.isArray(compose.elements))
      return;
    const others = (skit.do ?? []).filter((c) => !isLineCue(c, n, who));
    const next: Cue = { ...(cue ?? { at: { line: n }, who }), ...patch };
    if (!next.pose) delete next.pose;
    if (!next.expression) delete next.expression;
    const keep = Object.keys(next).some((k) => k !== "at" && k !== "who");
    const cues = keep ? [...others, next] : others;
    onCompose({
      ...compose,
      elements: compose.elements.map((e) =>
        e === skit ? { ...skit, do: cues } : e,
      ),
    });
  };
  return (
    <div className="flex flex-wrap items-center gap-2 pl-8">
      <span className="text-muted-foreground w-16 shrink-0 text-xs">
        Speaker
      </span>
      <NativeSelect
        className="h-8 w-36 text-xs"
        aria-label={`Line ${n} speaker`}
        value={who ?? ""}
        onChange={(e) => onLine(e.target.value || undefined)}
      >
        <option value="">Narrator (episode voice)</option>
        {cast.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </NativeSelect>
      {skit && who && (
        <>
          <NativeSelect
            className="h-8 w-32 text-xs"
            aria-label={`Line ${n} pose`}
            value={cue?.pose ?? ""}
            onChange={(e) => setCue({ pose: e.target.value || undefined })}
          >
            <option value="">Pose: keep</option>
            {STICK_POSES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            className="h-8 w-36 text-xs"
            aria-label={`Line ${n} expression`}
            value={cue?.expression ?? ""}
            onChange={(e) =>
              setCue({ expression: e.target.value || undefined })
            }
          >
            <option value="">Face: keep</option>
            {STICK_EXPRESSIONS.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </NativeSelect>
        </>
      )}
    </div>
  );
}
