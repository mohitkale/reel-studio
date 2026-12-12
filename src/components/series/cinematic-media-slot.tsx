"use client";

import { useState } from "react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { uploadSeriesMedia } from "@/hooks/series-episodes";
import { slotSchema } from "@/series/media-slot";

type Slot = z.infer<typeof slotSchema>;
const positions: Record<string, Slot["box"]> = {
  "Lower inset": [60, 630, 600, 300],
  "Upper inset": [60, 170, 600, 300],
  "Centre portrait": [60, 204, 600, 720],
};

export function CinematicMediaSlot({
  episodeId,
  slot,
  onChange,
}: {
  episodeId: string;
  slot?: Slot;
  onChange: (slot?: Slot) => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string>();
  async function add(file: File) {
    setError("");
    setPending(undefined);
    const clip = /\.(mp4|webm)$/i.test(file.name);
    if (!clip && !/\.(png|jpg|jpeg|webp|gif)$/i.test(file.name)) {
      setError("Choose an image or a muted MP4 or WebM clip.");
      return;
    }
    const max = clip ? 100 : 20;
    if (file.size > max * 1024 * 1024) {
      setError("Choose a file up to " + max + " MB.");
      return;
    }
    setBusy(true);
    try {
      const { src } = await uploadSeriesMedia(episodeId, file);
      setPending(slotSchema.shape.file.unwrap().parse(src));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not import this file.");
    } finally {
      setBusy(false);
    }
  }
  const preset = slot?.box
    ? Object.keys(positions).find(
        (k) => String(positions[k]) === String(slot.box),
      )
    : "Lower inset";
  return (
    <details className="min-w-0 rounded-lg border p-3 text-xs">
      <summary className="cursor-pointer text-sm font-medium">
        Shot media · {slot ? "Inset" : "Artwork only"}
      </summary>
      <div className="mt-3 grid min-w-0 gap-3">
        <p className="text-muted-foreground">
          Add a still or muted clip over this shot. If the file goes missing,{" "}
          {slot?.strict
            ? "rendering pauses until you relink it."
            : "the bundled " +
              (slot?.fallback ?? "prop-camera") +
              " artwork appears."}
        </p>
        <input
          type="file"
          className="w-full min-w-0"
          aria-label="Import shot media"
          disabled={busy}
          accept=".jpg,.jpeg,.png,.webp,.gif,.mp4,.webm"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (file) void add(file);
          }}
        />
        {busy && <p role="status">Copying local media…</p>}
        {error && <p role="alert">{error}</p>}
        {pending && (
          <Button
            type="button"
            size="sm"
            className="min-w-0"
            onClick={() => {
              onChange({
                id: "inset",
                fallback: "prop-camera",
                fit: "contain",
                ...slot,
                file: pending,
                start: 0,
              });
              setPending(undefined);
            }}
          >
            <span className="truncate">Use {pending.slice(6)}</span>
          </Button>
        )}
        {slot && (
          <>
            <p className="break-all">{slot.file ?? slot.fallback}</p>
            <div className="grid grid-cols-2 gap-2">
              <label>
                Placement
                <NativeSelect
                  value={preset ?? ""}
                  onChange={(e) =>
                    onChange({ ...slot, box: positions[e.target.value] })
                  }
                >
                  {!preset && (
                    <option disabled value="">
                      Custom
                    </option>
                  )}
                  {Object.keys(positions).map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </NativeSelect>
              </label>
              <label>
                Framing
                <NativeSelect
                  value={slot.fit ?? "contain"}
                  onChange={(e) =>
                    onChange({
                      ...slot,
                      fit: e.target.value === "cover" ? "cover" : "contain",
                    })
                  }
                >
                  <option value="contain">Show all</option>
                  <option value="cover">Fill and crop</option>
                </NativeSelect>
              </label>
              {slot.fit === "cover" &&
                ["Horizontal", "Vertical"].map((axis, i) => (
                  <label key={axis}>
                    {axis} focus
                    <input
                      className="accent-primary block w-full"
                      type="range"
                      min={0}
                      max={100}
                      value={(slot.focus?.[i] ?? 0.5) * 100}
                      onChange={(e) => {
                        const focus: [number, number] = [
                          ...(slot.focus ?? [0.5, 0.5]),
                        ];
                        focus[i] = e.currentTarget.valueAsNumber / 100;
                        onChange({ ...slot, focus });
                      }}
                    />
                  </label>
                ))}
            </div>
            {slot.file && /\.(mp4|webm)$/i.test(slot.file) && (
              <label>
                Clip start (s)
                <Input
                  type="number"
                  min={0}
                  max={3600}
                  step="0.1"
                  value={slot.start ?? 0}
                  onChange={(e) => {
                    const v = Number(e.currentTarget.value);
                    if (v >= 0 && v <= 3600) onChange({ ...slot, start: v });
                  }}
                />
              </label>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onChange()}
            >
              Remove inset
            </Button>
          </>
        )}
      </div>
    </details>
  );
}
