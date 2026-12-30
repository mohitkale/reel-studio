"use client";

import * as React from "react";
import { mixes } from "@/series/audio-direction";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Copy,
  Download,
  FolderOpen,
  ImagePlus,
  Loader2,
  Play,
  Plus,
  Save,
  MonitorPlay,
  Square,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";

import {
  useAddSeriesMedia,
  useCancelSeriesRender,
  useDeleteSeriesRender,
  useCheckSeriesEpisode,
  useSeriesReadiness,
  useRenderSeriesEpisode,
  useSaveSeriesEpisode,
  useSaveSeriesCastMember,
  useSeriesCast,
  useSeriesCover,
  type SeriesQuality,
} from "@/hooks/series-episodes";
import { editorRevision } from "@/series/episode-revision";
import { editLineOrder, missingCueWords } from "@/series/line-edits";
import { SceneStrip, sceneLabel, sceneHeadline, editSceneHeadline } from "./scene-strip";
import { useEpisodeHistory } from "./use-episode-history";
import { sceneAssets, reviseFile } from "@/series/scene-assets";
import { SceneAssets } from "./scene-assets";
import { ShotEditor } from "./shot-editor";
import { editDirection, readDirection } from "@/series/cinematic-edit";
import { CinematicEditor } from "./cinematic-editor";
import { syncGeoScene } from "@/series/geo-edit";
import { GeoSceneMaps } from "./geo-scene-maps";
import { GeoSourceReview } from "./geo-source-review";
import { AutoBroll, mediaTypes } from "./auto-b-roll";
import { SpeechDirection } from "./speech-direction";
import { starterContinuation } from "@/series/continue-channels";
import { NextEpisode } from "./next-episode";
import { MakeCut, BundleButton } from "./creator-output";
import { repairCue } from "@/series/cue-repair";
import { OUTRO_SECONDS } from "@/series/outro";
import { initialOutro, OutroFields } from "./outro-fields";
import { TrailerDialog } from "./trailer-dialog";
import { apiGet, apiPost } from "@/lib/api-client";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type {
  SeriesEpisodeDetail,
  SeriesRenderView,
} from "@/library/series-episodes";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { EpisodeDirector } from "./episode-director";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CompilePanel } from "./compile-panel";
import { cn } from "@/lib/utils";
import { coverText, landscapeCover, portraitCover } from "@/series/portrait-cover";
import { PlanTab } from "@/components/series/plan-tab";
import { BrandPanel } from "@/components/series/brand-panel";
import { LanguageDialog } from "@/components/series/language-dialog";
import { HelpDialog } from "@/components/series/help-dialog";
import { ReviseDialog } from "@/components/series/revise-dialog";
import {
  PlatformPicker,
  ExportSummary,
  RenderExports,
} from "@/components/series/platform-export";
import {
  SERIES_PLATFORM_PRESETS,
  type SeriesPlatform,
} from "@/series/platforms";
import {
  SERIES_ASPECTS,
  isSeriesAspect,
  type SeriesAspect,
} from "@/series/aspect";
import { explodeRecipes } from "@/series/compose/recipes";
import { SKIT_SETS, STICK_SETS, TRANSITIONS } from "@/series/compose/schema";
import {
  ProviderVoiceField,
  SeriesSpeechPanel,
  type DraftVoice,
} from "@/components/series/provider-voice-field";
import { LayoutPanel } from "@/components/series/layout-panel";
import { SeriesPreviewPlayer } from "@/components/series/preview-player";
import {
  CastTab,
  castOf,
  SkitLinePickers,
  type CastDraft,
} from "@/components/series/cast-tab";
import {
  durationAdvice,
  formatLeft,
  formatSeconds,
  formatRenderSize,
  steadyEstimate,
} from "@/components/series/format";

import { visualChoice, repeatedArt } from "@/series/visual-choice";
import { applyRoll, rollTargets } from "@/series/b-roll";
import { Text as TextIcon, Monitor, CookingPot, BookOpen, Rocket, Plane, Users, Search, CircleHelp, Smartphone, ClipboardList, Trophy } from "lucide-react";

const illustrationChoices = [
  ["plain", "Headline", TextIcon], ["tech", "Technology", Monitor],
  ["tab-close", "Close tab", Monitor], ["tab-restore", "Restore tab", Monitor],
  ["page-search", "Page search", Search], ["page-highlight", "Highlight matches", Search],
  ["page-match", "Next match", Monitor],
  ["address-bar", "Address bar", Monitor], ["address-entry", "Enter address", Monitor],
  ["updates", "Updates", Smartphone], ["profiles", "Profiles", Users],
  ["guest-list", "Guest list", ClipboardList], ["mystery", "Mystery", Search],
  ["question", "Question", CircleHelp], ["science", "Science", Rocket],
  ["food", "Food", CookingPot], ["travel", "Travel", Plane],
  ["language", "Language", BookOpen], ["sports", "Sports", Trophy],
] as const;

type Json = Record<string, unknown>;
type Line = { text: string; say?: string; who?: string };
type Scene = Json & {
  id: string;
  slug: string;
  format: string;
  lines?: Line[];
  lead?: number;
  tail?: number;
  mood?: { level?: number; progression?: string; pad?: number };
  sfx?: unknown[];
  compose?: unknown;
  data?: Json;
};
type Draft = Json & {
  scenes: Scene[];
  episode?: Json;
  voice?: Json;
  score?: Json;
};

const FORMATS = ["thumb", "sting", "compose", "end"] as const;
const SFX_TYPES = [
  "whoosh",
  "swoosh-down",
  "pop",
  "notif",
  "stamp",
  "cash",
  "flip",
  "impact",
  "bell",
  "chime",
  "type",
  "boing",
  "thud",
  "scratch",
  "slip",
  "alarm",
  "error",
] as const;
const STAGES: Record<string, string> = {
  voice: "Voicing the narration",
  score: "Scoring music and sound",
  build: "Building scenes",
  prepare: "Preparing frames",
  render: "Rendering frames",
  encode: "Encoding the video",
  finish: "Mixing and finishing",
};

const isObject = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const asDraft = (v: unknown): Draft | null =>
  isObject(v) && Array.isArray(v.scenes) ? (v as Draft) : null;
function motionRestriction(draft: Draft, scene: Scene) {
  if (readDirection(draft) || draft.promo || draft.sitePromo) return "directed";
  const authoring = isObject(draft.authoring) ? draft.authoring : undefined;
  if (authoring && Array.isArray(authoring.lockedScenes) && authoring.lockedScenes.includes(scene.slug))
    return "Scene locked";
  const source = authoring && isObject(authoring.source) ? authoring.source : undefined;
  if ((isObject(draft.world) && draft.world.reduced) || (isObject(draft.cafe) && draft.cafe.reduced) ||
      source?.reduceMotion || (source && isObject(source.pack) && source.pack.motion === "reduced"))
    return "Reduced motion";
  return undefined;
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const num = (v: string, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

/** A textarea that edits one JSON value; it applies when the text parses. */
function JsonField({
  label,
  value,
  onChange,
  rows = 10,
  hint,
}: {
  label: string;
  value: unknown;
  onChange: (value: unknown) => void;
  rows?: number;
  hint?: string;
}) {
  const shown = React.useMemo(
    () => (value === undefined ? "" : JSON.stringify(value, null, 2)),
    [value],
  );
  const [text, setText] = React.useState(shown);
  const [error, setError] = React.useState<string | null>(null);
  // What this field last sent up: its own edits come back as `value` and must
  // not reformat the text while typing; any other change replaces the text.
  const [emitted, setEmitted] = React.useState(shown);
  if (shown !== emitted) {
    setEmitted(shown);
    setText(shown);
    setError(null);
  }
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        {error ? (
          <span className="text-destructive text-xs">{error}</span>
        ) : hint ? (
          <span className="text-muted-foreground text-xs">{hint}</span>
        ) : null}
      </div>
      <Textarea
        value={text}
        rows={rows}
        spellCheck={false}
        className="font-mono text-xs"
        onChange={(e) => {
          setText(e.target.value);
          if (!e.target.value.trim()) {
            setError(null);
            setEmitted("");
            onChange(undefined);
            return;
          }
          try {
            const parsed: unknown = JSON.parse(e.target.value);
            setError(null);
            setEmitted(JSON.stringify(parsed, null, 2));
            onChange(parsed);
          } catch (err) {
            setError((err as Error).message.replace(/^JSON\.parse: /, ""));
          }
        }}
      />
    </div>
  );
}

function nextSceneId(scenes: Scene[]): string {
  const used = new Set(scenes.map((s) => s.id));
  for (let n = 1; n < 100; n += 1) {
    const id = `s${String(n).padStart(2, "0")}`;
    if (!used.has(id)) return id;
  }
  return "s99";
}

function SfxEditor({
  cues,
  onChange,
}: {
  cues: unknown[];
  onChange: (cues: unknown[]) => void;
}) {
  const set = (i: number, cue: unknown) =>
    onChange(cues.map((c, j) => (j === i ? cue : c)));
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <Label>Sound effects</Label>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onChange([...cues, [1, "pop", 0.5]])}
        >
          <Plus className="size-3.5" />
          Add cue
        </Button>
      </div>
      {!cues.length && (
        <p className="text-muted-foreground text-xs">No sound effects.</p>
      )}
      {cues.map((cue, i) => {
        const tuple = Array.isArray(cue);
        const c = tuple
          ? {
              at: Number(cue[0] ?? 0),
              type: String(cue[1] ?? "pop"),
              gain: Number(cue[2] ?? 1),
            }
          : isObject(cue)
            ? {
                at: Number(cue.offset ?? 0),
                type: String(cue.type ?? "pop"),
                gain: Number(cue.gain ?? 1),
              }
            : { at: 0, type: "pop", gain: 1 };
        const write = (patch: Partial<typeof c>) => {
          const next = { ...c, ...patch };
          if (tuple)
            set(i, [
              next.at,
              next.type,
              next.gain,
              ...(cue.length > 3 ? [cue[3]] : []),
            ]);
          else
            set(i, {
              ...(isObject(cue) ? cue : {}),
              offset: next.at,
              type: next.type,
              gain: next.gain,
            });
        };
        return (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground w-28 text-xs">
              {tuple
                ? "at second"
                : isObject(cue)
                  ? `line ${String(cue.line)}${cue.word ? ` "${String(cue.word)}"` : ""} +`
                  : "cue"}
            </span>
            <Input
              type="number"
              step="0.05"
              className="h-8 w-20"
              value={c.at}
              aria-label="Time"
              onChange={(e) => write({ at: num(e.target.value, c.at) })}
            />
            <div className="w-36">
              <NativeSelect
                className="h-8"
                value={c.type}
                aria-label="Sound"
                onChange={(e) => write({ type: e.target.value })}
              >
                {SFX_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Input
              type="number"
              step="0.05"
              min={0}
              max={2}
              className="h-8 w-20"
              value={c.gain}
              aria-label="Gain"
              onChange={(e) => write({ gain: num(e.target.value, c.gain) })}
            />
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              aria-label="Remove cue"
              onClick={() => onChange(cues.filter((_, j) => j !== i))}
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        );
      })}
    </div>
  );
}

