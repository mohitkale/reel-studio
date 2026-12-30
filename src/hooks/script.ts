"use client";
import { useClientWork } from "./client-work";
import { inCampaign } from "@/lib/client-work";
import { waitForJob, useJobLifetime } from "@/hooks/job-progress";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { AIEnhanceRequest } from "@/library/ai-enhance-input";
import { apiGet, apiPost } from "@/lib/api-client";
import type {
  ProjectDTO,
  ScriptDTO,
  SceneDTO,
  CaptionTrackDTO,
  SceneBackground,
  SceneChartData,
  VoiceTakeDTO,
  VoiceMode,
} from "@/lib/dto";
import type { CaptionStyleSnapshot } from "@/lib/caption-style";
import type { ProviderId } from "@/providers/voice/types";
import type { Orientation } from "@/lib/orientation";
import type { MediaPreference } from "@/lib/media-preference";
import type { VideoEngineId } from "@/engines/types";
import type { AIScene } from "@/providers/ai/types";
import type { EnergyId, StyleId } from "@/video/visual-style";
import type { ManualCreationInput } from "@/production/manual-planner";
import type { SfxCueEditRequest } from "@/lib/sfx-cue-edit";
import type { MotionDirection } from "@/production/motion";
import type { MotionSystem } from "@/production/motion-systems";
import type { VisualAmbition } from "@/production/motion-plan";

async function apiSend<T>(
  url: string,
  method: "PATCH" | "DELETE",
  body?: unknown,
): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error((json.error as string) || `HTTP ${res.status}`);
  return json as T;
}

/* Projects */

export function useProjects(scoped = true) {
  const work = useClientWork();
  return useQuery({
    select: (rows) =>
      scoped ? rows.filter((row) => inCampaign(work, "video:" + row.id)) : rows,
    queryKey: ["projects"],
    queryFn: () =>
      apiGet<{ projects: ProjectDTO[] }>("/api/projects").then(
        (r) => r.projects,
      ),
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      name: string;
      orientation?: Orientation;
      videoEngine?: VideoEngineId;
    }) =>
      apiPost<{ projectId: string; scriptId: string }>("/api/projects", vars),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });
}

export function useCreateManualProduction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ManualCreationInput) =>
      apiPost<{
        projectId: string;
        scriptId: string;
        warnings: string[];
      }>("/api/projects/manual", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiSend(`/api/projects/${id}`, "DELETE"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });
}

/* Script (with scenes + takes) */

export function useScript(scriptId: string) {
  return useQuery({
    queryKey: ["script", scriptId],
    queryFn: () =>
      apiGet<{ script: ScriptDTO }>(`/api/scripts/${scriptId}`).then(
        (r) => r.script,
      ),
  });
}

export interface LocalTranscriptionStatus {
  available: boolean;
  binary: string | null;
  model: string | null;
  reason: string | null;
}

export function useLocalTranscriptionStatus(enabled = true) {
  return useQuery({
    queryKey: ["local-transcription-status"],
    queryFn: () =>
      apiGet<{ status: LocalTranscriptionStatus }>(
        "/api/local-transcription/status",
      ).then((result) => result.status),
    enabled,
    staleTime: 30_000,
  });
}

export function useReplaceCaptions(scriptId: string) {
  const invalidate = useScriptInvalidator(scriptId);
  return useMutation({
    mutationFn: (
      input:
        | { action: "estimate"; takeId?: string; trackId?: string }
        | {
            action: "import";
            format: "srt" | "vtt";
            content: string;
            label?: string;
            language?: string;
          }
        | {
            action: "transcribe";
            takeId: string;
            trackId?: string;
            language?: string;
          },
    ) =>
      apiPost<{ track: CaptionTrackDTO }>(
        `/api/scripts/${scriptId}/captions`,
        input,
      ).then((result) => result.track),
    onSuccess: invalidate,
  });
}

