import { it, expect } from "vitest";
import { compileSeries } from "./compile";
import { seriesBibliography } from "./evidence";
import { geoExamples } from "./geo-examples";
import { geoChannelBoard, geoContinuation } from "./geo-channel";
import { geoBoard } from "./geo-start";
import { remixGuide, remixMovement } from "./geo-remix";

it.each(geoExamples)(
  "isolates two new clients from $id without dropping original credits",
  (example) => {
    const before = structuredClone(example.storyboard);
    const guide = remixGuide(example);
    expect(guide.places.length).toBeGreaterThan(0);
    expect(guide.sources.length).toBeGreaterThan(0);
    if (example.id === "geo-weather") {
      expect(guide.values).toContain("2026-01-01 · FJI · 0 °C");
      expect(guide.values).toContain("2026-01-02 · FJI · missing");
    }
    const make = (id: string, destination: string) => {
      const pilot = remixMovement(
        geoBoard(
          "Two ports",
          example.aspect,
          "Follow the letter from Helsinki to " + destination + ".",
          guide.style,
          [{ place: "Helsinki" }, { place: destination }],
        )!,
        example,
      );
      const adjusted = geoChannelBoard(pilot, {
        id,
        name: "Two ports",
        sourceStory: example.id,
        accent: "#114488",
        handle: "",
        voiceId: "af_heart",
        updateDefaults: false,
        style: guide.style,
        labels: "full",
        reducedMotion: false,
      });
      const saved = compileSeries(adjusted).episode;
      expect(seriesBibliography(saved).issues).toEqual([]);
      expect(saved.evidence).toBeUndefined();
      for (const title of guide.sources)
        expect(JSON.stringify(saved)).not.toContain(title);
      const restored = geoContinuation(JSON.parse(JSON.stringify(saved)))!;
      expect(restored.profile.geo.sourceStory).toBe(example.id);
      if (example.id === "geo-fold")
        expect(adjusted.scenes[0]?.staging.map).toMatchObject({
          flight: { stop: 0 },
          journey: { kind: "illustrative", legs: [{ at: 1.5 }] },
        });
      return { adjusted, restored };
    };
    const a = make("studio-a", "Tallinn"),
      b = make("studio-b", "Dublin");
    expect(b.restored.profile.id).not.toBe(a.restored.profile.id);
    expect(JSON.stringify(b.adjusted)).not.toContain("Tallinn");
    expect(example.storyboard).toEqual(before);
    expect(seriesBibliography(compileSeries(before).episode).issues).toEqual(
      [],
    );
  },
);
