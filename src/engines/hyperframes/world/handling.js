// Render the same baked grip constraints for forward playback and seeks.
function handledItem(item,storytime){
  if(storytime && item==="parcel") return storyParcel();
  if(item==="ball")return propArt({shape:"ball",width:110,height:110},0);
  if(item==="cup")return `<path d="M-36-49H36L29 51H-29Z" fill="#fff3d8"/>
    <path d="M-35-20H35L32 25H-32Z" fill="#137f78"/><path d="M-40-47V-57H-33V-66H33V-57H40V-47Z" fill="#754037"/>
    <ellipse rx="11" ry="15" fill="#ffdb80" transform="rotate(33)"/><path d="M-4-12L4 12" stroke-width="4"/>`;
  if(item==="book")return `<rect x="-48" y="-59" width="96" height="118" rx="8" fill="#237e9b"/>
    <path d="M-32-56V52M-43 48H45" stroke="#fff3ce"/><path d="M-19-32H26M-19-18H12" stroke="#ffce55"/>`;
  return `<rect x="-61" y="-48" width="122" height="96" rx="6" fill="#dd8644"/>
    <path d="M-12-46V-10L0-20L12-10V-46" fill="#f8c971"/>
    <rect x="5" y="5" width="42" height="27" rx="4" stroke="none" fill="#fff6d6"/>`;
}
function handleProp(shot){
  const layer=el("handled"), h=shot.handling;
  const poses=new Map();
  if(!h){layer.innerHTML="";return poses;}
  const a=shot.actors.find(a=>a.actor===h.actor);
  const b=shot.actors.find(a=>a.actor===h.giveTo);
  const grip=shot.grip;
  if(grip){
    const pos=Math.min(grip.frames.length-1,Math.max(0,(t-grip.at)*grip.rate-grip.first));
    const i=Math.floor(pos), frame=grip.frames[i], next=grip.frames[i+1]??frame;
    const v=j=>mix(frame[j],next[j],pos-i);
    for(const [index,actor] of [a,b].entries()){
      if(!actor)continue;
      const pose=gripGoal(h,actor,t,index===1,h.sharedY);
      const at=4+5*index;
      pose.splice(17,5,v(at),v(at+1),v(at+2),v(at+3),v(at+4));
      pose.fingers={...fingers(h,grip,index,t,actor.scale),scale:actor.scale,face:actor.facing==="left"?-1:1};
      pose.open=!pose.fingers.active && pose.fingers.fan>.5;
      poses.set(actor.actor,pose);
    }
    layer.innerHTML=handledItem(h.item,shot.storytime);
    move("handled",v(0),v(1),v(2));
    return poses;
  }
  // Reduced motion holds the prop still and changes owner at the cue.
  const owner=t<h.pass || !b?a:b;
  const dir=owner.facing==="left"?-1:1;
  const mark=t>=owner.at+owner.duration*.5?owner.to:owner.x;
  const released=t>=h.releaseAt;
  const x=mark+dir*(153*owner.scale+h.radius);
  const y=released?880-({cup:54,book:62,parcel:51,ball:55})[h.item]:880-277*owner.scale;
  const rest=planted(owner,mark,224,0);
  if(!released) reachHand(rest,1,owner.scale,dir,x-dir*(h.radius+19*owner.scale),y,-dir*90);
  if(!released)rest.fingers={...fingers(h,null,0,t,owner.scale),face:dir,scale:owner.scale};
  poses.set(owner.actor,rest);
  layer.innerHTML=handledItem(h.item,shot.storytime);
  move("handled",x,y);
  return poses;
}
