"use client";

import { initialOutro, OutroFields } from "./outro-fields";
import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Scissors } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { apiPost } from "@/lib/api-client";
import { DEFAULT_TRAILER_SECONDS } from "@/series/trailer-scenes";
import { SERIES_ASPECTS, type SeriesAspect } from "@/series/aspect";

export function TrailerDialog({
  episodeId,
  jobId,
  original,
  seconds,
}: {
  episodeId: string;
  jobId: string;
  original: SeriesAspect;
  seconds: number | null;
}) {
  const id = useId();
  const [outro, setOutro] = useState(initialOutro);
  const cache = useQueryClient();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"scenes" | "range">("scenes");
  const [start, setStart] = useState("0");
  const [duration, setDuration] = useState(String(DEFAULT_TRAILER_SECONDS));
  const [aspect, setAspect] = useState(original);
  const create = useMutation({
    mutationFn: () =>
      apiPost<{ url: string; sceneIds?: string[]; duration?: number }>(
        `/api/series-episodes/${episodeId}/renders/${jobId}`,
        {
          action: "trailer",
          ...(outro.enabled
            ? { outro: { title: outro.title, subtitle: outro.subtitle } }
            : {}),
          mode,
          ...(mode === "range" ? { start: Number(start) } : {}),
          duration: Number(duration),
          aspect,
        },
      ),
    onSuccess: async (result) => {
      await cache.invalidateQueries({
        queryKey: ["series-episode", episodeId],
      });
      setOpen(false);
      toast.success(
        result.sceneIds && result.duration
          ? `Trailer saved · ${result.sceneIds.length} ${result.sceneIds.length === 1 ? "scene" : "scenes"} · ${result.duration.toFixed(1)} seconds`
          : "Trailer saved in the render folder",
      );
    },
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (create.isPending) return;
        if (next) {
          create.reset();
          setOutro(initialOutro);
          setMode("scenes");
          setStart("0");
          setDuration(
            String(
              Math.min(
                seconds ?? DEFAULT_TRAILER_SECONDS,
                DEFAULT_TRAILER_SECONDS,
              ),
            ),
          );
          setAspect(original);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Scissors />
          Create trailer
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogTitle>Create trailer</DialogTitle>
        <DialogDescription>
          {mode === "scenes"
            ? "Start with the hook, keep its explanation together and look for a reveal. Whole scenes may run a little shorter or longer."
            : "Clip one continuous time range from this render."}{" "}
          The thumbnail opens the trailer. A pulsing PRECAP badge stays in the
          lower right. Added cards extend the selection.
        </DialogDescription>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor={id + "-mode"}>Selection</Label>
            <NativeSelect
              id={id + "-mode"}
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as "scenes" | "range");
                create.reset();
              }}
            >
              <option value="scenes">Automatic · whole scenes</option>
              <option value="range">Exact time range</option>
            </NativeSelect>
          </div>
          <div className={mode === "range" ? "grid grid-cols-2 gap-3" : "grid"}>
            {mode === "range" && (
              <div className="grid gap-1.5">
                <Label htmlFor={id + "-start"}>Start (seconds)</Label>
                <Input
                  id={id + "-start"}
                  type="number"
                  min="0"
                  step="0.001"
                  max={seconds ?? undefined}
                  required
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </div>
            )}
            <div className="grid gap-1.5">
              <Label htmlFor={id + "-duration"}>
                {mode === "scenes"
                  ? "Target duration (seconds)"
                  : "Duration (seconds)"}
              </Label>
              <Input
                id={id + "-duration"}
                type="number"
                min="0.001"
                step="0.001"
                max={
                  mode === "scenes" || seconds == null
                    ? undefined
                    : Math.max(0, +(seconds - Number(start)).toFixed(3))
                }
                required
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={id + "-aspect"}>Orientation</Label>
            <NativeSelect
              id={id + "-aspect"}
              value={aspect}
              onChange={(e) => setAspect(e.target.value as SeriesAspect)}
            >
              {SERIES_ASPECTS.map((a) => (
                <option key={a} value={a}>
                  {a === "16:9"
                    ? "Landscape"
                    : a === "9:16"
                      ? "Portrait"
                      : "Square"}{" "}
                  ({a}){a === original ? " · Original" : ""}
                </option>
              ))}
            </NativeSelect>
          </div>
          <OutroFields value={outro} onChange={setOutro} />
          {create.error && (
            <p role="alert" className="text-destructive text-sm">
              {create.error.message}
            </p>
          )}
          <Button disabled={create.isPending} type="submit">
            {create.isPending ? "Creating trailer…" : "Save trailer"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
