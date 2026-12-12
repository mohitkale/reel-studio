import { expect, it } from "vitest";
import { compileSeries } from "./compile";
import type { CastMember } from "./schema";
import { defaultSkit, skitBoard, withPair } from "./skit";
import { libraryPair, starterPairs } from "./skit-pairs";
import { continuationFor, sequelBoard, startShow } from "./skit-show";

const members: CastMember[] = [
  {
    id: "jo",
    name: "Jo",
    style: "chibi",
    color: "#59a3ff",
    appearance: { glasses: true },
    voice: { voiceId: "bf_emma", speed: 0.95 },
    notes: "Not shared",
  },
  {
    id: "ren",
    name: "Ren",
    style: "robot",
    color: "#c67733",
    voice: { provider: "kokoro", voiceId: "bm_george", speed: 1.16 },
  },
];
const ref = { name: "After hours", left: "jo", right: "ren" };
const duo = libraryPair(ref, members);

it.each([...starterPairs, duo])(
  "carries $name into a sequel with the second actor speaking first",
  (pair) => {
    const options = withPair(defaultSkit, pair);
    const [left, right] = pair.cast;
    const pilot = compileSeries(
      startShow(skitBoard("Start", "9:16", options), pair.name),
    ).episode;
    const channel = continuationFor(pilot)!.channel;
    const sequel = compileSeries(
      sequelBoard(
        channel,
        "Again",
        "9:16",
        right.name + ": Ready?\n" + left.name + ": Always.",
        "",
        [],
      ),
    ).episode;
    expect(sequel.cast).toEqual(pilot.cast);
    expect(sequel.channel?.continuation.number).toBe(2);
    expect(sequel.scenes[0].lines[0].who).toBe(right.id);
    const actors = sequel.scenes[0].compose!.elements.find(
      (e) => e.type === "skit",
    )!.cast;
    expect(actors.find((a) => a.id === left.id)).toMatchObject({
      hold: "phone",
      at: 780,
    });
    for (const { voiceId, speed, ...other } of pair.cast) {
      expect(sequel.cast?.find((c) => c.id === other.id)).toMatchObject({
        ...other,
        voice: { voiceId, speed: speed ?? 1 },
      });
    }
  },
);

it("changes only speaker labels and keeps names, prop ownership and voice overrides when lines move", () => {
  const options = withPair(
    {
      ...defaultSkit,
      script: "  A: Ask Bob at 2:30.\r\n\r\nB: OK!\r\na: Good.",
    },
    duo,
  );
  expect(options.script).toBe(
    "  Jo: Ask Bob at 2:30.\r\n\r\nRen: OK!\r\nJo: Good.",
  );
  const board = skitBoard("Scene", "1:1", {
    ...options,
    script: "Ren: OK!\nJo: Good.",
    right: "am_michael",
    holder: "b",
  });
  expect(board.pack.continuity.props[0].owner).toBe("ren");
  expect(board.scenes[0].staging.speaker).toBe("ren");
  expect(board.pack.cast[1]).toMatchObject({
    voiceId: "am_michael",
    speed: 1.16,
  });
  expect(board.pack.cast[0]).not.toHaveProperty("notes");
  expect(() =>
    skitBoard("Scene", "1:1", { ...options, script: "Jo: Hi\nLee: Hi" }),
  ).toThrow(/Jo, Ren/);
  expect(withPair({ ...defaultSkit, script: "Half written" }, duo).script).toBe(
    "Half written",
  );
  expect(withPair(options).pair).toBeUndefined();
});

it("never forwards cloud voices and rejects missing, duplicate or ambiguous library actors", () => {
  const cloud: CastMember = {
    ...members[0],
    voice: {
      provider: "cartesia",
      voiceId: "12345678-1234-4234-b234-123456789012",
      modelId: "sonic-3.5",
      speed: 1.1,
      language: "en",
    },
  };
  const pair = libraryPair(ref, [cloud, members[1]]);
  expect(pair.replacedCloudVoices).toEqual(["Jo"]);
  expect(pair.cast[0].voiceId).toBe("af_heart");
  expect(JSON.stringify(pair)).not.toContain(cloud.voice!.voiceId);
  expect(() => libraryPair(ref, [])).toThrow(/cast library/);
  expect(() => libraryPair({ ...ref, left: "ren" }, members)).toThrow(
    /different/,
  );
  expect(() =>
    libraryPair(ref, [members[0], { ...members[1], name: "jO" }]),
  ).toThrow(/different/);
  expect(() =>
    libraryPair(ref, [members[0], { ...members[1], name: "R:en" }]),
  ).toThrow(/colons/);
});
