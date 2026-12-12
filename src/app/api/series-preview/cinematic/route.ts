import { NextResponse } from "next/server";
import { z } from "zod";
import pilot from "../../../../../examples/series/storyboards/vinyl-to-saturn.json";
import { cinematicSettings } from "@/series/cinematic-schema";
import { compileSeries } from "@/series/compile";
import { draftSceneTiming, scenePreviewPage } from "@/series/preview";
import { authorizeRead } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";

export const runtime = "nodejs";

// A player receives this page as srcdoc. Only bounded camera settings and a
// numeric seed cross the boundary. No arbitrary markup, URLs or file paths.
const input = cinematicSettings.extend({
  seed: z.number().int().min(0).max(999999999),
});

export async function POST(req: Request) {
  try {
    authorizeRead(req);
    const { seed, ...cinematic } = parseClientInput(
      input,
      await readRequestJson(req, { maxBytes: 2048 }),
    );
    const { episode } = compileSeries({
      ...pilot,
      seed,
      pack: { ...pilot.pack, cinematic },
    });
    const scene = episode.scenes[0]!;
    const timing = draftSceneTiming(scene);
    return NextResponse.json(
      {
        html: scenePreviewPage({
          episode,
          sceneId: scene.id,
          timing,
          kit: "/api/series-preview/kit",
        }),
        duration: timing.dur,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
