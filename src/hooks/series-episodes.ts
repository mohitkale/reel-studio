"use client";
import { useClientWork } from "./client-work";
import { inCampaign } from "@/lib/client-work";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { cinematicUpload } from "@/series/cinematic-track";

import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api-client";
import type {
  SeriesCheck,
  SeriesEpisodeDetail,
  SeriesEpisodeSummary,
  SeriesExample,
  SeriesRenderView,
} from "@/library/series-episodes";
import type { SeriesFormatView } from "@/library/series-formats";
import type { SeriesAspect } from "@/series/aspect";
import type { SeriesPlatform } from "@/series/platforms";
import type { CastMember } from "@/series/schema";

export type SeriesQuality = "check" | "preview" | "draft" | "standard" | "high";
export type {
  SeriesPlanResult,
  SeriesPlanView,
} from "@/library/series-planner";
import type {
  SeriesPlanResult,
  SeriesPlanView,
} from "@/library/series-planner";

export function useSeriesReadiness(id: string) {
  return useMutation({
    mutationFn: () =>
      apiGet<import("@/library/series-readiness").SeriesReadiness>(
        `/api/series-episodes/${id}/renders?readiness=true`,
      ),
  });
}

export function useSeriesEpisodes(scoped = true) {
  const work = useClientWork();
  return useQuery({
    select: (result) =>
      scoped
        ? {
            ...result,
            episodes: result.episodes.filter((row) =>
              inCampaign(work, "episode:" + row.id),
            ),
          }
        : result,
    queryKey: ["series-episodes"],
    refetchOnMount: "always",
    refetchInterval: (query) =>
      query.state.data?.episodes.some((episode) =>
        ["queued", "running", "awaiting_approval"].includes(episode.renderState ?? ""),
      ) ? 2000 : false,
    queryFn: () =>
      apiGet<{ episodes: SeriesEpisodeSummary[]; examples: SeriesExample[] }>(
        "/api/series-episodes",
      ),
  });
}

/** One episode; polls every 2 s while one of its renders is queued or running. */
export function useSeriesEpisode(id: string) {
  return useQuery({
    queryKey: ["series-episode", id],
    enabled: Boolean(id),
    queryFn: () =>
      apiGet<{ episode: SeriesEpisodeDetail }>(
        `/api/series-episodes/${id}`,
      ).then((r) => r.episode),
    refetchInterval: (query) =>
      query.state.data?.renders.some((r) =>
        ["queued", "running"].includes(r.state),
      )
        ? 2000
        : false,
  });
}

function useEpisodeCache() {
  const qc = useQueryClient();
  return (episode?: SeriesEpisodeDetail) => {
    if (episode) qc.setQueryData(["series-episode", episode.id], episode);
    void qc.invalidateQueries({ queryKey: ["series-episodes"] });
  };
}

export function useCreateSeriesEpisode() {
  const update = useEpisodeCache();
  return useMutation({
    mutationFn: (body: {
      episode?: unknown;
      example?: string;
      name?: string;
    }) =>
      apiPost<{ episode: SeriesEpisodeDetail }>(
        "/api/series-episodes",
        body,
      ).then((r) => r.episode),
    onSuccess: (episode) => update(episode),
  });
}

export function useSaveSeriesEpisode(id: string) {
  const update = useEpisodeCache();
  return useMutation({
    mutationFn: (body: {
      episode?: unknown;
      name?: string;
      revision?: string;
    }) =>
      apiPut<{ episode: SeriesEpisodeDetail }>(
        `/api/series-episodes/${id}`,
        body,
      ).then((r) => r.episode),
    onSuccess: (episode) => update(episode),
  });
}

export function useDeleteSeriesEpisode() {
  const update = useEpisodeCache();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/api/series-episodes/${id}`),
    onSuccess: () => update(),
  });
}

export function useCheckSeriesEpisode() {
  return useMutation({
    mutationFn: (episode: unknown) =>
      apiPost<Omit<SeriesCheck, "episode">>("/api/series-episodes/check", {
        episode,
      }),
  });
}

export function useSeriesCover(id: string) {
  const update = useEpisodeCache();
  return useMutation({
    mutationFn: async (file: File | null) => {
      if (!file)
        return apiDelete<{ episode: SeriesEpisodeDetail }>(
          `/api/series-episodes/${id}/cover`,
        ).then((r) => r.episode);
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/series-episodes/${id}/cover`, {
        method: "POST",
        body: form,
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        episode?: SeriesEpisodeDetail;
      };
      if (!res.ok || !json.episode)
        throw new Error(json.error || `HTTP ${res.status}`);
      return json.episode;
    },
    onSuccess: (episode) => update(episode),
  });
}

