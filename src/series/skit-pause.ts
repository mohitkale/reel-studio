/**
 * Freezes that pause the voice (M7.2): a skit's freeze-and-label card with
 * `pause` makes the voice stop for that many seconds after the line the card's
 * `at` names, so the card can be read. The voice, the draft timing and the skit
 * runtime all read the silences from here.
 */
import type { SeriesScene } from "./schema";

/** The line an anchor names, if it names one. */
export function anchorLine(at: unknown): number | null {
  if (typeof at !== "object" || at === null) return null;
  const line = (at as { line?: unknown }).line;
  return typeof line === "number" && Number.isInteger(line) && line >= 0
    ? line
    : null;
}

/**
 * Seconds of silence after each line of a scene (index n: after line n), from
 * its skits' labels with `pause`. Empty when the scene has none, so scenes
 * without pauses time exactly as before.
 */
export function scenePauses(scene: SeriesScene): Map<number, number> {
  const out = new Map<number, number>();
  for (const { line, seconds } of scene.dialogueHolds ?? []) {
    if (line < scene.lines.length)
      out.set(line, Math.max(out.get(line) ?? 0, seconds));
  }
  for (const el of scene.compose?.elements ?? []) {
    if (el.type !== "skit") continue;
    for (const label of el.labels ?? []) {
      if (!label.pause) continue;
      const n = anchorLine(label.at);
      if (n === null || n >= scene.lines.length) continue;
      out.set(n, Math.max(out.get(n) ?? 0, label.pause));
    }
  }
  return out;
}
