"use client";
import * as React from "react";
import { z } from "zod";
import { promoSchema } from "@/series/promo";
import { promoPin, cropNote, type PromoClip } from "@/series/promo-media";
import { performances, reactionSchema } from "@/series/reaction";
import { apiPost } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { SeriesPreviewPlayer } from "./preview-player";
import { ReactionShelf } from "./reaction-shelf";
import { readMarketing } from "./marketing-form";
import type { runSeriesCompile } from "@/library/series-compile";

const source = z.looseObject({
  format: z.enum(["9:16", "1:1", "16:9"]).optional(),
  pack: z.looseObject({ promo: promoSchema, opening: z.unknown().optional() }),
  scenes: z
    .array(
      z.looseObject({
        narration: z.string(),
        staging: z.looseObject({
          key: z.string(),
          reaction: reactionSchema.optional(),
        }),
      }),
    )
    .min(3),
});
export function readPromo(text: string) {
  try {
    return source.safeParse(JSON.parse(text)).data;
  } catch {
    return;
  }
}
export function PromoControls({
  id,
  input,
  reset,
  onEdit,
  report,
  busy,
}: {
  id?: string;
  input: string;
  reset: string;
  onEdit: (text: string) => void;
  report?: Awaited<ReturnType<typeof runSeriesCompile>>;
  busy: boolean;
}) {
  const [selected, choose] = React.useState(""),
    [message, tell] = React.useState(""),
    [loading, wait] = React.useState(false),
    [preview, show] = React.useState(false),
    [current, seek] = React.useState("s01");
  const board = readPromo(input);
  if (!board) return null;
  const marketing = readMarketing(input);
  const p = board.pack.promo,
    first = board.scenes[0]!,
    last = board.scenes.at(-1)!;
  const scene = selected || p.demo[0]!.scene;
  const clip = p.clips?.find((c) => c.scene === scene);
  function edit(change: (draft: z.infer<typeof source>) => void) {
    const draft = structuredClone(board!);
    change(draft);
    onEdit(JSON.stringify(draft, null, 2));
    tell("");
    show(false);
  }
  function replace(next: PromoClip) {
    edit((d) => {
      d.pack.promo.clips = [
        ...(p.clips ?? []).filter((c) => c.scene !== scene),
        next,
      ];
    });
  }
  async function upload(file: File) {
    wait(true);
    tell("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("keepAudio", "true");
      const response = await fetch("/api/series-episodes/" + id + "/media", {
        method: "POST",
        body: form,
      });
      const result = await response.json();
      if (!response.ok)
        throw Error(result.error || "Import failed. Try a local MP4 or image.");
      const pin = promoPin.parse(
        await apiPost("/api/series-episodes/start", {
          id,
          promoFile: result.media.src,
        }),
      );
      replace({
        ...pin,
        scene,
        credit: clip?.credit ?? "Creator supplied",
        start: 0,
        end: pin.duration,
        fit: clip?.fit ?? "contain",
        focus: clip?.focus ?? [0.5, 0.5],
      });
      tell(
        "New file imported and muted. Review the trim, source and credit before applying.",
      );
    } catch (e) {
      tell(String(e) + " Your previous settings are intact.");
    } finally {
      wait(false);
    }
  }
  return (
    <fieldset
      disabled={busy || loading}
      className="grid min-w-0 grid-cols-1 gap-3 rounded-lg border p-3 text-sm"
    >
      <legend className="px-1 font-semibold">Reaction promo</legend>
      {!marketing && !board.pack.opening && first.staging.reaction && (
        <label>
          Opening reaction · Animated preset
          <NativeSelect
            value={first.staging.reaction.id}
            onChange={(e) => {
              edit((d) => {
                d.scenes[0]!.staging.reaction!.id =
                  reactionSchema.shape.id.parse(e.target.value);
              });
            }}
          >
            {performances.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id} · {r.intent}
              </option>
            ))}
          </NativeSelect>
        </label>
      )}
      {!marketing && board.scenes.map((s, i) => (
        <label key={s.staging.key}>
          {i === 0
            ? "Opening line"
            : s === last
              ? "Final message"
              : (p.demo[i - 1]?.label ?? s.staging.key)}
          <Input
            maxLength={60}
            value={s.narration}
            onChange={(e) => {
              edit((d) => {
                d.scenes[i]!.narration = e.target.value;
                d.scenes[i]!.headline = e.target.value;
              });
            }}
          />
        </label>
      ))}
      {p.sound !== "silent" && (
        <div className="grid grid-cols-2 gap-2">
          {(["music", "effects"] as const).map((k) => (
            <label key={k}>
              {k}
              <Input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={p[k]}
                onChange={(e) => {
                  edit((d) => {
                    d.pack.promo[k] = Number(e.target.value);
                  });
                }}
              />
            </label>
          ))}
        </div>
      )}
      {id ? (
        <>
          <label>
            Replace footage
            <NativeSelect
              value={scene}
              onChange={(e) => {
                choose(e.target.value);
                tell("");
              }}
            >
              <option value={p.opening}>Opening reaction · Recorded footage</option>
              {p.demo.map((d) => (
                <option key={d.scene} value={d.scene}>
                  {d.label}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label>
            Import or relink a clip or still
            <Input
              type="file"
              accept=".mp4,.webm,.jpg,.jpeg,.webp,.png"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f);
                e.target.value = "";
              }}
            />
          </label>
          {scene === p.opening && (
            <ReactionShelf
              key={id + (clip?.sha256 ?? "")}
              id={id}
              scene={scene}
              clip={clip}
              replace={replace}
            />
          )}
          {clip && (
            <>
              <p className="break-all">
                {clip.fallback ? "Generated fallback selected" : "Local file"} ·{" "}
                {clip.file} · {clip.width} × {clip.height} · {clip.duration}s ·{" "}
                {clip.sha256.slice(0, 12)}
              </p>
              <label>
                Credit
                <Input
                  value={clip.credit}
                  maxLength={180}
                  onChange={(e) => {
                    if (e.target.value.trim())
                      replace({ ...clip, credit: e.target.value });
                  }}
                />
              </label>
              <label>
                Fit
                <NativeSelect
                  value={clip.fit}
                  onChange={(e) =>
                    replace({
                      ...clip,
                      fit: e.target.value === "cover" ? "cover" : "contain",
                    })
                  }
                >
                  <option value="contain">Show entire frame</option>
                  <option value="cover">Crop to fill</option>
                </NativeSelect>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[0, 1].map((k) => (
                  <label key={k}>
                    Focus {k ? "Y" : "X"}
                    <Input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={clip.focus[k]}
                      onChange={(e) => {
                        const focus: [number, number] = [...clip.focus];
                        focus[k] = Number(e.target.value);
                        replace({ ...clip, focus });
                      }}
                    />
                  </label>
                ))}
                {clip.duration > 0 &&
                  (["start", "end"] as const).map((k) => (
                    <label key={k}>
                      Trim {k} (s)
                      <Input
                        type="number"
                        min={0}
                        max={clip.duration}
                        step={0.01}
                        value={clip[k]}
                        onChange={(e) =>
                          replace({
                            ...clip,
                            [k]: Math.max(
                              0,
                              Math.min(clip.duration, Number(e.target.value)),
                            ),
                          })
                        }
                      />
                    </label>
                  ))}
              </div>
              {cropNote(clip, scene === p.opening)}
              {clip.audio && p.sound === "narrated" && (
                <label>
                  Source volume · {clip.volume || "Muted"}
                  <Input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={clip.volume ?? 0}
                    onChange={(e) =>
                      replace({ ...clip, volume: Number(e.target.value) })
                    }
                  />
                </label>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => replace({ ...clip, fallback: !clip.fallback })}
              >
                {clip.fallback
                  ? "Restore pinned input"
                  : "Use generated fallback"}
              </Button>
            </>
          )}
        </>
      ) : (
        <p>
          The demo is generated locally. Save and open Storyboard to import
          optional media or hear the mix.
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          onEdit(reset);
          show(false);
          tell("");
        }}
      >
        Cancel promo edits
      </Button>
      {id &&
        report?.promo &&
        (!preview ? (
          <Button type="button" variant="outline" onClick={() => show(true)}>
            Watch promo
          </Button>
        ) : (
          <SeriesPreviewPlayer
            startMuted
            episodeId={id}
            draft={report.episode}
            selectedId={current}
            onSelect={seek}
            aspect={board.format ?? "16:9"}
            onClose={() => show(false)}
          />
        ))}
    </fieldset>
  );
}