/** Upload an image or clip to the episode's media/ folder; resolves to its `src`. */
export function useAddSeriesMedia(id: string) {
  return useMutation({
    mutationFn: (file: File) => uploadSeriesMedia(id, file),
  });
}

export function uploadSeriesMedia(id: string, file: File) {
  return upload(
    id,
    file,
    z.object({
      src: z.string(),
      url: z.string(),
      kind: z.enum(["image", "video"]),
    }),
  );
}

export function uploadSeriesTrack(id: string, file: File) {
  return upload(id, file, cinematicUpload);
}

async function upload<T>(id: string, file: File, schema: z.ZodType<T>) {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`/api/series-episodes/${id}/media`, {
    method: "POST",
    body: form,
  });
  const json = z
    .object({
      error: z.string().optional(),
      media: schema.optional(),
    })
    .parse(await res.json().catch(() => ({})));
  if (!res.ok || !json.media)
    throw new Error(json.error || `HTTP ${res.status}`);
  return json.media;
}

export function useRenderSeriesEpisode(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      quality: SeriesQuality;
      outro?: import("@/series/outro").SeriesOutro;
      aspect?: SeriesAspect;
      platform?: SeriesPlatform;
    }) =>
      apiPost<{ render: SeriesRenderView }>(
        `/api/series-episodes/${id}/renders`,
        input,
      ).then((r) => r.render),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["series-episode", id] }),
        qc.invalidateQueries({ queryKey: ["series-episodes"] }),
      ]),
  });
}

export function useDeleteSeriesRender(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (jobId: string) =>
      apiDelete(`/api/series-episodes/${id}/renders/${jobId}`),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["series-episode", id] }),
        qc.invalidateQueries({ queryKey: ["series-episodes"] }),
      ]),
  });
}

export function useCancelSeriesRender(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (jobId: string) =>
      apiPost(`/api/production-jobs/${jobId}/cancel`, {}),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["series-episode", id] }),
        qc.invalidateQueries({ queryKey: ["series-episodes"] }),
      ]),
  });
}

/** The outline plan of an episode that has one. */
export function useSeriesPlan(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ["series-plan", id],
    enabled: Boolean(id) && enabled,
    queryFn: () =>
      apiGet<{ plan: SeriesPlanView; scriptPrompt: string }>(
        `/api/series-episodes/${id}/plan`,
      ),
  });
}

export type {
  SeriesStartInput,
  SeriesStartResult,
} from "@/library/series-start";
import type {
  SeriesStartInput,
  SeriesStartResult,
} from "@/library/series-start";

export type {
  SeriesBatchInput,
  SeriesBatchResult,
} from "@/library/series-batch";
import type {
  SeriesBatchInput,
  SeriesBatchResult,
} from "@/library/series-batch";

/** Batch from a sheet (M9.2): check the rows, or make one episode (and render) per row. */
export function useSeriesBatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SeriesBatchInput) =>
      apiPost<SeriesBatchResult>("/api/series-episodes/batch", body),
    onSuccess: (r) => {
      if (r.created)
        void qc.invalidateQueries({ queryKey: ["series-episodes"] });
    },
  });
}

/** One box to start (M9.1): build from a form, plan from a topic, or start an example. */
export function useStartSeriesEpisode() {
  const update = useEpisodeCache();
  return useMutation({
    mutationFn: (body: SeriesStartInput) =>
      apiPost<SeriesStartResult>("/api/series-episodes/start", body),
    onSuccess: (r) => update(r.episode),
  });
}

export function useStartSeriesPlan() {
  const update = useEpisodeCache();
  return useMutation({
    mutationFn: (body: { outline: string; continuity?: import("@/series/outline-source").Continuity; pace?: import("@/series/reel-pace").ReelPace; seconds?: number; from?: string; name?: string }) =>
      apiPost<{
        episode: SeriesEpisodeDetail;
        plan: SeriesPlanView;
        prompt: string;
      }>("/api/series-episodes/plan", body),
    onSuccess: (r) => update(r.episode),
  });
}

/** Apply a writer's reply: the script (no sceneId) or one scene's visuals. */
export function useApplySeriesPlan(id: string) {
  const update = useEpisodeCache();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { reply: string; sceneId?: string } | { finishVisuals: true } | { plainScript: string }) =>
      "finishVisuals" in body || "plainScript" in body
        ? apiPost<SeriesPlanResult>(`/api/series-episodes/${id}/plan`, body)
        : body.sceneId
        ? apiPost<SeriesPlanResult>(
            `/api/series-episodes/${id}/plan/${body.sceneId}`,
            { reply: body.reply },
          )
        : apiPost<SeriesPlanResult>(`/api/series-episodes/${id}/plan`, {
            script: body.reply,
          }),
    onSuccess: (r) => {
      if (r.episode) update(r.episode);
      void qc.invalidateQueries({ queryKey: ["series-plan", id] });
    },
  });
}