const CAPTION_STYLES = ["line", "karaoke", "pop", "comic"];
/** An episode's caption style, as the captions picker shows it. */
const captionsOf = (captions: unknown): string => {
  if (!isObject(captions)) return "line";
  return typeof captions.style === "string" &&
    CAPTION_STYLES.includes(captions.style)
    ? captions.style
    : "line";
};
/** Where a skit's captions name the speaker, as the names picker shows it. */
const captionNamesOf = (captions: unknown): string => {
  if (!isObject(captions) || !captions.speakers) return "off";
  const where = captions.speakers === "above" ? "above" : "inline";
  return captions.tint ? `${where}+tint` : where;
};
/** Captions with nothing set are left out of the episode (the plain default). */
const plainCaptions = (c: Record<string, unknown>) =>
  (c.style ?? "line") === "line" &&
  !c.speakers &&
  !c.tint &&
  !c.color &&
  !c.outline &&
  !c.position &&
  !c.emphasis &&
  !c.box;

/** The stickman sets a skit scene can stand in (the round-two ones included). */
const SKIT_SET_CHOICES: readonly string[] = [...STICK_SETS, ...SKIT_SETS];
/** Whether a compose scene has a skit in it. */
const hasSkit = (compose: Json): boolean =>
  Array.isArray(compose.elements) &&
  compose.elements.some((e) => isObject(e) && e.type === "skit");

/** A compose scene's way in, as the transition picker shows it. */
const transitionOf = (compose: Json): string => {
  const t = compose.transition;
  if (typeof t === "string") return t;
  return isObject(t) && typeof t.type === "string" ? t.type : "fade";
};

