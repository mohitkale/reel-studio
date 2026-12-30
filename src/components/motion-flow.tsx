"use client";

import { NativeSelect } from "@/components/ui/native-select";
import { motionFlowSchema, type MotionFlow } from "@/video/motion-flow";

export function MotionFlowControl({
  value, disabled, reason, onChange, wholeVideo,
}: {
  value?: MotionFlow;
  wholeVideo?: boolean;
  disabled?: boolean;
  reason?: string;
  onChange: (flow?: MotionFlow) => void;
}) {
  const hint = reason ?? [
    wholeVideo && "Auto director plans framing, movement, cuts and sound from the whole story.",
    "Smooth eases movement between shots. Punchy favours quick cuts and short accents.",
  ].filter(Boolean).join(" ");
  return (
    <label className="inline-flex items-center gap-2 text-sm" title={hint}>
      <span className="whitespace-nowrap">Motion flow</span>
      <NativeSelect
        aria-label="Motion flow"
        disabled={disabled || !!reason}
        value={value ?? ""}
        onChange={(event) => onChange(motionFlowSchema.safeParse(event.target.value).data)}
      >
        <option value="">Original</option>
        {wholeVideo && <option value="auto">Auto director</option>}
        <option value="smooth">Smooth</option>
        <option value="punchy">Punchy</option>
      </NativeSelect>
      {reason && <span className="text-muted-foreground text-xs">{reason}</span>}
    </label>
  );
}
