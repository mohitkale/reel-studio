// All geometry and colours here are local art. The storyboard selects a set by key.
const repeat = (n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
const placeSymbol = (id,x,y,k=1)=>`<use href="#${id}" transform="translate(${x} ${y}) scale(${k})"/>`;
const paint = ["#ec6551","#229893","#ffbc42","#8b619f","#db855a"];
function skyline(dusk){
  return `<rect width="1920" height="1080" fill="url(#${dusk?"evening":"sky"})" stroke="none"/>
    <circle cx="1386" cy="193" r="125" fill="#ffda68" stroke="#ffeab0" stroke-width="20"/>
    ${placeSymbol("cloud",153,203,1.3)}${placeSymbol("cloud",1077,222,.86)}${placeSymbol("cloud",754,123,.59)}
    <g stroke="none" fill="${dusk?"#916987":"#71b1ae"}" opacity=".64">
    ${repeat(15,i=>{
      const h=130+(i*177)%240;
      return `<g transform="translate(${i*132-32} ${599-h})">
        <path d="M0 ${h}V0H32V-24H94V0H149V${h}Z"/>
        ${repeat(3,j=>repeat(4,k=>`<rect x="${j*38+22}" y="${k*55+30}" width="18" height="29" rx="4" fill="#fff4c4" opacity=".55"/>`))}
      </g>`;
    })}</g>`;
}
function canopy(width,color){
  const n=10, w=width/n;
  return `<g stroke-width="5">${repeat(n,i=>`<path d="M${i*w} 0h${w}v59q${-w/2} 44 ${-w} 0Z" fill="${i%2?color:"#fff1cb"}"/>`)}
    <path d="M0 0H${width}" stroke-width="16"/></g>`;
}
function avenue(cafe){
  return repeat(3,i=>{
    const color=cafe && i===1?"#007771":paint[i];
    return `<g transform="translate(${i*680-60} 645)">
      <rect y="-565" width="678" height="565" fill="${["#f5a068","#f8cf87","#e88a6a"][i]}"/>
      <path d="M-10-565H692V-533H-10Z" fill="#fff1bc"/>
      ${repeat(4,j=>`<rect x="${51+j*151}" y="-487" width="119" height="109" rx="14" fill="#4f7680"/>
        <path d="M${110+j*151}-486v106m-72 0h144" stroke="#ffe2a1" stroke-width="11"/>`)}
      <rect x="30" y="-264" width="615" height="251" rx="12" fill="#3f666f"/>
      <path d="M86-71l106-123m-54 125 100-117m248 120 102-103" opacity=".45" stroke="#8dcdbe" stroke-width="27"/>
      <path d="M26-21H649M303-21v-192m134 0v192" stroke-width="14"/>
      <g transform="translate(0 -301)">${canopy(680,color)}</g>
      ${cafe && i===1 ? `<ellipse cx="340" cy="-356" rx="205" ry="99" fill="#146463" stroke-width="12"/>
        <path d="M262-359h129q-6 103-111 51ZM394-352q78 1-8 39M309-375q-26-22 7-43m28 43q-25-22 8-43" stroke="#ffdf94" stroke-width="14"/>`:""}
      </g>`;
  })+placeSymbol("lamp",96,686,.96)+placeSymbol("lamp",1792,686,.96);
}
function park(){
  return `<path d="M0 410Q401 286 1018 503Q1345 295 1920 375V819H0Z" fill="#78b875" stroke="none"/>
    <path d="M0 576Q1030 390 1920 530V786H0Z" fill="#69c3bd" stroke="none"/>
    <path d="M509 575h197m-103 32h161m428-86h183m-68 38h98" stroke-width="9" stroke="#d5f6d5"/>
    <path d="M0 545Q604 718 1920 561V854H0Z" fill="#a6c964" stroke="none"/>
    ${placeSymbol("tree",430,564,.73)}${placeSymbol("tree",1502,542,.65)}${placeSymbol("tree",1714,658,1.17)}${placeSymbol("tree",152,677,1.29)}
    <g transform="translate(592 621)" stroke="#75453b">
      <path d="M0 44v-55h276v55" stroke-width="16"/>
      <path d="M-30-7H309V9H-30ZM-25-103H303V-30H-25Z" fill="#e59656"/>
      <path d="M-25-69H303"/></g>
    ${repeat(22,i=>`<path transform="translate(${i*91} ${677+i*53%59})" d="M0 0l-7-13m7 13 11-16" stroke="#639955"/>`)}`;
}
function market(){
  return `${placeSymbol("tree",205,551,.93)}${placeSymbol("tree",1607,563,.89)}
    ${repeat(3,i=>`<g transform="translate(${i*647+8} 638)">
    <path d="M46-280V0H578V-280" stroke="#8d5238" stroke-width="24"/>
    <path d="M0-363l76-85h478l76 85Z" fill="${paint[i]}"/>
    <g transform="translate(0 -368)">${canopy(630,paint[i])}</g>
    <rect x="19" y="-145" width="595" height="150" rx="7" fill="#bf7649"/>
    ${repeat(3,j=>`<g transform="translate(${42+j*193} -122)">
      ${repeat(8,k=>`<circle cx="${30+k%4*39}" cy="${-27-Math.floor(k/4)*37}" r="28" fill="${["#ffd44c","#f45d48","#9abc54"][(i+j)%3]}" stroke-width="5"/>`)}
      <rect width="173" height="98" rx="9" fill="#e39e58"/><path d="M20 31H153M20 69H153" stroke="#995044"/></g>`)}
    </g>`)}
    <path d="M0 28Q960 265 1920 28"/>
    ${repeat(20,i=>`<path transform="translate(${i*96} ${28+474*(i+.5)/20*(1-(i+.5)/20)})" d="M0 0h87L46 77Z" stroke-width="5" fill="${paint[i%4]}"/>`)}`;
}
function station(){
  return `<path fill="#3c6374" d="M0 537H1920V708H0Z"/>
    <path d="M-10 608h1940" stroke-width="51"/>
    <g transform="translate(0 170)">
      <rect x="-20" y="26" width="1970" height="383" rx="48" fill="#ffdf9e"/>
      <path d="M-22 313H1940V383H-22Z" fill="#d85c49"/>
      ${repeat(10,i=>`<g transform="translate(${i*201-59} 83)">
        <rect width="164" height="${i%4===1?323:175}" rx="16" fill="${i%4===1?"#519487":"#506984"}"/>
        <path d="M32 131l64-80m-28 88 54-66" stroke="#82b7b3" stroke-width="15"/>
        ${i%4===1?'<path d="M82 0V322M0 190H164"/>':""}</g>`)}
    </g>
    ${repeat(3,i=>`<path d="M${i*810+142} 72v559" stroke-width="44" stroke="#446472"/>`)}
    <path d="M0 0H1920V106H0Z" fill="#36516b"/>
    <path d="M0 79H1920" stroke="#f9ca78" stroke-width="18"/>
    <path d="M410 81v91" stroke-width="23"/><circle cx="410" cy="202" r="96" fill="#ffefc8" stroke-width="14"/>
    <path d="M410 142v60l43 22" stroke-width="14"/>
    <path d="M0 632H1920" stroke-width="55" stroke="#ffe68e"/>
    <path d="M0 632H1920" stroke-width="36" stroke="#c47b51" stroke-dasharray="9 44"/>`;
}
function court(){
  return `<rect y="285" width="1920" height="408" fill="url(#net)" stroke="#436275"/>
    ${repeat(7,i=>`<path d="M${i*320} 277v396" stroke="#416070" stroke-width="14"/>`)}
    <path d="M0 663H1920M0 593H1920M0 524H1920" stroke="#476166" stroke-width="65"/>
    <path d="M0 636H1920M0 566H1920M0 497H1920" stroke="#faae63" stroke-width="16"/>
    ${[0,1].map(i=>`<g transform="translate(${i?1920:0} 0) scale(${i?-1:1} 1)">
      <path d="M76 705V244H249" stroke-width="41" stroke="#4d5663"/>
      <rect x="121" y="120" width="334" height="221" rx="23" fill="#fff3cf" stroke-width="12"/>
      <rect x="204" y="197" width="169" height="109" stroke="#df553c" stroke-width="13"/>
      <path d="M190 306l42 117h112l40-117Z" fill="url(#net)" stroke="#ffefce"/>
      <ellipse cx="288" cy="304" rx="104" ry="16" stroke="#da442c" stroke-width="18"/></g>`).join("")}`;
}
function scenery(place){
  const outdoor = place==="court" || place==="park";
  const art = {park,market,station,court,street:()=>avenue(false),cafe:()=>avenue(true)};
  return skyline(place==="court" || place==="cafe")+
    `<g stroke="#49404a" stroke-width="6">${art[place]()}</g>
      <path d="M0 684H1920V1080H0Z" stroke="#8d6257" fill="${place==="court"?"#dd8060":"url(#stone)"}"/>
      ${place==="court"?`<path d="M0 728H1920M960 728v362" stroke="#ffdf9b" stroke-width="12"/>
        <ellipse cx="960" cy="966" rx="324" ry="132" stroke="#ffdf9b" stroke-width="12"/>`:
        `<path d="M0 748H1920M0 1015H1920${repeat(8,i=>"M"+(i*278)+" 684l"+((i-3.5)*62)+" 400")}" stroke="#ab654a" opacity=".26"/>`}
      ${outdoor?"":'<path d="M0 697H1920" stroke-width="20" stroke="#bc7b5a"/>'}
      ${repeat(19,i=>`<path d="M${i*109} ${767+i*111%272}h${13+i%6*6}" stroke="#fff8c9" opacity=".43"/>`)}`;
}