export function useSetCaptionTrackEnabled(scriptId: string) {
  const invalidate = useScriptInvalidator(scriptId);
  return useMutation({
    mutationFn: (input: { trackId: string; enabled: boolean }) =>
      apiPost<{ track: CaptionTrackDTO }>(`/api/scripts/${scriptId}/captions`, {
        action: "set_enabled",
        ...input,
      }).then((result) => result.track),
    onSuccess: invalidate,
  });
}

export function useUpdateCaptionStyle(scriptId: string) {
  const invalidate = useScriptInvalidator(scriptId);
  return useMutation({
    mutationFn: (input: { trackId: string; style: CaptionStyleSnapshot }) =>
      apiPost<{ track: CaptionTrackDTO }>(`/api/scripts/${scriptId}/captions`, {
        action: "set_style",
        ...input,
      }).then((result) => result.track),
    onSuccess: invalidate,
  });
}

export function useUpdateCaptionCue(scriptId: string) {
  const invalidate = useScriptInvalidator(scriptId);
  return useMutation({
    mutationFn: (input: {
      cueId: string;
      text?: string;
      startFrame?: number;
      endFrame?: number;
    }) =>
      apiSend<{ track: CaptionTrackDTO }>(
        `/api/scripts/${scriptId}/captions/${input.cueId}`,
        "PATCH",
        {
          text: input.text,
          startFrame: input.startFrame,
          endFrame: input.endFrame,
        },
      ).then((result) => result.track),
    onSuccess: invalidate,
  });
}

function useScriptInvalidator(scriptId: string) {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["script", scriptId] }),
      qc.invalidateQueries({ queryKey: ["scene-history", scriptId] }),
    ]);
}

/** Set or clear the reel's cover image (baked as the opening frame at render). */
export function useSetScriptCover(scriptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (coverUrl: string | null) =>
      apiSend(`/api/scripts/${scriptId}`, "PATCH", { coverUrl }),
    onMutate: async (coverUrl) => {
      await qc.cancelQueries({ queryKey: ["script", scriptId] });
      const prev = qc.getQueryData<ScriptDTO>(["script", scriptId]);
      if (prev)
        qc.setQueryData<ScriptDTO>(["script", scriptId], { ...prev, coverUrl });
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["script", scriptId], ctx.prev);
    },
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["script", scriptId] }),
        qc.invalidateQueries({ queryKey: ["scene-history", scriptId] }),
      ]),
  });
}

/** Set/clear the reel's background music track and/or its volume (0-100). */
export function useSetScriptMusic(scriptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      musicUrl?: string | null;
      musicVolume?: number;
      audioMastering?: import("@/production/audio-mastering").AudioMastering;
    }) => apiSend(`/api/scripts/${scriptId}`, "PATCH", vars),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: ["script", scriptId] });
      const prev = qc.getQueryData<ScriptDTO>(["script", scriptId]);
      if (prev) {
        qc.setQueryData<ScriptDTO>(["script", scriptId], {
          ...prev,
          ...(vars.musicUrl !== undefined ? { musicUrl: vars.musicUrl } : {}),
          ...(vars.musicVolume !== undefined
            ? { musicVolume: vars.musicVolume }
            : {}),
          ...(vars.audioMastering !== undefined
            ? { audioMastering: vars.audioMastering }
            : {}),
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["script", scriptId], ctx.prev);
    },
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["script", scriptId] }),
        qc.invalidateQueries({ queryKey: ["scene-history", scriptId] }),
      ]),
  });
}

/** Auto-attach bundled BGM from scene moods (fill if empty, or force regenerate). */
export function useAutoSoundtrack(scriptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars?: { force?: boolean }) =>
      apiPost<{
        result:
          | { attached: true; musicUrl: string; trackId: string }
          | { attached: false; reason: string };
        script: ScriptDTO;
      }>(`/api/scripts/${scriptId}/soundtrack`, vars ?? {}),
    onSuccess: (data) => {
      qc.setQueryData(["script", scriptId], data.script);
    },
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["script", scriptId] }),
        qc.invalidateQueries({ queryKey: ["scene-history", scriptId] }),
      ]),
  });
}

