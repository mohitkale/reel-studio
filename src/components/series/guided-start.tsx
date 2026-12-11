"use client";
import { useState, useRef, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { apiPost } from "@/lib/api-client";
import { SERIES_ASPECTS, type SeriesAspect } from "@/series/aspect";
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

export function GuidedStart({
  label,
  initialTitle,
  initialFormat = "9:16",
  children,
  build,
}: {
  label: string;
  initialTitle: string;
  initialFormat?: SeriesAspect;
  children: ReactNode;
  build: (title: string, format: SeriesAspect) => unknown;
}) {
  const [title, setTitle] = useState(initialTitle),
    [format, setFormat] = useState<SeriesAspect>(initialFormat);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const router = useRouter(),
    cache = useQueryClient();
  const request = useRef<{ payload: string; key: string } | null>(null);
  async function save() {
    setBusy(true);
    setError("");
    try {
      const storyboard = build(title.trim(), format);
      const payload = JSON.stringify(storyboard);
      if (request.current?.payload !== payload)
        request.current = { payload, key: crypto.randomUUID() };
      const { id } = z
        .object({ id: z.string().regex(/^ep_[a-z0-9]{10}$/) })
        .parse(
          await apiPost("/api/series-episodes/start", {
            storyboard,
            requestKey: request.current.key,
          }),
        );
      await cache.invalidateQueries({ queryKey: ["series-episodes"] });
      router.push("/series/" + id + "?preview=1");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">{label}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogTitle>{label}</DialogTitle>
        <DialogDescription>
          Save an editable episode and open the local preview. No AI writer or
          export required.
        </DialogDescription>
        <fieldset disabled={busy} className="grid min-w-0 gap-4 text-sm">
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
                onChange={(e) => setFormat(e.target.value as SeriesAspect)}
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
          <Button disabled={busy || !title.trim()} onClick={save}>
            {busy ? "Building…" : "Save and preview"}
          </Button>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
}
