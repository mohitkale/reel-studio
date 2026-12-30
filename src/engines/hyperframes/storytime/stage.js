function characterSheet(actor,s){
  const samples=[["show","proud"],["listen","curious"],["inspect","uneasy"],
    ["flinch","shock"],["brace","squint"],["hug","joy"]];
  return '<rect width="1920" height="1080" fill="#ffefd8" stroke="none"/>'+
    samples.map(([pose,face],i)=>{
      const keys=[{at:0,pose,face,view:["front","three-quarter","profile"][i%3],look:i%2?"prop":"viewer"}];
      const f=storyFrame({storytime:{...s,keys,messy:false}},0,true);
      const flip=i%3===2;
      return `<svg x="${i%3*640+8}" y="${Math.floor(i/3)*540+8}" width="624" height="524" viewBox="0 0 1248 1048">
        <rect width="1248" height="1048" fill="#fffaf1" rx="55" stroke="none"/>
        <g transform="translate(${flip?1520:-272} -10) scale(${flip?-1:1} 1)" stroke="#302036" stroke-width="10">
          ${storyActor({...f,sheet:true},s,actor)}
        </g>
      </svg>`;
    }).join("");
}

function drawStory(shot){
  const s=shot.storytime, actor=data.cast.find(m=>m.id===shot.focus)??data.cast[0];
  if(s.framing==="sheet"){
    move("camera",data.vertical?-420:0,0);
    el("storytime").innerHTML=characterSheet(actor,s);
    return;
  }
  const sec=Math.max(0,t-shot.start);
  const f=storyFrame(shot,sec,reduced);
  const full=s.framing==="full";
  if(!full){
    f.guest=sampleGuest(shot,sec,reduced);
    sampleCarry(shot,f,s,null,1);
  }
  const tall=data.vertical && data.settings.portrait==="fill" && !full && !s.keys.some(k=>k.cel);
  if(s.meowAt!==undefined && !reduced){
    const age=sec-s.meowAt;
    f.meow=smooth(age/.16)-smooth((age-.43)/.38);
  }
  const flip=!full && s.facing==="left";
  const [center,cy,scale]=({
    full:[960,540,1], medium:[959,540,1], close:[914,504,1.24],
    reaction:[814,414,1.79], insert:[1127,654,2.03],
  })[s.framing];
  // A one-handed insert follows the actual hand, including on a mirror.
  const offSide=(s.hands==="right"&&!flip)||(s.hands==="left"&&flip);
  const cx=!full && offSide && s.prop!=="none"?1566-center:center;
  const {pushIn:moveIn}=s;
  const progress=moveIn && !reduced?smooth((sec-moveIn.at)/moveIn.duration):0;
  const room=Math.max(.1,shot.end-shot.start-(s.outro??0));
  const push=full||reduced|| (shot.motionFlow && moveIn)?0:
    shot.motionFlow==="smooth"?.034*smooth(sec/room):
    shot.motionFlow==="punchy"?.06*smooth(sec/Math.min(1.2,room)):.052*smooth(sec/room);
  const [tx,ty]=moveIn?.target==="face"?[f.x,f.y]:[f.px,f.py-(moveIn?.target==="animal"?137:0)];
  const mirror=x=>flip?1920-x:x;
  const stage=el("storytime");
  // A phone portrait uses the whole canvas. Keep the shoulder and the
  // object together and bring the counter forward instead of cropping it.
  let frame;
  if(tall){
    f.phone=true;
    const insert=s.framing==="insert", reaction=s.framing==="reaction";
    const centerHand=s.present?(s.present.side==="left"?-80:80):0;
    const focus=insert?tx:reaction?815:s.prop==="none"?783+centerHand:offSide?624:942;
    const startZoom=insert?2.18:reaction?1.66:s.framing==="close"?1.06:1.02;
    const zoom=mix(startZoom,moveIn?.zoom??startZoom,progress)+push*.55;
    const x=mix(mirror(focus),mirror(tx),progress);
    const y=mix(insert?660:reaction?465:530,ty,progress);
    frame=`translate(540 920) scale(${zoom}) translate(${-x} ${-y})`;
    move("camera",0,0);
  }else{
    const zoom=mix(scale,moveIn?.zoom??scale,progress)+push;
    const x=Math.min(1920-960/zoom,Math.max(960/zoom,mirror(mix(cx,tx,progress))));
    const y=Math.min(1080-540/zoom,Math.max(540/zoom,mix(cy,ty,progress)));
    frame=`translate(960 540) scale(${zoom}) translate(${-x} ${-y})`;
    move("camera",data.vertical?Math.max(-840,Math.min(0,540-mirror(cx))):0,0);
  }
  if(f.cel){
    if(stage.lastElementChild?.getAttribute("href")==="data:image/png;base64,"+f.cel) return;
    stage.innerHTML='<rect width="1920" height="1080" fill="#fff4df" stroke="none"/>'+
      '<image width="1920" height="1080" href="data:image/png;base64,'+f.cel+'"/>';
    return;
  }
  const set=s.set+(full?"-full":tall?"-tall":"")+(s.counter?"-clear":"");
  if(stage.dataset.set!==set || !el("storyCast")){
    stage.dataset.set=set;
    stage.innerHTML=`<defs>
      <clipPath id="shirt32"><path d="M100 400H1600V998Q783 1050 100 998Z"/></clipPath>
      <clipPath id="opening32"><path d="M-188-440H188V-99Q24-40-188-99Z"/></clipPath>
    </defs>
    <g id="storyView">
      ${full?storyWideRoom(s.set):storyRoom(s.set,!!s.counter)}
      <g id="storyCast" stroke="#302036" stroke-width="10"></g>
    </g>
    ${tall?`<g stroke="#82505a" stroke-width="8">
      <rect y="1502" width="1080" height="440" fill="#d48867"/>
      <path d="M0 1497H1080V1554H0" fill="#ffe7b6"/>
      <path d="M0 1581H1080M200 1581V1920M864 1581V1920" stroke="#ae6257"/>
      <path d="M70 1634H116M950 1634H1000" stroke-width="19"/>
      <g id="phoneCounter"></g>
    </g>`:""}
    <rect width="1920" height="${tall?1920:1080}" fill="url(#paper32)" stroke="none" opacity=".075"/>`;
  }
  el("storyView").setAttribute("transform",frame+(flip?" translate(1920 0) scale(-1 1)":""));
  const bed=s.counter?.item==="pet-bed"?storyBed(s.counter,flip&&!tall,reduced):"";
  if(tall) el("phoneCounter").innerHTML=bed && s.framing!=="reaction"?
    `<g transform="translate(${flip?350:730} 1374) translate(-1480 -668)">${bed}</g>`:"";
  el("storyCast").innerHTML=full?storyEnsemble(shot,sec):
    (tall?"":bed)+freeGuest(f.guest,s)+storyActor(f,s,actor);
}
