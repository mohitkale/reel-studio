// @vitest-environment jsdom
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { geoGallery } from "../../scripts/geo-site";
import { geoExamples } from "@/series/geo-examples";

it("ships exact editable storyboards and all local playback assets for the six Geo stories", ({
  onTestFinished,
}) => {
  const dir = mkdtempSync(path.join(tmpdir(), "geo-gallery-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  const document = new DOMParser().parseFromString(
    geoGallery(dir),
    "text/html",
  );
  expect(document.querySelectorAll("article")).toHaveLength(6);
  expect(document.querySelector("iframe, script, video")).toBeNull();
  for (const { id, storyboard, duration, aspect } of geoExamples) {
    const card = document.getElementById(id)!;
    expect(card.querySelector(".meta")?.textContent).toContain(aspect);
    expect(card.querySelector("input")?.max).toBe(String(duration));
    const poster = card.querySelector("img")!;
    expect(poster.alt).toBeTruthy();
    expect(
      readFileSync(path.join(dir, poster.getAttribute("src")!)).equals(
        readFileSync("examples/series/thumbs/" + id + ".jpg"),
      ),
    ).toBe(true);
    const link = card.querySelector<HTMLAnchorElement>("a[download]")!;
    expect(link.download).toBe(id + ".json");
    expect(
      JSON.parse(
        readFileSync(path.join(dir, link.getAttribute("href")!), "utf8"),
      ),
    ).toEqual(storyboard);
    for (const reduced of [false, true]) {
      const scenes = card.querySelectorAll<HTMLTemplateElement>(
        'template[data-reduced="' + reduced + '"]',
      );
      expect(scenes.length).toBe(storyboard.scenes.length);
      for (const template of scenes) {
        const page = template.content.textContent!;
        expect(page).toContain("window.PREVIEW.seek");
        if (reduced) expect(page).toContain('"reducedMotion":true');
        const kit = [...page.matchAll(/(?:src=|url\()"([^"]+)"/g)];
        expect(kit.length).toBeGreaterThan(0);
        for (const [, file] of kit) {
          expect(file).toMatch(/^assets\/geo\/kit\//);
          expect(existsSync(path.join(dir, file!))).toBe(true);
        }
      }
    }
  }
});
