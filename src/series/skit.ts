import type { SeriesAspect } from "./aspect";
import type { SkitPair } from "./skit-pairs";

export const sampleDialogue =
  "Bob: I built an app to keep me off my phone.\nAna: Is it working?\n\nBob: I opened it forty times today.\n\nAna: Forty times?\nBob: I keep checking if it's working.";
export const defaultSkit = {
  script: sampleDialogue,
  set: "coffee-shop",
  item: "phone",
  holder: "a",
  left: "af_heart",
  right: "am_michael",
  pause: 0.8,
  shot: "reaction",
  pose: "auto",
};
export type SkitOptions = typeof defaultSkit & { pair?: SkitPair };

export function parseDialogue(
  text: string,
  cast?: { id: string; name: string }[],
) {
  const names: string[] = [];
  const groups = text
    .trim()
    .split(/\r?\n\s*\n/)
    .map((block, i) => {
      const lines = block.split(/\r?\n/).map((line, j) => {
        const match = /^\s*([^:]{1,24}):\s*(.+)$/.exec(line);
        if (
          !match ||
          !match[1].trim() ||
          !match[2].trim() ||
          match[2].trim().length > 400
        )
          throw Error(
            "Scene " +
              (i + 1) +
              ", line " +
              (j + 1) +
              " needs Name: dialogue (up to 400 characters).",
          );
        const name = match[1].trim();
        let index = names.findIndex(
          (n) => n.toLowerCase() === name.toLowerCase(),
        );
        if (index < 0) {
          index = names.push(name) - 1;
          if (index > 1)
            throw Error(
              "Use two speakers here. For a larger cast use the Series editor.",
            );
        }
        return { speaker: index ? "b" : "a", text: match[2].trim() };
      });
      if (lines.length > 13)
        throw Error(
          "Split scene " +
            (i + 1) +
            " with a blank line after at most 13 turns.",
        );
      return lines;
    });
  if (names.length !== 2) throw Error("Give both characters a line.");
  if (!cast) return { names, groups };
  const ids = names.map(
    (n) => cast.find((c) => c.name.toLowerCase() === n.toLowerCase())?.id,
  );
  if (ids.some((id) => !id) || ids[0] === ids[1])
    throw Error(
      "Use the saved cast names: " + cast.map((c) => c.name).join(", "),
    );
  return {
    names,
    groups: groups.map((lines) =>
      lines.map((l) => ({
        ...l,
        speaker: ids[l.speaker === "a" ? 0 : 1]!,
      })),
    ),
  };
}

/** Change speaker labels only. Keep the creator's words, whitespace and scene breaks. */
export function withPair(options: SkitOptions, pair?: SkitPair): SkitOptions {
  if (!pair) return { ...options, pair };
  let script = options.script;
  try {
    const { names } = parseDialogue(script);
    const original = options.pair?.cast.map((c) => c.name) ?? names;
    if (
      !names.every((n) =>
        pair.cast.some((c) => c.name.toLowerCase() === n.toLowerCase()),
      )
    )
      script = script.replace(
        /^([ \t]*)([^:\r\n]{1,24})(?=:)/gm,
        (label, indent: string, name: string) => {
          const index = original.findIndex(
            (n) => n.toLowerCase() === name.trim().toLowerCase(),
          );
          return index < 0 ? label : indent + pair.cast[index].name;
        },
      );
  } catch {
    // A work in progress may have only one speaker. Never overwrite it with a sample.
  }
  return {
    ...options,
    pair,
    script,
    left: pair.cast[0].voiceId,
    right: pair.cast[1].voiceId,
  };
}
// The director orders a two-speaker shot by first appearance and a solo by cast order.
export function keepSides(speakers: string[], left: string) {
  return new Set(speakers).size === 2 && speakers[0] !== left
    ? { continuity: { reverse: true } }
    : {};
}
export function skitBoard(
  title: string,
  format: SeriesAspect,
  options: SkitOptions,
) {
  const { names, groups } = parseDialogue(options.script, options.pair?.cast);
  const cast =
    options.pair?.cast.map((actor, i) => ({
      ...actor,
      voiceId: i ? options.right : options.left,
    })) ??
    names.map((name, i) => ({
      id: i ? "b" : "a",
      name,
      voiceId: i ? options.right : options.left,
      color: i ? "#ffb34d" : "#22d3ee",
    }));
  const owner = cast[options.holder === "a" ? 0 : 1].id;
  const pack = {
    id: "stickman-skit",
    version: 1,
    acting: "directed",
    profile: { set: options.set },
    cast,
    continuity: {
      props: options.item ? [{ owner, item: options.item }] : [],
      relationships: [],
    },
  };
  const scenes = groups.map((lines, i) => {
    const [first, ...additionalLines] = lines,
      last = i === groups.length - 1;
    return {
      type: i ? "statement" : "hook",
      headline: title.slice(0, 60),
      narration: first.text,
      staging: {
        key: "scene-" + (i + 1),
        speaker: first.speaker,
        additionalLines,
        ...keepSides(
          lines.map((l) => l.speaker),
          cast[0].id,
        ),
        ...(last
          ? {
              acting: {
                beat: "payoff",
                hold: options.pause,
                ...(options.pose === "auto" ? {} : { pose: options.pose }),
              },
              direction: { beat: "reveal", shot: options.shot },
            }
          : {}),
      },
    };
  });
  return { version: 1, title, format, pack, scenes };
}
