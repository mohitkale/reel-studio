import { z } from "zod";
const visual = z.looseObject({ elements: z.array(z.unknown()) });
const medium = z.looseObject({
  type: z.literal("media"),
  src: z
    .string()
    .regex(
      /^media\/(?:[\w-]+\/)*[\w .-]+\.(?:png|jpg|jpeg|gif|webp|mp4|webm)$/i,
    ),
});
export function sceneAssets(compose: unknown) {
  const data = visual.safeParse(compose).data;
  return (
    data?.elements.flatMap((element, index) => {
      const file = medium.safeParse(element).data;
      return file ? [{ file, index }] : [];
    }) ?? []
  );
}
export function episodeFiles(scenes: { compose?: unknown }[]) {
  return [
    ...new Set(
      scenes.flatMap((s) => sceneAssets(s.compose).map((m) => m.file.src)),
    ),
  ];
}
const backdrop = z.looseObject({ type: z.string() });
export function sceneSet(compose: unknown) {
  const set = backdrop.safeParse(visual.safeParse(compose).data?.set).data;
  if (!set) return;
  const copy = { ...set };
  delete copy.then;
  return copy;
}
export function reuseSet(compose: unknown, source: unknown) {
  const target = visual.parse(compose),
    set = sceneSet(source);
  if (!set) throw Error("Choose a scene with a set.");
  const then = backdrop.safeParse(target.set).data?.then;
  return { ...target, set: then ? { ...set, then } : set };
}
export const placements = {
  Center: { x: 360, y: 160, w: 1200, h: 675 },
  "Top left": { x: 180, y: 100, w: 640, h: 360 },
  "Top right": { x: 1100, y: 100, w: 640, h: 360 },
  "Above cast": { x: 620, y: 60, w: 680, h: 300 },
};
export function placeFile(compose: unknown, src: string) {
  const data = visual.parse(compose);
  const file = medium.parse({
    src,
    type: "media",
    ...placements.Center,
    fit: "contain",
  });
  return { ...data, elements: [...data.elements, file] };
}
export function reviseFile(
  compose: unknown,
  index: number,
  patch: Record<string, unknown>,
) {
  const data = visual.parse(compose);
  const file = medium.parse(data.elements[index]);
  return {
    ...data,
    elements: data.elements.map((e, i) =>
      i === index ? { ...file, ...patch } : e,
    ),
  };
}
