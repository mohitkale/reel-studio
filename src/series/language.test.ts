import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  seriesLanguageVersion,
  seriesScreenTexts,
  seriesSpokenLines,
  seriesTranslationPrompt,
  seriesVoiceFor,
  seriesVoiceSpeaks,
  wordCuesToLineCues,
} from "./language";
import { checkSeriesEpisode } from "@/library/series-episodes";

const example = (id: string): unknown =>
  JSON.parse(
    readFileSync(path.join("examples", "series", `${id}.json`), "utf8"),
  );

describe("series language versions (M9.5)", () => {
  it("lists the spoken lines and the words on screen, not ids or files", () => {
    const ep = example("topn-demo");
    const lines = seriesSpokenLines(ep);
    expect(lines.length).toBeGreaterThan(3);
    expect(lines[0]).toMatchObject({ path: "scenes.0.lines.0", scene: "s01" });
    const screen = seriesScreenTexts(ep);
    expect(screen[0]!.path).toBe("episode.mark");
    expect(screen.map((s) => s.text)).toContain("Pronghorn");
    for (const s of screen) {
      expect(s.path).not.toMatch(/\.(lines|icon|type|recipe|id|slug)(\.|$)/);
      expect(s.text).toMatch(/\p{L}{2}/u);
    }
  });

  it("moves word cues to their lines, later for words further in", () => {
    const ep = {
      scenes: [
        {
          id: "s01",
          lines: [{ text: "One two three four five six." }],
          compose: {
            elements: [
              { in: { line: 0, word: "four" } },
              { in: { line: 0, word: "One", offset: -0.2 } },
              { out: { line: 0 } },
            ],
          },
          sfx: [{ line: 0, word: "six", type: "pop" }],
        },
      ],
    };
    expect(wordCuesToLineCues(ep)).toBe(3);
    const els = ep.scenes[0]!.compose.elements as Array<
      Record<string, unknown>
    >;
    expect(els[0]!.in).toEqual({ line: 0, offset: 1.15 });
    expect(els[1]!.in).toEqual({ line: 0, offset: -0.2 });
    expect(els[2]!.out).toEqual({ line: 0 });
    expect(ep.scenes[0]!.sfx[0]).toEqual({
      line: 0,
      type: "pop",
      offset: 1.92,
    });
  });

  it("makes a valid translated copy with the language's voice", () => {
    const ep = example("topn-demo");
    const n = seriesSpokenLines(ep).length;
    const { episode, voiceId, cues } = seriesLanguageVersion(ep, {
      language: "es",
      lines: Array.from({ length: n }, (_, i) => `Línea número ${i + 1}.`),
      screen: { "episode.mark": "Demo · Los tres más rápidos" },
    });
    expect(voiceId).toBe("ef_dora");
    expect(cues).toBeGreaterThanOrEqual(0);
    const check = checkSeriesEpisode(episode);
    expect(check.issues).toEqual([]);
    expect(seriesSpokenLines(episode)[0]!.text).toBe("Línea número 1.");
    expect((episode as { language: string }).language).toBe("es");
    expect(JSON.stringify(episode)).not.toMatch(/"word":/);
    expect(check.warnings.map((w) => w.path)).toContain("voice.voiceId");
    // the source is untouched
    expect(seriesSpokenLines(ep)[0]!.text).not.toBe("Línea número 1.");
    expect(() =>
      seriesLanguageVersion(ep, { language: "es", lines: ["one"] }),
    ).toThrow(/Give \d+ translated lines/);
    expect(() =>
      seriesLanguageVersion(ep, {
        language: "es",
        lines: Array(n).fill("x x"),
        screen: { "scenes.0.id": "s99" },
      }),
    ).toThrow(/not a word on screen/);
  });

  it("picks voices by language and says which the series voice speaks", () => {
    expect(seriesVoiceFor("Spanish")).toBe("ef_dora");
    expect(seriesVoiceFor("pt")).toBe("pf_dora");
    expect(seriesVoiceFor("fr-CA")).toBe("ff_siwis");
    expect(seriesVoiceFor("Klingon")).toBeUndefined();
    expect(seriesVoiceSpeaks("af_heart")).toBe(true);
    expect(seriesVoiceSpeaks("bm_george")).toBe(true);
    expect(seriesVoiceSpeaks("ef_dora")).toBe(false);
  });

  it("asks a chat assistant for JSON it can read back", () => {
    const prompt = seriesTranslationPrompt(example("quiz-demo"), "French");
    expect(prompt).toMatch(/into French/);
    const body = JSON.parse(prompt.slice(prompt.indexOf("\n\n") + 2)) as {
      lines: string[];
      screen: Record<string, string>;
    };
    expect(body.lines.length).toBe(
      seriesSpokenLines(example("quiz-demo")).length,
    );
    expect(Object.keys(body.screen)).toContain("episode.mark");
  });
});
