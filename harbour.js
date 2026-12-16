// Victoria Harbour, a procedural pixel panorama. All coordinates are in scene pixels.
window.drawHarbour = function drawHarbour(canvas, seed, shadeTitle, phase, options = {}) {
  const painter = paintHarbour(canvas, seed, shadeTitle, phase, options);
  if (options.progressive) return painter;
  while (!painter.next().done) { /* paint the initial frame synchronously */ }
};

// The animation can prepare the next lighting pass in small batches.
// Supplying a skyline mask lets it move one sun continuously behind the towers.
function* paintHarbour(canvas, seed = 17, shadeTitle = true, phase = 'night', {occlusion, windows, lunar, pier} = {}) {
  const W = canvas.width = 800, H = canvas.height = 340;
  const ctx = canvas.getContext('2d');
  const frame = ctx.createImageData(W, H), data = frame.data;
  let recording = false, floor = 0, onPier = false;
  // The pier has a little overscan so its edge stays out of view as the camera moves.
  const front = pier && !pier.width ? ctx.createImageData(W+12,H+6) : null;
  // When a nearer wall covers a window, remove that light from the dusk pass.
  if (windows) windows.fill(0);
  let state = seed | 0;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  }
  const int = n => (random() * n) | 0;
  const pick = arr => arr[int(arr.length)];
  const sat = n => Math.max(0, Math.min(1, n));
  const mix = (a,b,t) => {
    t = sat(t);
    return (((a >> 16) + ((b >> 16) - (a >> 16))*t) << 16) |
      ((((a >> 8)&255) + (((b >> 8)&255) - ((a >> 8)&255))*t) << 8) |
      ((a&255) + ((b&255) - (a&255))*t);
  };
  function get(x,y) {
    const i = ((x|0)+(y|0)*W)*4;
    return (data[i]<<16)|(data[i+1]<<8)|data[i+2];
  }
  function dot(x,y,c,a=1) {
    x |= 0; y |= 0;
    if (onPier) {
      if (x<0||y<0||x>=front.width||y>=front.height) return;
      const i=(x+y*front.width)*4, px=front.data;
      const over=px[i+3]/255*(1-a), total=a+over;
      if (total<=0) return;
      px[i]=((c>>16)*a+px[i]*over)/total;
      px[i+1]=(((c>>8)&255)*a+px[i+1]*over)/total;
      px[i+2]=((c&255)*a+px[i+2]*over)/total;
      px[i+3]=255*total;
      return;
    }
    if(x<0||y<0||x>=W||y>=H) return;
    const i = (x+y*W)*4;
    if (recording) {
      if (a >= .85) occlusion[y*W+x] = 1;
      if (windows && (floor || a >= .85)) windows[y*W+x] = floor;
    }
    if(a<1) c = mix(get(x,y),c,a);
    data[i]=c>>16; data[i+1]=(c>>8)&255; data[i+2]=c&255; data[i+3]=255;
  }
  function box(x,y,w,h,c,a) {
    for(let j=0;j<h;j++) for(let i=0;i<w;i++) dot(x+i,y+j,c,a);
  }
  function line(x,y,u,v,c,a) {
    const n = Math.max(1,Math.abs(x-u),Math.abs(y-v));
    for(let i=0;i<=n;i++) dot(Math.round(x+(u-x)*i/n),Math.round(y+(v-y)*i/n),c,a);
  }
  function glow(x,y,rx,ry,c,a) {
    for(let j=-ry;j<=ry;j++) for(let i=-rx;i<=rx;i++){
      let k = 1-i*i/(rx*rx)-j*j/(ry*ry);
      if(k>0) dot(x+i,y+j,c,a*k*k*k);
    }
  }
  const aqua = 0x5ff5e5, frost = 0xc7fffa, blue = 0x2cbdde, amber = 0xffc57f, coral = 0xff6558;
  function lamp(x,y,c,r=5) {
    glow(x,y,r,r,c,0.44);
    dot(x,y,c);
    if(r>6) dot(x,y,mix(c,0xffffff,0.56));
  }
  // A band of backlit clouds broken into flat, dithered colours.
  const lattice = Float32Array.from({length:65536},random);
  const smooth = t => t*t*(3-2*t);
  function noise(x,y) {
    const i = Math.floor(x), j = Math.floor(y);
    const a = smooth(x-i), b = smooth(y-j);
    let k = (i+j*256)&65535;
    return (1-b)*((1-a)*lattice[k]+a*lattice[(k+1)&65535])+
      b*((1-a)*lattice[(k+256)&65535]+a*lattice[(k+257)&65535]);
  }
  // Keep the same skyline and window pattern in all lighting studies.
  // Parameters change the sky, hills, glazing, and the colour of the reflected light.
  const sun = {
    dawn: { x:501, y:101, r:18, zenith:0x234879, horizon:0xffb89e, mist:0xffe0b2,
      cloud:0x75638f, edge:0xffd5bb, hills:[0xaf8292,0x876989,0x574c71],
      front:0x283959, window:0xc3eef5, rim:0xffbc8a, water:0x417894 },
    day: { x:530, y:47, r:13, zenith:0x1068a0, horizon:0xa5e8ee, mist:0xfff4cd,
      cloud:0x599cbb, edge:0xf5fffb, hills:[0x77b0bd,0x5692a5,0x356e8a],
      front:0x295478, window:0xc4edff, rim:0xe3faff, water:0x23859e },
    blue: { x:489, y:169, r:15, zenith:0x101e4b, horizon:0x496dd1, mist:0xff94a4,
      cloud:0x2a3165, edge:0x6486e8, hills:[0x4e4686,0x3d366c,0x201f49],
      front:0x131e42, window:0xabc1ff, rim:0x8da3ff, water:0x30497d },
    dusk: { x:497, y:125, r:23, zenith:0x291f59, horizon:0xff7a60, mist:0xffb049,
      cloud:0x532956, edge:0xf97980, hills:[0x96516e,0x663b68,0x472d57],
      front:0x271e46, window:0xb8b8ff, rim:0xff8560, water:0x614576 }
  }[phase];
  const day = phase === 'day';
  const moonX=514, moonY=54;
  const moonLight=lunar==null ? .45 : .5-.5*Math.cos(lunar);
  const lightScale=lunar==null ? 1 : .24+1.28*moonLight;
  for(let y=0;y<264;y++) {
    if (y%4===0) yield;
    for(let x=0;x<W;x++){
      const f = Math.exp(-((x-562)**2/73000+(y-158)**2/15900));
      const g = Math.exp(-((x-727)**2/31000+(y-192)**2/7500));
      const h = Math.exp(-((x-moonX)**2+(y-moonY)**2)/2100);
      const d = ((x+y)%2 ? .012 : -.012);
      let c = mix(0x050c19,0x123950,Math.floor(32*(y/290+f*.4+d))/32);
      c = mix(c,0x30889a, f*.87+g*.25);
      c = mix(c,0x6ee8dc, h*.26*lightScale);
      const k = y+x*.108;
      const n = noise(x/98,k/35)*.51 + noise(x/46,k/18)*.23 + noise(x/20,k/8)*.15 +
        noise(x/9,k/4)*.075 + noise(x/4,k/2)*.035;
      const band = n + .16*Math.sin(k*.064+x*.011) - .06*Math.cos(x*.043);
      if(band>.43){
        const l = Math.floor(7*sat((band-.43)*2.56+d))/7;
        const edge=mix(0x102a43,0x6bd3d2,f*.91+g*.24+h*.5*lightScale);
        const core=mix(0x081429,0x245569,f*.67+g*.1);
        c = mix(c,mix(edge,core,l),.22+Math.min(.57,l*2));
      }
      if (sun) {
        const elevation = sat(y/160);
        const haze = Math.exp(-((x-sun.x)**2/57000+(y-sun.y)**2/7400));
        c = mix(sun.zenith, sun.horizon, Math.floor(44*(elevation+.23*haze+d))/44);
        c = mix(c,sun.mist,haze*(day ? .43:.74));
        const feather = Math.floor(7*sat((band-.43)*2.6+d))/7;
        const light = mix(sun.edge,sun.mist,haze*.65);
        if (band>.43) {
          const layer = mix(light,sun.cloud,feather*(1-haze*.54));
          c = mix(c,layer,(.22+Math.min(.61,feather*2))*(1-.46*haze));
        }
      }
      dot(x,y,c);
    }
  }
  yield;
  if (!sun) glow(550,190,225,117,0x7de5d0,.69);
  for(let j=0;j<330;j++){
    let x=int(W),y=int(151);
    if(y>105 && random()<.75) continue;
    let c=pick([aqua,frost,0x52a5bd]);
    const strength = random()*.65+.14;
    if(!sun) dot(x,y,c,strength);
    if(random()<.065 && !sun) {
      box(x-1,y,3,1,c,.46);box(x,y-1,1,3,c,.46);lamp(x,y,frost,5);
    }
  }
  if (sun) {
    const {x,y,r} = sun;
    glow(x,y,105,90,sun.mist,.56);
    if (phase!=='blue') glow(x,y,r+17,r+17,0xfff0bf,.54);
    if (!occlusion && phase!=='blue') for(let j=-r;j<=r;j++) {
      const span = Math.floor(Math.sqrt(r*r-j*j));
      box(x-span,y+j,2*span+1,1,mix(0xffffe9,day?0xfffdda:0xffdd7b,(j+r)/(r*2)));
    }
    // Sunlit edges of thin clouds pass in front of the disc.
    for(let j=0;j<26;j++) {
      const v=y-7+Math.floor(noise(j*8,6)*33);
      const u=x-115+Math.floor(noise(j*6,1)*179);
      box(u,v,Math.floor(6+noise(j*5,14)*59),1,sun.edge,.34);
    }
  } else {
    glow(moonX,moonY,38,38,0x66ffef,.29*lightScale);
    for(let j=-14;j<=14;j++)for(let i=-14;i<=14;i++){
      const r2=i*i+j*j;
      if(r2>=208)continue;
      // Keep the opening crescent. In HKT mode light a sphere from the current lunar angle.
      const lit=lunar==null ? (i-6)**2+(j+4)**2>178 :
        i*Math.sin(lunar)-Math.sqrt(208-r2)*Math.cos(lunar)>0;
      if(lit)dot(moonX+i,moonY+j,r2>175?0x8feee9:0xe5fff8);
      else if(lunar!=null)dot(moonX+i,moonY+j,0x0c2139,.36);
    }
  }
  for(let j=0;j<67;j++){
    const x=230+int(580), y=65+int(127);
    box(x,y,2+int(42),1,pick([0x9feccc,0x045068]),random()*.13);
  }

  recording=!!occlusion;
  // Hills and the distant, misty buildings on the far shore.
  for(let z=0;z<3;z++){
    yield;
    const col=(sun ? sun.hills : [0x25566d,0x193d55,0x10293e])[z];
    for(let x=0;x<W;x++) {
      const y = 185+z*19 - 29*Math.cos((x-365)*.015+z*.39) - 31*noise(x/85,z+33)
        -7*noise(x/21,z+30) - 4*noise(x/6,z+67);
      for(let j=y|0;j<264;j++) dot(x,j,mix(col,sun?sun.mist:0x5cbdc6,(j-y)/157));
      if(random()<.22)dot(x,y+2+int(11),pick([amber,0xa7e2e8]),random()*.72);
    }
  }
  for(let x=0;x<W;x+=4+int(6)){
    const w=5+int(10), y=159+int(65)+Math.round(18*Math.cos(x/58));
    const c=sun?mix(sun.hills[2],sun.mist,random()*.37):mix(0x183f55,0x508b99,random()*.63);
    box(x,y,w,260-y,c);box(x+1,y-3,w-3,3,c);
    box(x,y,1,256-y,0x54a8ac,.48);
    for(let i=x+1;i<x+w-1;i+=2)for(let j=y+1;j<252;j+=3)
      if(random()<.37)dot(i,j,pick([frost,aqua,amber]),.15+random()*.52);
  }
  glow(542,218,215,105,sun?sun.rim:0x6fffe9,.22);
  function mast(x,y,h){
    box(x,y-h,1,h,0x152c3a);
    box(x-1,y-h*.5,3,Math.ceil(h*.5),0x133449);
    lamp(x,y-h,coral,5);
  }
  function windowLight(x,y,w,h,c,opacity,building) {
    // One circuit per floor. Neighbouring blocks switch at different times.
    floor=1+((building*19+Math.floor(y/3)*7)%32);
    box(x,y,w,h,c,opacity*(sun ? day ? .25 : .43 : 1));
    floor=0;
  }
  function tower(x,y,w,mode=0,accent=blue,near=false) {
    const base=260, side = Math.floor(w*.31), a=x+side;
    const front = sun
      ? mix(sun.front,near?0x041626:sun.window,random()*(near ? .62:day ? .35:.13))
      : mix(near?0x071625:0x0d293e,0x185170,random()*(near ? .19 : .45));
    const shade = mix(front,0x020a15,.5);
    box(x,y,w,base-y,front); box(x,y,side,base-y,shade);
    box(x,y,w,1,accent,.28);box(x+w-1,y,1,base-y,accent,.33);
    for(let j=y+3;j<base-1;j+=3){
      const occupancy=.1+random()*.67;
      if(mode===1)box(a,j,w-side-1,1,accent,.16);
      if(mode===2 && (j-y)%12===0)box(x,j,w,1,0x030a16,.91);
      for(let i=x+1;i<x+w-1;i+=mode===3?2:3){
        if(i===a||random()>occupancy)continue;
        const light=random()<.18?amber:random()<.36?frost:accent;
        windowLight(i,j,mode===3?1:2,random()<.28?2:1,light,(i < a ? .58 : .97)*(.1+random()),x);
      }
    }
    if(mode===3)for(let i=a;i<x+w;i+=4)box(i,y+1,1,base-y-1,accent,.41);
    box(a,y,1,base-y,accent,.38);
    if (sun) {
      box(x<sun.x?x+w-1:x,y,1,base-y,sun.rim,near ? .26:.64);
      box(a,y,w-side,1,sun.rim,.69);
      for(let z=1;z<base-y;z++) {
        const gleam = (1-z/(base-y))*(.55+noise((y+z)/9,x)*.45);
        box(a,y+z,w-side-1,1,sun.window,(day ? .43:.17)*gleam);
      }
    }
    const top = int(w*.42);
    box(x+2,y-3,w-5,3,shade);box(x+2+top,y-5,Math.max(2,w-top-7),2,front);
    if(random()<.63)mast(x+3+int(w-6),y-3,6+int(16));
    if(random()<.74){
      box(a,y+1,w-side-1,1,accent,.96);
      glow(a+Math.round((w-side)/2),y+1,w,6,accent,.21);
    }
    if(random()<.4)lamp(x+1,y,coral,4);
  }
  for(let x=6;x<790;x+=10+int(14)) {
    yield;
    const drop= Math.max(0,(425-x)*.27);
    let y=171+int(44)+drop;
    if(x>410&&random()<.35)y-=int(46);
    if(y<240)tower(x,y|0,11+int(19),int(4),pick([blue,aqua,0x86ccff,0x41b2c8,amber]));
  }
  tower(413,161,28,3,0x3ec4bb);tower(444,129,22,1,0x63d6ff);
  tower(469,141,17,3,0x5cf5de);tower(489,174,30,1,amber);
  tower(575,142,22,3,0x4ae4fa);tower(652,124,34,2,0x6ebaff);
  tower(718,146,27,3,amber);tower(760,116,35,1,0x49c7d8);

  yield;
  // Two IFC. Curved setbacks and the split, ribbed crown.
  for(let y=56;y<254;y++) {
    const w=y<62?9:y<74?12:y<86?15:y<122?17:19;
    const x=628-w;
    box(x,y,2*w,1,0x081e33);
    for(let u=-w;u<w;u++){
      let c = u<0?0x154264:0x0f2f45;
      if(y%3===0 && random()<.4) c=pick([0x2d7997,0x56bbbd,0x27506e,0x90beb5]);
      if(u%3===0)c=mix(c,0x73ecef,u<0 ? .38:.21);
      if(u===-w||u===w-1)c=0x4eb8c9;
      if(y<89 && u%3===0)c=mix(0x44aec4,0xbbfffb,random());
      if(y%27===0)c=0x091b2d;
      if (sun) c=mix(c,u<0?sun.rim:sun.window,(day ? .49:.25)*(1-(y-56)/271));
      dot(628+u,y,c);
    }
  }
  for(let u=-12;u<=12;u+=3) {
    const y=49+Math.floor((12-Math.abs(u))*.9);
    box(628+u,y,1,76-y,0x96f9ec);
    if(Math.abs(u)===12)lamp(628+u,y-1,coral,5);
  }
  for(let y=86;y<=200;y+=54)box(612,y,32,1,0x7aeced,.74);
  glow(625,73,36,46,sun?sun.rim:aqua,.21);

  // Bank of China Tower, light-traced diagonal braces and twin spires.
  const bx=548;
  mast(bx-3,100,31);mast(bx+4,105,30);
  for(let y=95;y<243;y++){
    const k=Math.min(21,Math.floor((y-95)*.68));
    const l=y<126?bx-k:bx-21, r=y<115?bx+3:y<150?bx+10:bx+21;
    box(l,y,r-l,1,sun?mix(sun.front,sun.window,day ? .28:.12):0x0e2d42);
    box(bx,y,r-bx,1,sun?sun.front:0x081d32);
    if(y%3===0)for(let x=l+1;x<r;x+=3)
      windowLight(x,y,2,1,pick([0x64e8f5,0x2a9eb6,0x5589ae,amber]),random()*.71,bx);
  }
  function neon(x,y,u,v,c) {
    line(x-1,y,u-1,v,c,.25);line(x+1,y,u+1,v,c,.25);line(x,y,u,v,c);
  }
  neon(527,126,548,95,frost);neon(548,95,548,225,0x57ece7);
  neon(527,126,527,224,0x7de0f3);neon(569,150,569,222,0x97ebff);
  neon(548,103,558,116,aqua);neon(558,116,558,137,aqua);
  neon(527,126,548,151,0xc3ffff);neon(548,151,558,137,aqua);neon(558,137,569,150,frost);
  for(let y=151;y<220;y+=52){
    neon(527,y,569,y+52,0x9bffff);neon(569,y,527,y+52,frost);
  }
  glow(547,154,41,83,aqua,.11);

  yield;
  // Wanchai rooftops and a warm strip of waterfront lights.
  tower(683,98,26,3,0x49cae5);
  for(let i=0;i<13;i++)box(684+i,98-i,25-2*i,1,i%3===0?amber:0x143548);
  mast(696,85,25);
  for(let x=4;x<W;x+=10+int(19))tower(x,193+int(42),15+int(24),int(4),pick([aqua,blue,0x4c92c6,0xd0e8c2,amber]),true);
  for(let x=12;x<W;x+=13+int(28)){
    let y=228+int(22),w=24+int(26);
    box(x,y,w,261-y,0x061523);box(x+2,y-3,w-5,4,0x0c2532);
    let c=pick([amber,0x80efff,aqua,0x5c92bd]);
    for(let j=y+2;j<259;j+=4)for(let i=x+1;i<x+w;i+=4)windowLight(i,j,3,2,c,random()*.72,x);
    box(x,y,w,1,c,.7);
    if(random()<.6){
      const t=pick([coral,amber,aqua]);
      box(x+3,y-7,12,5,0x0a1928);
      for(let k=0;k<4;k++)box(x+4+k*3,y-6,2,3,t,random()*.8+.2);
      glow(x+8,y-5,14,8,t,.21);
    }
  }
  for(let x=0;x<W;x++) {
    box(x,257,1,6,0x081622);
    if(random()<.53)dot(x,259,pick([amber,frost,aqua]));
    if(random()<.27)box(x,261,2,1,pick([0x23586c,0xffb260,0x7fcadb]));
    if(x%27===0)lamp(x,257,amber,7);
  }

  // Lit parapets on the waterfront, a scattering of coloured fascia.
  for (const [x,y,w,c] of [[461,230,12,aqua],[556,238,18,amber],[589,246,13,coral],
    [653,236,11,blue],[655,253,29,aqua],[690,215,9,amber],[761,224,15,coral]]) {
    box(x-1,y-1,w+2,3,0x0b1e34);
    box(x,y,w,1,c);
    glow(x+(w>>1),y,w+4,9,c,.38);
  }
  glow(528,251,78,26,0x53dec6,.10);
  glow(686,248,110,36,0xaacafa,.094);
  recording=false;
  yield;
  // Reflected light is sampled from the skyline and broken up by wavelets.
  for(let y=263;y<H;y++) {
    if (y%8===0) yield;
    const d=y-263;
    const base=sun ? mix(sun.water,sun.front,d/99) : mix(0x0c3547,0x061120,d/66);
    box(0,y,W,1,base);
    for(let x=0;x<W;) {
      const w=1+int(4+d*.16);
      let i=x+int(7+d*.46)-Math.floor(3+d*.23);
      const ref=get(Math.max(0,Math.min(W-1,i)),261-Math.floor(d*2.6+random()*7));
      let c = mix(base,ref,(.2+random()*.78)*(1-d/135));
      const soft = Math.max(0,1-Math.abs(i-628)/24)+Math.max(0,1-Math.abs(i-548)/18)*.5;
      c=mix(c,0x53d7e0,soft*random()*.64);
      if(random()<.08)c=mix(c,0x4aaac5,random()*.48);
      if(sun) {
        const path=sat(1-Math.abs(i-sun.x)/(20+.59*d));
        const highlight=noise(x*.18,y*.46);
        c=mix(c,sun.rim,.13*(1-d/80)+path*highlight*.95);
        if (path>.43 && highlight>.61) c=mix(c,0xfff7cc,highlight);
      }
      box(x,y,w,1,c);x+=w;
    }
  }
  for(let k=0;k<550;k++){
    const x=30+int(765),y=264+int(74);
    if(x%74<11)box(x,y,1+int(6),1,amber,random()*.78);
    else box(x,y,1+int(7),1,0x8ceef2,random()*.26);
  }
  // Thin ripples reflect the most luminous strips of windows.
  for (const [x,c] of [[557,amber],[590,coral],[638,aqua],[690,amber],[721,amber],[761,coral]]) {
    for(let y=264;y<336;y++) {
      const u = noise(y*.6,x*3);
      if (u < .35) continue;
      box(x+Math.round((noise(y*.96,x)-.5)*(y-238)*.35)-2,y,
        1+Math.floor(5*u),1,c,u*(1-(y-257)/93)*.92);
    }
  }
  if(!sun && lunar!=null) {
    for(let y=264;y<H;y++){
      const s=noise(y*.42,moonX), d=y-263;
      const x=moonX+Math.round((s-.5)*(d*.52+9));
      box(x,y,1+Math.round(s*6),1,frost,moonLight*s*(1-d/97)*.75);
    }
  }

  // Foreground pier, guard rails, lamps, and mooring posts.
  if (!pier || front) {
    onPier=!!front;
    const ink=0x030c16;
    for(let x=628;x<(front?.width||800);x++){
      const top=337-Math.floor((x-628)*.128);
      box(x,top,1,(front?.height||340)-top,ink);
      dot(x,top,0x1a4051);
      if(random()<.3)box(x,top+1+int(5),2+int(3),1,0x1c4150,.46);
    }
    for(let i=0;i<6;i++){
      const x=645+i*31,y=335-i*4;
      box(x,y-24,3,25,ink); box(x-1,y-25,5,2,ink);box(x-1,y-26,5,1,0x376371);
      if(i<5) {
        line(x,y-21,x+31,y-25,ink);line(x,y-20,x+31,y-24,ink);
        line(x,y-10,x+31,y-14,ink);
      }
    }
    box(750,201,4,123,ink); box(749,200,1,118,0x6f7063);
    box(749,294,6,27,ink);box(747,315,10,8,ink);
    line(751,225,734,209,ink);line(751,227,734,211,ink);
    box(719,204,36,3,ink);
    box(722,207,2,6,ink);
    for(let j=0;j<4;j++)box(721-j*2,211+j,5+j*4,1,ink);
    box(716,215,15,2,0xffad58);box(718,215,11,2,0xffefb9);
    glow(723,219,40,49,0xff9d41,.29);glow(723,217,17,10,0xffc574,.53);
    box(719,215,9,2,0xffffd9);
    for(let j=0;j<20;j++) {
      const x=705+int(42);
      box(x,338-Math.floor((x-628)*.128)+int(10),1+int(6),1,amber,random()*.36);
    }
    // The lamp catches the top of the handrail and a patch of wet decking.
    for (let y=217;y<328;y++) {
      const r = 7+(y-217)*.37;
      for (let x=680;x<767;x++) {
        const light = sat(1-Math.abs(x-723)/r);
        if (light>0) dot(x,y,0xffb464,(.11+.05*noise(x/6,y/9))*light);
      }
    }
    for(let i=0;i<5;i++) {
      const x=645+i*31,y=335-i*4;
      line(x+1,y-22,x+31,y-26,0xeab273,.58*sat(1-Math.abs(x-708)/63));
      line(x+1,y-11,x+31,y-15,0xd99857,.32*sat(1-Math.abs(x-708)/63));
    }
    if (front) {
      pier.width=front.width;
      pier.height=front.height;
      pier.getContext('2d').putImageData(front,0,0);
    }
    onPier=false;
  }
  // Fade to night behind the title without flattening the city on the right.
  if(shadeTitle) for(let x=0;x<572;x++){
    if (x%128===0) yield;
    const strength = sun
      ? .98-.17*smooth(sat(x/393))-.81*smooth(sat((x-311)/214))
      : .98-.12*smooth(sat(x/420))-.86*smooth(sat((x-288)/235));
    for(let y=0;y<H;y++) dot(x,y,0x060d16,strength);
  }
  ctx.putImageData(frame,0,0);
}

