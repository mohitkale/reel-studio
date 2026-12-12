import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { POST } from "./route";

function preview(body: unknown, origin = "http://localhost") {
  return POST(
    new Request("http://localhost/api/series-preview/cinematic", {
      method: "POST",
      headers: {
        host: "localhost",
        "content-type": "application/json",
        origin,
      },
      body: JSON.stringify(body),
    }),
  );
}
beforeEach(() => {
  vi.stubEnv("REEL_STRICT_AUTH", "0");
});
afterEach(() => {
  vi.unstubAllEnvs();
});
it("uses the local renderer and beat grid without persisting an episode", async () => {
  const result = await preview({
    bpm: 120,
    seed: 5,
    palette: "aurora",
    motion: 0,
  });
  expect(result.status).toBe(200);
  const { html, duration } = await result.json();
  expect(duration).toBe(8);
  expect(html).toContain("/api/series-preview/kit/cinematic.js");
  expect(html).toContain('"palette":"aurora","motion":0,"seed":5');
});
it("rejects untrusted origins, unknown inputs and invalid camera settings", async () => {
  expect((await preview({ seed: 1 }, "https://example.net")).status).toBe(401);
  for (const payload of [
    { seed: 1, html: "<script>" },
    { seed: 2, palette: "custom" },
    { seed: 3, motion: 2 },
    { seed: 4, bpm: 0 },
  ])
    expect((await preview(payload)).status).toBe(400);
});

it("previews multiple directed shots with a bounded input and escaped labels", async () => {
  const shot = {
    subject: "bloom",
    environment: "forest",
    label: "</script><script>broken()",
    beats: 2,
  };
  const result = await preview({
    bpm: 120,
    seed: 38,
    shots: [shot, { ...shot, subject: "planet", beats: 8 }],
  });
  expect(result.status).toBe(200);
  const { pages } = await result.json();
  expect(pages.map((p: { duration: number }) => p.duration)).toEqual([1, 4]);
  expect(pages[0].html).not.toContain("</script><script>broken()");
  expect((await preview({ seed: 1, shots: Array(31).fill(shot) })).status).toBe(
    400,
  );
});