function SceneForm({
  preview,
  reorder,
  scene,
  scenes,
  onChange,
  cast,
  aspect,
  noCaps,
  episodeId,
}: {
  preview: () => void;
  /** The saved episode: media uploads go to its folder. */
  episodeId: string;
  reorder: (from: number, to: number | null) => void;
  scene: Scene;
  scenes: Scene[];
  onChange: (scene: Scene) => void;
  /** The episode's characters: each line can name its speaker. */
  cast: CastDraft[];
  /** The episode's frame: a recipe explodes to the layout it renders in. */
  aspect: SeriesAspect;
  noCaps: boolean;
}) {
  const lines = scene.lines ?? [];
  const headline = sceneHeadline(scene);
  const position = scenes.indexOf(scene);
  const choices = headline && visualChoice(scene.compose, headline.index, headline.text,
    lines.map((l) => l.text).join(" "), position,
    scenes.flatMap((s) => s.lines?.map((l) => l.text) ?? []).join(" "));
  const choose = (choice: string, src?: string) => {
    if (!choices) return;
    const edited = { ...scene, compose: choices.choose(choice) };
    const updated = src ? applyRoll({ episode: { aspect }, scenes: [edited] }, new Map([[0, src]])).scenes[0]! : edited;
    onChange(updated);
    preview();
  };
  const missing = missingCueWords(scene);
  const setLine = (i: number, line: Line) =>
    onChange({ ...scene, lines: lines.map((l, j) => (j === i ? line : l)) });
  const mood = scene.mood ?? {};
  return (
    <div className="grid min-w-0 grid-cols-1 gap-5 [&_div]:min-w-0 [&_input]:min-w-0 [&_select]:min-w-0 [&_textarea]:min-w-0">
      <div className="grid gap-3">
        {headline && (
          <div className="grid gap-1.5">
            <Label htmlFor="scene-headline">On-screen headline</Label>
            <Textarea
              id="scene-headline"
              rows={2}
              value={headline.text}
              onChange={(event) => onChange(editSceneHeadline(scene, event.target.value))}
            />
            <p className="text-muted-foreground text-xs">
              Changing the headline keeps your narration.
            </p>
          </div>
        )}
        {lines.map((line, i) => (
          <div key={i} className="grid gap-1.5">
            <Label htmlFor={"spoken-line-" + i}>
              Spoken line {i + 1}
              {line.who ? " · " + line.who : ""}
            </Label>
            <Textarea
              id={"spoken-line-" + i}
              rows={2}
              value={line.say ?? line.text}
              onChange={(event) =>
                setLine(i, {
                  ...line,
                  [line.say === undefined ? "text" : "say"]: event.target.value,
                })
              }
            />
            <p className="text-muted-foreground text-xs">
              {line.say === undefined
                ? "Also updates this line’s caption."
                : "Uses a separate voice script. The caption stays as written."}
            </p>
          </div>
        ))}
        {choices && (
          <fieldset className="grid gap-2 rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">Choose a visual</legend>
            <p className="text-muted-foreground text-xs">
              Current visual · {choices.current?.replaceAll("-", " ")}. Choose a layout to preview it. Undo restores your previous design.
            </p>
            <Button size="sm" variant="outline" className="h-auto whitespace-normal"
              onClick={() => choose("suggested")}>
              Suggested · {choices.label}
            </Button>
            {choices.framing && (
              <label className="grid gap-1 text-sm">Illustration layout
                <select className="bg-background rounded-md border p-2" value={choices.framing}
                  onChange={(event) => {
                    onChange({ ...scene, compose: choices.reframe(event.target.value) });
                    preview();
                  }}>
                  <option value="standard">Standard</option>
                  <option value="reverse">Swap sides</option>
                  <option value="focus">Larger illustration</option>
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 xl:grid-cols-4">
              {illustrationChoices.map(([key, label, Icon]) => (
                <Button key={key} variant="outline" className="h-auto flex-col gap-1 px-1 py-2 text-xs whitespace-normal"
                  aria-pressed={choices.current === (key === "plain" ? "Headline" : key)}
                  onClick={() => choose(key)}>
                  <Icon className="size-5" />{label}
                </Button>
              ))}
            </div>
            {rollTargets({ scenes: [scene] }).length > 0 && (
              <AddMediaButton episodeId={episodeId} background
                onAdded={({ src }) => choose("plain", String(src))} />
            )}
          </fieldset>
        )}
        {sceneAssets(scene.compose).map(({ file, index }) => (
          <AddMediaButton
            key={index + file.src}
            episodeId={episodeId}
            replace={file.src}
            onAdded={({ src }) =>
              onChange({
                ...scene,
                compose: reviseFile(scene.compose, index, { src }),
              })
            }
          />
        ))}
      </div>
      <h4 className="border-t pt-3 text-sm font-semibold">Manual controls</h4>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
        <div className="grid gap-1.5">
          <Label>Id</Label>
          <Input value={scene.id} disabled />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="scene-slug">Name</Label>
          <Input
            id="scene-slug"
            value={scene.slug}
            onChange={(e) =>
              onChange({
                ...scene,
                slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
              })
            }
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="scene-format">Kind</Label>
          <NativeSelect
            id="scene-format"
            value={scene.format}
            onChange={(e) => onChange({ ...scene, format: e.target.value })}
          >
            {FORMATS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
            {!FORMATS.includes(scene.format as (typeof FORMATS)[number]) && (
              <option value={scene.format}>{scene.format}</option>
            )}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="scene-lead">Pause before (s)</Label>
          <Input
            id="scene-lead"
            type="number"
            step="0.1"
            value={scene.lead ?? 0.5}
            onChange={(e) =>
              onChange({ ...scene, lead: num(e.target.value, 0.5) })
            }
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="scene-tail">Pause after (s)</Label>
          <Input
            id="scene-tail"
            type="number"
            step="0.1"
            value={scene.tail ?? 0.7}
            onChange={(e) =>
              onChange({ ...scene, tail: num(e.target.value, 0.7) })
            }
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="scene-hold">Lasts at least (s)</Label>
          <Input
            id="scene-hold"
            type="number"
            step="1"
            min="0"
            placeholder="as the lines"
            value={typeof scene.hold === "number" ? scene.hold : ""}
            onChange={(e) => {
              const { hold: _old, ...rest } = scene;
              void _old;
              const v = num(e.target.value, 0);
              onChange(v >= 1 ? { ...rest, hold: v } : rest);
            }}
          />
        </div>
        {scene.format === "compose" && isObject(scene.compose) && (
          <div className="grid gap-1.5">
            <Label htmlFor="scene-transition">Way in</Label>
            <NativeSelect
              id="scene-transition"
              value={transitionOf(scene.compose)}
              onChange={(e) => {
                const { transition: _old, ...rest } = scene.compose as Json;
                void _old;
                onChange({
                  ...scene,
                  compose:
                    e.target.value === "fade"
                      ? rest
                      : { ...rest, transition: e.target.value },
                });
              }}
            >
              {TRANSITIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </NativeSelect>
          </div>
        )}
        {scene.format === "compose" &&
          isObject(scene.compose) &&
          hasSkit(scene.compose) && (
            <div className="grid gap-1.5">
              <Label htmlFor="scene-skit-set">Set</Label>
              <NativeSelect
                id="scene-skit-set"
                value={
                  isObject(scene.compose.set) &&
                  typeof scene.compose.set.type === "string"
                    ? scene.compose.set.type
                    : "office"
                }
                onChange={(e) => {
                  const compose = scene.compose as Json;
                  const old = isObject(compose.set) ? compose.set : {};
                  // a new set keeps the floor line and the beats; set-only fields go
                  onChange({
                    ...scene,
                    compose: {
                      ...compose,
                      set: {
                        type: e.target.value,
                        ...(old.floor !== undefined
                          ? { floor: old.floor }
                          : {}),
                        ...(old.then !== undefined ? { then: old.then } : {}),
                      },
                    },
                  });
                }}
              >
                {SKIT_SET_CHOICES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <Label>Narration</Label>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              onChange({ ...scene, lines: [...lines, { text: "New line." }] })
            }
          >
            <Plus className="size-3.5" />
            Add line
          </Button>
        </div>
        {!lines.length && (
          <p className="text-muted-foreground text-xs">
            No narration in this scene.
          </p>
        )}
        {lines.map((line, i) => (
          <div key={i} className="grid gap-1.5 rounded-lg border p-2">
            <div className="flex items-start gap-2">
              <span className="text-muted-foreground w-6 pt-2 text-xs">
                {i}
              </span>
              <Textarea
                rows={2}
                value={line.text}
                aria-label={`Line ${i} caption`}
                onChange={(e) => setLine(i, { ...line, text: e.target.value })}
              />
              <Button
                size="icon"
                variant="ghost"
                className="size-8 shrink-0"
                aria-label={`Remove line ${i}`}
                onClick={() => reorder(i, null)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
            {missing.has(i) && (
              <p role="alert" className="text-destructive text-sm">
                Check the timing for {Array.from(missing.get(i)!).join(", ")}.
                The cue words are missing from this line.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 pl-8">
              <Button
                size="sm"
                variant="outline"
                disabled={!i}
                aria-label={`Move line ${i} up`}
                onClick={() => reorder(i, i - 1)}
              >
                <ArrowUp />
                Move up
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={i === lines.length - 1}
                aria-label={`Move line ${i} down`}
                onClick={() => reorder(i, i + 1)}
              >
                <ArrowDown />
                Move down
              </Button>
            </div>
            <div className="flex items-center gap-2 pl-8">
              <span className="text-muted-foreground w-16 shrink-0 text-xs">
                Spoken as
              </span>
              <Input
                className="h-8 text-xs"
                placeholder="Same as the caption (set to fix a pronunciation)"
                value={line.say ?? ""}
                onChange={(e) => {
                  const { say: _say, ...rest } = line;
                  void _say;
                  setLine(
                    i,
                    e.target.value ? { ...rest, say: e.target.value } : rest,
                  );
                }}
              />
            </div>
            {cast.length > 0 && (
              <SkitLinePickers
                cast={cast}
                line={line}
                n={i}
                compose={scene.compose}
                onLine={(who) => {
                  const { who: _who, ...rest } = line;
                  void _who;
                  setLine(i, who ? { ...rest, who } : rest);
                }}
                onCompose={(compose) => onChange({ ...scene, compose })}
              />
            )}
          </div>
        ))}
        {scene.format === "compose" && lines.length > 0 && (
          <p className="text-muted-foreground text-xs">
            Timed cues follow a line when you move it here. Keep cue words in
            the line and preview the result.
          </p>
        )}
      </div>

      {scene.lines?.length ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="grid gap-1.5">
            <Label htmlFor="mood-level">Music groove (0–3)</Label>
            <NativeSelect
              id="mood-level"
              value={String(mood.level ?? 0)}
              onChange={(e) =>
                onChange({
                  ...scene,
                  mood: { ...mood, level: Number(e.target.value) },
                })
              }
            >
              {[0, 1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? "0 · pads only" : n}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mood-prog">Chords</Label>
            <NativeSelect
              id="mood-prog"
              value={mood.progression ?? "Am"}
              onChange={(e) =>
                onChange({
                  ...scene,
                  mood: { ...mood, progression: e.target.value },
                })
              }
            >
              <option value="Am">Am (neutral)</option>
              <option value="warm">warm</option>
              <option value="dark">dark</option>
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mood-pad">Pad level</Label>
            <Input
              id="mood-pad"
              type="number"
              step="0.05"
              min={0}
              max={1.5}
              value={mood.pad ?? 0.6}
              onChange={(e) =>
                onChange({
                  ...scene,
                  mood: { ...mood, pad: num(e.target.value, 0.6) },
                })
              }
            />
          </div>
        </div>
      ) : null}

      <SfxEditor
        cues={scene.sfx ?? []}
        onChange={(sfx) => onChange({ ...scene, sfx })}
      />

      {scene.format === "compose" ? (
        <div className="grid gap-1.5">
          <SceneAssets
            scenes={scenes}
            compose={scene.compose}
            onEdit={(compose) => onChange({ ...scene, compose })}
          />
          <JsonField
            label="Visuals (compose: backdrop, camera and elements)"
            hint="Element types and fields: see the episode guide"
            value={scene.compose}
            rows={18}
            onChange={(compose) => onChange({ ...scene, compose })}
          />
          <AddMediaButton
            episodeId={episodeId}
            onAdded={(element) => {
              const compose = isObject(scene.compose) ? scene.compose : {};
              const elements = Array.isArray(compose.elements)
                ? compose.elements
                : [];
              onChange({
                ...scene,
                compose: { ...compose, elements: [...elements, element] },
              });
            }}
          />
          {isObject(scene.compose) &&
            Array.isArray(scene.compose.elements) &&
            scene.compose.elements.some(
              (e) => isObject(e) && e.type === "recipe",
            ) && (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const r = explodeRecipes(scene, aspect, noCaps);
                    if (r.problems.length)
                      toast.error("Fix the recipe first", {
                        description: r.problems.join(" · "),
                      });
                    if (r.exploded) {
                      onChange({ ...scene, compose: r.compose });
                      toast.success(
                        `Exploded ${r.exploded} recipe${r.exploded > 1 ? "s" : ""} into elements`,
                        {
                          description:
                            "Each element can now be edited or moved.",
                        },
                      );
                    }
                  }}
                >
                  <Wand2 className="size-3.5" />
                  Explode recipe
                </Button>
                <span className="text-muted-foreground text-xs">
                  Replaces the recipe with the placed elements it builds, to
                  edit them one by one.
                </span>
              </div>
            )}
        </div>
      ) : (
        <JsonField
          label={`Card data (${scene.format})`}
          value={scene.data ?? {}}
          rows={8}
          onChange={(data) =>
            onChange({ ...scene, data: isObject(data) ? data : {} })
          }
        />
      )}
    </div>
  );
}

function ScenesTab({
  preview,
  draft,
  setDraft,
  episodeId,
  selectedId,
  onSelect,
  issues,
  checking,
}: {
  episodeId: string;
  draft: Draft;
  setDraft: (d: Draft) => void;
  selectedId: string;
  preview: () => void;
  onSelect: (id: string) => void;
  issues: { path: string }[];
  checking: boolean;
}) {
  const strip = React.useRef<HTMLDivElement>(null);
  const scenes = draft.scenes;
  const index = Math.max(
    0,
    scenes.findIndex((scene) => scene.id === selectedId),
  );
  const scene = scenes[index];
  const directedEdit = readDirection(draft);
  const setScenes = (next: Scene[], select?: number) => {
    const directed = editDirection(draft, { scenes: next });
    setDraft(directed === draft ? { ...draft, scenes: next } : directed);
    if (select !== undefined) {
      onSelect(next[select]?.id ?? next[0]?.id ?? "");
      requestAnimationFrame(() => {
        const container = strip.current;
        (
          container?.querySelector<HTMLButtonElement>("[aria-current]") ??
          container?.querySelector("button")
        )?.focus();
      });
    }
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= scenes.length) return;
    const next = [...scenes];
    const [s] = next.splice(from, 1);
    next.splice(to, 0, s!);
    setScenes(next, to);
  };
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div ref={strip} className="grid min-w-0 content-start gap-1.5">
        <SceneStrip
          episodeId={episodeId}
          scenes={scenes}
          index={index}
          issues={issues}
          speed={draft.voice?.speed}
          checking={checking}
          onSelect={onSelect}
        />
        <Button
          size="sm"
          variant="outline"
          disabled={scenes.length >= (directedEdit ? 30 : 90)}
          onClick={() =>
            setScenes(
              [
                ...scenes.slice(0, index + 1),
                {
                  ...(directedEdit && scene
                    ? { ...clone(scene), id: nextSceneId(scenes) }
                    : {
                        id: nextSceneId(scenes),
                        slug: "new-scene",
                        format: "compose",
                        lines: [{ text: "A new line." }],
                        mood: { level: 1, progression: "Am", pad: 0.55 },
                        sfx: [],
                        compose: {
                          set: { type: "dark" },
                          elements: [
                            {
                              type: "title",
                              text: "NEW SCENE",
                              x: 160,
                              y: 420,
                            },
                          ],
                        },
                      }),
                },
                ...scenes.slice(index + 1),
              ],
              index + 1,
            )
          }
        >
          <Plus className="size-3.5" />
          {directedEdit ? "Add shot after" : "Add scene after"}
        </Button>
      </div>
      {scene ? (
        <Card className="min-w-0">
          <CardContent className="grid grid-cols-1 gap-4 p-3 sm:p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="mr-auto text-sm font-semibold wrap-anywhere">
                Scene {index + 1} · {sceneLabel(scene)}
              </h3>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => move(index, index - 1)}
                disabled={index === 0}
              >
                <ArrowUp className="size-3.5" />
                Up
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => move(index, index + 1)}
                disabled={index === scenes.length - 1}
              >
                <ArrowDown className="size-3.5" />
                Down
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={scenes.length >= (directedEdit ? 30 : 90)}
                onClick={() =>
                  setScenes(
                    [
                      ...scenes.slice(0, index + 1),
                      { ...clone(scene), id: nextSceneId(scenes) },
                      ...scenes.slice(index + 1),
                    ],
                    index + 1,
                  )
                }
              >
                <Copy className="size-3.5" />
                Duplicate
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="hover:text-destructive"
                onClick={() =>
                  setScenes(
                    scenes.filter((_, j) => j !== index),
                    Math.max(0, index - 1),
                  )
                }
              >
                <Trash2 className="size-3.5" />
                Delete
              </Button>
            </div>
            <ShotEditor
              episodeId={episodeId}
              draft={draft}
              index={index}
              onChange={setDraft}
            />
            <CinematicEditor draft={draft} onChange={setDraft} />
            <GeoSceneMaps
              scene={scene}
              aspect={aspectOf(draft)}
              evidence={draft.evidence}
              onChange={(compose) =>
                setDraft(syncGeoScene(draft, index, { ...scene, compose }))
              }
            />
            <SceneForm
              preview={() => { onSelect(scene.id); preview(); }}
              reorder={(from, to) => {
                try {
                  setDraft(editLineOrder(draft, index, from, to));
                } catch (e) {
                  toast.error((e as Error).message);
                }
              }}
              key={`${scene.id}-${index}`}
              scene={scene}
              scenes={scenes}
              cast={castOf(draft)}
              noCaps={isObject(draft.episode) && Array.isArray(draft.episode.noCaps) && draft.episode.noCaps.includes(scene.id)}
              aspect={aspectOf(draft)}
              episodeId={episodeId}
              onChange={(s) => setDraft(syncGeoScene(draft, index, s))}
            />
          </CardContent>
        </Card>
      ) : (
        <p className="text-muted-foreground text-sm">No scenes yet.</p>
      )}
    </div>
  );
}

/**
 * Upload an image or a short clip into the episode's media/ folder and add a
 * `media` element showing it (centred, on the scene's first line), to place
 * and style in the visuals JSON.
 */
function AddMediaButton({
  background,
  episodeId,
  onAdded,
  replace,
}: {
  episodeId: string;
  replace?: string;
  background?: boolean;
  onAdded: (element: Record<string, unknown>) => void;
}) {
  const add = useAddSeriesMedia(episodeId);
  // Apply to the latest scene so typing during an upload is preserved.
  const latest = React.useRef(onAdded);
  React.useLayoutEffect(() => {
    latest.current = onAdded;
  }, [onAdded]);
  const fileRef = React.useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={add.isPending}
        onClick={() => fileRef.current?.click()}
      >
        {add.isPending ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <ImagePlus className="size-3.5" />
        )}
        {background ? "Use my media" : replace ? "Replace visual" : "Add media"}
      </Button>
      <span className="text-muted-foreground text-xs wrap-anywhere">
        {background ? "Use a screenshot or clip behind the headline." : replace ??
          "An image, screenshot, logo or short clip (muted under the voice)."}
      </span>
      <input
        ref={fileRef}
        type="file"
        accept={mediaTypes}
        className="hidden"
        data-testid={background ? "visual-background-input" : replace ? "replace-visual-input" : "add-media-input"}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file)
            add.mutate(file, {
              onSuccess: (m) => {
                latest.current({
                  type: "media",
                  src: m.src,
                  x: 360,
                  y: 200,
                  w: 1200,
                  h: 675,
                  in: { line: 0 },
                });
                toast.success(`Added ${m.src}`, {
                  description: background ? "Preview your new background." : replace
                    ? "Placement and timing preserved."
                    : "Move or style it in the visuals above.",
                });
              },
              onError: (err) =>
                toast.error("Could not add the media", {
                  description: (err as Error).message,
                }),
            });
        }}
      />
    </div>
  );
}

