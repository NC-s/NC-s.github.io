const by=id=>document.getElementById(id);
(() => {
// Pixel rainfall in scene coordinates. Rebuild the skyline only when the lighting changes.
const view=document.querySelector('#weather');
const standalone=!!document.querySelector('#dot');

const ctx=view.getContext('2d',{alpha:false});
const W=view.width=800, H=view.height=340;
let drops=[], splash=[], time=0, mouse=null, density=53, wind=22;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let paused=false, lastDraw=0, visible=true, raf;
let tone='Lagoon', mosaic=false;
let noise, volume, ac, filter, sounding=false;
let phase='night', sky='rain', elapsed=0, mode='cycle', current, next, blend=0;
const presets={mist:[14,-12], rain:[53,22], storm:[91,68]};
const labels={
  night:['Night','夜晚'],dawn:['Dawn','晨曦'],day:['Day','日間'],dusk:['Dusk','黃昏'],
  mist:['Mist','薄霧'],rain:['Rain','雨景'],storm:['Storm','風暴']
};
const tr=(en,zh)=>document.documentElement.lang.startsWith('zh')?zh:en;
const clock=new Intl.DateTimeFormat('en-GB',{
  timeZone:'Asia/Hong_Kong',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});
let local='night';
function syncClock(){
  const now=clock.format(new Date()), hour=Number(now.slice(0,2));
  local=hour<5?'night':hour<8?'dawn':hour<17?'day':hour<19?'dusk':'night';
  if(!standalone)return;
  const label=tr('HKT · ','香港 · ')+tr(...labels[local]);
  if(by('hkTime').textContent!==now+' HKT')by('hkTime').textContent=now+' HKT';
  if(by('auto').textContent!==label)by('auto').textContent=label;
}
function describe(){
  const desc=tr('Victoria Harbour, Hong Kong','香港維多利亞港')+' · '+tr(...labels[phase])+' · '+tr(...labels[sky]);
  view.setAttribute('aria-label',desc);
  if(standalone)by('cycle').textContent=tr('Loop · ','循環 · ')+tr(...labels[phase]);
}
function updateLabels(){
  describe();
  by('pause').title=by('pause').ariaLabel=paused?tr('Play rain','繼續播放'):tr('Pause rain','暫停播放');
  by('sound').title=by('sound').ariaLabel=by('sound').disabled?tr('Audio unavailable','無法播放音訊'):tr('Rain sound','雨聲');
}
const scenes=new Map(), occlusion=new Uint8Array(W*H);
// All scenes share one seed, so the silhouette is identical in every light.
function getScene(name,warm=false){
  let frame=scenes.get(name);
  if(!frame){
    const canvas=document.createElement('canvas');
    frame={canvas,name,painter:drawHarbour(canvas,17,!standalone,name,{
      occlusion,progressive:true
    })};
    scenes.set(name,frame);
  }
  if(frame.painter){
    const start=performance.now();
    do{
      if(frame.painter.next().done){frame.painter=null;break}
    }while(!warm||performance.now()-start<4);
  }
  if(!frame.painter&&!frame.layer)prepareLayer(frame);
  return frame;
}
const shades={night:[139,248,244],dawn:[255,220,204],day:[206,249,255],dusk:[255,220,204]};
const keys=[
  // End of still, end of fade, and the next frame.
  [60,70,'night','dawn'], [72,82,'dawn','day'],
  [142,152,'day','dusk'], [154,164,'dusk','night']
];
function lightAt(t){
  if(mode!=='cycle')return [mode==='auto'?local:mode,null,0];
  const [start,end,a,b]=keys.find(k=>t<k[1]);
  const x=Math.max(0,(t-start)/(end-start));
  // Warm the next frame before the fade to avoid a large main-thread spike.
  if(t>=start-7 && t<start)getScene(b,true);
  return [a,x>0?b:null,x*x*(3-2*x)];
}
function syncLight(){
  const [a,b,f]=lightAt(elapsed);
  current=getScene(a);next=b?getScene(b):null;blend=f;
  const label=f<.5?a:b;
  if(phase!==label){phase=label;describe()}
}
function invalidate(){
  for(const frame of scenes.values())frame.layer=null;
  syncLight();describe();draw(0);
}
function prepareLayer(frame){
  const layer=frame.layer=document.createElement('canvas');
  layer.width=W;layer.height=H;
  const sc=layer.getContext('2d',{willReadFrequently:true});
  sc.filter=tone==='Violet'?'hue-rotate(67deg) saturate(1.35)':tone==='Silver'?'saturate(.08) contrast(1.14)':'none';
  sc.drawImage(frame.canvas,0,0);sc.filter='none';
  if(sky==='storm'){
    sc.fillStyle=frame.name==='night'?'#06082740':'#0a123c66';
    sc.fillRect(0,0,W,H);
  }
  if(mosaic){
    const gain=frame.name==='night'?1.6:frame.name==='day'?1.1:1.25;
    const pic=sc.getImageData(0,0,W,H),data=pic.data;
    // Dot matrix is sampled only once for each lighting and palette.
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const k=(y*W+x)*4;
      if(x%3===2||y%3===2){data[k]=2;data[k+1]=9;data[k+2]=16}
      else{
        const from=k-4*((y%3)*W+x%3);
        if(from===k){data[k]*=gain;data[k+1]*=gain;data[k+2]*=gain}
        else{data[k]=data[from];data[k+1]=data[from+1];data[k+2]=data[from+2]}
      }
    }
    sc.putImageData(pic,0,0);
  }else frame.water=sc.getImageData(0,264,W,73).data;
}
const sunPath={night:[497,160,20,0],dawn:[501,101,18,1],day:[530,47,13,1],dusk:[497,125,23,1]};
const interpolate=(x,y)=>x+(y-x)*blend;
function drawSun(){
  const from=sunPath[current.name],to=next?sunPath[next.name]:from;
  const strength=interpolate(from[3],to[3]);
  if(!strength)return;
  const cx=Math.round(interpolate(from[0],to[0])),cy=Math.round(interpolate(from[1],to[1]));
  const r=Math.round(interpolate(from[2],to[2]));
  const high=interpolate(+(current.name==='day'),+(next?.name==='day'));
  ctx.globalAlpha=strength*(sky==='storm' ? .56 : .97);
  // Trace the disc around the same silhouette used by the procedural renderer.
  for(let j=-r;j<=r;j++){
    const y=cy+j,span=Math.floor(Math.sqrt(r*r-j*j));
    if(mosaic&&y%3!==0)continue;
    const warmth=(j+r)/(2*r)*(1-.86*high);
    ctx.fillStyle=tone==='Silver'?'#fbfbfc':tone==='Violet'?'#d9ffeb':
      'rgb(255,'+Math.round(255-32*warmth)+','+Math.round(234-109*warmth)+')';
    const size=mosaic?2:1;
    for(let x=cx-span;x<=cx+span;x++){
      if(occlusion[y*W+x]||(mosaic&&x%3!==0))continue;
      ctx.fillRect(x,y,size,size);
    }
  }
  ctx.globalAlpha=1;
}
// Wrap a quantised bank of cloud across the harbour. It moves slowly with the wind.
function cloudLayer(){
  const layer=document.createElement('canvas');
  layer.width=200;layer.height=44;
  const c=layer.getContext('2d');
  c.fillStyle='#c7e5ff';
  for(let x=0;x<200;x++){
    const a=x*Math.PI/100, h=21+4*Math.cos(a*4)+2*Math.sin(a*9);
    for(let y=0;y<44;y++){
      const fog=Math.max(0,1-Math.abs(y-h)/(14+4*Math.cos(a*5)));
      c.globalAlpha=Math.floor(fog*fog*(8+2*Math.sin(a*12+y*.5)))/10;
      c.fillRect(x,y,1,1);
    }
  }
  return layer;
}
let clouds, drift=0;
function drawClouds(dt){
  if(!clouds)clouds=cloudLayer();
  if(!reduced.matches)drift=(drift+W-wind*dt*.21)%W;
  const x=Math.round(drift), y=sky==='storm'?-60:121;
  ctx.globalAlpha=sky==='storm' ? .15 : .48;
  ctx.drawImage(clouds,x,y,W,176);
  ctx.drawImage(clouds,x-W,y,W,176);
  ctx.globalAlpha=1;
}
function point(i,init) {
  let layer=.33+Math.random()**2;
  return {x:Math.random()*940-70,y:init?Math.random()*H:-Math.random()*13,z:layer,v:(145+Math.random()*65)*layer,l:Math.round(2.5*layer+Math.random()*4),end:264+Math.random()*82}
}
function draw(dt){
  time+=dt;
  ctx.imageSmoothingEnabled=false;ctx.drawImage(current.layer,0,0);
  if(next){ctx.globalAlpha=blend;ctx.drawImage(next.layer,0,0);ctx.globalAlpha=1}
  drawSun();
  if(sky!=='rain')drawClouds(dt);
  const cool=tone==='Violet'?'205,170,255':tone==='Silver'?'224,235,242':
    shades[current.name].map((c,i)=>Math.round(interpolate(c,shades[next?.name||current.name][i]))).join(',');
  // An alternating series of glints moves across the water.
  if(!mosaic)for(let i=0;i<(standalone?450:260);i++){
    let x=standalone?i*717%800:(i*717%461)+334,y=(i*47%73)+264;
    const k=((y-264)*W+x)*4+1;
    const green=current.water[k];
    if((next?interpolate(green,next.water[k]):green)<46)continue;
    ctx.fillStyle='rgba('+cool+','+(.105+Math.sin(time*2.1+i*6.4)*.102)+')';
    ctx.fillRect(x+Math.round(1.6*Math.sin(time*1.3+i)),y,2+(i%7),1);
  }
  for(let i=0;i<14;i++){
    let x=365+i*31,y=35+i*37%175, v=Math.max(0,Math.sin(time*1.95+i*5.1))**8;
    if(v>.02){ctx.fillStyle='rgba('+cool+','+v*.8+')';ctx.fillRect(x,y,1,1)}
  }
  const n=Math.round(density*(reduced.matches?4:12));
  if(drops.length>n)drops.length=n;
  for(let i=0;i<n;i++){
    if(!drops[i])drops[i]=point(i,true);
    const p=drops[i];let wx=-wind*.004,dx=0;
    if(mouse){let r=p.x-mouse.x,h=p.y-mouse.y;
      if(Math.abs(h)<36 && Math.abs(r)<48)dx=(r<0?-1:1)*Math.max(0,1-Math.hypot(r,h)/46)*2.7;
    }
    p.y+=p.v*dt;p.x+=p.v*dt*(wx+dx);
    if(p.y>=p.end) {
      if((standalone||p.x>310)&&splash.length<38&&Math.random()<.19)splash.push([Math.floor(p.x),Math.floor(p.y),0]);
      drops[i]=point(i,false); continue
    }
    ctx.fillStyle='rgba('+cool+','+Math.min(.61,(.12+p.z*.22)*(!standalone && p.x<300 ? .39 : 1))+')';
    let x=Math.round(p.x), y=Math.round(p.y);
    if(mosaic){ctx.fillRect(x-x%3,y-y%3,2,2);ctx.fillRect(x-x%3,y-y%3-6,1,1)}
    else for(let k=0;k<p.l;k++)ctx.fillRect(x-Math.round(k*(wx+dx*.3)),y-k,1,1)
  }
  for(let i=splash.length-1;i>=0;i--){
    let s=splash[i];s[2]+=dt*3;
    if(s[2]>1){splash.splice(i,1);continue}
    let rad=Math.round(s[2]*6);
    ctx.fillStyle='rgba('+cool+','+(.65*(1-s[2]))+')';
    ctx.fillRect(s[0]-rad,s[1],2,1);ctx.fillRect(s[0]+rad,s[1],2,1)
  }
}
function tick(t){
  if(paused||document.hidden||!visible){raf=0;return}
  raf=requestAnimationFrame(tick);
  if(t-lastDraw<(reduced.matches?64:32))return;
  const dt=Math.max(0,t-lastDraw)/1000;
  lastDraw=t;
  if(mode==='cycle'){
    elapsed=(elapsed+dt)%164;
    syncLight();
  }
  draw(Math.min(.08,dt)*(reduced.matches ? .4 : 1));
}
function start(){
  if(paused||!visible||document.hidden){
    if(raf)cancelAnimationFrame(raf);
    raf=0;
  }else if(!raf){
    lastDraw=performance.now();raf=requestAnimationFrame(tick);
  }
}
function sync(){
  by('pause').setAttribute('aria-pressed',String(paused));
  updateLabels();
  document.documentElement.classList.toggle('paused',paused);
  start();
}
by('pause').onclick=()=>{paused=!paused;if(!paused&&mode==='auto'){syncClock();syncLight()}sync()};
reduced.addEventListener('change',()=>draw(0));
function audioLevel(){if(ac)volume.gain.setTargetAtTime(sounding&&!document.hidden&&visible?density*.0027:0,ac.currentTime,.17)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncClock();audioLevel();start()});
new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;audioLevel();start()}).observe(view);
view.addEventListener('pointermove',e=>{
  const b=view.getBoundingClientRect(),style=getComputedStyle(view);
  const [left,top]=style.objectPosition.split(' ').map(v=>parseFloat(v)/100);
  const fit=style.objectFit==='contain'?Math.min:Math.max;
  const scale=fit(b.width/W,b.height/H);
  mouse={x:(e.clientX-b.x-(b.width-W*scale)*left)/scale,
         y:(e.clientY-b.y-(b.height-H*scale)*top)/scale};
});
view.addEventListener('pointerleave',()=>mouse=null);
by('sound').onclick=async()=>{
  try{
    if(!ac){
      ac=new (window.AudioContext||window.webkitAudioContext)();
      let buf=ac.createBuffer(2,ac.sampleRate*4,ac.sampleRate);
      for(let j=0;j<2;j++){let data=buf.getChannelData(j),low=0;
        for(let i=0;i<data.length;i++){
          let s=Math.random()*2-1;low=low*.991+s*.009;
          data[i]=s*.6+low*2.5
        }
      }
      noise=ac.createBufferSource();noise.buffer=buf;noise.loop=true;
      filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=3100;
      volume=ac.createGain();volume.gain.value=0;noise.connect(filter).connect(volume).connect(ac.destination);noise.start()
    }
    await ac.resume();sounding=!sounding;audioLevel();
    by('sound').setAttribute('aria-pressed',String(sounding));
  }catch{by('sound').disabled=true;updateLabels()}
};
for(let id of ['density','wind']){
  const slider=by(id);if(!slider)continue;
  slider.oninput=()=>{let v=Number(slider.value);by(id+'Value').textContent=v;
    if(id==='density'){density=v;audioLevel()}else wind=v;draw(0)};
}
document.querySelectorAll('[data-tone]').forEach(el=>el.onclick=()=>{
  tone=el.dataset.tone;
  document.querySelectorAll('[data-tone]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===el)));
  invalidate();
});
if(by('dot')){
  by('dot').onclick=()=>{mosaic=!mosaic;by('dot').setAttribute('aria-pressed',String(mosaic));invalidate()};
  by('save').onclick=()=>{
    const poster=document.createElement('canvas');poster.width=W*3;poster.height=H*3;
    const c=poster.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(view,0,0,W*3,H*3);
    const dialog=by('export'),link=by('download');
    poster.toBlob(blob=>{
      if(!blob)return;
      link.href=URL.createObjectURL(blob);
      link.download='harbour-'+tone.toLowerCase()+'.png';
      by('snapshot').src=link.href;
      const resume=!paused;
      paused=true;sync();
      dialog.onclose=()=>{
        URL.revokeObjectURL(link.href);
        if(resume){paused=false;sync()}
      };
      dialog.showModal();
    },'image/png');
  };
  if(location.hash!=="#smooth"){mosaic=true;by('dot').setAttribute('aria-pressed','true')}
}
function standaloneLabels(){
  const cinema=document.body.classList.contains('cinema');
  by('expand').textContent=cinema?tr('Exit cinema','退出影院'):tr('Cinema view','影院模式');
  by('explain').textContent=mode==='cycle'?
    tr('Each night lasts a minute before dawn.','每次夜幕降臨，一分鐘後便迎來晨曦。'):
    mode==='auto'?tr('Lighting follows Hong Kong time.','光線跟隨香港時間。'):'';
}
function setupLanguage(){
  const lang=by('lang');
  const words=document.querySelectorAll('[data-zh]');
  const labels=document.querySelectorAll('[data-zh-label]');
  words.forEach(el=>el.dataset.en=el.textContent);
  labels.forEach(el=>el.dataset.enLabel=el.getAttribute('aria-label'));
  function setLanguage(zh){
    document.documentElement.lang=zh?'zh-Hant':'en';
    document.title=tr('Harbour Rain · NC-s','維港風雨 · NC-s');
    words.forEach(el=>el.textContent=tr(el.dataset.en,el.dataset.zh));
    labels.forEach(el=>el.setAttribute('aria-label',tr(el.dataset.enLabel,el.dataset.zhLabel)));
    by('snapshot').alt=tr('Your still from Harbour Rain','維港風雨快照');
    lang.textContent=tr('繁中','EN');
    lang.lang=tr('zh-Hant','en');
    lang.setAttribute('aria-label',tr('切換到繁體中文','Switch to English'));
    syncClock();standaloneLabels();updateLabels();
  }
  lang.onclick=()=>{
    const zh=document.documentElement.lang==='en';
    setLanguage(zh);
    try{localStorage.setItem('language',zh?'zh':'en')}catch{}
  };
  let zh=false;
  try{zh=localStorage.getItem('language')==='zh'}catch{}
  setLanguage(zh);
  const expand=by('expand');
  expand.onclick=()=>{
    const active=document.body.classList.toggle('cinema');
    standaloneLabels();
    expand.setAttribute('aria-pressed',String(active));
    document.querySelectorAll('header,.bar,.settings').forEach(section=>section.inert=active);
    expand.focus({preventScroll:true});
  };
  addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('cinema'))expand.click()});
}

if(standalone)setupLanguage();
if(standalone)by('light').onchange=()=>{
  mode=by('light').value;
  if(mode==='cycle')elapsed=0;
  syncClock();syncLight();standaloneLabels();updateLabels();draw(0);
};
if(by('sky'))by('sky').onchange=()=>{
  sky=by('sky').value;
  [density,wind]=presets[sky];
  by('density').value=by('densityValue').textContent=density;
  by('wind').value=by('windValue').textContent=wind;
  audioLevel();invalidate();
};
new MutationObserver(updateLabels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
syncClock();syncLight();draw(0);sync();
if(standalone)setInterval(()=>{
  if(document.hidden)return;
  syncClock();
  if(mode==='auto'&&phase!==local&&!paused){syncLight();draw(0)}
},1000);
})();
