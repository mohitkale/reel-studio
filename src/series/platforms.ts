/**
 * Platform export presets (M9.4): where a short or an episode is going decides
 * its frame, how long it may be, where words are safe from the platform's own
 * buttons, a caption style that suits it, the encode and its thumbnails.
 *
 * The numbers are conservative defaults taken from the platforms' published
 * upload guides at the time of writing; platforms change them, so they are
 * plain data here and in docs/SERIES.md ("Platforms").
 */
import { SERIES_FRAMES, type SeriesAspect } from "./aspect";
import { platformVideoArgs } from "./platform-video";

export const SERIES_PLATFORMS = [
  "youtube",
  "shorts",
  "reels",
  "tiktok",
  "linkedin",
] as const;
export type SeriesPlatform = (typeof SERIES_PLATFORMS)[number];

export interface SeriesPlatformThumb {
  /** File suffix: `<render>.<platform>.<name>.jpg`. */
  name: string;
  w: number;
  h: number;
  label: string;
}

export interface SeriesPlatformPreset {
  id: SeriesPlatform;
  name: string;
  aspect: SeriesAspect;
  w: number;
  h: number;
  /** The longest upload the platform takes in this format, in seconds. */
  maxSeconds: number;
  /** Where words stay clear of the platform's title bar, buttons and description (frame pixels). */
  safe: { l: number; r: number; t: number; b: number };
  /** The caption style used when the episode sets none. */
  captions: "line" | "karaoke" | "pop";
  /** Video and audio bitrates of the export, in kbit/s. */
  videoKbps: number;
  audioKbps: number;
  thumbs: SeriesPlatformThumb[];
  note: string;
}

export const SERIES_PLATFORM_PRESETS: Record<
  SeriesPlatform,
  SeriesPlatformPreset
> = {
  youtube: {
    id: "youtube",
    name: "YouTube",
    aspect: "16:9",
    w: 1920,
    h: 1080,
    maxSeconds: 12 * 3600,
    safe: SERIES_FRAMES["16:9"].safe,
    captions: "line",
    videoKbps: 10000,
    audioKbps: 192,
    thumbs: [{ name: "thumb", w: 1280, h: 720, label: "Thumbnail 1280×720" }],
    note: "A long-form video; upload the 1280×720 thumbnail as its custom thumbnail.",
  },
  shorts: {
    id: "shorts",
    name: "YouTube Shorts",
    aspect: "9:16",
    w: 1080,
    h: 1920,
    maxSeconds: 180,
    safe: { l: 90, r: 960, t: 250, b: 1400 },
    captions: "karaoke",
    videoKbps: 10000,
    audioKbps: 192,
    thumbs: [{ name: "cover", w: 1080, h: 1920, label: "Cover 1080×1920" }],
    note: "Up to 3 minutes; the right edge holds the like and comment buttons.",
  },
  reels: {
    id: "reels",
    name: "Instagram Reels",
    aspect: "9:16",
    w: 1080,
    h: 1920,
    maxSeconds: 180,
    safe: { l: 90, r: 960, t: 250, b: 1380 },
    captions: "pop",
    videoKbps: 6000,
    audioKbps: 192,
    thumbs: [
      { name: "cover", w: 1080, h: 1920, label: "Cover 1080×1920" },
      { name: "grid", w: 1080, h: 1440, label: "Profile grid 1080×1440" },
    ],
    note: "Up to 3 minutes; the profile grid shows the middle 3:4 of the cover.",
  },
  tiktok: {
    id: "tiktok",
    name: "TikTok",
    aspect: "9:16",
    w: 1080,
    h: 1920,
    maxSeconds: 600,
    safe: { l: 90, r: 930, t: 250, b: 1340 },
    captions: "pop",
    videoKbps: 6000,
    audioKbps: 192,
    thumbs: [{ name: "cover", w: 1080, h: 1920, label: "Cover 1080×1920" }],
    note: "Up to 10 minutes from the app; the right rail and the caption block cover the most.",
  },
  linkedin: {
    id: "linkedin",
    name: "LinkedIn",
    aspect: "1:1",
    w: 1080,
    h: 1080,
    maxSeconds: 600,
    safe: SERIES_FRAMES["1:1"].safe,
    captions: "line",
    videoKbps: 5000,
    audioKbps: 192,
    thumbs: [{ name: "thumb", w: 1080, h: 1080, label: "Thumbnail 1080×1080" }],
    note: "Up to 10 minutes; most people watch muted, so keep the captions on.",
  },
};

/** The same portrait master can be re-exported as Reels, TikTok or Shorts.
 * Allow room for three lines and the animated word's widest pulse. */
