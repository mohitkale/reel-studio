import { readFile, writeFile } from "node:fs/promises";
import { importCharacter } from "../src/library/series-character";
import { mappedRig, rigAction } from "../src/series/rig";
async function main() {
  const characters = await Promise.all(
    ["moss", "pip"].map(
      async (name) =>
        (
          await importCharacter(
            JSON.parse(
              await readFile(
                "examples/series/characters/" + name + ".json",
                "utf8",
              ),
            ),
          )
        ).bundle,
    ),
  );
  const cast = characters.map((b, i) => ({
    id: b.name.toLowerCase(),
    name: b.name,
    voiceId: i ? "am_michael" : "af_heart",
    rig: mappedRig(b),
  }));
  const scenes = rigAction.options
    .filter((a) => a !== "move")
    .map((a, i) => ({
      type: i === 0 ? "hook" : "statement",
      headline: a,
      narration: [
        "We can wait here together.",
        "Hello from the garden.",
        "Follow the path.",
        "Close your eyes for a moment.",
        "I hear the stream.",
        "There is the bridge.",
      ][i],
      staging: {
        key: a,
        speaker: cast[i % 2]!.id,
        additionalLines: [
          { speaker: cast[1 - (i % 2)]!.id, text: "I am here." },
        ],
        rigActions: cast.map((c) => ({
          who: c.id,
          action: a,
          line: 0,
          seconds: 1.4,
        })),
      },
    }));
  await writeFile(
    "examples/series/storyboards/garden-rig.json",
    JSON.stringify(
      {
        version: 1,
        title: "Moss and Pip visit the garden",
        format: "9:16",
        seed: 31,
        pack: { id: "home-sitcom", version: 1, characters, cast },
        scenes,
      },
      null,
      2,
    ) + "\n",
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
