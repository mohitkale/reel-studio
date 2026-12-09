/**
 * Brand kits in series episodes (M9.3): the pure half. A kit's palette, font,
 * name and handle become an episode's `brand`; the library copies its logo and
 * stings into the episode folder and fills in their paths.
 */
import type { SeriesBrand } from "./schema";

export interface SeriesBrandKitInput {
  id?: string;
  name?: string | null;
  handle?: string | null;
  fontFamily?: string | null;
  palette?: {
    background?: string | null;
    foreground?: string | null;
    accent?: string | null;
    accentSecondary?: string | null;
  } | null;
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const hex = (v: string | null | undefined): string | undefined => {
  if (!v) return undefined;
  const t = v.trim();
  if (HEX.test(t)) return t.toLowerCase();
  // #abc → #aabbcc
  if (/^#[0-9a-fA-F]{3}$/.test(t))
    return `#${[...t.slice(1)].map((c) => c + c).join("")}`.toLowerCase();
  return undefined;
};

/** The first family of a CSS font stack, when it is a plain name. */
export function brandFont(
  stack: string | null | undefined,
): string | undefined {
  const first = stack
    ?.split(",")[0]
    ?.trim()
    .replace(/^["']|["']$/g, "");
  if (!first) return undefined;
  const generic = ["serif", "sans-serif", "monospace", "cursive", "system-ui"];
  if (generic.includes(first.toLowerCase())) return undefined;
  return /^[A-Za-z0-9][A-Za-z0-9 -]{0,39}$/.test(first) ? first : undefined;
}

/** A kit's colours, font, name and handle as an episode brand (no files yet). */
export function brandFromKit(kit: SeriesBrandKitInput): SeriesBrand {
  const p = kit.palette ?? {};
  const colors = {
    ...(hex(p.accent) ? { accent: hex(p.accent) } : {}),
    ...(hex(p.accentSecondary) ? { accent2: hex(p.accentSecondary) } : {}),
    ...(hex(p.background) ? { background: hex(p.background) } : {}),
    ...(hex(p.foreground) ? { text: hex(p.foreground) } : {}),
  };
  const font = brandFont(kit.fontFamily);
  const name = kit.name?.trim().slice(0, 60);
  const handle = kit.handle?.trim().slice(0, 40);
  return {
    ...(kit.id ? { kit: kit.id.slice(0, 60) } : {}),
    ...(name ? { name } : {}),
    ...(Object.keys(colors).length ? { colors } : {}),
    ...(font ? { font } : {}),
    ...(handle ? { handle } : {}),
  };
}

type Loose = Record<string, unknown>;

/**
 * The episode wearing `brand` (or none, with null): its end cards sign with
 * the brand's handle or name. Everything else is kept as it is.
 */
export function withSeriesBrand<T>(episode: T, brand: SeriesBrand | null): T {
  const out = structuredClone(episode) as Loose;
  if (!brand) {
    delete out.brand;
    return out as T;
  }
  out.brand = brand;
  const by = brand.handle ?? brand.name;
  const scenes = Array.isArray(out.scenes) ? (out.scenes as Loose[]) : [];
  if (by)
    for (const scene of scenes) {
      if (scene.format !== "end") continue;
      scene.data = { ...((scene.data as Loose) ?? {}), by };
    }
  return out as T;
}
