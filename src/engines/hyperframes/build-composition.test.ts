// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { defaultBrandTokens } from "@/video/tokens";
import {
  buildHyperframesCompositionHtml,
  markPhotoText,
} from "@/engines/hyperframes/build-composition";
import { getVideoEngine } from "@/engines/registry";
import { normalizeHfTemplateId } from "./templates";
import { mapScenesToEngineTemplates } from "@/engines/hyperframes/map-templates";
import { personalizeCatalogHtml } from "@/engines/hyperframes/catalog/personalize";
import type { AIScene } from "@/providers/ai/types";
import { CAPTION_STYLE_PRESETS } from "@/lib/caption-style";
import {
  CURRENT_HF_CATALOG_REVISION,
  PREVIOUS_HF_CATALOG_REVISION,
} from "@/engines/hyperframes/catalog/revisions";
import { ORIENTATIONS, dimsFor } from "@/lib/orientation";

describe("buildHyperframesCompositionHtml", () => {
  it("does not invent a brand mark when closing copy has no supplied visual", () => {
    const render = (visual?: string) =>
      buildHyperframesCompositionHtml({
        preset: { id: "cinematic-brand", version: "1.0.0" },
        scenes: [
          {
            id: "closing",
            templateId: "hf-statement",
            role: "logo",
            text: "Make room for the next thought.",
            emphasis: [],
            ...(visual ? { visual } : {}),
          },
        ],
        timeline: [{ sceneId: "closing", startFrame: 0, durationFrames: 180 }],
        ...dimsFor("portrait"),
        fps: 30,
        tokens: defaultBrandTokens,
      });
    const missing = new DOMParser().parseFromString(render(), "text/html");
    expect(missing.querySelector(".cb-mark")).toBeNull();
    expect(missing.querySelector(".cb-label")?.textContent).toBe(
      "Closing message",
    );
    expect(missing.querySelector(".cb-logo-copy")?.textContent).toBe(
      "Make room for the next thought.",
    );
    const supplied = new DOMParser().parseFromString(render("HB"), "text/html");
    expect(supplied.querySelector(".cb-mark")?.textContent).toBe("HB");
  });
  it.each(ORIENTATIONS)(
    "retains supplied chart media and values in the %s preset fallback",
    (orientation) => {
      const html = buildHyperframesCompositionHtml({
        preset: { id: "data-story", version: "1.0.0" },
        scenes: [
          {
            id: "audit",
            templateId: "hf-data-chart",
            role: "chart",
            text: "Draft 18 min; Reviewed 11 min.",
            emphasis: [],
            background: { type: "image", url: "/media/audit.png" },
            chart: {
              labels: ["Draft", "Reviewed"],
              series: [
                { label: "Review time", values: [18, 11], unit: " min" },
              ],
              sourceAttribution: "Supplied audit",
            },
          },
        ],
        timeline: [{ sceneId: "audit", startFrame: 0, durationFrames: 180 }],
        ...dimsFor(orientation),
        fps: 30,
        tokens: defaultBrandTokens,
      });
      const document = new DOMParser().parseFromString(html, "text/html");
      const scene = document.querySelector('[data-scene-id="audit"]')!;
      expect(scene.querySelector(".bg-photo")?.getAttribute("style")).toContain(
        "/media/audit.png",
      );
      expect(scene.classList.contains("has-photo")).toBe(true);
      expect(scene.querySelector(".ds-bars")?.textContent).toContain("18 min");
      expect(scene.querySelector(".ds-bars")?.textContent).toContain("11 min");
      expect(scene.querySelector(".ds-source")?.textContent).toContain(
        "Supplied audit",
      );
    },
  );
  it("lets a supplied picture be the scene: picture scenes get the photo-hero treatment, other scenes do not", () => {
    const render = (templateId: string) =>
      buildHyperframesCompositionHtml({
        scenes: [
          {
            id: "pic",
            templateId,
            text: "July 16, 1969: liftoff",
            emphasis: [],
            background: { type: "image", url: "/media/liftoff.jpg" },
          },
        ],
        timeline: [{ sceneId: "pic", startFrame: 0, durationFrames: 180 }],
        ...dimsFor("portrait"),
        fps: 30,
        tokens: defaultBrandTokens,
      });
    const picture = new DOMParser().parseFromString(
      render("hf-broll"),
      "text/html",
    );
    const scene = picture.querySelector('[data-scene-id="pic"]')!;
    expect(scene.classList.contains("photo-hero")).toBe(true);
    expect(scene.classList.contains("has-photo")).toBe(true);
    const statement = new DOMParser().parseFromString(
      render("hf-statement"),
      "text/html",
    );
    expect(
      statement
        .querySelector('[data-scene-id="pic"]')!
        .classList.contains("photo-hero"),
    ).toBe(false);
  });
  it("drops the panel from a text scene that has a photograph behind it", () => {
    const scene = (dialogue: string, photo: boolean) =>
      `<section class="clip scene x">${photo ? '<div class="bg-photo bg-fx-ken-burns"></div>' : ""}<div class="${dialogue}"></div></section>`;
    expect(markPhotoText(scene("fx-dialogue fx-dlg-stat", true))).toContain(
      "scene photo-text",
    );
    expect(
      markPhotoText(scene("fx-dialogue fx-dlg-stat", false)),
    ).not.toContain("photo-text");
    expect(markPhotoText(scene("fx-dialogue fx-dlg-list", true))).not.toContain(
      "photo-text",
    );
  });
  it("emits a HyperFrames root with scene clips and seek API", () => {
    const html = buildHyperframesCompositionHtml({
      scenes: [
        {
          id: "s1",
          templateId: "hf-opener",
          text: "Stop scrolling. This matters.",
          emphasis: ["matters"],
          mood: "dramatic",
        },
        {
          id: "s2",
          templateId: "hf-cta",
          text: "Follow for more.",
          emphasis: ["Follow"],
          visual: "Subscribe",
        },
      ],
      timeline: [
        { sceneId: "s1", startFrame: 0, durationFrames: 60 },
        { sceneId: "s2", startFrame: 60, durationFrames: 45 },
      ],
      width: 1080,
      height: 1920,
      fps: 30,
      tokens: defaultBrandTokens,
      styleId: "bold-hook",
      energy: "high",
    });

    expect(html).toContain('data-composition-id="reel"');
    expect(html).toContain('data-scene-id="s1"');
    expect(html).toContain('data-style="bold-hook"');
    expect(html).toContain('data-energy="high"');
    expect(html).toContain("style-accent-flash");
    expect(html).toContain("fx-dlg-opener");
    expect(html).toContain("fx-dlg-cta");
    expect(html).toContain("data-motion-scene");
    expect(html).toContain("window.__reelSeek");
    expect(html).toContain("window.__timelines");
    expect(html).toContain("fitStage");
    expect(html).toContain('id="fit-wrap"');
    expect(html).toContain("Stop");
    expect(html).toContain("scrolling");
    expect(html).toContain("fx-line-inner");
    expect(html).toContain("matters");
    expect(html).toContain('class="em"');
  });

  it("scales the editor preview from the authored landscape dimensions", () => {
    const html = buildHyperframesCompositionHtml({
      scenes: [
        {
          id: "landscape-scene",
          templateId: "hf-statement",
          text: "Landscape content fills the preview.",
          emphasis: [],
        },
      ],
      timeline: [
        {
          sceneId: "landscape-scene",
          startFrame: 0,
          durationFrames: 60,
        },
      ],
      width: 1920,
      height: 1080,
      fps: 30,
      tokens: defaultBrandTokens,
    });

    expect(html).toContain('id="fit-wrap"');
    expect(html).toContain('data-width="1920"');
    expect(html).toContain('data-height="1080"');
    expect(html).toContain("Number(wrap.getAttribute('data-width'))");
    expect(html).toContain("Number(wrap.getAttribute('data-height'))");
    expect(html).not.toContain("Number(root.getAttribute('data-width'))");
    expect(html).toContain("el.style.visibility = on ? 'visible' : 'hidden'");
  });

  it("honors catalog and B-roll templates instead of flattening preset scenes", () => {
    const html = buildHyperframesCompositionHtml({
      scenes: [
        {
          id: "hook",
          role: "hook",
          templateId: "hf-kinetic-slam",
          text: "The speed headline is not the real story.",
          emphasis: ["real story"],
        },
        {
          id: "broll",
          role: "feature",
          templateId: "hf-broll",
          text: "Software teams need calibrated decisions.",
          emphasis: [],
          background: {
            type: "image",
            url: "/media/team.jpg",
            effect: "ken-burns",
          },
        },
        {
          id: "contrast",
          role: "comparison",
          templateId: "hf-quote",
          text: "Valid typed output can still be the wrong decision.",
          emphasis: [],
        },
      ],
      timeline: [
        { sceneId: "hook", startFrame: 0, durationFrames: 120 },
        { sceneId: "broll", startFrame: 120, durationFrames: 120 },
        { sceneId: "contrast", startFrame: 240, durationFrames: 120 },
      ],
      width: 1920,
      height: 1080,
      fps: 30,
      tokens: defaultBrandTokens,
      preset: { id: "product-launch", version: "1.0.0" },
    });

    expect(html).toContain('data-catalog-block="caption-kinetic-slam"');
    expect(html).toContain("fx-dlg-broll");
    expect(html).toContain("bg-photo");
    expect(html).toContain("fx-dlg-quote");
    expect(html).not.toContain("product-launch-scene");
  });

  it("renders editable subtitles as a separate timed track", () => {
    const html = buildHyperframesCompositionHtml({
      scenes: [
        {
          id: "s1",
          templateId: "hf-opener",
          text: "Headline stays here.",
          emphasis: [],
        },
      ],
      timeline: [{ sceneId: "s1", startFrame: 0, durationFrames: 90 }],
      width: 1080,
      height: 1920,
      fps: 30,
      tokens: defaultBrandTokens,
      captions: {
        enabled: true,
        timingSource: "imported",
        cues: [
          {
            id: "cue-1",
            startFrame: 15,
            endFrame: 60,
            text: "Spoken <copy> is escaped.",
          },
        ],
      },
    });

    expect(html).toContain("rs-subtitle");
    expect(html).toContain('data-start="0.500"');
    expect(html).toContain('data-duration="1.500"');
    expect(html).toContain("Spoken &lt;copy&gt; is escaped.");
    // The headline is packed into display lines; every word is still there, in order.
    expect(html).toMatch(/Headline[\s\S]*stays[\s\S]*here\./);
    expect(html).toContain("syncSubtitles(t)");
  });

  it("draws a scene's illustration behind its panel and seeks its loop in the preview", () => {
    const html = buildHyperframesCompositionHtml({
      scenes: [
        {
          id: "s1",
          templateId: "hf-statement",
          text: "Hi",
          emphasis: [],
          panel: { illustration: "stars-2", sceneType: "statement" },
        },
        { id: "s2", templateId: "hf-statement", text: "Plain", emphasis: [] },
      ],
      timeline: [
        { sceneId: "s1", startFrame: 0, durationFrames: 60 },
        { sceneId: "s2", startFrame: 60, durationFrames: 60 },
      ],
      width: 1080,
      height: 1920,
      fps: 30,
      tokens: defaultBrandTokens,
    });
    expect(html.match(/class="fx-illus"/g)).toHaveLength(1);
    expect(html).toContain('data-illustration="stars-2"');
    expect(html).toContain("syncIllustrations(t)");
  });

  it("scales pop captions in, unless motion is reduced", () => {
    const build = (reduceMotion: boolean) =>
      buildHyperframesCompositionHtml({
        scenes: [
          { id: "s1", templateId: "hf-opener", text: "Hi", emphasis: [] },
        ],
        timeline: [{ sceneId: "s1", startFrame: 0, durationFrames: 60 }],
        width: 1080,
        height: 1920,
        fps: 30,
        tokens: { ...defaultBrandTokens, reduceMotion },
        captions: {
          enabled: true,
          timingSource: "provider",
          style: CAPTION_STYLE_PRESETS.pop,
          cues: [{ id: "c", startFrame: 0, endFrame: 60, text: "Ship it" }],
        },
      });
    const calm = build(true);
    const lively = build(false);
    expect(lively).toContain('data-caption-style="pop"');
    expect(lively).toContain(".rs-subtitle[data-caption-style=");
    expect(lively).toContain("back.out(1.7)");
    expect(lively).not.toContain('data-reduce-motion="1"');
    expect(calm).toContain('data-reduce-motion="1"');
  });

  it("serializes a versioned caption style and word timing clips", () => {
    const html = buildHyperframesCompositionHtml({
      scenes: [
        {
          id: "s1",
          templateId: "hf-opener",
          text: "Headline",
          emphasis: [],
        },
      ],
      timeline: [{ sceneId: "s1", startFrame: 0, durationFrames: 60 }],
      width: 1920,
      height: 1080,
      fps: 30,
      tokens: defaultBrandTokens,
      captions: {
        enabled: true,
        timingSource: "provider",
        style: CAPTION_STYLE_PRESETS.technical,
        cues: [
          {
            id: "cue",
            startFrame: 0,
            endFrame: 60,
            text: "Ship safely",
            words: [
              { text: "Ship", startFrame: 0, endFrame: 30 },
              { text: "safely", startFrame: 30, endFrame: 60 },
            ],
          },
        ],
      },
    });

    expect(html).toContain('data-caption-style="technical"');
    expect(html).toContain('data-caption-style-version="1"');
    expect(html).toContain("flex-direction:column");
    expect(html).toContain(
      'class="rs-caption-line" data-layout-allow-overlap data-layout-allow-occlusion',
    );
    expect(html).toContain("rs-caption-active");
    expect(html).toContain('data-start="1.000"');
    expect(html).toContain('data-duration="1.000"');
    expect(html).toContain('dir="auto"');
  });

  it("emits deterministic muted stock-video timing and cover layout", () => {
    const html = buildHyperframesCompositionHtml({
      scenes: [
        {
          id: "stock-video",
          templateId: "hf-opener",
          text: "Stock footage stays deterministic.",
          emphasis: [],
          background: {
            type: "video",
            url: "https://videos.example.test/clip.mp4?x=1&y=2",
            muted: false,
            stock: true,
          },
        },
      ],
      timeline: [
        { sceneId: "stock-video", startFrame: 30, durationFrames: 75 },
      ],
      width: 1080,
      height: 1920,
      fps: 30,
      tokens: defaultBrandTokens,
    });

    expect(html).toContain('id="scene-stock-video-stock-video"');
    expect(html).toContain(
      'src="https://videos.example.test/clip.mp4?x=1&amp;y=2"',
    );
    expect(html).toContain('data-start="1.000"');
    expect(html).toContain('data-duration="2.500"');
    expect(html).toContain('data-media-start="0"');
    expect(html).toContain('data-track-index="0"');
    expect(html).toContain("muted playsinline");
    const videoTag = html.match(
      /<video id="scene-stock-video-stock-video"[^>]+>/,
    )?.[0];
    expect(videoTag).toBeTruthy();
    expect(videoTag).toContain('data-start="1.000"');
    expect(videoTag).toContain('data-duration="2.500"');
    expect(videoTag).not.toContain("crossorigin");
    expect(html.indexOf(videoTag!)).toBeLessThan(
      html.indexOf('id="scene-stock-video"'),
    );
    expect(html).toContain(
      ".bg-video { width: 100%; height: 100%; object-fit: cover; }",
    );
    expect(html).not.toContain("<video loop");
  });

  it("serializes the shared fade, steady music, and SFX mix contract", () => {
    const html = buildHyperframesCompositionHtml({
      scenes: [
        {
          id: "s1",
          templateId: "hf-opener",
          text: "Audio stays clear.",
          emphasis: [],
        },
      ],
      timeline: [{ sceneId: "s1", startFrame: 30, durationFrames: 60 }],
      width: 1080,
      height: 1920,
      fps: 30,
      tokens: defaultBrandTokens,
      audioUrl: "/media/takes/voice.wav",
      musicUrl: "/music/tech-minimal.wav",
      musicVolume: 40,
      sfxCues: [{ url: "/sfx/pop.wav", startFrame: 45, volume: 0.3 }],
    });

    expect(html).toContain('data-role="voice"');
    expect(html).toContain('data-role="music"');
    const music = new DOMParser()
      .parseFromString(html, "text/html")
      .querySelector("audio#music");
    expect(music?.hasAttribute("loop")).toBe(true);
    expect(music?.getAttribute("data-loop")).toBe("true");
    expect(html).toContain('data-role="sfx"');
    expect(html).toContain('data-fade-in="11"');
    expect(html).toContain('"duckRatio":1');
    expect(html).toContain('"startFrame":30,"endFrame":90');
  });

  it("wires catalog templates with portrait-native production visuals", () => {
    const html = buildHyperframesCompositionHtml({
      scenes: [
        {
          id: "hook",
          templateId: "hf-kinetic-slam",
          text: "Ship ads that look expensive.",
          emphasis: ["expensive"],
          mood: "energetic",
        },
        {
          id: "cta",
          templateId: "hf-ig-follow",
          text: "Follow for drops.",
          emphasis: [],
          visual: "Follow",
          mood: "playful",
        },
      ],
      timeline: [
        { sceneId: "hook", startFrame: 0, durationFrames: 90 },
        { sceneId: "cta", startFrame: 90, durationFrames: 60 },
      ],
      width: 1080,
      height: 1920,
      fps: 30,
      tokens: { ...defaultBrandTokens, handle: "reelstudio" },
    });

    expect(html).toContain('data-catalog-block="caption-kinetic-slam"');
    expect(html).toContain("fx-stack");
    expect(html).toContain("fx-line-inner");
    expect(html).toContain("data-motion-scene");
    expect(html).toContain("Ship");
    expect(html).toContain('data-catalog-block="instagram-follow"');
    expect(html).toContain("fx-social-card");
    expect(html).toContain("/reel-runtime/gsap.min.js");
    expect(html).toContain("reelstudio");
  });

  it("keeps kinetic captions readable with motion stage", () => {
    const html = buildHyperframesCompositionHtml(
      {
        scenes: [
          {
            id: "hook",
            templateId: "hf-kinetic-slam",
            text: "One two three four.",
            emphasis: [],
            mood: "dramatic",
          },
        ],
        timeline: [{ sceneId: "hook", startFrame: 0, durationFrames: 90 }],
        width: 1080,
        height: 1920,
        fps: 30,
        tokens: defaultBrandTokens,
      },
      {},
    );

    expect(html).toContain("slam-stack");
    expect(html).toContain("fx-line-inner");
    expect(html).toContain("One");
    expect(html).toContain("gsap.timeline");
    expect(html).toContain('data-recipe="void-slash"');
  });

  it("supports a local motion runtime for offline producer renders", () => {
    const html = buildHyperframesCompositionHtml(
      {
        scenes: [
          {
            id: "hook",
            templateId: "hf-opener",
            text: "Local motion runtime.",
            emphasis: ["Local"],
          },
        ],
        timeline: [{ sceneId: "hook", startFrame: 0, durationFrames: 30 }],
        width: 1080,
        height: 1920,
        fps: 30,
        tokens: defaultBrandTokens,
      },
      {
        producerMode: true,
        runtimeUrl: "/_runtime/gsap.min.js",
      },
    );

    expect(html).toContain('src="/_runtime/gsap.min.js"');
    expect(html).toContain("data-reel-local-fonts");
    expect(html).toContain("/_runtime/geist-latin-wght-normal.woff2");
    expect(html).toContain("/_runtime/geist-mono-latin-wght-normal.woff2");
    expect(html).not.toContain("cdn.jsdelivr.net");
    expect(html).not.toContain("fonts.googleapis.com");
    expect(html).not.toContain("requestAnimationFrame");
  });

  it("renders only supplied chart values and attribution", () => {
    const html = buildHyperframesCompositionHtml({
      scenes: [
        {
          id: "chart",
          templateId: "hf-data-chart",
          text: "Activation rose after launch.",
          visual: "Activation by week",
          emphasis: [],
          chart: {
            labels: ["Week 1", "Week 2", "Week 3"],
            series: [{ label: "Activation", values: [42, 57, 63], unit: "%" }],
            sourceAttribution: "Source: audited product analytics",
          },
        },
      ],
      timeline: [{ sceneId: "chart", startFrame: 0, durationFrames: 90 }],
      width: 1080,
      height: 1920,
      fps: 30,
      tokens: defaultBrandTokens,
    });

    expect(html).toContain('data-catalog-block="data-chart"');
    expect(html).toContain("Week 1");
    expect(html).toContain("42%");
    expect(html).toContain("audited product analytics");
    expect(html).not.toContain("Monthly Revenue vs. Conversion Rate");
    expect(html).not.toContain("Internal analytics");
  });

  it("falls back to a statement when chart or metric inputs are missing", () => {
    const html = buildHyperframesCompositionHtml({
      scenes: [
        {
          id: "chart",
          templateId: "hf-data-chart",
          text: "Retention is improving without a verified data series.",
          emphasis: [],
        },
        {
          id: "money",
          templateId: "hf-money-count",
          text: "Customers are saving more time.",
          emphasis: [],
        },
      ],
      timeline: [
        { sceneId: "chart", startFrame: 0, durationFrames: 60 },
        { sceneId: "money", startFrame: 60, durationFrames: 60 },
      ],
      width: 1080,
      height: 1920,
      fps: 30,
      tokens: defaultBrandTokens,
    });

    expect(html).not.toContain('data-catalog-block="data-chart"');
    expect(html).not.toContain('data-catalog-block="apple-money-count"');
    expect(html).not.toContain("$10,000");
    expect(html).toContain("Retention");
    expect(html).toContain("Customers");
  });

  it("does not infer a website from a brand handle", () => {
    const html = buildHyperframesCompositionHtml({
      scenes: [
        {
          id: "outro",
          templateId: "hf-logo-outro",
          text: "Create your next release.",
          emphasis: [],
        },
      ],
      timeline: [{ sceneId: "outro", startFrame: 0, durationFrames: 60 }],
      width: 1080,
      height: 1920,
      fps: 30,
      tokens: { ...defaultBrandTokens, handle: "acme" },
    });

    expect(html).not.toContain("acme.com");
    expect(html).not.toContain("figma.com");
  });

  it.each(ORIENTATIONS)(
    "renders reviewed local-image carousels in %s preview and export markup",
    (orientation) => {
      const dimensions = dimsFor(orientation);
      const props = {
        scenes: [
          {
            id: `carousel-${orientation}`,
            templateId: "hf-carousel-circle-v1",
            text: "Your launch in three moments.",
            emphasis: ["three moments"],
            carouselImages: [
              "/media/first.png",
              "/media/second.png",
              "/media/third.png",
            ],
          },
        ],
        timeline: [
          {
            sceneId: `carousel-${orientation}`,
            startFrame: 0,
            durationFrames: 180,
          },
        ],
        ...dimensions,
        fps: 30,
        tokens: defaultBrandTokens,
        catalogRevision: CURRENT_HF_CATALOG_REVISION,
      };
      const preview = buildHyperframesCompositionHtml(props, {});
      const exported = buildHyperframesCompositionHtml(props, {
        producerMode: true,
        runtimeUrl: "/_runtime/gsap.min.js",
      });

      for (const html of [preview, exported]) {
        expect(html).toContain('data-catalog-block="carousel-circle-1"');
        expect(html.match(/data-carousel-card=/g)).toHaveLength(3);
        expect(html).toContain('src="/media/first.png"');
        expect(html).not.toContain("static.heygen.ai");
        expect(html).toContain("carouselCards.forEach");
      }
    },
  );

  it("requires supplied images and honors a saved catalog revision", () => {
    const base = {
      scenes: [
        {
          id: "carousel",
          templateId: "hf-carousel-vision-v1",
          text: "Saved gallery",
          emphasis: [],
          carouselImages: ["/a.png", "/b.png", "/c.png"],
        },
      ],
      timeline: [{ sceneId: "carousel", startFrame: 0, durationFrames: 180 }],
      width: 1080,
      height: 1920,
      fps: 30,
      tokens: defaultBrandTokens,
    };
    const current = buildHyperframesCompositionHtml({
      ...base,
      catalogRevision: CURRENT_HF_CATALOG_REVISION,
    });
    const retained = buildHyperframesCompositionHtml({
      ...base,
      catalogRevision: PREVIOUS_HF_CATALOG_REVISION,
    });
    const missingMedia = buildHyperframesCompositionHtml({
      ...base,
      scenes: [{ ...base.scenes[0], carouselImages: ["/a.png", "/b.png"] }],
      catalogRevision: CURRENT_HF_CATALOG_REVISION,
    });

    expect(current).toContain('data-catalog-block="carousel-vision-1"');
    expect(retained).not.toContain("data-carousel-card");
    expect(missingMedia).not.toContain("data-carousel-card");
  });
});

