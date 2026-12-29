"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  fitsSiteCard, sitePromoSchema, siteSnapshot, siteStoryboard, type SiteSnapshot,
} from "@/series/site-promo";
import { growth, show } from "./remix";

type Aspect = "9:16" | "16:9";
type Draft = ReturnType<typeof siteStoryboard>;
type Capture = { storyboard: Draft; images: SiteSnapshot["images"] };

function download(name: string, data: unknown) {
  const a = document.createElement("a");
  a.download = name + ".json";
  a.href = URL.createObjectURL(new Blob([show(data)], { type: "application/json" }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function existing(input: string) {
  if (!input.includes('"sitePromo"')) return;
  try {
    const board = JSON.parse(input);
    const parsed = sitePromoSchema.safeParse(board.pack?.sitePromo);
    if (!parsed.success || !parsed.data.images) return;
    return { snapshot: { site: parsed.data.site, images: parsed.data.images },
      captureId: parsed.data.captureId, sources: parsed.data.sources, format: board.format };
  } catch { return; }
}

function featureNumbers(sources: string[]) {
  return sources.filter(key => key.startsWith("features.")).map(key => Number(key.split(".")[1]));
}

export function SitePromoEditor({ input, onEdit, busy, saved }: {
  input: string; onEdit: (text: string) => void; busy: boolean; saved: boolean;
}) {
  const [start] = useState(() => existing(input));
  const [url, setUrl] = useState("");
  const [permission, permit] = useState(false);
  const [typed, confirm] = useState("");
  const [snapshot, setSnapshot] = useState<SiteSnapshot | undefined>(start?.snapshot);
  const [captureId, setCaptureId] = useState<string | undefined>(start?.captureId);
  const [choices, choose] = useState<number[]>(featureNumbers(start?.sources ?? []));
  const [aspect, setAspect] = useState<Aspect>(start?.format === "16:9" ? "16:9" : "9:16");
  const [pending, wait] = useState(false);
  const [error, warn] = useState("");
  const [reviewed, approve] = useState(false);
  const [backup, remember] = useState<string>();
  const local = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(url);
  const disabled = pending || busy;
  if (saved && !start) return null;

  async function read(file?: File) {
    wait(true);
    warn("");
    approve(false);
    setSnapshot(undefined);
    try {
      if (file && file.size > 1_000_000) throw new Error("Choose a site.json under 1 MB.");
      const response = file ? undefined : await growth<Capture>({
        action: "sitePromo", url, permission, format: aspect, ...(local && { typedLocalUrl: typed }),
      });
      const material = response?.storyboard.pack.sitePromo;
      const source = siteSnapshot.parse(file ? JSON.parse(await file.text()) :
        { site: material?.site, images: response?.images });
      const draft = siteStoryboard(source, aspect);
      setSnapshot(source);
      setCaptureId(material?.captureId);
      choose(featureNumbers(draft.pack.sitePromo.sources));
    } catch (e) {
      warn(file ? "Choose the original site.json with short quotes and both pictures." :
        e instanceof Error ? e.message : "Could not read the website.");
    } finally { wait(false); }
  }

  let draft: Draft | undefined;
  let problem = "";
  if (snapshot) {
    try {
      draft = siteStoryboard(captureId ? { site: snapshot.site, captureId } : snapshot, aspect, choices);
    } catch (e) { problem = e instanceof Error ? e.message : "Choose two or three short features."; }
  }
  return (
    <details className="rounded-xl border p-4" open={start ? true : undefined}>
      <summary className="cursor-pointer font-semibold">Website to promo · 24 seconds</summary>
      <div className="mt-3 grid gap-3 text-sm">
        {!saved && <>
          <label className="grid gap-1">Public product page
            <Input type="url" placeholder="https://example.com" value={url} disabled={disabled}
              onChange={e => {
                setUrl(e.target.value.trim()); permit(false); confirm(""); setSnapshot(undefined); warn("");
              }} />
          </label>
          {local && <label>Retype your exact local URL to allow this page only. Use inline scripts and styles.
            <Input disabled={disabled} value={typed} onChange={e => confirm(e.target.value)} />
          </label>}
          <label><input type="checkbox" checked={permission} disabled={disabled}
            onChange={e => permit(e.target.checked)} /> I own this page or have permission to promote it. It contains no private information.</label>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" disabled={disabled || !permission || !url || (local && typed !== url)}
              onClick={() => void read()}>{pending ? "Reading page…" : "Capture page and draft script"}</Button>
            <label className="grid gap-1">Or reopen site.json offline
              <input type="file" accept=".json" disabled={disabled} onChange={e => {
                const file = e.target.files?.[0];
                if (file) void read(file);
                e.target.value = "";
              }} />
            </label>
          </div>
          <p className="text-muted-foreground">Captures stay on this computer. No login, form submission or video export.</p>
        </>}
        {error && <p role="alert">{error}</p>}
        {snapshot && <>
          <p className="break-all font-medium">{snapshot.site.name} · {snapshot.site.url}</p>
          <div className="grid grid-cols-[1fr_2fr] items-start gap-3">
            {(["phone", "desktop", "logo", "share"] as const).map(size => snapshot.images[size] && (
              <figure key={size}>
                <figcaption className="mb-1 capitalize">{size} capture</figcaption>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={snapshot.images[size]} alt={size + " capture from the imported page"}
                  className="max-h-80 w-full rounded-lg border object-contain" />
              </figure>
            ))}
          </div>
          <fieldset className="grid gap-1" disabled={disabled}>
            <legend className="font-medium">Select two or three features in playback order</legend>
            {snapshot.site.features.map((line, i) => (
              <label key={i} className="break-words">
                <input type="checkbox" checked={choices.includes(i)}
                  disabled={!fitsSiteCard(line) || (!choices.includes(i) && choices.length >= 3)}
                  onChange={e => {
                    approve(false);
                    choose(e.target.checked ? [...choices, i] : choices.filter(n => n !== i));
                  }} /> {line} {!fitsSiteCard(line) && "(too long)"}
              </label>
            ))}
          </fieldset>
          <NativeSelect aria-label="Promo layout" disabled={disabled} value={aspect}
            onChange={e => setAspect(e.target.value === "16:9" ? "16:9" : "9:16")}>
            <option value="9:16">Portrait · 9:16</option>
            <option value="16:9">Landscape · 16:9</option>
          </NativeSelect>
          {problem && <p role="alert">{problem}</p>}
          {draft && <ol className="list-decimal space-y-1 pl-5">
            {draft.scenes.map((scene, i) => <li key={i}>{scene.narration}
              <span className="text-muted-foreground"> · {draft.pack.sitePromo.sources[i]}</span></li>)}
          </ol>}
          <label><input type="checkbox" disabled={disabled || !draft} checked={reviewed}
            onChange={e => approve(e.target.checked)} /> I checked the quotes and images for accuracy and privacy.</label>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={disabled || !reviewed || !draft} onClick={() => {
              remember(input); onEdit(show(draft));
            }}>Load {aspect} storyboard</Button>
            <Button type="button" variant="outline" disabled={disabled}
              onClick={() => download("site", snapshot)}>Save site.json</Button>
            <Button type="button" variant="outline" disabled={disabled || !reviewed || !draft}
              onClick={() => download(aspect === "9:16" ? "portrait" : "landscape",
                siteStoryboard(snapshot, aspect, choices))}>Save portable storyboard</Button>
          </div>
        </>}
        {backup !== undefined && <Button type="button" variant="outline" disabled={disabled}
          onClick={() => { onEdit(backup); remember(undefined); }}>Restore previous JSON</Button>}
      </div>
    </details>
  );
}
