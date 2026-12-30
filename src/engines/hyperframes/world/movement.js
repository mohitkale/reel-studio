// Pose in actor pixels, before mirroring. Each step has a stationary support
// shoe. The other shoe travels from the previous mark to the next one.
function smooth(u) {
  u=Math.max(0,Math.min(1,u));
  return u*u*(3-2*u);
}
function stridePose(p,steps,length,running) {
  const ramp=.12;
  const progress=p<ramp ? .5*p*p/ramp/(1-ramp) :
    p>1-ramp ? 1-.5*(1-p)**2/ramp/(1-ramp) : (p-ramp/2)/(1-ramp);
  const phase=progress*steps;
  const step=Math.min(steps-1,Math.floor(phase)), u=phase-step;
  const travel=length || steps*(running?158:108);
  const gap=travel/steps, distance=travel*progress;
  const mark=i=>i===0?61* Math.sign(travel):i===steps-1?travel-61*Math.sign(travel):(i+.5)*gap;
  const plant=mark(step);
  const start=step===0?-61*Math.sign(travel):mark(step-1);
  const end=step===steps-1?travel+61*Math.sign(travel):mark(step+1);
  const swing=start+(end-start)*smooth(u);
  const lift=Math.sin(Math.PI*u)**2;
  const weight=smooth(Math.min(phase,steps-phase)*1.6);
  const feet=[-1,1].map(s=>{
    const free=s===(step%2===0?-1:1);
    const reach=(free?swing:plant)-distance;
    return {
      x:reach, rise:free?lift*(running?79:47):0,
      roll:free?lift*(running?46:28)*(1.2-1.6*u):0,
      hip:s*(32-23*weight),
    };
  });
  return {progress,feet,weight,swing:Math.cos(phase*Math.PI)*weight,
    flight:running?weight*19*Math.max(0,Math.cos(u*Math.PI*2)):0};
}
// In a three-quarter view, relaxed joints bend mostly in depth. Project
// only the visible part of the bend instead of forcing a sideways squat.
function chainJoint(x,y,u,v,r,bend) {
  const dx=u-x,dy=v-y,d=Math.max(1,Math.hypot(dx,dy));
  const offset=bend*Math.sqrt(Math.max(0,r*r-d*d/4))/d;
  return [(x+u)/2+dy*offset,(y+v)/2-dx*offset];
}

// One gait drives the SVG and the colliders. Samples are in stage pixels,
// in the same order as the free body samples in video/ragdoll.ts.
function travelPose(a,clock){
  const p=Math.max(0,Math.min(1,(clock-a.at)/a.duration));
  const k=a.scale, face=a.facing==="left"?-1:1;
  const run=a.action==="run";
  const stride=stridePose(p,a.steps,(a.to-a.x)*face/k,run);
  const {progress,weight,swing,feet,flight}=stride;
  const x=a.x+(a.to-a.x)*progress;
  const h=Math.min(224,...feet.map(f=>32+f.rise+Math.sqrt(Math.max(0,195**2-(f.x-f.hip)**2))));
  const y=880-(h+flight)*k, lean=weight*(run?10:4);
  const r=lean*Math.PI/180, c=Math.cos(r), d=Math.sin(r);
  const lower=(u,v)=>[x+face*k*u,y+k*v];
  const upper=(u,v)=>lower(u*c-v*d,u*d+v*c);
  const sample=[x,y,0,lean*face,...upper(4+9*weight,-263),lean*face*.41];
  const shoulder=76-44*weight;
  for(const s of [-1,1]){
    // The elbow trails the shoulder. Flex the forearm forward and swing
    // opposite the leg on this side, even when the actor moves to the left.
    const travel=-s*swing*Math.sign(a.to-a.x || face)*face;
    const angle=travel*(run?43:32)-weight*(run?34:12);
    const flex=weight*(run?77:27)+travel*(run?8:5);
    const arm=angle*Math.PI/180, forearm=(angle+flex)*Math.PI/180;
    const ex=s*shoulder+30*s*(1-weight)+78*Math.sin(arm);
    const ey=-105+72+6*weight+78*(Math.cos(arm)-1);
    const u=ex+4*s*(1-weight)+77*Math.sin(forearm);
    const v=ey+77*Math.cos(forearm);
    const wrist=lean-angle-flex;
    const f=feet[s===1?1:0], ankle=h-32-f.rise;
    const [kx,ky]=chainJoint(f.hip,0,f.x,ankle,98,.23+.77*weight);
    sample.push(...upper(ex,ey),...upper(u,v),face*wrist,...lower(kx,ky),...lower(f.x,ankle),face*f.roll);
  }
  sample.push(feet[1].hip,shoulder);
  return sample;
}

