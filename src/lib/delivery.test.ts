import { it, expect } from "vitest";
import { checkDelivery } from "./delivery";
it("separates delivery blockers from linked scene and caption advice", () => {
  const notes = checkDelivery(
    {
      aspect: "16:9",
      seconds: 999,
      handle: "@b",
      scenes: ["TODO", "next", "abcdefghij".repeat(4)].map((text, i) => ({
        text,
        id: "s" + i,
        layout: "diagram",
      })),
    },
    "shorts",
    [],
    { handle: "@a" },
  );
  expect(notes.filter((x) => x.blocking).map((x) => x.where)).toEqual(
    expect.arrayContaining(["Brand kit", "Thumbnail", "video.mp4"]),
  );
  expect(notes.filter((x) => !x.blocking).map((x) => x.where)).toEqual(
    expect.arrayContaining(["s0", "s2", "Captions"]),
  );
  expect(notes.map((n) => n.message).join(" ")).toMatch(/similar layouts/);
});
