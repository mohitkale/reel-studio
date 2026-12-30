// Each expression swaps the eyelids, brows and lip contours as a unit.
// The gaze can move independently inside the drawn eye sockets.
function storyEyes(f,sheet){
  const {face,look}=f.key;
  const alert=face==="shock", flat=face==="flat", calm=face==="content";
  const closed=calm||face==="joy"||face==="squint"||f.blink;
  const [gx,gy]=f.dance && f.key.view==="profile"?[9+7*f.dance.speed,13*f.dance.lookY]:
    f.dance && (!look || look==="prop")?[12,f.dance.lookY*15]:
    ({viewer:[-2,0],away:[-19,-2],up:[8,-20],prop:[14,16]})[look??"prop"];
  const profile=f.key.view==="profile", front=f.key.view==="front";
  return (profile?[1]:[-1,1]).map(side=>{
    const left=side<0;
    const brow=({proud:-2,curious:left?-27:0,uneasy:left?-6:-23,angry:10,shock:-36,flat:6,tender:-8})[face]??-5;
    const tilt=({angry:-24,uneasy:20,tender:12,shock:5,proud:-10})[face]??0;
    const r=alert?17:face==="uneasy"?23:face==="tender"?33:28;
    const white=flat?"M-54-8L53-14Q47 55 3 55Q-49 58-54-8Z":
      "M-53 1C-53-84 51-89 53-3C57 81-51 84-53 1Z";
    const lid=face==="squint"?`M${side*38}-27L${-side*35} 0L${side*35} 18`:
      calm?"M-46-4Q-3 32 46-9":"M-45 11Q-7-47 42 3";
    const x=profile?104:front?side*87:left?-56:119;
    return `<g transform="translate(${x} ${front?25:left?29:21}) scale(${front||left?1:.91} 1)">
      <path d="M-44 4Q-17-18 38-5" transform="translate(0 ${-74+brow}) rotate(${side*tilt})" stroke-width="15"/>
      ${closed?`<path d="${lid}" stroke-width="13"/>`:
        `<g transform="scale(${alert?1.16:1} ${alert?1.19:1})">
          <path d="${white}" stroke-width="6" fill="#fffdf2"/>
          <g transform="translate(${gx} ${flat?(look==="viewer"?15:22):gy})">
            <ellipse rx="${r}" ry="${flat?22:r*1.15}" stroke="none" fill="#271d35"/>
            <ellipse cx="-7" cy="-10" rx="${alert?4:8}" ry="${alert?5:10}" fill="#fffef3" stroke="none"/>
            ${!alert?'<circle cx="9" cy="9" r="4.5" fill="#f5b093" stroke="none"/>':""}
          </g>
          <path d="${flat?"M-53-9L55-14":"M-53 1C-53-84 51-89 53-3"}" stroke-width="10"/>
          <path d="M${side*45} -29l${side*16} -8" stroke-width="8"/>
        </g>`}
      ${sheet.glasses?`<circle r="79" stroke-width="9"/><path d="M-55-27Q-49-48-32-53" stroke="#fffefa" stroke-width="11"/>`:""}
    </g>`;
  }).join("")+(sheet.glasses?`<path d="${profile?"M-65-6L32 16":front?"M-9 18Q0 8 9 18M-209-6L-166 16M209-6L166 16":"M24 18Q33 5 47 15M-209-8L-133 16"}" stroke-width="10"/>`:"");
}

