// Coordinates are wrist-local, with the fingers extending along +y. The
// thumb opposes the index finger. Mirror the drawing at the wrist, once.
function handArt(tone,gesture,over=false){
  const state=typeof gesture==="object"?gesture:{};
  const point=gesture==="point";
  const fan=state.fan??(gesture==="open"?1:0);
  const grip=state.hold??0;
  // Gestures without an object have no contact surface.
  const radius=state.radius??0;
  const cradle=state.style==="cradle", pinch=state.style==="pinch";
  const digits=[];
  // The shorter outer fingers fold first. Each digit has a knuckle, a
  // middle joint and a rounded fingertip. Project the curl toward the palm.
  for(let i=0;i<4;i++){
    const x=(i-1.5)*10.8;
    const open=point?(i===3?1:0):fan;
    const reach=[23,30,34,31][i]+(point && i===3?14:0);
    const load=state.curl?.[i]??0;
    const knuckle=state.base?.[i]??load;
    const spread=x*(.06+.61*open);
    const bend=(1-open)*(.84-i*.047);
    const length=reach*(1-.7*bend);
    const tipX=x+spread;
    const tipY=15+length;
    // Wraps stack across a flat sleeve, cradles trace the underside of a
    // sphere, and a pinch leaves the three supporting fingers tucked in.
    const contactX=cradle?x-11:pinch && i<3?x-3:x;
    const edge=cradle && radius>0?Math.min(12,contactX*contactX/(2*radius)):0;
    const contactY=pinch && i<3?25:Math.min(15+reach,19+.54*radius)+edge*.45;
    const midX=mix(x+spread*.58,contactX-.12*x,knuckle);
    const midY=mix(15+length*.62+5*bend,contactY-9,knuckle);
    const endX=mix(tipX,contactX,load),endY=mix(tipY,contactY,load);
    const d="M"+x+" 11 Q"+x+" 19 "+midX+" "+midY+" T"+endX+" "+endY;
    digits.push(d);
  }
  const thumbX=mix(20+fan*12,pinch?7:cradle?25:12,state.thumb??grip);
  const thumbY=mix(15+fan*9,pinch?43:cradle?34:37,grip);
  const thumb="M15 2 Q"+(26+fan*5)+" 8 "+thumbX+" "+thumbY;
  const stroke=(d,w,c)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="none"/>';
  const ink="#372639";
  if(over){
    if(!state.active)return "";
    // The wrist is on the near side of the object. The fingers wrap
    // behind it. The thumb crosses the rim and stays joined to the palm.
    const tip=mix(22,Math.min(radius*.76+19,pinch?46:51),grip);
    const top=mix(22,pinch?9:cradle?19:15,state.thumb??grip);
    return '<path fill="'+tone+'" stroke="'+ink+'" stroke-width="4.5" d="M-14 18 Q-5 25 4 22 '+
      'L'+(top-8)+' '+(tip-5)+' Q'+(top-6)+' '+(tip+7)+' '+(top+4)+' '+tip+
      ' Q'+(top+10)+' '+(tip-5)+' 21 14 Q20 2 13 -3"/>';
  }
  const palm="M-15 -6Q-22 2-20 14Q-15 26 3 23Q22 22 19 3L14 -7";
  return '<g stroke-linejoin="round" stroke-linecap="round">'+
    (state.active?"":stroke(thumb,18,ink))+digits.map(d=>stroke(d,15.5,ink)).join("")+
    '<path d="'+palm+'" stroke-width="5" fill="'+tone+'"/>'+
    digits.map(d=>stroke(d,9.2,tone)).join("")+
    (state.active?"":stroke(thumb,11,tone)+stroke("M18 7Q9 8 7 15",3.4,ink))+"</g>";
}

function sampleDigits(grip,frame){
  if(!grip.digits?.length)return;
  const u=Math.min(grip.digits.length-1,Math.max(0,frame)),i=Math.floor(u);
  const a=grip.digits[i], b=grip.digits[i+1]??a;
  const v=n=>a[n]+(b[n]-a[n])*(u-i);
  return Array.from({length:a.length/10},(_,hand)=>{
    const start=hand*10;
    return {base:[0,2,4,6].map(j=>v(start+j)),curl:[1,3,5,7].map(j=>v(start+j)),
      thumb:v(start+8),hold:v(start+9)};
  });
}

// Read transition times from the actual constraint, including late catches
// and misses. No accumulated animation state, even when seeking backwards.
function fingers(h,grip,index,time,scale){
  const style=h.grip??({ball:"cradle",parcel:"cradle",cup:"wrap",book:"pinch"})[h.item];
  const radius=h.radius/scale;
  if(!grip)return {style,radius,active:true,fan:0,hold:1,curl:[1,1,1,1]};
  const event=kind=>grip.events.find(e=>e.kind===kind)?.tick;
  const start=event(index?"pass":"pickup");
  const pass=event("pass");
  const end=!index && pass!==undefined?pass+Math.ceil(grip.rate*.1):event("release");
  const clock=(time-grip.at)*grip.rate;
  const age=start===undefined?-Infinity:(clock-start)/grip.rate;
  const after=end===undefined?-Infinity:(clock-end)/grip.rate;
  const approach=time-(index?h.pass:h.at);
  const active=start!==undefined && Math.round(clock)>=start && (end===undefined || Math.round(clock)<end);
  const fan=Math.max(smooth((approach+.38)/.28)*(1-smooth((approach+.02)/.32)),
    smooth((after+.08)/.12)*(1-smooth((after-.06)/.26)));
  const joints=sampleDigits(grip,clock-grip.first)?.[index];
  if(joints)return {style,radius,active,fan,...joints};
  const close=delay=>!index && h.pickup==="carry"?1:smooth((age+.028-delay)/.115);
  const curl=[0,.012,.022,.034].map(delay=>close(delay)*(1-smooth((after+.084+delay)/.135)));
  return {style,radius,active,fan,hold:close(.028)*(1-smooth((after+.1)/.13)),curl};
}

function fingerLayer(poses){
  let art="";
  for(const [key,pose] of poses){
    if(!pose.fingers?.active)continue;
    const {tone}=rigs.get(key);
    const {face,scale}=pose.fingers;
    art+='<g transform="translate('+pose[19]+' '+pose[20]+') rotate('+pose[21]+') scale('+
      (face*scale)+' '+scale+')">'+handArt(tone[0],pose.fingers,true)+'</g>';
  }
  el("fingerPads").innerHTML=art;
}
