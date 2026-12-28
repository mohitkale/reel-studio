// Vector puppets for the café set. Face, gaze, jaw and body have separate pivots.
function actor(id, model) {
  const kit = model ? model.design==="curls" : id==="kit";
  const guest = model ? model.design==="beret" : id==="guest";
  const skin = model?.tone[0] ?? (kit ? "#c56c49" : guest ? "#e6a06f" : "#ffb77b");
  const shade = model?.tone[1] ?? (kit ? "#943e36" : guest ? "#c06c56" : "#eb8056");
  const shirt = kit ? "#fff0c6" : guest ? "#e69e39" : "#ef6844";
  const apron = data.cast?.[kit ? 0 : guest ? 2 : 1]?.color ?? (kit ? "#107774" : guest ? "#a34847" : "#a43237");
  const strand = (x, y, r) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>';
  const eyes = [-1,1].map(side => `
    <g transform="translate(${side*61} 10)">
      <g id="${id}Eye${side}">
        <ellipse rx="41" ry="48" fill="#fff8e3" stroke-width="6"/>
        <g id="${id}Iris${side}" stroke="none">
          <ellipse rx="21" ry="29" fill="#352337"/>
          <circle cx="5" cy="-12" r="7" fill="#fff"/>
          <circle cx="-6" cy="10" r="3" fill="#d9855e"/>
        </g>
        ${kit ? '<path d="M-32 -29l-14 -13M-25 -37l-9 -16" fill="none"/>' : ""}
      </g>
      ${kit || guest ? `
        <circle r="58" fill="none" stroke-width="13"/>
        <circle r="58" fill="none" stroke="${kit ? "#fac157":"#d74440"}" stroke-width="6"/>
        <path d="M-44 -19Q-36 -38 -20 -43" fill="none" stroke="white" opacity=".84" stroke-width="5"/>` : ""}
      <path id="${id}Brow${side}" d="M-33 4Q-7 -12 30 1" fill="none" stroke="${guest ? "#ffefda" : "#412236"}" stroke-width="${kit?13:17}"/>
    </g>`).join("");
  const bun = `
    <g fill="#30243a" stroke-width="10">
      <path d="M-161 -4C-237 -13 -237 -83 -209 -110Q-229 -179 -157 -189Q-139 -245 -58 -214Q-10 -252 48 -201Q118 -223 141 -159Q208 -142 172 -59L140 67Z"/>
      <g id="${id}Bun">
        <path d="M-170 -143Q-252 -163 -218 -221Q-252 -266 -199 -294Q-185 -358 -124 -330Q-86 -372 -43 -324Q17 -329 15 -272Q56 -218 -10 -192Z"/>
        <path d="M-199 -255Q-212 -282 -175 -279Q-175 -313 -145 -299Q-108 -328 -88 -299" fill="none" stroke="#60405a" stroke-width="17"/>
      </g>
      <path d="M-189 -114Q-131 -290 68 -192Q-69 -211 -158 -67Z" fill="#46c7ae"/>
      <path d="M-157 -154Q-245 -154 -210 -218Q-156 -226 -157 -154Q-124 -234 -92 -189Q-78 -144 -157 -154Z" fill="#60cdb0"/>
      <circle cx="-157" cy="-154" r="19" fill="#ffbd54"/>
    </g>`;
  const curls = `
    <path d="M-159 44Q-209 -67 -133 -136Q14 -243 144 -142Q199 -91 158 -1Q106 -25 104 -93Q77 -43 5 -88Q-34 -51 -84 -76Q-77 0 -159 44" fill="#30243a" stroke-width="9"/>
    <path d="M-122 -77Q-110 -137 -65 -135Q-42 -166 -6 -149M36 -146Q85 -169 110 -128" fill="none" stroke="#60405a" stroke-width="13"/>`;
  const quiff = `
    <path d="M-155 -6Q-212 -56 -180 -118Q-224 -153 -212 -184Q-181 -166 -142 -180Q-170 -211 -143 -245Q-105 -214 -43 -236Q82 -290 123 -202Q180 -216 173 -167Q225 -131 178 -54Q169 -6 137 27L122 -58Q54 -53 30 -112Q-64 -60 -98 -100L-121 -50Z" fill="#ae412f" stroke-width="10"/>
    <path d="M-199 -175Q-134 -151 -53 -188Q-125 -184 -144 -231Q-88 -203 -29 -235Q78 -275 110 -197Q-4 -137 -108 -133Q-174 -128 -199 -175" fill="#eb6234" stroke="none"/>
    <path d="M-174 -153Q-101 -114 25 -174M55 -171Q70 -137 99 -128" stroke="#ff9650" stroke-width="15" fill="none"/>
    <path d="M-130 -72Q-36 -131 126 -98L127 -62Q-36 -81 -143 -30Z" fill="#bd343b"/>
    <path d="M-140 -64Q-219 -71 -230 -44Q-246 -13 -121 -29Q-83 -70 35 -78Q-50 -102 -140 -64Z" fill="#ff6938"/>`;
  const hat = `
    <path d="M-170 22C-214 -3 -204 -84 -165 -111Q-149 -198 11 -172Q180 -222 169 -62Q148 -12 67 -74Q-65 -55 -74 -117Q-99 -22 -170 22" fill="#fff6db"/>
    <path d="M-173 -104Q-271 -215 -58 -247Q-14 -305 16 -254Q141 -266 186 -159L172 -127Q-6 -165 -173 -104Z" fill="#ffb42f" stroke-width="10"/>
    <path d="M-172 -126Q6 -198 173 -144L160 -105Q-14 -131 -176 -83Z" fill="#e78133"/>
    <use href="#spark" transform="translate(113 -158) rotate(28) scale(1.3)"/>`;
  const cheeks = [-1,1].map(s => `
    <g transform="translate(${s*110} 71)">
      <ellipse rx="30" ry="16" fill="${kit ? "#e68061":"#fb815d"}" stroke="none" opacity=".85"/>
      ${kit || guest ? "" : '<path d="M-14 3h1M0 -7h1M14 1h1" stroke="#ac4638" stroke-width="7"/>'}
    </g>`).join("");
  el(id).innerHTML = `
    <g id="${id}Body" stroke-width="9">
      <path d="M-132 531L-158 299Q-165 177 -52 153H52Q165 177 158 299L132 531Z" fill="${shirt}"/>
      ${guest ? `<path d="M-52 168L0 236L52 168L98 196L0 324L-98 196Z" fill="#ffcc6a"/>
        <path d="M0 324V548"/><circle cy="373" r="12" fill="#ffefac"/>` : `
        <path d="M-79 161L-63 266H63L80 161L117 187L101 266L140 308L131 534H-131L-140 308L-100 266L-117 187Z" fill="${apron}"/>
        <path d="M-96 266H95M-138 329V486" fill="none" stroke="white" opacity=".19"/>
        <g fill="#ffcb66" stroke-width="4">${strand(-86,284,9)}${strand(86,284,9)}</g>
        <g transform="translate(0 328) rotate(-4)">
          <rect x="-69" y="-30" width="138" height="60" rx="21" fill="#fff1c3" stroke-width="6"/>
          <text text-anchor="middle" y="14" stroke="none" font-size="39">${kit ? "KIT" : "SOL"}</text>
        </g>`}
      <path d="M-45 102L-51 167Q-2 241 51 167L48 99" fill="${shade}"/>
      <path d="M-51 160L-4 196L-58 227L-79 173ZM51 160L4 196L58 227L79 173Z" fill="#fff4cb" stroke-width="6"/>
      <path d="M-11 199L0 227L12 199" fill="#eba64e" stroke-width="5"/>
    </g>
    <g id="${id}Head" stroke-width="9">
      ${kit ? bun : ""}
      <g fill="${skin}">
        <ellipse cx="-155" cy="38" rx="37" ry="45"/><ellipse cx="155" cy="38" rx="37" ry="45"/>
        <path d="M-156 -34Q-147 -161 0 -164Q159 -163 156 -28L151 60Q153 143 34 164Q-22 173 -74 148Q-151 119 -151 47Z"/>
      </g>
      <path d="M-145 -2Q-149 142 27 146Q73 139 112 121Q58 182 -40 154Q-154 122 -145 -2" stroke="none" fill="${shade}"/>
      <path d="M-174 42q4 -19 19 -6M174 42q-4 -19 -19 -6" stroke="${shade}" stroke-width="9" fill="none"/>
      ${kit ? '<g fill="none"><path d="M-169 74a21 30 0 1 0 27 -4M157 72a20 28 0 1 0 22 -6" stroke-width="17"/><path d="M-169 74a21 30 0 1 0 27 -4M157 72a20 28 0 1 0 22 -6" stroke="#ffc84d" stroke-width="9"/></g>' : ""}
      ${model?.hair ?? (kit ? curls : guest ? hat : quiff)}
      <g id="${id}Face">
        ${cheeks}
        ${eyes}
        <path d="M-5 36Q-19 60 9 56" fill="none" stroke-width="6"/>
        <g id="${id}Jaw" transform="translate(0 100)"/>
      </g>
    </g>`;
}
const mouths = {
  smile: '<path d="M-36 -8Q-5 29 35 -14" fill="none"/>',
  frown: '<path d="M-26 7Q-6 -14 23 6" fill="none"/>',
  flat: '<path d="M-26 2L24 -2"/>',
  gasp: '<ellipse cy="2" rx="15" ry="17" fill="#562134"/>',
  m: '<path d="M-20 -1Q-1 4 19 -1" fill="none"/>',
  e: '<path d="M-33 -6Q-5 -15 32 -8Q31 14 -7 13Q-27 12 -33 -6Z" fill="#fff8db" stroke-width="6"/>',
  a: '<path d="M-31 -10Q-17 -23 26 -14C37 -4 22 27 -6 23Q-28 21 -31 -10Z" fill="#552034" stroke-width="6"/><path d="M-20 12Q-11 3 12 11Q-3 26 -20 12" stroke="none" fill="#ef7968"/>',
};
function perform(id, x, y, turn, gaze, up, tilt, mood, brow, blinks, scale=1) {
  const f = id === "kit" ? 5 : 4;
  const bob = data.settings?.reduced ? 0 : Math.sin(4*t+f) * 4;
  const talking = line?.speaker === id;
  const form = talking && (line.mouth?.[Math.floor((t-line.at)*data.visRate)] ?? (Math.sin(t*21)>0?"a":"e"));
  const shape = !form || form === " " ? "" : "ourj".includes(form) ? "gasp" : "iself".includes(form) ? "e" : form;
  const bounce = talking && !data.settings?.reduced ? 5*Math.sin(16*t) : 0;
  move(id,x,y,0,scale);
  move(id+"Head",turn*12,bob+bounce,tilt);
  move(id+"Body",0,130+bob*.4,tilt*.16);
  el(id+"Body").setAttribute("transform", el(id+"Body").getAttribute("transform")+" translate(0 -130)");
  move(id+"Face",turn*24,up*4);
  if (id === "kit" && !data.settings?.reduced) move(id+"Bun",0,-8*Math.sin(5*t)-Math.abs(bounce),-tilt*.25);
  const blink = Math.max(0.055,1-Math.max(...blinks.map(time=>pulse(time,.092))));
  for (const s of [-1,1]) {
    move(id+"Eye"+s,0,0,0,1,blink);
    move(id+"Iris"+s,gaze*16-s*3,up*14);
    move(id+"Brow"+s,0,-62-brow*14-bounce*.55,-s*(mood==="smile"?-7:brow*17),.94);
  }
  el(id+"Jaw").innerHTML = mouths[shape === "e" && mood !== "smile" ? "gasp" : shape || mood];
}