// Width, opening, visible enamel, and corner lift. Use interpolation between recorded samples.
const lipsTrack={
  m:[32,0,0,0], a:[43,47,8,2], e:[47,28,10,3], i:[46,17,11,4],
  s:[38,11,11,1], l:[35,15,7,0], f:[36,9,9,0],
  j:[27,14,9,1], r:[24,16,2,0], u:[16,25,0,0], o:[23,37,0,0]
};
function articulatedMouth(f,lipsAt){
  const step=(t-line.at)*data.visRate, i=Math.floor(step);
  const key=j=>lipsTrack[line.mouth[j]]??lipsTrack.m;
  const a=key(i), b=key(i+1);
  const u=smooth((step-i-.05)/.95);
  const happy=["joy","proud","tender"].includes(f.key.face);
  const tense=f.key.face==="uneasy";
  const [width,h,enamel,smile]=a.map((n,k)=>mix(n,b[k],u));
  const up=smile+(happy?9:tense?-3:0);
  const w=width*(1+(happy?.07:0));
  const upper=-.31*h, bottom=h+upper;
  const edge=-up+.05*h;
  const at='<g transform="'+lipsAt+'" stroke-width="7.6" stroke-linejoin="round">';
  if(h<4)return at+'<path fill="none" d="M-'+w+' '+(-up)+' Q0 '+(up+2)+' '+w+' '+(-up-1)+'"/></g>';
  const shape=['M',-w,edge,'C',-w,upper-h*.09,w,upper-h*.09,w,edge-1,
    'C',w*.92,bottom*1.4,-w*.89,bottom*1.4,-w,edge,'Z'].join(' ');
  return at+'<defs><clipPath id="speech"><path d="'+shape+'"/></clipPath></defs>'+
    '<path d="'+shape+'" fill="#49213a" stroke="none"/>'+
    '<g clip-path="url(#speech)" stroke="none">'+
    '<ellipse cx="3" cy="'+(bottom+8)+'" rx="'+(.73*w)+'" ry="'+(.28*h+6)+'" fill="#f78183"/>'+
    (enamel>1?'<rect x="-58" y="-38" width="116" height="'+(38+enamel+upper)+'" rx="6" fill="#fffbed"/>':'')+
    '</g><path d="'+shape+'" fill="none"/></g>';
}

function storyMouth(f,speaking){
  const face=f.key.face;
  const lipsAt=f.key.view==="profile"?"translate(138 134) scale(.68 .94)":f.key.view==="front"?"translate(0 138)":"translate(43 138) rotate(-4)";
  if(speaking && line.mouth) return articulatedMouth(f,lipsAt);
  // Silent drawings retain the expression. Only a draft without audio
  // uses a generic talking loop, never a measured pause in a voice take.
  const style=speaking ? (Math.sin(t*23)>0?"small":"open") :
    ({proud:"smirk",joy:"smile",shock:"gasp",squint:"teeth",uneasy:"wince",angry:"wince",
      flat:"flat",content:"smile",tender:"smile",curious:"round"})[face];
  const lips={
    smirk:"M-51-9Q-21 29 42-4M-57-3Q-57-12-44-13",
    flat:"M-33 2L29-1",
    smile:"M-47-9Q-10 38 43-9",
    wince:"M-41 8Q-31-10-12-3Q-2 4 13-3T38 4",
    teeth:"M-59-6Q-2-25 52-10Q68-3 48 21Q-16 8-56 21Q-72 6-59-6Z",
    open:"M-65-17Q0-4 64-20C54 71-50 75-65-17Z",
    small:"M-46-5Q16-20 49-12Q33 30-28 23Q-44 17-46-5Z",
    round:"M-20 1C-19-33 17-34 19-1C22 38-22 38-20 1Z",
    gasp:"M-47 0C-39-65 48-56 47 4C46 86-55 78-47 0Z",
  };
  return `<g transform="${lipsAt}">
    <path d="${lips[style]}" fill="${style==="teeth"?"#fffbea":["open","small","round","gasp"].includes(style)?"#49213a":"none"}" stroke-width="8"/>
    ${style==="open"?'<path d="M-56-13Q2 0 54-15L46-1Q-7 15-49-1Z" fill="#fffdfa" stroke="none"/><path d="M-34 27Q2 5 31 27Q-4 57-34 27" fill="#f47677" stroke="none"/>':""}
    ${style==="gasp"?'<path d="M-34 30Q-5 9 32 34Q9 72-24 45Z" fill="#ff8580" stroke="none"/>':""}
    ${style==="teeth"?'<path d="M-55 5L52 3M-24-6V4M9 4V11" stroke-width="4"/>':""}
  </g>`;
}

const profileJaw="M-151-79Q18-191 175-87L189 25Q199 51 226 69Q241 83 197 94Q185 224 67 218Q-60 218-129 132Z";
function profileEar({skin,accent}){
  return `<path d="M-45 55C-86-19-165 37-115 107Q-94 132-74 123" fill="${skin}"/>
    <path d="M-108 67Q-98 37-67 83Q-90 70-89 92" stroke="#b55354" stroke-width="7"/>
    <circle cx="-88" cy="122" r="14" fill="${accent}"/>`;
}

