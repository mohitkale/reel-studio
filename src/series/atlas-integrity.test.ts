// @vitest-environment node
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import pacific from "../../examples/series/vector-atlas.json";
import { ATLAS_CREDIT } from "./atlas-credit";
import { readVerifiedAtlas } from "./atlas-integrity";
import { draftTimeline } from "./draft";
import { writeSeriesProject } from "./project";
import { episodeSchema } from "./schema";

it("accepts Windows line endings but rejects changed or missing atlas data", ({
  onTestFinished,
}) => {
  const root = mkdtempSync(path.join(tmpdir(), "atlas-pins-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, "compose"));
  const places = path.join(root, "atlas-places.json");
  const geometry = path.join(root, "compose/atlas-geometry.js");
  expect(() => readVerifiedAtlas(root)).toThrow(/Restore.*atlas-places/);
  writeFileSync(
    places,
    readFileSync("src/series/atlas-places.json", "utf8").replace(
      /\r?\n/g,
      "\r\n",
    ),
  );
  const pinned = readVerifiedAtlas();
  writeFileSync(geometry, pinned.replaceAll("\n", "\r\n"));
  expect(readVerifiedAtlas(root)).toBe(pinned);
  writeFileSync(geometry, pinned + " ");
  expect(() => readVerifiedAtlas(root)).toThrow(/checksum.*atlas-geometry/);
  writeFileSync(places, "{}");
  expect(() => readVerifiedAtlas(root)).toThrow(/checksum.*atlas-places/);
});

it("writes verified geometry and credits for a saved map without a research pack", ({
  onTestFinished,
}) => {
  const dir = mkdtempSync(path.join(tmpdir(), "atlas-build-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  const episode = episodeSchema.parse(pacific);
  expect(episode.evidence).toBeUndefined();
  writeSeriesProject({
    episode,
    timeline: draftTimeline(episode),
    episodeDir: dir,
    dir,
  });
  expect(readFileSync(path.join(dir, "_kit/atlas-geometry.js"), "utf8")).toBe(
    readVerifiedAtlas(),
  );
  const bibliography = readFileSync(
    path.join(dir, "bibliography.json"),
    "utf8",
  );
  expect(bibliography).toContain(ATLAS_CREDIT.sha256);
  expect(bibliography).toContain(ATLAS_CREDIT.placesSha256);
});
