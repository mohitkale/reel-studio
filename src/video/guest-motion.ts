import Matter from "matter-js";
import { rotateToward } from "./world-motors";
import { ground } from "./world-physics";

export type GuestPlan = {
  id?:string;
  kind:"kitten"|"chick"|"fox"|"puppy"|"rabbit"|"panda"; from:number; until:number; scale:number;
  x?:number; mass?:number; bounce?:number;
  keys?:{at:number; action:string; vx?:number; vy?:number}[];
  reveal:(seconds:number)=>number;
};
const {Body,Bodies,Composite,Constraint,Vector}=Matter;
const rad=Math.PI/180;
const containerCategory=16;

// Rig in drawing coordinates. The torso center is (0,96), the neck is at
// (0,38) and the soles are at y=170. Each animal ignores only its own parts.
export function guestMotion(engine:Matter.Engine,plan:GuestPlan,rate:number,container:Matter.Body|undefined,group:number){
  const k=plan.scale;
  const first=Math.round(plan.from*rate),last=Math.ceil(plan.until*rate);
  const offset=(age:number)=>Vector.rotate({x:0,y:(131-213*plan.reveal(age))*k},container?.angle??0);
  const origin=container?Vector.add(container.position,offset(0)):{x:plan.x!,y:ground-74*k};
  const mass=plan.mass??({kitten:.37,chick:.21,fox:.47,puppy:.5,rabbit:.33,panda:.66})[plan.kind];
  const tail=["kitten","puppy","fox"].includes(plan.kind);
  const point=(x:number,y:number)=>({x:x*k,y:y*k});
  function segment(x:number,y:number,w:number,h:number,share:number){
    const body=Bodies.rectangle(origin.x+x*k,origin.y+(y-96)*k,w*k,h*k,{
      chamfer:{radius:Math.min(w,h)*.33*k},friction:.68,frictionAir:.003,
      restitution:plan.bounce??.13,collisionFilter:{mask:container?0:0xffffffff,group},
    });
    Body.setMass(body,share*mass);
    return body;
  }
  const body=segment(0,96,116,105,tail?.31:.35);
  const joints:Matter.Constraint[]=[];
  const limbs:Matter.Body[]=[];
  function limb(x:number,y:number,w:number,h:number,share:number,ax:number,ay:number){
    const b=segment(x,y,w,h,share);
    limbs.push(b);
    joints.push(Constraint.create({bodyA:body,bodyB:b,pointA:point(ax,ay-96),
      pointB:point(ax-x,ay-y),stiffness:.9,damping:.19,length:0}));
    return b;
  }
  const head=limb(0,0,185,136,.22,0,38);
  const sides=[-1,1];
  const feet=sides.map(s=>limb(s*36,154,52,32,.16,s*36,139));
  // Broad soles resist tumbling when the heel strikes at speed.
  for(const foot of feet)Body.setInertia(foot,foot.inertia*12);
  const arms=sides.map(s=>limb(s*59,96,39,60,.055,s*53,74));
  const brush=tail?limb(-84,104,77,33,.04,-44,121):undefined;
  const parts=[body,...limbs];
  if(container)container.collisionFilter.category=containerCategory;
  let perch=container?Constraint.create({bodyA:container,pointA:offset(0),bodyB:body,
    length:0,stiffness:.025,damping:.09}):undefined;
  const frames:number[][]=[];
  let contact=container?-Infinity:first;
  let flutter=-Infinity,wave=-Infinity,tick=first;
  function support(event:Matter.IEventCollision<Matter.Engine>){
    for(const pair of event.pairs){
      const foot=feet.find(b=>pair.bodyA.parent===b || pair.bodyB.parent===b);
      if(foot && pair.collision.supports.some(p=>p && p.y>foot.position.y+6*k))contact=tick;
    }
  }
  Matter.Events.on(engine,"collisionStart",support);
  Matter.Events.on(engine,"collisionActive",support);
  const cues=(plan.keys??[]).map(key=>({...key,tick:Math.round((plan.from+key.at)*rate)}));
  function before(now:number){
    tick=now;
    if(tick===first) Composite.add(engine.world,[...parts,...joints,...(perch?[perch]:[])]);
    if(tick===last+1)for(const part of [...parts,...joints,...(perch?[perch]:[])])Composite.remove(engine.world,part);
    if(tick<first || tick>last)return;
    const age=Math.max(0,tick/rate-plan.from);
    if(perch)perch.pointA=offset(age);
    for(const key of cues){
      if(key.tick!==tick)continue;
      if(key.action==="wave")wave=tick;
      if(key.action==="flutter")flutter=tick;
      if(key.action!=="hop" || (!perch && tick-contact>3))continue;
      const launch={x:(key.vx??0)/60,y:(key.vy??-440)/60};
      const speed=perch && container?Vector.add(container.velocity,launch):launch;
      if(perch && container){
        Composite.remove(engine.world,perch);
        perch=undefined;
        for(const part of parts)part.collisionFilter.mask=~containerCategory;
        Body.setVelocity(container,Vector.sub(container.velocity,Vector.mult(launch,mass/container.mass)));
      }
      for(const part of parts)Body.setVelocity(part,speed);
      contact=-Infinity;
    }
    if(!perch && container && body.collisionFilter.mask!==0xffffffff &&
       parts.every(b=>!Matter.Query.collides(b,[container]).length))
      for(const part of parts)part.collisionFilter.mask=0xffffffff;
    const air=!perch && tick-contact>2;
    const beat=(tick-flutter)/rate;
    if(air && beat<.46)
      Body.applyForce(body,body.position,{x:0,y:-.62*mass*engine.gravity.y*engine.gravity.scale});
    // Motors drive joint angles, never the position of a colliding part.
    const lean=perch?(container?.angle??0)*.37:Math.max(-.24,Math.min(.24,body.velocity.x*.023));
    rotateToward(body,lean,.19);
    rotateToward(head,lean*.38+Math.sin(age*5)*.055,.12);
    feet.forEach((foot,i)=>rotateToward(foot,air?sides[i]!*.33:0,.32,.35));
    const gesture=(tick-wave)/rate;
    const lift=gesture<.76?Math.sin(gesture*Math.PI/.76)*(.85+.15*Math.sin(gesture*25)):0;
    const wing=beat<.65 || (air && plan.kind==="chick")?.55+.45*Math.sin(age*27):air?.33:0;
    arms.forEach((arm,i)=>rotateToward(arm,lean-sides[i]!*(.09+1.75*Math.max(wing,i?lift:0)),.24,.3));
    if(brush)rotateToward(brush,lean+Math.sin(age*8)*.36,.09);
  }
  function after(now:number){
    if(now<first || now>last)return;
    const pivot=Vector.add(body.position,Vector.rotate(point(0,-46),body.angle));
    const frame=[pivot.x,pivot.y,body.angle/rad,perch?0:1,body.velocity.x,body.velocity.y,now-contact<=2?1:0];
    for(const part of limbs){
      const p=Vector.rotate(Vector.sub(part.position,body.position),-body.angle);
      frame.push(p.x/k,96+p.y/k,(part.angle-body.angle)/rad);
    }
    frames.push(frame.map(n=>Math.round(n*100)/100));
  }
  return {before,after,first,last,track:{first,frames,scale:k,id:plan.id}};
}