describe("mapScenesToEngineTemplates", () => {
  it.each([
    ["kinetic", "hf-opener"],
    ["placeholder", "hf-opener"],
    ["lottie", "hf-statement"],
    ["three", "hf-statement"],
    ["stat-reveal", "hf-stat"],
    ["icon-grid", "hf-list"],
    ["quote-card", "hf-quote"],
    ["emoji-punch", "hf-opener"],
  ])("migrates %s without requiring new media", (legacy, expected) => {
    expect(normalizeHfTemplateId(legacy)).toBe(expected);
    expect(
      getVideoEngine("hyperframes").capabilities.templates[expected]
        .requiredInputs,
    ).not.toContain("asset");
  });

  it("keeps supported HyperFrames scene ids unchanged", () => {
    const scenes = [
      {
        text: "Hello",
        templateId: "hf-opener",
        emphasis: [],
      },
    ] as AIScene[];
    expect(
      mapScenesToEngineTemplates(scenes, "hyperframes")[0].templateId,
    ).toBe("hf-opener");
  });

  it("migrates legacy picks without rewriting scene positions", () => {
    const scenes = [
      { text: "Hook", templateId: "kinetic", emphasis: [] },
      { text: "Stat", templateId: "stat-reveal", emphasis: [], visual: "10x" },
      { text: "Bye", templateId: "emoji-punch", emphasis: [] },
    ] as AIScene[];
    const mapped = mapScenesToEngineTemplates(scenes, "hyperframes");
    expect(mapped.map((s) => s.templateId)).toEqual([
      "hf-opener",
      "hf-stat",
      "hf-opener",
    ]);
  });
});