/** Save a single cue with a stale-edit guard. */
export function useEditSfxCue(scriptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SfxCueEditRequest) =>
      apiSend<{ script: ScriptDTO }>(
        `/api/scripts/${scriptId}/sfx`,
        "PATCH",
        body,
      ),
    onSuccess: (data) => qc.setQueryData(["script", scriptId], data.script),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["script", scriptId] }),
        qc.invalidateQueries({ queryKey: ["scene-history", scriptId] }),
      ]),
  });
}

/** Replan only visual direction, preserving scene content and audio. */
export function useReplanMotionDirection(scriptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      ambition?: VisualAmbition;
      newVariation?: boolean;
      adaptiveRecipes?: boolean;
      sequenceDirection?: boolean;
      subjectRegistry?: import("@/video/sequence-direction").Subject[];
      chapterMotifs?: boolean;
      system?: MotionSystem;
    }) =>
      apiPost<{
        result: { changedSceneIds: string[]; protectedSceneCount: number };
        script: ScriptDTO;
      }>(`/api/scripts/${scriptId}/motion`, vars),
    onSuccess: (data) => qc.setQueryData(["script", scriptId], data.script),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["script", scriptId] }),
        qc.invalidateQueries({ queryKey: ["scene-history", scriptId] }),
      ]),
  });
}

/** Update whole-reel Style and/or Energy (live preview). */
export function useSetScriptVisualStyle(scriptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      styleId?: StyleId;
      energy?: EnergyId;
      motionFlow?: import("@/video/motion-flow").MotionFlow | null;
      themeId?: string;
    }) => apiSend(`/api/scripts/${scriptId}`, "PATCH", vars),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: ["script", scriptId] });
      const prev = qc.getQueryData<ScriptDTO>(["script", scriptId]);
      if (prev) {
        qc.setQueryData<ScriptDTO>(["script", scriptId], {
          ...prev,
          ...(vars.styleId !== undefined ? { styleId: vars.styleId } : {}),
          ...(vars.energy !== undefined ? { energy: vars.energy } : {}),
          brandTokens: {
            ...prev.brandTokens,
            ...(vars.themeId !== undefined ? { themeId: vars.themeId } : {}),
            ...(vars.motionFlow !== undefined ? { motionFlow: vars.motionFlow ?? undefined } : {}),
          },
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["script", scriptId], ctx.prev);
    },
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["script", scriptId] }),
        qc.invalidateQueries({ queryKey: ["scene-history", scriptId] }),
      ]),
  });
}

/** Toggle the script-wide default for hiding the top progress bar. */
export function useSetScriptHideProgressBar(scriptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (hideProgressBar: boolean) =>
      apiSend(`/api/scripts/${scriptId}`, "PATCH", { hideProgressBar }),
    onMutate: async (hideProgressBar) => {
      await qc.cancelQueries({ queryKey: ["script", scriptId] });
      const prev = qc.getQueryData<ScriptDTO>(["script", scriptId]);
      if (prev)
        qc.setQueryData<ScriptDTO>(["script", scriptId], {
          ...prev,
          hideProgressBar,
        });
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["script", scriptId], ctx.prev);
    },
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["script", scriptId] }),
        qc.invalidateQueries({ queryKey: ["scene-history", scriptId] }),
      ]),
  });
}

/** Toggle the script-wide default for hiding on-screen scene text. */
export function useSetScriptHideText(scriptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (hideText: boolean) =>
      apiSend(`/api/scripts/${scriptId}`, "PATCH", { hideText }),
    onMutate: async (hideText) => {
      await qc.cancelQueries({ queryKey: ["script", scriptId] });
      const prev = qc.getQueryData<ScriptDTO>(["script", scriptId]);
      if (prev)
        qc.setQueryData<ScriptDTO>(["script", scriptId], { ...prev, hideText });
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["script", scriptId], ctx.prev);
    },
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["script", scriptId] }),
        qc.invalidateQueries({ queryKey: ["scene-history", scriptId] }),
      ]),
  });
}

