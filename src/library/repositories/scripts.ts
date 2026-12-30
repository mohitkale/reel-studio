import type { PresenterConfig } from "@/video/presenter-config";
import type { Prisma } from "@prisma/client";
import { recordHistory } from "@/library/scene-history";
import { scriptSettingsSnapshot } from "@/library/structural-history";
import { ProviderError } from "@/providers/voice/types";
import { normalizeHfTemplateId } from "@/engines/hyperframes/templates";
import type { ScriptDTO, VoiceMode } from "@/lib/dto";
import { serverDefaultTokens } from "@/lib/brand-defaults";
import { applyVisualTheme } from "@/production/creative-direction";
import { applyThemeToTokens, getTheme } from "@/video/themes";
import type { BrandTokens } from "@/video/tokens";
import {
  DEFAULT_ENERGY_ID,
  DEFAULT_STYLE_ID,
  normalizeEnergyId,
  normalizeStyleId,
  type EnergyId,
  type StyleId,
} from "@/video/visual-style";
import {
  DEFAULT_VIDEO_ENGINE,
  isVideoEngineId,
  type VideoEngineId,
} from "@/engines/types";
import { prisma } from "@/library/db";
import { readClientWork } from "@/library/client-work";
import {
  brandOverridesSchema,
  parseJsonColumn,
  voiceModeSchema,
} from "@/library/schemas";
import { resolveBrandTokens, getDefaultBrandKit } from "./brandkits";
import { toSceneDTO, toTakeDTO, toVoiceClipDTO } from "./map";
import { toCaptionTrackDTO } from "./captions";
import { getAssets } from "./assets";

function resolveEngine(value: string | null | undefined): VideoEngineId {
  return value && isVideoEngineId(value) ? value : DEFAULT_VIDEO_ENGINE;
}

function resolveVoiceMode(value: string | null | undefined): VoiceMode {
  const parsed = voiceModeSchema.safeParse(value ?? "oneshot");
  return parsed.success ? parsed.data : "oneshot";
}

/** Batch all relations once per list request; no time cache can hide an edit. */
/** A storyboard theme dresses the project unless a brand kit owns palette and fonts. */
function withStoryboardTheme(
  tokens: BrandTokens,
  themeId: string | undefined,
  hasBrandKit: boolean,
  look?: {
    seed: string;
    variety: "low" | "medium" | "high";
    reduceMotion?: boolean;
    presenter?: PresenterConfig;
    endTag?: boolean;
  },
): BrandTokens {
  const theme = getTheme(themeId);
  if (!theme) return tokens;
  const themed = applyThemeToTokens(tokens, theme, { keepBrand: hasBrandKit });
  return look
    ? {
        ...themed,
        lookSeed: look.seed,
        variety: look.variety,
        ...(look.reduceMotion ? { reduceMotion: true } : {}),
        ...(look.presenter ? { presenter: look.presenter } : {}),
        ...(look.endTag ? { endTag: true } : {}),
      }
    : themed;
}

