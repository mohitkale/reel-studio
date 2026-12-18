export const DEFAULT_TRAILER_SECONDS = 50;

/** Whole-scene selections use the timings saved with the finished render. */
export interface TrailerScene {
  id: string;
  start: number;
  dur: number;
  format?: string;
  slug?: string;
  text?: string;
}

const opener = /^(cold(-open)?|hook|teaser|opening)(-|$)/;
const payoff = /^(cliff(hanger)?|reveal|twist|payoff|finale|result)(-|$)/;
const housekeeping =
  /^(recap|previously|credits|call|cta|outro|subscribe|sponsor)(-|$)/;

function interest(scene: TrailerScene) {
  const text = scene.text ?? "";
  return (
    Number(/[?!]/.test(text)) +
    Number(/\d|\b(thousand|million|billion|percent)\b/i.test(text)) +
    Number(/\b(but|until|suddenly|instead|except|turns out|only)\b/i.test(text))
  );
}

export function pickTrailerScenes(
  scenes: TrailerScene[],
  target: number,
): TrailerScene[] {
  if (!scenes.length) return [];
  const end = scenes.at(-1)!.start + scenes.at(-1)!.dur;
  if (target >= end - 0.1) return scenes;
  const story = scenes.filter(
    (s) =>
      !["thumb", "sting", "end"].includes(s.format ?? "") &&
      !housekeeping.test(s.slug ?? "") &&
      !/^(previously on|last time on|your call\b|tell me in the comments)/i.test(
        s.text?.trim() ?? "",
      ),
  );
  const candidates = story.length ? story : scenes;
  const hook = candidates.findIndex((s) => opener.test(s.slug ?? ""));
  const start = Math.max(0, hook);
  const beats = candidates.slice(start);
  let best = [beats[0]!];
  let bestScore = -Infinity;

  // Keep the opening and its explanation together. Only jump to a later
  // scene when the author identified a reveal or cliffhanger.
  const consider = (
    run: TrailerScene[],
    length: number,
    ending?: TrailerScene,
  ) => {
    const last = ending ?? run.at(-1)!;
    const seconds = length + (ending?.dur ?? 0);
    const score =
      -Math.abs(seconds - target) -
      Math.max(0, seconds - target * 1.1) +
      Math.min(target, 50) *
        ((run.length >= 2 ? 0.12 : 0) +
          (payoff.test(last.slug ?? "") ? 0.14 : 0) +
          0.025 * interest(last));
    if (score > bestScore) {
      bestScore = score;
      best = ending ? [...run, ending] : [...run];
    }
  };
  let length = 0;
  const run: TrailerScene[] = [];
  for (const [i, beat] of beats.entries()) {
    run.push(beat);
    length += beat.dur;
    consider(run, length);
    if (length >= target) break;
    if (run.length >= 2) {
      for (const tail of beats.slice(i + 2)) {
        if (payoff.test(tail.slug ?? "")) consider(run, length, tail);
      }
    }
  }
  return best;
}
