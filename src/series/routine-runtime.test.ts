// @vitest-environment jsdom
import { runInNewContext } from "node:vm";
import { expect,it } from "vitest";
import { worldPlan } from "@/engines/hyperframes/world/performance";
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

it("motion flow glides into tracking repeatably while preserving hand inserts", () => {
  const lens = () => document.getElementById("camera")!.getAttribute("transform");
  const original = player(salsa, "16:9");
  original(9.1);
  const cut = lens();
  original(12.2);
  const hands = lens();
  const smooth = player({ ...salsa, motionFlow: "smooth" }, "16:9");
  smooth(9.1);
  const mid = lens();
  expect(mid).not.toBe(cut);
  smooth(12.2);
  expect(lens()).toBe(hands);
  smooth(9.1);
  expect(lens()).toBe(mid);
});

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

it("uses a single opaque head through the double turn",()=>{
  const seek=player(salsa,"16:9");
  for(const t of [15.75,16.33,17.1,17.3]){
    seek(t);
    const head=["Front","Profile","Back"].map(view=>document.getElementById("hero1"+view)!);
    const visible=head.filter(node=>node.getAttribute("display")!=="none");
    expect(visible).toHaveLength(1);
    expect(visible[0]!.hasAttribute("opacity")).toBe(false);
  }
});

it("reconstructs the turning cheek and limb layers when scrubbing backwards",()=>{
  const seek=player(salsa,"16:9");
  const profile=seek(15.77);
  const cheek=document.getElementById("hero1Cheek")!;
  const projected=cheek.getAttribute("transform");
  expect(document.getElementById("hero1Profile")!.getAttribute("display")).toBe("inline");
  expect(document.getElementById("hero1SideHair")!.getAttribute("display")).toBe("inline");
  expect(document.getElementById("hero1SideFace")!.getAttribute("clip-path")).toBe("url(#hero1Window)");
  expect(document.getElementById("hero1SideEar")!.getAttribute("transform")).not.toBe(projected);
  seek(16.5);
  expect(cheek.getAttribute("transform")).not.toBe(projected);
  expect(seek(15.77)).toBe(profile);
});

it("hides the kurta buttons on the rear drawing and restores them on the landing",()=>{
  const seek=player(holi,"9:16");
  const buttons=()=>document.querySelectorAll('#storyCast circle[r="9"][fill="#2e617f"]').length;
  seek(8);
  expect(buttons()).toBe(3);
  seek(9);
  expect(buttons()).toBe(0);
  seek(10);
  expect(buttons()).toBe(3);
});

