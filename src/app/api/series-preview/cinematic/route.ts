import { NextResponse } from "next/server";
import { z } from "zod";
import pilot from "../../../../../examples/series/storyboards/vinyl-to-saturn.json";
import { cinematicSettings, cinematicShot } from "@/series/cinematic-schema";
import { compileSeries } from "@/series/compile";
import { draftSceneTiming, scenePreviewPage } from "@/series/preview";
import { authorizeRead } from "@/server/auth";
import {
  errorResponse,
  parseClientInput,
  readRequestJson,
} from "@/server/api-helpers";

export const runtime = "nodejs";

// A player receives this page as srcdoc. Only validated shot settings and a
// numeric seed cross the boundary. No arbitrary markup, URLs or file paths.
const input = cinematicSettings.omit({ soundtrack: true }).extend({
  shots: z.array(cinematicShot).min(1).max(30).optional(),
  seed: z.number().int().min(0).max(999999999),
});

export async function POST(req: Request) {
  try {
    authorizeRead(req);
    const { seed, shots, ...cinematic } = parseClientInput(
      input,
      await readRequestJson(req, { maxBytes: 65536 }),
    );
    const { episode } = compileSeries({
      ...pilot,
      scenes:
        shots?.map((shot, i) => ({
          ...pilot.scenes[0],
          staging: { shot, key: "shot-" + (i + 1) },
        })) ?? pilot.scenes,
      seed,
      pack: { ...pilot.pack, cinematic },
    });
    const pages = episode.scenes.map((scene) => {
      const timing = draftSceneTiming(scene);
      return {
        html: scenePreviewPage({
          episode,
          sceneId: scene.id,
          timing,
          kit: "/api/series-preview/kit",
        }),
        duration: timing.dur,
      };
    });
    return NextResponse.json(shots ? { pages } : pages[0], {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