// Redraw the jaw, ears and nose on a turn. The glasses, eye spacing
// and mouth follow the same angle while the hairstyle stays on model.
function storyFace(f,sheet,{skin,hair,accent}){
  if(f.key.view==="front") return `
    ${[-1,1].map(k=>`<g transform="scale(${k} 1)">
      <path d="M157 39C189-35 269 27 220 96Q188 138 148 106" fill="${skin}"/>
      <path d="M213 49Q201 28 179 72Q203 66 198 87" stroke="#b55354" stroke-width="7"/>
      <circle cx="192" cy="111" r="14" fill="${accent}"/></g>`).join("")}
    <path d="M-187-42C-181-186 171-174 187-51L194 43Q197 217 0 226Q-196 218-194 43Z" fill="${skin}"/>
    <path d="M-184 97Q-129 207 0 206Q129 207 184 97Q155 207 0 222Q-155 207-184 97Z" fill="#94274e" stroke="none" opacity=".17"/>
    ${[-1,1].map(k=>`<g transform="translate(${123*k} 100)">
      <ellipse rx="41" ry="19" fill="#e86260" stroke="none" opacity=".47"/>
      ${sheet.freckles!==false?'<path d="M-19-4h1M0 6h1M19-5h1" stroke-width="7" stroke="#9c453e"/>':""}</g>`).join("")}`;
  if(f.key.view==="profile") return `
    <path d="${profileJaw}" fill="${skin}"/>
    <path d="M-178-95L-26-106Q-36-29-80 50L-76 121Q-132 148-160 110Q-197 70-206 32Z" fill="${hair}"/>
    ${f.dance?"":profileEar({skin,accent})}
    <ellipse cx="47" cy="107" rx="48" ry="23" fill="#e86260" stroke="none" opacity=".47"/>
    ${sheet.freckles!==false?'<path d="M26 102h1M51 114h1M73 105h1" stroke-width="7" stroke="#9c453e"/>':""}`;
  return `
    <path d="M-161-53C-115-200 135-176 176-75Q202-44 199 10Q201 61 219 83C231 135 167 208 72 221Q-54 246-144 149L-186 80Z" fill="${skin}"/>
    <path d="M-158 29Q-130 238 88 209Q162 197 201 136Q161 211 55 220Q-64 234-144 139Z" fill="#94274e" stroke="none" opacity=".17"/>
    <path d="M-113-28Q-16-16 104-122L176-57L185-21Q150-38 125-68Q23 9-113-1" fill="#9d3850" stroke="none" opacity=".17"/>
    <path d="M-143 39C-194-34-264 33-211 99Q-183 132-135 113" fill="${skin}"/>
    <path d="M-202 53Q-185 25-162 77Q-178 64-184 81" stroke="#b55354" stroke-width="7"/>
    <circle cx="-179" cy="111" r="14" fill="${accent}"/>
    <g fill="#e86260" stroke="none" opacity=".47">
      <ellipse cx="-91" cy="102" rx="45" ry="21"/><ellipse cx="166" cy="88" rx="34" ry="20"/>
    </g>
    ${sheet.freckles!==false?`<path d="M-116 96h1M-92 108h1M-71 93h1M151 86h1M166 96h1M180 80h1" stroke-width="7" stroke="#9c453e"/>`:""}`;
}