describe("personalizeCatalogHtml", () => {
  it("rewrites instagram follow brand fields", () => {
    const html = personalizeCatalogHtml("instagram-follow", {
      scene: { text: "Follow us", visual: "Follow", emphasis: [] },
      tokens: { ...defaultBrandTokens, handle: "acme" },
    });
    expect(html).toContain("@acme");
    expect(html).toContain("acme");
    expect(html).not.toContain("@heygen_official");
  });

  it("escapes user values inserted into markup", () => {
    const attack = '</script><script data-owned="true">alert(1)</script>';
    const html = personalizeCatalogHtml("instagram-follow", {
      scene: { text: "Follow us", visual: attack, emphasis: [] },
      tokens: { ...defaultBrandTokens, handle: attack },
    });

    expect(html).not.toContain(attack);
    expect(html).not.toContain('<script data-owned="true">');
    expect(html).toContain("&lt;/script&gt;");
  });

  it("escapes kinetic words embedded in executable script", () => {
    const html = personalizeCatalogHtml("caption-kinetic-slam", {
      scene: {
        text: "Ship </script><script>alert(1)</script> safely",
        emphasis: [],
      },
      tokens: defaultBrandTokens,
    });

    expect(html).not.toContain("</script><script>alert(1)</script>");
    expect(html).toContain("Ship");
  });

  it("rejects data-bound catalog blocks without factual inputs", () => {
    expect(() =>
      personalizeCatalogHtml("data-chart", {
        scene: { text: "Revenue increased", emphasis: [] },
        tokens: defaultBrandTokens,
      }),
    ).toThrow("structured chart data");

    expect(() =>
      personalizeCatalogHtml("apple-money-count", {
        scene: { text: "Revenue increased", emphasis: [] },
        tokens: defaultBrandTokens,
      }),
    ).toThrow("explicit numeric visual");
  });
});

