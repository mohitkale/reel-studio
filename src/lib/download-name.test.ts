import { expect, it } from "vitest";

import { downloadName } from "@/lib/download-name";

it("names a download after the video's title", () => {
  expect(downloadName("Your morning coffee deserves better", "MP4")).toBe(
    "Your morning coffee deserves better.mp4",
  );
  expect(downloadName("हिंदी टेस्ट", "mp4")).toBe("हिंदी टेस्ट.mp4");
});

it("drops characters that file systems refuse", () => {
  expect(downloadName('Tips: save/share "now"?', "mp4")).toBe(
    "Tips save share now.mp4",
  );
  expect(downloadName("Ends with dots...", "mp4")).toBe("Ends with dots.mp4");
});

it("gives no name when there is no title", () => {
  expect(downloadName(undefined, "mp4")).toBeUndefined();
  expect(downloadName("  ", "mp4")).toBeUndefined();
});
