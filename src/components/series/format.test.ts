import { expect, it } from "vitest";
import { durationAdvice, previewAudio } from "./format";

it("only marks the current fully voiced preview ready and offers retries when stopped", () => {
  const ready = { state: "ready", audio: "mix.wav" };
  expect(previewAudio([ready], false, false, false).message).toBe("Narration pending");
  expect(previewAudio([ready, { state: "queued" }], true, true, false))
    .toMatchObject({ complete: false, retry: false, message: "Narration in progress · 1 of 2 scenes voiced" });
  expect(previewAudio([{ state: "error" }], true, false, false))
    .toMatchObject({ retry: true, message: "Narration failed in 1 scene · 0 of 1 scenes voiced" });
  expect(previewAudio([{ state: "ready" }], true, false, false).complete).toBe(false);
  expect(previewAudio([ready], true, false, false).complete).toBe(true);
  expect(previewAudio([ready], true, false, true).message).toBe("Score ready");
  expect(previewAudio([ready, ready], true, false, false).message).toBe("Narration ready · 2 of 2 scenes voiced");
});

it("uses the measured pace, labels estimates and tolerates sub-second rounding", () => {
  expect(durationAdvice(15, 11.7, "Voiced preview", 35)).toBe("Target 15s · Voiced preview 11.7s · 3.3s short · Add about 10 words");
  expect(durationAdvice(45, 37.6, "Export")).toContain("7.4s short");
  expect(durationAdvice(15, 17, "Estimate")).toContain("2s over · Trim about 6 words");
  expect(durationAdvice(15, 14.7, "Export")).toContain("On target");
});
