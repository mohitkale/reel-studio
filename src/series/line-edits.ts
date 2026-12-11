/** Line indices are a wire format. Change them together in a single editor operation. */
type Scene = Record<string, unknown> & {
  id: string;
  lines?: { text: string; say?: string }[];
};
type Draft = { scenes: Scene[]; score?: Record<string, unknown> };
function object(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
function cues(
  scene: Scene,
  visit: (item: Record<string, unknown>, camera: boolean) => void,
) {
  function walk(value: unknown, camera: boolean) {
    if (Array.isArray(value)) return value.forEach((v) => walk(v, camera));
    if (!object(value)) return;
    visit(value, camera);
    for (const child of Object.values(value)) walk(child, camera);
  }
  for (const key of ["compose", "sfx", "dialogueHolds", "direction"])
    walk(scene[key], key === "direction");
}

export function missingCueWords(scene: Scene) {
  const missing = new Map<number, Set<string>>();
  cues(scene, (cue, camera) => {
    if (typeof cue.line !== "number" || typeof cue.word !== "string") return;
    const line = scene.lines?.[cue.line];
    if (!line) return;
    const text = (camera ? line.say : undefined) ?? line.text;
    if (typeof text !== "string" || text.includes(cue.word)) return;
    const words = missing.get(cue.line) ?? new Set<string>();
    words.add(cue.word);
    missing.set(cue.line, words);
  });
  return missing;
}

/** Moving a line follows its identity. Removing the target of a cue needs an explicit retime. */
export function editLineOrder<T extends Draft>(
  draft: T,
  index: number,
  from: number,
  to: number | null,
): T {
  const original = draft.scenes[index];
  if (!original?.lines?.[from] || (to !== null && !original.lines[to]))
    throw Error("Select an existing line.");
  const scene = structuredClone(original);
  const lines = scene.lines!;
  const order = lines.map((_, i) => i);
  order.splice(from, 1);
  if (to !== null) order.splice(to, 0, from);
  scene.lines = order.map((i) => lines[i]!);
  function remap(cue: Record<string, unknown>) {
    for (const key of ["line", "toLine", "answerLine"]) {
      const i = cue[key];
      if (typeof i !== "number" || !lines[i]) continue;
      const next = order.indexOf(i);
      if (next < 0)
        throw Error(
          "Line " +
            i +
            " has a timed cue. Move or remove that cue before deleting the line.",
        );
      if (
        next === 0 &&
        (key === "answerLine" || ("title" in cue && "text" in cue))
      )
        throw Error("Keep the question before the steps in a worked example.");
      cue[key] = next;
    }
  }
  cues(scene, remap);
  const result = {
    ...draft,
    scenes: draft.scenes.map((s, i) => (i === index ? scene : s)),
  };
  if (Array.isArray(draft.score?.moments)) {
    const moments = structuredClone(draft.score.moments);
    for (const moment of moments) {
      if (!object(moment) || moment.scene !== scene.id) continue;
      remap(moment);
      if (
        typeof moment.line === "number" &&
        typeof moment.toLine === "number" &&
        moment.line > moment.toLine
      )
        throw Error(
          "This change would reverse a music cue. Adjust the music first.",
        );
    }
    result.score = { ...draft.score, moments };
  }
  return result;
}
