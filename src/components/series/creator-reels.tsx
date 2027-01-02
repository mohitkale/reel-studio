"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { CirclePlay } from "lucide-react";
import { toast } from "sonner";
import { VoiceStep } from "@/components/studio/onboarding";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { uploadSeriesMedia, useCreateSeriesEpisode } from "@/hooks/series-episodes";
import { useSetUiMode, useUiState } from "@/hooks/ui-mode";
import type { SeriesEpisodeDetail } from "@/library/series-episodes";
import { apiPut } from "@/lib/api-client";
import { SAMPLE_VOICES } from "@/lib/sample-voices";
import { directExpanded } from "@/series/visual-director";
import { creatorFormats, creatorReel, creatorStyles, reelExample, reelLines, type CreatorFormat, type ReelInput } from "@/series/creator-reel";
import { openingChoices } from "@/series/reel-review";
import { energies, type Energy } from "@/series/creator-montage";
import { defaultFraming, placeCreatorClip, type ClipFraming } from "@/series/creator-tutorial";
import { editorRevision } from "@/series/episode-revision";
import type { SeriesEpisode } from "@/series/schema";

type Clip = { file: File; framing: ClipFraming };

function ClipRow({ index, text, tutorial, clip, update }: {
  index: number; text: string; tutorial: boolean; clip?: Clip; update: (clip?: Clip) => void;
}) {
  const video = clip && /\.(mp4|webm)$/i.test(clip.file.name);
  const change = (values: Partial<ClipFraming>) => {
    if (clip) update({ ...clip, framing: { ...clip.framing, ...values } });
  };
  return (
    <div className="grid gap-2 border-t py-2">
      <label className="break-words">{index + 1} · {text}
        <Input type="file" accept=".jpg,.jpeg,.png,.webp,.gif,.mp4,.webm" onChange={(e) => {
          const file = e.target.files?.[0];
          update(file ? { file, framing: defaultFraming(tutorial) } : undefined);
        }} />
      </label>
      {clip && <div className="grid grid-cols-2 gap-2">
        <label>Frame<NativeSelect value={clip.framing.fit} onChange={(e) => change({ fit: e.target.value === "cover" ? "cover" : "contain" })}>
          <option value="contain">Show all</option><option value="cover">Fill screen</option>
        </NativeSelect></label>
        {clip.framing.fit === "cover" && <label>Focus left to right
          <input className="block w-full" type="range" min={0} max={1} step={0.01} value={clip.framing.focus[0]} onChange={(e) => change({ focus: [Number(e.target.value), 0.5] })} />
        </label>}
        {video && <>
          <label>Start (s)<Input type="number" min={0} step={0.1} max={3600} value={clip.framing.start} onChange={(e) => change({ start: Number(e.target.value) })} /></label>
          <label>Freeze at (s)<Input type="number" min={0} step={0.1} max={3600} value={clip.framing.trimEnd ?? ""} placeholder="End of clip" onChange={(e) => change({ trimEnd: e.target.value ? Number(e.target.value) : undefined })} /></label>
        </>}
      </div>}
    </div>
  );
}