it("emits valid CSS font strings without allowing style-element breakout and registers native timelines before seeking", () => {
  const html = buildHyperframesCompositionHtml(
    {
      scenes: [
        {
          id: "a",
          templateId: "hf-statement",
          text: "A readable headline",
          emphasis: [],
        },
      ],
      timeline: [{ sceneId: "a", startFrame: 0, durationFrames: 90 }],
      fps: 30,
      tokens: {
        ...defaultBrandTokens,
        fontFamily: "</style><script>bad()</script>",
      },
      captions: {
        enabled: true,
        timingSource: "imported",
        style: CAPTION_STYLE_PRESETS.editorial,
        cues: [{ id: "c", startFrame: 0, endFrame: 90, text: "Caption" }],
      },
    },
    { producerMode: true },
  );
  expect(html).not.toContain("</style><script>bad()");
  expect(html).not.toContain("font-family:&#39;");
  expect(html).not.toContain("window.addEventListener('load', boot)");
  expect(html).toContain("defaults: { force3D: false }");
});

it("overlaps only visual tails, preserving beat and audio timing for native handoffs", () => {
  const html = buildHyperframesCompositionHtml(
    {
      scenes: ["a", "b"].map((id) => ({
        id,
        templateId: "hf-statement",
        text: id,
        emphasis: [],
      })),
      timeline: [
        { sceneId: "a", startFrame: 0, durationFrames: 90 },
        { sceneId: "b", startFrame: 90, durationFrames: 90 },
      ],
      fps: 30,
      tokens: defaultBrandTokens,
    },
    { producerMode: true },
  );
  const document = new DOMParser().parseFromString(html, "text/html");
  const scenes = document.querySelectorAll(".scene");
  expect(scenes[0].getAttribute("data-duration")).toBe("3.650");
  expect(scenes[1].getAttribute("data-start")).toBe("3.000");
  expect(
    document
      .querySelector("[data-composition-id]")
      ?.getAttribute("data-duration"),
  ).toBe("6.000");
  expect(scenes[1].querySelector(".scene-handoff")?.getAttribute("style")).toBe(
    "--handoff:0",
  );
});

