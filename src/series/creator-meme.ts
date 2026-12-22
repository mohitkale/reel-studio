import { creatorStick } from "./creator-stick";
import type { SeriesEpisode } from "./schema";

export const memeExample = `Me: Tonight I’m getting eight hours of sleep.
Brain: Remember when the waiter told you to enjoy your meal?
Me: Why?
Brain: You said, “You too.”`;

// A repeated word would trigger the camera on its first occurrence. Keep the
// punctuation when it disambiguates the last word, then widen to a phrase.
function punchWord(text: string) {
  const last = text.match(/[\p{L}\p{M}\p{N}’'-]+/gu)?.at(-1);
  if (last && text.indexOf(last) === text.lastIndexOf(last)) return last;
  const words = text.split(/\s+/);
  for (let i = words.length - 1; i > 0; i--) {
    const phrase = words.slice(i).join(" ");
    if (text.indexOf(phrase) === text.lastIndexOf(phrase)) return phrase;
  }
}

/** The final line is the payoff. Cut to the listener, or to the solo host. */
export function creatorMeme(lines: string[]): SeriesEpisode["scenes"] {
  const scenes = creatorStick(lines);
  scenes.forEach((scene, i) => {
    scene.slug = "meme-" + (i + 1);
    if (scene.compose) scene.compose.set = { type: "skit-neon" };
    scene.tail = i === scenes.length - 2 ? 0.26 : 0.08;
  });
  const end = scenes.at(-1);
  if (!end?.compose) return scenes;
  const line = end.lines[0]!;
  const skit = end.compose.elements.find((e) => e.type === "skit")!;
  const pair = skit.cast.length === 2;
  const cast = skit.cast.map(({ id }, i) => ({
    id,
    at: pair ? (i ? 1140 : 780) : 960,
  }));
  const listener = cast.find((c) => c.id !== line.who) ?? cast[0]!;
  const at = { line: 0, word: punchWord(line.text), offset: 0.04 };

  // Keep the lead-in wide. Big eyes add their own 2.2x punch-in around the
  // moving head, so pan to the listener without applying a second close-up.
  end.compose.camera = [
    { zoom: 1.66, focus: [960, 362] },
    { zoom: 1.74, focus: [960 + (960 - listener.at) * 1.74, 566], at, dur: 0.15 },
  ];
  end.compose.reframe = { focus: [960, 540] };
  end.compose.elements = [{
    type: "skit",
    wardrobe: "rooftop",
    scale: skit.scale,
    tags: false,
    in: skit.in,
    cast,
    do: [
      { who: line.who!, at: 0, pose: "cross", expression: "smug" },
      ...(pair ? [{ who: listener.id, at: 0, pose: "think" as const, look: line.who }] : []),
      { who: listener.id, at, look: "viewer", pose: "stand", expression: "shocked" },
    ],
    reactions: [{ type: "big-eyes", who: listener.id, at, dur: 1.12 }],
  }];
  end.sfx = [{ ...at, type: "scratch", gain: 0.66, dur: 0.42 }];
  end.mood = { level: 0, progression: "dark", pad: 0 };
  end.tail = 0.57;
  return scenes;
}
