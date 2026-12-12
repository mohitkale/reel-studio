import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { readVerifiedAtlas } from "../src/series/atlas-integrity";
import { compileSeries } from "../src/series/compile";
import { withSourceCards } from "../src/series/evidence";
import { geoExamples } from "../src/series/geo-examples";
import { draftSceneTiming, scenePreviewPage } from "../src/series/preview";
import { seriesKitFile } from "../src/series/project";
import { escapeHtml as html } from "../src/site/markdown";

// Only the checked-in, synthetic examples are public. Scene documents stay inert
// until playback. Share local kit files across all scenes and motion settings.
export function geoGallery(out: string) {
  const dir = path.join(out, "assets/geo");
  mkdirSync(dir, { recursive: true });
  const copied = new Set<string>();
  readVerifiedAtlas();
  const cards = geoExamples.map(
    ({
      id,
      storyboard,
      title,
      aspect,
      duration,
      source,
      remix,
      requirements,
    }) => {
      z.string()
        .regex(/^geo-[a-z-]+$/)
        .parse(id);
      const { episode: compiled } = compileSeries(storyboard);
      const episode = withSourceCards(compiled);
      const json = JSON.stringify(storyboard, null, 2) + "\n";
      if (
        /"(?:media|mediaSlot|raster|file|url|artwork|channel|voice|brand)"\s*:/.test(
          json,
        )
      )
        throw Error("Use a self-contained public Geo example for " + id);
      writeFileSync(path.join(dir, id + ".json"), json);
      copyFileSync(
        path.resolve("examples/series/thumbs", id + ".jpg"),
        path.join(dir, id + ".jpg"),
      );
      const templates = [false, true]
        .map((reduced) => {
          const version = structuredClone(episode);
          if (reduced)
            for (const scene of version.scenes)
              for (const element of scene.compose?.elements ?? []) {
                if ("map" in element && element.map && "dataset" in element.map)
                  element.map.reducedMotion = true;
                if (
                  "history" in element &&
                  element.history &&
                  "comparison" in element.history &&
                  element.history.comparison
                )
                  element.history.comparison.reducedMotion = true;
              }
          let start = 0;
          return version.scenes
            .map((scene) => {
              const timing = draftSceneTiming(scene);
              const text = scenePreviewPage({
                episode: version,
                sceneId: scene.id,
                timing,
                kit: "assets/geo/kit",
              });
              for (const [, rel] of text.matchAll(
                /assets\/geo\/kit\/([a-zA-Z0-9_./-]+)"/g,
              )) {
                if (copied.has(rel!)) continue;
                const file = seriesKitFile(rel!);
                if (!file) throw Error("Missing local preview file " + rel);
                const destination = path.join(dir, "kit", rel!);
                mkdirSync(path.dirname(destination), { recursive: true });
                writeFileSync(destination, file.body);
                copied.add(rel!);
              }
              const frame =
                '<template data-reduced="' +
                reduced +
                '" data-start="' +
                start +
                '">' +
                html(text) +
                "</template>";
              start = +(start + timing.dur).toFixed(3);
              return frame;
            })
            .join("");
        })
        .join("");
      const [w, h] = aspect.split(":").map(Number);
      const transcript = storyboard.scenes
        .map((s) => "<p>" + html(s.narration) + "</p>")
        .join("");
      return `<article id="${id}" class="story-card" data-story aria-labelledby="${id}-title">
      <div class="story-media">
        <div class="story-stage" style="aspect-ratio:${w}/${h};max-width:${aspect === "9:16" ? 270 : 480}px">
          <img loading="lazy" src="assets/geo/${id}.jpg" alt="${html(storyboard.scenes[0]!.headline)}">
          ${templates}
        </div>
        <div data-controls hidden>
          <button type="button" class="button" data-play>Play story</button>
          <input aria-label="Story playhead" type="range" min="0" max="${duration}" step="0.1" value="0">
          <button type="button" data-still hidden>Poster</button>
        </div>
        <span role="status"></span>
      </div>
      <div>
        <h3 id="${id}-title">${html(title)}</h3>
        <p class="meta">${aspect} · ${duration.toFixed(1)} s · Captioned draft</p>
        <dl>
          <dt>Requirements</dt><dd>${html(requirements)}</dd>
          <dt>Sources</dt><dd>${html(source)}</dd>
          <dt>Remix</dt><dd>${html(remix)}</dd>
        </dl>
        <a class="button ghost" href="assets/geo/${id}.json" download="${id}.json" aria-label="Download storyboard for ${html(title)}">Download storyboard</a>
        <details><summary>Read the narration</summary>${transcript}</details>
      </div>
    </article>`;
    },
  );
  return `<section id="geo-stories" aria-labelledby="geo-title" class="band">
    <h2 id="geo-title">Geo Stories</h2>
    <p>Play a silent, captioned story or move the slider to inspect a frame. The examples use fictional observations and original illustrations.</p>
    <p>To remix one, download its JSON. In <a href="docs/SERIES.html#compile-a-compact-storyboard">Series → New episode</a>, choose <strong>Compact storyboard JSON</strong>, paste the contents and select <strong>Preview compilation</strong>.</p>
    ${cards.join("\n")}
  </section>`;
}
