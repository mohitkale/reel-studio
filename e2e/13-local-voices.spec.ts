import { expect, test } from "@playwright/test";
import spanish from "../examples/series/cuts/shelf-spanish.json";

test("a translated cut and the playback API agree on installed and missing voices", async ({
  request,
}) => {
  for (const voiceId of [spanish.translation.voiceId, "ef_missing"]) {
    const installed = voiceId === spanish.translation.voiceId;
    const response = await request.get("/api/kokoro-voice/" + voiceId);
    expect(response.status()).toBe(installed ? 200 : 404);
    const cut = {
      ...spanish,
      translation: { ...spanish.translation, voiceId },
    };
    const checked = await request.post("/api/series-episodes/start", {
      data: { cut },
    });
    expect(checked.ok(), await checked.text()).toBeTruthy();
    expect(await checked.json()).toMatchObject({
      warnings: installed ? [] : ["Missing local voice: " + voiceId],
      provenance: { language: "es" },
    });
  }
});