function ReelEditor({ initial, saving, setSaving }: {
  initial: ReelInput; saving: boolean; setSaving: (saving: boolean) => void;
}) {
  const [input, setInput] = useState(initial);
  const [clips, setClips] = useState<Record<number, Clip | undefined>>({});
  const [error, setError] = useState("");
  const saved = useRef<{ payload: string; id: string } | null>(null);
  const { format, title, script, energy, voice } = input;
  const router = useRouter();
  const create = useCreateSeriesEpisode();
  const cache = useQueryClient();
  const { data: ui } = useUiState();
  const setup = useSetUiMode();
  const [alternative, write] = useState("");
  const [useB, selectB] = useState(false);
  const [a, b] = openingChoices(script, alternative, input.speed);
  const selected = useB && b.line ? b : a;
  const lines = reelLines(selected.script);
  const change = (values: Partial<ReelInput>) => {
    setError("");
    setInput({ ...input, ...values });
  };
  const swap = (next: CreatorFormat) => {
    selectB(false);
    const preset = reelExample(format);
    if (input.script === preset.script && input.title === preset.title)
      setInput({ ...input, format: next, script: reelExample(next).script, title: reelExample(next).title });
    else change({ format: next });
  };
  async function save() {
    setSaving(true);
    setError("");
    try {
      const episode = creatorReel({ ...input, script: selected.script });
      const payload = JSON.stringify(episode);
      const entries = episode.scenes.flatMap((scene, i) => {
        const clip = format === "board" ? undefined : clips[i];
        return clip ? [{ scene, i, ...clip }] : [];
      });
      for (const { framing, i } of entries) {
        if (framing.trimEnd !== undefined && framing.trimEnd <= framing.start)
          throw Error("Choose a later freeze time for clip " + (i + 1) + ".");
      }
      if (saved.current?.payload !== payload) {
        const { id } = await create.mutateAsync({ name: title, episode });
        saved.current = { id, payload };
      }
      const { id } = saved.current;
      if (entries.length) {
        const scenes = episode.scenes.slice();
        const sources = new Map<File, string>();
        for (const { scene, i, file, framing } of entries) {
          const src = sources.get(file) ?? (await uploadSeriesMedia(id, file)).src;
          sources.set(file, src);
          scenes[i] = placeCreatorClip(scene, src, framing);
        }
        const placed: SeriesEpisode = {
          ...episode, scenes,
          episode: { ...episode.episode, noCaps: episode.episode.noCaps.filter((id) => !entries.some(({ scene }) => scene.id === id)) },
        };
        if (input.autoDirector) placed.scenes = directExpanded(placed);
        const result = await apiPut<{ episode: SeriesEpisodeDetail }>("/api/series-episodes/" + id, { episode: placed, revision: await editorRevision(payload) });
        cache.setQueryData(["series-episode", id], result.episode);
        await cache.invalidateQueries({ queryKey: ["series-episodes"] });
      }
      if (ui?.needsOnboarding) {
        try {
          await setup.mutateAsync({ onboarded: true, mode: ui.mode });
        } catch {
          toast.warning("Your cut is saved. Setup may appear again.");
        }
      }
      router.push("/series/" + id + "?preview=1");
    } catch (e) {
      setError((saved.current ? "Your draft is saved. Review the clips and retry. " : "") + (e as Error).message);
      setSaving(false);
    }
  }
  return (
    <div className="grid min-w-0 gap-4 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="min-w-0 space-y-2">
        <video controls playsInline preload="none" aria-label="Voiced example" poster={`/creator/${format}.jpg`} src={`/creator/${format}.mp4`} className="mx-auto aspect-[9/16] max-h-64 max-w-full rounded-xl bg-black sm:max-h-96" />
        <p className="text-muted-foreground text-center text-xs">Example with sound · 9:16</p>
        {(format === "stick" || format === "board") &&
          <Button className="w-full" variant="outline" disabled={saving} onClick={() => swap(format === "board" ? "stick" : "board")}>
            {format === "board" ? "Use stick figures" : "Use a whiteboard"}
          </Button>}
      </div>
      <fieldset disabled={saving} className="grid min-w-0 gap-3">
        <p>{creatorStyles[format].tip}</p>
        <label>Reel title<Input value={title} maxLength={80} onChange={(e) => change({ title: e.target.value })} /></label>
        {format === "story" && <label>Credit (optional)<Input maxLength={60} value={input.credit ?? ""} onChange={(e) => change({ credit: e.target.value })} /></label>}
        <label>Script · one beat per line
          <Textarea rows={6} value={script} onChange={(e) => { selectB(false); change({ script: e.target.value }); }} />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>{lines.length} beats · {lines.length ? "about " + Math.ceil(selected.script.trim().split(/\s+/).length / (2.75 * input.speed) + lines.length * 0.2) + " seconds" : "add your first line"}</span>
          <Button variant="outline" size="sm" onClick={() => { selectB(false); change({ script: script ? "" : reelExample(format).script }); }}>{script ? "Clear script" : "Use sample"}</Button>
        </div>
        {script.trim() && <details className="rounded-lg border p-2">
          <summary className="cursor-pointer font-medium">Compare your openings · using {selected === a ? "A" : "B"}</summary>
          <div className="mt-2 grid gap-2">
            <label>Alternative first line<Input maxLength={360} value={alternative} onChange={(e) => write(e.target.value)} /></label>
            {[a, b].map((option, i) => <label key={i} className="flex items-baseline gap-2 break-words">
              <input type="radio" name="hook" checked={selected === option} disabled={!option.line} onChange={() => selectB(!!i)} />
              <span className="min-w-0">{i ? "B" : "A"} · ~{option.seconds.toFixed(1)}s · {option.line || "Write an alternative above"}</span>
            </label>)}
            <p className="text-muted-foreground text-xs">The selected line goes into the saved cut. Your script above stays intact.</p>
          </div>
        </details>}
        <div className="grid grid-cols-2 gap-2">
          <label>Lead voice<NativeSelect value={voice} onChange={(e) => change({ voice: e.target.value })}>
            {SAMPLE_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label} · {v.detail}</option>)}
          </NativeSelect></label>
          <label>Music & effects<NativeSelect value={energy} onChange={(e) => change({ energy: e.target.value as Energy })}>
            {energies.map((v) => <option key={v}>{v}</option>)}
          </NativeSelect></label>
        </div>
        <label className="flex items-start gap-2">
            <input className="mt-1" type="checkbox" checked={!!input.autoDirector}
              onChange={(e) => change({ autoDirector: e.target.checked })} />
            <span>Auto director
              <span className="text-muted-foreground block text-xs">Vary framing and time accents to your script. Review the shots in Preview.</span>
            </span>
        </label>
        <VoiceStep selected={voice} />
        {format !== "board" && <details className="min-w-0">
          <summary className="cursor-pointer font-medium">Replace visuals with my clips or screenshots</summary>
          <p className="text-muted-foreground my-2">Clips play muted under your voice. Each file stays with its line number when you edit the script. Check the order before saving.</p>
          {lines.slice(0, 30).map((text, i) => <ClipRow key={i} index={i} text={text} tutorial={format === "tutorial"} clip={clips[i]} update={(clip) => setClips({ ...clips, [i]: clip })} />)}
        </details>}
        {error && <p className="text-destructive" role="alert">{error}</p>}
        <Button onClick={() => void save()}>{saving ? "Saving your reel…" : "Save reel and open preview"}</Button>
      </fieldset>
    </div>
  );
}

