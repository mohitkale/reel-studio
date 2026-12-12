type Json = Record<string, unknown>;
const object = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);
export function read(root: unknown, keys: string[]) {
  return keys.reduce<unknown>(
    (item, key) =>
      Array.isArray(item)
        ? item[Number(key)]
        : object(item)
          ? item[key]
          : undefined,
    root,
  );
}

// Paths come from geoReview. Copy only the edited branch so undo keeps
// sharing the other scenes, audio and potentially large data tables.
export function patch(
  root: unknown,
  [key, ...rest]: string[],
  value: unknown,
): unknown {
  if (key === undefined) return value;
  if (Array.isArray(root))
    return root.map((item, i) =>
      String(i) === key ? patch(item, rest, value) : item,
    );
  if (!object(root))
    throw new Error("Open the parent field to repair its structure first.");
  return { ...root, [key]: patch(root[key], rest, value) };
}

// A saved storyboard can be recompiled later. Match by stable scene key,
// since a creator can reorder or lock expanded scenes independently.
function sourcePath(source: Json, keys: string[], slug: unknown) {
  const board = source.version === 1 && object(source.pack);
  if (keys[0] === "evidence") return board ? ["pack", ...keys] : keys;
  if (!Array.isArray(source.scenes) || !slug) return;
  const index = source.scenes.findIndex(
    (s, i) =>
      (read(s, ["staging", "key"]) ??
        s?.slug ??
        "s" + String(i + 1).padStart(2, "0")) === slug,
  );
  if (index < 0) return;
  const base = ["scenes", String(index)];
  if (!board) return [...base, ...keys.slice(2)];
  base.push("staging");
  const direct =
    keys.slice(2, 6).join("/") === "compose/elements/0/map" &&
    object(read(source, [...base, "map"]));
  return [...base, ...keys.slice(direct ? 5 : 2)];
}

export function mirrorField(next: Json, keys: string[], value: unknown) {
  const source = read(next, ["authoring", "source"]);
  if (!object(source) || !Array.isArray(source.scenes)) return next;
  const target = sourcePath(
    source,
    keys,
    read(next, ["scenes", keys[1], "slug"]),
  );
  if (!target) return next;
  const parent = read(source, target.slice(0, -1));
  if (!object(parent) && !Array.isArray(parent)) return next;
  return patch(next, ["authoring", "source", ...target], value);
}

/** Mirror known map fields by scene key, leaving mixed manual compositions
 * and producer-only episode settings as authored. */
export function syncGeoScene<T extends Json & { scenes: Json[] }>(
  draft: T,
  index: number,
  scene: Json,
): T {
  let next: Json = {
    ...draft,
    scenes: draft.scenes.map((s, i) => (i === index ? scene : s)),
  };
  const elements = read(scene, ["compose", "elements"]);
  if (!Array.isArray(elements)) return next as T;
  const base = ["scenes", String(index)];
  let geo = false;
  elements.forEach((el, k) => {
    if (!object(el)) return;
    const kind = el.recipe ?? el.type;
    const field =
      kind === "geo-map" || kind === "vector-map"
        ? "map"
        : kind === "dated-history" || kind === "historical-panel"
          ? "history"
          : null;
    if (!field || !object(el[field])) return;
    geo = true;
    const keys = [...base, "compose", "elements", String(k), field];
    if (read(draft, keys) === el[field]) return;
    next = mirrorField(next, keys, el[field]) as Json;
  });
  if (
    geo &&
    Array.isArray(scene.lines) &&
    scene.lines.length === 1 &&
    scene.lines !== draft.scenes[index]?.lines
  ) {
    const source = read(next, ["authoring", "source"]);
    if (object(source) && source.version === 1) {
      const path = sourcePath(source, [...base, "narration"], scene.slug);
      if (path)
        next = patch(
          next,
          ["authoring", "source", ...path.slice(0, 2), "narration"],
          scene.lines[0].text,
        ) as Json;
    } else if (object(source))
      next = mirrorField(next, [...base, "lines"], scene.lines) as Json;
  }
  return next as T;
}
