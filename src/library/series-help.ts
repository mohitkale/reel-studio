/**
 * Inline help (M9.6) with what is on disk: the bundled examples give each
 * element, recipe and format its snippet, and the visual-regression sheets
 * (tests/visual/series, `npm run series:visual -- --update`) a frame of the
 * scene it came from.
 */
import { existsSync, promises as fs, readFileSync } from "node:fs";
import path from "node:path";

import { SERIES_FORMATS } from "@/series/catalog";
import {
  seriesHelpCatalog,
  sheetTile,
  type SeriesHelpEntry,
  type SeriesSheetManifest,
} from "@/series/help";
import { ProviderError } from "@/providers/voice/types";

const EXAMPLES = () => path.join(process.cwd(), "examples", "series");
const SHEETS = () => path.join(process.cwd(), "tests", "visual", "series");
const NAME = /^[a-z0-9-]{1,80}$/;

export interface SeriesHelpView extends SeriesHelpEntry {
  /** A frame of the scene the snippet comes from: a tile of a sheet, or the example's thumbnail. */
  preview:
    | {
        sheetUrl: string;
        x: number;
        y: number;
        w: number;
        h: number;
        sheetW: number;
        sheetH: number;
      }
    | { thumbUrl: string }
    | null;
}

/** Every element, recipe and format with fields, snippet and preview. */
export async function listSeriesHelp(): Promise<SeriesHelpView[]> {
  const files = (await fs.readdir(EXAMPLES())).filter((f) =>
    f.endsWith(".json"),
  );
  // the demos first: their scenes are short and show one thing each
  files.sort((a, b) => {
    const demo = (f: string) => (/demo/.test(f) ? 0 : 1);
    return demo(a) - demo(b) || a.localeCompare(b);
  });
  const examples = files.map((f) => ({
    id: f.replace(/\.json$/, ""),
    json: JSON.parse(readFileSync(path.join(EXAMPLES(), f), "utf8")) as unknown,
  }));
  const entries = seriesHelpCatalog(
    examples,
    SERIES_FORMATS.map((f) => ({
      id: f.id,
      name: f.name,
      examples: f.examples.map((e) => e.id),
    })),
  );
  const manifests = new Map<string, SeriesSheetManifest | null>();
  const manifest = (id: string) => {
    if (!manifests.has(id)) {
      const file = path.join(SHEETS(), `${id}.json`);
      manifests.set(
        id,
        existsSync(file)
          ? (JSON.parse(readFileSync(file, "utf8")) as SeriesSheetManifest)
          : null,
      );
    }
    return manifests.get(id)!;
  };
  return entries.map((e) => {
    if (!e.from) return { ...e, preview: null };
    const m = manifest(e.from.example);
    const tile = m ? sheetTile(m, e.from.scene) : null;
    if (tile)
      return {
        ...e,
        preview: {
          sheetUrl: `/api/series-help/sheets/${e.from.example}`,
          ...tile,
        },
      };
    const thumb = path.join(EXAMPLES(), "thumbs", `${e.from.example}.jpg`);
    return {
      ...e,
      preview: existsSync(thumb)
        ? { thumbUrl: `/api/series-formats/thumbs/${e.from.example}` }
        : null,
    };
  });
}

/** A demo's visual-regression sheet (JPEG). */
export async function readSeriesHelpSheet(name: string): Promise<Buffer> {
  if (!NAME.test(name)) throw new ProviderError("No such sheet", 404);
  try {
    return await fs.readFile(path.join(SHEETS(), `${name}.jpg`));
  } catch {
    throw new ProviderError("No such sheet", 404);
  }
}
