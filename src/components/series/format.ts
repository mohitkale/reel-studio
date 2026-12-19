export function previewAudio(
  scenes: readonly { state: string; audio?: string }[],
  current: boolean,
  busy: boolean,
  musicOnly: boolean,
) {
  const kind = musicOnly ? "Score" : "Narration";
  if (!current || !scenes.length)
    return { complete: false, retry: false, message: kind + " pending" };
  const ready = scenes.filter((s) => s.state === "ready" && s.audio).length;
  const failed = scenes.filter((s) => s.state === "error").length;
  const progress = ready + " of " + scenes.length + (musicOnly ? " scenes mixed" : " scenes voiced");
  const complete = ready === scenes.length;
  return {
    complete,
    retry: !complete && !busy,
    message: complete ? (musicOnly ? "Score ready" : "Narration ready · " + progress)
      : failed ? kind + " failed in " + failed + (failed === 1 ? " scene" : " scenes") + " · " + progress
      : busy ? kind + " in progress · " + progress
      : kind + " incomplete · " + progress,
  };
}

/** Editing guidance only. Never stretch the voice or trim a line automatically. */
export function durationAdvice(target: number, seconds: number, source: "Estimate" | "Voiced preview" | "Export", words?: number) {
  const gap = Math.round((target - seconds) * 10) / 10;
  const label = "Target " + target + "s · " + source + " " + seconds.toFixed(1) + "s";
  if (Math.abs(gap) < 0.5) return label + " · On target";
  const rate = words && seconds > 0 ? words / seconds : 2.75;
  const count = Math.max(1, Math.round(Math.abs(gap) * rate));
  const change = gap > 0 ? "short · Add" : "over · Trim";
  return label + " · " + Math.abs(gap) + "s " + change + " about " + count + (count === 1 ? " word" : " words");
}

/** "5:23" for 323 seconds. */
export function formatSeconds(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** "about 12 min", "about 40 s": rounded so the estimate does not look falsely exact. */
export function formatLeft(seconds: number): string {
  if (seconds < 60) return `${Math.max(5, Math.round(seconds / 5) * 5)} s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  const h = Math.floor(seconds / 3600);
  return `${h} h ${Math.round((seconds - h * 3600) / 60)} min`;
}

/**
 * The time left to show, given what is on screen now and the server's new estimate.
 * It follows the estimate down, ignores small rises (a scene that renders slowly for
 * a moment) and only moves up when the estimate is clearly longer: 15% and a minute.
 */
export function steadyEstimate(
  shown: number | null,
  next: number | null,
): number | null {
  if (next == null) return shown != null && shown > 1 ? shown : null;
  if (shown == null) return next;
  if (next <= shown) return next;
  return next > shown * 1.15 + 60 ? next : shown;
}

export function formatRenderSize(bytes: number) {
  if (bytes >= 1e9) return (bytes / 1e9).toFixed(2) + " GB";
  if (bytes > 0 && bytes < 10000) return "< 0.01 MB";
  return (bytes / 1e6).toFixed(2) + " MB";
}
