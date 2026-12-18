import type { ComposeSpec } from "./compose/schema";
import type { SeriesScene } from "./schema";
import { stories, type StoryId } from "./stick-stories";

type Skit = Extract<ComposeSpec["elements"][number], { type: "skit" }>;
type Shot = "pair" | "speaker" | "reaction" | "insert" | "reveal";
type Beat = {
  text: string;
  line: number;
  headline: string;
  actor: string;
  story?: StoryId;
  last: boolean;
  single: boolean;
  duration?: number;
  reset: boolean;
  reduced: boolean;
  height: number;
};
const numberOnly = /^[$€£]\d{1,3}(?:,\d{3})*(?:\.\d{2})?$/;

// One instance per compile. A manual beat interrupts the sequence. Re-establish
// geography after a stretch of singles or a new chapter, even in a long cut.
export function createSkitEdit() {
  let previous: Shot | undefined,
    elapsed = 0,
    singles = 0;
  let phoneOwner: string | undefined;
  function reset() {
    phoneOwner = undefined;
    previous = undefined;
    elapsed = singles = 0;
  }
  function direct(compose: ComposeSpec, skit: Skit, b: Beat) {
    if (b.reset) reset();
    const { actor, text, story, last, reduced } = b;
    const words = text.match(/[\p{L}\p{N}’'-]+/gu) ?? [];
    const question = /[?？]["”']?$/.test(text.trim());
    const turn = /^(but|except|until|then|instead|actually)\b/i.test(
      text.trim(),
    );
    const amount =
      b.single &&
      numberOnly.test(b.headline) &&
      b.headline.length <= 10 &&
      (story === "windfall" || story === "payday" || story === "cloud-bill");
    const bill = story === "cloud-bill";
    const pair = skit.cast.length === 2;
    const duration = Math.max(b.duration ?? 0, words.length / 2.65);
    const establish = !previous || singles >= 3 || elapsed >= 15;
    const counter = question && previous === "insert" && !last;
    const shot: Shot = amount
      ? "insert"
      : story
        ? "reveal"
        : !b.single || (pair && establish && !last)
          ? "pair"
          : last || (previous === "insert" && !question)
            ? "reaction"
            : question || turn || previous !== "speaker"
              ? "speaker"
              : pair
                ? "pair"
                : "reaction";
    const reason = {
      pair: "Show the relationship and restore screen geography.",
      speaker: counter
        ? "Tighten on the follow-up question."
        : question
          ? "Isolate the question and cut quickly to the answer."
          : "Follow the change of speaker or thought.",
      reaction: "Stay on the face through the end of the line.",
      insert: "Bring the authored amount forward on the spoken cue.",
      reveal: "Let the gesture lead the viewer to the prop.",
    }[shot];
    const previousShot = previous;
    previous = shot;
    if (shot === "pair" || shot === "reveal") elapsed = singles = 0;
    else {
      elapsed += duration;
      singles++;
    }
    const focus = skit.cast.find((c) => c.id === actor)!;
    const partner = skit.cast.find((c) => c.id !== actor);
    const sign = focus === skit.cast[0] ? 1 : -1;
    const x = typeof focus.at === "number" ? focus.at : 960;
    const floor = skit.floor ?? 820;
    const face = floor - b.height * (skit.scale ?? 1);
    const framing = (cx: number, cy: number, zoom: number, y = 357) => ({
      zoom,
      focus: [960 + (960 - cx) * zoom, y + (540 - cy) * zoom] as [
        number,
        number,
      ],
    });
    const close = shot === "reaction";
    const two = shot === "pair" || shot === "reveal";
    const calling =
      b.single &&
      !story &&
      (/\b(phone call|voicemail|calling back|dialing)\b/i.test(b.headline) ||
        phoneOwner === actor);
    phoneOwner = calling ? actor : undefined;
    const crown =
      skit.wardrobe && b.height === 230 ? (sign === 1 ? 105 : 82) * 1.26 : 75;
    const portrait = (z: number) =>
      framing(
        x + sign * (pair ? 100 / z : 0),
        face,
        z,
        Math.max(392, crown * z + 74),
      );
    const wide = framing(960, face, pair ? 1.62 : 2.08, 316);
    compose.reframe = { focus: [960, two ? 450 : 540] };
    skit.in = { t: 0, offset: -1 };
    const first = two ? wide : portrait(close ? 3.65 : counter ? 3.82 : 3.12);
    if (!two && !amount && partner && !(close && previousShot === "reaction"))
      partner.at = x + sign * 550;
    const storySpec = story && stories[story];
    const matched =
      storySpec &&
      storySpec.terms.find((term) => text.toLowerCase().includes(term));
    const word = amount
      ? (words.find((w) =>
          /^(one|two|three|four|five|six|seven|eight|nine|ten|\d+)$/i.test(w),
        ) ?? words[0])
      : (words.find(
          (w) => matched && w.toLowerCase() === matched.split(" ")[0],
        ) ?? words.at(-1));
    const at = { line: b.line, word };
    compose.transition = "cut";
    compose.fadeIn = 0;
    compose.fadeOut = 0;
    compose.steadyCamera = true;
    compose.parallax = !reduced;
    compose.camera = [first];
    skit.tags = false;

    if (b.single) {
      // Replace the stock wave and the unconditional final celebratory pose.

      const tense =
        bill ||
        /\b(worried|fired|resignation|debt|afraid|sorry|lost)\b/i.test(text);
      const joyful =
        /[!！]$/.test(text.trim()) || /\b(won|quit|finally)\b/i.test(text);
      const uneasy = tense || (close && !joyful);
      skit.do = [
        {
          who: actor,
          at: 0,
          pose: reduced
            ? "stand"
            : calling
              ? "hold"
              : question
                ? "think"
                : uneasy
                  ? "stand"
                  : joyful
                    ? "point"
                    : "stand",
          expression: counter
            ? "smug"
            : uneasy || calling
              ? "worried"
              : question
                ? "confused"
                : joyful
                  ? "smug"
                  : "neutral",
          ...(calling ? { hold: "phone" as const } : {}),
        },
      ];
      if (partner)
        skit.do.push({
          who: partner.id,
          at: 0,
          pose: "stand",
          expression: calling ? "smug" : joyful ? "confused" : "neutral",
          look: actor,
        });
      if (!reduced && !story && !calling)
        skit.do.push({
          who: actor,
          at: { line: 0, offset: 0.05 },
          pose: counter
            ? "cross"
            : question
              ? "shrug"
              : uneasy
                ? "hold"
                : joyful
                  ? "celebrate"
                  : "point",
        });
      if (calling) {
        focus.hold = "phone";
        if (!reduced)
          skit.do.push({
            who: actor,
            at: { line: 0, at: "end" },
            expression: "sad",
            look: "viewer",
          });
      }
      if (amount) {
        skit.insert = {
          kind: bill ? "receipt" : "coin",
          label: b.headline,
          x,
          y: face - 237,
          at,
          reduced,
        };
        skit.do.push({
          who: actor,
          at,
          pose: reduced ? "stand" : bill ? "shrug" : "celebrate",
          expression: bill ? "shocked" : "happy",
        });
        // Leave the expression readable below the insert. The amount is
        // supplied by the author, never inferred from the spoken number.
        // In a wide delivery leave room for a listener. In narrow cuts
        // translate that same world so the insert stays over the lead.
        const center = pair ? 960 - sign * 120 : 960;
        const insert = framing(x, face, 1.82, 666);
        insert.focus[0] += center - 960;
        compose.camera = [insert];
        compose.reframe = { focus: [center, 540] };
        if (partner) partner.at = x + sign * 425;
        if (partner)
          skit.do.push({
            who: partner.id,
            at,
            expression: bill ? "worried" : "smug",
          });
        if (!reduced)
          skit.do.push({
            who: actor,
            at: { line: 0, at: "end" },
            pose: bill ? "stand" : "hold",
            expression: bill ? "worried" : "smug",
          });
      } else if (storySpec) {
        if (!reduced)
          compose.camera.push({
            ...framing(960, face, 1.77, 310),
            at: { ...at, offset: -0.16 },
            dur: 0.48,
          });
      } else if (!reduced && calling && close) {
        compose.camera.push({
          ...portrait(3.95),
          at: { line: 0 },
          dur: Math.max(0.3, Math.min(6, duration)),
        });
      } else if (!reduced && shot === "speaker" && (turn || duration > 3.2)) {
        compose.camera.push({
          ...portrait(3.85),
          at: { line: 0 },
          dur: Math.min(5, Math.max(0.4, duration * 0.8)),
        });
      } else if (!reduced && close && previousShot === "reaction" && pair) {
        compose.camera = [
          wide,
          { ...first, at: { line: 0, offset: 0.08 }, dur: 0.32 },
        ];
      }
    }
    const sfx: SeriesScene["sfx"] = [];
    if (amount)
      sfx.push({
        ...at,
        type: bill ? "stamp" : "cash",
        offset: 0,
        gain: 0.56,
        dur: 0.5,
      });
    const breath = last
      ? 0.78
      : amount
        ? 0.5
        : question
          ? 0.14
          : shot === "reaction"
            ? 0.44
            : 0.24;
    return {
      reason: shot + " · " + reason,
      at,
      amount,
      cut: {
        lead: last ? 0.32 : question ? 0.09 : 0.15,
        tail: breath,
        mood: {
          level: bill || close ? 0 : amount ? 2 : 1,
          progression: bill || close ? "dark" : "warm",
          pad: close ? 0.15 : 0.4,
        },
        sfx,
      },
    };
  }
  return { direct, reset };
}