it("motion flow fits both sides of a cut and uses the same fade as the outgoing tail", () => {
  const read = (tokens: typeof defaultBrandTokens) => {
    const ids = ["a", "b", "c", "d", "e"];
    const starts = [0, 60, 90, 150, 162, 222];
    const html = buildHyperframesCompositionHtml({
      scenes: ids.map((id) => ({ id, templateId: "hf-statement", text: id, emphasis: [] })),
      timeline: ids.map((sceneId, i) => ({ sceneId, startFrame: starts[i]!, durationFrames: starts[i+1]! - starts[i]! })),
      fps: 30, tokens,
    }, { producerMode: true });
    return new DOMParser().parseFromString(html, "text/html").querySelectorAll<HTMLElement>(".scene-handoff");
  };
  const smooth = read({ ...defaultBrandTokens, motionFlow: "smooth" });
  expect(smooth[0]!.closest(".scene")?.getAttribute("data-duration")).toBe("2.190");
  expect(smooth[1]!.dataset.blend).toBe("0.190");
  expect(smooth[2]!.dataset.blend).toBe("0.190");
  expect(smooth[3]!.dataset.flow).toBe("cut");
  expect(smooth[4]!.dataset.blend).toBe("0.000");
  const reduced = read({ ...defaultBrandTokens, motionFlow: "punchy", reduceMotion: true });
  expect(reduced[1]!.dataset.flow).toBe("original");
  expect(reduced[1]!.dataset.blend).toBe("0.350");
});

