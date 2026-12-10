import type { SeriesEpisode } from "./schema";
import { draftSceneTiming } from "./preview";
import { transitionInto } from "./transitions";

const manual = [
  "Check the intended age and whether a learner can follow each cue.",
  "Confirm rights and attribution for every original character and supplied asset.",
  "Review the full episode with sound and with captions before sharing.",
];
const personal =
  /\b(?:tell (?:me|us)|send (?:me|us)|enter|share|type) your (?:full )?(?:name|address|school|phone number|email|age)\b/i;
const engagement =
  /\b(?:like and subscribe|smash (?:that|the) like|subscribe now|follow for more|comment below)\b/i;
export function reviewChildEpisode(episode: SeriesEpisode) {
  const findings: {
    scene: string;
    rule: string;
    path: string;
    suggestion: string;
  }[] = [];
  for (const [i, s] of episode.scenes.entries()) {
    const path = "/scenes/" + i;
    const flag = (rule: string, field: string, suggestion: string) =>
      findings.push({ scene: s.id, rule, path: path + field, suggestion });
    const timing = draftSceneTiming(s);
    const trans = transitionInto(s);
    if (
      (i > 0 && timing.dur < 1.5) ||
      trans?.type === "whip" ||
      trans?.type === "zoom-through"
    )
      flag(
        "abrupt-cut",
        "/compose/transition",
        "Use a fixed cut or a gentle fade and hold the shot at least 1.5 seconds.",
      );
    const strings = s.lines.map((l) => l.text);
    const bursts: number[] = [];
    for (const [j, e] of (s.compose?.elements ?? []).entries()) {
      const at = "/compose/elements/" + j;
      if ("text" in e && typeof e.text === "string") strings.push(e.text);
      if (
        "size" in e &&
        typeof e.size === "number" &&
        "text" in e &&
        e.size < 36
      )
        flag(
          "small-text",
          at + "/size",
          "Increase this text to at least 36 stage pixels and inspect a phone frame.",
        );
      if (
        "color" in e &&
        typeof e.color === "string" &&
        ((s.compose?.set.type === "paper" &&
          /^#(?:fff(?:fff)?|f[0-9a-f]f[0-9a-f]f[0-9a-f])$/i.test(e.color)) ||
          (s.compose?.set.type === "dark" &&
            e.color.toLowerCase() === "#000000"))
      )
        flag(
          "low-contrast",
          at + "/color",
          "Choose a foreground with readable contrast against the set.",
        );
      if ("pulse" in e && e.pulse !== undefined) {
        const cues = Array.isArray(e.pulse) ? e.pulse : [e.pulse];
        for (const c of cues) {
          const sec =
            typeof c === "number"
              ? c
              : (c.t ??
                (c.line !== undefined
                  ? ((c.at === "end"
                      ? timing.lines[c.line]?.end
                      : timing.lines[c.line]?.start) ?? 0) + (c.offset ?? 0)
                  : undefined));
          if (sec !== undefined) bursts.push(sec);
        }
      }
      if (e.type === "learning") {
        const second = timing.lines[1];
        if (!second)
          flag(
            "narrated-cue",
            "/lines",
            "Add the spoken answer after the response hold.",
          );
        const a = e.revealAt;
        const when =
          typeof a === "number"
            ? a
            : (a.t ??
              (a.line !== undefined
                ? (timing.lines[a.line]?.start ?? 0) + (a.offset ?? 0)
                : 0));
        const opening = s.lines[0]?.text.toLowerCase() ?? "";
        const answer = e.answer
          .trim()
          .replace(/[.!?]$/, "")
          .toLowerCase();
        if (
          (second && when < second.start - 0.02) ||
          (answer.length > 3 && opening.includes(answer))
        )
          flag(
            "answer-spoiler",
            at + "/revealAt",
            "Keep the answer off screen and out of the question until the answer line.",
          );
        if ((s.dialogueHolds?.find((h) => h.line === 0)?.seconds ?? 0) < 1)
          flag(
            "response-hold",
            "/dialogueHolds",
            "Leave at least one second for a response.",
          );
      }
    }
    bursts.sort((a, b) => a - b);
    if (bursts.some((n, j) => j >= 3 && n - bursts[j - 3]! < 1))
      flag(
        "rapid-pulses",
        "/compose/elements",
        "Remove repeated pulses or spread them to at most three per second.",
      );
    if (!s.lines.length)
      flag(
        "narrated-cue",
        "/lines",
        "Describe the visual cue in a spoken line.",
      );
    for (const [j, t] of strings.entries()) {
      const at =
        j < s.lines.length ? "/lines/" + j + "/text" : "/compose/elements";
      if (personal.test(t))
        flag(
          "personal-details",
          at,
          "Remove the request for a child's personal details.",
        );
      if (engagement.test(t))
        flag("engagement", at, "Use an on-topic question with time to think.");
      if (/https?:\/\/|\bwww\./i.test(t))
        flag("external-link", at, "Keep the activity inside the episode.");
    }
    for (const id of new Set(s.lines.map((l) => l.who).filter(Boolean))) {
      const member = episode.cast?.find((c) => c.id === id);
      const character = episode.characters?.find(
        (c) => c.id === member?.rig?.character,
      );
      if (!character?.rights.attribution.trim() || !character.rights.license)
        flag(
          "character-provenance",
          "/lines",
          "Attach a character bundle with its artist and license for " +
            id +
            ".",
        );
    }
  }
  return { profile: "preschool", ok: findings.length === 0, findings, manual };
}
