"use client";

import { useMemo } from "react";
import { DirectorList } from "@/components/director-list";
import { Button } from "@/components/ui/button";
import { episodeSchema } from "@/series/schema";
import { directExpanded, seriesShotList } from "@/series/visual-director";

type Draft = Record<string, unknown> & { scenes: Record<string, unknown>[] };

export function EpisodeDirector({ draft, onChange, onSelect }: {
  draft: Draft;
  onChange: (draft: Draft) => void;
  onSelect: (id: string) => void;
}) {
  const episode = useMemo(() => episodeSchema.safeParse(draft).data, [draft]);
  if (!episode || episode.promo || episode.audience === "preschool" ||
      episode.world?.reduced || episode.cafe?.reduced) return null;
  const active = episode.scenes.some(s => s.director);
  // Compact projects are directed by the compiler, which knows their locks,
  // cue ownership, omitted scenes and original camera choices.
  const next = draft.authoring ? undefined : directExpanded(episode);
  if (!active && !next?.some(s => s.director)) return null;
  const apply = (clear: boolean) => {
    const scenes = draft.scenes.map((scene, i) => {
      const { director: _prior, ...original } = scene;
      const updated = next?.[i];
      return !clear && updated?.director
        ? { ...original, director: updated.director } : original;
    });
    onChange({ ...draft, scenes });
  };
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {next && (
        <>
          <Button type="button" size="sm" variant="outline" onClick={() => apply(false)}>
            {active ? "Refresh direction" : "Auto-direct episode"}
          </Button>
          {active && <Button type="button" size="sm" variant="ghost" onClick={() => apply(true)}>Remove direction</Button>}
          <span className="text-muted-foreground text-xs">
            {active ? "Refresh after changing the script or order." : "Plan camera moves, framing and sound around the script."}
          </span>
        </>
      )}
      {!next && <span className="text-muted-foreground text-xs">
        Change the full plan in Compact storyboard JSON → Motion flow.
      </span>}
      {active && <DirectorList rows={seriesShotList(episode.scenes)} onSelect={onSelect} />}
    </div>
  );
}
