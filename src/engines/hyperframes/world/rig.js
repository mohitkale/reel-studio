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
  return `<path d="M-67-6L-76-113Q-54-177 0-157Q61-173 74-109L67-6Q0 14-67-6Z" fill="${color}"/>
    ${details[design] ?? '<path d="M-45-146L0-97L45-146M-69-30H65" stroke="#fff4ca" stroke-width="17"/>'}`;
}
function rig(member,i){
  const id="hero"+i, {design,color}=member;
  const tone=tones[member.skin ?? complexion[design]];
  const node=el(id);
  actor(id,{design,tone,hair:headwear[design]});
  const head=el(id+"Head");
  node.innerHTML=`<g id="${id}Hip">
    <g id="${id}Leg-1"/><g id="${id}Leg1"/>
    <g id="${id}Torso"><g id="${id}Arm-1"/>
      ${wardrobe(design,color)}<g id="${id}Arm1"/>
    </g></g>`;
  el(id+"Torso").append(head);
  return {id,node,tone,member,i};
}
// Solve two linked bones from the hip/shoulder to an ankle or wrist target.
// Shortening a stride flexes the knee instead of scaling the leg.
function joint(x,y,u,v,r,bend){
  const dx=u-x,dy=v-y,d=Math.max(1,Math.hypot(dx,dy));
  const offset=bend*Math.sqrt(Math.max(0,r*r-d*d/4))/d;
  return [(x+u)/2+dy*offset,(y+v)/2-dx*offset];
}
function limb(x,y,u,v,r,bend,color,arm){
  const [j,k]=joint(x,y,u,v,r,bend);
  const d=`M${x} ${y}L${j} ${k}L${u} ${v}`;
  const width=arm?41:52;
  return `<path d="${d}" stroke-width="${width+13}"/>
    <path d="${d}" stroke="${color}" stroke-width="${width}"/>`;
}
function leg(id,s,u,v,angle,accent){
  el(id+"Leg"+s).innerHTML=limb(s*31,0,u,v,98,1,s>0?"#46526a":"#343853",false)+
    `<g transform="translate(${u} ${v}) rotate(${angle})">
      <path d="M-29-7L19-12Q32 0 54 3Q72 9 62 29H-32Z" fill="${accent}"/>
      <path d="M-31 17H65V32H-31Z" fill="#fff3d6" stroke-width="6"/>
      <path d="M13-2l8-10m5 16 8-10" stroke="#fff3d6" stroke-width="6"/></g>`;
}
function armPose(id,s,u,v,tone,color,point){
  const x=59*s,y=-116;
  const d=limb(x,y,u,v,83,-s,tone,true);
  el(id+"Arm"+s).innerHTML=d+`<circle cx="${x}" cy="${y}" r="32" fill="${color}"/>
    <g transform="translate(${u} ${v})">
      <path d="M-18-18Q-39-5-20 17Q5 40 25 13${point?"L67 0Q84-17 59-19L22-13":"Q42-22 3-26"}Q-13-38-18-18Z" fill="${tone}"/>
      <path d="M-13-17Q7-18 9-2" stroke-width="6"/></g>`;
}
function puppet(rig,a,impact){
  const {id,member,tone,i}=rig;
  const p=phase(a.at,a.at+a.duration);
  const moving=a.steps>0;
  const progress=reduced ? +(p>=.5) : moving ? p : ease(a.at,a.at+a.duration);
  const x=mix(a.x,a.to,progress);
  const face=a.facing==="left"?-1:1;
  const active=reduced ? 0 : Math.min(1,p*6,(1-p)*6);
  const pose=name=>a.action===name?active:0;
  const react=impact && !reduced ? clamp((t-impact.at)*9)*clamp((impact.at+1.13-t)*3) : 0;
  const response=name=>a.react===name?react:0;
  const jump=pose("jump")*4*p*(1-p);
  const duck=Math.max(pose("duck"),response("duck"));
  const cheer=Math.max(pose("cheer"),response("cheer"));
  const fall=reduced?0:Math.max(a.action==="fall"?ease(a.at,a.at+a.duration*.78):0,
    impact && a.react==="fall"?ease(impact.at,impact.at+.56):0);
  const dance=pose("dance"), flinch=response("flinch");
  const kick=pose("kick")*Math.sin(Math.PI*p)**3;
  const run=pose("run"), stride=pose("walk")+run;
  const cycle=p*a.steps*Math.PI;
  const swing=Math.cos(cycle)*stride;
  const beat=reduced?0:Math.sin(10*t+i);
  const bounce=(1-Math.cos(2*cycle))*(5+9*run)*stride+Math.abs(beat)*(dance*31+cheer*36);
  const talk=line?.speaker===member.id;
  const nod=reduced?0:Math.sin(t*4+i)*3+(talk?Math.sin(t*17)*4:0);
  const h=203-75*duck-24*flinch-89*fall+nod*.6;
  const scale=member.scale*(data.cast.length>4?.84:1);
  move(id,x,880,0,scale*face,scale);
  move(id+"Hip",0,-h-jump*202-bounce,-88*fall);
  const lean=14*run+5*pose("walk")+19*duck-15*kick-23*flinch+beat*12*dance;
  move(id+"Torso",0,0,lean);
  for(const s of [-1,1]){
    const front=s===1;
    const lift=Math.max(0,-s*Math.sin(cycle))*stride;
    const foot=s*(51+duck*38)+s*swing*(61+39*run)+(front?147*kick:-30*kick);
    const ankle=h+89*fall-32+bounce*pose("walk")-lift*(51+39*run)-jump*(front?83:46)-(front?149*kick:0);
    leg(id,s,foot,ankle,lift*38-(front?kick*21:0),member.color);
    const wave=front?pose("wave"):0;
    const pointing=front?pose("point"):0;
    const up=Math.max(cheer,wave,jump*.85,dance*(.68+s*beat*.32));
    const gesture=front&&talk&&!reduced&&!moving&&a.action==="stand"?.55+beat*.1:0;
    const u=s*(98+up*31)+42*wave*Math.sin(17*t)-s*swing*83+pointing*114+
      gesture*95+(front?-10:56)*kick;
    const v=29-268*up-151*pointing-135*gesture-116*flinch-71*run-57*duck-83*kick;
    armPose(id,s,u,v,tone[0],member.color,pointing>.65);
  }
  move(id+"Head",7,-236+nod,-lean*.59+6*beat*dance,.64);
  move(id+"Face",14,3+duck*10);
  const blink=reduced?1:Math.max(.045,clamp(Math.abs(((t+.54*i)%3.1)-2.43)*13));
  const mood=flinch>.1||fall>.1?"gasp":cheer?"smile":a.expression ?? "smile";
  for(const s of [-1,1]){
    move(id+"Eye"+s,0,0,0,1,blink);
    move(id+"Iris"+s,9-s*3,5+duck*6);
    move(id+"Brow"+s,0,-60-12*(flinch+cheer),s*(mood==="frown"?-14:7));
  }
  const phone=talk && (line.mouth?.[Math.floor((t-line.at)*data.visRate)] ?? (Math.sin(21*t)>0?"a":"e"));
  const shape=!phone||phone===" "?mood:"ourj".includes(phone)?"gasp":"iself".includes(phone)?"e":phone;
  el(id+"Jaw").innerHTML=mouths[shape] ?? mouths[mood];
  move(id+"Shadow",x,880,0,(1-.41*jump+fall)*scale,scale);
  return x;
}