/** Toggle voice workflow: oneshot (full take) vs per_scene (clip library). */
export function useSetVoiceMode(scriptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (voiceMode: VoiceMode) =>
      apiSend(`/api/scripts/${scriptId}`, "PATCH", { voiceMode }),
    onMutate: async (voiceMode) => {
      await qc.cancelQueries({ queryKey: ["script", scriptId] });
      const prev = qc.getQueryData<ScriptDTO>(["script", scriptId]);
      if (prev)
        qc.setQueryData<ScriptDTO>(["script", scriptId], {
          ...prev,
          voiceMode,
        });
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["script", scriptId], ctx.prev);
    },
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["script", scriptId] }),
        qc.invalidateQueries({ queryKey: ["scene-history", scriptId] }),
      ]),
  });
}

/* Scenes */

export function useAddScene(scriptId: string) {
  const invalidate = useScriptInvalidator(scriptId);
  return useMutation({
    mutationFn: (text: string) =>
      apiPost<{ scene: SceneDTO }>(`/api/scripts/${scriptId}/scenes`, { text }),
    onSuccess: invalidate,
  });
}

export function useUpdateScene(scriptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      id: string;
      text?: string;
      spokenText?: string | null;
      templateId?: string;
      emphasis?: string[];
      visual?: string | null;
      background?: SceneBackground | null;
      mediaPreference?: MediaPreference;
      items?: string[] | null;
      chart?: SceneChartData | null;
      hideText?: boolean | null;
      mood?: string | null;
      musicMood?: string | null;
      selectedVoiceClipId?: string | null;
      locks?: { copy: boolean; assets: boolean; scene: boolean };
      motion?: MotionDirection | null;
    }) =>
      apiSend<{ scene: SceneDTO; take?: VoiceTakeDTO | null }>(
        `/api/scenes/${vars.id}`,
        "PATCH",
        vars,
      ),
    // Optimistic: reflect the edit in the preview instantly, before the server.
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: ["script", scriptId] });
      const prev = qc.getQueryData<ScriptDTO>(["script", scriptId]);
      if (prev) {
        qc.setQueryData<ScriptDTO>(["script", scriptId], {
          ...prev,
          scenes: prev.scenes.map((s) =>
            s.id === vars.id
              ? {
                  ...s,
                  ...(vars.text !== undefined ? { text: vars.text } : {}),
                  ...(vars.spokenText !== undefined
                    ? { spokenText: vars.spokenText }
                    : {}),
                  ...(vars.templateId !== undefined
                    ? { templateId: vars.templateId }
                    : {}),
                  ...(vars.emphasis !== undefined
                    ? { emphasis: vars.emphasis }
                    : {}),
                  ...(vars.visual !== undefined
                    ? { visual: vars.visual ?? undefined }
                    : {}),
                  ...(vars.background !== undefined
                    ? { background: vars.background ?? undefined }
                    : {}),
                  ...(vars.mediaPreference !== undefined
                    ? {
                        mediaPreference: vars.mediaPreference,
                        ...(vars.mediaPreference === "none"
                          ? { background: undefined }
                          : {}),
                      }
                    : {}),
                  ...(vars.items !== undefined
                    ? { items: vars.items ?? undefined }
                    : {}),
                  ...(vars.chart !== undefined
                    ? { chart: vars.chart ?? undefined }
                    : {}),
                  ...(vars.hideText !== undefined
                    ? { hideText: vars.hideText }
                    : {}),
                  ...(vars.mood !== undefined
                    ? { mood: vars.mood ?? undefined }
                    : {}),
                  ...(vars.musicMood !== undefined
                    ? { musicMood: vars.musicMood ?? undefined }
                    : {}),
                  ...(vars.selectedVoiceClipId !== undefined
                    ? { selectedVoiceClipId: vars.selectedVoiceClipId }
                    : {}),
                  ...(vars.locks !== undefined ? { locks: vars.locks } : {}),
                  ...(vars.motion !== undefined
                    ? { motion: vars.motion ?? undefined }
                    : {}),
                }
              : s,
          ),
        });
      }
      return { prev };
    },
    onError: (_e, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["script", scriptId], ctx.prev);
    },
    onSuccess: (data) => {
      if (data.take) {
        const prev = qc.getQueryData<ScriptDTO>(["script", scriptId]);
        if (prev) {
          qc.setQueryData<ScriptDTO>(["script", scriptId], {
            ...prev,
            takes: [
              data.take!,
              ...prev.takes.filter((t) => t.id !== data.take!.id),
            ],
          });
        }
      }
    },
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["script", scriptId] }),
        qc.invalidateQueries({ queryKey: ["scene-history", scriptId] }),
      ]),
  });
}

