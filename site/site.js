// Copy a code block without the button label.
document.querySelectorAll("[data-copy]").forEach((button) => {
  button.addEventListener("click", async () => {
    const code = button.parentElement.querySelector("code");
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "Copied";
    } catch {
      // Clipboard access can be blocked; select the text so Ctrl+C works.
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = "Press Ctrl+C";
    }
    setTimeout(() => (button.textContent = "Copy"), 2000);
  });
});

// The hero video starts by itself only where that costs little: a wide screen, no
// reduced-motion or data-saver setting, and after the page has finished loading.
// Elsewhere it shows its poster and the player's own controls.
const hero = document.querySelector(".hero-video");
if (
  hero &&
  matchMedia("(min-width: 900px)").matches &&
  !matchMedia("(prefers-reduced-motion: reduce)").matches &&
  !(navigator.connection && navigator.connection.saveData)
) {
  window.addEventListener("load", () => {
    setTimeout(() => hero.play().catch(() => {}), 1500);
  });
}

// These templates contain only bundled, build-time Series previews. Loading
// them on demand keeps the initial page still and the kit off the network.
let stopStory;
document.querySelectorAll("[data-story]").forEach((card) => {
  const stage = card.querySelector(".story-stage");
  const poster = stage.querySelector("img");
  const play = card.querySelector("[data-play]");
  const still = card.querySelector("[data-still]");
  const seek = card.querySelector("input");
  const status = card.querySelector('[role="status"]');
  const duration = Number(seek.max);
  let frames = [];
  let tick;
  let position = 0;
  let loading = false;
  let wantsPlay = false;
  card.querySelector("[data-controls]").hidden = false;

  function pause() {
    wantsPlay = false;
    cancelAnimationFrame(tick);
    tick = undefined;
    play.textContent = position >= duration ? "Replay story" : "Play story";
  }
  function reset(message = "") {
    pause();
    frames.forEach(({ frame }) => frame.remove());
    frames = [];
    loading = false;
    position = seek.valueAsNumber = 0;
    still.hidden = true;
    poster.hidden = false;
    play.removeAttribute("aria-disabled");
    play.textContent = "Play story";
    status.textContent = message;
  }
  function draw(time) {
    position = Math.min(time, duration);
    seek.valueAsNumber = position;
    const active = frames.findLast((item) => item.start <= position);
    for (const item of frames) item.frame.hidden = item !== active;
    const win = active.frame.contentWindow;
    // Hold the final map before the exit fade when playback or a seek ends.
    win.PREVIEW.seek(Math.min(position, duration - 0.45) - active.start);
    if (win.COMPOSE_ERRORS?.length) throw Error("Failed to draw scene.");
  }
  function failed() {
    reset("Preview unavailable. Read the narration below or try again.");
  }
  async function prepare() {
    if (frames.length) return;
    loading = true;
    play.setAttribute("aria-disabled", "true");
    status.textContent = "Loading preview…";
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const templates = stage.querySelectorAll(
      'template[data-reduced="' + reduced + '"]',
    );
    await Promise.all(
      [...templates].map(
        (template, index) =>
          new Promise((resolve, reject) => {
            const frame = document.createElement("iframe");
            frame.title =
              card.querySelector("h3").textContent + " · Scene " + (index + 1);
            frame.tabIndex = -1;
            frame.style.visibility = "hidden";
            const timer = setTimeout(reject, 12000);
            frame.onload = async () => {
              try {
                const win = frame.contentWindow;
                if (
                  !win.PREVIEW ||
                  win.PREVIEW_FAILED ||
                  win.COMPOSE_ERRORS?.length
                )
                  throw Error("Missing local kit.");
                await win.document.fonts.ready;
                clearTimeout(timer);
                resolve();
              } catch (err) {
                clearTimeout(timer);
                reject(err);
              }
            };
            // A missing add-on can leave an otherwise valid but empty player.
            frame.srcdoc = template.content.textContent.replace(
              "<head>",
              '<head><script>window.addEventListener("error",function(){window.PREVIEW_FAILED=true},true)</script>',
            );
            frames.push({ frame, start: Number(template.dataset.start) });
            stage.append(frame);
          }),
      ),
    );
    for (const { frame } of frames) frame.style.visibility = "";
    loading = still.hidden = false;
    play.removeAttribute("aria-disabled");
    poster.hidden = true;
    status.textContent = "";
  }
  play.addEventListener("click", async () => {
    if (loading) return;
    if (tick !== undefined) return pause();
    stopStory?.();
    stopStory = pause;
    wantsPlay = true;
    try {
      await prepare();
      if (!wantsPlay) return draw(seek.valueAsNumber);
      if (position >= duration) position = 0;
      const start = performance.now() - position * 1000;
      play.textContent = "Pause story";
      function advance(now) {
        try {
          draw(Math.max(0, (now - start) / 1000));
          if (position >= duration) return pause();
          tick = requestAnimationFrame(advance);
        } catch {
          failed();
        }
      }
      tick = requestAnimationFrame(advance);
    } catch {
      failed();
    }
  });
  seek.addEventListener("input", async () => {
    pause();
    if (loading) return;
    try {
      await prepare();
      draw(seek.valueAsNumber);
    } catch {
      failed();
    }
  });
  still.addEventListener("click", () => {
    reset();
    play.focus();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
});
