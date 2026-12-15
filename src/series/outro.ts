import { z } from "zod";
import { SERIES_FRAMES, type SeriesAspect } from "./aspect";
import type { SeriesBrand, SeriesEpisode, SeriesScene } from "./schema";

export const OUTRO_SECONDS = 4;
export const defaultOutro = {
  title: "Follow and subscribe",
  subtitle: "For more stories like this one.",
};
export const outroSchema = z.strictObject({
  title: z.string().trim().max(64).optional(),
  subtitle: z.string().trim().max(120).optional(),
});
export type SeriesOutro = z.infer<typeof outroSchema>;

/** The extra scene belongs only to this export. Preserve authored credits and narration. */
export function withSeriesOutro(
  episode: SeriesEpisode,
  outro?: SeriesOutro,
): SeriesEpisode {
  if (!outro) return episode;
  const ids = new Set(episode.scenes.map((s) => s.id));
  const id = Array.from(
    { length: 100 },
    (_, i) => "s" + String(99 - i).padStart(2, "0"),
  ).find((id) => !ids.has(id));
  if (!id) throw new Error("No scene ID available for the outro.");
  const scene: SeriesScene = {
    id,
    slug: "subscribe-outro",
    format: "end",
    data: { seriesOutro: outro },
    lines: [],
    sfx: [],
    lead: 0,
    tail: OUTRO_SECONDS,
  };
  return {
    ...episode,
    episode: {
      ...episode.episode,
      markTo: episode.episode.markTo ?? id,
      noCaps: [...episode.episode.noCaps, id],
    },
    scenes: [...episode.scenes, scene],
  };
}

function xml(text: string) {
  return text
    .replace(/[^\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, " ")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Wrap at spaces where possible. A single long token still fits inside the safe area.
function lines(text: string, limit: number) {
  const rows: string[] = [];
  let row = "";
  for (const word of text.trim().split(/\s+/)) {
    if (row && row.length + 1 + word.length > limit) {
      rows.push(row);
      row = "";
    }
    for (const char of (row ? " " : "") + word) {
      if (row.length >= limit) {
        rows.push(row);
        row = "";
      }
      row += char;
    }
  }
  if (row) rows.push(row);
  return rows;
}

/** One master graphic for the native Series scene and the finished-video clipper. */
export function outroSvg(
  outro: SeriesOutro,
  aspect: SeriesAspect,
  brand?: SeriesBrand,
) {
  const { w, h, safe } = SERIES_FRAMES[aspect];
  const c = brand?.colors;
  const bg = c?.background ?? "#06070c",
    fg = c?.text ?? "#f2f3f7";
  const accent = c?.accent ?? "#ff9f43",
    second = c?.accent2 ?? c?.accent ?? "#ff5c8a";
  const cx = w / 2,
    cy = (safe.t + safe.b) / 2;
  const width = safe.r - safe.l - 60;
  const title = lines(outro.title ?? "", w > 1200 ? 23 : 16);
  const sub = lines(outro.subtitle ?? "", w > 1200 ? 46 : 32);
  const signature = brand?.handle || brand?.name || "";
  const size = (rows: string[], max: number) =>
    Math.min(
      max,
      width /
        Math.max(
          1,
          ...rows.map((row) =>
            [...row].reduce(
              (n, ch) =>
                n + (/^[A-ZMW@%]$|[^\x00-\x7f]/.test(ch) ? 1.04 : 0.67),
              0,
            ),
          ),
        ),
    );
  const big = size(title, w > 1200 ? 112 : 82),
    small = size(sub, w > 1200 ? 48 : 40);
  const gap = title.length && sub.length ? 32 : 0;
  const height =
    162 +
    big * 1.1 * title.length +
    gap +
    small * 1.32 * sub.length +
    (signature ? 84 : 0);
  const scale = Math.min(1, (safe.b - safe.t - 40) / height);
  let y = 162;
  const label = (
    row: string,
    sz: number,
    weight: number,
    step: number,
    opacity: number,
  ) => {
    const baseline = y + sz * 0.83;
    y += sz * step;
    return `<text x="0" y="${baseline}" font-size="${sz}" font-weight="${weight}" opacity="${opacity}">${xml(row)}</text>`;
  };
  const head = title.map((t) => label(t, big, 700, 1.1, 1)).join("");
  y += gap;
  const body = sub.map((t) => label(t, small, 400, 1.32, 0.83)).join("");
  y += 45;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><linearGradient id="cta"><stop stop-color="${accent}"/><stop offset=".55" stop-color="${second}"/><stop offset="1" stop-color="${c?.accent3 ?? c?.accent2 ?? c?.accent ?? "#a78bff"}"/></linearGradient>
  <radialGradient id="glow"><stop stop-color="${second}" stop-opacity=".16"/><stop offset="1" stop-color="${second}" stop-opacity="0"/></radialGradient></defs>
  <rect width="100%" height="100%" fill="${bg}"/>
  <circle cx="${cx}" cy="${cy}" r="${w * 0.54}" fill="url(#glow)"/>
  <g fill="none" stroke="url(#cta)" stroke-width="3" opacity=".32">
  ${[0, 1, 2].map((i) => `<circle cx="0" cy="0" r="${210 + i * 32}"/><circle cx="${w}" cy="${h}" r="${320 + i * 32}"/>`).join("")}</g>
  <g transform="translate(${cx} ${cy - (height * scale) / 2}) scale(${scale})" text-anchor="middle" font-family="${xml(brand?.font ?? "DM Sans")}, sans-serif" fill="${fg}">
  <circle cy="56" r="55" fill="url(#cta)"/><path d="M-13 32L26 56L-13 80Z" fill="${bg}" stroke="${bg}" stroke-width="6" stroke-linejoin="round"/>
  ${head}${body}${signature ? label(signature, size([signature], 32), 700, 1, 1) : ""}
  </g></svg>`;
}
