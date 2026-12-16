import {$,language,t,playLabel,png,download,updateRange} from './studio-tools.js'

let canvas=$('field'), renderer
const stage=$('stage'), controls=[...document.querySelectorAll('#params input')]
const modes=[...$('modes').children]
const palettes=[
  ['Opaline','蛋白石','#0c0a20','#4c43c3','#c5a0ff','#ffb297'],
  ['Aurora','極光','#021526','#056abd','#52e9c5','#daff9c'],
  ['Cinder','餘燼','#220d17','#b31a46','#fa7840','#ffdd98'],
  ['Glacier','冰川','#041127','#144ed1','#7ecbff','#d7edff'],
  ['Silver','銀霧','#0a0b0d','#535760','#b3b6bb','#f3f4f2']
]
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
const colours=palettes.map(p=>p.slice(2).map(rgb))
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let playing=!reduce.matches, film=true, mode=0, palette=0, seconds=0, phase=0
let target=[0,0],point=[0,0],last=0,fr=0
const vertex=`
attribute vec2 pos;
void main(){gl_Position=vec4(pos,0.,1.);}`
const fragment=`
precision highp float;
uniform vec2 size,point;
uniform vec3 ink,a,b,c;
uniform float time,scale,glow,grain;
uniform int mode;
uniform float uContrast, uTint, uPulse;

// Try rgb.bgr or vary the pulse frequency here.
vec3 mixColour(vec3 rgb){
  vec3 tinted = mix(rgb, rgb.gbr, uTint);
  return ((tinted - .5) * uContrast + .5)
    * (1. - uPulse * (.5 + .5 * sin(time * 3.)));
}

float hash(vec2 p){
 vec3 q=fract(p.xyx*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
mat2 rot(float x){return mat2(cos(x),sin(x),-sin(x),cos(x));}
float fbm(vec2 p){
 float f=0.,m=.5;
 for(int i=0;i<5;i++){f+=m*noise(p);p=rot(.63)*p*2.06+1.;m*=.51;}
 return f;
}
vec3 silk(vec2 p,float t){
 p=rot(-.52)*p;
 vec2 q=p;
 for(int i=1;i<=5;i++){
  float f=float(i);
  q+=.42/f*vec2(sin(q.y*f*2.65+t+f),cos(q.x*f*2.2-t*.68+.23*f));
 }
 float d=q.y+.19*sin(3.*q.x+t)+.09*sin(6.*p.x-1.3*t)+.25;
 float bands=3.15*d;
 float k=sin(bands);
 float e=exp(-abs(d)*1.22);
 float f=.5+.5*cos(2.45*q.x+2.*q.y-t);
 float silk=pow(.5+.5*k,3.);
 float rim=exp(-6.*abs(cos(bands+.19)))*(.55+.45*sin(4.3*q.x+1.+t));
 vec3 satin=mix(a,b,f);
 vec3 col=a*(.16+.17*k)+satin*silk*.86;
 col+=mix(b,c,.5+.5*sin(bands*.63+2.*p.x))*rim*1.51;
 col+=mix(c,b,f)*.92*exp(-3.3*abs(d+.02));
 col+=b*.18*exp(-.57*abs(d))*pow(.5+.5*cos(bands*12.),9.);
 return col*(e*.79+.26);
}
vec3 caustics(vec2 p,float t){
 vec3 col=vec3(0);
 p=rot(.12*t)*p;
 for(int j=0;j<3;j++){
   float i=float(j);
   vec2 q=p;
   for(int l=1;l<=5;l++){
     float f=float(l);
     q+=.59/f*sin(q.yx*f*1.9+vec2(1.3,-1.)*t+.036*i+vec2(2.,3.));
   }
   float line=abs(length(q)-.78-.068*sin(t));
   vec3 tint=j==0?a:(j==1?b:c);
   col+=tint*(.026/(.037+line)+.06*exp(-3.*line));
 }
 return col;
}
vec3 particles(vec2 p,float t){
 vec3 col=vec3(0);
 for(int j=1;j<=6;j++){
   float f=float(j);
   vec2 q=p;
   float wave=.38*sin(2.6*q.x+t+.57*f)+.27*cos(1.7*q.x-.5*t+f*.4);
   q.y-=wave-.12;
   float cloud=.15+.85*exp(-abs(q.y)*2.5);
   q.x+=.1*t*f+.3*sin(2.*q.y);
   q*=42.-4.*f;
   float z=hash(floor(q)+f);
   vec2 delta=fract(q)-.5+.29*sin(vec2(31.,14.)*z+t);
   float r=length(delta)*(.7+z);
   col+=mix(a,mix(b,c,z),cloud)*cloud*(.6+.4*cos(z*51.+t))*(
    .016/(r+.07)+1.6*exp(-r*r*155.)*smoothstep(.3,.73,z));
 }
 return col;
}
vec3 topo(vec2 p,float t){
 p*=1.48;
 float h=fbm(p+vec2(fbm(p+t*.18),fbm(p*.7-t*.25))*1.73+t*.16);
 float stepCount=20.;
 float line=abs(fract(h*stepCount)-.5);
 float relief=smoothstep(.25,.8,h);
 return mix(a*.57,b,relief)*(.21+.6*relief)+mix(c,b,relief)*exp(-18.*line)*(.5+relief);
}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*size)/min(size.x,size.y)*2.;
 vec2 q=uv/scale;
 vec2 delta=uv-point*size/min(size.x,size.y);
 q+=.31*point;
 q+=vec2(-delta.y,delta.x)*exp(-dot(delta,delta)*1.7)*min(length(point)*3.,1.);
 float t=time*.65;
 vec3 light;
 if(mode==0)light=silk(q,t);
 else if(mode==1)light=caustics(q,t);
 else if(mode==2)light=particles(q,t);
 else light=topo(q,t);
 vec3 rgb=ink+light*glow;
 rgb*=1.-.18*smoothstep(.4,2.,length(uv));
 rgb+=(hash(gl_FragCoord.xy)-.5)*.075*grain;
 gl_FragColor=vec4(mixColour(rgb),1.);
}`
const tuning = [...document.querySelectorAll('#tuning input')]
const source = $('source')
source.value = fragment.trim()
let compileSource, liveTimer, lastGood = source.value, fpsStart=0, frames=0
function webGL(){
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'})
  if(!gl)throw Error('No WebGL')
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  let active, U={}
  // Construct the next program in isolation. A bad edit never blanks the last valid scene.
  compileSource=code=>{
    const program=gl.createProgram()
    function shader(type,src) {
      const handle=gl.createShader(type)
      try {
        gl.shaderSource(handle,src)
        gl.compileShader(handle)
        if(!gl.getShaderParameter(handle,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(handle))
        gl.attachShader(program,handle)
      } finally {gl.deleteShader(handle)}
    }
    try {
      shader(gl.VERTEX_SHADER,vertex)
      shader(gl.FRAGMENT_SHADER,code)
      gl.bindAttribLocation(program,0,'pos')
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
      const expected={size:gl.FLOAT_VEC2,point:gl.FLOAT_VEC2,mode:gl.INT,ink:gl.FLOAT_VEC3,a:gl.FLOAT_VEC3,b:gl.FLOAT_VEC3,c:gl.FLOAT_VEC3}
      for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
        const u=gl.getActiveUniform(program,i)
        if((expected[u.name]||gl.FLOAT)!==u.type && ('size point time scale glow grain mode ink a b c uContrast uTint uPulse'.split(' ').includes(u.name)))
          throw Error(t('Unexpected uniform type for ','參數類型不符 ')+u.name)
      }
    } catch(error) {gl.deleteProgram(program);throw error}
    gl.useProgram(program)
    if(active)gl.deleteProgram(active)
    active=program
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
    for(const key of 'size point time scale glow grain mode ink a b c uContrast uTint uPulse'.split(' '))U[key]=gl.getUniformLocation(active,key)
    lastGood=code
  }
  compileSource(lastGood)
  $('engine').textContent='WebGL'
  canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();fallback();resize();describeEditor()},{once:true})
  return ()=>{
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.uniform2f(U.size,canvas.width,canvas.height)
    gl.uniform2fv(U.point,point)
    gl.uniform1f(U.time,phase)
    gl.uniform1f(U.scale,+$('scale').value/100)
    gl.uniform1f(U.glow,+$('glow').value/100)
    gl.uniform1f(U.grain,+film)
    gl.uniform1i(U.mode,mode)
    for(const item of tuning) gl.uniform1f(U[item.id],+item.value)
    ;['ink','a','b','c'].forEach((key,i)=>gl.uniform3fv(U[key],colours[palette][i]))
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
}