export async function fetchSeriesScenePrompt(id: string, sceneId: string) {
  return (
    await apiGet<{ prompt: string }>(
      `/api/series-episodes/${id}/plan/${sceneId}`,
    )
  ).prompt;
}

/** The series formats: what the series engine makes, with examples and thumbnails. */
/** The cast library: characters saved once for every episode (M7.7). */
export function useSeriesCast() {
  return useQuery({
    queryKey: ["series-cast"],
    queryFn: () =>
      apiGet<{ cast: CastMember[] }>("/api/series-cast").then((r) => r.cast),
  });
}

/** Save a character to the cast library (replaces the one with its id). */
export function useSaveSeriesCastMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (member: unknown) =>
      apiPost<{ member: CastMember }>("/api/series-cast", member),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["series-cast"] }),
  });
}

export function useSeriesFormats(params = "") {
  return useQuery({
    queryKey: ["series-formats", params],
    staleTime: 5 * 60_000,
    queryFn: () =>
      apiGet<{ formats: Array<SeriesFormatView & { reasons?: string[] }> }>(
        "/api/series-formats" + (params ? "?" + params : ""),
      ).then((r) => r.formats),
  });
}

export type { SeriesLayoutView } from "@/library/series-layout";
import type { SeriesLayoutView } from "@/library/series-layout";

/** Auto-fix layout (M8.1): the text check on a draft, its fixes as a diff; saves only with apply. */
export function useFixSeriesLayout(id: string) {
  const qc = useQueryClient();
  return useMutation({
    /** review: the review (M8.5) instead: also empty and still frames, text over captions, and frames. */
    mutationFn: ({
      review,
      ...input
    }: {
      episode?: unknown;
      scenes?: string[];
      apply?: boolean;
      review?: boolean;
    }) =>
      review
        ? apiPost<{ review: SeriesLayoutView }>(
            `/api/series-episodes/${id}/review`,
            input,
          ).then((r) => r.review)
        : apiPost<{ layout: SeriesLayoutView }>(
            `/api/series-episodes/${id}/layout`,
            input,
          ).then((r) => r.layout),
    onSuccess: (r) => {
      if (r.applied)
        void qc.invalidateQueries({ queryKey: ["series-episode", id] });
    },
  });
}

/** Put a brand kit on the episode (null takes it off), on the editor's draft; saves it (M9.3). */
export function useSeriesBrand(id: string) {
  const update = useEpisodeCache();
  return useMutation({
    mutationFn: (body: { kitId: string | null; episode?: unknown }) =>
      apiPost<SeriesEpisodeDetail>(`/api/series-episodes/${id}/brand`, body),
    onSuccess: (episode) => update(episode),
  });
}

/** Encode a finished render for a platform, with its thumbnails (M9.4). */
export function useExportSeriesRender(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { jobId: string; platform: SeriesPlatform }) =>
      apiPost<{ export: { name: string; videoUrl: string } }>(
        `/api/series-episodes/${id}/renders/${input.jobId}/export`,
        { platform: input.platform },
      ),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: ["series-episode", id] }),
  });
}

/** What to translate for a language version, and the chat prompt (M9.5). */
export function useSeriesLanguageSource(id: string, language: string) {
  return useQuery({
    queryKey: ["series-language", id, language],
    enabled: Boolean(id && language),
    queryFn: () =>
      apiGet<{
        voiceId: string | null;
        lines: Array<{
          path: string;
          scene: string;
          text: string;
          say?: string;
        }>;
        screen: Array<{ path: string; text: string }>;
        prompt: string;
      }>(
        `/api/series-episodes/${id}/language?language=${encodeURIComponent(language)}`,
      ),
  });
}

/** Make a translated copy as a new episode (M9.5). */
export function useSeriesLanguageVersion(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      language: string;
      lines: string[];
      screen?: Record<string, string>;
      voiceId?: string;
    }) =>
      apiPost<{ episode: SeriesEpisodeDetail; cues: number }>(
        `/api/series-episodes/${id}/language`,
        body,
      ),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: ["series-episodes"] }),
  });
}

import type {
  SeriesReviseInput,
  SeriesReviseResult,
} from "@/library/series-revise";

/** Revise an episode in place (M10.3): a prompt, a check or a saved patch. */
export function useSeriesRevise(id: string) {
  const update = useEpisodeCache();
  return useMutation({
    mutationFn: (body: SeriesReviseInput) =>
      apiPost<SeriesReviseResult>(`/api/series-episodes/${id}/revise`, body),
    onSuccess: (r) => {
      if (r.mode === "revised" && r.episode) update(r.episode);
    },
  });
}