function CoverPanel({ episode, draft, setHeadline, setScene }: {
  episode: SeriesEpisodeDetail;
  draft: Draft;
  setHeadline: (v: string | undefined) => void;
  setScene: (v: string | undefined) => void;
}) {
  const portrait = aspectOf(draft) === "9:16";
  const wide = aspectOf(draft) === "16:9";
  const scene = wide && draft.scenes.find((s) => s.id === draft.episode?.coverScene);
  const headline = String(draft.episode?.coverHeadline ?? "");
  const mark = String(draft.episode?.mark || episode.name);
  const first = draft.scenes[0];
  const authored = first?.format === "thumb" || first?.data?.thumbnail === true;
  const artwork = portrait && (!authored || headline.trim())
    ? portraitCover(mark, false, headline)
    : wide && !scene && headline.trim() ? landscapeCover(mark, headline) : null;
  const src = episode.coverUrl ?? (artwork ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(artwork) : null);
  const cover = useSeriesCover(episode.id);
  const fileRef = React.useRef<HTMLInputElement>(null);
  return (
    <div className="grid gap-2">
      <Label>Cover image (optional)</Label>
      <div className="flex flex-wrap gap-3">
        <div className={cn("bg-muted flex shrink-0 items-center justify-center overflow-hidden rounded-lg border", portrait ? "aspect-[9/16] w-24" : "aspect-video w-48")}>
          {src ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={src}
              alt="Cover"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-muted-foreground px-2 text-center text-xs">
              {scene ? "Frame from " + scene.slug + " at export" : authored ? "Opening card" : "Automatic thumbnail"}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground max-w-sm text-xs">
            Upload a cover in the video’s frame shape to use it as the first frame and thumbnail.
            {portrait && " The profile grid uses the center 3:4 crop."}
          </p>
          {wide && !episode.coverUrl && (
            <label className="grid gap-1 text-sm">Thumbnail source
              <select className="bg-background max-w-full rounded-md border p-2" value={scene ? scene.id : ""}
                onChange={(event) => setScene(event.target.value || undefined)}>
                <option value="">Cover headline or automatic</option>
                {draft.scenes.map((s, i) => <option key={s.id} value={s.id}>Scene {i + 1} · {s.slug}</option>)}
              </select>
              {scene && "Uses the middle of this scene, including visible captions."}
            </label>
          )}
          {(portrait || wide) && !scene && !episode.coverUrl && (
            <label className="text-sm">
              Cover headline
              <Input value={headline} maxLength={80}
                placeholder={authored ? "Use opening card" : wide ? "Automatic frame" : coverText(mark).headline}
                onChange={(event) => setHeadline(event.target.value || undefined)} />
            </label>
          )}
          {portrait && src && (
            <figure className="text-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="Profile grid crop" className="aspect-[3/4] w-20 rounded object-cover" />
              <figcaption>Profile grid</figcaption>
            </figure>
          )}
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={cover.isPending}
              onClick={() => fileRef.current?.click()}
            >
              {cover.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <ImagePlus className="size-3.5" />
              )}
              Upload image
            </Button>
            {episode.coverUrl && (
              <Button
                size="sm"
                variant="ghost"
                disabled={cover.isPending}
                onClick={() => cover.mutate(null)}
              >
                <Trash2 className="size-3.5" />
                Remove
              </Button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file)
                cover.mutate(file, {
                  onError: (err) =>
                    toast.error("Could not set the cover", {
                      description: (err as Error).message,
                    }),
                });
            }}
          />
        </div>
      </div>
    </div>
  );
}

