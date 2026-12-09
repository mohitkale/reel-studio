/**
 * The series format catalog with what is on disk: each format's examples with
 * their scene counts and thumbnails (examples/series/thumbs, made by
 * `npm run series:thumbs`). Formats whose examples are all missing are left out.
 */
import { existsSync, promises as fs } from "node:fs";
import path from "node:path";

import { SERIES_FORMATS, type SeriesFormat } from "@/series/catalog";
import { listSeriesExamples } from "@/library/series-episodes";
import { ProviderError } from "@/providers/voice/types";

export interface SeriesFormatView extends Omit<SeriesFormat, "examples"> {
  examples: Array<{
    id: string;
    name: string;
    scenes: number;
    /** The thumbnail's URL, or null when it has not been made. */
    thumbUrl: string | null;
  }>;
}

const THUMBS_DIR = () =>
  path.join(process.cwd(), "examples", "series", "thumbs");
const EXAMPLE_ID = /^[a-z0-9-]{1,80}$/;

export async function listSeriesFormats(): Promise<SeriesFormatView[]> {
  const examples = new Map((await listSeriesExamples()).map((e) => [e.id, e]));
  return SERIES_FORMATS.map((format) => ({
    ...format,
    examples: format.examples.flatMap((ex) => {
      const found = examples.get(ex.id);
      if (!found) return [];
      return [
        {
          id: ex.id,
          name: found.name,
          scenes: found.scenes,
          thumbUrl: existsSync(path.join(THUMBS_DIR(), `${ex.id}.jpg`))
            ? `/api/series-formats/thumbs/${ex.id}`
            : null,
        },
      ];
    }),
  })).filter((f) => f.examples.length > 0);
}

/** An example's thumbnail JPEG. */
export async function readSeriesExampleThumb(id: string): Promise<Buffer> {
  if (!EXAMPLE_ID.test(id))
    throw new ProviderError("No thumbnail for that example", 404);
  try {
    return await fs.readFile(path.join(THUMBS_DIR(), `${id}.jpg`));
  } catch {
    throw new ProviderError("No thumbnail for that example", 404);
  }
}
