import { reactionQuery, findReactions } from "@/series/performance-request";
import { promoExamples } from "@/series/promo-examples";
import { promoSchema } from "@/series/promo";
import { recipeQuery } from "@/series/recipe-query";
import { recipeCatalog } from "@/library/series-recipes";
import { performances } from "@/series/reaction";
import { z } from "zod";
import { NextResponse } from "next/server";

import { authorizeRead } from "@/server/auth";
import { artQuerySchema } from "@/series/art";
import { starterExamples, starterQuery } from "@/series/channel-starters";
import { findSeriesArt } from "@/library/series-art";
import { discoverySchema } from "@/series/discovery";
import { errorResponse, parseClientInput } from "@/server/api-helpers";
import {
  discoverSeriesPacks,
  readGalleryStory,
} from "@/library/series-formats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/series-formats: the series formats (what the series engine makes),
 * each with its examples, their thumbnails, its form fields and its MCP prompt.
 */
export async function GET(req: Request) {
  try {
    authorizeRead(req);
    const params = new URL(req.url).searchParams;
    if (params.has("recipes")) {
      const { recipes, ...query } = Object.fromEntries(params);
      parseClientInput(z.literal("true"), recipes);
      return NextResponse.json(
        recipeCatalog(
          parseClientInput(recipeQuery, {
            ...query,
            ...Object.fromEntries(
              ["limit", "offset", "maxSeconds"]
                .filter((k) => k in query)
                .map((k) => [k, Number(query[k])]),
            ),
          }),
        ),
      );
    }
    if (params.has("promo")) {
      parseClientInput(
        z.strictObject({ promo: z.literal("true") }),
        Object.fromEntries(params),
      );
      return NextResponse.json({
        examples: promoExamples,
        schema: z.toJSONSchema(promoSchema),
        reactions: performances.map((p) => p.id),
      });
    }
    if (params.has("reactions")) {
      const values = Object.fromEntries(params);
      const { reactions, ...query } = values;
      if (reactions !== "true")
        return NextResponse.json(
          { error: "Use reactions=true." },
          { status: 400 },
        );
      return NextResponse.json(
        findReactions(
          parseClientInput(reactionQuery, {
            ...query,
            ...Object.fromEntries(
              ["limit", "offset", "maxSeconds"]
                .filter((k) => k in query)
                .map((k) => [k, Number(query[k])]),
            ),
          }),
        ),
      );
    }
    if (params.has("starter")) {
      if (params.size !== 1)
        return NextResponse.json(
          { error: "Supply one starter without other filters." },
          { status: 400 },
        );
      const id = parseClientInput(starterQuery, params.get("starter"));
      const example = starterExamples(id);
      if (!example)
        return NextResponse.json(
          {
            error:
              "Unknown starter. Use starter=all to list channel categories.",
          },
          { status: 400 },
        );
      return NextResponse.json(example);
    }
    if (params.has("gallery")) {
      const query = parseClientInput(
        z.strictObject({
          format: z.string().min(1).max(40),
          gallery: z.enum(["0", "1", "2"]),
        }),
        Object.fromEntries(params),
      );
      return NextResponse.json(
        await readGalleryStory(query.format, Number(query.gallery)),
      );
    }
    if (params.has("graphics")) {
      const query = parseClientInput(artQuerySchema, {
        ...Object.fromEntries([...params].filter(([k]) => k !== "graphics")),
      });
      return NextResponse.json(await findSeriesArt(query));
    }
    const query = parseClientInput(discoverySchema, {
      ...Object.fromEntries(params),
      ...(params.has("offset") ? { offset: Number(params.get("offset")) } : {}),
      ...(params.has("limit") ? { limit: Number(params.get("limit")) } : {}),
      ...(params.has("sampleOnly")
        ? { sampleOnly: params.get("sampleOnly") === "true" }
        : {}),
      ...(params.has("assets")
        ? {
            assets: params
              .getAll("assets")
              .flatMap((v) => v.split(","))
              .filter(Boolean),
          }
        : {}),
      ...(params.has("schema")
        ? { schema: params.get("schema") === "true" }
        : {}),
    });
    const all = await discoverSeriesPacks(query);
    if (query.limit !== undefined || query.offset !== undefined) {
      const first = query.offset ?? 0,
        end = first + (query.limit ?? 10);
      return NextResponse.json({
        formats: all.slice(first, end).map((f) => ({
          id: f.id,
          name: f.name,
          aspects: f.aspects,
          sample: f.sample,
          authoring: f.authoring,
        })),
        total: all.length,
        nextOffset: end < all.length ? end : null,
      });
    }
    return NextResponse.json({ formats: all });
  } catch (error) {
    return errorResponse(error);
  }
}
