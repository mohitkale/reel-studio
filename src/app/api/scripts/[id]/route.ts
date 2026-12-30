import { motionFlowSchema } from "@/video/motion-flow";
import { NextResponse } from "next/server";
import { z } from "zod";
import { audioMasteringSchema } from "@/production/audio-mastering";
import { THEME_IDS } from "@/video/themes";

import {
  getScript,
  updateScriptWithHistory,
} from "@/library/repositories/scripts";
import { authorize, authorizeRead } from "@/server/auth";
import { errorResponse, readRequestJson } from "@/server/api-helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    authorizeRead(req);
    const { id } = await ctx.params;
    const script = await getScript(id);
    if (!script) {
      return NextResponse.json({ error: "Script not found" }, { status: 404 });
    }
    return NextResponse.json({ script });
  } catch (e) {
    return errorResponse(e);
  }
}

const patchSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  coverUrl: z.string().max(2048).nullable().optional(),
  musicUrl: z.string().max(2048).nullable().optional(),
  musicVolume: z.number().int().min(0).max(100).optional(),
  sfxEnabled: z.boolean().optional(),
  audioMastering: audioMasteringSchema.optional(),
  sfxJson: z.string().max(50_000).nullable().optional(),
  hideText: z.boolean().optional(),
  hideProgressBar: z.boolean().optional(),
  styleId: z
    .enum(["bold-hook", "clean-story", "teach-me", "soft-brand"])
    .optional(),
  motionFlow: motionFlowSchema.nullable().optional(),
  energy: z.enum(["calm", "normal", "high"]).optional(),
  themeId: z.enum(THEME_IDS).optional(),
  voiceMode: z.enum(["oneshot", "per_scene"]).optional(),
  /** Re-roll the look: a new seed gives a different cut of the same video. */
  lookSeed: z.string().trim().min(1).max(60).optional(),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    authorize(req);
    const { id } = await ctx.params;
    const body = patchSchema.safeParse(await readRequestJson(req));
    if (!body.success)
      return NextResponse.json(
        { error: "Invalid script edit", issues: body.error.issues },
        { status: 400 },
      );
    await updateScriptWithHistory(id, body.data);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
