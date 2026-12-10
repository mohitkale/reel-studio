import { NextResponse } from "next/server";

import { authorizeRead } from "@/server/auth";
import { artQuerySchema } from "@/series/art";
import { findSeriesArt } from "@/library/series-art";
import { discoverySchema } from "@/series/discovery";
import { errorResponse, parseClientInput } from "@/server/api-helpers";
import { discoverSeriesPacks } from "@/library/series-formats";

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
    if (params.has("graphics")) {
      const query = parseClientInput(artQuerySchema, {
        ...Object.fromEntries([...params].filter(([k]) => k !== "graphics")),
      });
      return NextResponse.json(await findSeriesArt(query));
    }
    const query = parseClientInput(discoverySchema, {
      ...Object.fromEntries(params),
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
    return NextResponse.json({ formats: await discoverSeriesPacks(query) });
  } catch (error) {
    return errorResponse(error);
  }
}