function EpisodeTab({
  draft,
  setDraft,
  episode,
  onReplaced,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  episode: SeriesEpisodeDetail;
  /** The episode was saved on the server with changes (a brand kit). */
  onReplaced: (json: unknown) => void;
}) {
  const ep = isObject(draft.episode) ? draft.episode : {};
  const voice = isObject(draft.voice) ? draft.voice : {};
  const score = isObject(draft.score) ? draft.score : {};
  const setEp = (patch: Json) =>
    setDraft({ ...draft, episode: { ...ep, ...patch } });
  const starter = starterContinuation(draft);
  const authoring = isObject(draft.authoring) ? draft.authoring : undefined;
  const defaults = starter?.style;
  const setVoice = (next: Json, future = false) => {
    if (!defaults || !authoring) {
      setDraft({ ...draft, voice: next });
      return;
    }
    const starterDefaults = future
      ? { ...defaults, voiceId: next.voiceId, speed: next.speed ?? 1.04 }
      : defaults;
    setDraft({ ...draft, voice: next, authoring: { ...authoring, starterDefaults } });
  };
  const setScore = (patch: Json) =>
    setDraft({ ...draft, score: { ...score, ...patch } });
  return (
    <div className="grid gap-5">
      <CoverPanel episode={episode} draft={draft} setScene={(coverScene) => setEp({ coverScene })} setHeadline={(coverHeadline) => setEp({ coverHeadline })} />
      <SpeechDirection
        scenes={draft.scenes}
        onMix={setScore}
        show={
          isObject(draft.channel) &&
          isObject(draft.channel.profile) &&
          typeof draft.channel.profile.id === "string"
            ? draft.channel.profile.id
            : "default"
        }
        onApply={(scenes) => setDraft({ ...draft, scenes })}
      />
      <SeriesSpeechPanel episode={draft} />
      <BrandPanel episodeId={episode.id} draft={draft} onApplied={onReplaced} />
      <div className="grid gap-3 sm:grid-cols-[1fr_110px_110px_170px_170px_210px]">
        <div className="grid gap-1.5">
          <Label htmlFor="ep-mark">Series mark (top left)</Label>
          <Input
            id="ep-mark"
            value={typeof ep.mark === "string" ? ep.mark : ""}
            onChange={(e) => setEp({ mark: e.target.value })}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ep-from">Mark from</Label>
          <Input
            id="ep-from"
            placeholder="s02"
            value={typeof ep.markFrom === "string" ? ep.markFrom : ""}
            onChange={(e) => setEp({ markFrom: e.target.value || undefined })}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ep-to">Mark to</Label>
          <Input
            id="ep-to"
            placeholder="s16"
            value={typeof ep.markTo === "string" ? ep.markTo : ""}
            onChange={(e) => setEp({ markTo: e.target.value || undefined })}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ep-aspect">Frame</Label>
          <NativeSelect
            id="ep-aspect"
            value={aspectOf(draft)}
            onChange={(e) =>
              setEp({
                aspect: e.target.value === "16:9" ? undefined : e.target.value,
              })
            }
          >
            {SERIES_ASPECTS.map((a) => (
              <option key={a} value={a}>
                {ASPECT_LABEL[a]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ep-rotate">Backdrops</Label>
          <NativeSelect
            id="ep-rotate"
            value={ep.rotate ? "rotate" : "written"}
            onChange={(e) =>
              setEp({
                rotate: e.target.value === "rotate" ? true : undefined,
              })
            }
          >
            <option value="written">As each scene says</option>
            <option value="rotate">Vary per scene</option>
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ep-captions">Captions</Label>
          <NativeSelect
            id="ep-captions"
            value={captionsOf(ep.captions)}
            onChange={(e) => {
              const rest = isObject(ep.captions) ? ep.captions : {};
              const next = { ...rest, style: e.target.value };
              setEp({ captions: plainCaptions(next) ? undefined : next });
            }}
          >
            <option value="line">Lines</option>
            <option value="karaoke">Word by word</option>
            <option value="pop">Words pop in</option>
            <option value="comic">Comic box</option>
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ep-capnames">Speaker names</Label>
          <NativeSelect
            id="ep-capnames"
            value={captionNamesOf(ep.captions)}
            onChange={(e) => {
              const [where, tint] = e.target.value.split("+");
              const rest = isObject(ep.captions) ? ep.captions : {};
              const next: Record<string, unknown> = {
                ...rest,
                speakers:
                  where === "above" ? "above" : where === "inline" || undefined,
                tint: tint ? true : undefined,
              };
              setEp({ captions: plainCaptions(next) ? undefined : next });
            }}
          >
            <option value="off">Off</option>
            <option value="inline">Before the line</option>
            <option value="above">On a tab above</option>
            <option value="inline+tint">Before, line in their colour</option>
            <option value="above+tint">Above, line in their colour</option>
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ep-capbox">Caption box</Label>
          <NativeSelect
            id="ep-capbox"
            value={isObject(ep.captions) && ep.captions.box ? "box" : "plain"}
            onChange={(e) => {
              const rest = isObject(ep.captions) ? ep.captions : {};
              const next: Record<string, unknown> = {
                ...rest,
                box: e.target.value === "box" ? true : undefined,
              };
              setEp({ captions: plainCaptions(next) ? undefined : next });
            }}
          >
            <option value="plain">Plain (dark sets)</option>
            <option value="box">On a dark box (light sets)</option>
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ep-lipsync">Lip sync</Label>
          <NativeSelect
            id="ep-lipsync"
            value={ep.lipSync === "phonemes" ? "phonemes" : "letters"}
            onChange={(e) =>
              setEp({
                lipSync: e.target.value === "phonemes" ? "phonemes" : undefined,
              })
            }
          >
            <option value="letters">From the letters</option>
            <option value="phonemes">From the voice (phonemes)</option>
          </NativeSelect>
        </div>
      </div>
      {defaults && authoring && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Future episodes · {defaults.voiceId} · {defaults.speed}×</span>
          {!starter?.replacementFor &&
            (voice.voiceId !== defaults.voiceId || (voice.speed ?? 1.04) !== defaults.speed) && (
              <>
                <span>Voice changes apply to this episode only.</span>
                <Button variant="outline" size="sm" onClick={() => setVoice(voice, true)}>
                  Use this voice and speed for future episodes
                </Button>
              </>
            )}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-5">
        <div className="sm:col-span-2">
          <ProviderVoiceField
            id="ep-voice"
            value={
              {
                ...voice,
                voiceId:
                  typeof voice.voiceId === "string"
                    ? voice.voiceId
                    : "af_heart",
              } as DraftVoice
            }
            onChange={(v) =>
              setVoice(v ?? { voiceId: "af_heart" })
            }
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ep-speed">Speed</Label>
          <Input
            id="ep-speed"
            type="number"
            step="0.01"
            min={0.7}
            max={1.3}
            value={typeof voice.speed === "number" ? voice.speed : 1.04}
            onChange={(e) => setVoice({ ...voice, speed: num(e.target.value, 1.04) })}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ep-music">Music volume</Label>
          <Input
            id="ep-music"
            type="number"
            step="0.02"
            min={0}
            max={2}
            value={
              typeof score.musicVolume === "number"
                ? score.musicVolume
                : mixes.Balanced.musicVolume
            }
            onChange={(e) =>
              setScore({
                musicVolume: num(e.target.value, mixes.Balanced.musicVolume),
              })
            }
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ep-sfx">Sound effects volume</Label>
          <Input
            id="ep-sfx"
            type="number"
            step="0.02"
            min={0}
            max={2}
            value={typeof score.sfxVolume === "number" ? score.sfxVolume : 0.62}
            onChange={(e) => setScore({ sfxVolume: num(e.target.value, 0.62) })}
          />
        </div>
      </div>
      <JsonField
        label="On-screen counters (HUD)"
        hint='[{ "label": "DAY", "keys": [["s02", 32], ["s04", 33]] }]'
        value={ep.hud ?? []}
        rows={6}
        onChange={(hud) => setEp({ hud })}
      />
      <JsonField
        label="Music moments (drone, riser, braam, motif, groove)"
        value={score.moments ?? []}
        rows={10}
        onChange={(moments) => setScore({ moments })}
      />
    </div>
  );
}

function JsonTab({
  draft,
  setDraft,
  name,
}: {
  draft: unknown;
  setDraft: (d: unknown) => void;
  name: string;
}) {
  const [text, setText] = React.useState(() => JSON.stringify(draft, null, 2));
  const [error, setError] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const apply = (value: string) => {
    try {
      setDraft(JSON.parse(value));
      setError(null);
      toast.success("JSON applied; save to keep it");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => apply(text)}>
          Apply JSON
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="size-3.5" />
          Load a .json file
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const blob = new Blob([JSON.stringify(draft, null, 2)], {
              type: "application/json",
            });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = `${name.replace(/[^\w-]+/g, "-").toLowerCase() || "episode"}.json`;
            a.click();
            URL.revokeObjectURL(a.href);
          }}
        >
          <Download className="size-3.5" />
          Download
        </Button>
        {error && <span className="text-destructive text-xs">{error}</span>}
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const value = await file.text();
            setText(value);
            apply(value);
          }}
        />
      </div>
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        className="h-[65vh] font-mono text-xs"
        aria-label="Episode JSON"
      />
    </div>
  );
}

/** A ticking clock, so the elapsed time and time left move between polls. */
function useNow(on: boolean) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [on]);
  return now;
}

const ASPECT_LABEL: Record<SeriesAspect, string> = {
  "16:9": "16:9 (YouTube)",
  "9:16": "9:16 (Shorts, Reels)",
  "1:1": "1:1 (square)",
};

/** The frame a draft episode is set to (16:9 unless it says otherwise). */
function aspectOf(draft: Draft): SeriesAspect {
  const a = isObject(draft.episode) ? draft.episode.aspect : undefined;
  return isSeriesAspect(a) ? a : "16:9";
}

const QUALITY_LABEL: Record<string, string> = {
  check: "check 360p",
  preview: "preview 720p",
  draft: "draft 1080p",
  standard: "standard 1080p",
  high: "high 1080p",
};

function RenderProgress({ render }: { render: SeriesRenderView }) {
  const running = render.state === "running";
  const now = useNow(running || render.state === "queued");
  const [eta, setEta] = React.useState<{
    key: string;
    at: number;
    left: number | null;
  }>({ key: "", at: 0, left: null });
  const key = `${render.etaSeconds}|${render.percent}|${render.stage}`;
  if (eta.key !== key) {
    const shown = eta.left != null ? eta.left - (now - eta.at) / 1000 : null;
    setEta({
      key,
      at: now,
      left: steadyEstimate(shown, render.etaSeconds),
    });
  }
  const elapsed = render.startedAt
    ? Math.max(0, (now - new Date(render.startedAt).getTime()) / 1000)
    : null;
  const left =
    eta.left != null ? Math.max(1, eta.left - (now - eta.at) / 1000) : null;
  return (
    <div className="grid gap-1.5">
      <div
        className="bg-muted h-3 overflow-hidden rounded-full"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={render.percent}
        aria-label="Render progress"
      >
        {render.percent > 0 ? (
          <div
            className={`bg-primary h-full rounded-full transition-[width] duration-700 ease-out ${running ? "progress-live" : ""}`}
            style={{ width: `${render.percent}%` }}
          />
        ) : (
          running && <div className="progress-waiting h-full w-full" />
        )}
      </div>
      <div className="text-muted-foreground flex flex-wrap justify-between gap-x-4 text-xs">
        <span>
          {render.state === "queued"
            ? "Waiting for the worker"
            : `${STAGES[render.stage ?? ""] ?? "Starting"} · ${render.percent}%`}
          {render.frames != null && render.totalFrames != null && (
            <span className="tabular-nums">
              {" "}
              · {render.frames.toLocaleString()} /{" "}
              {render.totalFrames.toLocaleString()} frames
              {render.fps ? ` · ${render.fps} fps` : ""}
            </span>
          )}
        </span>
        {render.state === "queued" &&
          now - Date.parse(render.createdAt) >= 60_000 && (
            <span>
              Queued for{" "}
              {formatSeconds((now - Date.parse(render.createdAt)) / 1000)}. If
              no other job is running, check that the Studio worker is running
              in your terminal.
            </span>
          )}
        {running && (
          <span className="tabular-nums">
            {elapsed != null && `${formatSeconds(elapsed)} elapsed · `}
            {left != null
              ? `about ${formatLeft(left)} left`
              : "estimating time left…"}
          </span>
        )}
      </div>
    </div>
  );
}

