"use client";
import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OUTRO_SECONDS, defaultOutro } from "@/series/outro";

export const initialOutro = { enabled: false, ...defaultOutro };
export function OutroFields({
  value,
  onChange,
}: {
  value: typeof initialOutro;
  onChange: (value: typeof initialOutro) => void;
}) {
  const id = useId();
  return (
    <fieldset className="grid w-full gap-3">
      <Label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={(e) => onChange({ ...value, enabled: e.target.checked })}
        />
        Add branded outro (+{OUTRO_SECONDS}s)
      </Label>
      {value.enabled && (
        <div className="grid gap-3 rounded-lg border p-3">
          {(["title", "subtitle"] as const).map((key) => (
            <div className="grid gap-1.5" key={key}>
              <Label htmlFor={id + key}>
                {key === "title" ? "Title" : "Subtitle"} (optional)
              </Label>
              <Input
                id={id + key}
                maxLength={key === "title" ? 64 : 120}
                value={value[key]}
                onChange={(e) => onChange({ ...value, [key]: e.target.value })}
              />
            </div>
          ))}
          <p className="text-muted-foreground text-xs">
            Uses the video’s brand colors, font and signature. Clear either line
            to hide it.
          </p>
        </div>
      )}
    </fieldset>
  );
}
