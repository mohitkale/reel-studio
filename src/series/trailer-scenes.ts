/** Whole-scene selections use the timings saved with the finished render. */
export interface TrailerScene {
  id: string;
  start: number;
  dur: number;
  format?: string;
}

export function pickTrailerScenes(
  scenes: TrailerScene[],
  target: number,
): TrailerScene[] {
  const end = scenes.at(-1)!.start + scenes.at(-1)!.dur;
  if (target >= end - 0.1) return scenes;
  const story = scenes.filter(
    (s) => !["thumb", "sting", "end"].includes(s.format ?? ""),
  );
  const candidates = story.length ? story : scenes;
  let best = [candidates[0]!];
  let bestScore = Infinity;
  // Try every scene as a starting point. When runtimes are close, prefer
  // multiple scenes that draw from distant parts of the episode.
  for (const seed of candidates) {
    const selected = new Set([seed]);
    let total = seed.dur;
    let first = seed.start;
    let last = seed.start;
    const score = (length: number, spread: number, count: number) =>
      Math.abs(length - target) +
      target * (0.3 * (1 - spread / end) + (count === 1 ? 0.12 : 0));
    while (true) {
      const current = score(total, last - first, selected.size);
      if (current < bestScore) {
        bestScore = current;
        best = [...selected];
      }
      if (total >= target || selected.size === candidates.length) break;
      let next: TrailerScene | undefined;
      let nextScore = Infinity;
      let bestGap = -1;
      for (const candidate of candidates) {
        if (selected.has(candidate)) continue;
        const spread =
          Math.max(last, candidate.start) - Math.min(first, candidate.start);
        const cost = score(total + candidate.dur, spread, selected.size + 1);
        if (cost > nextScore) continue;
        const gap = Math.min(
          ...Array.from(selected, (s) => Math.abs(s.start - candidate.start)),
        );
        if (cost < nextScore || gap > bestGap) {
          next = candidate;
          nextScore = cost;
          bestGap = gap;
        }
      }
      if (!next) break;
      selected.add(next);
      total += next.dur;
      first = Math.min(first, next.start);
      last = Math.max(last, next.start);
    }
  }
  return best.sort((a, b) => a.start - b.start);
}
