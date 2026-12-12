import { placeFile, reviseFile } from "./scene-assets";
import { isSeriesAspect, stagePlacement } from "./aspect";

export type RollDraft = {
  audience?: unknown;
  authoring?: unknown;
  episode?: unknown;
  scenes: {
    id: string;
    slug: string;
    format: string;
    compose?: unknown;
    mediaSlot?: unknown;
    lines?: { text: string }[];
  }[];
};

const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

const tokens = (text: string) =>
  text
    .normalize("NFC")
    .toLowerCase()
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

export function rollTargets(draft: RollDraft) {
  const locked =
    object(draft.authoring) && Array.isArray(draft.authoring.lockedScenes)
      ? draft.authoring.lockedScenes
      : [];
  return draft.scenes.flatMap((scene, index) => {
    if (
      draft.audience === "preschool" ||
      scene.format !== "compose" ||
      scene.mediaSlot ||
      locked.includes(scene.slug) ||
      !object(scene.compose)
    )
      return [];
    const { elements } = scene.compose;
    if (
      !Array.isArray(elements) ||
      elements.length >= 40 ||
      elements.some(
        (e) =>
          !object(e) ||
          e.type === "learning" ||
          e.type === "lesson-board" ||
          e.recipe === "worked-board" ||
          e.type === "media" ||
          e.clip ||
          e.photo,
      )
    )
      return [];
    const narration = Array.isArray(scene.lines)
      ? scene.lines.map((l) => l?.text).join(" ")
      : "";
    const headings = elements
      .flatMap((e) => [e.title, e.text, e.kicker])
      .filter((v) => typeof v === "string")
      .join(" ");
    const label = (narration || headings || scene.slug).slice(0, 72);
    return [
      {
        index,
        id: scene.id,
        label,
        words: new Set(tokens([scene.slug, headings, narration].join(" "))),
      },
    ];
  });
}

export type RollTarget = ReturnType<typeof rollTargets>[number];
export type RollMatch = { scene: number | null; reason: string };
const ignore = new Set([
  "the",
  "and",
  "for",
  "with",
  "this",
  "that",
  "img",
  "dsc",
  "mov",
  "clip",
  "video",
  "image",
  "photo",
  "roll",
  "scene",
]);

/** Reserve explicit scene names first, then stronger word matches, then unused scenes in order. */
export function matchRoll(
  targets: RollTarget[],
  names: string[],
  byName = true,
): RollMatch[] {
  const result: RollMatch[] = names.map(() => ({
    scene: null,
    reason: "No scene left",
  }));
  const available = new Set(targets.map((t) => t.index));
  const assign = (file: number, scene: number, reason: string) => {
    result[file] = { scene, reason };
    available.delete(scene);
  };
  const scores: { file: number; scene: number; words: string[] }[] = [];
  const remaining: number[] = [];
  names.forEach((name, file) => {
    const stem = name.replace(/\.[^.]*$/, "");
    const id =
      byName &&
      /(?:^|[\s._-])(s\d{2}|scene[\s._-]?\d{1,2})(?=$|[\s._-])/i
        .exec(stem)?.[1]
        .toLowerCase();
    if (id) {
      const named = targets.find((t) =>
        /^s\d/.test(id)
          ? t.id === id
          : t.index + 1 === Number(id.replace(/\D/g, "")),
      );
      if (named && available.has(named.index))
        assign(file, named.index, "Scene number");
      else result[file].reason = "Named scene unavailable";
      return;
    }
    remaining.push(file);
    if (!byName) return;
    const words = [...new Set(tokens(stem))].filter(
      (w) => w.length >= 2 && !ignore.has(w) && !/^\d+$/.test(w),
    );
    for (const target of targets) {
      const common = words.filter((w) => target.words.has(w));
      if (common.length)
        scores.push({ file, scene: target.index, words: common });
    }
  });
  scores.sort((a, b) => b.words.length - a.words.length);
  for (const { file, scene, words } of scores)
    if (result[file].scene === null && available.has(scene))
      assign(file, scene, words.slice(0, 3).join(" · "));
  const unused = available.values();
  for (const file of remaining) {
    if (result[file].scene !== null) continue;
    const next = unused.next();
    if (next.done) break;
    assign(file, next.value, "File order");
  }
  return result;
}

/** Taking another file's scene swaps the two placements. */
export function moveRoll(
  matches: RollMatch[],
  file: number,
  scene: number | null,
) {
  return matches.map((m, i) => {
    if (i === file)
      return { scene, reason: scene === null ? "Skipped" : "Manual" };
    if (scene !== null && m.scene === scene)
      return { scene: matches[file].scene, reason: "Reassigned" };
    return m;
  });
}

export function applyRoll<T extends RollDraft>(
  draft: T,
  files: ReadonlyMap<number, string>,
): T {
  const allowed = new Set(rollTargets(draft).map((t) => t.index));
  for (const index of files.keys())
    if (!allowed.has(index))
      throw Error("The scenes changed. Check your matches again.");
  const aspect =
    object(draft.episode) && isSeriesAspect(draft.episode.aspect)
      ? draft.episode.aspect
      : "16:9";
  const scenes = draft.scenes.map((scene, index) => {
    const src = files.get(index);
    if (src === undefined) return scene;
    const placed = placeFile(scene.compose, src);
    // Fill the visible stage once. Covering the whole 16:9 stage first would
    // crop a vertical clip twice on a phone. Allow a little camera drift.
    const skit = placed.elements.some(
      (e) =>
        object(e) && (e.type === "skit" || e.recipe === "skit-with-diagram"),
    );
    const native =
      !skit && placed.elements.some((e) => object(e) && e.type === "recipe");
    const [left, right] =
      aspect === "16:9"
        ? [0, 1920]
        : stagePlacement(aspect, native ? "native" : "window", { skit }).view;
    const x = Math.max(0, Math.floor(left) - 16);
    // A subdued world layer follows the camera behind the cast and recipe text,
    // including native portrait and square scenes. Keep every existing cue.
    const last = placed.elements.length - 1;
    const next = reviseFile(placed, last, {
      x,
      y: 0,
      w: Math.min(1920, Math.ceil(right) + 16) - x,
      h: 1080,
      fit: "cover",
      frame: "none",
      layer: "world",
      in: 0,
      enter: "fade",
      moves: [{ at: 0, opacity: 0.36, dur: 0.05 }],
    });
    return {
      ...scene,
      compose: {
        ...next,
        elements: [next.elements[last], ...next.elements.slice(0, last)],
      },
    };
  });
  return { ...draft, scenes };
}
