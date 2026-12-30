"use client";

import { Repeat, SkipForward, StepBack, StepForward } from "lucide-react";

export function PreviewTransport({ speed, looping, disabled, onSpeed, onLoop, onStep, onCut }: {
  speed: number;
  looping: boolean;
  disabled?: boolean;
  onSpeed: (value: number) => void;
  onLoop: () => void;
  onCut?: () => void;
  onStep: (direction: 1 | -1) => void;
}) {
  const action = "inline-flex h-8 items-center justify-center gap-1 rounded-md px-2 hover:bg-current/10 disabled:opacity-50";
  return (
    <div role="group" aria-label="Review motion" className="inline-flex items-center gap-0.5 text-xs tabular-nums">
      {([-1, 1] as const).map((direction) => {
        const label = direction === 1 ? "Next frame" : "Previous frame";
        const Icon = direction === 1 ? StepForward : StepBack;
        return (
          <button key={direction} type="button" className={action} disabled={disabled}
            title={label} aria-label={label} onClick={() => onStep(direction)}>
            <Icon className="size-4" />
          </button>
        );
      })}
      {onCut && (
        <button type="button" className={action} disabled={disabled}
          title="Loop around the next scene change" aria-label="Review next cut" onClick={onCut}>
          <SkipForward className="size-4" /> Cut
        </button>
      )}
      <select aria-label="Preview speed" title="Preview speed" value={speed}
        className="h-8 cursor-pointer rounded-md border border-current/20 bg-transparent px-1 [&_option]:bg-background [&_option]:text-foreground"
        onChange={(event) => onSpeed(Number(event.target.value))}>
        {[0.5, 0.75, 1, 1.25].map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
      </select>
      <button type="button" className={action + " aria-pressed:bg-primary aria-pressed:text-primary-foreground"}
        disabled={disabled} onClick={onLoop} aria-pressed={looping}
        title="Replay up to two seconds around the playhead">
        <Repeat className="size-3.5" /> Loop 2s
      </button>
    </div>
  );
}
