import type { SeriesEpisode, CastMember } from "./schema";
export function displayCast(c: CastMember, episode: SeriesEpisode) {
  const bundle =
    c.rig && episode.characters?.find((b) => b.id === c.rig!.character);
  return {
    name: c.name,
    style: c.style,
    ...(c.color ? { color: c.color } : {}),
    ...(c.appearance ? { appearance: c.appearance } : {}),
    ...(bundle && c.rig
      ? {
          puppet: {
            parts: c.rig.parts,
            layers: bundle.layers.map((l) => ({ id: l.id, png: l.png })),
          },
        }
      : {}),
  };
}
