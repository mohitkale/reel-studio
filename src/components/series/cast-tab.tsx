"use client";

/**
 * The stickman parts of the series editor: the Cast tab (characters with a
 * style, a colour, a Kokoro voice and personality notes) and, on a skit
 * scene's lines, the speaker and a pose and expression for that line. Both edit
 * the same draft JSON the JSON tab shows, which stays the source of truth.
 */
import * as React from "react";
import { BookmarkPlus, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { KokoroVoiceField } from "@/components/series/voice-picker";
import {
  SKIT_ACTIONS,
  SKIT_REACTIONS,
  SKIT_HOLDABLE,
  STICK_HOLDABLE,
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
  episodeVoice,
  library,
  onSaveToLibrary,
}: {
  draft: Json;
  setDraft: (d: Json) => void;
  /** The episode's voice, which a character without their own uses. */
  episodeVoice: string;
  /** The cast library (M7.7): characters saved once, to add to this episode. */
  library?: CastDraft[];
  /** Save a character to the cast library. */
  onSaveToLibrary?: (c: CastDraft) => void;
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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-8">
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
              <div className="col-span-2 sm:col-span-3">
                <KokoroVoiceField
                  id={`cast-voice-${i}`}
                  value={c.voice?.voiceId}
                  episodeVoice={episodeVoice}
                  onChange={(v) =>
                    update(i, {
                      voice: v
                        ? { voiceId: v, speed: c.voice?.speed ?? 1 }
                        : undefined,
                    })
                  }
                />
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
              {onSaveToLibrary && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8 shrink-0"
                  aria-label={`Save ${c.name} to the cast library`}
                  title="Save to the cast library"
                  onClick={() => onSaveToLibrary(c)}
                >
                  <BookmarkPlus className="size-3.5" />
                </Button>
              )}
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
        {library && library.length > 0 && (
          <NativeSelect
            className="ml-2 inline-flex h-8 w-56 text-xs"
            aria-label="Add from the cast library"
            value=""
            disabled={cast.length >= 6}
            onChange={(e) => {
              const m = library.find((x) => x.id === e.target.value);
              if (!m) return;
              // a character already in the episode is replaced by the library's copy
              setCast(
                cast.some((c) => c.id === m.id)
                  ? cast.map((c) => (c.id === m.id ? { ...m } : c))
                  : [...cast, { ...m }],
              );
            }}
          >
            <option value="">Add from the cast library…</option>
            {library.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.style ?? "classic"}
                {cast.some((c) => c.id === m.id) ? ", in this episode" : ""})
              </option>
            ))}
          </NativeSelect>
        )}
      </div>
    </div>
  );
}

type Cue = Json & {
  at?: unknown;
  who?: string;
  pose?: string;
  expression?: string;
  hold?: unknown;
};
/** What a character can hold (the round-two props included). */
const HOLDABLE: readonly string[] = [...STICK_HOLDABLE, ...SKIT_HOLDABLE];

type Label = Json & { at?: unknown; term?: string; pause?: number };
type Action = Json & { at?: unknown; type?: string; who?: string };

/** The first skit element of a compose scene, if it has one. */
function skitOf(compose: unknown):
  | (Json & {
      do?: Cue[];
      labels?: Label[];
      actions?: Action[];
      reactions?: Action[];
      cast?: Array<{ id?: string }>;
    })
  | null {
  if (!isObject(compose) || !Array.isArray(compose.elements)) return null;
  const el = compose.elements.find((e) => isObject(e) && e.type === "skit");
  return isObject(el) ? (el as NonNullable<ReturnType<typeof skitOf>>) : null;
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
  const setSkit = (patch: Json) => {
    if (!skit || !isObject(compose) || !Array.isArray(compose.elements)) return;
    onCompose({
      ...compose,
      elements: compose.elements.map((e) =>
        e === skit ? { ...skit, ...patch } : e,
      ),
    });
  };
  // freeze-and-label cards on this line: the voice can pause while one shows (M7.2)
  const labels = (skit?.labels ?? []).filter(
    (l) => isObject(l.at) && l.at.line === n,
  );
  const setPause = (label: Label, seconds: number | undefined) =>
    setSkit({
      labels: (skit?.labels ?? []).map((l) => {
        if (l !== label) return l;
        const { pause: _p, ...rest } = l;
        void _p;
        return seconds ? { ...rest, pause: seconds } : rest;
      }),
    });
  // a two-character action as the line starts (M7.3), with the scene's next character
  const action =
    who !== undefined
      ? (skit?.actions ?? []).find((a) => isLineCue(a as Cue, n, who))
      : undefined;
  const partner = (skit?.cast ?? [])
    .map((c) => c.id)
    .find((id) => id && id !== who);
  const setAction = (type: string) =>
    setSkit({
      actions: [
        ...(skit?.actions ?? []).filter((a) => a !== action),
        ...(type && who && partner
          ? [{ at: { line: n }, type, who, with: partner }]
          : []),
      ],
    });
  // a meme reaction on the speaker as the line starts (M7.5)
  const reaction =
    who !== undefined
      ? (skit?.reactions ?? []).find((a) => isLineCue(a as Cue, n, who))
      : undefined;
  const setReaction = (type: string) =>
    setSkit({
      reactions: [
        ...(skit?.reactions ?? []).filter((a) => a !== reaction),
        ...(type && who ? [{ at: { line: n }, type, who }] : []),
      ],
    });
  const setCue = (patch: {
    pose?: string;
    expression?: string;
    hold?: string;
  }) => {
    if (!skit || !who || !isObject(compose) || !Array.isArray(compose.elements))
      return;
    const others = (skit.do ?? []).filter((c) => !isLineCue(c, n, who));
    const next: Cue = { ...(cue ?? { at: { line: n }, who }), ...patch };
    if (!next.pose) delete next.pose;
    if (!next.expression) delete next.expression;
    if (!next.hold) delete next.hold;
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
          <NativeSelect
            className="h-8 w-32 text-xs"
            aria-label={`Line ${n} hold`}
            value={typeof cue?.hold === "string" ? cue.hold : ""}
            onChange={(e) => setCue({ hold: e.target.value || undefined })}
          >
            <option value="">Hold: keep</option>
            <option value="none">Put it down</option>
            {HOLDABLE.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            className="h-8 w-36 text-xs"
            aria-label={`Line ${n} reaction`}
            value={reaction?.type ?? ""}
            onChange={(e) => setReaction(e.target.value)}
          >
            <option value="">Reaction: none</option>
            {SKIT_REACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </NativeSelect>
          {partner && (
            <NativeSelect
              className="h-8 w-40 text-xs"
              aria-label={`Line ${n} action`}
              value={action?.type ?? ""}
              onChange={(e) => setAction(e.target.value)}
            >
              <option value="">Action: none</option>
              {SKIT_ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {a} with {cast.find((c) => c.id === partner)?.name ?? partner}
                </option>
              ))}
            </NativeSelect>
          )}
        </>
      )}
      {labels.map((l, k) => (
        <label
          key={k}
          className="text-muted-foreground flex items-center gap-1.5 text-xs"
        >
          Freeze card {l.term ? `“${l.term}”` : ""}: pause the voice
          <Input
            className="h-8 w-16 text-xs"
            type="number"
            min={0}
            max={10}
            step={0.5}
            aria-label={`Line ${n} freeze pause`}
            value={l.pause ?? ""}
            onChange={(e) => {
              const v = Number(e.target.value);
              setPause(l, v >= 0.3 ? Math.min(10, v) : undefined);
            }}
          />
          s
        </label>
      ))}
    </div>
  );
}