export function useDeleteScene(scriptId: string) {
  const invalidate = useScriptInvalidator(scriptId);
  return useMutation({
    mutationFn: (id: string) => apiSend(`/api/scenes/${id}`, "DELETE"),
    onSuccess: invalidate,
  });
}

export function useReorderScenes(scriptId: string) {
  const invalidate = useScriptInvalidator(scriptId);
  return useMutation({
    mutationFn: (orderedIds: string[]) =>
      apiSend(`/api/scripts/${scriptId}/scenes`, "PATCH", { orderedIds }),
    onSuccess: invalidate,
  });
}

/* Takes */

export interface VoiceGenerationProgress {
  status: "queued" | "synthesizing" | "stitching" | "done" | "error";
  scene: number;
  sceneCount: number;
  /** 1-based scene index currently being synthesized (VoiceForge can take minutes). */
  workingOn?: number | null;
}

/**
 * Kicks off server-side voice generation (POST returns a jobId immediately),
 * then follows its SSE progress stream until it resolves with the finished
 * take or rejects with the job's error. Pass `onProgress` in the mutation
 * variables to drive a live "scene N/M" indicator in the UI.
 *
 * If the EventSource drops (common on long VoiceForge CPU jobs), we fall back
 * to polling the JSON job endpoint instead of failing immediately.
 */
export function useGenerateTake(scriptId: string) {
  const lifetime = useJobLifetime();
  const invalidate = useScriptInvalidator(scriptId);
  return useMutation({
    mutationFn: ({
      onProgress,
      ...body
    }: {
      placeholder?: boolean;
      providerId?: ProviderId;
      voiceId?: string;
      modelId?: string;
      speed?: number;
      label?: string;
      onProgress?: (progress: VoiceGenerationProgress) => void;
    }) =>
      apiPost<{ jobId: string }>(`/api/scripts/${scriptId}/takes`, body).then(
        ({ jobId }) => waitForVoiceJob(scriptId, jobId, onProgress, lifetime()),
      ),
    onSuccess: invalidate,
  });
}

type VoiceJobPayload = VoiceGenerationProgress & {
  error: string | null;
  take: VoiceTakeDTO | null;
};

function applyVoiceJobPayload(
  data: VoiceJobPayload,
  onProgress?: (progress: VoiceGenerationProgress) => void,
): "done" | "error" | "pending" {
  onProgress?.(data);
  if (data.status === "done" && data.take) return "done";
  if (data.status === "error") return "error";
  return "pending";
}

export function waitForVoiceJob(
  scriptId: string,
  jobId: string,
  onProgress?: (progress: VoiceGenerationProgress) => void,
  signal?: AbortSignal,
): Promise<VoiceTakeDTO> {
  return waitForJob<VoiceJobPayload, VoiceTakeDTO>(
    `/api/scripts/${scriptId}/takes/${jobId}`,
    (data) => {
      const outcome = applyVoiceJobPayload(data, onProgress);
      if (outcome === "error")
        throw new Error(data.error || "Voice generation failed");
      return outcome === "done" ? data.take! : undefined;
    },
    signal,
  );
}

