import { growthAction } from "@/server/series-growth";
import { editHook } from "@/library/series-hooks";
import { inspectPromo } from "@/series/promo-media";
import { inspectPromoFile } from "@/library/series-promo-media";
import { getSeriesEpisode, seriesEpisodeDir } from "@/library/series-episodes";
import { hookRequest } from "@/series/hook-request";
import { performanceRequest } from "@/series/performance-request";
import { editPerformance } from "@/library/series-performance";
import { cutRequestSchema } from "@/series/cut-request";
import { savedCut, savedCutSchema, makeSeriesCut } from "@/library/series-cut";
import { manageSeriesChannel } from "@/library/series-channels";
import { channelActionSchema } from "@/series/channel";
import { seriesRenderAccess } from "@/server/series-render-access";
import { NextResponse } from "next/server";
import { z } from "zod";

import { importCharacter, inspectCharacter } from "@/library/series-character";
import { validateArtPack } from "@/library/series-art-pack";
import { editDirection } from "@/library/series-direction";
import {
  compileRequestSchema,
  directionActionSchema,
} from "@/series/compile-request";
import { runSeriesCompile } from "@/library/series-compile";
import { SeriesCompileError } from "@/series/compile";
import { authorize, authorizeRead, authorizeRequest } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { startSeriesEpisode } from "@/library/series-start";
import { seriesQualitySchema } from "@/library/series-episodes";
import { SERIES_PLATFORMS } from "@/series/platforms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const seriesStartSchema = z.object({
  topic: z.string().max(4000).optional(),
  format: z.string().max(40).optional(),
  form: z.enum(["quiz", "countdown", "fact", "chat"]).optional(),
  fields: z.record(z.string().max(60), z.string().max(8000)).optional(),
  minutes: z.number().positive().max(60).optional(),
  aspect: z.enum(["16:9", "9:16", "1:1"]).optional(),
  title: z.string().max(120).optional(),
  cast: z.string().max(400).optional(),
  render: seriesQualitySchema.optional(),
  platform: z.enum(SERIES_PLATFORMS).optional(),
});

/**
 * POST /api/series-episodes/start { topic?, format?, form?, fields?, minutes?, aspect?, title?, cast?, render?, platform? }:
 * one box to start (M9.1). A form with its fields builds the episode at once
 * (no AI); a topic plans one (the script prompt goes to a chat assistant); a
 * showcase starts as its example. The format is picked from the topic when
 * left out. With `render` (a quality) or `platform`, a ready episode's render
 * is queued at once and returned (M10.2).
 */
export async function POST(req: Request) {
  try {
    authorizeRequest(req);
    const raw = await readRequestJson(req);
    if (raw && typeof raw === "object" && "growth" in raw)
      return NextResponse.json(await growthAction(req, raw));
    if (raw && typeof raw === "object" && "promoFile" in raw) {
      authorizeRead(req);
      const { id, promoFile } = parseClientInput(inspectPromo, raw);
      await getSeriesEpisode(id);
      return NextResponse.json(
        inspectPromoFile(seriesEpisodeDir(id), promoFile),
      );
    }
    // Validate the whole compile request before dispatching any other action.
    if (raw && typeof raw === "object" && "storyboard" in raw) {
      const input = parseClientInput(compileRequestSchema, raw);
      if (input.dryRun) authorizeRead(req);
      else authorize(req);
      return NextResponse.json(await runSeriesCompile(input, req.signal), {
        status: input.dryRun || input.id ? 200 : 201,
      });
    }
    if (
      raw &&
      typeof raw === "object" &&
      ("dryRun" in raw || "requestKey" in raw)
    )
      return NextResponse.json(
        {
          error:
            "Top-level dryRun and requestKey require a storyboard. No changes were made.",
        },
        { status: 400 },
      );
    if (raw && typeof raw === "object" && "savedCut" in raw) {
      authorizeRead(req);
      const input = parseClientInput(savedCutSchema, raw.savedCut);
      if (input.requestKey) authorize(req);
      return NextResponse.json(await savedCut(input, req.signal));
    }
    if (raw && typeof raw === "object" && "cut" in raw) {
      authorizeRead(req);
      return NextResponse.json(
        makeSeriesCut(parseClientInput(cutRequestSchema, raw.cut), req.signal),
      );
    }
    if (raw && typeof raw === "object" && "channel" in raw) {
      const action = parseClientInput(channelActionSchema, raw.channel);
      if (action.action === "save") authorize(req);
      else authorizeRead(req);
      return NextResponse.json(await manageSeriesChannel(action));
    }
    if (raw && typeof raw === "object" && "character" in raw) {
      authorizeRead(req);
      const input = parseClientInput(
        z.discriminatedUnion("action", [
          z.strictObject({ action: z.literal("import"), source: z.unknown() }),
          z.strictObject({ action: z.literal("inspect"), bundle: z.unknown() }),
        ]),
        raw.character,
      );
      return NextResponse.json(
        input.action === "import"
          ? await importCharacter(input.source)
          : await inspectCharacter(input.bundle),
      );
    }
    if (raw && typeof raw === "object" && "validateArtPack" in raw) {
      authorizeRead(req);
      return NextResponse.json(validateArtPack(raw.validateArtPack));
    }
    if (raw && typeof raw === "object" && "hook" in raw) {
      const input = parseClientInput(hookRequest, raw);
      if (input.hook.action === "plan" || input.hook.action === "audition")
        authorizeRead(req);
      else authorize(req);
      return NextResponse.json(await editHook(input));
    }
    if (raw && typeof raw === "object" && "performance" in raw) {
      const input = parseClientInput(performanceRequest, raw);
      if (["inspect", "audition"].includes(input.performance.action))
        authorizeRead(req);
      else authorize(req);
      return NextResponse.json(await editPerformance(input));
    }
    if (raw && typeof raw === "object" && "direction" in raw) {
      const input = parseClientInput(directionActionSchema, raw);
      if (input.direction.action === "compare") authorizeRead(req);
      else authorize(req);
      return NextResponse.json(await editDirection(input));
    }
    authorize(req);
    const body = parseClientInput(seriesStartSchema, raw);
    return NextResponse.json(
      await startSeriesEpisode(
        body,
        body.render || body.platform ? seriesRenderAccess(req) : {},
      ),
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof SeriesCompileError)
      return NextResponse.json(
        { error: error.message, issues: error.issues },
        { status: 400 },
      );
    return errorResponse(error);
  }
}
