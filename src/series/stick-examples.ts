import turn from "../../examples/series/storyboards/one-more-turn.json";
import kurta from "../../examples/series/storyboards/the-last-white-kurta.json";
import foam from "../../examples/series/storyboards/extra-foam.json";
import delivery from "../../examples/series/storyboards/special-delivery.json";
import box from "../../examples/series/storyboards/they-need-the-box.json";
import shortcut from "../../examples/series/storyboards/the-shortcut.json";
import push from "../../examples/series/storyboards/one-small-push.json";
import physics from "../../examples/series/stickman-2/physics.json";
import coffee from "../../examples/series/storyboards/double-coffee-full.json";
import bean from "../../examples/series/storyboards/last-bean.json";
import rooftop from "../../examples/series/stickman-2/rooftop.json";
import example0 from "../../examples/series/stickman-2/minimal-ink.json";
import example1 from "../../examples/series/stickman-2/notebook.json";
import example2 from "../../examples/series/stickman-2/noir.json";
import example3 from "../../examples/series/stickman-2/cartoon.json";
import example4 from "../../examples/series/stickman-2/whiteboard.json";
import example5 from "../../examples/series/stickman-2/retro-tv.json";
import example6 from "../../examples/series/stickman-2/neon.json";
import example7 from "../../examples/series/stickman-2/paper-cut.json";

// Share the choreography with the silent examples. Each starter expands to
// plain Storyboard v1 JSON before it reaches the editor or an MCP client.
type Cue = [beat: number, speaker: string, text: string];
function voiced(board: typeof turn | typeof kurta, script: [Cue, ...Cue[]]) {
  const scene = board.scenes[0]!;
  const { world } = scene.staging;
  const [, speaker, narration] = script[0];
  return {
    ...board,
    title: board.title + " · Voiced",
    voice: { enabled: true },
    music: "auto",
    sfx: "auto",
    captions: "off",
    scenes: [{
      ...scene, narration,
      staging: {
        ...scene.staging, speaker,
        additionalLines: script.slice(1).map(([, speaker, text]) => ({ speaker, text })),
        world: { ...world, routine: { ...world.routine, dialogueBeats: script.map(([beat]) => beat) } },
      },
    }],
  };
}

const routines = [
  { id: "one-more-turn", board: turn },
  { id: "the-last-white-kurta", board: kurta },
  { id: "one-more-turn-voiced", board: voiced(turn, [
    [1, "iza", "May I have this dance?"],
    [7, "teo", "I only know three steps."],
    [14, "iza", "Perfect. One, two, three!"],
    [24, "teo", "How about one more turn?"],
    [31, "iza", "Switch hands. Here we go!"],
    [39, "gus", "Watch this! I can do two!"],
    [48, "gus", "Whoa. Who moved the court?"],
    [55, "iza", "Trust me?"],
    [59, "teo", "Always."],
  ]) },
  { id: "the-last-white-kurta-voiced", board: voiced(kurta, [
    [0.5, "dev", "My last white kurta!"],
    [4, "rina", "On Holi?"],
    [10, "om", "Good luck keeping it white!"],
    [16, "dev", "Missed me!"],
    [20, "rina", "An umbrella?"],
    [27, "om", "Hey!"],
    [30, "dev", "Still spotless."],
    [35, "tuli", "Can I give you one little dot?"],
    [41, "dev", "Just one."],
    [45, "tuli", "There!"],
    [52, "dev", "I love it!"],
    [56, "tuli", "Happy Holi!"],
  ]) },
];
export function isRoutineExample(id: string) {
  return routines.some(example => example.id === id);
}

export const stickExamples = [
  { id: "stick-rooftop", board: rooftop },
  { id: "stick-physics", board: physics },
  ...routines,
  { id: "extra-foam", board: foam },
  { id: "special-delivery", board: delivery },
  { id: "they-need-the-box", board: box },
  { id: "the-shortcut", board: shortcut },
  { id: "one-small-push", board: push },
  { id: "double-coffee", board: coffee },
  { id: "last-bean", board: bean },
  { id: "stick-minimal-ink", board: example0 },
  { id: "stick-notebook", board: example1 },
  { id: "stick-noir", board: example2 },
  { id: "stick-cartoon", board: example3 },
  { id: "stick-whiteboard", board: example4 },
  { id: "stick-retro-tv", board: example5 },
  { id: "stick-neon", board: example6 },
  { id: "stick-paper-cut", board: example7 },
];