function RenderRow({
  targetSeconds,
  episodeId,
  render,
  version,
  onCancel,
  canceling,
  retryDisabled,
  onRetry,
}: {
  episodeId: string;
  targetSeconds?: number;
  render: SeriesRenderView;
  retryDisabled: boolean;
  onRetry: () => void;
  /** 1 for the episode's first render. */
  version: number;
  onCancel: () => void;
  canceling: boolean;
}) {
  const remove = useDeleteSeriesRender(episodeId);
  const copyPath = async () => {
    try {
      if (!navigator.clipboard)
        throw new Error("Clipboard access is unavailable");
      const readPath = () =>
        apiGet<{ path: string }>(
          `/api/series-episodes/${episodeId}/renders/${render.jobId}?path=true`,
        ).then((r) => r.path);
      // Start the clipboard operation during the click, including on Safari.
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
        const item = new ClipboardItem({
          "text/plain": readPath().then(
            (value) => new Blob([value], { type: "text/plain" }),
          ),
        });
        await navigator.clipboard.write([item]);
      } else {
        await navigator.clipboard.writeText(await readPath());
      }
      toast.success("MP4 path copied");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not copy the MP4 path",
      );
    }
  };
  const active = ["queued", "running"].includes(render.state);
  const label = `Version ${version}`;
  const fileName = render.videoUrl?.split("/").pop() ?? "";
  const file = fileName.replace(/\.mp4$/i, "");
  const bytes = render.sizeBytes;
  const [mediaDuration, setMediaDuration] = React.useState<number | null>(null);
  const openFolder = () =>
    apiPost(`/api/series-episodes/${episodeId}/renders/${render.jobId}`, {
      action: "open-folder",
    }).catch((e: Error) => toast.error(e.message));
  return (
    <Card>
      <CardContent className="grid gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge
            variant={
              render.state === "succeeded"
                ? "secondary"
                : render.state === "failed"
                  ? "destructive"
                  : "outline"
            }
          >
            {render.state === "missing"
              ? "Interrupted"
              : render.state === "awaiting_approval"
                ? "Waiting for approval"
                : render.state}
          </Badge>
          <span className="text-sm font-medium">{label}</span>
          <span className="text-muted-foreground text-xs">
            {QUALITY_LABEL[render.quality] ?? render.quality} · {render.aspect}{" "}
            ·{" "}
            {render.platform
              ? `for ${SERIES_PLATFORM_PRESETS[render.platform].name} · `
              : ""}
            {new Date(render.createdAt).toLocaleString()}
            {render.durationSeconds
              ? ` · ${formatSeconds(render.durationSeconds)} long`
              : ""}
            {render.seconds
              ? ` · made in ${formatSeconds(render.seconds)}`
              : ""}
          </span>
          {active && (
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto"
              disabled={canceling}
              onClick={onCancel}
            >
              <Square className="size-3.5" />
              {canceling ? "Canceling…" : "Cancel"}
            </Button>
          )}
        </div>
        {targetSeconds && render.videoUrl && (mediaDuration ?? render.durationSeconds) != null && (
          <p className="text-sm">
            {durationAdvice(targetSeconds, mediaDuration ?? render.durationSeconds!, "Export")}
            {render.outro && " · Includes the branded outro"}
          </p>
        )}
        {active && <RenderProgress render={render} />}
        {render.error && (
          <p className="text-destructive text-xs break-words">{render.error}</p>
        )}
        {!render.videoUrl &&
          ["failed", "missing", "canceled"].includes(render.state) && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={retryDisabled}
                onClick={onRetry}
              >
                Retry version {version}
              </Button>
              <span className="text-muted-foreground text-xs">
                Creates a new version with these settings and the current
                episode.
              </span>
            </div>
          )}
        {render.videoUrl && (
          <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
            <figure className="grid min-w-0 content-start gap-1.5">
              <video
                onLoadedMetadata={(e) => {
                  const seconds = e.currentTarget.duration;
                  if (Number.isFinite(seconds) && seconds > 0)
                    setMediaDuration(Math.floor(seconds * 1000) / 1000);
                }}
                src={render.videoUrl}
                poster={render.thumbnailUrl ?? undefined}
                controls
                preload="metadata"
                className="mx-auto block max-h-[60dvh] w-auto max-w-full rounded-lg bg-black object-contain"
              />
              <figcaption className="text-muted-foreground flex flex-wrap gap-x-2 text-xs">
                <span className="text-foreground font-medium">{label}</span>
                <button
                  type="button"
                  title="Open episode renders folder"
                  onClick={openFolder}
                  className="inline-flex min-w-0 items-center gap-1 text-left underline-offset-2 hover:underline"
                >
                  <FolderOpen className="size-3.5 shrink-0" />
                  <span className="break-all">Open folder · {fileName}</span>
                  {bytes != null && (
                    <span className="shrink-0">
                      · {formatRenderSize(bytes)}
                    </span>
                  )}
                </button>
              </figcaption>
            </figure>
            <div className="grid content-start gap-2">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={remove.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Delete ${file}.mp4, its thumbnails, trailers, remix data and platform exports from this computer?`,
                      )
                    ) {
                      remove.mutate(render.jobId, {
                        onSuccess: () => toast.success("Render deleted"),
                        onError: (error) => toast.error(error.message),
                      });
                    }
                  }}
                >
                  <Trash2 aria-hidden="true" />
                  Delete
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={remove.isPending}
                  onClick={copyPath}
                >
                  <Copy aria-hidden="true" />
                  Copy path
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button asChild size="sm" className="px-2">
                  <a href={render.videoUrl} download={`${file}.mp4`}>
                    <Download className="size-3.5" />
                    Download MP4
                  </a>
                </Button>
                {render.thumbnailUrl ? (
                  <Button asChild size="sm" variant="outline">
                    <a
                      href={render.thumbnailUrl}
                      download={render.thumbnailUrl.split("/").pop()}
                    >
                      <Download className="size-3.5" />
                      Thumbnail
                    </a>
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled
                    title="This render has no thumbnail"
                  >
                    <Download className="size-3.5" />
                    Thumbnail
                  </Button>
                )}
              </div>
              <p className="text-muted-foreground text-xs">
                To post from your phone, download the MP4. AirDrop it from a Mac,
                copy it by USB or save it to a synced drive, then open it in your phone’s gallery.
              </p>
              <Button asChild variant="outline" size="sm">
                <Link href={"/library#episode-" + episodeId}>
                  Find in Library
                </Link>
              </Button>
              <BundleButton id={episodeId} job={render.jobId} />
              <TrailerDialog
                episodeId={episodeId}
                jobId={render.jobId}
                original={render.aspect}
                seconds={mediaDuration ?? render.durationSeconds}
              />
              {render.trailers?.map((url) => (
                <a
                  key={url}
                  className="text-xs break-all underline"
                  href={url}
                  download
                >
                  {url.split("/").pop()}
                </a>
              ))}
              <RenderExports episodeId={episodeId} render={render} />
              {render.contactSheetUrl && (
                <a
                  href={render.contactSheetUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={render.contactSheetUrl}
                    alt="One frame per scene"
                    className="w-full rounded-md border"
                  />
                </a>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function RendersTab({
  episode,
  dirty,
  checking,
  saveFirst,
}: {
  episode: SeriesEpisodeDetail;
  dirty: boolean;
  checking: boolean;
  saveFirst: () => Promise<boolean>;
}) {
  const [outro, setOutro] = React.useState(initialOutro);
  const [approvedDraft, approveDraft] = React.useState<string>();
  const incomplete = episode.planStatus;
  const defaults = episode.renders.find((r) => r.videoUrl) ?? episode.continuation?.exportSettings;
  const [quality, setQuality] = React.useState<SeriesQuality>(defaults?.quality ?? "standard");
  // the episode's own frame, or a cut in another one (a 9:16 cut of a 16:9 episode)
  const [cut, setCut] = React.useState<SeriesAspect | "">(
    defaults && !defaults.platform && defaults.aspect !== (episode.frame ?? "16:9") ? defaults.aspect : "",
  );
  // a platform sets the frame, caption style and encode (M9.4)
  const [platform, setPlatform] = React.useState<SeriesPlatform | "">(
    defaults?.platform && (episode.stats?.estimatedSeconds ?? 0) <= SERIES_PLATFORM_PRESETS[defaults.platform].maxSeconds
      ? defaults.platform : "",
  );
  const own = (
    episode.json as {
      episode?: { aspect?: SeriesAspect; captions?: { style?: string } };
    } | null
  )?.episode;
  const readiness = useSeriesReadiness(episode.id);
  const render = useRenderSeriesEpisode(episode.id);
  const cancel = useCancelSeriesRender(episode.id);
  const busy = episode.renders.some((r) =>
    ["queued", "running", "awaiting_approval"].includes(r.state),
  );
  const original = isSeriesAspect(own?.aspect) ? own.aspect : "16:9";
  const seconds = episode.stats
    ? episode.stats.estimatedSeconds + (outro.enabled ? OUTRO_SECONDS : 0)
    : undefined;
  const conflicts = (
    target: SeriesPlatform | "" | null,
    extra = outro.enabled,
  ) =>
    Boolean(
      target &&
      seconds !== undefined &&
      episode.stats!.estimatedSeconds + (extra ? OUTRO_SECONDS : 0) >
        SERIES_PLATFORM_PRESETS[target].maxSeconds,
    );
  const blocked =
    (!!incomplete && approvedDraft !== incomplete) ||
    render.isPending ||
    checking ||
    busy ||
    !episode.ok ||
    readiness.isPending ||
    readiness.data?.ready === false;
  const queue = async (retry?: SeriesRenderView) => {
    const destination = retry ? retry.platform : platform;
    const aspect = retry?.aspect ?? cut;
    if (
      blocked ||
      conflicts(destination, retry ? !!retry.outro : outro.enabled)
    )
      return;
    if (dirty && !(await saveFirst())) return;
    render.mutate(
      {
        quality: retry?.quality ?? quality,
        outro: retry
          ? retry.outro
          : outro.enabled
            ? { title: outro.title, subtitle: outro.subtitle }
            : undefined,
        ...(destination ? { platform: destination } : aspect ? { aspect } : {}),
      },
      { onSuccess: () => toast.success("Render started") },
    );
  };
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          {incomplete && (
            <label className="flex w-full items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={approvedDraft === incomplete}
                onChange={(event) => approveDraft(event.target.checked ? incomplete : undefined)}
              />
              {incomplete}. Export this unfinished rough cut anyway
            </label>
          )}
          <ExportSummary
            original={original}
            cut={cut}
            platform={platform}
            quality={quality}
            seconds={seconds}
            onRecommend={(target) => {
              setPlatform(target);
              setCut("");
              setQuality("standard");
            }}
          />
          <div className="grid gap-1.5">
            <Label htmlFor="render-quality">Quality</Label>
            <div className="w-56">
              <NativeSelect
                id="render-quality"
                value={quality}
                onChange={(e) => setQuality(e.target.value as SeriesQuality)}
              >
                <option value="check">Check (360p, fastest)</option>
                <option value="preview">Preview (720p, smaller file)</option>
                <option value="draft">Draft (1080p, quick encode)</option>
                <option value="standard">Standard (1080p)</option>
                <option value="high">High (1080p, best encode)</option>
              </NativeSelect>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="render-aspect">Frame</Label>
            <div className="w-56">
              <NativeSelect
                id="render-aspect"
                value={
                  platform ? SERIES_PLATFORM_PRESETS[platform].aspect : cut
                }
                disabled={Boolean(platform)}
                onChange={(e) => setCut(e.target.value as SeriesAspect | "")}
              >
                <option value="">The episode&apos;s own</option>
                {SERIES_ASPECTS.map((a) => (
                  <option key={a} value={a}>
                    {`${ASPECT_LABEL[a]} cut`}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <PlatformPicker
            value={platform}
            onChange={setPlatform}
            aspect={original}
            {...(seconds !== undefined ? { estimatedSeconds: seconds } : {})}
            {...(own?.captions?.style ? { captions: own.captions.style } : {})}
          />
          <OutroFields value={outro} onChange={setOutro} />
          <Button
            variant="outline"
            disabled={checking || !episode.ok || readiness.isPending}
            onClick={async () => {
              if (dirty && !(await saveFirst())) return;
              readiness.mutate();
            }}
          >
            {readiness.isPending ? "Checking…" : "Check offline readiness"}
          </Button>
          <Button
            disabled={blocked || conflicts(platform)}
            onClick={() => queue()}
          >
            {render.isPending ? <Loader2 className="animate-spin" /> : <Play />}
            {incomplete ? "Render rough cut" : dirty ? "Save and render" : "Render video"}
          </Button>
          <div role="status" className="text-sm">
            {readiness.isIdle &&
              "Offline readiness is verified before queuing."}
            {readiness.error?.message}
            {readiness.data?.ready && "Ready for local export."}
            {readiness.data && !readiness.data.ready && (
              <ul>
                {readiness.data.checks
                  .filter((c) => !c.ready)
                  .map((c) => (
                    <li key={c.component}>
                      {c.component}: {c.remedy}
                    </li>
                  ))}
              </ul>
            )}
          </div>
          {render.error && (
            <p role="alert" className="text-destructive w-full text-sm">
              {render.error.message}
            </p>
          )}
          {cancel.error && (
            <p role="alert" className="text-destructive w-full text-sm">
              {cancel.error.message}
            </p>
          )}
          <p className="text-muted-foreground w-full text-xs">
            Studio saves the MP4 and thumbnail on this computer. Keep Studio
            running. You can close this tab and return to Render from the
            episode in Library.
          </p>
        </CardContent>
      </Card>
      {!episode.ok && (
        <p className="text-destructive text-sm">
          Fix the issues above before rendering.
        </p>
      )}
      {episode.renders.map((r, i) => (
        <RenderRow
          key={r.jobId}
          episodeId={episode.id}
          render={r}
          targetSeconds={episode.continuation?.targetSeconds}
          version={r.version ?? episode.renders.length - i}
          canceling={cancel.isPending}
          onCancel={() => cancel.mutate(r.jobId)}
          retryDisabled={blocked || dirty || conflicts(r.platform, !!r.outro)}
          onRetry={() => queue(r)}
        />
      ))}
      {!episode.renders.length && (
        <p className="text-muted-foreground text-sm">No renders yet.</p>
      )}
    </div>
  );
}

export function EpisodeWorkspace({
  episode,
  startPreview = false,
  startNext = false,
}: {
  startPreview?: boolean;
  startNext?: boolean;
  episode: SeriesEpisodeDetail;
}) {
  const { draft, setDraft, undo, redo, canUndo, canRedo } = useEpisodeHistory(
    episode.json,
  );
  const [saved, setSaved] = React.useState(() => JSON.stringify(episode.json));
  const [name, setName] = React.useState(episode.name);
  const latestVideo = episode.renders.find((render) => render.videoUrl);
  const activeRender = episode.renders.find((r) =>
    ["queued", "running", "awaiting_approval"].includes(r.state),
  );
  const [tab, setTab] = React.useState(
    activeRender && !startPreview
      ? "renders"
      : episode.planned
        ? "plan"
        : "scenes",
  );
  const [selected, setSelected] = React.useState("");
  const [previewing, setPreviewing] = React.useState(startPreview);
  const [fixing, setFixing] = React.useState(false);
  const save = useSaveSeriesEpisode(episode.id);
  const castLibrary = useSeriesCast();
  const saveCastMember = useSaveSeriesCastMember();
  const check = useCheckSeriesEpisode();
  const dirty = JSON.stringify(draft) !== saved || name !== episode.name;

  // Check the draft as it changes, the same way a render reads it.
  const debounced = useDebouncedValue(draft, 600);
  const { mutate: runCheck } = check;
  React.useEffect(() => {
    runCheck(debounced);
  }, [debounced, runCheck]);
  const result = check.data ?? {
    ok: episode.ok,
    issues: episode.issues,
    warnings: episode.warnings,
    stats: episode.stats,
  };

  // Warn before leaving with unsaved changes.
  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const saveNow = React.useCallback(async () => {
    try {
      const revision = await editorRevision(saved);
      const next = await save.mutateAsync({ episode: draft, name, revision });
      setSaved(JSON.stringify(next.json));
      toast.success(
        next.ok ? "Saved" : `Saved, with ${next.issues.length} issue(s) to fix`,
      );
      return true;
    } catch (e) {
      toast.error("Could not save", { description: (e as Error).message });
      return false;
    }
  }, [draft, name, save, saved]);

  const d = asDraft(draft);
  const selectedId =
    d?.scenes.find((s) => s.id === selected)?.id ?? d?.scenes[0]?.id ?? "";
  const editing = d?.scenes.find((s) => s.id === selectedId);
  const exportPanel = React.useRef<HTMLDivElement>(null);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="icon" variant="ghost" aria-label="Back to series">
          <Link href="/series">
            <ArrowLeft />
          </Link>
        </Button>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="h-9 max-w-xl text-base font-semibold"
          aria-label="Episode name"
        />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span role="status" className="text-muted-foreground text-xs">
            {save.isPending ? "Saving…" : dirty ? "Unsaved changes" : "Saved"}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={undo}
            disabled={!canUndo}
          >
            Undo edit
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={redo}
            disabled={!canRedo}
          >
            Redo edit
          </Button>
          {!dirty && d && Array.isArray(d.scenes) && result.ok && (
            <MakeCut id={episode.id} name={name} scenes={d.scenes} />
          )}
          {!dirty && <NextEpisode saved={draft} sourceId={episode.id} seconds={episode.continuation?.targetSeconds ?? latestVideo?.durationSeconds ?? episode.stats?.estimatedSeconds} defaultOpen={startNext} />}
          {d && (
            <AutoBroll
              draft={d}
              episodeId={episode.id}
              onApply={(next) =>
                setDraft((current: unknown) => (current === d ? next : current))
              }
            />
          )}
          {latestVideo?.videoUrl && (
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Play />
                  Watch latest render
                </Button>
              </DialogTrigger>
              <DialogContent
                className="max-w-6xl gap-2 p-3"
                aria-describedby={undefined}
              >
                <DialogTitle className="truncate pr-10">
                  {episode.name}
                </DialogTitle>
                <video
                  aria-label={episode.name}
                  src={latestVideo.videoUrl}
                  poster={latestVideo.thumbnailUrl ?? undefined}
                  controls
                  preload="metadata"
                  className="mx-auto block max-h-[calc(100dvh-8rem)] w-auto max-w-full rounded-lg bg-black object-contain"
                />
              </DialogContent>
            </Dialog>
          )}
          <Button
            variant="outline"
            onClick={() => setPreviewing((v) => !v)}
            aria-pressed={previewing}
          >
            <MonitorPlay />
            Preview
          </Button>
          <HelpDialog />
          <ReviseDialog
            episodeId={episode.id}
            draft={draft}
            onRevised={(json) => {
              setDraft(clone(json));
              setSaved(JSON.stringify(json));
            }}
          />
          <LanguageDialog episodeId={episode.id} dirty={dirty} />
          <Button
            variant="outline"
            onClick={() => setFixing((v) => !v)}
            aria-pressed={fixing}
          >
            <Wand2 />
            Fix layout
          </Button>
          <Button onClick={saveNow} disabled={!dirty || save.isPending}>
            {save.isPending ? <Loader2 className="animate-spin" /> : <Save />}
            Save
          </Button>
          <Button onClick={() => {
            setTab("renders");
            requestAnimationFrame(() => exportPanel.current?.scrollIntoView({ block: "start" }));
          }}>
            <MonitorPlay /> Export MP4
          </Button>
          {latestVideo?.videoUrl && (
            <Button asChild variant="outline">
              <a href={latestVideo.videoUrl} download><Download /> Download latest MP4</a>
            </Button>
          )}
        </div>
      </div>

      {previewing && d && (
        <EpisodeDirector draft={d} onChange={setDraft} onSelect={setSelected} />
      )}
      {previewing && (
        <SeriesPreviewPlayer
          targetSeconds={episode.continuation?.targetSeconds}
          words={result.stats?.words}
          episodeId={episode.id}
          musicOnly={
            !!readDirection(d) ||
            (d?.scenes.length === 1 && d.scenes[0]?.lines?.length === 0)
          }
          draft={draft}
          selectedId={selectedId}
          onSelect={setSelected}
          editor={d && editing ? {
            episodeId: episode.id,
            scene: editing,
            motionDisabled: motionRestriction(d, editing),
            settings: d.episode ?? {},
            onScene: (updated, restoreCaptions) => setDraft({
              ...d, scenes: d.scenes.map((s) => s === editing ? { ...s, ...updated } : s),
              ...(restoreCaptions && Array.isArray(d.episode?.noCaps)
                ? { episode: { ...d.episode, noCaps: d.episode.noCaps.filter((id) => id !== editing.id) } }
                : {}),
            }),
            onSettings: (patch) => setDraft({ ...d, episode: { ...d.episode, ...patch } }),
          } : undefined}
          aspect={d ? aspectOf(d) : "16:9"}
          onClose={() => setPreviewing(false)}
        />
      )}

      {fixing && (
        <LayoutPanel
          dirty={dirty}
          onTimingSaved={(lead) => {
            // Keep edits typed while the review request was in flight.
            const next = asDraft(draft);
            if (!next?.scenes.length) return;
            const updated = {
              ...next,
              scenes: next.scenes.map((s, i) => (i === 0 ? { ...s, lead } : s)),
            };
            setSaved(JSON.stringify(updated));
            setDraft((current: unknown) =>
              current === draft ? updated : current,
            );
          }}
          episodeId={episode.id}
          draft={draft}
          onUse={(json) => {
            setDraft(clone(json));
            toast.success(
              "Layout changes are in the draft: preview, then save",
            );
          }}
          onClose={() => setFixing(false)}
        />
      )}

      <Card>
        <CardContent className="flex flex-wrap items-start gap-x-6 gap-y-2 p-3 text-sm">
          {result.ok && episode.planStatus ? (
            <Button variant="outline" size="sm" onClick={() => setTab("plan")}>
              <AlertTriangle className="size-4" />
              {episode.planStatus} · Continue in Plan
            </Button>
          ) : result.ok ? (
            <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4" />
              {d &&
              [d.voice, ...castOf(d).map((c) => c.voice)].some(
                (v) =>
                  isObject(v) &&
                  (v.provider === "cartesia" || v.provider === "elevenlabs"),
              )
                ? "Valid episode JSON · review cloud speech before render"
                : activeRender
                  ? "Export " + activeRender.state.replaceAll("_", " ")
                  : draft !== debounced || check.isPending
                    ? "Checking the draft…"
                    : "Draft valid · Render prepares audio separately"}
            </span>
          ) : (
            <span className="text-destructive flex items-center gap-1.5">
              <AlertTriangle className="size-4" />
              {result.issues.length} issue(s)
            </span>
          )}
          {d && repeatedArt(d.scenes).map(({ index, message }) => (
            <Button key={index} variant="outline" size="sm" className="h-auto whitespace-normal"
              onClick={() => { setSelected(d.scenes[index]!.id); setTab("scenes"); }}>
              {message} · Review scene {index + 1}
            </Button>
          ))}
          {result.stats && (
            <span className="text-muted-foreground">
              {result.stats.scenes} scenes · {result.stats.lines} lines ·{" "}
              {result.stats.words} words · {result.stats.elements} visual
              elements · about {formatSeconds(result.stats.estimatedSeconds)}
            </span>
          )}
          {!previewing && episode.continuation?.targetSeconds && result.stats && result.stats.words > 0 && !episode.planStatus?.startsWith("Needs script") && (
            <p className="w-full text-sm">
              {durationAdvice(episode.continuation.targetSeconds, result.stats.estimatedSeconds, "Estimate", result.stats.words)}
              {" · "}Open Preview to measure the narration.
            </p>
          )}
          {!result.ok && (
            <ul className="text-destructive w-full list-disc space-y-0.5 pl-5 text-xs">
              {result.issues.slice(0, 12).map((i, n) => (
                <li key={n}>
                  <span className="font-mono">{i.path || "episode"}</span>:{" "}
                  {i.message}
                </li>
              ))}
              {result.issues.length > 12 && (
                <li>…and {result.issues.length - 12} more</li>
              )}
            </ul>
          )}
          {result.warnings.length > 0 && (
            <ul className="w-full list-disc space-y-0.5 pl-5 text-xs text-amber-600 dark:text-amber-400">
              {result.warnings.slice(0, 8).map((i, n) => {
                const fix = repairCue(draft, i.path);
                return (
                  <li key={n}>
                    <span className="font-mono">{i.path}</span>: {i.message}
                    {fix && (
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        onClick={() => setDraft(fix.apply())}
                      >
                        Use “{fix.phrase}” (first match)
                      </Button>
                    )}
                  </li>
                );
              })}
              {result.warnings.length > 8 && (
                <li>…and {result.warnings.length - 8} more</li>
              )}
            </ul>
          )}
        </CardContent>
      </Card>

      {d && <GeoSourceReview draft={d} setDraft={setDraft} />}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          {Boolean(d?.authoring) && isObject(d?.authoring) && (
            <TabsTrigger value="storyboard">Storyboard</TabsTrigger>
          )}
          {episode.planned && <TabsTrigger value="plan">Plan</TabsTrigger>}
          <TabsTrigger value="scenes">Scenes</TabsTrigger>
          <TabsTrigger value="episode">Episode, voice &amp; cover</TabsTrigger>
          <TabsTrigger value="cast">Cast</TabsTrigger>
          <TabsTrigger value="json">JSON</TabsTrigger>
          <TabsTrigger value="renders">
            Render
            {episode.renders.some((r) =>
              ["queued", "running"].includes(r.state),
            ) && <Loader2 className="ml-1 size-3 animate-spin" />}
          </TabsTrigger>
        </TabsList>
        {isObject(d?.authoring) && (
          <TabsContent value="storyboard" className="mt-4">
            {dirty ? (
              <p>Save your episode edits before recompiling.</p>
            ) : (
              <CompilePanel
                source={d.authoring.source}
                id={episode.id}
                onSaved={(json) => {
                  setDraft(clone(json));
                  setSaved(JSON.stringify(json));
                }}
              />
            )}
          </TabsContent>
        )}
        {episode.planned && (
          <TabsContent value="plan" className="mt-4">
            <PlanTab
              episodeId={episode.id}
              dirty={dirty}
              onApplied={(json) => {
                setDraft(clone(json));
                setSaved(JSON.stringify(json));
              }}
            />
          </TabsContent>
        )}
        <TabsContent value="scenes" className="mt-4">
          {d ? (
            <ScenesTab
              preview={() => setPreviewing(true)}
              draft={d}
              setDraft={setDraft}
              episodeId={episode.id}
              selectedId={selectedId}
              onSelect={setSelected}
              issues={[...result.issues, ...result.warnings]}
              checking={draft !== debounced || check.isPending}
            />
          ) : (
            <p className="text-muted-foreground text-sm">
              This JSON has no scenes list. Fix it in the JSON tab.
            </p>
          )}
        </TabsContent>
        <TabsContent value="episode" className="mt-4">
          {d ? (
            <EpisodeTab
              draft={d}
              setDraft={setDraft}
              episode={episode}
              onReplaced={(json) => {
                setDraft(clone(json));
                setSaved(JSON.stringify(json));
              }}
            />
          ) : (
            <p className="text-muted-foreground text-sm">
              Fix the JSON in the JSON tab first.
            </p>
          )}
        </TabsContent>
        <TabsContent value="cast" className="mt-4">
          {d ? (
            <CastTab
              draft={d}
              setDraft={(next) => setDraft(next as Draft)}
              episodeVoice={
                isObject(d.voice) && typeof d.voice.voiceId === "string"
                  ? d.voice.voiceId
                  : "af_heart"
              }
              library={castLibrary.data}
              onSaveToLibrary={(c) =>
                saveCastMember.mutate(c, {
                  onSuccess: () =>
                    toast.success(`${c.name} saved to the cast library`),
                  onError: (e) => toast.error(e.message),
                })
              }
            />
          ) : (
            <p className="text-muted-foreground text-sm">
              Fix the JSON in the JSON tab first.
            </p>
          )}
        </TabsContent>
        <TabsContent value="json" className="mt-4">
          {/* Re-created each time the tab opens, so it shows the latest draft. */}
          {tab === "json" && (
            <JsonTab draft={draft} setDraft={setDraft} name={name} />
          )}
        </TabsContent>
        <TabsContent value="renders" ref={exportPanel} className="mt-4 scroll-mt-16">
          <p className="mb-2 text-sm">
            Export a voiced MP4 below. Choose your settings and render the video.
            Download the finished file here to transfer it to your phone.
          </p>
          <RendersTab
            episode={{
              ...episode,
              json: draft,
              ok: result.ok,
              stats: result.stats ?? episode.stats,
            }}
            dirty={dirty}
            checking={
              save.isPending ||
              (dirty && (check.isPending || draft !== debounced))
            }
            saveFirst={saveNow}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
