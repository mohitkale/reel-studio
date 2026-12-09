import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { checkSeriesEpisode } from "@/library/series-episodes";
import {
  SERIES_FORMS,
  buildFromForm,
  findSeriesForm,
  parseSheet,
  sheetTemplate,
} from "./forms";

/** A built scene, loosely: the tests read a few fields. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- test-only reads of built JSON
type Loose = any;

const example = (id: string) =>
  JSON.parse(
    readFileSync(
      path.join(process.cwd(), "examples", "series", `${id}.json`),
      "utf8",
    ),
  ) as Record<string, unknown>;

const build = (id: string, row: Record<string, string>, aspect?: "16:9") => {
  const form = findSeriesForm(id)!;
  return buildFromForm(form, row, example(form.example), aspect);
};

describe("format forms (M9.1, M9.2)", () => {
  it("builds every form's sample row into a valid episode", () => {
    for (const form of SERIES_FORMS) {
      const { rows } = parseSheet(sheetTemplate(form));
      expect(rows).toHaveLength(1);
      const built = buildFromForm(form, rows[0]!, example(form.example));
      expect(built.issues, form.id).toEqual([]);
      const check = checkSeriesEpisode(built.episode);
      expect(check.issues, form.id).toEqual([]);
      expect(check.ok).toBe(true);
    }
  });

  it("makes a quiz with every variant, a running score and the comment last", () => {
    const { episode, issues } = build("quiz", {
      title: "Mixed quiz",
      q1: "Which planet has the shortest day?",
      q1_options: "Mercury | Earth | Jupiter",
      q1_answer: "jupiter",
      q1_fact: "Under ten hours",
      q2: "Honey never goes off",
      q2_type: "tf",
      q2_answer: "True",
      q3: "Guess the film",
      q3_type: "emoji",
      q3_emoji: "🦁👑",
      q3_options: "The Lion King | Madagascar",
      q3_answer: "The Lion King",
      q4: "Which would you give up?",
      q4_type: "wyr",
      q4_options: "your phone | films",
    });
    expect(issues).toEqual([]);
    const scenes = (episode as { scenes: Array<Record<string, Loose>> }).scenes;
    expect(scenes.map((s) => s.compose.elements[0].variant)).toEqual([
      undefined,
      "tf",
      "emoji",
      "wyr",
    ]);
    expect(scenes[0]!.lines.map((l: { text: string }) => l.text)).toEqual([
      "Question one. Which planet has the shortest day?",
      "You have five seconds.",
      "It is Jupiter. Under ten hours.",
    ]);
    expect(scenes[0]!.compose.elements[0]).toMatchObject({
      answer: 2,
      score: { n: 1, of: 4 },
    });
    expect(scenes[1]!.compose.elements[0].answer).toBe(0);
    expect(scenes[3]!.compose.elements[0].comment).toBe("Comment your score");
    expect(checkSeriesEpisode(episode).ok).toBe(true);
  });

  it("says which column is wrong", () => {
    expect(
      build("quiz", {
        title: "T",
        q1: "Q",
        q1_options: "A | B",
        q1_answer: "C",
      }).issues,
    ).toEqual([
      {
        column: "q1_answer",
        message: "The answer must be one of the options (A, B)",
      },
    ]);
    expect(build("countdown", { title: "T", item1: "A" }).issues).toEqual([
      { column: "item2", message: "Number 2 is required" },
    ]);
    expect(
      build("chat", { title: "T", messages: "Hello there" }).issues.map(
        (i) => i.column,
      ),
    ).toEqual(["messages", "messages"]);
  });

  it("counts down from the highest number, filling the ladder", () => {
    const { episode } = build(
      "countdown",
      {
        title: "Top 3",
        item1: "Falcon",
        item2: "Cheetah",
        item3: "Pronghorn",
        why3: "Fast for minutes",
      },
      "16:9",
    );
    const e = episode as {
      episode: { aspect: string; mark: string };
      scenes: Array<Record<string, Loose>>;
    };
    expect(e.episode).toMatchObject({ aspect: "16:9", mark: "Top 3" });
    expect(e.scenes.map((s) => s.compose.elements[0].n)).toEqual([3, 2, 1]);
    expect(e.scenes[2]!.compose.elements[0].past).toEqual([
      "Pronghorn",
      "Cheetah",
    ]);
    expect(e.scenes[2]!.lines[0].text).toBe("And number one. Falcon.");
    expect(e.scenes[0]!.lines[0].text).toBe("Number three. Pronghorn.");
  });

  it("splits a chat into scenes, gives each person a voice and twists the end", () => {
    const { episode, issues } = build("chat", {
      title: "Cake",
      messages:
        "Mia: Where is it?\nSam: What?\nMia: The cake.\nSam: Oh.\nMia: Sam!\nSam: Turn around.",
      twist: "SURPRISE!",
    });
    expect(issues).toEqual([]);
    const e = episode as {
      cast: Array<{ id: string; voice: { voiceId: string } }>;
      episode: { noCaps: string[] };
      scenes: Array<Record<string, Loose>>;
    };
    expect(e.cast.map((c) => c.id)).toEqual(["mia", "sam"]);
    expect(new Set(e.cast.map((c) => c.voice.voiceId)).size).toBe(2);
    expect(e.scenes.map((s) => s.lines.length)).toEqual([4, 2]);
    expect(e.episode.noCaps).toEqual(["s01", "s02"]);
    expect(e.scenes[1]!.compose.elements[0].twist).toEqual({
      at: { line: 1 },
      text: "SURPRISE!",
    });
    expect(checkSeriesEpisode(episode).ok).toBe(true);
  });

  it("reads CSV and TSV with quoted cells", () => {
    const csv = parseSheet(
      'Title,Q1,Q1 Options\r\n"A, B","Say ""hi""","x | y"\n\n,,\nT2,Q,"multi\nline"\n',
    );
    expect(csv.columns).toEqual(["title", "q1", "q1_options"]);
    expect(csv.rows).toEqual([
      { title: "A, B", q1: 'Say "hi"', q1_options: "x | y" },
      { title: "T2", q1: "Q", q1_options: "multi\nline" },
    ]);
    expect(parseSheet("fact\tsource\nA\tB").rows).toEqual([
      { fact: "A", source: "B" },
    ]);
  });
});
