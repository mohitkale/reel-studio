import headphones from "../../examples/storyboards/explainer.json";
import coffee from "../../examples/storyboards/how-to.json";

export const firstSamples = [headphones, coffee];
export function firstSample(
  index: number,
  opening: string,
  voiceCached: boolean,
) {
  const original = firstSamples[index];
  const line = opening.trim();
  if (!original || !line || line.length > 60)
    throw Error("Enter an opening line of 1 to 60 characters.");
  return {
    ...original,
    title: line,
    scenes: original.scenes.map((scene, i) =>
      i === 0 ? { ...scene, headline: line, narration: line } : scene,
    ),
    ...(!voiceCached ? { voice: { enabled: false } } : {}),
  };
}
