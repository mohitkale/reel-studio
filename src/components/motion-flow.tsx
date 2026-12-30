"use client";

import { NativeSelect } from "@/components/ui/native-select";
import { motionFlowSchema, type MotionFlow } from "@/video/motion-flow";

export function MotionFlowControl({
  value, disabled, reason, onChange,
}: {
  value?: MotionFlow;
  disabled?: boolean;
  reason?: string;
  onChange: (flow?: MotionFlow) => void;
}) {
  const hint = reason ?? "Smooth eases movement between shots. Punchy favours quick cuts and short accents.";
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
        <option value="smooth">Smooth</option>
        <option value="punchy">Punchy</option>
      </NativeSelect>
      {reason && <span className="text-muted-foreground text-xs">{reason}</span>}
    </label>
  );
}
