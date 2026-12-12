// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  channel: vi.fn(),
  compile: vi.fn(),
}));
vi.mock("@/library/series-start", () => ({ startSeriesEpisode: mocks.start }));
vi.mock("@/library/series-channels", () => ({
  manageSeriesChannel: mocks.channel,
}));
vi.mock("@/library/series-compile", () => ({
  runSeriesCompile: mocks.compile,
}));

function post(input: object) {
  return POST(
    new Request("http://localhost/api/series-episodes/start", {
      method: "POST",
      headers: { host: "localhost", "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

beforeEach(() => {
  vi.stubEnv("REEL_STRICT_AUTH", "0");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it.each([
  {
    form: "countdown",
    fields: { title: "Two", item1: "A", item2: "B" },
    render: "check",
    dryRun: true,
  },
  { topic: "The night sky", requestKey: "one" },
  { format: "count-and-find", dryRun: false },
  { channel: { action: "list" }, requestKey: "one" },
])("rejects unsupported compile options before dispatch: %j", async (input) => {
  const response = await post(input);
  expect(response.status).toBe(400);
  expect((await response.json()).error).toMatch(
    /dryRun and requestKey require a storyboard/,
  );
  expect(mocks.start).not.toHaveBeenCalled();
  expect(mocks.channel).not.toHaveBeenCalled();
  expect(mocks.compile).not.toHaveBeenCalled();
});

it("rejects a second action mixed with a storyboard preview", async () => {
  const response = await post({
    storyboard: {},
    dryRun: true,
    channel: { action: "list" },
  });
  expect(response.status).toBe(400);
  expect(mocks.channel).not.toHaveBeenCalled();
  expect(mocks.compile).not.toHaveBeenCalled();
});

it("keeps direct starts and guarded storyboard requests distinct", async () => {
  mocks.start.mockResolvedValue({ mode: "planned" });
  mocks.compile.mockResolvedValue({ duration: 12 });
  const topic = { topic: "A short story" };
  expect((await post(topic)).status).toBe(201);
  expect(mocks.start).toHaveBeenCalledWith(topic, {});
  const preview = { storyboard: { version: 1 }, dryRun: true };
  expect((await post(preview)).status).toBe(200);
  expect(mocks.compile).toHaveBeenLastCalledWith(
    preview,
    expect.any(AbortSignal),
  );
  const save = { storyboard: preview.storyboard, requestKey: "approved" };
  expect((await post(save)).status).toBe(201);
  expect(mocks.compile).toHaveBeenLastCalledWith(save, expect.any(AbortSignal));
  expect(mocks.start).toHaveBeenCalledTimes(1);
});
