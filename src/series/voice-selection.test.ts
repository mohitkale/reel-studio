import { expect, it } from "vitest";
import { lineVoice, seriesVoiceSchema as schema } from "./voice-selection";

it("keeps legacy narrator defaults and replaces entire selections for cast members", () => {
  const voice = schema.parse({
    provider: "elevenlabs",
    voiceId: "A".repeat(20),
    language: "hi",
  });
  const cast = [
    { id: "ana", voice: schema.parse({ voiceId: "af_heart" }) },
    { id: "bob" },
  ];
  expect(lineVoice({ voice, cast }, "ana")).toEqual({
    voiceId: "af_heart",
    speed: 1.04,
  });
  expect(lineVoice({ voice, cast }, "bob")).toEqual(voice);
  expect(lineVoice({ voice, cast })).toEqual(voice);
});
it("rejects credentials, endpoints, cross-provider controls and local IDs on cloud", () => {
  const cloud = {
    provider: "cartesia",
    voiceId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    language: "hi",
  };
  expect(schema.safeParse(cloud).success).toBe(true);
  for (const patch of [
    { apiKey: "example" },
    { endpoint: "example" },
    { stability: 1 },
    { voiceId: "af_heart" },
    { language: "hinglish" },
  ])
    expect(schema.safeParse({ ...cloud, ...patch }).success).toBe(false);
});
