// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ProjectDTO } from "@/lib/dto";
import type { SeriesEpisodeSummary } from "@/library/series-episodes";
import { ProjectsLibrary, RecentVideos } from "./projects-library";

const { videos, series, mutate, retry } = vi.hoisted(() => ({
  videos: vi.fn(),
  series: vi.fn(),
  mutate: vi.fn(),
  retry: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/hooks/script", () => ({
  useProjects: videos,
  useDeleteProject: () => ({ mutate }),
  useCreateProject: () => ({ mutate }),
  useOrganizeProject: () => ({ mutate }),
}));
vi.mock("@/hooks/series-episodes", () => ({ useSeriesEpisodes: series }));

const video: ProjectDTO = {
  id: "same-id",
  name: "Balcony garden tips",
  firstScriptId: "script",
  createdAt: "2026-12-10T09:00:00Z",
  updatedAt: "2026-12-11T11:15:00Z",
  scriptCount: 1,
  sceneCount: 1,
  brandKitId: null,
  videoEngine: "hyperframes",
  series: "Garden",
  status: "ready",
};
const episode: SeriesEpisodeSummary = {
  id: video.id,
  name: video.name,
  createdAt: video.createdAt,
  updatedAt: "2026-12-11T09:00:00Z",
  coverUrl: null,
  latestThumbnailUrl: null,
  latestVideoUrl: null,
  scenes: 2,
  valid: true,
  estimatedSeconds: 20,
  show: { id: "plants", name: "Garden", number: 3, kind: "Explainer" },
};
let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  videos.mockReturnValue({ data: [video] });
  series.mockReturnValue({ data: { episodes: [episode] } });
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function change(label: string, value: string) {
  const field = host.querySelector<HTMLInputElement | HTMLSelectElement>(
    `[aria-label="${label}"]`,
  )!;
  act(() => {
    Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(field),
      "value",
    )!.set!.call(field, value);
    field.dispatchEvent(
      new Event(field instanceof HTMLSelectElement ? "change" : "input", {
        bubbles: true,
      }),
    );
  });
}
const links = () => [...host.querySelectorAll("a")].map((a) => a.pathname);

it("keeps namesakes distinct in search, groups and channels, with only video actions on videos", () => {
  videos.mockReturnValue({
    data: [
      video,
      { ...video, id: "v2", name: "Travel", firstScriptId: "other" },
    ],
  });
  series.mockReturnValue({ data: { episodes: [episode, episode] } });
  act(() => root.render(<ProjectsLibrary />));
  change("Search videos", "  BALCONY  ");
  expect(links()).toEqual(["/editor/script", "/series/same-id"]);
  expect([...host.querySelectorAll("time")].map((t) => t.dateTime)).toEqual([
    video.updatedAt,
    episode.updatedAt,
  ]);
  expect(host.querySelectorAll("img")).toHaveLength(0);
  expect(host.querySelectorAll('[aria-label^="Delete "]')).toHaveLength(1);
  change("Video group or channel", "group:Garden");
  expect(links()).toEqual(["/editor/script"]);
  change("Video group or channel", "channel:plants");
  expect(links()).toEqual(["/series/same-id"]);
  expect(host.querySelector('[aria-label^="Video group for"]')).toBeNull();
  act(() =>
    host
      .querySelector<HTMLButtonElement>('[aria-label="Videos list"]')!
      .click(),
  );
  expect(links()).toEqual(["/series/same-id"]);
  expect(
    host.querySelector('[aria-label^="Delete "], [aria-label^="Archive "]'),
  ).toBeNull();
  expect(mutate).not.toHaveBeenCalled();
});

it("separates exports from narration and keeps archived videos out of active work", () => {
  videos.mockReturnValue({
    data: [
      video,
      {
        ...video,
        id: "exported",
        firstScriptId: "final",
        hasExport: true,
        latestVideoUrl: "/final.mp4",
        status: "draft",
      },
      {
        ...video,
        id: "archived",
        firstScriptId: "old",
        archivedAt: video.createdAt,
      },
    ],
  });
  series.mockReturnValue({
    data: {
      episodes: [
        episode,
        { ...episode, id: "complete", latestVideoUrl: "/video.mp4" },
      ],
    },
  });
  act(() => root.render(<ProjectsLibrary />));
  change("Video status", "draft");
  expect(links()).toEqual(["/editor/script", "/series/same-id"]);
  change("Video status", "completed");
  expect(links()).toEqual(["/final.mp4", "/editor/final", "/video.mp4", "/series/complete"]);
  expect(host.querySelectorAll("a[download]")).toHaveLength(2);
  change("Video status", "ready");
  expect(links()).toEqual(["/editor/script"]);
  change("Video status", "archived");
  expect(links()).toEqual(["/editor/old"]);
  expect(host.querySelector('[aria-label^="Restore "]')).not.toBeNull();
});

it("groups a pilot alongside its named sequel in Library", () => {
  series.mockReturnValue({ data: { episodes: [1, 2].map((number) => ({
    ...episode, id: "tip" + number, show: undefined,
    outline: { id: "tips", name: "Browser tips", season: 1, number },
  })) } });
  act(() => root.render(<ProjectsLibrary />));
  expect(host.textContent).toContain("Series · Browser tips · Episode 1");
  expect(host.textContent).toContain("Series · Browser tips · Episode 2");
});

it("tracks the newest job while keeping a previous download and matching narration", () => {
  videos.mockReturnValue({ data: [] });
  for (const [renderState, label] of Object.entries({
    queued: "Queued", running: "Rendering", failed: "Export failed", succeeded: "Completed",
  })) {
    series.mockReturnValue({ data: { episodes: [{
      ...episode, hasNarration: true, renderState, latestVideoUrl: "/saved.mp4",
    }] } });
    act(() => root.render(<ProjectsLibrary />));
    change("Video status", "ready");
    expect(host.textContent).toContain(label);
    expect(links()).toContain("/saved.mp4");
  }
});

it("orders the three most recently edited videos and episodes together", () => {
  videos.mockReturnValue({
    data: [
      { ...video, id: "old", firstScriptId: "old", updatedAt: video.createdAt },
      { ...video, id: "archived", archivedAt: video.createdAt },
      { ...video, id: "voice", outputType: "voiceover" },
      video,
    ],
  });
  series.mockReturnValue({
    data: {
      episodes: [
        episode,
        { ...episode, id: "new", updatedAt: "2026-12-11T13:30:00Z" },
      ],
    },
  });
  act(() => root.render(<RecentVideos />));
  expect(links()).toEqual(["/series/new", "/editor/script", "/series/same-id"]);
});

it("keeps the other source visible during loading, failure and retry", () => {
  series.mockReturnValue({ isLoading: true });
  act(() => root.render(<ProjectsLibrary />));
  expect(host.textContent).toContain("Loading episodes");
  expect(links()).toEqual(["/editor/script"]);
  series.mockReturnValue({ isError: true, refetch: retry });
  act(() => root.render(<ProjectsLibrary />));
  expect(links()).toEqual(["/editor/script"]);
  act(() =>
    host.querySelector<HTMLButtonElement>('[role="alert"] button')!.click(),
  );
  expect(retry).toHaveBeenCalledOnce();
  videos.mockReturnValue({ isError: true, refetch: retry });
  series.mockReturnValue({ data: { episodes: [episode] } });
  act(() => root.render(<RecentVideos />));
  expect(links()).toEqual(["/series/same-id"]);
  expect(host.textContent).toContain("Could not load videos");
});
