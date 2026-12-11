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
