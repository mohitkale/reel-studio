import path from "node:path";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { SERIES_FRAMES, type SeriesAspect } from "@/series/aspect";
import type { SeriesEpisode, SeriesTimeline } from "@/series/schema";
import type { SeriesProjectInput } from "@/series/project";
import { VIS_RATE } from "@/series/visemes";
import { illustratedPlan } from "./illustrated";

const source = (file: string) => readFileSync(
  path.resolve("src/engines/hyperframes/double-coffee", file), "utf8",
);

export function cafePage(
  episode: SeriesEpisode, timeline: SeriesTimeline, aspect: SeriesAspect,
  options: { scale?: number; audio?: boolean; preview?: { offset: number; length: number } } = {},
) {
  const { w, h, safe } = SERIES_FRAMES[aspect];
  const vertical = aspect === "9:16", square = aspect === "1:1";
  const scale = Math.min(1, options.scale || 1);
  const width = 2*Math.round(w*scale/2), height = 2*Math.round(h*scale/2);
  const length = options.preview?.length ?? timeline.total;
  const data = {
    ...illustratedPlan(episode,timeline), visRate: VIS_RATE, vertical, square, safe,
    offset: options.preview?.offset ?? 0, length,
  };
  const world = !!episode.world;
  const routine = episode.scenes.some(scene=>scene.world?.routine)
    ? [source("../../../video/routine-motion.js"),source("../world/routine.js")].join("\n")
    : "";
  const story = episode.scenes.some(scene => scene.world?.storytime)
    ? ["motion","rooms","portrait","props","actor","body","ensemble","stage"].map(name=>source("../storytime/"+name+".js")).join("\n")
    : "";
  let svg = source(world ? "../world/world.svg" : "cafe.svg");
  if (vertical) {
    svg = svg.replace('viewBox="0 0 1920 1080"', 'viewBox="0 0 1080 1920"')
      .replace('<g id="camera">','<g id="detailView" clip-path="url(#detailMask)"><g id="camera">')
      .replace('<g id="lesson"', `</g>
        <g id="overview"><rect y="1056" width="1080" height="864" fill="#193d44" stroke="none"/>
        <use href="#world" transform="translate(0 1312) scale(.5625)"/>
        <path d="M0 1060H1080M0 1312H1080" stroke="#ffbd6c" stroke-width="9"/></g>
        <g id="lesson"`);
  }
  // Data is serialized once, never inserted as markup by the animation.
  const json = JSON.stringify(data).replaceAll("<","\\u003c");
  const gsap = options.preview
    ? "<script>" + readFileSync("public/reel-runtime/gsap.min.js", "utf8") + "\n</script>"
    : '<script src="gsap.min.js"></script>';
  return `<!doctype html><html><head><meta charset="utf-8">
    <meta name="series-aspect" content="${aspect}"><meta name="series-art" content="cafe">
    <style>
      body { margin:0; overflow:hidden; background:#193d44; }
      main { width:${width}px; height:${height}px; position:relative; overflow:hidden; transform-origin:0 0; }
      section { position:absolute; inset:0; width:${w}px; height:${h}px; transform-origin:0 0; transform:scale(${scale});
        font:900 36px "Arial Rounded MT Bold","Arial Black",sans-serif; }
      section > svg { display:block; width:100%; height:100%; }
      #caption { position:absolute; ${vertical?"top:1186px;left:510px;transform:translate(-50%,-50%)":`bottom:${square?202:65}px;left:50%;transform:translateX(-50%)`};
        display:flex; align-items:center; width:max-content; box-sizing:border-box; max-width:${vertical?76:84}%; text-align:center; overflow-wrap:anywhere;
        color:#fff4d8; background:#271e32; font-size:${square?36:52}px; padding:13px 38px 16px 30px;
        border-radius:30px; box-shadow:0 7px 0 #170b2444; border:3px solid #ffffff42; }
      #caption::before { content:""; flex:none; width:18px; height:18px; border-radius:50%;
        margin-right:20px; background:var(--accent); }
      #caption:empty { display:none; }
      ${episode.world?.credit ? source("../world/credit.css") : ""}
    </style>${gsap}</head><body>
    <main id="root" data-composition-id="main" data-width="${width}" data-height="${height}" data-start="0" data-duration="${length}">
      <section>${svg}<div id="caption"></div></section>
      ${options.audio?'<audio id="mix" src="cafe.wav" data-start="0" data-duration="'+length+'" data-track-index="20" data-volume="1"></audio>':""}
    </main>
    <script>(() => {
      const data = ${json};
      window.CAFE_SHOTS=data.shots;
      ${source("cast.js")}
      ${source("shared.js")}
      ${episode.world?.credit ? source("../world/credit.js") : ""}
      ${story}
      ${routine}
      ${world ? ["sets","movement","views","hands","rig","ragdoll","handling","crowd","runtime"].map(name=>source("../world/"+name+".js")).join("\n") : source("runtime.js")}
      ${source("timeline.js")}
      ${options.preview ? `
      const root=el("root");
      function fitPage(){
        const k=Math.min(innerWidth/${w},innerHeight/${h});
        root.style.transform="translate("+(innerWidth-${w}*k)/2+"px,"+(innerHeight-${h}*k)/2+"px) scale("+k+")";
      }
      fitPage();
      addEventListener("resize",fitPage);
      window.PREVIEW={dur:data.length,seek:seconds=>draw(data.offset+Math.max(0,Math.min(seconds,data.length-.001)))};
      ` : ""}
    })();</script></body></html>`;
}

export function writeCafeProject(input: SeriesProjectInput) {
  const { dir, episode, timeline, audioPath } = input;
  const aspect = input.aspect ?? episode.episode.aspect ?? "16:9";
  mkdirSync(dir, { recursive:true });
  copyFileSync("public/reel-runtime/gsap.min.js",path.join(dir,"gsap.min.js"));
  const dest = path.join(dir,"cafe.wav");
  if (audioPath && path.resolve(audioPath)!==path.resolve(dest)) copyFileSync(audioPath,dest);
  const html = cafePage(episode,timeline,aspect,{scale:input.scale,audio:!!audioPath});
  const index = path.join(dir,"index.html");
  writeFileSync(index,html);
  return index;
}