it("limits draft paint reductions to preview and keeps producer output identical", () => {
  const props = {
    scenes: [
      {
        id: "draft",
        templateId: "hf-statement",
        text: "Retain this exact copy",
        emphasis: [],
      },
    ],
    timeline: [{ sceneId: "draft", startFrame: 0, durationFrames: 90 }],
    tokens: defaultBrandTokens,
  };
  const standard = buildHyperframesCompositionHtml(props);
  const draft = buildHyperframesCompositionHtml({
    ...props,
    previewQuality: "draft",
  });
  expect(draft).toContain("#root[data-grain]::before{display:none!important}");
  expect(standard).not.toContain(
    "#root[data-grain]::before{display:none!important}",
  );
  expect(
    buildHyperframesCompositionHtml(
      { ...props, previewQuality: "draft" },
      { producerMode: true },
    ),
  ).toBe(buildHyperframesCompositionHtml(props, { producerMode: true }));
});
it.each(ORIENTATIONS)(
  "keeps supplied recording cues and contained product media in %s",
  (orientation) => {
    const html = buildHyperframesCompositionHtml({
      preset: { id: "product-launch", version: "1.0.0" },
      scenes: [
        {
          id: "proof",
          templateId: "hf-opener",
          role: "screenshot-demo",
          text: "Review the supplied screen.",
          emphasis: [],
          motion: { recipeId: "media-device", version: "1.0.0" },
          background: {
            type: "video",
            url: "/media/proof.mp4",
            startSeconds: 2.5,
            muted: true,
          },
        },
      ],
      timeline: [{ sceneId: "proof", startFrame: 0, durationFrames: 150 }],
      ...dimsFor(orientation),
      fps: 30,
      tokens: defaultBrandTokens,
    });
    expect(html).toContain('data-media-start="2.5"');
    expect(html).toContain("object-fit: contain");
    expect(html).toContain("SUPPLIED VIDEO");
    expect(html).not.toContain("LIVE PRODUCT");
  },
);

