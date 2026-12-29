const tones = {
  umber:["#96533d","#693039"], honey:["#e6a06f","#bb6050"], peach:["#ffb77b","#eb8056"],
  copper:["#c56c49","#943e36"], sand:["#ffd294","#e89a66"],
};
const complexion = {courier:"honey",athlete:"umber",inventor:"copper",skater:"sand",curls:"copper",beret:"honey",visor:"peach"};
const headwear = {
  courier:`<path d="M-163 8Q-212-114-98-145H119L169-76L146 3L119-74Q-10-32-111-69Z" fill="#593441"/>
    <path d="M-182-72Q-181-228-34-233Q151-256 167-111Z" fill="#ffbd37"/>
    <path d="M-19-224Q42-195 23-102" stroke="#d77b34"/>
    <path d="M-178-78Q34-145 181-137Q293-129 219-90L35-73Q-23-40-178-48Z" fill="#ff8841"/>
    <path d="M48-191h66l-8 36H42Z" fill="#fff2bf" stroke-width="6"/>`,
  athlete:`<path d="M-154 8Q-228-13-186-85Q-235-149-158-174Q-157-239-89-222Q-21-297 41-229Q110-268 145-192Q230-191 182-107Q225-56 154-9L119-82H-121Z" fill="#38273d"/>
    <path d="M-142-136q-3-40 41-34m26-17q25-32 60-9m60 22q50-23 75 17" stroke="#684257" stroke-width="17"/>
    <path d="M-167-120Q-45-155 171-109L168-58Q-5-89-164-63Z" fill="#ffecb2"/>
    <path d="M-161-92Q-16-122 166-86" stroke="#f56246" stroke-width="16"/>`,
  inventor:`<path d="M-165 16l-60-95 53-3-63-94 99 28-20-109 84 54 55-101 43 80 113-66-21 93 113-6-66 72 71 43-80 87-33-84Q0-48-88-94L-141-8Z" fill="#fff0cb"/>
    <path d="M-183-136Q-39-190 180-150" stroke-width="32"/>
    ${[-1,1].map(s=>`<g transform="translate(${s*69} -146)"><circle r="63" fill="#ffc153"/><circle r="43" fill="#49c1b8"/><path d="M-19 9L3-24" stroke="#fff7d2" stroke-width="14"/></g>`).join("")}`,
  skater:`<path d="M-153 43Q-197 9-167-143L113-154Q200-94 164 53L119-46 83-32 70-74Q17-11-67-32L-95-55Z" fill="#522941"/>
    <path d="M-175-96Q-209-267-37-254Q113-287 171-92Z" fill="#9c6ab3"/>
    <path d="M-38-243Q-96-207-80-112M-21-241Q24-217 27-107M31-231Q85-214 115-99" stroke="#704680" stroke-width="14"/>
    <path d="M-181-127Q-6-172 175-132L186-60Q-62-101-179-48Z" fill="#cf87bf"/>
    <rect x="71" y="-124" width="68" height="49" rx="9" fill="#ffdf83"/>`,
};
function wardrobe(design,color){
  const details={
    courier:`<path d="M-64-122L73-34" stroke-width="28"/><path d="M-64-122L73-34" stroke="#ffaf4d" stroke-width="15"/>
      <rect x="23" y="-60" width="91" height="73" rx="12" fill="#d46238"/><path d="M27-38L79-30 110-43" stroke="#ffc455"/>`,
    athlete:`<path d="M-54-143Q-9-73 54-143M-70-31H70" stroke="#fff1bb" stroke-width="14"/>
      <path d="M-19-93H14L-8-51" stroke="#fff2bc" stroke-width="15"/>`,
    inventor:`<path d="M-66-134L-38-151L0-44L39-151L71-134L83 23H-80Z" fill="#fff3ce"/>
      <path d="M-39-139L-56-110L0-44L49-115L37-134M0-44V20"/><rect x="21" y="-52" width="44" height="28" fill="#9bd1b8"/>`,
    skater:`<path d="M-79-145Q-130-70-1-113Q104-92 82-143Z" fill="#a76aa8"/>
      <path d="M-17-110v45m30-45v33" stroke="#ffde99"/><path d="M-49-20l18-29h60l20 29" stroke-width="6"/>`,
    beret:'<path d="M-65-137L0-68 61-137M0-68V-10" stroke="#ffcb5a" stroke-width="22"/>',
  };
  return `<path d="M-66-2L-76-110Q-75-138-33-145Q0-115 33-145Q75-138 76-110L66-2Q0 14-66-2Z" fill="${color}"/>
    ${details[design] ?? '<path d="M-45-146L0-97L45-146M-69-30H65" stroke="#fff4ca" stroke-width="17"/>'}`;
}
function rig(member,i){
  const id="hero"+i, {design,color}=member;
  const tone=tones[member.skin ?? complexion[design]];
  const node=el(id);
  actor(id,{design,tone,hair:headwear[design]});
  const head=el(id+"Head");
  head.innerHTML=`<g id="${id}Front">${head.innerHTML}</g>`+alternateHead(id,member,tone);
  node.dataset.view="front";
  node.innerHTML=`<g id="${id}Hip">
    <g id="${id}Leg-1"/><g id="${id}Leg1"/>
    <g id="${id}Torso">
      <path d="M-31-187V-124H31V-187Z" fill="${tone[0]}"/>
      <g id="${id}Shirt">${wardrobe(design,color)}</g><g id="${id}Arm-1"/><g id="${id}Arm1"/>
    </g></g>`;
  el(id+"Torso").append(head);
  return {id,node,tone,member,i};
}
function leg(id,s,f,accent){
  const {hip,x,y,roll,bend}=f;
  const [kneeX,kneeY]=f.knee??chainJoint(hip,0,x,y,98,bend);
  const d=`M${hip} -8L${kneeX} ${kneeY}L${x} ${y}`;
  const pants=s>0?"#48546d":"#374359";
  const rear=el(id).dataset.view==="back";
  el(id+"Leg"+s).innerHTML=`<path d="${d}" stroke-width="59"/>
    <path d="${d}" stroke="${pants}" stroke-width="46"/>
    <g transform="translate(${x} ${y}) rotate(${roll})">
      ${rear?`<rect x="-30" y="-13" width="60" height="42" rx="10" fill="${accent}"/>
      <path d="M-31 21H31V31H-31Z" fill="#ffeed2"/><path d="M-14 2H14" stroke="#fff3d6"/>`:`
      <path d="M-27-13L19-13Q29-1 47 2Q65 6 58 28H-30Z" fill="${accent}"/>
      <path d="M-29 18H60V31H-29Z" fill="#fff3d6" stroke-width="6"/>
      <path d="M11 0l7-10m7 16 7-10" stroke="#fff3d6" stroke-width="6"/>`}</g>`;
}
function handArt(tone,gesture){
  // The wrist enters from above. Keep the thumb on the inside of each palm.
  const palm=gesture==="point"?
    "M-16-10Q-27-1-21 13Q-15 24-5 25L-3 62Q4 76 11 62L15 27Q32 20 20-8Z":
    gesture==="open"?
    "M-16-9L-32 6Q-38 18-22 15L-17 12L-15 36Q-10 47-4 36L-2 43Q6 50 10 39Q20 44 21 31Q30 33 27 18L19-8Z":
    "M-17-10Q-34 1-22 18Q-19 29-5 29Q9 34 19 24Q30 13 17-10Z";
  return `<path d="${palm}" fill="${tone}" stroke-width="6"/>
    <path d="${gesture==="open"?"M-4 36V20M10 39V21M21 31V19":"M-20 13Q-8-1 0 12M11 24l2-7"}" stroke-width="4.5"/>`;
}
function armPose(id,s,tone,color,a){
  const front=s>0;
  const {wave,point,up,duck,flinch,kick,gesture,push,contact}=a;
  const x=s*76, y=-105;
  // Two independent shoulder sockets, with the sleeve aligned to the
  // upper arm. A resting elbow stays outside the seam on either side.
  const lift=front?Math.max(wave,point,gesture,push):0;
  let u=s*(110+kick*46+duck*28);
  let v=44-48*kick-49*duck;
  const raised=Math.max(up,flinch);
  u=mix(u,s*(188+9*flinch),raised);
  v=mix(v,-216+87*flinch,raised);
  if(front){
    const tx=push?(contact?.x??224):wave?182+37*Math.sin(t*12):point?217:198+38*Math.sin(t*6);
    const ty=push?(contact?.y??-99):wave?-209:point?-103:-81;
    u=mix(u,tx,lift);
    v=mix(v,ty,lift);
  }
  const dx=u-x,dy=v-y;
  const reach=Math.min(1,166/Math.max(1,Math.hypot(dx,dy)));
  u=x+dx*reach; v=y+dy*reach;
  // Keep the elbows outside the ribs through a passing stride. The
  // forearms can move toward the chest without crossing at the wrists.
  const bend=mix(.42,-1,Math.max(raised,lift));
  const [jx,jy]=chainJoint(x,y,u,v,83,s*bend);
  const angle=front&&point>.52?-94:front&&push>.65?-90:Math.atan2(jx-u,v-jy)*180/Math.PI;
  const style=front&&point>.52?"point":Math.max(up,lift,flinch)>.5?"open":"rest";
  paintArm(id,s,tone,color,jx,jy,u,v,angle,style);
}
function paintArm(id,s,tone,color,jx,jy,u,v,angle,style,shoulder=76){
  const x=s*shoulder,y=-105;
  const d=`M${x} ${y}L${jx} ${jy}L${u} ${v}`;
  const sleeve=Math.atan2(x-jx,jy-y)*180/Math.PI;
  el(id+"Arm"+s).innerHTML=`<path d="${d}" stroke-width="50"/>
    <path d="${d}" stroke="${tone}" stroke-width="37"/>
    <g transform="translate(${x} ${y}) rotate(${sleeve}) scale(${s} 1)">
      <path d="M-16-22Q21-26 26 4L29 35Q0 47-27 36L-26 7" fill="${color}"/>
      <path d="M-22 26Q0 33 24 25" stroke="#fff4ca" stroke-width="5" opacity=".83"/>
    </g>
    <g transform="translate(${u} ${v}) rotate(${angle}) scale(${s} 1)">${handArt(tone,style)}</g>`;
}
function puppet(rig,a,impact,body,held){
  const {id,member,tone,i}=rig;
  setView(rig,a.view??"front");
  const p=phase(a.at,a.at+a.duration);
  const face=a.facing==="left"?-1:1, scale=a.scale;
  const stopped=(a.react==="flinch"||a.react==="stumble") && impact && impact.at<=t;
  const stride=!reduced && a.steps && !body ? travelPose(a,stopped?impact.at:t) : null;
  const progress=reduced ? +(p>=.5) : ease(a.at,a.at+a.duration);
  const active=reduced?0:smooth(Math.min(p,1-p)*5);
  const pose=name=>a.action===name?active:0;
  const react=impact && !reduced ? smooth((t-impact.at)*9)*smooth((impact.at+1.13-t)*3) : 0;
  const response=name=>a.react===name?react:0;
  const jump=pose("jump")*4*p*(1-p)*clamp((846/scale-690)/196);
  const duck=Math.max(pose("duck"),response("duck"));
  const cheer=Math.max(pose("cheer"),response("cheer"));
  const dance=pose("dance"), flinch=response("flinch");
  const contact=a.strike;
  const strike=contact?smooth((t-contact.at+.27)/.27)*smooth((contact.at+.28-t)/.28):Math.sin(Math.PI*p)**3;
  const kick=!reduced&&a.action==="kick"?strike:0;
  const push=!reduced&&a.action==="push"?strike:0;
  const beat=reduced?0:Math.sin(10*t+i);
  const talk=line?.speaker===member.id;
  const nod=reduced?0:Math.sin(t*3.4+i)*3+(talk?Math.sin(t*17)*3:0);
  const h=224-74*duck-17*flinch-11*dance*Math.max(0,-beat);
  const bounce=Math.max(0,beat)*(dance*23+cheer*32);
  const turn=a.view==="profile"?1:a.view==="back"?0:body?(76-(body.pose[28]??76))/44*(1-smooth(body.elapsed*4)):
    stride && !stopped && !cheer && !duck?(76-stride[28])/44:0;
  const far=el(id+"Arm1"), shirt=el(id+"Shirt");
  if(turn>.1 && far.nextElementSibling!==shirt) shirt.before(far);
  else if(turn<=.1 && far.nextElementSibling!==el(id+"Head")) el(id+"Head").before(far);
  // Counter the character mirror so jersey numbers always read forwards.
  move(id+"Shirt",0,0,0,(1-.23*turn)*(member.design==="athlete"?face:1),1);
  let x=stride?stride[0]:mix(a.x,a.to,progress);
  const acting=!reduced && balancePose(a,impact,body);
  if(held || acting){
    x=drawBody(rig,held??acting,face,scale);
  }else if(body){
    x=drawBody(rig,body.pose,face,scale);
  }else if(stride && !stopped && !duck && !cheer){
    drawBody(rig,stride,face,scale);
  }else{
    move(id,x,880,0,scale*face,scale);
    move(id+"Hip",0,-h-jump*196-bounce,0);
    const lean=19*duck-9*kick-19*flinch+beat*10*dance;
    move(id+"Torso",0,0,lean);
    for(const s of [-1,1]){
      const foot=footPose({jump,duck,kick,h,contact},s);
      leg(id,s,foot,member.color);
      const gesture=talk&&!reduced&&!stride&&a.action==="stand"?.56+beat*.04:0;
      armPose(id,s,tone[0],member.color,{
        wave:pose("wave"),point:pose("point"),gesture,kick,duck,flinch,push,contact,
        up:Math.max(cheer,jump*.7,dance*(.65+s*beat*.35)),
      });
    }
    move(id+"Head",4,-263+nod,-lean*.59+6*beat*dance,.64);
    move(id+"Shadow",x,880,0,(1-.41*jump)*scale,scale);
  }
  move(id+"Face",14+38*turn,3+duck*10,0,1-.16*turn,1);
  const landing=body && body.landing;
  const squeeze=landing ? clamp((Math.abs(t-landing.at)-.048)*16) : 1;
  const blink=reduced?1:Math.max(.045,Math.min(squeeze,clamp(Math.abs(((t+.54*i)%3.1)-2.43)*13)));
  const settled=body && (landing?t>landing.at+.36:body.elapsed>1.25);
  const mood=acting?.balanced?"smile":settled?"frown":flinch>.1||body||acting?"gasp":cheer?"smile":a.expression ?? "smile";
  for(const s of [-1,1]){
    move(id+"Eye"+s,0,0,0,1,blink);
    move(id+"Iris"+s,9-s*3,5+duck*6);
    move(id+"Brow"+s,0,-60-12*(flinch+cheer),s*(mood==="frown"?-14:7));
  }
  const phone=talk && (line.mouth?.[Math.floor((t-line.at)*data.visRate)] ?? (Math.sin(21*t)>0?"a":"e"));
  const shape=!phone||phone===" "?mood:"ourj".includes(phone)?"gasp":"iself".includes(phone)?"e":phone;
  el(id+"Jaw").innerHTML=mouths[shape] ?? mouths[mood];
  if(a.view==="profile"){
    move(id+"SideEye",0,0,0,1,blink);
    el(id+"SideMouth").innerHTML=mouths[shape]??mouths[mood];
  }
  return x;
}
