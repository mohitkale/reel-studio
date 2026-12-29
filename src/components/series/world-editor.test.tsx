// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { checkActors, worldBeat } from "@/series/world";
import shortcut from "../../../examples/series/storyboards/the-shortcut.json";
import { WorldEditor } from "./world-editor";

it("authors a handoff, enforces compatible poses and keeps other shots unchanged",()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const box=document.createElement("div");
  const root=createRoot(box);
  const first={...shortcut.scenes[0],staging:{speaker:"pip",world:{
    actors:[{actor:"pip"},{actor:"ace"}],crowd:{count:4,ragdolls:[1200]},
  }}};
  let input=JSON.stringify({...shortcut,scenes:[first,shortcut.scenes[1]]});
  const show=()=>act(()=>{
    root.render(<WorldEditor input={input} busy={false} onEdit={value=>{input=value;}} />);
  });
  const select=(label:string)=>Array.from(box.querySelectorAll("label"))
    .find(node=>Array.from(node.childNodes).filter(n=>n.nodeType===Node.TEXT_NODE)
      .map(n=>n.textContent).join("").trim()===label)!.querySelector("select")!;
  function choose(label:string,value:string){
    const control=select(label);
    expect(control.disabled).toBe(false);
    expect(Array.from(control.options).find(o=>o.value===value)?.disabled).toBe(false);
    act(()=>{
      control.value=value;
      control.dispatchEvent(new Event("change",{bubbles:true}));
    });
    show();
  }
  try{
    show();
    choose("Pip · View","profile");
    choose("Spectator reaction","concerned");
    choose("Floor extras · After landing","0");
    choose("Prop carrier","pip");
    choose("Pickup","catch");
    choose("Held prop","book");
    expect(select("Finger grip").value).toBe("");
    choose("Finger grip","pinch");
    choose("Camera","hands");
    choose("Hand over to","ace");
    choose("Prop mass","2");
    choose("Release from grip","2.45");
    const board=JSON.parse(input);
    const beat=worldBeat.parse(board.scenes[0].staging.world);
    expect(checkActors({environment:"park"},["pip","ace"],[beat])).toEqual([]);
    expect(beat.camera).toBe("hands");
    expect(beat.handling).toEqual({actor:"pip",pickup:"catch",item:"book",grip:"pinch",at:.6,giveTo:"ace",mass:2,releaseAt:2.45});
    choose("Finger grip","");
    expect(JSON.parse(input).scenes[0].staging.world.handling.grip).toBeUndefined();
    expect(beat.crowd).toMatchObject({mood:"concerned",recover:0,ragdolls:[1200]});
    expect(beat.actors![0]!.view).toBe("profile");
    expect(board.scenes[1]).toEqual(shortcut.scenes[1]);
    expect(select("Ace · On impact").disabled).toBe(true);
    choose("Prop carrier","");
    choose("Ace · On impact","fall");
    choose("Ace · After landing","0.5");
    expect(JSON.parse(input).scenes[0].staging.world.actors[1].recover).toBe(.5);
  } finally {
    act(()=>root.unmount());
    vi.unstubAllGlobals();
  }
});