describe("a presenter in the composition", () => {
  const props = {
    scenes: [
      {
        id: "a",
        templateId: "hf-statement",
        role: "statement",
        text: "Hello there",
        emphasis: [],
      },
      {
        id: "b",
        templateId: "hf-statement",
        role: "statement",
        text: "Second idea",
        emphasis: [],
      },
    ],
    timeline: [
      { sceneId: "a", startFrame: 0, durationFrames: 90 },
      { sceneId: "b", startFrame: 90, durationFrames: 90 },
    ],
    ...dimsFor("portrait"),
    fps: 30,
    tokens: {
      ...defaultBrandTokens,
      presenter: { character: "maya", placement: "corner", off: [1] },
    },
  } as unknown as Parameters<typeof buildHyperframesCompositionHtml>[0];
  const track = {
    mouth: [{ viseme: "ah" as const, start: 0.5, end: 0.9 }],
    blinks: [{ start: 1, end: 1.14 }],
    accents: [],
  };

  it("draws the presenter as timed pieces, hidden over the scene that turns it off", () => {
    const html = buildHyperframesCompositionHtml(props, {
      producerMode: true,
      presenterTrack: track,
    });
    expect(html).toContain("data-presenter-clip");
    // Scene 2 (3 s to 6 s) has the presenter off: no piece starts there.
    expect(html).not.toMatch(/data-presenter-clip[^>]*data-start="3\.000"/);
    expect(html).not.toContain("[data-presenter-clip]{visibility:hidden}");
  });

  it("has no presenter without a track, and the preview shows the pieces by time", () => {
    expect(
      buildHyperframesCompositionHtml(props, { producerMode: true }),
    ).not.toContain("data-presenter-clip");
    const preview = buildHyperframesCompositionHtml(props, {
      presenterTrack: track,
    });
    expect(preview).toContain("[data-presenter-clip]{visibility:hidden}");
    expect(preview).toContain("querySelectorAll('[data-presenter-clip]')");
  });
});

