import type { SeriesAspect } from "./aspect";
import { keepSides } from "./skit";
export const lessonDefaults = {
  kind: "count",
  count: 2,
  more: true,
  shape: "star",
  color: "gold",
  hold: 4,
  opening: "Let's play together.",
  question: "Should we build a bridge or take the path?",
  first: "Build a bridge",
  second: "Take the path",
  ending: "Pip and Moss built a bridge together.",
  alternative: "They walked together along the path.",
  selected: 0,
};
export function lessonBoard(
  title: string,
  format: SeriesAspect,
  v: typeof lessonDefaults,
) {
  const object = { shape: v.shape, color: v.color };
  const plural = v.shape === "leaf" ? "leaves" : v.shape + "s";
  const choices = [
    { label: v.first, ending: v.ending },
    { label: v.second, ending: v.alternative },
  ];
  if (v.hold < 1 || v.hold > 10)
    throw Error("Leave between 1 and 10 seconds for a response.");
  if (
    v.kind === "choice" &&
    v.first.trim().toLowerCase() === v.second.trim().toLowerCase()
  )
    throw Error("Offer two different choices.");
  const id =
    v.kind === "count"
      ? "count-and-find"
      : v.kind === "choice"
        ? "animal-friendship"
        : "shapes-and-colours";
  const activity = (key: string, narration: string, activity: object) => ({
    type: "statement",
    headline: title.slice(0, 60),
    narration,
    staging: {
      key,
      activity,
      speaker: "pip",
      ...keepSides(["pip", "moss"], "moss"),
    },
  });
  const count = (n: number) => ({ kind: "count", count: n, object });
  const other = {
    shape: v.shape === "circle" ? "square" : "circle",
    color: v.color === "blue" ? "red" : "blue",
  };
  const scenes = [
    {
      type: "hook",
      headline: title.slice(0, 60),
      narration: v.opening,
      staging: { key: "welcome", speaker: "moss" },
    },
  ];
  const tasks =
    v.kind === "choice"
      ? [
          activity("choose", v.question, {
            kind: "choice",
            choices,
            selected: v.selected,
          }),
        ]
      : v.kind === "shapes"
        ? [
            activity(
              "find",
              "Can you find the " + v.shape + "? What colour is it?",
              {
                kind: "shapes",
                objects: v.selected ? [other, object] : [object, other],
                answer: v.selected,
              },
            ),
          ]
        : [
            activity(
              "count",
              "How many " + v.color + " " + plural + " can you see?",
              count(v.count),
            ),
          ];
  if (v.kind === "count" && v.more) {
    if (v.count >= 8)
      throw Error("Start with seven or fewer objects to add one more.");
    tasks.push(
      activity(
        "more",
        "One more! How many " + plural + " are there now?",
        count(v.count + 1),
      ),
    );
  }
  return {
    version: 1,
    title,
    format,
    pack: {
      id,
      version: 1,
      motion: "reduced",
      continuity: { props: [], relationships: [] },
      childPacing: { answerHold: v.hold, readingHold: 1.5, largeObjects: true },
    },
    scenes: [...scenes, ...tasks],
  };
}
