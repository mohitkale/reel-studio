import type { ProjectDTO } from "@/lib/dto";
import type { SeriesEpisodeSummary } from "@/library/series-episodes";

/** Only a video from the video editor may expose its grouping and archive actions. */
export interface LibraryItem {
  key: string;
  type: "Video" | "Voiceover" | "Series episode";
  name: string;
  edited: string;
  href: string | null;
  completed: boolean;
  hasNarration?: boolean;
  renderLabel?: string;
  downloadUrl?: string | null;
  scenes: number;
  thumbnailUrl?: string | null;
  thumbnailFallbackUrl?: string | null;
  group?: { value: string; label: string };
  episodeNumber?: number;
  project: ProjectDTO | null;
}

const renderLabels: Record<string, string> = {
  queued: "Queued",
  awaiting_approval: "Awaiting approval",
  running: "Rendering",
  canceled: "Export canceled",
  failed: "Export failed",
};

export function libraryItems(
  projects: ProjectDTO[] = [],
  episodes: SeriesEpisodeSummary[] = [],
): LibraryItem[] {
  // Separate stores may contain identical names and even identical IDs.
  const items = new Map<string, LibraryItem>();
  for (const p of projects) {
    const voiceover = p.outputType === "voiceover";
    const key = "video:" + p.id;
    items.set(key, {
      key,
      type: voiceover ? "Voiceover" : "Video",
      name: p.name,
      edited: p.updatedAt ?? p.createdAt,
      href: p.firstScriptId
        ? `/${voiceover ? "voiceovers" : "editor"}/${p.firstScriptId}`
        : null,
      completed: Boolean(p.hasExport),
      downloadUrl: p.latestVideoUrl,
      scenes: p.sceneCount,
      thumbnailUrl: p.thumbnailUrl,
      thumbnailFallbackUrl: p.thumbnailFallbackUrl,
      group: p.series
        ? { value: "group:" + p.series, label: "Group · " + p.series }
        : undefined,
      project: p,
    });
  }
  for (const ep of episodes) {
    const key = "episode:" + ep.id;
    items.set(key, {
      key,
      type: "Series episode",
      name: ep.name,
      edited: ep.updatedAt,
      href: "/series/" + ep.id,
      completed: Boolean(ep.latestVideoUrl),
      hasNarration: ep.hasNarration,
      renderLabel: renderLabels[ep.renderState ?? ""],
      downloadUrl: ep.latestVideoUrl,
      scenes: ep.scenes,
      thumbnailUrl: ep.coverUrl ?? ep.latestThumbnailUrl,
      thumbnailFallbackUrl: ep.coverUrl ? ep.latestThumbnailUrl : undefined,
      group: ep.show
        ? {
            value: "channel:" + ep.show.id,
            label: ["Channel", ep.show.name, ep.show.brand]
              .filter(Boolean)
              .join(" · "),
          }
        : ep.outline?.number
          ? { value: "series:" + ep.outline.id, label: "Series · " + ep.outline.name }
          : undefined,
      episodeNumber: ep.show?.number ?? (ep.outline?.number || undefined),
      project: null,
    });
  }
  return [...items.values()].sort(
    (a, b) =>
      Date.parse(b.edited) - Date.parse(a.edited) || a.key.localeCompare(b.key),
  );
}

export function filterLibrary(
  items: LibraryItem[],
  search: string,
  status: string,
  group: string,
) {
  const query = search.trim().toLocaleLowerCase();
  return items.filter(
    (item) =>
      Boolean(item.project?.archivedAt) === (status === "archived") &&
      (status !== "ready" || item.hasNarration || item.project?.status === "ready") &&
      (status !== "draft" || (!item.completed && !item.renderLabel)) &&
      (status !== "completed" || item.completed) &&
      (!group || item.group?.value === group) &&
      (item.name.toLocaleLowerCase().includes(query) ||
        item.group?.label.toLocaleLowerCase().includes(query)),
  );
}