describe("the optional end tag", () => {
  const base = {
    scenes: [
      {
        id: "a",
        templateId: "hf-statement",
        role: "statement",
        text: "Hello there",
        emphasis: [],
      },
      {
        id: "b",
        templateId: "hf-statement",
        role: "statement",
        text: "Second idea",
        emphasis: [],
      },
    ],
    timeline: [
      { sceneId: "a", startFrame: 0, durationFrames: 90 },
      { sceneId: "b", startFrame: 90, durationFrames: 90 },
    ],
    ...dimsFor("portrait"),
    fps: 30,
  };
  const build = (endTag?: boolean) =>
    buildHyperframesCompositionHtml({
      ...base,
      tokens: { ...defaultBrandTokens, ...(endTag ? { endTag: true } : {}) },
    } as unknown as Parameters<typeof buildHyperframesCompositionHtml>[0]);

  it("is not in a video unless the person chose it", () => {
    expect(build()).not.toContain('class="clip end-tag"');
    expect(build(false)).not.toContain("Made with Reel Studio</div>");
  });

  it("is one second over the very end when chosen", () => {
    const html = build(true);
    // The video is 6 s long: the tag shows from 5 s to 6 s.
    expect(html).toMatch(
      /class="clip end-tag"[^>]*data-start="5\.000"[^>]*data-duration="1\.000"[^>]*>Made with Reel Studio</,
    );
  });
});