function between(a,b,t){return a+(b-a)*t;}
// Stage-space poses use the same sockets as the gait and the physics bake.
function socket(pose,s,k,face){
  const r=pose[3]*Math.PI/180, x=s*face*(pose[28]??76);
  return [pose[0]+k*(Math.cos(r)*x+105*Math.sin(r)),pose[1]+k*(Math.sin(r)*x-105*Math.cos(r))];
}
function reachHand(pose,s,k,face,x,y,angle,weight=1){
  const i=s===-1?7:17;
  const [ax,ay]=socket(pose,s,k,face);
  let dx=between(pose[i+2],x,weight)-ax,dy=between(pose[i+3],y,weight)-ay;
  const limit=Math.min(1,166*k/Math.max(1,Math.hypot(dx,dy)));
  dx*=limit;dy*=limit;
  const [ex,ey]=chainJoint(ax,ay,ax+dx,ay+dy,83*k,-s*face);
  pose.splice(i,5,ex,ey,ax+dx,ay+dy,between(pose[i+4],angle,weight));
}
function planted(a,x,h,lean,spread=61,lift=0){
  const k=a.scale, face=a.facing==="left"?-1:1;
  const r=lean*Math.PI/180, y=880-h*k;
  const p=[x,y,0,lean*face,x+face*k*(4+248*Math.sin(r)),y-263*k*Math.cos(r),face*lean*.47];
  for(const s of [-1,1]){
    const ax=x+s*face*spread*k,ay=880-k*(32+(s>0?lift:0));
    const [kx,ky]=chainJoint(x+32*s*face*k,y,ax,ay,98*k,face*between(.23,1,smooth((224-h)/42)));
    p.push(x+s*face*106*k,y-33*k,x+s*face*110*k,y+44*k,0,kx,ky,ax,ay,0);
  }
  p.push(32,76);
  return p;
}

// These are muscle targets only. The solver supplies the actual elbow,
// wrist, object transform and grip state at every playback sample.
function gripGoal(h,a,time,receiver,sharedY){
  const k=a.scale, face=a.facing==="left"?-1:1;
  const grab=h.pickup==="grab", age=time-h.at;
  const dip=grab && !receiver?smooth((age+.45)/.4)*(1-smooth(age/.45)):0;
  const pose=a.steps && time>=a.at?travelPose(a,time):planted(a,a.x,224-119*dip,28*dip,61+13*dip);
  const extend=h.giveTo?smooth((time-h.pass+.49)/.44):0;
  const take=h.giveTo?smooth((time-h.pass-.1)/.46):0;
  const release=h.releaseAt===undefined?0:smooth((time-h.releaseAt)/.38);
  const lift=h.pickup==="carry"?1:smooth(age/.45);
  const ready=receiver?extend:h.pickup==="carry"?1:smooth((age+.46)/.37);
  const weight=ready*(1-release)*(receiver?1:1-take);
  const restX=pose[0]+face*134*k, restY=pose[1]-53*k;
  const pickupY=grab?880-({cup:54,book:62,parcel:51,ball:55})[h.item]:880-k*307;
  const x=receiver?restX:between(a.x+face*174*k,restX,lift);
  const y=receiver?restY:between(pickupY,restY,lift);
  const offer=receiver?1-take:extend;
  if(weight>0)reachHand(pose,1,k,face,between(x,a.to+face*177*k,offer),between(y,sharedY,offer),-face*90,weight);
  return pose;
}

if(typeof module!=="undefined") module.exports={travelPose,gripGoal,socket,storyMotion,chainJoint,reachHand};
function footPose(pose,s) {
  const {stride,jump,duck,kick,h,contact}=pose;
  const f=stride?.feet[s===1?1:0];
  const kickFoot=s===1?kick:0;
  const x=(f?.x ?? s*61)+s*duck*16;
  const y=h-32-(f?.rise??0)-jump*(s>0?96:52);
  return {
    hip:f?.hip ?? s*32,
    x:between(x,contact?.x ?? 211,kickFoot),
    y:between(y,contact?.y ?? 35,kickFoot),
    roll:(f?.roll??0)+jump*(s>0?-14:26)-kickFoot*(contact?0:20),
    bend:.23+.77*Math.max(stride?.weight??0,jump,duck,kickFoot),
  };
}

// Sample the same shoulder frame for the local motors and for SVG playback.
function storyMotion(a,t,reduced=false,react=0){
  const bound=n=>Math.max(0,Math.min(1,n));
  const sign=a.facing==="left"?-1:1,k=a.scale;
  const recoil=a.react==="flinch"?react:0;
  const u=bound((t-a.at)/a.duration);
  const strength=reduced?0:smooth(Math.min(u,1-u)*6);
  const action=name=>a.action===name?strength:0;
  const duck=Math.max(action("duck"),a.react==="duck"?react:0);
  const cheer=Math.max(action("cheer"),a.react==="cheer"?react:0);
  const dance=action("dance"), beat=Math.sin((t-a.at)*11);
  const jump=action("jump")*4*u*(1-u)*bound((846/k-670)/188);
  const strike=a.strike;
  const hitTime=strike?smooth((t-strike.at+.24)/.24)*smooth((strike.at+.25-t)/.25):Math.sin(Math.PI*u)**3;
  const kick=!reduced && a.action==="kick"?hitTime:0;
  const push=!reduced && a.action==="push"?hitTime:0;
  const h=224-56*duck-20*recoil-13*dance*Math.max(0,-beat);
  const lean=duck*13-recoil*17+beat*8*dance-8*kick;
  const x=between(a.x,a.to,reduced?+(u>=.5):smooth(u));
  const moving=a.steps && !reduced;
  const stride=moving?travelPose(a,t):null;
  const pose=stride??planted(a,x,h,lean);
  if(!stride){
    pose[1]-=jump*188+Math.max(0,beat)*(dance*19+cheer*29);
    for(const side of [-1,1]){
      const i=side<0?7:17;
      const foot=footPose({h,jump,kick,duck,contact:strike},side);
      const [kx,ky]=chainJoint(foot.hip,0,foot.x,foot.y,98,foot.bend);
      pose.splice(i+5,5,pose[0]+sign*k*kx,pose[1]+k*ky,pose[0]+sign*k*foot.x,pose[1]+k*foot.y,sign*foot.roll);
    }
  }
  return {pose,moving,action,duck,jump,kick,push,cheer,dance,beat,recoil,strike};
}
