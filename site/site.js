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

// Match only legacy fragments emitted by the builder, including topic links.
function followFilmLink() {
  let id;
  try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
  const target = document.getElementById(id);
  if (!target) return;
  if (target.classList.contains("old-film")) {
    location.replace(target.href);
    return;
  }
  if (target.closest("[data-kind][hidden]")) {
    filterFilms("all");
    target.scrollIntoView();
  }
}
const filters = document.querySelector(".filters");
function filterFilms(kind) {
  filters.querySelectorAll("button").forEach(button =>
    button.setAttribute("aria-pressed", String(button.dataset.filter === kind)));
  document.querySelectorAll("[data-kind]").forEach(section => {
    section.hidden = kind !== "all" && section.dataset.kind !== kind;
    if (section.hidden) section.querySelectorAll("video").forEach(player => player.pause());
  });
}
if (filters) {
  filters.hidden = false;
  filters.addEventListener("click", event => {
    const kind = event.target.closest("[data-filter]")?.dataset.filter;
    if (kind) filterFilms(kind);
  });
  // A second click on the same fragment does not fire hashchange.
  document.querySelectorAll('.ideas a[href^="#"]').forEach(link => {
    link.addEventListener("click", () => {
      if (link.hash === location.hash) followFilmLink();
    });
  });
  window.addEventListener("hashchange", followFilmLink);
  followFilmLink();
}

// Keep native playback without JS. A single button covers each native player
// until the first play request. The same local poster is reused from cache.
document.querySelectorAll(".film-play").forEach(button => {
  const video = button.parentElement.querySelector("video");
  button.style.backgroundImage = "url(" + JSON.stringify(video.poster) + ")";
  button.hidden = false;
  video.tabIndex = -1;
  const reveal = () => {
    button.hidden = true;
    video.removeAttribute("tabindex");
  };
  video.addEventListener("play", reveal);
  video.addEventListener("error", reveal);
  button.addEventListener("click", () => {
    reveal();
    video.focus({preventScroll:true});
    video.play().catch(() => { video.controls = true; });
  });
});

// A short, silent gesture from the actual film. The MP4 stays unloaded.
const glance = document.querySelector(".demo-reel .screen, .spotlight .film-play, #storytime #they-need-the-box .film-play, .doc-paths a, .return");
if (glance && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const base = glance.closest(".doc") ? "../" : "";
  const film = glance.closest(".spotlight, .return") ? "special-delivery" : "they-need-the-box";
  const strip = new Image();
  strip.alt = "";
  strip.src = base + "assets/" + film + "-strip.webp";
  const video = glance.querySelector("video");
  strip.decode().then(() => {
    if (glance.hidden || (video && !video.paused) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const frame = document.createElement("span");
    frame.className = "glance";
    frame.setAttribute("aria-hidden","true");
    frame.append(strip);
    glance.append(frame);
    video?.addEventListener('play', () => frame.remove(), { once: true });
    const motion = strip.animate(Array.from({length:16}, (_,i) => ({
      transform: "translate(" + (-25 * (i % 4)) + "%," + (-25 * Math.floor(i/4)) + "%)",
      easing: "steps(1, end)",
    })), {duration: 1900});
    motion.onfinish = () => frame.remove();
  }).catch(() => { /* Keep the still poster. */ });
}

// A file URL cannot fetch a sibling JSON file or reliably use download on it.
// Load the generated copies only when the site is opened straight from disk.
const localLinks = document.querySelectorAll('a[download][href^="storyboards/"]');
const localFiles = location.protocol === "file:" && localLinks.length
  ? new Promise(resolve => {
      const script = document.createElement("script");
      script.src = "assets/offline.js";
      script.onload = () => resolve(window.reelFiles);
      script.onerror = () => resolve({boards: {}, captions: {}});
      document.head.append(script);
    })
  : null;
if (localFiles) {
  // Chrome also isolates neighbouring VTT files. Keep the real track URL
  // until captions are requested, and retry from memory only on failure.
  document.querySelectorAll("track[kind=captions]").forEach(track => {
    const fallback = async () => {
      const name = track.src.split("/").pop();
      const text = (await localFiles).captions[name];
      if (text) track.src = URL.createObjectURL(new Blob([text], {type: "text/vtt"}));
    };
    if (track.readyState === HTMLTrackElement.ERROR) fallback();
    else track.addEventListener("error", fallback, { once: true });
  });
  localLinks.forEach(link => link.addEventListener("click", async event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const text = (await localFiles).boards[link.download];
    if (!text) {
      location.href = link.href;
      return;
    }
    const save = document.createElement("a");
    save.href = URL.createObjectURL(new Blob([text], {type: "application/json"}));
    save.download = link.download;
    save.click();
    setTimeout(() => URL.revokeObjectURL(save.href), 1000);
  }));
}

