// Stage-space poses use the same sockets as the gait and the physics bake.
function socket(pose,s,k,face){
  const r=pose[3]*Math.PI/180, x=s*face*(pose[28]??76);
  return [pose[0]+k*(Math.cos(r)*x+105*Math.sin(r)),pose[1]+k*(Math.sin(r)*x-105*Math.cos(r))];
}
function reachHand(pose,s,k,face,x,y,angle,weight=1){
  const i=s===-1?7:17;
  const [ax,ay]=socket(pose,s,k,face);
  let dx=mix(pose[i+2],x,weight)-ax,dy=mix(pose[i+3],y,weight)-ay;
  const limit=Math.min(1,166*k/Math.max(1,Math.hypot(dx,dy)));
  dx*=limit;dy*=limit;
  const [ex,ey]=chainJoint(ax,ay,ax+dx,ay+dy,83*k,-s*face);
  pose.splice(i,5,ex,ey,ax+dx,ay+dy,mix(pose[i+4],angle,weight));
}
function planted(a,x,h,lean,spread=61,lift=0){
  const k=a.scale, face=a.facing==="left"?-1:1;
  const r=lean*Math.PI/180, y=880-h*k;
  const p=[x,y,0,lean*face,x+face*k*(4+248*Math.sin(r)),y-263*k*Math.cos(r),face*lean*.47];
  for(const s of [-1,1]){
    const ax=x+s*face*spread*k,ay=880-k*(32+(s>0?lift:0));
    const [kx,ky]=chainJoint(x+32*s*face*k,y,ax,ay,98*k,face*mix(.23,1,smooth((224-h)/42)));
    p.push(x+s*face*106*k,y-33*k,x+s*face*110*k,y+44*k,0,kx,ky,ax,ay,0);
  }
  p.push(32,76);
  return p;
}
function blendPose(a,b,u){
  return b.map((n,i)=>mix(a[i]??(i===27?32:76),n,u));
}
function balancePose(a,impact,body){
  const k=a.scale, face=a.facing==="left"?-1:1;
  if(body){
    if(!(body.rise>=0))return;
    const age=body.rise, p=body.pose;
    // Shift weight over the feet, plant the palms, tuck one knee, then
    // extend the legs. Counter-lean for a beat before settling.
    const tuck=smooth(age/.48), stand=smooth((age-.42)/.68);
    const x=body.stand??Math.min(1920-195*k,Math.max(195*k,p[0]));
    const lean=22*(1-stand)-5*Math.sin(Math.PI*smooth((age-.95)/.41));
    const pose=planted(a,x,87+137*stand,lean,61,0);
    const brace=1-smooth((age-.48)/.46);
    for(const s of [-1,1]){
      const px=x+face*k*(s===1?164:-91);
      reachHand(pose,s,k,face,px,880-24*k,-face*s*47,brace);
    }
    const result=blendPose(p,pose,tuck);
    result.balanced=age>1;
    return result;
  }
  const hit=a.react==="stumble" && impact;
  if(!hit && a.action!=="stumble")return;
  const at=hit?hit.at:a.at;
  if(t<at)return;
  const u=clamp((t-at)/(hit?1.35:a.duration));
  const original=a.steps?travelPose(a,at):planted(a,a.x,224,0);
  const dir=hit?Math.sign(original[0]-hit.x)||face:face;
  const dip=Math.sin(Math.PI*smooth(u/.63)),steady=Math.sin(Math.PI*smooth((u-.4)/.6));
  const x=original[0]+dir*k*68*smooth(u/.68);
  const counter=dir*face*(dip*23-steady*9);
  const pose=planted(a,x,224-53*dip-10*steady,counter,61+35*dip,48*dip);
  for(const s of [-1,1]){
    reachHand(pose,s,k,face,x+s*face*205*k,pose[1]-k*(112+s*57),-s*face*90,clamp(dip*1.6+steady*.55));
  }
  const result=blendPose(original,pose,smooth(u/.17));
  result.balanced=u>.7;
  return result;
}
