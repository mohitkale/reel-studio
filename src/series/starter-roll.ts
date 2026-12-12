import { z } from "zod";
import type { starterBoard } from "./channel-starters";
import { applyRoll, type RollDraft } from "./b-roll";

/** Match locally before the episode exists. A step sequence keeps its opening
 * and closing cards free of ingredient or tutorial shots. */
export function starterDraft(
  board: ReturnType<typeof starterBoard>,
): RollDraft {
  const byStep = board.scenes.some((s) => s.staging.key.startsWith("step-"));
  return {
    episode: { aspect: board.format },
    authoring: {
      lockedScenes: byStep ? [board.scenes[0].staging.key, "close"] : [],
    },
    scenes: board.scenes.map(({ staging, narration }, i) => ({
      id: "s" + String(i + 1).padStart(2, "0"),
      slug: staging.key,
      format: "compose",
      compose: staging.compose,
      lines: [{ text: narration }],
    })),
  };
}

const composition = z.looseObject({ elements: z.array(z.unknown()) });
const savedStarter = z.looseObject({
  scenes: z.array(
    z.looseObject({
      id: z.string(),
      slug: z.string(),
      format: z.string(),
      compose: composition,
    }),
  ),
  authoring: z.looseObject({
    source: z.looseObject({
      scenes: z.array(
        z.looseObject({
          staging: z.looseObject({ key: z.string(), compose: composition }),
        }),
      ),
    }),
  }),
});
const markers = z.array(z.object({ key: z.string(), src: z.string() }));

/** Store the same background in the compact source so recompiling keeps it. */
export function addStarterRoll(
  raw: unknown,
  files: ReadonlyMap<number, string>,
) {
  const draft = savedStarter.parse(raw);
  const placed = applyRoll(draft, files);
  const added = Array.from(files, ([i, src]) => {
    const target = placed.scenes[i];
    const source = draft.authoring.source.scenes[i].staging;
    if (source.key !== target.slug)
      throw Error("Review the updated scene order.");
    source.compose.elements.unshift(target.compose.elements[0]);
    return { key: target.slug, src };
  });
  return { ...placed, authoring: { ...draft.authoring, starterMedia: added } };
}

export function hasStarterRoll(draft: RollDraft) {
  const meta = draft.authoring;
  return (
    !!meta &&
    typeof meta === "object" &&
    "starterMedia" in meta &&
    !!markers.safeParse(meta.starterMedia).data?.length
  );
}

/** Remove only matched backgrounds. Later text edits and other media survive. */
export function undoStarterRoll<T extends RollDraft>(draft: T): T {
  if (!hasStarterRoll(draft)) return draft;
  const out = structuredClone(draft);
  if (
    !out.authoring ||
    typeof out.authoring !== "object" ||
    !("starterMedia" in out.authoring)
  )
    return draft;
  const meta = out.authoring;
  function remove(compose: unknown, src: string) {
    if (
      !compose ||
      typeof compose !== "object" ||
      !("elements" in compose) ||
      !Array.isArray(compose.elements)
    )
      return;
    const first = compose.elements[0];
    if (first?.type === "media" && first.src === src) compose.elements.shift();
  }
  for (const { key, src } of markers.parse(meta.starterMedia)) {
    remove(out.scenes.find((s) => s.slug === key)?.compose, src);
    if (
      "source" in meta &&
      meta.source &&
      typeof meta.source === "object" &&
      "scenes" in meta.source &&
      Array.isArray(meta.source.scenes)
    )
      remove(
        meta.source.scenes.find((s) => s?.staging?.key === key)?.staging
          ?.compose,
        src,
      );
  }
  Reflect.deleteProperty(meta, "starterMedia");
  return out;
}