async function readBoard(link) {
  if (localFiles) return (await localFiles).boards[link.download];
  const response = await fetch(link.href);
  if (!response.ok) throw new Error("Could not load the storyboard.");
  return response.text();
}

document.querySelectorAll("[data-board]").forEach(button => {
  const link = button.closest("article").querySelector("a[download]");
  button.hidden = false;
  button.addEventListener("click", async () => {
    try {
      const text = await readBoard(link);
      JSON.parse(text);
      await navigator.clipboard.writeText(text);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Use the download link";
      link.focus();
    }
    setTimeout(() => { button.textContent = "Copy JSON"; }, 2500);
  });
});

// Only a deliberate play request should fetch an episode or YouTube.
const hero=document.querySelector(".hero-video");
const playHero=document.querySelector(".premiere");
if(hero && playHero){
  hero.controls=false;
  playHero.hidden=false;
  playHero.addEventListener("click",()=>{
    playHero.hidden=true;
    hero.controls=true;
    hero.play().catch(()=>{hero.controls=true;});
    hero.focus({preventScroll:true});
  });
}
const players = document.querySelectorAll("video, audio");
players.forEach((player) => {
  const status = document.createElement("span");
  status.className = "media-status";
  status.setAttribute("role", "status");
  player.after(status);
  let timer;
  function clearStatus() {
    clearTimeout(timer);
    status.replaceChildren();
  }
  function retry(message) {
    clearStatus();
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Retry";
    button.addEventListener("click", () => {
      clearStatus();
      player.focus();
      player.load();
      player.play().catch(() => {
        if (player.error) retry("Preview unavailable.");
      });
    });
    status.append(message + " ", button);
  }
  function waiting() {
    clearStatus();
    timer = setTimeout(() => {
      if (!player.paused) retry("Taking a while to load.");
    }, 5000);
  }
  player.addEventListener("play", () => {
    players.forEach((other) => { if (other !== player) other.pause(); });
    waiting();
  });
  player.addEventListener("waiting", waiting);
  player.addEventListener("playing", clearStatus);
  player.addEventListener("pause", () => { if (!player.error) clearStatus(); });
  player.addEventListener("error", () => retry("Preview unavailable."));
});
document.querySelectorAll("button[data-share]").forEach(button=>{
  button.hidden=false;
  button.addEventListener("click",async()=>{
    const url=new URL(location.href);
    url.search="";
    url.hash=button.dataset.share;
    try{
      if(navigator.share)await navigator.share({title:button.closest("article").querySelector("h2,h3").textContent,url:url.href});
      else {
        await navigator.clipboard.writeText(url.href);
        button.textContent="Link copied";
        setTimeout(()=>button.textContent="Share ↗",2000);
      }
    }catch(error){
      if(error.name!=="AbortError")window.prompt("Copy this link",url.href);
    }
  });
});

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

