import path from "node:path";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dialogue, duration } from "@/engines/hyperframes/double-coffee/dialogue";
import { sound, stage } from "@/engines/hyperframes/double-coffee/stage";
import { monoWav } from "@/series/voice";
import { renderHyperframesProjectDir } from "@/library/hyperframes-render";
import { seriesProducerEnv } from "@/library/series-render";

async function main() {
  const folder = path.resolve("out/double-coffee");
  const projectDir = path.join(folder, "project");
  mkdirSync(projectDir, { recursive: true });
  const lines = await dialogue(folder);
  const scene = stage(lines);
  const data = {
    ...scene,
    duration,
    lines: lines.map(({ at, end, text, mouth, speaker }) => ({ at, end, text, mouth, speaker })),
  };
  const source = (file: string) => readFileSync(path.resolve("src/engines/hyperframes/double-coffee", file), "utf8");
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
    <style>
      body { margin:0; background:#f6b772; }
      main { position:relative; width:1920px; height:1080px; overflow:hidden;
        font:900 36px "Arial Rounded MT Bold", "Arial Black", sans-serif; }
      svg { display:block; width:100%; height:100%; }
      #caption { position:absolute; bottom:58px; left:50%; transform:translateX(-50%);
        display:flex; align-items:center; white-space:nowrap; color:#fff4d8; background:#271e32;
        font-size:52px; padding:13px 38px 16px 30px; border-radius:30px;
        box-shadow:0 7px 0 #170b2444; border:3px solid #ffffff42; }
      #caption::before { content:""; width:18px; height:18px; border-radius:50%;
        margin-right:20px; background:var(--accent); }
      #caption:empty { display:none; }
    </style><script src="gsap.min.js"></script></head>
    <body><main data-composition-id="main" data-width="1920" data-height="1080"
      data-start="0" data-duration="${duration}">
      ${source("cafe.svg")}<div id="caption"></div>
      <audio id="mix" src="mix.wav" data-start="0" data-duration="${duration}" data-track-index="20" data-volume="1"></audio>
    </main>
    <script>(() => {
      const data = ${JSON.stringify(data).replaceAll("<", "\\u003c")};
      ${source("cast.js")}
      ${source("action.js")}
    })();</script></body></html>`;
  copyFileSync("public/reel-runtime/gsap.min.js", path.join(projectDir, "gsap.min.js"));
  writeFileSync(path.join(projectDir, "mix.wav"), monoWav(sound(lines, scene)));
  writeFileSync(path.join(projectDir, "index.html"), html);
  if (process.argv.includes("--project-only")) return;
  let next = 0;
  await renderHyperframesProjectDir({
    projectDir,
    outputPath: path.join(folder, "double-coffee.mp4"),
    quality: "standard",
    fps: 30,
    // Keep SVG on the screenshot path across Chrome versions with different
    // experimental drawElementImage APIs.
    env: { ...seriesProducerEnv(), PRODUCER_FORCE_SCREENSHOT: "true" },
    onProgress: (progress) => {
      const percent = Math.round(progress * 100);
      if (percent >= next) {
        console.log("Rendering", percent + "%");
        next = percent + 10;
      }
    },
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