// Keep hair and accessories on one pivot while the face turns through
// the three existing drawings. Only a visible layer owns the speech mask.
function storyFeatures(frame,actor,sheet,palette){
  const features=f=>`${storyFace(f,sheet,palette)}
    ${storyEyes(f,sheet)}
    ${f.key.view==="profile"?"":`<path d="${f.key.view==="front"?"M-9 72Q3 84 13 70":"M39 54Q43 71 55 73Q70 80 44 87"}" stroke-width="6" stroke="#a54742"/>`}
    ${storyMouth(f,!f.sheet && line?.speaker===actor.id)}`;
  const d=frame.dance;
  if(!d)return features(frame);
  // Let a spotting glance lead the nose as it crosses the silhouette.
  const yaw=d.headProfile+.4*d.gaze*Math.max(0,d.headRear)**2*(1-d.speed);
  const extent=Math.abs(yaw),side=yaw<0?-1:1;
  // Switch cels at the silhouette change. The head pivot and gaze
  // keep moving between drawings without superimposing two sets of eyes.
  const view=extent<.22?"front":extent<.73?"three-quarter":"profile";
  if(view==="profile"){
    const f={...frame,key:{...frame.key,view}};
    const away=smooth((.45-d.headRear)/1.01);
    const toward=smooth(d.headRear/.68);
    const windowId="cheek-"+actor.id;
    const jaw="jaw-"+actor.id;
    const pivot=`translate(${3+33*away} 0) scale(${1-.24*away} ${1-.13*away})`;
    const tuck=smooth((away-.68)/.32);
    // Keep the ear on the skull. The eyes and lips roll around the cheek
    // and disappear past the silhouette independently of the jaw.
    return `<g transform="scale(${side} 1)">
      <defs>
        <clipPath id="${windowId}"><path d="${profileWindow(away,208)}"/></clipPath>
        <clipPath id="${jaw}"><path transform="${pivot}" d="${profileJaw}"/></clipPath>
      </defs>
      <g clip-path="url(#${windowId})">
        <g transform="${pivot}">${storyFace(f,sheet,palette)}</g>
        <g clip-path="url(#${jaw})">
          <g transform="translate(${91*away-27*toward} 0) scale(${1-.46*away} 1)">
            ${storyEyes(f,sheet)}
          </g>
          <g transform="translate(${77*away-26*toward} 0) scale(${.94-.43*away} ${1-.13*away})">
            ${storyMouth(f,!f.sheet && line?.speaker===actor.id)}
          </g>
        </g>
      </g>
      <g transform="translate(${238*away-49*toward} ${-9*away}) scale(${1-.35*away-.27*tuck} ${1-.1*away-.42*tuck})">
        ${profileEar(palette)}
      </g>
    </g>`;
  }
  const shift=view==="front"?47*yaw:side*(extent-.4)*83;
  const width=1-.16*Math.max(0,extent-.4);
  return `<g transform="translate(${shift} 0) scale(${view==="front"?1:side*width} 1)">
    ${features({...frame,key:{...frame.key,view}})}
  </g>`;
}

