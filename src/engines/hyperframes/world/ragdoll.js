// A seek samples the same fixed-step poses as the props. Only play a fall
// in the shot that owns it, even if the props continue into the next cut.
function sampleBody(shot,key){
  for(const track of [...shot.standalone,data.tracks[shot.track]]){
    if(!track)continue;
    const pose=track.poses.find(p=>p.actor===key && track.at+p.first/track.rate>=shot.start);
    if(!pose || (shot.routine && pose.steady!==undefined && (t-track.at)*track.rate>pose.steady+.65*track.rate))continue;
    const frame=Math.min(pose.frames.length-1,(t-track.at)*track.rate-pose.first);
    if(frame<0)continue;
    const i=Math.floor(frame), next=pose.frames[i+1]??pose.frames[i];
    return {
      pose:pose.frames[i].map((v,k)=>mix(v,next[k],frame-i)),
      elapsed:t-track.at-pose.first/track.rate,
      rise:pose.rise===undefined?undefined:t-track.at-pose.rise/track.rate,
      steady:pose.steady===undefined?undefined:t-track.at-pose.steady/track.rate,
      balanced:pose.steady!==undefined && (t-track.at)*track.rate>=pose.steady,
      landing:shot.impacts.find(h=>h.landing===key),
    };
  }
}

// Convert the stage-space solver samples (video/ragdoll.ts) back into
// the existing mirrored SVG groups. Sleeves and shoes retain their pivots.
function drawBody({id,tone,member},pose,face,scale){
  const [x,y,hip,torso,hx,,head]=pose;
  const local=(at,angle)=>{
    const dx=(pose[at]-x)/scale,dy=(pose[at+1]-y)/scale;
    const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    return [face*(dx*c+dy*s),dy*c-dx*s];
  };
  move(id,x,y,0,face*scale,scale);
  move(id+"Hip",0,0,face*hip);
  move(id+"Torso",0,0,face*(torso-hip));
  move(id+"Head",...local(4,torso),face*(head-torso),.64);
  let left=Math.min(x,hx-125*scale),right=Math.max(x,hx+125*scale);
  for(const s of [-1,1]){
    const i=s<0?7:17;
    paintArm(id,s,tone[0],member.color,...local(i,torso),...local(i+2,torso),
      face*(pose[i+4]-torso),pose.digits?.[s<0?0:1]??(s===1 && pose.fingers?pose.fingers:"rest"),pose[28]);
    const [u,v]=local(i+7,hip);
    leg(id,s,{pivot:pose.pivot,hip:(pose[27]??32)*s,x:u,y:v,knee:local(i+5,hip),roll:face*(pose[i+9]-hip)},member.color);
    left=Math.min(left,pose[i+7]-40*scale);
    right=Math.max(right,pose[i+7]+40*scale);
  }
  const center=(left+right)/2;
  move(id+"Shadow",center,880,0,Math.max(scale,(right-left)/296),scale);
  return center;
}
