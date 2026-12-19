// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  post: vi.fn(),
  review: false,
  providers: {
    data: [{ id: "gemini", configured: true }] as unknown,
    isLoading: false,
  },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
}));
vi.mock("@/hooks/ai", () => ({
  useAIProviders: () => mocks.providers,
  useLocalWriter: () => ({ data: undefined }),
  useLocalWriterAction: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/lib/api-client", () => ({ apiPost: mocks.post }));
vi.mock("@/hooks/ui-mode", () => ({
  useUiState: () => ({ data: { needsOnboarding: false } }),
  useSetUiMode: () => ({}),
  useReviewFields: () => (mocks.review ? { review: true } : {}),
  useAutomation: () => ({
    research: true,
    voice: true,
    music: true,
    captions: true,
  }),
}));

import { OnePromptCreate } from "./one-prompt-create";

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.push.mockReset();
  mocks.post.mockReset();
  mocks.providers = {
    data: [{ id: "gemini", configured: true }],
    isLoading: false,
  };
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});
async function mount() {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <OnePromptCreate />
      </QueryClientProvider>,
    ),
  );
}
const button = (label: string) =>
  [...container.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(label),
  )!;
async function type(value: string) {
  const box = container.querySelector("textarea")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )!.set!.call(box, value);
    box.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

it("starts a video from one text entry and one click", async () => {
  mocks.post
    .mockResolvedValueOnce({
      storyboard: { version: 1, title: "T", scenes: [] },
    })
    .mockResolvedValueOnce({ jobId: "job1" });
  await mount();
  expect(button("Create").disabled).toBe(true);
  await type("Why the sky is blue");
  await act(async () => button("Video").click());
  await act(async () => button("Midnight Tech").click());
  await act(async () => button("Create").click());
  const [writeUrl, writeBody] = mocks.post.mock.calls[0]!;
  expect(writeUrl).toBe("/api/storyboards/write");
  expect(writeBody).toMatchObject({
    providerId: "gemini",
    brief: { topic: "Why the sky is blue", targetSeconds: 30, format: "16:9" },
    research: "auto",
  });
  const [produceUrl, produceBody] = mocks.post.mock.calls[1]!;
  expect(produceUrl).toBe("/api/storyboards");
  expect(produceBody.storyboard.theme).toBe("midnight-tech");
  expect(mocks.push).toHaveBeenCalledWith("/results/job1");
});

it("fills the box from an example idea", async () => {
  await mount();
  await act(async () => button("Five Excel shortcuts").click());
  expect(container.querySelector("textarea")!.value).toContain(
    "Five Excel shortcuts",
  );
});

it.each([57, 150, 151])(
  "preserves a %i-word script and frame across paths without a writer",
  async (count) => {
    mocks.providers.data = [];
    mocks.post.mockResolvedValueOnce({ id: "ep_1234567890" });
    await mount();
    const words = Array.from({ length: count }, (_, i) => "w" + i);
    const n = Math.floor(count / 3);
    const parts = [
      words.slice(0, n).join(" ").replace(" ", "\n"),
      words.slice(n, n * 2).join(" "),
      words.slice(n * 2).join(" "),
    ];
    const text = parts.join("\n\n");
    await type(text);
    await act(async () => button("Video").click());
    await act(async () => button("Use my words").click());
    expect(button("Video").getAttribute("aria-pressed")).toBe("true");
    await act(async () => button("Square").click());
    await act(async () => button("Use a writer").click());
    expect(button("Create").disabled).toBe(true);
    expect(button("Square").getAttribute("aria-pressed")).toBe("true");
    await act(async () => button("Use my words").click());
    expect(container.querySelector("textarea")!.value).toBe(text);
    expect(container.textContent).toContain("3 scenes");
    expect(container.textContent).toContain("Series defaults");
    await act(async () => button("Save and preview").click());
    expect(mocks.post).toHaveBeenCalledTimes(1);
    expect(mocks.post).toHaveBeenCalledWith("/api/series-episodes/start", {
      requestKey: expect.any(String),
      scriptInput: "narration",
      storyboard: expect.objectContaining({
        format: "1:1",
        scenes: parts.map((narration) =>
          expect.objectContaining({ narration }),
        ),
      }),
    });
    expect(mocks.push).toHaveBeenCalledWith("/series/ep_1234567890?preview=1");
  },
);

it("offers a local split for one paragraph and keeps every word", async () => {
  await mount();
  const text = "One idea. A second idea.";
  await type(text);
  await act(async () => button("Use my words").click());
  expect(button("Save and preview").disabled).toBe(true);
  await act(async () => button("Split into scenes").click());
  expect(container.querySelector("textarea")!.value).toBe(
    "One idea.\n\nA second idea.",
  );
  expect(button("Save and preview").disabled).toBe(false);
  expect(mocks.post).not.toHaveBeenCalled();
});

it("keeps links for the writer and explains the next step without one", async () => {
  mocks.providers.data = [];
  await mount();
  const url = "https://example.org/read";
  await type(url);
  expect(container.textContent).toContain("set up a writer below");
  await act(async () => button("Use my words").click());
  expect(button("Save and preview").disabled).toBe(true);
  expect(container.textContent).toContain("Paste the words");
  await act(async () => button("Use a writer").click());
  expect(container.querySelector("textarea")!.value).toBe(url);
  expect(mocks.post).not.toHaveBeenCalled();
});

it("shows the writer's problem instead of failing silently", async () => {
  mocks.post.mockRejectedValueOnce(
    new Error("Gemini is not configured. Check Settings."),
  );
  await mount();
  await type("A topic");
  await act(async () => button("Create").click());
  expect(container.querySelector("[role='alert']")?.textContent).toContain(
    "not configured",
  );
  expect(mocks.push).not.toHaveBeenCalled();
});

it("offers a sample video when nothing can write a storyboard", async () => {
  mocks.providers = {
    data: [{ id: "gemini", configured: false }],
    isLoading: false,
  };
  mocks.post.mockResolvedValueOnce({ jobId: "sample1" });
  await mount();
  expect(container.textContent).toContain(
    "Nothing is set up to write the storyboard",
  );
  await act(async () => button("Make a sample video").click());
  expect(mocks.post.mock.calls[0]![0]).toBe("/api/storyboards");
  expect(mocks.post.mock.calls[0]![1].storyboard.title).toBe(
    "Reel Studio in thirty seconds",
  );
  expect(mocks.push).toHaveBeenCalledWith("/results/sample1");
});

it("makes a podcast episode when Podcast is chosen and opens its page", async () => {
  mocks.post
    .mockResolvedValueOnce({
      storyboard: {
        version: 1,
        kind: "podcast",
        title: "P",
        speakers: [{ id: "host", name: "Maya" }],
        turns: [{ speaker: "host", text: "Hello there." }],
      },
    })
    .mockResolvedValueOnce({ jobId: "job7", podcastId: "pod7" });
  await mount();
  await type("Why the sky is blue");
  await act(async () => button("Podcast").click());
  await act(async () => button("Create").click());
  const [writeUrl, writeBody] = mocks.post.mock.calls[0]!;
  expect(writeUrl).toBe("/api/storyboards/write");
  expect(writeBody.brief.kind).toBe("podcast");
  const [produceUrl, produceBody] = mocks.post.mock.calls[1]!;
  expect(produceUrl).toBe("/api/storyboards");
  // A podcast has no theme or captions to apply.
  expect(produceBody.storyboard.theme).toBeUndefined();
  expect(mocks.push).toHaveBeenCalledWith("/podcasts/pod7?job=job7");
});
