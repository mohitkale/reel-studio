import { directDialogue } from "./acting";
import type { ComposeSpec } from "./compose/schema";
import { quickVisual } from "./reel-pace";
import { sceneSchema, type CastMember, type SeriesEpisode } from "./schema";
import { parseDialogue } from "./skit";
import { createSkitEdit } from "./skit-edit";
import { looks } from "./stick-looks";
import { chooseStory, playStory } from "./stick-stories";

export const stickExample = `Ana: I doubled my salary in one day!
Bob: You got a promotion?
Ana: No, I got a second job.
Bob: When do you sleep?
Ana: During meetings.`;

export const boardExample = `Close the book before you feel ready.
Write three ideas without looking at your notes.
Check the gaps. That’s what you need to study tomorrow.`;

// Use the skit editor’s first-appearance ordering. A colon in ordinary
// narration (a time, a subtitle or an address) shouldn't create a new actor.
function readScript(lines: string[]) {
  const names = lines.map((s) =>
    /^([\p{L}][\p{L}\p{M} ’'-]{0,23}):\s+\S/u.exec(s)?.[1].toLowerCase(),
  );
  if (names.every(Boolean) && new Set(names).size === 2) {
    const pair = parseDialogue(lines.join("\n\n"));
    return {
      names: pair.names,
      turns: pair.groups.flat().map(({ speaker, text }) => ({ who: speaker, text })),
    };
  }
  return { names: ["Host"], turns: lines.map((text) => ({ who: "a", text })) };
}

export function creatorCast(lines: string[]): CastMember[] {
  return readScript(lines).names.map((name, i) => ({
    id: i ? "b" : "a",
    name,
    style: looks.rooftop.style,
    color: looks.rooftop.colors[i],
    // The first performer follows the creator’s episode voice selection.
    ...(i ? { voice: { voiceId: "am_michael", speed: 1.04 } } : {}),
  }));
}

/** Give a plain script the same directed camera, acting and prop cues as a skit. */
export function creatorStick(lines: string[]): SeriesEpisode["scenes"] {
  const { turns } = readScript(lines);
  const cast = [...new Set(turns.map((turn) => turn.who))];
  const edit = createSkitEdit();
  return turns.map(({ who, text }, i) => {
    const id = "s" + String(i + 1).padStart(2, "0");
    const last = i === turns.length - 1;
    const dialogue = [{ who, text }];
    const { skit } = directDialogue(dialogue, {}, cast, last);
    skit.wardrobe = "rooftop";
    skit.scale = 1.26;
    const compose: ComposeSpec = {
      ...quickVisual,
      set: { type: "skit-rooftop" },
      camera: [],
      elements: [skit],
    };
    const { story } = chooseStory(id, text, i);
    // Only use a coin or receipt insert for a complete, author-supplied amount.
    const amount = text.match(/[$€£]\d+(?:,\d{3})*(?:\.\d+)?(?!\w|[.,]\d)/)?.[0];
    const beat = edit.direct(compose, skit, {
      text,
      line: 0,
      headline: amount ?? text,
      actor: who,
      story,
      single: true,
      last,
      reset: false,
      reduced: false,
      height: 230,
    });
    if (story && !beat.amount) {
      playStory(skit, story, who, false, beat.at);
    } else if (!story) {
      const question = /[?？]$/.test(text);
      const sleepy = /\b(sleep|nap|bedtime)\b/i.test(turns[i - 1]?.text ?? "");
      const partner = cast.find((speaker) => speaker !== who);
      skit.do!.push({
        who: partner && !last ? partner : who,
        at: { line: 0, at: "end", offset: -0.22 },
        look: last || !partner ? "viewer" : who,
        expression: question ? "confused" : sleepy ? "sleepy" : /!$/.test(text) ? "excited" : last ? "smug" : "neutral",
        pose: question ? "think" : last ? "cross" : "stand",
      });
    }
    return sceneSchema.parse({
      id,
      slug: "turn-" + (i + 1),
      format: "compose",
      compose,
      lines: dialogue,
      ...beat.cut,
      lead: 0,
      tail: last ? 0.48 : beat.amount ? 0.32 : 0.15,
    });
  });
}

function boardStep(text: string, line: number) {
  const subject = [
    [/\b(?:phone|mobile|screen)\b/i, "iphone"],
    [/\b(?:money|budget|cash|dollars?)\b/i, "bank"],
    [/\b(?:ideas?|solution|memory)\b/i, "bulb"],
    [/\b(?:check|review|done)\b/i, "check"],
    [/\b(?:server|database|data)\b/i, "database"],
    [/\b(?:time|seconds?|minutes?)\b/i, "stopwatch"],
    [/\b(?:emails?|messages?)\b/i, "mail"],
    [/\b(?:computer|laptop|browser)\b/i, "laptop"],
    [/\b(?:book|notes?|write|list)\b/i, "clipboard"],
  ] as const;
  const match = subject.find(([pattern]) => pattern.test(text));
  // Keep a short complete clause or a keyword. The caption and voice still
  // get the full line, including long names and punctuation.
  const clause = text.split(/[,.!?;:]\s|\s(?:before|after|without|until|when)\s/i)[0]!.replace(/[.!?]+$/, "");
  const words = text.match(/[\p{L}\p{M}\p{N}’'-]+/gu) ?? [];
  const keyword = match?.[0].exec(text)?.[0] ??
    words.filter((w) => w.length <= 18).sort((a, b) => b.length - a.length)[0];
  return {
    text: clause && clause.length <= 18 ? clause : keyword ?? String(line + 1),
    icon: match?.[1] ?? "flag",
    at: { line },
  };
}

export function creatorBoard(lines: string[]): SeriesEpisode["scenes"] {
  const scenes: SeriesEpisode["scenes"] = [];
  // Two or three steps fit one portrait column, even with captions. Keep the
  // following board out of this scene until its first line is actually spoken.
  for (let i = 0; i < lines.length;) {
    const page = lines.slice(i, i + (lines.length - i === 4 ? 2 : 3));
    const steps = page.map(boardStep);
    const single = steps.length === 1;
    scenes.push({
      id: "s" + String(scenes.length + 1).padStart(2, "0"),
      slug: "board-" + (scenes.length + 1),
      format: "compose",
      data: { gap: 0.18 },
      lead: 0,
      tail: 0.48,
      lines: page.map((text) => ({ text })),
      dialogueHolds: page.flatMap((text, line) =>
        text.split(/\s+/).length < 3 ? [{ line, seconds: 0.52 }] : [],
      ),
      sfx: [],
      compose: {
        ...quickVisual,
        set: { type: "whiteboard" },
        camera: [],
        ...(single ? { reframe: { scale: 1 } } : {}),
        elements: [single ? {
          type: "sketch",
          x: 550, y: 220, w: 820, h: 600,
          items: [
            { draw: "icon", x: 410, y: 150, icon: steps[0]!.icon, color: "blue", size: 200, dur: 0.25 },
            { draw: "text", x: 410, y: 350, text: steps[0]!.text, size: 78, dur: 0.35 },
          ],
        } : {
          type: "recipe",
          recipe: "whiteboard",
          in: { t: 0, offset: -0.3 },
          steps,
          circle: steps.length - 1,
        }],
      },
    });
    i += page.length;
  }
  return scenes;
}
