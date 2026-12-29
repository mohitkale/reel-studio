// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { checkActors, worldBeat } from "@/series/world";
import foam from "../../../examples/series/storyboards/extra-foam.json";
import skit from "../../../examples/series/storyboards/they-need-the-box.json";
import shortcut from "../../../examples/series/storyboards/the-shortcut.json";
import { WorldEditor } from "./world-editor";

it("edits the phone performance and removes branding without dropping other cues",()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const box=document.createElement("div"),root=createRoot(box);
  let input=JSON.stringify(skit);
  const show=()=>act(()=>{
    root.render(<WorldEditor input={input} busy={false} onEdit={value=>{input=value;}}/>);
  });
  try{
    show();
    const label=Array.from(box.querySelectorAll("label")).find(n=>n.textContent?.includes("Present with an open hand"));
    const side=label!.querySelector("select")!;
    act(()=>{side.value="left";side.dispatchEvent(new Event("change",{bubbles:true}));});
    show();
    const remove=Array.from(box.querySelectorAll("button")).find(n=>n.textContent?.includes("Remove watermark"));
    act(()=>{remove!.click();});
    const board=JSON.parse(input);
    expect(board.pack.world.credit).toBeUndefined();
    expect(board.scenes[0].staging.world.storytime.present.side).toBe("left");
    expect(board.scenes.at(-1).staging.world.storytime.outro).toBeUndefined();
    expect(board.scenes.at(-1).staging.world.storytime.pushIn.target).toBe("animal");
  }finally{
    act(()=>root.unmount());
    vi.unstubAllGlobals();
  }
});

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

it("edits Storytime acting keys and the shared character without rewriting other scenes",()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const box=document.createElement("div");
  const root=createRoot(box);
  let input=JSON.stringify(foam);
  const show=()=>act(()=>{
    root.render(<WorldEditor input={input} busy={false} onEdit={value=>{input=value;}} />);
  });
  const choose=(label:string,value:string)=>{
    const field=Array.from(box.querySelectorAll("label")).find(e=>e.firstChild?.textContent===label)!;
    const control=field.querySelector("select")!;
    act(()=>{
      control.value=value;
      control.dispatchEvent(new Event("change",{bubbles:true}));
    });
    show();
  };
  try {
    show();
    choose("Outfit","sweater");
    choose("Drawing","1");
    choose("Expression","shock");
    choose("Head angle","profile");
    choose("Motion","spring");
    choose("Framing","sheet");
    const board=JSON.parse(input);
    const beat=worldBeat.parse(board.scenes[0].staging.world);
    expect(beat.storytime?.framing).toBe("sheet");
    expect(beat.storytime?.keys[1]).toMatchObject({face:"shock",motion:"spring",view:"profile"});
    expect(board.pack.world.characters[0].sheet).toMatchObject({outfit:"sweater",hair:"bun"});
    expect(board.scenes.slice(1)).toEqual(foam.scenes.slice(1));
  } finally {
    act(()=>root.unmount());
    vi.unstubAllGlobals();
  }
});

it("directs a second Storytime actor and edits handedness without losing the collision",()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const box=document.createElement("div");
  const root=createRoot(box);
  let input=JSON.stringify(foam);
  const show=()=>act(()=>{
    root.render(<WorldEditor input={input} busy={false} onEdit={value=>{input=value;}} />);
  });
  const choose=(control:HTMLSelectElement,value:string)=>{
    act(()=>{
      control.value=value;
      control.dispatchEvent(new Event("change",{bubbles:true}));
    });
    show();
  };
  try {
    show();
    choose(box.querySelector<HTMLSelectElement>("select[aria-label='World scene']")!,"1");
    const byLabel=(label:string,value:string,last=false)=>{
      const fields=Array.from(box.querySelectorAll("label")).filter(e=>e.firstChild?.textContent===label);
      const field=fields.at(last?-1:0)!;
      choose(field.querySelector("select")!,value);
    };
    byLabel("Hold with","right");
    const release=box.querySelector<HTMLInputElement>('input[placeholder="Carry through cut"]')!;
    act(()=>{
      release.value="1.25";
      release.dispatchEvent(new Event("focusout",{bubbles:true}));
    });
    show();
    byLabel("Expression","joy",true);
    byLabel("Ball artwork","clock");
    const beat=worldBeat.parse(JSON.parse(input).scenes[1].staging.world);
    expect(beat.actors?.[1]?.acting?.[0]?.face).toBe("joy");
    expect(beat.storytime?.hands).toBe("right");
    expect(beat.storytime?.dynamics).toEqual({mass:.86,bounce:.12,releaseAt:1.25});
    expect(beat.storytime?.ballArt).toBe("clock");
    expect(beat.physics?.preset).toBe("custom");
    expect(checkActors({environment:"cafe"},["mae","kai"],[beat])).toEqual([]);
    const add=Array.from(box.querySelectorAll("button")).find(b=>b.textContent==="Add guest action")!;
    act(()=>add.click());
    show();
    byLabel("Guest action","hop");
    const speed=box.querySelector<HTMLInputElement>('input[placeholder="-440"]')!;
    act(()=>{
      speed.value="-395";
      speed.dispatchEvent(new Event("focusout",{bubbles:true}));
    });
    show();
    expect(worldBeat.parse(JSON.parse(input).scenes[1].staging.world).storytime?.guest?.keys)
      .toEqual([{at:0,action:"hop",vy:-395}]);
    byLabel("Held object","pot");
    const pot=worldBeat.parse(JSON.parse(input).scenes[1].staging.world).storytime!;
    expect(pot.dynamics).toBeUndefined();
    expect(pot.guest).toBeUndefined();
    expect(pot.keys[0]!.squeeze).toBeUndefined();
    const more=Array.from(box.querySelectorAll("button")).find(b=>b.textContent==="Add floor animal")!;
    act(()=>more.click());
    show();
    byLabel("Species","rabbit",true);
    const pets=worldBeat.parse(JSON.parse(input).scenes[1].staging.world).storytime!.animals!;
    expect(pets.map(a=>a.species)).toEqual(["fox","rabbit"]);
  } finally {
    act(()=>root.unmount());
    vi.unstubAllGlobals();
  }
});
