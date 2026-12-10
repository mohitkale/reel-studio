/**
 * The series format catalog with what is on disk: each format's examples with
 * their scene counts and thumbnails (examples/series/thumbs, made by
 * `npm run series:thumbs`). Formats whose examples are all missing are left out.
 */
import { z } from "zod";
import galleryCatalog from "../../examples/series/gallery/catalog.json";
import {
  discoverFormats,
  packCapabilities,
  type DiscoveryQuery,
} from "@/series/discovery";
import { seriesPackSchema } from "@/storyboard/series-pack";
import { videoStoryboardSchema } from "@/storyboard/schema";
import { episodeSchema } from "@/series/schema";
import { existsSync, promises as fs } from "node:fs";
import path from "node:path";

import { SERIES_FORMATS, type SeriesFormat } from "@/series/catalog";
import { listSeriesExamples } from "@/library/series-episodes";
import { ProviderError } from "@/providers/voice/types";

export interface SeriesFormatView extends Omit<SeriesFormat, "examples"> {
  gallery?: { sheet: string; stories: string[] };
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
    const gallery = galleryCatalog.find((p) => "gallery-" + p.id === id);
    if (gallery)
      return await fs.readFile(path.resolve("examples/series", gallery.sheet));
    return await fs.readFile(path.join(THUMBS_DIR(), `${id}.jpg`));
  } catch {
    throw new ProviderError("No thumbnail for that example", 404);
  }
}

export async function discoverSeriesPacks(query: DiscoveryQuery) {
  const entries = await listSeriesFormats();
  if ((query.schema || query.sampleOnly) && !query.format)
    throw new ProviderError("Choose a format to inspect its schema.", 400);
  if (query.format && !entries.some((f) => f.id === query.format))
    throw new ProviderError(
      "Unknown pack. Available: " + entries.map((f) => f.id).join(", "),
      400,
    );
  return Promise.all(
    discoverFormats(entries, query).map(
      async ({ format, reasons, conflicts }) => {
        const definition = SERIES_FORMATS.find((f) => f.id === format.id)!;
        const sample = format.compiler
          ? "storyboards/" + format.compiler.sample
          : format.examples[0]!.id;
        return {
          ...format,
          gallery: gallerySummary(format.id),
          ...packCapabilities(definition),
          reasons,
          conflicts,
          sample,
          ...(query.sampleOnly
            ? {
                sampleJson: JSON.parse(
                  await fs.readFile(
                    path.resolve("examples/series", sample + ".json"),
                    "utf8",
                  ),
                ) as unknown,
              }
            : {}),
          ...(query.schema
            ? {
                inputSchema: z.toJSONSchema(
                  format.compiler
                    ? videoStoryboardSchema.extend({
                        pack: seriesPackSchema.extend({
                          id: z.literal(format.id),
                          version: z.literal(format.compiler.version),
                        }),
                      })
                    : episodeSchema,
                  { io: "input", unrepresentable: "any" },
                ),
                sampleJson: JSON.parse(
                  await fs.readFile(
                    path.resolve("examples/series", sample + ".json"),
                    "utf8",
                  ),
                ) as unknown,
              }
            : {}),
        };
      },
    ),
  );
}

function gallerySummary(id: string) {
  const pack = galleryCatalog.find((p) => p.id === id);
  return pack
    ? {
        sheet: "/api/series-formats/thumbs/gallery-" + id,
        stories: pack.stories.map((s) => s.title),
      }
    : undefined;
}
export async function readGalleryStory(id: string, index: number) {
  const story = galleryCatalog.find((f) => f.id === id)?.stories[index];
  if (!story)
    throw new ProviderError(
      "Choose an installed pack and gallery story 0, 1 or 2.",
      400,
    );
  const load = async (file: string): Promise<unknown> =>
    JSON.parse(
      await fs.readFile(path.resolve("examples/series", file), "utf8"),
    );
  return {
    title: story.title,
    storyboard: await load(story.source),
    episode: await load(story.episode),
    sheet: gallerySummary(id)!.sheet,
  };
}
