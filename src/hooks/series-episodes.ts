"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api-client";
import type {
  SeriesCheck,
  SeriesEpisodeDetail,
  SeriesEpisodeSummary,
  SeriesExample,
  SeriesRenderView,
} from "@/library/series-episodes";

export type SeriesQuality = "preview" | "draft" | "standard" | "high";

export function useSeriesEpisodes() {
  return useQuery({
    queryKey: ["series-episodes"],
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
    mutationFn: (body: { episode?: unknown; name?: string }) =>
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

export function useRenderSeriesEpisode(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (quality: SeriesQuality) =>
      apiPost<{ render: SeriesRenderView }>(
        `/api/series-episodes/${id}/renders`,
        { quality },
      ).then((r) => r.render),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: ["series-episode", id] }),
  });
}

export function useCancelSeriesRender(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (jobId: string) =>
      apiPost(`/api/production-jobs/${jobId}/cancel`, {}),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: ["series-episode", id] }),
  });
}