export async function getScripts(
  ids: string[],
): Promise<Map<string, ScriptDTO>> {
  if (!ids.length) return new Map();
  const scripts = await prisma.script.findMany({
    where: { id: { in: [...new Set(ids)] } },
    include: {
      scenes: { orderBy: { order: "asc" } },
      takes: { orderBy: { createdAt: "desc" } },
      voiceClips: { orderBy: { createdAt: "desc" } },
      captionTracks: {
        include: { cues: { orderBy: { order: "asc" } } },
        orderBy: { updatedAt: "desc" },
      },
      project: { include: { brandKit: true } },
    },
  });
  const work = readClientWork();
  const defaultKit = scripts.some(
    (s) => !s.project.brandKit && !work.links["video:" + s.projectId],
  )
    ? await getDefaultBrandKit()
    : null;
  const sceneDTOs = new Map(
    scripts.map((s) => [s.id, s.scenes.map(toSceneDTO)]),
  );
  const assetIds = [
    ...new Set(
      [...sceneDTOs.values()].flat().flatMap((scene) => scene.assetRefs ?? []),
    ),
  ];
  const assets = await getAssets(assetIds);
  const imageUrls = new Map(
    assets.filter((a) => a.type === "image").map((a) => [a.id, a.url] as const),
  );
  return new Map(
    scripts.map((script) => {
      const brandKit =
        script.project.brandKit ??
        (work.links["video:" + script.projectId] ? null : defaultKit);
      const captionTracks = script.captionTracks.map(toCaptionTrackDTO);
      const overrides = parseJsonColumn(
        script.brandOverrides,
        brandOverridesSchema,
        {},
      );
      const scenes = sceneDTOs.get(script.id)!;
      const dto: ScriptDTO = {
        outputType: overrides.creationOutputType ?? "video",
        id: script.id,
        projectId: script.projectId,
        name: script.name,
        fps: script.fps,
        width: script.width,
        height: script.height,
        videoEngine: resolveEngine(script.project.videoEngine),
        scenes: scenes.map((scene) => {
          const carouselImages = (scene.assetRefs ?? []).flatMap((assetId) => {
            const url = imageUrls.get(assetId);
            return url ? [url] : [];
          });
          return {
            ...scene,
            templateId: normalizeHfTemplateId(scene.templateId),
            carouselImages: carouselImages.length ? carouselImages : undefined,
          };
        }),
        takes: script.takes.map(toTakeDTO),
        voiceClips: script.voiceClips.map(toVoiceClipDTO),
        voiceMode: resolveVoiceMode(script.voiceMode),
        brandKitId: script.project.brandKitId,
        brandTokens: overrides.frozenBrandTokens
          ? withStoryboardTheme(
              {
                ...overrides.frozenBrandTokens,
                ...(overrides.look ? { lookSeed: overrides.look.seed } : {}),
              },
              overrides.themeId,
              Boolean(script.project.brandKitId),
              overrides.look,
            )
          : withStoryboardTheme(
              applyVisualTheme(
                brandKit
                  ? resolveBrandTokens(brandKit)
                  : { ...serverDefaultTokens },
                script.project.brandKitId ? undefined : overrides.visualTheme,
              ),
              overrides.themeId,
              Boolean(script.project.brandKitId),
              overrides.look,
            ),
        visualTheme: script.project.brandKitId
          ? undefined
          : overrides.visualTheme,
        coverUrl: script.coverUrl,
        musicUrl: script.musicUrl,
        musicVolume: script.musicVolume,
        sfxEnabled: script.sfxEnabled ?? true,
        sfxJson: script.sfxJson ?? null,
        hideText: script.hideText,
        hideProgressBar: script.hideProgressBar ?? false,
        styleId: normalizeStyleId(overrides.styleId),
        energy: normalizeEnergyId(overrides.energy),
        productionPreset: overrides.productionPreset,
        researchEvidence: overrides.researchEvidence,
        creationSettings: overrides.creationSettings,
        editorialWorkflow: overrides.editorialWorkflow,
        productProof: overrides.productProof,
        editorialStoryboard: overrides.editorialStoryboard,
        motionPlan: overrides.motionPlan,
        musicMap:
          overrides.musicMap?.sourceUrl === script.musicUrl
            ? overrides.musicMap
            : undefined,
        captionTracks,
        audioMastering: overrides.audioMastering ?? "original",
        chapterPlan: overrides.chapterPlan,
        chapterDraft: overrides.chapterDraft,
        factoryLineage: overrides.factoryLineage,
        ...(overrides.look
          ? {
              lookSeed: overrides.look.seed,
              lookLocked: overrides.look.locked ?? false,
            }
          : {}),
      };
      if (overrides.motionFlow) dto.brandTokens = { ...dto.brandTokens, motionFlow: overrides.motionFlow };
      return [script.id, dto] as const;
    }),
  );
}

export async function getScript(id: string): Promise<ScriptDTO | null> {
  return (await getScripts([id])).get(id) ?? null;
}