export function CreatorDialog({ format, title, next, defaultOpen, script }: { format: CreatorFormat; title?: string; next?: ReelInput; defaultOpen?: boolean; script?: string }) {
  const [open, setOpen] = useState(!!defaultOpen);
  const [saving, setSaving] = useState(false);
  const example = reelExample(format);
  const label = creatorStyles[format].label;
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saving) setOpen(next); }}>
      <DialogTrigger asChild>
        {next ? <Button variant="outline">Next episode</Button> : script !== undefined ? <Button variant="outline">Make it a {label} reel</Button> : title ? <Button>Make a {label} reel</Button> :
          <button className="group bg-card hover:border-primary relative w-full overflow-hidden rounded-xl border text-left" aria-label={"Try " + label}>
            <span aria-hidden className="block h-36 w-full bg-cover bg-center transition-transform group-hover:scale-105 sm:h-48" style={{ backgroundImage: `url(/creator/${format}.jpg)` }} />
            <CirclePlay aria-hidden className="absolute top-2 left-2 size-6 rounded-full bg-black/60 text-white" />
            <strong className="block px-3 py-2 text-sm">{format === "stick" ? "Stickman & board" : label}</strong>
          </button>}
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <div>
          <DialogTitle>{label} reel</DialogTitle>
          <DialogDescription>Play the example or make your own cut. Every line is voiced locally.</DialogDescription>
        </div>
        <ReelEditor initial={next ?? (script !== undefined ? { ...example, title: title ?? "", script } : title ? { ...example, title, script: "" } : example)} saving={saving} setSaving={setSaving} />
      </DialogContent>
    </Dialog>
  );
}

export function CreatorReels() {
  return <section className="space-y-3" aria-label="Create a vertical reel">
    <div>
      <h2 className="text-xl font-semibold">Make a reel</h2>
      <p className="text-muted-foreground text-sm">Watch a voiced example, then bring your script or footage. No writer account needed.</p>
    </div>
    <div className="grid auto-cols-[42%] grid-flow-col gap-3 overflow-x-auto pb-1 sm:auto-cols-auto sm:grid-flow-row sm:grid-cols-5">
      {creatorFormats.map((format) => <CreatorDialog key={format} format={format} />)}
    </div>
  </section>;
}