// Tint cool glass and warm lights independently, keeping sunset highlights rose-coloured.
window.violetHarbour = function violetHarbour(ctx) {
  const image=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height);
  const pixels=image.data;
  for(let i=0;i<pixels.length;i+=4){
    const r=pixels[i], g=pixels[i+1], b=pixels[i+2];
    const value=.24*r+.6*g+.16*b, chroma=value*(1-value/255);
    const cool=Math.max(0,b-r), warm=Math.max(0,r-b);
    pixels[i]=value+.44*chroma+.36*warm-.055*cool;
    pixels[i+1]=value-.35*chroma-.045*warm;
    pixels[i+2]=value+.85*chroma-.14*warm+.30*cool;
  }
  ctx.putImageData(image,0,0);
};

// A separate sprite lets the twin-deck Star Ferry move independently of the skyline.
// Its waterline is the bottom row. Reflections sample each deck in reverse order.
window.harbourFerry = function harbourFerry(tone, mosaic) {
  const boat=document.createElement('canvas');
  boat.width=96;boat.height=42;
  const c=boat.getContext('2d');
  const paint=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const hull='#071826', jade='#388779', cream='#d6e4ca';
  const lights=['#ffca6d','#fff2bf','#e7a851','#1a4754','#ffd382'];
  // Black waterline, green hull and white timber trim.
  for(let j=0;j<8;j++)paint(5+j*2,34+j,86-j*4,1,j===2?jade:hull);
  paint(11,22,74,13,jade);
  for(const y of [21,28,34])paint(9,y,78,y===34?1:2,cream);
  for(let i=0;i<15;i++){
    const x=11+i*5;
    paint(x,23,4,5,hull);paint(x,30,4,4,hull);
    paint(x,23,3,4,lights[(i*2+(i>>2))%5]);
    paint(x,30,3,3,lights[(i+(i>>1)+1)%5]);
  }
  // Cabins at both ends, funnel and navigation lights.
  for(const x of [13,71]){
    paint(x,16,12,5,cream);paint(x-1,15,14,1,hull);
    paint(x+2,17,8,3,'#1d4752');paint(x+7,17,3,3,'#ffda87');
  }
  paint(33,18,26,3,hull);paint(43,12,9,7,hull);paint(44,15,7,2,jade);
  paint(46,15,3,2,cream);paint(47,14,1,4,cream);
  paint(58,6,1,15,hull);paint(53,11,11,1,'#8ca5a0');
  for(const [x,y,col] of [[58,6,'#f5ffff'],[10,23,'#ff7a4e'],[85,23,'#6afff2']]){
    c.shadowColor=col;c.shadowBlur=4;paint(x-1,y-1,3,2,col);c.shadowBlur=0;
  }
  if(tone==='Lagoon' && !mosaic)return boat;
  const result=boat.cloneNode();
  const out=result.getContext('2d');
  out.filter=tone==='Silver'?'saturate(.08) contrast(1.14)':'none';
  out.drawImage(boat,0,0);
  if(tone==='Violet')violetHarbour(out);
  if(mosaic){
    out.filter='none';
    for(let i=2;i<96;i+=3)out.clearRect(i,0,1,42);
    for(let j=2;j<42;j+=3)out.clearRect(0,j,96,1);
  }
  return result;
};
