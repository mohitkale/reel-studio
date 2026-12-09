/**
 * The tolerant frame diff behind the visual regression check (M8.4,
 * `npm run series:visual`): two tiles of raw RGB pixels differ when more than
 * `ratio` of their pixels change by more than `delta` in any channel. JPEG
 * noise, antialiasing and a font hinted a little differently stay under it; an
 * element that moved, changed colour or vanished does not.
 */

export interface TileDiffOptions {
  /** A pixel counts as changed when a channel moves by more than this (0-255). */
  delta?: number;
  /** The tile fails when more than this share of its pixels changed. */
  ratio?: number;
}

export const VISUAL_DELTA = 48;
export const VISUAL_RATIO = 0.01;

export interface TileDiff {
  /** Share of pixels that changed. */
  changed: number;
  failed: boolean;
  /** One byte per pixel: 255 where it changed (for a diff picture). */
  mask: Uint8Array;
}

/** Compare two tiles of `channels`-byte pixels (same size). */
export function diffTile(
  a: Uint8Array,
  b: Uint8Array,
  channels: number,
  options: TileDiffOptions = {},
): TileDiff {
  if (a.length !== b.length)
    throw new Error(`Tiles differ in size (${a.length} and ${b.length} bytes)`);
  const delta = options.delta ?? VISUAL_DELTA;
  const pixels = a.length / channels;
  const mask = new Uint8Array(pixels);
  let changed = 0;
  for (let p = 0; p < pixels; p++) {
    const o = p * channels;
    for (let c = 0; c < Math.min(channels, 3); c++) {
      if (Math.abs(a[o + c]! - b[o + c]!) > delta) {
        mask[p] = 255;
        changed += 1;
        break;
      }
    }
  }
  const share = pixels ? changed / pixels : 0;
  return {
    changed: share,
    failed: share > (options.ratio ?? VISUAL_RATIO),
    mask,
  };
}

/** Cut tile `i` out of a sheet of `cols` columns (raw pixels, row-major). */
export function sheetTile(
  sheet: Uint8Array,
  sheetWidth: number,
  tile: { w: number; h: number },
  cols: number,
  i: number,
  channels: number,
): Uint8Array {
  const out = new Uint8Array(tile.w * tile.h * channels);
  const left = (i % cols) * tile.w;
  const top = Math.floor(i / cols) * tile.h;
  for (let y = 0; y < tile.h; y++) {
    const from = ((top + y) * sheetWidth + left) * channels;
    out.set(
      sheet.subarray(from, from + tile.w * channels),
      y * tile.w * channels,
    );
  }
  return out;
}
