/** Review time is independent of the authored timeline. End is exclusive. */
export function reviewWindow(at: number, total: number) {
  const start = Math.max(0, Math.min(at - 1, total - 2));
  return { start, end: Math.min(total, start + 2), anchor: at };
}

/** Cycle around internal cuts, using the chosen cut even during the pre-roll. */
export function nextCut(starts: number[], after: number) {
  return starts.find((t) => t > after + 0.001) ?? starts[0];
}

export function stepFrame(at: number, direction: 1 | -1, fps: number, total: number) {
  const last = Math.max(0, Math.ceil(total * fps - 1e-7) - 1);
  const frame = Math.max(0, Math.min(last, Math.round(at * fps) + direction));
  return frame / fps;
}

export function sceneAt(offsets: number[], time: number) {
  const index = Math.max(0, offsets.findLastIndex((offset) => offset <= time + 1e-7));
  return { index, local: Math.max(0, time - (offsets[index] ?? 0)) };
}
