"use client";
import { useState, useRef, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { toast } from "sonner";
import { useSetUiMode, useUiState } from "@/hooks/ui-mode";
import { apiPost, apiPut } from "@/lib/api-client";
import { uploadSeriesMedia } from "@/hooks/series-episodes";
import { addStarterRoll } from "@/series/starter-roll";
import { SERIES_ASPECTS, type SeriesAspect } from "@/series/aspect";
import type { StarterStyle } from "@/series/channel-starters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import type { ScriptInput } from "@/series/script-sequel";

export function useSaveStoryboard() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const { data: ui } = useUiState();
  const setup = useSetUiMode();
  const router = useRouter(),
    cache = useQueryClient();
  const request = useRef<{ payload: string; key: string } | null>(null);
  const copies = useRef(new WeakMap<File, { id: string; src: string }>());
  async function save(
    build: () => unknown,
    options?: { scriptInput?: ScriptInput; starterDefaults?: StarterStyle; continueScriptFrom?: string; targetSeconds?: number },
    media?: ReadonlyMap<number, File>,
  ) {
    setBusy(true);
    setError("");
    try {
      const storyboard = build();
      const payload = JSON.stringify({ storyboard, ...options });
      if (request.current?.payload !== payload)
        request.current = { payload, key: crypto.randomUUID() };
      const { id, episode, revision } = z
        .object({
          id: z.string().regex(/^ep_[a-z0-9]{10}$/),
          episode: z.unknown().optional(),
          revision: z.string().optional(),
        })
        .parse(
          await apiPost("/api/series-episodes/start", {
            storyboard,
            ...options,
            requestKey: request.current.key,
          }),
        );
      if (media?.size) {
        if (!revision) throw Error("Reopen the draft to add media.");
        const placed = new Map<number, string>();
        try {
          for (const [index, file] of media) {
            const cached = copies.current.get(file);
            const src =
              cached?.id === id
                ? cached.src
                : (await uploadSeriesMedia(id, file)).src;
            copies.current.set(file, { id, src });
            placed.set(index, src);
          }
          await apiPut("/api/series-episodes/" + id, {
            episode: addStarterRoll(episode, placed),
            revision,
          });
        } catch (e) {
          throw Error(
            "Draft saved. Check the B-roll matches and retry. " +
              (e as Error).message,
          );
        }
      }
      if (options?.scriptInput && ui?.needsOnboarding) {
        // The script is already saved. A preference failure must never invite a second draft.
        try {
          await setup.mutateAsync({ onboarded: true, mode: ui.mode });
          toast.success("Draft saved. Opening your preview…", { duration: 8000 });
        } catch {
          toast.warning("Your draft is saved. Setup may appear again when you return to Create.");
        }
      }
      await cache.invalidateQueries({ queryKey: ["series-episodes"] });
      router.push("/series/" + id + "?preview=1");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return { save, busy, error, clearError: () => setError("") };
}

export function GuidedStart({
  label,
  defaultOpen,
  initialTitle,
  initialFormat = "9:16",
  continueScriptFrom,
  scriptInput,
  targetSeconds,
  media,
  children,
  build,
}: {
  label: string;
  defaultOpen?: boolean;
  initialTitle: string;
  initialFormat?: SeriesAspect;
  continueScriptFrom?: string;
  scriptInput?: ScriptInput;
  targetSeconds?: number;
  media?: ReadonlyMap<number, File>;
  children: ReactNode;
  build: (title: string, format: SeriesAspect) => unknown;
}) {
  const [title, setTitle] = useState(initialTitle),
    [override, setOverride] = useState<{ source?: string; format: SeriesAspect }>();
  const format = override && override.source === continueScriptFrom ? override.format : initialFormat;
  const { save, busy, error, clearError } = useSaveStoryboard();
  return (
    <Dialog defaultOpen={defaultOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">{label}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogTitle>{label}</DialogTitle>
        <DialogDescription>
          Save an editable episode and open the local preview. No AI writer or
          export required.
        </DialogDescription>
        <fieldset disabled={busy} onChange={error ? clearError : undefined} className="grid min-w-0 gap-4 text-sm">
          <div className="flex gap-3">
            <label className="flex-1">
              Episode title
              <Input
                value={title}
                maxLength={80}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              Frame
              <NativeSelect
                value={format}
                onChange={(e) => setOverride({ source: continueScriptFrom, format: e.target.value as SeriesAspect })}
              >
                {SERIES_ASPECTS.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </NativeSelect>
            </label>
          </div>
          {children}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <Button
            disabled={busy || !title.trim() || (targetSeconds !== undefined && (!Number.isInteger(targetSeconds) || targetSeconds < 1 || targetSeconds > 43200))}
            onClick={() => void save(() => build(title.trim(), format), { scriptInput, continueScriptFrom, targetSeconds }, media)}
          >
            {busy ? "Building…" : "Save and preview"}
          </Button>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
}
