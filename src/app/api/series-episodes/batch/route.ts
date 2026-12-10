import { seriesRenderAccess } from "@/server/series-render-access";
import { NextResponse } from "next/server";
import { z } from "zod";

import { seasonActionSchema } from "@/series/season";
import { runSeriesSeason } from "@/library/series-season";
import { authorize, authorizeRequest } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { batchSeriesEpisodes } from "@/library/series-batch";
import { seriesQualitySchema } from "@/library/series-episodes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const batchSchema = z
  .object({
    form: z.enum(["quiz", "countdown", "fact", "chat"]),
    sheet: z.string().max(400_000).optional(),
    rows: z
      .array(z.record(z.string().max(60), z.string().max(8000)))
      .max(50)
      .optional(),
    aspect: z.enum(["16:9", "9:16", "1:1"]).optional(),
    render: seriesQualitySchema.optional(),
    check: z.boolean().optional(),
  })
  .refine((b) => b.sheet !== undefined || b.rows !== undefined, {
    message: "Give the sheet (CSV or TSV) or the rows",
  });

/**
 * POST /api/series-episodes/batch { form, sheet | rows, aspect?, render?, check? }:
 * batch from a sheet (M9.2). One episode per valid row, built from its fields,
 * and a queued render each when `render` is set; rows with problems are
 * reported by column. check=true saves nothing.
 */
export async function POST(req: Request) {
  try {
    authorizeRequest(req);
    const raw = await readRequestJson(req);
    if (raw && typeof raw === "object" && "season" in raw) {
      const action = parseClientInput(seasonActionSchema, raw.season);
      const auth = authorizeRequest(
        req,
        action.action === "check" || action.action === "status"
          ? "studio:read"
          : "studio:write",
      );
      return NextResponse.json(
        await runSeriesSeason(
          action,
          req.signal,
          auth.token?.kind === "named" ? auth.token.record : undefined,
        ),
      );
    }
    authorize(req);
    const body = parseClientInput(batchSchema, raw);
    const result = await batchSeriesEpisodes(
      body,
      body.render ? seriesRenderAccess(req) : {},
    );
    return NextResponse.json(result, {
      status: result.created ? 201 : 200,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
