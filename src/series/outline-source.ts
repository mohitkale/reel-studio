import type { SeriesEpisode } from "./schema";
import type { SeriesEpisodeSummary } from "@/library/series-episodes";

export function outlinePosition(mark: string) {
  const code = /\bS(\d+)\s*·?\s*E(\d+)\b/i.exec(mark);
  if (!code) return;
  return { season: Number(code[1]), number: Number(code[2]) };
}

export function outlineShow(ep: SeriesEpisode) {
  const position = outlinePosition(ep.episode.mark);
  const name = ep.channel?.profile.name ??
    ep.episode.mark.split(/\s*·|\s+S\d+\s*E\d+/i)[0]!.trim();
  return {
    id: ep.channel?.profile.id ?? ep.series + ":" + name.toLowerCase(),
    name: name || ep.series,
    season: position?.season ?? 1,
    number: ep.channel?.continuation.number ?? position?.number ?? 0,
  };
}

export function outlineShows(rows: SeriesEpisodeSummary[]) {
  const shows = new Map<string, { name: string; episodes: SeriesEpisodeSummary[] }>();
  for (const row of rows) {
    if (!row.valid) continue;
    const show = row.outline;
    const id = show?.number ? show.id : "other";
    const group = shows.get(id) ?? {
      name: show?.number ? show.name : "Other saved episodes", episodes: [] as SeriesEpisodeSummary[],
    };
    group.episodes.push(row);
    shows.set(id, group);
  }
  return [...shows].map(([id, group]) => ({
    id, name: group.name,
    episodes: group.episodes.sort((a, b) =>
      (b.outline?.season ?? 0) - (a.outline?.season ?? 0) ||
      (b.outline?.number ?? 0) - (a.outline?.number ?? 0) ||
      b.updatedAt.localeCompare(a.updatedAt)),
  })).sort((a, b) => Number(a.id === "other") - Number(b.id === "other") ||
    b.episodes[0]!.updatedAt.localeCompare(a.episodes[0]!.updatedAt));
}

/** Keep numbering tied to the show even if the creator borrows an older style. */
export function scriptSources(rows: SeriesEpisodeSummary[], id: string) {
  const group = outlineShows(rows).find((g) =>
    g.id !== "other" && g.episodes.some((row) => row.id === id),
  );
  if (!group) return [];
  const latest = group.episodes[0]!.outline!;
  return group.episodes.flatMap((row) =>
    row.script && row.outline?.season === latest.season
      ? [{
          ...row.script, id: row.id, label: row.name,
          name: latest.name, season: latest.season, number: latest.number + 1,
        }]
      : [],
  );
}

export function outlinePreview(ep: SeriesEpisode) {
  const last = (prefix: string) => ep.scenes.filter((s) => s.slug.startsWith(prefix))
    .flatMap((s) => s.lines.map((l) => l.text));
  const question = ep.channel?.continuation.questions.join(" ") ||
    [...last("call"), ...last("cliff")].reverse().find((s) => s.includes("?")) ||
    last("cliff").join(" ");
  return {
    mark: ep.episode.mark,
    voice: ep.voice.voiceId + " · " + ep.voice.speed + "×",
    cast: ep.cast?.map((c) => c.name + " · " + (c.voice?.voiceId ?? ep.voice.voiceId)).join(", "),
    style: (ep.episode.aspect ?? "16:9") + " · " + (ep.episode.captions?.style ?? "line") + " captions",
    counters: ep.episode.hud.map((h) => h.label + " " + (h.keys.at(-1)?.[1] ?? 0)).join(", "),
    end: ep.scenes.some((s) => s.format === "end"),
    question,
  };
}
