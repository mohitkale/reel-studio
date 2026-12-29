export const playlist = "PLT835YydSNYk";
const usage = "ryZNl-6sq8k";
const watch = `https://www.youtube.com/watch?v=${usage}&amp;list=${playlist}`;

export function tutorial() {
  const chapters = [
    [24, "Setup"],
    [55, "Paste a quiz"],
    [75, "Preview"],
    [94, "Export"],
  ] as const;
  return `<section class="tutorial" id="tutorial" aria-labelledby="tutorial-title">
  <div class="lesson">
    <p class="eyebrow">Watch the walkthrough</p>
    <h2 id="tutorial-title">Make your first Short</h2>
    <p>Follow Mohit from two rows in a spreadsheet to a narrated quiz, complete with a countdown and a vertical MP4.</p>
    <div class="chapters">${chapters.map(([time, label]) =>
      `<a href="${watch}&amp;t=${time}s" data-start="${time}"><span>${Math.floor(time / 60)}:${String(time % 60).padStart(2, "0")}</span> ${label}</a>`
    ).join("")}</div>
    <a class="playlist" href="https://www.youtube.com/playlist?list=${playlist}" data-playlist="${playlist}">Play the full Reel Studio playlist ▷</a>
  </div>
  <div>
    <div class="watch" data-embed="https://www.youtube-nocookie.com/embed/${usage}?list=${playlist}">
      <a href="${watch}" data-start="0">
        <span class="sr-copy">Play Make your first Short on YouTube</span>
        <span class="quiz" aria-hidden="true"><small>QUICK QUIZ</small>I have a space bar but no drinks. What am I?
          <b>A　Keyboard</b><b>B　Piano</b><b>C　Desk</b>
        </span>
        <span class="lesson-art" aria-hidden="true">My first<br>Short<em>Free &amp; local</em></span>
        <span class="play-mark" aria-hidden="true"></span>
        <span class="runtime">2:07</span>
      </a>
    </div>
    <p class="source"><a href="${watch}">Quiz demo ↗</a> · <a href="https://www.youtube.com/watch?v=YPa8ZEuMzFI&amp;list=${playlist}">Coffee Trick reel ↗</a> · <a href="https://www.youtube.com/playlist?list=${playlist}">All videos ↗</a></p>
  </div>
</section>`;
}
