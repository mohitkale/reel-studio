// One continuous object path, shared by both wrists during a transfer.
// All positions are computed from the playhead. No mutable owner on seeks.
function handledItem(item){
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
  const k=a.scale,face=a.facing==="left"?-1:1, R=h.radius;
  const grab=h.pickup==="grab", age=t-h.at;
  const dip=grab?smooth((age+.45)/.45)*(1-smooth(age/.45)):0;
  const give=b?smooth((t-h.pass+.43)/.43):0, take=b?smooth((t-h.pass)/.46):0;
  const hold=smooth((age+.42)/.42), lift=h.pickup==="carry"?1:smooth(age/.45);
  const carrier=a.steps && t>=a.at?travelPose(a,t):planted(a,a.x,224-119*dip,28*dip,61+13*dip);
  const targetY=880-({cup:54,book:62,parcel:51,ball:55})[h.item];
  const pickupX=a.x+face*(193*k+R);
  let x=mix(pickupX,carrier[0]+face*(153*k+R),lift);
  let y=mix(grab?targetY:880-k*307,carrier[1]-k*53,lift);
  if(b){
    const sharedX=a.to+face*(196*k+R);
    const sharedY=880-658*k*b.scale/(k+b.scale);
    x=mix(mix(x,sharedX,give),b.x-face*(153*b.scale+R),take);
    y=mix(mix(y,sharedY,give),880-277*b.scale,take);
    const receiver=planted(b,b.x,224,0);
    reachHand(receiver,1,b.scale,-face,x+face*(R+19*b.scale),y,face*90,give);
    receiver.open=give>.35 && t<h.pass;
    poses.set(b.actor,receiver);
  }
  reachHand(carrier,1,k,face,x-face*(R+19*k),y,-face*90,hold*(1-take));
  carrier.open=(age<0 && hold>.35) || (take>0 && take<.64);
  poses.set(a.actor,carrier);
  if(!grab && age<0){
    const elapsed=Math.min(h.at-shot.start,-age);
    const fraction=elapsed/(h.at-shot.start);
    x=mix(pickupX,face===1?2050:-130,fraction);
    // A high lob clears people further along the delivery lane. Both
    // endpoints stay fixed regardless of the time allowed for the toss.
    const height=Math.min(396,510*(h.at-shot.start));
    y-=fraction*180+4*height*fraction*(1-fraction);
  }
  if(reduced){
    poses.clear();
    const owner=t<h.pass||!b?a:b;
    const dir=owner.facing==="left"?-1:1;
    const mark=t>=owner.at+owner.duration*.5?owner.to:owner.x;
    x=mark+dir*(153*owner.scale+R);
    y=880-277*owner.scale;
    const rest=planted(owner,mark,224,0);
    reachHand(rest,1,owner.scale,dir,x-dir*(R+19*owner.scale),y,-dir*90);
    poses.set(owner.actor,rest);
  }
  layer.innerHTML=handledItem(h.item);
  move("handled",x,y,!reduced&&!grab&&age<0?face*age*280:0);
  return poses;
}
