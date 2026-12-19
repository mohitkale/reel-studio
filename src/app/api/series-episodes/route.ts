import { NextResponse } from "next/server";
import { z } from "zod";

import { savedBrief } from "@/library/series-campaign";
import { authorize, authorizeRead } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import {
  createSeriesEpisode,
  listSeriesEpisodes,
  listSeriesExamples,
  readSeriesExample,
} from "@/library/series-episodes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z
  .object({
    /** The episode JSON; saved even when it has issues, which come back in the answer. */
    episode: z.unknown().optional(),
    /** Or start from a bundled example (see `examples` in GET). */
    example: z
      .string()
      .regex(/^[a-z0-9-]{1,80}$/)
      .optional(),
    name: z.string().trim().min(1).max(120).optional(),
  })
  .refine((b) => (b.episode === undefined) !== (b.example === undefined), {
    message: "Give either episode or example",
  });

/** GET /api/series-episodes: saved series episodes and the bundled examples. */
export async function GET(req: Request) {
  try {
    authorizeRead(req);
    const [episodes, examples] = await Promise.all([
      listSeriesEpisodes(),
      listSeriesExamples(),
    ]);
    const summaries = episodes.map((episode) => {
      const brief = savedBrief(episode.id);
      return brief ? { ...episode, promoCalendar: { product: brief.product, start: brief.start } } : episode;
    });
    return NextResponse.json({ episodes: summaries, examples });
  } catch (error) {
    return errorResponse(error);
  }
}

/** POST /api/series-episodes { episode | example, name? }: save a new episode. */
export async function POST(req: Request) {
  try {
    authorize(req);
    const body = parseClientInput(createSchema, await readRequestJson(req));
    const episode =
      body.example !== undefined
        ? await readSeriesExample(body.example)
        : body.episode;
    const created = await createSeriesEpisode({ episode, name: body.name });
    return NextResponse.json({ episode: created }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
