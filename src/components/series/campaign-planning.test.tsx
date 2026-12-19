// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { PlanDelivery } from "./compare-cuts";
import { apiGet, apiPost } from "@/lib/api-client";

vi.mock("@/lib/api-client", () => ({ apiGet: vi.fn(), apiPost: vi.fn() }));

it("passes only the matching Full HD version to the local planner and suggests the campaign date", async ({ onTestFinished }) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  onTestFinished(() => {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });
  const episode = "ep_0123456789";
  const key = "episode:" + episode;
  const cut = key + ":job";
  const source = { key, title: "Demo", campaign: null, channel: "Demo", revision: "A" };
  const fingerprint = "f".repeat(64);
  vi.mocked(apiGet)
    .mockResolvedValueOnce({ works: [source], cuts: [{ cut, fingerprint: "other" }] })
    .mockResolvedValueOnce({ works: [source], cuts: [{ cut, fingerprint }, { cut: key + ":different", fingerprint }] });
  act(() => root.render(
    <PlanDelivery episode={episode} job="job" fingerprint={fingerprint} name="2028-02-29 · One Tray" />,
  ));
  const click = () => act(async () => { host.querySelector("button")!.click(); });
  await click();
  expect(host.textContent).toContain("unavailable");
  expect(host.querySelector("form")).toBeNull();
  await click();
  expect(host.querySelectorAll("select[name=cut] option")).toHaveLength(1);
  expect(vi.mocked(apiPost)).not.toHaveBeenCalled();
  await act(async () => {
    host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect(apiPost).toHaveBeenCalledWith("/api/post-plan", expect.objectContaining({
    action: "plan", key, cut, fingerprint, local: "2028-02-29T12:00",
  }));
  expect(host.textContent).toContain("Planned locally");
});