document.querySelectorAll(".line-preview").forEach((section) => {
  const renderer = window.COMPOSE_ELEMENTS?.physics;
  if (!renderer) return;
  const tracks = JSON.parse(section.querySelector('script[type="application/json"]').textContent);
  const form = section.querySelector("form");
  const input = form.querySelector("#opening");
  const motion = form.querySelector("select");
  const play = form.querySelector('[type="submit"]');
  const save = form.querySelector("[data-save]");
  const player = section.querySelector("[data-player]");
  const title = player.querySelector("strong");
  const stage = player.querySelector("[data-objects]");
  const seek = player.querySelector("input");
  const clock = player.querySelector("span");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let tick, draw;
  function pause() {
    if (tick !== undefined) cancelAnimationFrame(tick);
    tick = undefined;
    play.textContent = seek.valueAsNumber >= 5 ? "Replay preview" : "Play preview";
  }
  function show(time) {
    seek.valueAsNumber = time;
    clock.textContent = time.toFixed(1) + " / 5 s";
    draw(time);
    const amount = reduced.matches ? 0 : Math.max(0, 1 - time / 0.4) ** 3;
    title.style.transform = "translateY(" + amount * 16 + "%)";
  }
  function resetLine() {
    show(0);
    pause();
    const line = input.value.trim();
    title.textContent = line;
    title.style.fontSize = line.length > 30 ? "4.6cqw" : "5.6cqw";
    play.disabled = save.disabled = !line;
  }
  function resetMotion() {
    const element = { motion: tracks[motion.value], floor: 906, scale: 1.26 };
    // Only the renderer's fixed shapes go through HTML. Visitor text is a text node.
    stage.innerHTML = renderer.markup(element);
    const svg = stage.querySelector("svg");
    svg.setAttribute("viewBox", "0 0 1920 1080");
    draw = renderer.setup(stage, element);
    resetLine();
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (tick !== undefined) return pause();
    if (!input.value.trim()) return;
    stopStory?.();
    stopStory = pause;
    const position = seek.valueAsNumber;
    const start = performance.now() - (position >= 5 ? 0 : position * 1000);
    play.textContent = "Pause preview";
    function advance(now) {
      const time = Math.max(0, Math.min(5, (now - start) / 1000));
      show(time);
      if (time >= 5) return pause();
      tick = requestAnimationFrame(advance);
    }
    tick = requestAnimationFrame(advance);
  });
  input.addEventListener("input", resetLine);
  motion.addEventListener("change", resetMotion);
  seek.addEventListener("input", () => {
    show(seek.valueAsNumber);
    pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  save.addEventListener("click", () => {
    const line = input.value.trim();
    if (!line) return;
    const board = {
      version: 1, title: line, format: "16:9", seed: 24,
      pack: { id: "recipe-explainer", version: 1 },
      scenes: [{
        type: "hook", headline: line, narration: line, durationHint: 5,
        staging: { physics: { preset: motion.value, at: tracks[motion.value].at } },
      }],
    };
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(board, null, 2)], { type: "application/json" }));
    link.download = "my-opening.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  resetMotion();
  form.hidden = player.hidden = false;
});

document.querySelectorAll(".tutorial").forEach((section) => {
  const player = section.querySelector("[data-embed]");
  section.querySelectorAll("a[data-start], a[data-playlist]").forEach((link) => {
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      document.querySelectorAll("video").forEach(video=>video.pause());
      const list=link.dataset.playlist;
      const url=new URL(list?"https://www.youtube-nocookie.com/embed/videoseries":player.dataset.embed);
      if(list) url.searchParams.set("list",list);
      else url.searchParams.set("start",link.dataset.start);
      url.searchParams.set("autoplay", "1");
      url.searchParams.set("playsinline", "1");
      const frame = document.createElement("iframe");
      frame.title = list?"Reel Studio playlist":"Make your first Short · Reel Studio tutorials";
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.src = url.href;
      player.replaceChildren(frame);
      frame.focus({ preventScroll: true });
      player.scrollIntoView({ block: "nearest" });
    });
  });
});