/** One-click factory: auto BGM + SFX, then VO if the script has no take yet. */
export function useProduceReel(scriptId: string) {
  const lifetime = useJobLifetime();
  const invalidate = useScriptInvalidator(scriptId);
  return useMutation({
    mutationFn: async (vars?: {
      providerId?: ProviderId;
      voiceId?: string;
      startVoice?: boolean;
      onProgress?: (progress: VoiceGenerationProgress) => void;
    }) => {
      const res = await apiPost<{
        result: {
          steps: string[];
          musicAttached: boolean;
          sfxAttached: boolean;
          needsVoice: boolean;
          hadVoiceAlready: boolean;
          voiceJobId: string | null;
        };
        script: ScriptDTO;
      }>(`/api/scripts/${scriptId}/produce`, {
        providerId: vars?.providerId,
        voiceId: vars?.voiceId,
        startVoice: vars?.startVoice,
      });

      if (res.result.voiceJobId) {
        vars?.onProgress?.({
          status: "queued",
          scene: 0,
          sceneCount: 0,
        });
        await waitForVoiceJob(
          scriptId,
          res.result.voiceJobId,
          vars?.onProgress,
          lifetime(),
        );
      }
      return res;
    },
    onSuccess: invalidate,
  });
}

export function useEnhanceScript(scriptId: string) {
  const invalidate = useScriptInvalidator(scriptId);
  return useMutation({
    mutationFn: (vars: AIEnhanceRequest) =>
      apiPost<{
        script: ScriptDTO;
        alternatives?: AIScene[];
        changedSceneIds?: string[];
        mediaDecisions?: Array<{
          state: string;
          message: string;
          attemptedProviders: string[];
        }>;
      }>(`/api/scripts/${scriptId}/ai`, vars),
    onSuccess: invalidate,
  });
}

/**
 * Replace ALL scenes of a script in one shot from an external JSON payload.
 * Reuses the snapshot/undo endpoint, which deletes and recreates scenes in order.
 */
export function useImportScenes(scriptId: string) {
  const invalidate = useScriptInvalidator(scriptId);
  return useMutation({
    mutationFn: (
      scenes: {
        id?: string;
        templateId: string | null;
        text: string;
        spokenText?: string | null;
        emphasis: string[];
        visual: string | null;
        background?: SceneBackground | null;
        items?: string[];
        chart?: SceneChartData;
        mood?: string;
        musicMood?: string;
        role?: SceneDTO["role"];
        motion?: MotionDirection;
        direction?: SceneDTO["direction"];
        assetRefs?: string[];
        locks?: SceneDTO["locks"];
        hideText?: boolean | null;
        selectedVoiceClipId?: string | null;
      }[],
    ) =>
      apiPost<{ script: ScriptDTO }>(`/api/scripts/${scriptId}/undo`, {
        scenes,
      }).then((r) => r.script),
    onSuccess: invalidate,
  });
}

export function useUndoScript(scriptId: string) {
  const invalidate = useScriptInvalidator(scriptId);
  return useMutation({
    mutationFn: (
      scenes: {
        id?: string;
        templateId: string | null;
        text: string;
        spokenText?: string | null;
        emphasis: string[];
        visual: string | null;
        background?: SceneBackground | null;
        items?: string[];
        chart?: SceneChartData;
        mood?: string;
        musicMood?: string;
        role?: SceneDTO["role"];
        motion?: MotionDirection;
        direction?: SceneDTO["direction"];
        assetRefs?: string[];
        locks?: SceneDTO["locks"];
        hideText?: boolean | null;
        selectedVoiceClipId?: string | null;
      }[],
    ) =>
      apiPost<{ script: ScriptDTO }>(`/api/scripts/${scriptId}/undo`, {
        scenes,
      }).then((r) => r.script),
    onSuccess: invalidate,
  });
}

export function useDeleteTake(scriptId: string) {
  const invalidate = useScriptInvalidator(scriptId);
  return useMutation({
    mutationFn: (id: string) => apiSend(`/api/takes/${id}`, "DELETE"),
    onSuccess: invalidate,
  });
}

export function useOrganizeProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...data
    }: {
      id: string;
      archived?: boolean;
      series?: string;
      name?: string;
    }) => apiSend(`/api/projects/${id}`, "PATCH", data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });
}
