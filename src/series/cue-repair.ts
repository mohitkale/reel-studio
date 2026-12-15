/** Expand a repeated cue to a unique phrase, keeping its original start. */
export function uniqueCue(text: string, word: string) {
  const start = text.indexOf(word);
  if (!word || start < 0 || text.indexOf(word, start + word.length) < 0) return;
  const suffix = text.slice(start + word.length);
  for (const match of suffix.matchAll(/\s*\S+/gu)) {
    const phrase = word + suffix.slice(0, match.index + match[0].length);
    if (!text.includes(phrase, start + 1)) return phrase;
  }
}

/** Only change the draft anchor at the reported path. Keep authoring metadata intact. */
export function repairCue<T>(draft: T, path: string) {
  if (!/^scenes\.\d+\.(compose|sfx)\.[\w.]+\.word$/.test(path)) return;
  const keys = path.split(".");
  function read(obj: unknown, parts: string[]): unknown {
    for (const key of parts) {
      if (!obj || typeof obj !== "object" || !Object.hasOwn(obj, key)) return;
      obj = (obj as Record<string, unknown>)[key];
    }
    return obj;
  }
  const anchor = read(draft, keys.slice(0, -1));
  if (
    !anchor ||
    typeof anchor !== "object" ||
    !("line" in anchor) ||
    typeof anchor.line !== "number" ||
    !("word" in anchor) ||
    typeof anchor.word !== "string"
  )
    return;
  const line = read(draft, [
    "scenes",
    keys[1]!,
    "lines",
    String(anchor.line),
    "text",
  ]);
  if (typeof line !== "string") return;
  const phrase = uniqueCue(line, anchor.word);
  if (!phrase) return;
  return {
    phrase,
    apply: () => {
      const fixed = structuredClone(draft);
      (read(fixed, keys.slice(0, -1)) as { word: string }).word = phrase;
      return fixed;
    },
  };
}
