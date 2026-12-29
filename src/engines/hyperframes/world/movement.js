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

if(typeof module!=="undefined") module.exports={travelPose};
function footPose(pose,s) {
  const {stride,jump,duck,kick,h,contact}=pose;
  const f=stride?.feet[s===1?1:0];
  const kickFoot=s===1?kick:0;
  const x=(f?.x ?? s*61)+s*duck*16;
  const y=h-32-(f?.rise??0)-jump*(s>0?96:52);
  return {
    hip:f?.hip ?? s*32,
    x:mix(x,contact?.x ?? 211,kickFoot),
    y:mix(y,contact?.y ?? 35,kickFoot),
    roll:(f?.roll??0)+jump*(s>0?-14:26)-kickFoot*(contact?0:20),
    bend:.23+.77*Math.max(stride?.weight??0,jump,duck,kickFoot),
  };
}