export async function updateScript(
  id: string,
  data: {
    name?: string;
    coverUrl?: string | null;
    musicUrl?: string | null;
    musicVolume?: number;
    sfxEnabled?: boolean;
    sfxJson?: string | null;
    hideText?: boolean;
    hideProgressBar?: boolean;
    styleId?: StyleId;
    energy?: EnergyId;
    motionFlow?: BrandTokens["motionFlow"] | null;
    themeId?: string;
    voiceMode?: VoiceMode;
    audioMastering?: import("@/production/audio-mastering").AudioMastering;
    frozenBrandTokens?: import("@/video/tokens").BrandTokens;
    factoryLineage?: import("@/lib/dto").ScriptDTO["factoryLineage"];
    chapterDraft?: import("@/production/chapter-draft").ChapterDraft;
    /** New look seed for a storyboard video (keeps its variety level). */
    lookSeed?: string;
  },
  transaction?: Prisma.TransactionClient,
): Promise<void> {
  const patch: Record<string, unknown> = {
    ...(data.name !== undefined ? { name: data.name } : {}),
    ...(data.coverUrl !== undefined ? { coverUrl: data.coverUrl || null } : {}),
    ...(data.musicUrl !== undefined ? { musicUrl: data.musicUrl || null } : {}),
    ...(data.musicVolume !== undefined
      ? {
          musicVolume: Math.max(0, Math.min(100, Math.round(data.musicVolume))),
        }
      : {}),
    ...(data.sfxEnabled !== undefined ? { sfxEnabled: data.sfxEnabled } : {}),
    ...(data.sfxJson !== undefined ? { sfxJson: data.sfxJson || null } : {}),
    ...(data.hideText !== undefined ? { hideText: data.hideText } : {}),
    ...(data.hideProgressBar !== undefined
      ? { hideProgressBar: data.hideProgressBar }
      : {}),
    ...(data.voiceMode !== undefined ? { voiceMode: data.voiceMode } : {}),
  };

  const apply = async (tx: Prisma.TransactionClient) => {
    if (
      data.styleId !== undefined ||
      data.energy !== undefined ||
      data.motionFlow !== undefined ||
      data.themeId !== undefined ||
      data.audioMastering !== undefined ||
      data.lookSeed !== undefined ||
      data.chapterDraft !== undefined ||
      data.frozenBrandTokens !== undefined ||
      data.factoryLineage !== undefined
    ) {
      const current = await tx.script.findUnique({
        where: { id },
        select: { brandOverrides: true },
      });
      const overrides = parseJsonColumn(
        current?.brandOverrides,
        brandOverridesSchema,
        {},
      );
      if ((data.lookSeed !== undefined || data.motionFlow !== undefined) && overrides.look?.locked)
        throw new ProviderError(
          "This video's look is locked by its series",
          409,
        );
      patch.brandOverrides = JSON.stringify({
        ...overrides,
        ...(data.frozenBrandTokens
          ? { frozenBrandTokens: data.frozenBrandTokens }
          : {}),
        ...(data.motionFlow !== undefined ? {
          motionFlow: data.motionFlow ?? undefined,
          ...(overrides.frozenBrandTokens && !data.frozenBrandTokens
            ? { frozenBrandTokens: { ...overrides.frozenBrandTokens, motionFlow: data.motionFlow ?? undefined } }
            : {}),
        } : {}),
        ...(data.factoryLineage ? { factoryLineage: data.factoryLineage } : {}),
        ...(data.styleId !== undefined ? { styleId: data.styleId } : {}),
        ...(data.energy !== undefined ? { energy: data.energy } : {}),
        ...(data.themeId !== undefined ? { themeId: data.themeId } : {}),
        ...(data.chapterDraft !== undefined
          ? { chapterDraft: data.chapterDraft }
          : {}),
        ...(data.audioMastering !== undefined
          ? { audioMastering: data.audioMastering }
          : {}),
        ...(data.lookSeed !== undefined
          ? {
              look: {
                variety: overrides.look?.variety ?? "medium",
                ...(overrides.look?.reduceMotion ? { reduceMotion: true } : {}),
                seed: data.lookSeed,
              },
            }
          : {}),
      });
    }

    await tx.script.update({
      where: { id },
      data: patch as Parameters<typeof prisma.script.update>[0]["data"],
    });
  };
  if (transaction) await apply(transaction);
  else await prisma.$transaction(apply);
}

export async function updateScriptWithHistory(
  id: string,
  data: Parameters<typeof updateScript>[1],
) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.script.findUnique({ where: { id } });
    if (!before) throw new ProviderError("Script not found", 404);
    await updateScript(id, data, tx);
    const after = await tx.script.findUniqueOrThrow({ where: { id } });
    await recordHistory(
      tx,
      id,
      "@script",
      JSON.stringify(scriptSettingsSnapshot(before)),
      JSON.stringify(scriptSettingsSnapshot(after)),
    );
  });
}

/** Persist Style + Energy into brandOverrides (used by AI project create). */
export async function setScriptVisualStyle(
  scriptId: string,
  styleId: StyleId = DEFAULT_STYLE_ID,
  energy: EnergyId = DEFAULT_ENERGY_ID,
): Promise<void> {
  await updateScript(scriptId, { styleId, energy });
}