// Lightweight Canvas rendering also works when browsers turn off WebGL.
function fallback(){
  compileSource=null
  const replacement=canvas.cloneNode()
  canvas.replaceWith(replacement)
  canvas=replacement
  bindPointer()
  $('engine').textContent='Canvas'
  const ctx=canvas.getContext('2d',{alpha:false})
  const dust=document.createElement('canvas')
  dust.width=dust.height=164
  const grain=dust.getContext('2d'),img=grain.createImageData(164,164)
  for(let i=0;i<img.data.length;i+=4){
    img.data[i]=img.data[i+1]=img.data[i+2]=Math.random()<.5?0:255
    img.data[i+3]=Math.random()*20
  }
  grain.putImageData(img,0,0)
  const texture=ctx.createPattern(dust,'repeat')
  const rand=Array.from({length:3200},()=>[Math.random(),Math.random(),Math.random()])
  renderer=()=>{
    const {width:w,height:h}=canvas, [,,bg,a,b,c]=palettes[palette]
    const z=+$('scale').value/100,g=+$('glow').value/100,t=phase*.65
    ctx.fillStyle=bg
    ctx.fillRect(0,0,w,h)
    ctx.save()
    ctx.translate(w*(.5+.12*point[0]),h*(.5-.22*point[1]))
    ctx.scale(z,z)
    ctx.globalCompositeOperation='lighter'
    if(mode===2){
      for(const [x,y,r] of rand){
        const dx=((x+.03*t)%1-.5)*2.8
        ctx.globalAlpha=Math.min(1,g*(.2+r*.72))
        ctx.fillStyle=r<.55?a:r<.93?b:c
        ctx.fillRect(w*dx,h*((y-.5)*r+.25*Math.sin(5*dx+t+y)),1+2*r,1+2*r)
      }
    }else if(mode===1){
      for(let i=0;i<45;i++){
        ctx.strokeStyle=[a,b,c][i%3]
        ctx.lineWidth=1+i%10
        ctx.globalAlpha=Math.min(1,g*.08)
        ctx.beginPath()
        ctx.ellipse(0,0,.43*w,(.17+.13*Math.sin(.2*i+t))*h,t*.27+.09*i,0,2*Math.PI)
        ctx.stroke()
      }
    }else{
      ctx.rotate(-.35)
      const n=mode===3?80:145
      for(let i=0;i<n;i++){
        const k=i/n-.5
        ctx.strokeStyle=i<n*.35?a:i<n*.65?b:c
        ctx.globalAlpha=Math.min(1,g*(mode===3?.64:.042+.12*Math.pow(.5+.5*Math.cos(k*33),6)))
        ctx.lineWidth=mode===3?1.5:h*.025
        ctx.beginPath()
        for(let x=-2;x<2;x+=.014){
          let y=k*(mode===3?3:1.15)+.25*Math.sin(6*x+t+k*6)+.08*Math.cos(9*x-k*5-t)
          if(mode===3)y+=Math.sin(15*x+t+k*12)*.048
          ctx.lineTo(x*w,y*h)
        }
        ctx.stroke()
      }
    }
    ctx.restore()
    if(film){ctx.fillStyle=texture;ctx.fillRect(0,0,w,h)}
  }
}
function resize(){
  const w=stage.clientWidth,h=stage.clientHeight
  const d=Math.min(devicePixelRatio,1.8,Math.sqrt(1850000/(w*h)))
  canvas.width=Math.round(w*d)
  canvas.height=Math.round(h*d)
  $('size').textContent=canvas.width+'×'+canvas.height
  paint()
}
const mini = $('mini').getContext('2d')
let previewTick=-100
function paint(force=false){
  renderer()
  const now=performance.now()
  if($('editor').open && (force || !playing || now-previewTick>80)){
    previewTick=now
    const ratio=mini.canvas.width/mini.canvas.height
    const w=Math.min(canvas.width,canvas.height*ratio),h=w/ratio
    mini.drawImage(canvas,(canvas.width-w)/2,(canvas.height-h)/2,w,h,0,0,mini.canvas.width,mini.canvas.height)
  }
  const n=Math.floor(seconds*10)
  $('time').textContent=[Math.floor(n/600),Math.floor(n/10)%60].map(x=>String(x).padStart(2,'0')).join(':')+'.'+n%10
}
function frame(now){
  if(!playing||document.hidden)return
  if(!last||now-last>=1000/36){
    const dt=last?Math.min(.09,(now-last)/1000):0
    last=now
    seconds+=dt
    phase+=dt*(+$('flow').value/100)
    point=point.map((v,i)=>v+(target[i]-v)*.16)
    paint()
    if(!fpsStart) fpsStart=now
    else if(++frames && now-fpsStart>=800){
      $('fps').textContent=Math.round(frames*1000/(now-fpsStart))+' FPS'
      frames=0
      fpsStart=now
    }
  }
  fr=requestAnimationFrame(frame)
}
function run(){
  cancelAnimationFrame(fr)
  last=fpsStart=frames=0
  $('fps').textContent=playing?'— FPS':'0 FPS'
  playLabel($('play'),playing)
  $('led').classList.toggle('paused',!playing)
  if(playing&&!document.hidden)fr=requestAnimationFrame(frame)
}
function bindPointer(){
  function move(ev){
    const rect=canvas.getBoundingClientRect()
    change([2*(ev.clientX-rect.left)/rect.width-1,1-2*(ev.clientY-rect.top)/rect.height])
  }
  function change(next){
    target=next.map(x=>Math.max(-1,Math.min(1,x)))
    if(!playing){point=target.slice();paint()}
  }
  canvas.onpointerdown=ev=>{canvas.setPointerCapture(ev.pointerId);move(ev)}
  canvas.onpointermove=ev=>{if(canvas.hasPointerCapture(ev.pointerId))move(ev)}
  canvas.onkeydown=ev=>{
    const delta={ArrowUp:[0,.09],ArrowDown:[0,-.09],ArrowLeft:[-.09,0],ArrowRight:[.09,0]}[ev.key]
    if(delta){ev.preventDefault();change(target.map((x,i)=>x+delta[i]))}
  }
}
function select(){
  modes.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(mode===i)))
  ;[...$('colours').children].forEach((btn,i)=>btn.setAttribute('aria-pressed',String(palette===i)))
  $('preset').textContent=t(...palettes[palette])
  $('grain').setAttribute('aria-checked',String(film))
  for(const el of controls){
    updateRange(el)
    el.previousElementSibling.querySelector('output').textContent=el.id==='glow'?el.value+'%':(+el.value/100).toFixed(2)+'×'
  }
  paint()
}
modes.forEach((button,i)=>button.onclick=()=>{mode=i;select()})
palettes.forEach(([en,zh,base,a,b,c],i)=>{
  const button=document.createElement('button')
  button.dataset.label=en+'|'+zh
  button.style.background='linear-gradient(120deg,'+[base,a,b,c].join(',')+')'
  button.onclick=()=>{palette=i;select()}
  $('colours').append(button)
})
for(const el of controls)el.oninput=select
$('grain').onclick=()=>{film=!film;select()}
$('reset').onclick=()=>{
  mode=palette=phase=seconds=0
  point=[0,0];target=[0,0];film=true
  for(const el of controls.concat(tuning))el.value=el.defaultValue
  updateTuning()
  select()
}
$('play').onclick=()=>{playing=!playing;run()}
$('save').onclick=async()=>{
  try{
    paint()
    download(await png(canvas),'harbour-'+palettes[palette][0].toLowerCase()+'.png')
    $('status').textContent=t('Saved a still frame.','已儲存靜態畫面。')
  }catch{$('status').textContent=t('Unable to export. Please retry.','未能匯出，請重試。')}
}
function fullscreenLabel(){
  const expanded=!!document.fullscreenElement||stage.classList.contains('expanded')
  $('expand').title=expanded?t('Exit full screen','退出全螢幕'):t('Full screen','全螢幕')
  $('expand').setAttribute('aria-label',$('expand').title)
}
$('expand').onclick=async()=>{
  if(stage.classList.contains('expanded'))stage.classList.remove('expanded')
  else if(document.fullscreenElement)await document.exitFullscreen()
  else try{await stage.requestFullscreen()}catch{stage.classList.add('expanded')}
  fullscreenLabel()
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){stage.classList.remove('expanded');fullscreenLabel()}})
document.addEventListener('fullscreenchange',fullscreenLabel)
document.addEventListener('visibilitychange',run)
reduce.addEventListener('change',()=>{if(reduce.matches){playing=false;run()}})
function describeEditor(){
  const available=!!compileSource
  $('apply').disabled=$('live').disabled=$('tuning').disabled=!available
  const error=!!$('compile').textContent
  $('shader-state').classList.toggle('fail',error)
  $('shader-state').textContent=!available?t('Canvas preview','畫布預覽'):error?t('Check code','檢查程式碼'):source.value===lastGood?t('Compiled','已編譯'):t('Edited','已修改')
  if(!available)$('compile').textContent=t('GLSL needs WebGL. You can still edit and save the source.','執行 GLSL 需要 WebGL，仍可編輯和儲存原始碼。')
}
function apply(){
  clearTimeout(liveTimer)
  if(!compileSource)return
  try{
    compileSource(source.value)
    $('compile').textContent=''
    paint()
  }catch(e){$('compile').textContent=String(e.message).replaceAll(String.fromCharCode(0),'').slice(0,1500)}
  describeEditor()
}
function updateTuning(){
  for(const el of tuning){
    updateRange(el)
    el.previousElementSibling.querySelector('output').textContent=Number(el.value).toFixed(2)
  }
  paint()
}
for(const el of tuning)el.oninput=updateTuning
$('apply').onclick=apply
$('restore').onclick=()=>{source.value=fragment.trim();source.scrollTop=0;apply()}
$('download-glsl').onclick=()=>download(new Blob([source.value],{type:'text/plain'}),'harbour.frag')
$('live').onchange=()=>{clearTimeout(liveTimer);if($('live').checked)apply()}
source.oninput=()=>{
  clearTimeout(liveTimer)
  describeEditor()
  if($('live').checked)liveTimer=setTimeout(apply,450)
}
source.onkeydown=e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();apply()}}
$('editor').ontoggle=()=>{if($('editor').open)paint(true)}
if(location.hash==='#editor')$('editor').open=true
try{renderer=webGL();bindPointer()}catch{fallback()}
language(()=>{select();fullscreenLabel();run();describeEditor();updateTuning();$('status').textContent=''})
new ResizeObserver(resize).observe(stage)
resize()
