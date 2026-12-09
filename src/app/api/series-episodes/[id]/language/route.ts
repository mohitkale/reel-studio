import { NextResponse } from "next/server";

import { authorize, authorizeRead } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";
import { ProviderError } from "@/providers/voice/types";
import {
  createSeriesLanguageVersion,
  seriesLanguageInputSchema,
  seriesLanguageSource,
} from "@/library/series-language";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * GET /api/series-episodes/[id]/language?language=es: what to translate (the
 * spoken lines and the words on screen, by path), the voice for the language
 * and a prompt for any chat assistant (M9.5).
 */
export async function GET(req: Request, context: Context) {
  try {
    authorizeRead(req);
    const { id } = await context.params;
    const language = new URL(req.url).searchParams.get("language")?.trim();
    if (!language || language.length < 2 || language.length > 40)
      throw new ProviderError("Give ?language=, such as es or French", 400);
    return NextResponse.json(await seriesLanguageSource(id, language));
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * POST /api/series-episodes/[id]/language { language, lines? | providerId?,
 * screen?, voiceId?, name? }: a translated copy as a new episode (M9.5). The
 * lines are typed in or pasted back from the prompt, or translated by a
 * configured AI provider; word cues become line cues.
 */
export async function POST(req: Request, context: Context) {
  try {
    authorize(req);
    const { id } = await context.params;
    const body = parseClientInput(
      seriesLanguageInputSchema,
      await readRequestJson(req),
    );
    return NextResponse.json(await createSeriesLanguageVersion(id, body), {
      status: 201,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
