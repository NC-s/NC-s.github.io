const by=id=>document.getElementById(id);
(() => {
// Pixel rainfall in scene coordinates. Rebuild the skyline only when the lighting changes.
const view=document.querySelector('#weather'), base=document.createElement('canvas');
const standalone=!!document.querySelector('#dot');

const ctx=view.getContext('2d',{alpha:false});
const W=view.width=800, H=view.height=340;
let drops=[], splash=[], time=0, mouse=null, density=53, wind=22;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let paused=false, lastDraw=0, visible=true, raf;
let tone='Lagoon', mosaic=false;
let noise, volume, ac, filter, sounding=false;
const shape=document.createElement('canvas'), sc=shape.getContext('2d');
shape.width=W;shape.height=H;
let mask, phase, sky='rain';
const presets={mist:[14,-12], rain:[53,22], storm:[91,68]};
const clock=new Intl.DateTimeFormat('en-GB',{
  timeZone:'Asia/Hong_Kong',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});
function syncLight(){
  const now=clock.format(new Date()), hour=Number(now.slice(0,2));
  const local=hour<5?'night':hour<8?'dawn':hour<17?'day':hour<19?'dusk':'night';
  const choice=by('light')?.value || 'auto';
  if(by('hkTime'))by('hkTime').textContent=now+' HKT';
  if(by('auto'))by('auto').textContent='Auto · '+local[0].toUpperCase()+local.slice(1);
  const next=choice==='auto'?local:choice;
  if(phase===next)return;
  phase=next;
  drawHarbour(base,17,!standalone,phase);
  renderBackdrop();draw(0);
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
function renderBackdrop(){
  sc.filter=tone==='Violet'?'hue-rotate(67deg) saturate(1.35)':tone==='Silver'?'saturate(.08) contrast(1.14)':'none';
  sc.drawImage(base,0,0);sc.filter='none';
  if(sky==='storm'){
    sc.fillStyle=phase==='night'?'#06082740':'#0a123c66';
    sc.fillRect(0,0,W,H);
  }
  view.setAttribute('aria-label','Victoria Harbour, Hong Kong · '+phase+' · '+sky);
  if(mosaic) {
    const gain=phase==='night'?1.6:phase==='day'?1.1:1.25;
    const pic=sc.getImageData(0,0,W,H).data;
    sc.fillStyle='#020910';sc.fillRect(0,0,W,H);
    for(let y=0;y<H;y+=3)for(let x=0;x<W;x+=3){
      let k=(y*W+x)*4;
      sc.fillStyle='rgb('+pic[k]*gain+','+pic[k+1]*gain+','+pic[k+2]*gain+')';
      sc.fillRect(x,y,2,2)
    }
  }
  mask=sc.getImageData(0,0,W,H).data;
}
function point(i,init) {
  let layer=.33+Math.random()**2;
  return {x:Math.random()*940-70,y:init?Math.random()*H:-Math.random()*13,z:layer,v:(145+Math.random()*65)*layer,l:Math.round(2.5*layer+Math.random()*4),end:264+Math.random()*82}
}
function draw(dt){
  time+=dt;
  ctx.imageSmoothingEnabled=false;ctx.drawImage(shape,0,0);
  if(sky!=='rain')drawClouds(dt);
  const cool=tone==='Violet'?'205,170,255':tone==='Silver'?'224,235,242':
    phase==='night'?'139,248,244':phase==='day'?'206,249,255':'255,220,204';
  // An alternating series of glints moves across the water.
  if(!mosaic)for(let i=0;i<(standalone?450:260);i++){
    let x=standalone?i*717%800:(i*717%461)+334,y=(i*47%73)+264;
    if(mask[(y*W+x)*4+1]<46)continue;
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
  if(t-lastDraw<32)return;
  draw(Math.min(.055,(t-lastDraw)/1000)*(reduced.matches ? .4 : 1));lastDraw=t;
}
function start(){if(!raf&&!paused&&visible&&!document.hidden){lastDraw=performance.now();raf=requestAnimationFrame(tick)}}
function sync(){
  by('pause').setAttribute('aria-pressed',String(paused));
  by('pause').title=by('pause').ariaLabel=paused?'Play rain':'Pause rain';
  document.documentElement.classList.toggle('paused',paused);
  start();
}
by('pause').onclick=()=>{paused=!paused;sync()};
reduced.addEventListener('change',()=>draw(0));
function audioLevel(){if(ac)volume.gain.setTargetAtTime(sounding&&!document.hidden&&visible?density*.0027:0,ac.currentTime,.17)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncLight();audioLevel();start()});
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
  }catch{by('sound').title='Audio unavailable';by('sound').disabled=true}
};
for(let id of ['density','wind']){
  const slider=by(id);if(!slider)continue;
  slider.oninput=()=>{let v=Number(slider.value);by(id+'Value').textContent=v;
    if(id==='density'){density=v;audioLevel()}else wind=v;draw(0)};
}
document.querySelectorAll('[data-tone]').forEach(el=>el.onclick=()=>{
  tone=el.dataset.tone;
  document.querySelectorAll('[data-tone]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===el)));
  renderBackdrop();draw(0);
});
if(by('dot')){
  by('dot').onclick=()=>{mosaic=!mosaic;by('dot').setAttribute('aria-pressed',String(mosaic));renderBackdrop();draw(0)};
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
if(by('light'))by('light').onchange=syncLight;
if(by('sky'))by('sky').onchange=()=>{
  sky=by('sky').value;
  [density,wind]=presets[sky];
  by('density').value=by('densityValue').textContent=density;
  by('wind').value=by('windValue').textContent=wind;
  audioLevel();renderBackdrop();draw(0);
};
syncLight();sync();
setInterval(()=>{if(!document.hidden)syncLight()},15000);
})();
