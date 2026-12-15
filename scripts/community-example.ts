import { writeFileSync } from "node:fs";
import { z } from "zod";
import { episodeRevision as hash } from "../src/library/series-episodes";
import { inspectFile, packFile } from "../src/library/community-pack";
import { promoExamples } from "../src/series/promo-examples";
import hooks from "../examples/series/growth/lost-phone-openings.json";
const credit = "Reel Studio contributors";
const reaction = {
  ...hooks[0]!.reaction,
  phases: [
    { fraction: 0, pose: "think", expression: "confused" },
    { fraction: 0.45, pose: "shrug", expression: "shocked" },
    { fraction: 0.8, pose: "stand", expression: "worried" },
  ],
};
const opening = {
  ...hooks[0],
  sourceRevision: undefined,
  lines: [{ speaker: "mina", text: "Was that there a moment ago?" }],
  reaction,
};
const entry = (id: string, kind: string, data: unknown) => ({
  id,
  kind,
  data,
  share: true,
  credit,
  preview: "garden",
  sha256: hash(data),
});
const pack = {
  schema: 1,
  engine: "series-v1",
  id: "studio/daybreak",
  version: "1.0.0",
  author: credit,
  license: "MIT",
  attribution: "Daybreak by " + credit,
  limits: { entries: 8, bytes: 64000 },
  requires: [],
  entries: [
    entry("puzzled", "reaction", reaction),
    entry("moment", "opening", opening),
    ...Object.values(promoExamples).map((s, i) =>
      entry(["garden", "tray", "dial"][i]!, "starter", s),
    ),
  ],
};
const { file } = inspectFile(
  JSON.parse(JSON.stringify({ version: 1, packs: [pack] })),
);
const save = (path: string, value: unknown) =>
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
save("schemas/community-pack.v1.json", z.toJSONSchema(packFile));
save("examples/series/growth/daybreak.json", file);
save("examples/series/growth/invalid-pack.json", {
  version: 1,
  packs: [
    {
      ...pack,
      entries: [
        {
          ...pack.entries[0],
          credit: "",
          sha256: "0".repeat(64),
          preview: undefined,
        },
      ],
    },
  ],
});
