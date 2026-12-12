import { hashSeed } from "@/video/variety";
import type { SeriesAspect } from "./aspect";
import { scriptBoard, splitScript } from "./script";
import type { SeasonManifest } from "./season";
import { defaultSkit, keepSides, skitBoard } from "./skit";
import { startShow } from "./skit-show";

export const seasonSamples = {
  script: `# See the sky
Find a clear patch of sky.

Look for the first star.
---
# Sketch the sky
Draw three stars you can see.

Join them into your own constellation.`,
  skit: `# The deadline
Jo: I finally stopped procrastinating.
Ren: When?

Jo: I'll tell you tomorrow.
---
# Tomorrow
Ren: You said you'd tell me today.
Jo: Yes.

Ren: So?
Jo: Let's put it on the calendar.`,
};
export type SeasonKind = keyof typeof seasonSamples;

// The first skit fixes the cast order. A different speaker can open the sequel.
function useOriginalCast(
  board: ReturnType<typeof skitBoard>,
  first: ReturnType<typeof startShow>,
) {
  const cast = first.pack.cast;
  const [a, b] = board.pack.cast.map((actor) =>
    cast.find((c) => c.name.toLowerCase() === actor.name.toLowerCase()),
  );
  if (!a || !b)
    throw Error(
      "Use the original speakers " +
        cast.map((c) => c.name).join(" and ") +
        ".",
    );
  if (a.id === cast[0].id) return { ...board, pack: first.pack };
  const remap = (id: string) => (id === "a" ? a.id : b.id);
  const scenes = board.scenes.map((scene) => {
    const { speaker, additionalLines, ...rest } = scene.staging;
    delete rest.continuity;
    const lines = additionalLines.map((l) => ({
      ...l,
      speaker: remap(l.speaker),
    }));
    return {
      ...scene,
      staging: {
        ...rest,
        speaker: remap(speaker),
        additionalLines: lines,
        ...keepSides(
          [remap(speaker), ...lines.map((l) => l.speaker)],
          cast[0].id,
        ),
      },
    };
  });
  return { ...board, pack: first.pack, scenes };
}

/** Assemble editable storyboards locally. The season service validates and links them. */
export function textSeason(
  name: string,
  kind: SeasonKind,
  aspect: SeriesAspect,
  text: string,
): SeasonManifest {
  const show = name.trim();
  if (!show || show.length > 48 || /[\\/\r\n]/.test(show))
    throw Error("Use a season name of 1 to 48 characters without slashes.");
  const blocks = text.replace(/\r\n?/g, "\n").split(/^[ \t]*---[ \t]*$/m);
  if (blocks.length > 50)
    throw Error("Split the season into batches of up to 50 episodes.");

  let first: ReturnType<typeof startShow> | undefined;
  const episodes = blocks.map((block, i) => {
    try {
      const body = block.trim();
      const header = /^#[ \t]+(.+)/.exec(body);
      const title = header ? header[1].trim() : show + " · " + (i + 1);
      const script = body.slice(header?.[0].length ?? 0).trim();
      if (!script) throw Error("Add the script or remove the extra separator.");
      if (!title || title.length > 80)
        throw Error("Use a title of 1 to 80 characters.");
      const key = "episode-" + (i + 1);
      if (kind === "script")
        return {
          key,
          after: [],
          storyboard: scriptBoard(title, aspect, splitScript(script)),
        };
      const board = skitBoard(title, aspect, {
        ...defaultSkit,
        item: "",
        script,
      });
      first ??= startShow(board, show);
      return {
        key,
        after: [],
        ...(i ? { sequelOf: "episode-" + i } : {}),
        storyboard: i ? useOriginalCast(board, first) : first,
      };
    } catch (error) {
      throw Error("Episode " + (i + 1) + " · " + (error as Error).message);
    }
  });
  return {
    version: 1,
    id: "season-" + hashSeed(show).toString(36),
    concurrency: 1,
    maxSeconds: 3600,
    episodes,
  };
}
