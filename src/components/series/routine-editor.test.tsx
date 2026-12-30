// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { compileSeries } from "@/series/compile";
import { draftTimeline } from "@/series/draft";
import { worldPlan } from "@/engines/hyperframes/world/performance";
import salsa from "../../../examples/series/storyboards/one-more-turn.json";
import holi from "../../../examples/series/storyboards/the-last-white-kurta.json";
import { WorldEditor } from "./world-editor";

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
  }finally{
    act(()=>root.unmount());
    vi.unstubAllGlobals();
  }
});
