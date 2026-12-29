/** Scaled grayscale frames. Find a single stable crop for this passage, never pan on noise. */
export const sampleWidth = 64;
export const sampleHeight = 36;
const area = sampleWidth * sampleHeight;
type Size = { width: number; height: number };
export type FrameChoice = { mode: "blur" } | { mode: "fill"; x: number; y: number };

export function motionFrame(data: Uint8Array, source: Size, output: Size): FrameChoice {
  const safe = { mode: "blur" } as const;
  if (!source.width || !source.height || data.length < area * 3) return safe;
  const ratio = output.width * source.height / (output.height * source.width);
  if (Math.abs(ratio - 1) < .01) return { mode: "fill", x: .5, y: .5 };
  const horizontal = ratio < 1;
  const length = horizontal ? sampleWidth : sampleHeight;
  const weights = new Float64Array(length);
  const frame = new Float64Array(length);
  let useful = 0;
  for (let offset = area; offset + area <= data.length; offset += area) {
    frame.fill(0);
    let changed = 0;
    for (let p = 0; p < area; p++) {
      const delta = Math.abs(data[offset + p]! - data[offset - area + p]!);
      if (delta < 16) continue;
      const i = horizontal ? p % sampleWidth : Math.floor(p / sampleWidth);
      frame[i] += Math.min(delta, 80);
      changed++;
    }
    // Hard cuts, camera shakes, slides and codec noise should not steer a crop.
    if (changed < 4 || changed > area * .42) continue;
    for (let i = 0; i < length; i++) weights[i] += frame[i]!;
    useful++;
  }
  if (useful < 2) return safe;
  const total = weights.reduce((sum, w) => sum + w, 0);
  const span = Math.max(1, Math.floor(length * Math.min(ratio, 1 / ratio)));
  let center = weights.reduce((sum, w, i) => sum + w * (i + .5), 0) / total;
  center = Math.min(length - span / 2, Math.max(span / 2, center));
  const origin = Math.round(center - span / 2);
  const retained = weights.slice(origin, origin + span).reduce((sum, w) => sum + w, 0);
  if (retained < .85 * total) return safe;
  return { mode: "fill", x: horizontal ? center / length : .5, y: horizontal ? .5 : center / length };
}

export function cropFilter(size: Size, choice: FrameChoice) {
  const { width, height } = size;
  if (choice.mode === "blur")
    return `scale=${width}:${height}:force_original_aspect_ratio=decrease:force_divisible_by=2`;
  const x = choice.x.toFixed(5), y = choice.y.toFixed(5);
  // FFmpeg clamps the crop origin to the scaled image bounds.
  return `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}:iw*${x}-ow/2:ih*${y}-oh/2`;
}
