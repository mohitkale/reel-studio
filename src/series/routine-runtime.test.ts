// @vitest-environment jsdom
import { runInNewContext } from "node:vm";
import { expect,it } from "vitest";
import { cafePage } from "@/engines/hyperframes/double-coffee/page";
import { compileSeries } from "./compile";
import { draftTimeline } from "./draft";
import holi from "../../examples/series/storyboards/the-last-white-kurta.json";
import salsa from "../../examples/series/storyboards/one-more-turn.json";

// Exercise the bundled seek API against an in-memory DOM. No browser, network,
// audio, renderer, screenshot or file output.
function player(input:unknown,format:"9:16"|"16:9"){
  const {episode}=compileSeries(input);
  const timing=draftTimeline(episode);
  const page=cafePage(episode,timing,format,{preview:{offset:0,length:timing.total}});
  document.body.innerHTML=page.slice(page.indexOf("<main"),page.indexOf("</main>")+7);
  const script=page.slice(page.lastIndexOf("<script>")+8,page.lastIndexOf("</script>"));
  const window:{PREVIEW?:{seek:(at:number)=>void}}={};
  runInNewContext(script,{document,window,innerWidth:640,innerHeight:360,
    gsap:{timeline:()=>({to:()=>{}})},addEventListener:()=>{}});
  return (seconds:number)=>{
    window.PREVIEW!.seek(seconds);
    const svg=document.querySelector("svg")!.innerHTML;
    expect(svg).not.toMatch(/NaN|Infinity|undefined/);
    return svg;
  };
}

it("seeks into an insert on the world rig and preserves the speech overlay",()=>{
  const seek=player({...salsa,voice:{enabled:true},captions:"auto"},"16:9");
  const caption=document.getElementById("caption")!;
  expect(caption.textContent).toBe(""); // Default lead-in precedes the first line.
  seek(.5);
  expect(caption.textContent!.length).toBeGreaterThan(0);
  const hand=seek(12.6);
  expect(caption.textContent).toBe("");
  seek(2);
  expect(seek(12.6)).toBe(hand);
});

it("keeps Storytime marks through cuts and reconstructs seeded splashes on reverse seek",()=>{
  const seek=player(holi,"9:16");
  expect(document.getElementById("overview")).toBeTruthy();
  const splash=seek(25.25);
  expect(splash).toContain("#be46e3");
  expect(document.getElementById("routineNear")!.childElementCount).toBeGreaterThan(0);
  expect(seek(29.5)).toContain("#be46e3");
  expect(seek(1)).not.toContain("#be46e3");
  expect(seek(25.25)).toBe(splash);
});

it("retains the blocking prop without particles",()=>{
  const source=structuredClone(holi);
  Object.assign(source.scenes[0]!.staging.world.routine,{quality:"off"});
  const seek=player(source,"9:16");
  expect(seek(12)).toContain("#ed4270");
  expect(seek(26)).not.toContain("#be46e3");
});
