// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { createSeriesTrailer } from "./series-trailer";

const { commands, remix, image } = vi.hoisted(() => ({
  commands: [] as string[][],
  image: vi.fn(),
  remix: {
    episode: {
      brand: { handle: "@demo" },
      scenes: [
        { id: "s00", format: "thumb" },
        { id: "s01", format: "compose" },
      ],
    },
    timeline: {
      total: 10,
      scenes: [
        { id: "s00", slug: "cover", start: 0, dur: 1.6, lines: [] },
        { id: "s01", slug: "story", start: 1.6, dur: 8.4, lines: [] },
      ],
    },
  },
}));
vi.mock("node:child_process", () => ({
  execFile: (
    name: string,
    args: string[],
    options: unknown,
    cb: (err: null, result: { stdout: string }) => void,
  ) => {
    if (name === "ffmpeg") commands.push(args);
    cb(null, {
      stdout: JSON.stringify({
        streams: [
          {
            codec_type: "video",
            width: 1920,
            height: 1080,
            r_frame_rate: "30/1",
          },
          { codec_type: "audio" },
        ],
        format: { duration: 10 },
      }),
    });
  },
}));
vi.mock("sharp", () => ({
  default: (svg: Buffer) => {
    image(svg.toString());
    return {
      resize: () => ({ png: () => ({ toFile: vi.fn() }) }),
      png: () => ({ toFile: vi.fn() }),
    };
  },
}));
vi.mock("node:fs", () => ({
  existsSync: (file: string) => file.endsWith(".jpg"),
  promises: {
    readFile: async () => JSON.stringify(remix),
    mkdtemp: async () => "tmp",
    writeFile: vi.fn(),
    rename: vi.fn(),
    rm: vi.fn(),
  },
}));
vi.mock("./series-episodes", () => ({
  episodeRevision: (data: unknown) =>
    JSON.stringify(data).includes("Follow") ? "abcdef123456" : "123456abcdef",
  seriesEpisodeDir: () => "episode",
  seriesArtifactBase: () => "episode/renders/demo",
  seriesMediaUrl: (_id: string, file: string) => file,
  seriesRenderFilePath: async () => "episode/renders/demo.mp4",
  getSeriesRender: async () => ({
    platform: null,
    thumbAt: 0,
    thumbnailUrl: "/media/demo.thumbnail.jpg",
  }),
}));
beforeEach(() => {
  commands.length = 0;
  image.mockClear();
});
it("places the saved thumbnail before an exact range and the custom card after it", async () => {
  const { url } = await createSeriesTrailer("episode", "job", {
    mode: "range",
    start: 3,
    duration: 2,
    aspect: "9:16",
    outro: { title: "Follow" },
  });
  expect(commands).toHaveLength(5);
  expect(commands[0]!.join(" ")).toContain("demo.thumbnail.jpg");
  expect(commands[1]!.join(" ")).toMatch(/opening.png .*precap.png -t 1.6/);
  expect(commands[2]!.join(" ")).toMatch(
    /-ss 3 -i .*demo.mp4 .*precap.png -t 2/,
  );
  expect(commands[3]!.join(" ")).toMatch(/outro.png .*precap.png -t 4/);
  for (const part of commands.slice(1, 4))
    expect(part.join(" ")).toContain("-c:a flac -sample_fmt s32");
  expect(commands[4]).toContain("concat");
  expect(commands[4]).toContain("-xerror");
  expect(image.mock.calls[0]![0]).toContain("PRECAP");
  expect(image.mock.calls[1]![0]).toContain("@demo");
  expect(commands[2]!.join(" ")).toContain("cos(PI*(T+1.600))");
  expect(url).toContain("abcdef123456");
});
it("includes the thumbnail duration for automatic cuts, without a default outro", async () => {
  const result = await createSeriesTrailer("episode", "job", {
    mode: "scenes",
    duration: 8,
    aspect: "16:9",
  });
  expect(result.sceneIds).toEqual(["s01"]);
  expect(result.duration).toBe(10);
  expect(commands[1]!.join(" ")).toContain("opening.png");
  expect(image).toHaveBeenCalledTimes(1);
});
it("marks a cut from zero in one encode", async () => {
  await createSeriesTrailer("episode", "job", {
    start: 0,
    duration: 3,
    aspect: "16:9",
  });
  expect(commands).toHaveLength(1);
  expect(image).toHaveBeenCalledTimes(1);
});
