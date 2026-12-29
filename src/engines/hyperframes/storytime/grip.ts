import type { IllustratedGrip } from "@/video/illustrated-grip";
import type { GuestPlan } from "@/video/guest-motion";
import type { ModelSheet, StoryShot } from "@/series/storytime";
import { storyMotion } from "../world/movement.js";
import { sampleDrawing, storyReach, storyBuild, storyHold, storySpace, portraitScale } from "./motion.js";

type Performer = {actor:string; scale:number; facing:string};

export function storyGuestPlan(shot:StoryShot,actor:Performer,start:number,end:number,base:number):GuestPlan|undefined {
  if(!shot.animal || shot.animal==="none" || shot.prop==="pot" || shot.framing==="sheet")return;
  return {...shot.guest,kind:shot.animal,from:start-base,until:end-base,
    scale:portraitScale*(shot.framing==="full" && shot.guest?.x===undefined?actor.scale:1),
    reveal:seconds=>sampleDrawing(shot.keys,seconds).reveal};
}

// Both close-ups and ensembles use stage pixels. Portraits have a fixed
// camera-relative origin, while the full-body rig can walk, jump or duck.
export function storyGrip(shot:StoryShot, actor:Performer, sheet:ModelSheet|undefined,
  start:number, end:number, base:number):IllustratedGrip|undefined {
  if((shot.prop!=="mug" && shot.prop!=="box") || shot.framing==="sheet") return;
  const full=shot.framing==="full";
  const single=shot.hands==="left" || shot.hands==="right";
  const facing=full?actor.facing:shot.facing;
  const direction=single?(shot.hands==="right"?-1:1):(facing==="left"?-1:1);
  const build=storyBuild(sheet);
  const {mass,bounce,releaseAt}=shot.dynamics??{};
  return {
    art:shot.prop, actor:actor.actor, direction, mass, bounce,
    scale:portraitScale*(full?actor.scale:1),
    from:start-base,until:end-base,
    releaseAt:releaseAt===undefined?undefined:start-base+releaseAt,
    goal(seconds){
      const t=base+seconds, age=Math.max(0,t-start);
      const {pose,key}=sampleDrawing(shot.keys,age);
      const lean=pose[3];
      const target=storyHold({pose,lean,px:pose[4],py:pose[5]+Math.sin(age*3.6)*2.4,tilt:pose[6]},single);
      const root=full?storyMotion(actor,t).pose:undefined;
      const {world,tilt}=storySpace({facing,hands:shot.hands},root,actor.scale,lean);
      return {...world(target.px,target.py),angle:tilt+direction*target.tilt,squeeze:key.squeeze,
        arms:(single?[true]:[true,false]).map(near=>{
          const {sx,sy,ex,ey,wx,wy}=storyReach(target,build,near,single);
          return {shoulder:world(sx,sy),elbow:world(ex,ey),palm:world(wx,wy)};
        }),
      };
    },
  };
}
