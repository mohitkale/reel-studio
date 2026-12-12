"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clapperboard } from "lucide-react";
import { z } from "zod";
import vinyl from "../../../examples/series/storyboards/vinyl-to-saturn.json";
import aurora from "../../../examples/series/storyboards/aurora-pressing.json";
import noir from "../../../examples/series/storyboards/red-shift.json";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { apiPost } from "@/lib/api-client";
import {
  cinematicSettings,
  type CinematicSettings,
} from "@/series/cinematic-schema";
import { cinematicTemplates } from "@/series/cinematic-templates";
import { cinematicShot, type CinematicShot } from "@/series/cinematic-schema";
import { CaptionPlayer } from "./caption-player";
import { CinematicControls } from "./cinematic-editor";
import { useSaveStoryboard } from "./guided-start";

const examples = [
  vinyl,
  aurora,
  noir,
  ...cinematicTemplates.map((t) => t.board),
];
const previewSchema = z.object({
  html: z.string(),
  duration: z.number().positive(),
});

function EditPreview({
  settings,
  shots,
  seed,
}: {
  settings: CinematicSettings;
  shots?: CinematicShot[];
  seed: number;
}) {
  const cinematic = useDebouncedValue(settings, 220);
  const preview = useQuery({
    queryKey: ["cinematic-preview", seed, cinematic, shots],
    queryFn: async () =>
      z
        .union([
          previewSchema.transform((page) => [page]),
          z.object({ pages: z.array(previewSchema) }).transform((r) => r.pages),
        ])
        .parse(
          await apiPost("/api/series-preview/cinematic", {
            ...cinematic,
            seed,
            shots,
          }),
        ),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  if (preview.isError)
    return (
      <div role="alert" className="grid gap-2 text-sm">
        Preview unavailable. You can still open this edit.
        <Button variant="outline" onClick={() => void preview.refetch()}>
          Retry preview
        </Button>
      </div>
    );
  return preview.data ? (
    <CaptionPlayer
      key={JSON.stringify([cinematic, seed])}
      scenes={preview.data}
      kind="edit"
      aspect="9:16"
      title="Cinematic Edits preview"
    />
  ) : (
    <div
      className="bg-muted text-muted-foreground grid aspect-[9/16] w-full place-items-center rounded-lg text-sm"
      role="status"
    >
      Preparing preview…
    </div>
  );
}

function NewEdit({ initialTitle }: { initialTitle?: string }) {
  const { save, busy, error } = useSaveStoryboard();
  const [index, pick] = useState(0);
  const [title, setTitle] = useState(initialTitle ?? vinyl.title);
  const [reduced] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const settingsFor = (preset: (typeof examples)[number]) =>
    cinematicSettings.parse({
      ...preset.pack.cinematic,
      ...(reduced ? { motion: 0 } : {}),
    });
  const [settings, setSettings] = useState(() => settingsFor(vinyl));
  const example = examples[index]!;
  const [seed, setSeed] = useState(vinyl.seed);
  const shots =
    index < 3
      ? undefined
      : example.scenes.map((s) =>
          cinematicShot.parse("shot" in s.staging ? s.staging.shot : null),
        );
  function choose(i: number) {
    const next = examples[i]!;
    if (title === example.title) setTitle(next.title);
    pick(i);
    setSeed(next.seed);
    setSettings(settingsFor(next));
  }
  function create() {
    void save(() => ({
      ...example,
      seed,
      title: title.trim(),
      pack: { ...example.pack, cinematic: settings },
      scenes: shots
        ? example.scenes
        : example.scenes.map((s) => ({ ...s, headline: title.trim() })),
    }));
  }
  return (
    <>
      <div className="grid gap-1 pr-7">
        <DialogTitle>Cinematic Edits</DialogTitle>
        <DialogDescription>
          {shots ? shots.length + " directed shots" : "One Shape, Many Worlds"}{" "}
          · 9:16 · Local music
        </DialogDescription>
      </div>
      <div className="grid min-w-0 grid-cols-1 items-start gap-5 md:grid-cols-[248px_minmax(0,1fr)]">
        <div className="mx-auto w-full max-w-[215px] min-w-0 md:max-w-[248px]">
          <EditPreview settings={settings} seed={seed} shots={shots} />
        </div>
        <div className="grid min-w-0 gap-4">
          <p className="text-muted-foreground text-sm">
            {shots
              ? shots.length > 5
                ? example.scenes[0]!.narration +
                  " Follow the sequence on the beat grid."
                : shots
                    .map((s) => s.subject + " · " + s.environment)
                    .join(" → ")
              : "Dive through the record on beat five. Meet Saturn on the drop and land back on the label."}
          </p>
          <label className="grid gap-1 text-sm">
            Starting cut
            <NativeSelect
              value={index}
              onChange={(e) => choose(Number(e.target.value))}
            >
              {examples.map((item, i) => (
                <option key={item.title} value={i}>
                  {item.title} · {item.pack.cinematic.bpm} BPM
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="grid gap-1 text-sm">
            Edit title
            <Input
              maxLength={60}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <CinematicControls
            timeline={shots}
            value={settings}
            onChange={setSettings}
          />
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
            <span className="text-muted-foreground tabular-nums">
              Art seed {seed}
            </span>
            <div className="flex gap-1">
              {seed !== example.seed && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSeed(example.seed)}
                >
                  Reset seed
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setSeed(
                    ((Math.imul(seed, 1664525) + 1013904223) >>> 0) %
                      1000000000,
                  )
                }
              >
                Vary details
              </Button>
            </div>
          </div>
          {reduced && (
            <p className="text-muted-foreground text-xs">
              Your motion preference starts each cut with a locked camera.
            </p>
          )}
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
          <Button onClick={create} disabled={busy || !title.trim()}>
            {busy ? "Creating…" : "Create editable copy"}
          </Button>
        </div>
      </div>
    </>
  );
}

export function CinematicStart({ initialTitle }: { initialTitle?: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Clapperboard className="text-primary" aria-hidden />
          {initialTitle ? "Direct this edit" : "Cinematic Edits"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl grid-cols-1 gap-4 p-4 sm:p-6">
        <NewEdit initialTitle={initialTitle} />
      </DialogContent>
    </Dialog>
  );
}
