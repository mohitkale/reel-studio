"use client";

import * as React from "react";
import { Headphones, ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { MotionFlowControl } from "@/components/motion-flow";
import { motionFlowSchema } from "@/video/motion-flow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useAddSeriesMedia } from "@/hooks/series-episodes";
import { sceneAssets, reviseFile } from "@/series/scene-assets";
import { defaultFraming, placeCreatorClip } from "@/series/creator-tutorial";
import { sceneSchema } from "@/series/schema";
import { mediaTypes } from "./auto-b-roll";
import type { PreviewTools } from "./preview-player";
import { editSceneHeadline, sceneHeadline, type SceneSummary } from "./scene-strip";

type Fields = Record<string, unknown>;
type Edit = {
  scene: SceneSummary;
  onScene: (scene: SceneSummary, restoreCaptions?: boolean) => void;
  episodeId: string;
};

function PreviewMedia({ episodeId, scene, onScene, portrait }: Edit & { portrait: boolean }) {
  const upload = useAddSeriesMedia(episodeId);
  const picker = React.useRef<HTMLInputElement>(null);
  const files = sceneAssets(scene.compose);
  const [selected, select] = React.useState(0);
  const asset = files[selected] ?? files[0];
  const file = asset?.file;
  const focus = Array.isArray(file?.focus) ? file.focus : [0.5, 0.5];
  const video = file && /\.(mp4|webm)$/i.test(file.src);
  const patch = (fields: Fields) => {
    if (asset) onScene({ ...scene, compose: reviseFile(scene.compose, asset.index, fields) });
  };
  // Uploading takes time. Keep edits made while the file was in flight.
  const latest = React.useRef({ scene, onScene });
  React.useLayoutEffect(() => {
    latest.current = { scene, onScene };
  });
  if (!asset && (!portrait || scene.format !== "compose")) return null;
  return (
    <fieldset className="grid min-w-0 gap-2 border-t pt-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" className="h-auto max-w-full whitespace-normal py-2" variant="outline" disabled={upload.isPending} onClick={() => picker.current?.click()}>
          <ImagePlus />
          {upload.isPending ? "Adding…" : file ? "Replace file" : "Replace scene with my clip or image"}
        </Button>
        <input ref={picker} type="file" hidden accept={mediaTypes} aria-label="Upload preview media"
          onChange={(event) => {
            const input = event.target.files?.[0];
            event.target.value = "";
            if (!input) return;
            upload.mutate(input, {
              onError: (error) => toast.error(error.message),
              onSuccess: ({ src }) => {
                const { scene: current, onScene: update } = latest.current;
                if (current.compose !== scene.compose) {
                  toast.info("The visual changed during upload. Choose the file again to replace it.");
                  return;
                }
                if (asset) {
                  update({ ...current, compose: reviseFile(current.compose, asset.index, { src, start: undefined, trimEnd: undefined }) });
                  return;
                }
                const parsed = sceneSchema.safeParse(current);
                if (!parsed.success) {
                  toast.error("Fix the scene issues before replacing its visual.");
                  return;
                }
                const next = placeCreatorClip(parsed.data, src, defaultFraming(current.slug.startsWith("tutorial-")));
                const replacesText = parsed.data.compose?.elements.some((e) =>
                  e.type === "recipe" && (e.recipe === "story" || e.recipe === "chat"));
                update({ ...current, ...next }, replacesText);
              },
            });
          }} />
        {files.length > 1 && <NativeSelect aria-label="Media to edit" value={selected}
          onChange={(e) => select(Number(e.target.value))}>
          {files.map((f, i) => <option key={f.index} value={i}>{f.file.src}</option>)}
        </NativeSelect>}
        {file && <NativeSelect aria-label="Preview framing" value={file.fit === "contain" ? "contain" : "cover"}
          onChange={(e) => patch({ fit: e.target.value })}>
          <option value="cover">Fill and crop</option>
          <option value="contain">Show whole image</option>
        </NativeSelect>}
      </div>
      {file && <div className="grid min-w-0 grid-cols-2 gap-2">
        {["Horizontal", "Vertical"].map((name, axis) => (
          <label key={name}>{name} focus
            <input className="w-full" type="range" step="0.01" min="0" max="1" value={focus[axis]}
              onChange={(e) => patch({ focus: focus.map((v, i) => axis === i ? Number(e.target.value) : v) })} />
          </label>
        ))}
        {video && (["start", "trimEnd"] as const).map((field) => (
          <label key={field}>{field === "start" ? "Start (s)" : "End (s)"}
            <Input type="number" min="0" max="3600" step="0.1"
              placeholder={field === "start" ? "0" : "Clip end"}
              value={typeof file[field] === "number" ? Number(file[field]) : ""}
              onChange={(e) => patch({ [field]: e.target.value ? Number(e.target.value) : undefined })} />
          </label>
        ))}
      </div>}
      {video && <p className="text-muted-foreground">The clip plays muted. A shorter cut holds its last frame through the narration.</p>}
    </fieldset>
  );
}

function wordKey(word: string) {
  return word.normalize("NFKC").toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

export function PreviewEditor({ scene, onScene, episodeId, tools, settings, onSettings, motionDisabled }: Edit & {
  motionDisabled?: string;
  tools: PreviewTools;
  settings: Fields;
  onSettings: (patch: Fields) => void;
}) {
  const [selected, select] = React.useState(0);
  const lines = scene.lines ?? [];
  const index = Math.max(0, Math.min(selected, lines.length - 1));
  const line = lines[index];
  const headline = sceneHeadline(scene);
  const composition = scene.format === "compose" && scene.compose && typeof scene.compose === "object"
    && !Array.isArray(scene.compose) ? scene.compose as Fields : undefined;
  const cue = tools.cues[index];
  const noCaps = Array.isArray(settings.noCaps) ? settings.noCaps : [];
  const hidden = noCaps.includes(scene.id);
  const captions = (settings.captions ?? {}) as Fields;
  const emphasis: string[] = Array.isArray(captions.emphasis) ? captions.emphasis.filter((w) => typeof w === "string") : [];
  const words = [...new Set((line?.text ?? "").split(/\s+/).map(wordKey).filter((w) => w && w.length <= 60))];
  const setCaptions = (patch: Fields) => {
    tools.cue(index);
    onSettings({ captions: { ...captions, ...patch } });
  };
  const edit = (field: "text" | "say", value: string) => {
    tools.cue(index);
    onScene({ ...scene, lines: lines.map((l, i) => i === index ? { ...l, [field]: value } : l) });
  };
  return (
    <div className="grid min-w-0 content-start gap-2 rounded-lg border p-3 text-xs md:max-h-[54dvh] md:overflow-y-auto [&_label]:grid [&_label]:min-w-0 [&_label]:gap-1">
      <strong className="text-sm">Edit scene · {scene.id}</strong>
      {composition && !!scene.director && (
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span>Auto director active</span>
          <Button type="button" size="sm" variant="outline" disabled={!!motionDisabled}
            onClick={() => onScene({ ...scene, director: undefined })}>
            Restore scene
          </Button>
        </div>
      )}
      {composition && !scene.director && motionDisabled !== "directed" && (
        <MotionFlowControl
          value={motionFlowSchema.safeParse(composition.motionFlow).data}
          reason={motionDisabled}
          onChange={(motionFlow) => onScene({ ...scene, compose: { ...composition, motionFlow } })}
        />
      )}
      {headline && <label>Preview headline
        <Input value={headline.text} onChange={(e) => {
          tools.cue(index);
          onScene(editSceneHeadline(scene, e.target.value));
        }} />
      </label>}
      {line && <>
        <div className="flex flex-wrap items-center gap-2">
          {lines.length > 1 && <NativeSelect aria-label="Line to edit" value={index}
            onChange={(e) => { select(Number(e.target.value)); tools.cue(Number(e.target.value)); }}>
            {lines.map((l, i) => <option key={i} value={i}>Line {i + 1}{l.who && " · " + l.who}</option>)}
          </NativeSelect>}
          <Button size="sm" variant="outline" disabled={!tools.canListen || !cue} onClick={() => tools.cue(index, true)}>
            <Headphones /> Listen to line
          </Button>
          {cue && <span className="text-muted-foreground tabular-nums">
            {tools.canListen ? "Voice" : "Estimate"} · {cue.start.toFixed(2)}–{cue.end.toFixed(2)}s
          </span>}
        </div>
        <label>{line.say === undefined ? "Narration and text" : "Display text"}
          <Textarea rows={2} value={line.text} onChange={(e) => edit("text", e.target.value)} />
        </label>
        {line.say !== undefined && <label>Separate narration
          <Input value={line.say} onChange={(e) => edit("say", e.target.value)} />
        </label>}
        <label className="grid-cols-[auto_1fr] items-center">
          <input type="checkbox" checked={!hidden} onChange={() => {
            tools.cue(index);
            onSettings({ noCaps: hidden ? noCaps.filter((id) => id !== scene.id) : [...noCaps, scene.id] });
          }} />
          Show captions in this scene
        </label>
        {!hidden && <>
          <div className="grid grid-cols-2 gap-2">
            <label>Caption position
              <NativeSelect value={String(captions.position ?? "bottom")}
                onChange={(e) => setCaptions({ position: e.target.value })}>
                <option value="bottom">Bottom</option><option value="middle">Middle</option><option value="top">Top</option>
              </NativeSelect>
            </label>
            <label>Caption movement
              <NativeSelect value={String(captions.style ?? "line")} onChange={(e) => setCaptions({ style: e.target.value })}>
                <option value="line">Still</option><option value="karaoke">Follow voice</option>
                <option value="pop">Pop in</option><option value="comic">Comic</option>
              </NativeSelect>
            </label>
          </div>
          <p>Tap words to emphasize. Caption settings apply across the episode.</p>
          <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
            {words.map((word) => {
              const active = emphasis.some((w) => wordKey(w) === word);
              return <Button size="sm" key={word} className="h-7 max-w-full truncate" variant={active ? "default" : "outline"}
                aria-pressed={active} aria-label={"Emphasize " + word} disabled={!active && emphasis.length >= 24}
                onClick={() => setCaptions({ emphasis: active
                  ? emphasis.filter((w) => wordKey(w) !== word) : [...emphasis, word] })}>{word}</Button>;
            })}
            {!!emphasis.length && <Button size="sm" className="h-7" variant="ghost"
              onClick={() => setCaptions({ emphasis: [] })}>Clear all ({emphasis.length})</Button>}
          </div>
        </>}
      </>}
      <PreviewMedia scene={scene} episodeId={episodeId} onScene={onScene} portrait={settings.aspect === "9:16"} />
    </div>
  );
}