function storyHead(f,actor,palette){
  const {skin,hair,accent}=palette, sheet=actor.sheet??{};
  const bun=sheet.hair==="bun"||!sheet.hair;
  const bob=sheet.hair==="bob", quiff=sheet.hair==="quiff";
  const face=f.key.face;
  const inspecting=f.key.view==="profile" && f.key.pose==="inspect";
  // Lift the lock on the far temple as the nose passes to screen left.
  const sweep=f.dance?smooth((-f.dance.headProfile-.37)/.45)*smooth((f.dance.headRear+.59)/.39):0;
  return `<g transform="translate(${f.x-(inspecting?56:0)} ${f.y-(inspecting?21:0)}) rotate(${f.rot}) scale(${1/Math.sqrt(f.stretch)} ${f.stretch})">
    ${bun?`<g transform="translate(-138 -187) rotate(${-12+f.bounce})">
      <path d="M-54 62Q-140 54-115-42Q-113-104-47-114Q24-167 79-98Q128-93 122-21Q139 57 48 86Z" fill="${hair}"/>
      <path d="M-66-76Q-3-103 63-46M-88-43Q-48-65-19-52" stroke="#fff1db" opacity=".2" stroke-width="15"/>
      <path d="M31-104Q66-147 111-112Q139-85 118-65Q94-55 98-78" stroke-width="6"/>
      <path d="M-88 38Q0-36 110 20L110 66L-69 92Z" fill="${accent}"/>
    </g>`:""}
    <path d="M-206 34C-289-97-184-248-53-247C105-300 272-179 212 18L184 133Q123 209-88 190Q-184 168-206 34Z" fill="${hair}"/>
    ${bob?`<path d="M-220-69L-262 131Q-269 208-164 218L-114 216L-115 177H130L136 218Q239 232 245 148L216-105Z" fill="${hair}"/>`:""}
    ${sheet.hair==="braids"?[-1,1].map(side=>`<g transform="translate(${side*192} 44) rotate(${f.bounce+side*-8})">
      ${repeat(4,i=>`<ellipse cx="${i%2?8:-8}" cy="${i*46}" rx="${53-i*4}" ry="43" fill="${hair}"/>`)}
      <path d="M-36 155L39 160L32 184L-33 180Z" fill="${accent}"/></g>`).join(""):""}
    ${f.dance?.headRear<-.56?`<g fill="none" transform="translate(${-f.dance.headProfile*26} 0)">
      <path d="M-149 23Q-158 94-106 131M-82 59Q-73 115-29 145M73 144Q125 120 149 54" stroke="#ffded4" opacity=".18" stroke-width="15"/>
      <path d="M-73 177Q-40 204-20 212L-15 187L48 214L37 181" fill="${hair}" stroke-width="8"/>
    </g>`:storyFeatures(f,actor,sheet,palette)}
    <g transform="rotate(${f.bounce*.22} 0 -190)">
      <path d="${quiff?`M-192 ${46-118*sweep}Q-252-15-225-145L-268-190L-200-188L-212-252Q-144-217-75-248Q8-300 89-237Q159-270 210-216Q297-164 207-72Q128-30 62-108Q-29-54-126-88L-141 ${59-135*sweep}Z`:
        `M-163 ${45-103*sweep}Q-232 16-225-88Q-217-193-91-228Q-16-252 28-218Q100-253 182-181Q223-165 224-92Q228-59 208-32Q145-49 99-126Q79-73-27-47L-15-81Q-67-39-131-38L-134 ${58-106*sweep}Z`}" fill="${hair}"/>
      <path d="M-190-92Q-171-159-102-164M-74-179Q-34-196-11-172M58-172Q90-191 130-157" stroke="#ffded4" stroke-width="15" opacity=".22"/>
      <path d="${f.key.view==="front" || sweep>.1?"":"M-169-38Q-152 19-166 49"}M148-158Q162-111 202-85" stroke="#241b32" opacity=".5"/>
      ${sheet.hair==="coils"?repeat(9,i=>`<g transform="translate(${(i-4)*51} ${-126-92*Math.sin(Math.PI*i/8)})">
        <circle r="${72+i%3*6}" fill="${hair}"/><path d="M-31-16Q-21-48 9-37" stroke="#ffd6bb" opacity=".25" stroke-width="13"/></g>`):""}
      ${sheet.hair==="beanie"?`<g transform="rotate(5)">
        <circle cy="-291" r="48" fill="${accent}"/>
        <path d="M-231-111Q-207-297 0-279Q215-282 232-101Z" fill="${palette.cloth}"/>
        <path d="M-232-152Q-35-208 223-146Q252-128 231-73Q-10-127-236-76Q-260-119-232-152Z" fill="${accent}"/>
        <path d="M-49-254Q-98-227-99-185M63-253Q101-223 99-185" opacity=".35"/></g>`:""}
      <g transform="translate(-170 ${-59-49*sweep}) rotate(-25)" fill="${accent}">
        <rect x="-41" y="-20" width="78" height="19" rx="10" stroke-width="6"/>
        <rect x="-31" y="10" width="62" height="16" rx="9" stroke-width="6"/>
      </g>
    </g>
    ${f.foam?`<g fill="#fffbee" stroke-width="6">
      <path d="M-137-81C-168-119-114-153-84-131C-71-183 9-149 11-120C48-115 39-64 6-68Q-22-71-35-93L-52-23C-58-3-79-11-74-38L-76-90Q-105-57-137-81Z"/>
      <path d="M82 111Q73 82 109 97C124 71 173 109 145 130L132 168Q129 182 116 169L114 127Z"/>
      <circle cx="-137" cy="78" r="14"/><circle cx="149" cy="-56" r="19"/><circle cx="-99" cy="39" r="8"/>
    </g>`:""}
    ${face==="uneasy"?'<path d="M-132-11Q-169 50-134 46Q-109 41-132-11" fill="#9fe2f6" stroke-width="5"/>':""}
  </g>`;
}
