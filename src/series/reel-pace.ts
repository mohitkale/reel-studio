export type ReelPace = "auto" | "quick" | "standard";

export const quickTiming = { lead: 0, tail: 0.24 } as const;
export const quickVisual = { immediate: true, transition: "cut", fadeIn: 0, fadeOut: 0 } as const;

export function quickPace(pace: ReelPace, seconds: number) {
  return pace === "quick" || (pace === "auto" && seconds <= 60);
}
