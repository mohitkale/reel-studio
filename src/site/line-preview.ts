import { physicsMotion } from "../video/physics-motion";

// Only fixed, synthetic object tracks go to Pages. The visitor supplies the
// text in their browser and can take the compact storyboard into Studio.
export function linePreview() {
  const tracks = Object.fromEntries(
    (["dominoes", "bounce", "strike", "pendulum"] as const).map((preset) => [
      preset, physicsMotion({ preset, at: 0.35 }),
    ]),
  );
  return `<section id="try" class="line-preview" aria-labelledby="try-heading">
  <div>
    <h2 id="try-heading">Try a line</h2>
    <p>Make a five-second silent preview in your browser. Nothing to install. Your text stays on this device.</p>
    <noscript>Enable JavaScript to animate your line, or browse the videos below.</noscript>
    <form hidden autocomplete="off">
      <label for="opening">Your opening line</label>
      <input id="opening" dir="auto" required maxlength="48" value="What starts a chain reaction?" spellcheck="false">
      <label for="motion">Motion</label>
      <select id="motion">
        <option value="dominoes">Domino chain</option>
        <option value="bounce">Bouncing ball</option>
        <option value="strike">Twin towers of blocks</option>
        <option value="pendulum">Pendulum swing</option>
      </select>
      <div class="cta">
        <button class="button" type="submit">Play preview</button>
        <button class="button ghost" type="button" data-save>Save storyboard</button>
      </div>
      <p class="meta">Open the JSON in <a href="docs/SERIES.html#compile-a-compact-storyboard">Series</a> for voice and MP4 export.</p>
    </form>
  </div>
  <div data-player hidden>
    <div class="line-stage" aria-hidden="true">
      <div data-objects></div>
      <strong dir="auto"></strong>
    </div>
    <div class="line-controls">
      <input type="range" min="0" max="5" step="0.01" value="0" aria-label="Preview time in seconds">
      <span>0.0 / 5 s</span>
    </div>
  </div>
  <script type="application/json">${JSON.stringify(tracks).replace(/</g, "\\u003c")}</script>
  <script src="assets/physics.js" defer></script>
</section>`;
}