export function portraitCaptionBand() {
  const frame = SERIES_FRAMES["9:16"];
  const guides = Object.values(SERIES_PLATFORM_PRESETS)
    .filter((p) => p.aspect === "9:16")
    .map((p) => p.safe);
  const inset =
    Math.max(...guides.map((g) => Math.max(g.l, frame.w - g.r))) + 28;
  const b = Math.min(...guides.map((g) => g.b)) - 16;
  const font = 50;
  const t = Math.floor(b - 3 * font * 1.22 - 24);
  return { l: inset, r: frame.w - inset, t, b, font };
}

/** Wide and square have a dedicated caption strip below the scene area. */
export function recipeBottom(aspect: SeriesAspect, captions: boolean) {
  const { safe, canvas } = SERIES_FRAMES[aspect];
  return aspect === "9:16" && captions
    ? Math.floor(portraitCaptionBand().t / canvas.k)
    : Math.round(safe.b / canvas.k);
}

export function isSeriesPlatform(v: unknown): v is SeriesPlatform {
  return (SERIES_PLATFORMS as readonly unknown[]).includes(v);
}

export interface SeriesPlatformFit {
  platform: SeriesPlatform;
  /** False when the platform would refuse it (too long). */
  ok: boolean;
  /** The frame the render needs (a cut when it is not the episode's own). */
  aspect: SeriesAspect;
  cut: boolean;
  notes: string[];
}

/** Whether an episode of this frame and length suits a platform, and what changes. */
export function seriesPlatformFit(
  platform: SeriesPlatform,
  input: { aspect: SeriesAspect; seconds?: number; captions?: string },
): SeriesPlatformFit {
  const p = SERIES_PLATFORM_PRESETS[platform];
  const notes: string[] = [];
  let ok = true;
  const cut = input.aspect !== p.aspect;
  if (cut)
    notes.push(
      `Renders a ${p.aspect} cut of this ${input.aspect} episode (the file is unchanged).`,
    );
  if (input.seconds !== undefined && input.seconds > p.maxSeconds) {
    ok = false;
    notes.push(
      `About ${Math.round(input.seconds)} s: ${p.name} takes up to ${fmt(p.maxSeconds)}. Shorten the script or pick another platform.`,
    );
  }
  if (!input.captions)
    notes.push(`Captions: "${p.captions}" (the episode sets no style).`);
  const own = SERIES_FRAMES[p.aspect].safe;
  if (
    p.safe.l > own.l ||
    p.safe.r < own.r ||
    p.safe.t > own.t ||
    p.safe.b < own.b
  )
    notes.push(
      `Words stay inside x ${p.safe.l}–${p.safe.r}, y ${p.safe.t}–${p.safe.b} (clear of ${p.name}'s buttons); the text check uses this area with --platform ${p.id}.`,
    );
  return { platform, ok, aspect: p.aspect, cut, notes };
}

const fmt = (s: number) =>
  s >= 3600 ? `${s / 3600} hours` : s >= 60 ? `${s / 60} minutes` : `${s} s`;

type Loose = Record<string, unknown>;

/** The episode as it renders for a platform: its caption style when the episode sets none. */
export function withPlatformCaptions<T>(
  episode: T,
  platform: SeriesPlatform,
): T {
  const out = structuredClone(episode) as Loose;
  const ep = (out.episode ?? {}) as Loose;
  const captions = (ep.captions ?? {}) as Loose;
  if (captions.style) return out as T;
  out.episode = {
    ...ep,
    captions: {
      ...captions,
      style: SERIES_PLATFORM_PRESETS[platform].captions,
    },
  };
  return out as T;
}

/** FFmpeg arguments that encode a render for a platform (frame, bitrate, AAC, faststart). */
export function platformEncodeArgs(
  platform: SeriesPlatform,
  input: string,
  out: string,
): string[] {
  const p = SERIES_PLATFORM_PRESETS[platform];
  return [
    ...["-v", "error", "-y", "-i", input],
    ...[
      "-vf",
      `scale=${p.w}:${p.h}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${p.w}:${p.h}:(ow-iw)/2:(oh-ih)/2,setsar=1`,
    ],
    ...platformVideoArgs(p.videoKbps),
    ...["-c:a", "aac", "-b:a", `${p.audioKbps}k`, "-ar", "48000", "-ac", "2"],
    ...["-movflags", "+faststart", out],
  ];
}

/** FFmpeg arguments for one thumbnail: the frame at `at` s, cropped to the thumb's shape and scaled. */
export function platformThumbArgs(
  thumb: SeriesPlatformThumb,
  input: string,
  out: string,
  at = 0,
): string[] {
  const ratio = `${thumb.w}/${thumb.h}`;
  return [
    ...["-v", "error", "-y", "-ss", String(at), "-i", input, "-frames:v", "1"],
    ...[
      "-vf",
      `crop='min(iw,ih*${ratio})':'min(ih,iw/(${ratio}))',scale=${thumb.w}:${thumb.h}:flags=lanczos`,
    ],
    ...["-q:v", "2", out],
  ];
}