it("shows the offered pinch and frames the first shirt mark during the powder exchange",()=>{
  const {episode}=compileSeries(holi);
  const scene=worldPlan(episode,draftTimeline(episode)).shots[0]!;
  const mark=scene.emissions![scene.routine!.effects.findIndex(e=>e.at===45)]!;
  const seek=player(holi,"9:16");
  seek(21.9);
  const pocket=document.getElementById("storyCast")!.innerHTML;
  expect(pocket).toContain("#f55397");
  expect(pocket).not.toContain("#be46e3");
  seek(22.5);
  const camera=document.getElementById("camera")!.getAttribute("transform")!;
  const [,x,y,scale]=camera.match(/translate\(([^ ]+) ([^)]+)\).*scale\(([^ ]+)/)!;
  const px=Number(x)+Number(scale)*mark.tx,py=Number(y)+Number(scale)*mark.ty;
  expect(px).toBeGreaterThan(90);
  expect(px).toBeLessThan(990);
  expect(py).toBeGreaterThan(250);
  expect(py).toBeLessThan(1400);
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

it("places a zero-flight burst on a turning shirt and keeps the patch after the spin",()=>{
  const source=structuredClone(holi);
  Object.assign(source.scenes[0]!.staging.world.routine,{effects:[
    {at:18,kind:"powder",from:"rina",target:"dev",flight:0,stain:true,color:"#bc5577"},
  ]});
  const {episode}=compileSeries(source);
  const point=worldPlan(episode,draftTimeline(episode)).shots[0]!.emissions![0]!;
  const seek=player(source,"16:9");
  seek(8.62); // between the front and profile drawings
  expect(document.getElementById("storyCast")!.innerHTML).not.toContain("#bc5577");
  seek(9);
  const dot=document.querySelector("#routineNear ellipse")!;
  // One particle can be 0.12 * 204 px from the burst centre before gravity.
  expect(Math.abs(Number(dot.getAttribute("cx"))-point.tx)).toBeLessThan(25);
  const patch="translate("+point.markX+" "+point.markY+")";
  expect(document.getElementById("storyCast")!.innerHTML).toContain(patch);
  seek(10);
  expect(document.getElementById("storyCast")!.innerHTML).toContain(patch);
});

it("switches between full-height and split staging without leaking the routine camera into a manual cut",()=>{
  const manual={...holi.scenes[0]!,staging:{key:"outside",world:{environment:"park",actors:[{actor:"dev",action:"wave"}]}}};
  const board={...holi,scenes:[...holi.scenes,manual]};
  const seek=player(board,"9:16");
  seek(11);
  const overview=document.getElementById("overview")!;
  expect(overview.getAttribute("display")).toBe("none");
  expect(document.getElementById("routineSet")!.dataset.location).toBe("market");
  expect(document.getElementById("detailView")!.getAttribute("clip-path")).toBe("none");
  seek(30.2);
  expect(overview.getAttribute("display")).toBe("inline");
  expect(document.getElementById("routineSet")!.childElementCount).toBe(0);
  expect(document.getElementById("caption")!.style.top).toBe("");
  seek(11);
  expect(overview.getAttribute("display")).toBe("none");
});

it("deflects the balloon from the moving canopy into a single continuous reflected splash",()=>{
  const {episode}=compileSeries(holi);
  const shot=worldPlan(episode,draftTimeline(episode)).shots[0]!;
  const hit=shot.emissions![shot.routine!.effects.findIndex(e=>e.kind==="balloon" && e.hit==="umbrella")]!;
  const rebound=shot.emissions![shot.routine!.effects.findIndex(e=>e.kind==="splash" && e.at===28)]!;
  expect(hit.reflected).toBe(-1);
  expect(rebound.x).toBeCloseTo(hit.tx,6);
  expect(rebound.y).toBeCloseTo(hit.ty,6);
  const seek=player(holi,"9:16");
  seek(13);
  const stage=document.getElementById("storyCast")!;
  expect(stage.innerHTML).toContain("#ed4270");
  expect(document.getElementById("routineNear")!.innerHTML).not.toContain("#ed4270");
  const ring=document.querySelector('#routineNear ellipse[stroke="#fffcdf"]')!;
  expect(Number(ring.getAttribute("cx"))).toBeCloseTo(hit.tx,5);
  expect(Number(ring.getAttribute("cy"))).toBeCloseTo(hit.ty,5);
  const camera=document.getElementById("camera")!.getAttribute("transform")!;
  const [,x,y,,,scale]=camera.match(/translate\(([^ ]+) ([^)]+)\) rotate\(([^)]+)\) scale\(([^ ]+) ([^)]+)\)/)!;
  expect(Number(x)+hit.tx*Number(scale)).toBeGreaterThan(0);
  expect(Number(x)+hit.tx*Number(scale)).toBeLessThan(1080);
  expect(Number(y)+hit.ty*Number(scale)).toBeGreaterThan(0);
});

it("reconstructs clothing on a direct seek across rigs, then clears on a clean scene",()=>{
  const follow=(key:string,keepStains:boolean)=>({
    type:"statement",headline:"The next morning",narration:"The colours survived.",
    staging:{key,world:{actors:[{actor:"rina"},{actor:"dev"}],routine:{
      style:"action",lead:"dev",keepStains,moves:[{step:"rest",beats:8}],
    }}},
  });
  const seek=player({...holi,scenes:[...holi.scenes,follow("again",true),follow("clean",false)]},"16:9");
  const shirt=()=>document.getElementById("hero0Shirt")!.innerHTML;
  seek(31);
  const initial=shirt();
  expect(initial).toContain("#be46e3");
  expect(initial).not.toContain("#18dfa9");
  seek(35);
  expect(shirt()).not.toContain("#be46e3");
  seek(31);
  expect(shirt()).toEqual(initial);
});

it("samples the turning wrist for the trail and keeps props attached without particle art",()=>{
  const {episode}=compileSeries(salsa);
  const track=worldPlan(episode,draftTimeline(episode)).shots[0]!.emissions![0]!;
  expect(track.trace?.[0]).toEqual([track.x,track.y]);
  expect(track.trace?.at(-1)).toEqual([track.tx,track.ty]);
  const seek=player(salsa,"16:9");
  seek(17);
  expect(document.getElementById("routineNear")!.innerHTML).toContain("#fff5bc");
  const source=structuredClone(holi);
  Object.assign(source.scenes[0]!.staging.world.routine,{quality:"off"});
  const quiet=player(source,"16:9");
  quiet(13);
  expect(document.getElementById("storyCast")!.innerHTML).toContain("#ed4270");
  expect(document.getElementById("routineNear")!.childElementCount).toBe(0);
});

it("retains the blocking prop without particles",()=>{
  const source=structuredClone(holi);
  Object.assign(source.scenes[0]!.staging.world.routine,{quality:"off"});
  const seek=player(source,"9:16");
  expect(seek(12)).toContain("#ed4270");
  expect(seek(26)).not.toContain("#be46e3");
});
