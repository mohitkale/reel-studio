// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { compileSeries } from "@/series/compile";
import { draftTimeline } from "@/series/draft";
import { worldPlan } from "@/engines/hyperframes/world/performance";
import salsa from "../../../examples/series/storyboards/one-more-turn.json";
import holi from "../../../examples/series/storyboards/the-last-white-kurta.json";
import { swapPerformers } from "./routine-editor";
import { WorldEditor } from "./world-editor";

it("swaps two performers without losing the throw, reaction or painted shirt",()=>{
  const source=compileSeries(holi).episode.scenes[0]!.world!;
  const ids=source.actors!.map(a=>a.actor);
  const next={...source,...swapPerformers(source,ids,"dev","tuli")};
  expect(next.focus).toBe("tuli");
  expect(next.routine!.lead).toBe("tuli");
  expect(next.routine!.camera!.find(c=>c.at===43)!.actor).toBe("dev");
  expect(next.routine!.effects!.find(e=>e.at===45)).toMatchObject({from:"dev",target:"tuli",stain:true});
  expect(next.routine!.moves![7]!.parts![0]!.actor).toBe("dev");
  expect(next.actors![0]).toMatchObject({actor:"tuli",x:880});
  expect(JSON.parse(JSON.stringify({...next,...swapPerformers(next,ids,"dev","tuli")}))).toEqual(source);
});

it.each([salsa,holi])("round trips $title through a camera edit and a beat marker",board=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const box=document.createElement("div");
  const root=createRoot(box);
  let input=JSON.stringify(board);
  const show=()=>act(()=>{
    root.render(<WorldEditor input={input} busy={false} onEdit={v=>{input=v;}}/>);
  });
  const click=(name:string)=>act(()=>{
    Array.from(box.querySelectorAll("button")).find(b=>b.textContent===name)!.click();
  });
  try{
    show();
    const cut=Array.from(box.querySelectorAll("label")).find(n=>n.firstChild?.textContent==="Shot")!.querySelector("select")!;
    act(()=>{cut.value="two-shot";cut.dispatchEvent(new Event("change",{bubbles:true}));});
    show();
    const scrub=box.querySelector<HTMLInputElement>('[aria-label="Routine beat"]')!;
    act(()=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(scrub,"3.5");
      scrub.dispatchEvent(new Event("input",{bubbles:true}));
    });
    click("Pin playhead time");
    const copy=structuredClone(board);
    const r=copy.scenes[0]!.staging.world.routine;
    r.camera[0]!.shot="two-shot";
    Object.assign(r,{markers:[{at:3.5,seconds:3.5*60/r.bpm}]});
    const plan=(v:unknown)=>{
      const {episode}=compileSeries(v);
      return worldPlan(episode,draftTimeline(episode));
    };
    expect(plan(JSON.parse(input))).toEqual(plan(copy));
    expect(JSON.parse(input).pack.cast).toEqual(board.pack.cast);
    expect(JSON.parse(input).scenes[0].staging.world.routine.effects).toEqual(r.effects);

    const voice=Array.from(box.querySelectorAll("label")).find(node=>node.textContent?.includes("No narration"))!;
    act(()=>voice.querySelector("input")!.click());
    show();
    click("Use playhead");
    expect(JSON.parse(input).scenes[0].staging.world.routine.dialogueBeats).toEqual([3.5]);
    show();
    click("Clear dialogue timing");
    expect(JSON.parse(input).scenes[0].staging.world.routine.dialogueBeats).toBeUndefined();
  }finally{
    act(()=>root.unmount());
    vi.unstubAllGlobals();
  }
});
