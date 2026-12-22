// @vitest-environment node
import { EventEmitter } from "node:events";
import { expect, it, vi } from "vitest";
import { closeSeriesVoice, isolatedTake } from "./series-voice";

const fork = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", async (actual) => ({
  ...(await actual<typeof import("node:child_process")>()), fork,
}));

it("queues two preview takes, then recovers from a native disconnect on retry", async () => {
  const child = () => Object.assign(new EventEmitter(), {
    connected: true,
    unref: vi.fn(),
    send: vi.fn(),
    disconnect() { this.connected = false; },
  });
  const first = child(), second = child();
  fork.mockReturnValueOnce(first).mockReturnValueOnce(second);
  const one = isolatedTake("First take", "af_heart", 1, false);
  const two = isolatedTake("Next episode", "af_heart", 1, false);
  await vi.waitFor(() => expect(first.send).toHaveBeenCalledTimes(1));
  expect(fork).toHaveBeenCalledWith(expect.any(String), [], expect.objectContaining({ serialization: "advanced" }));
  first.emit("message", new Float32Array([0.3]));
  expect(await one).toEqual(new Float32Array([0.3]));
  await vi.waitFor(() => expect(first.send).toHaveBeenCalledTimes(2));
  first.emit("disconnect");
  await expect(two).rejects.toThrow("Retry");
  const retry = isolatedTake("Next episode", "af_heart", 1, false);
  await vi.waitFor(() => expect(second.send).toHaveBeenCalledOnce());
  second.emit("message", new Float32Array([0.4]));
  expect(await retry).toEqual(new Float32Array([0.4]));
  await closeSeriesVoice();
  expect(second.connected).toBe(false);
});
