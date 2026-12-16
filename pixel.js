import {createEditor,EMPTY} from './pixel-editor.js'
import {encodeGIF} from './pixel-gif.js'
import {$,language,t,playLabel,png,download,updateRange} from './studio-tools.js'

const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
const hex=rgb=>'#'+rgb.map(c=>Math.round(c).toString(16).padStart(2,'0')).join('')
const unpack=colour=>[1,3,5].map(i=>parseInt(colour.slice(i,i+2),16))
const palettes=[
 '191534 403369 765397 b365a1 e67992 ff9c76 ffc78b fff2c4',
 '081c36 122e5d 204880 316da4 289baa 5bd7c6 abecbc f5f9d8',
 '142e2d 274633 447054 649460 97b56a c8d986 ebe9b2 fff9d8',
 '2d192c 55203e 882f3b ad4f2e d87d29 eab941 f5d874 fff4cf',
 '171819 383837 535652 71736d 93968f b9bbb0 dbdacf f9f8ee'
].map(row=>row.split(' ').map(c=>unpack('#'+c)))

function create(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
// Draw the source at full resolution so the comparison and quantisation use the same image.
function lighthouse(){
  const picture=create(1152,720),c=picture.getContext('2d')
  c.scale(3,3)
  let seed=531
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const rect=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h)}
  const polygon=(points,fill)=>{
    c.fillStyle=fill;c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.closePath();c.fill()
  }
  function fade(y1,y2,stops){
    const gradient=c.createLinearGradient(0,y1,0,y2)
    stops.forEach((s,i)=>gradient.addColorStop(i/(stops.length-1),s))
    return gradient
  }
  rect(0,0,384,240,fade(0,151,['#423669','#9861a1','#e87c96','#ffb078','#fff0ba']))
  for(let i=0;i<95;i++){
    const x=random()*384,y=random()*72
    rect(x,y,1,1,'#ffeec0')
    if(i%13===0){rect(x-.9,y,3,.8,'#ffeec0');rect(x,y-1,.8,3,'#ffeec0')}
  }
  const orb=c.createRadialGradient(253,117,31,253,117,92)
  orb.addColorStop(0,'#ffcf80af');orb.addColorStop(1,'#ffab7300')
  rect(156,20,194,150,orb)
  c.fillStyle='#fff4be'
  c.beginPath();c.arc(253,117,38,0,2*Math.PI);c.fill()
  for(let i=0;i<4;i++)rect(212,120+i*7,80,1+i*.75,'#ffaf75')
  function cloud(x,y,size){
    const colour=y>70?'#d47799':'#8960a1'
    for(let i=0;i<40;i++){
      const t=random()-.5,w=random()*size*.47
      const h=(1-2*Math.abs(t))*size*.105*random()
      rect(x+t*size-w/2,y-h,w,h,colour)
    }
    rect(x-.63*size,y,size*1.26,1.4,'#ffad92')
    for(let i=0;i<6;i++)rect(x+size*(random()-1),y+random()*6,random()*size*.85,.9,'#ffb585')
  }
  cloud(58,42,118);cloud(363,71,111);cloud(152,86,64);cloud(320,104,74);cloud(27,103,84)
  for(let i=0;i<5;i++){
    const x=152+i*12,y=63+Math.sin(i*1.8)*5-i*2
    polygon([[x-4,y-2],[x-1,y-1.7],[x,y],[x+2,y-2],[x+4,y-2],[x,y+1.4]],'#413364')
  }
  const ridge=(pts,col)=>{
    const poly=[]
    for(let i=1;i<pts.length;i++){
      const [x,y]=pts[i-1],[u,v]=pts[i]
      for(let j=x;j<u;j+=2)poly.push([j,y+(v-y)*(j-x)/(u-x)+random()*3])
    }
    polygon([...poly,[386,166],[-1,166]],col)
  }
  ridge([[0,106],[45,121],[100,98],[148,123],[156,119],[185,132],[210,127],[245,146],[313,125],[338,110],[359,120],[386,108]],'#bd6e9e')
  ridge([[0,123],[67,113],[102,141],[120,129],[171,147],[202,135],[221,145],[292,147],[340,127],[360,129],[386,120]],'#735397')
  ridge([[0,125],[101,153],[173,157],[220,152],[248,158],[315,148],[350,141],[386,130]],'#493669')
  rect(0,154,384,86,fade(154,240,['#e87d98','#9e5c97','#704c8d','#413469']))
  for(let i=0;i<360;i++){
    const y=154+random()*87,x=random()*384
    rect(x,y,random()*24,random()*1.3,y<184?'#f99499':'#96609d')
  }
  for(let i=0;i<115;i++){
    const distance=random()**1.3*84
    const w=(.12+random())*(42-distance*.34)
    const x=253+(random()-.5)*(22+distance*.63)-w/2
    rect(x,154+distance,w,1+random()*1.8,distance<29&&random()<.7?'#ffefa9':distance>62?'#ea8091':'#ffb37c')
  }
  // Breakwater, lighthouse, keeper's hut and silhouetted coastal pines.
  const black='#191633',blue='#433670',plum='#765398',pink='#ef8b94',light='#ffdda8'
  const pine=(x,y,h)=>{
    rect(x-1,y-h,2,h,black)
    for(let i=0;i<7;i++){
      const s=(i+2)*h*.023,j=y-h+i*h*.118
      polygon([[x,j-3],[x+s,j+h*.27],[x,j+h*.21],[x-s,j+h*.27]],black)
    }
  }
  for(let i=0;i<29;i++)pine(random()*62,142+random()*19,25+random()*56)
  polygon([[-2,127],[52,143],[80,136],[128,142],[138,152],[152,155],[168,172],[180,172],[206,187],[90,197],[0,240]],black)
  polygon([[0,147],[20,150],[50,166],[76,150],[109,144],[139,157],[128,167],[123,180],[83,180],[82,198],[0,234]],blue)
  polygon([[66,167],[111,145],[132,151],[107,155],[89,177],[88,160]],plum)
  polygon([[104,184],[144,156],[168,174],[135,178],[138,169]],blue)
  polygon([[130,143],[148,150],[155,159],[129,151],[111,151]],pink)
  polygon([[75,141],[83,67],[103,67],[111,142]],black)
  polygon([[91,139],[92,72],[101,72],[108,140]],plum)
  polygon([[98,140],[97,72],[101,72],[108,140]],light)
  polygon([[82,88],[103,84],[105,99],[80,104]],blue)
  polygon([[95,86],[104,84],[105,99],[96,101]],pink)
  rect(78,66,30,5,black);rect(82,51,22,15,black);rect(85,54,16,10,light)
  rect(88,52,2,14,black);rect(97,52,2,14,black)
  rect(93,37,1.4,12,black)
  polygon([[79,52],[93,41],[107,52]],black)
  rect(77,60,32,1,black)
  for(let i=0;i<=8;i++)rect(77+i*4,60,1,7,black)
  for(let i=0;i<3;i++)rect(89,77+i*17,3,6,light)
  rect(103,128,31,14,black);rect(117,129,16,12,pink)
  polygon([[99,129],[110,119],[128,119],[138,129]],black)
  rect(126,131,4,6,light);rect(106,131,6,5,light)
  pine(57,145,35);pine(66,144,22)
  for(let i=0;i<20;i++){
    const x=259+random()*126,y=168+random()*80
    if(x<300&&y<200)continue
    rect(x,y,10+random()*18,random()*3,blue)
  }
  polygon([[0,189],[48,203],[81,202],[96,209],[143,219],[161,234],[191,240],[0,240]],black)
  for(let i=0;i<13;i++)pine(random()*88,224,random()*43+22)
  polygon([[384,176],[372,199],[353,207],[334,226],[281,240],[384,240]],black)
  for(let i=0;i<9;i++)pine(366+random()*19,210,random()*34+23)
  return picture
}

const canvas=$('pixels'),ctx=canvas.getContext('2d')
const sample=lighthouse(), grid=$('grid'), contrast=$('contrast')
let source=sample,filename='',colours=palettes[0],raster,w,h,indexed,dither=1,frame=0,origin=false
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,timer,request=0
let resumeAfterEdit=false
const editor=createEditor({
  redraw:()=>draw(ctx,frame,1),
  onMode(editing){
    if(editing){
      resumeAfterEdit=playing;playing=false;origin=false
    }else playing=resumeAfterEdit
    render();transport()
  }
})
const swatches=[],effects=[...$('dither').children]
const labelSource=()=>$('origin').textContent=filename||(source===sample?t('Cape at dusk','黃昏海岬'):t('New sprite','自訂精靈圖'))
function refreshLabels(){
  labelSource();editor.palette(colours)
  playLabel($('play'),playing&&!origin)
  swatches.forEach((s,i)=>{
    const label=t('Colour ','色彩 ')+(i+1)
    s.setAttribute('aria-label',label)
    s.title=label+' · '+s.value.toUpperCase()
  })
  $('dims').textContent=origin?source.width+' × '+source.height:w+' × '+h+' px'
  $('size').textContent='PNG '+w*scale(1280)+'w · GIF '+w*scale(610)+'w'
}
function sampleGrid(){
  const long=Math.max(source.width,source.height)
  w=Math.max(1,Math.round(source.width/long*grid.value))
  h=Math.max(1,Math.round(source.height/long*grid.value))
  const c=create(w,h).getContext('2d',{willReadFrequently:true})
  c.imageSmoothingQuality='high'
  c.fillStyle='#f6f5ef';c.fillRect(0,0,w,h)
  c.drawImage(source,0,0,w,h)
  raster=c.getImageData(0,0,w,h).data
}
// Median cut partitions the sampled image into eight local colours.
function extract(){
  const buckets=[[]]
  for(let i=0;i<raster.length;i+=4)buckets[0].push(i)
  while(buckets.length<8){
    const group=buckets.shift()
    let axis=0,best=-1
    for(let k=0;k<3;k++){
      let min=255,max=0
      for(const i of group){min=Math.min(min,raster[i+k]);max=Math.max(max,raster[i+k])}
      if(max-min>best){axis=k;best=max-min}
    }
    group.sort((a,b)=>raster[a+axis]-raster[b+axis])
    buckets.push(group.slice(0,group.length>>1),group.slice(group.length>>1))
  }
  const luma=([r,g,b])=>.3*r+.59*g+.11*b
  return buckets.map(g=>[0,1,2].map(k=>Math.round(g.reduce((sum,i)=>sum+raster[i+k],0)/g.length))).sort((a,b)=>luma(a)-luma(b))
}
function setPalette(){
  const list=palettes[$('palette').value]||extract()
  colours=list.map((rgb,i)=>{
    swatches[i].value=hex(rgb)
    swatches[i].style.setProperty('--slot',hex(rgb))
    return [...rgb]
  })
}
function quantize(){
  const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]
  const adj=contrast.value/100
  const errors=dither===2?new Float32Array(w*h*3):null
  indexed=new Uint8Array(w*h)
  for(let y=0,n=0;y<h;y++)for(let x=0;x<w;x++,n++){
    const bias=dither===1?(bayer[(y%4)*4+x%4]-7.5)*2.25:0
    const c=[0,1,2].map(k=>clamp((raster[n*4+k]-128)*adj+128+bias+(errors?.[n*3+k]||0),0,255))
    let best=Infinity,id=0
    for(let i=0;i<8;i++){
      const rgb=colours[i]
      const dist=.3*(rgb[0]-c[0])**2+.55*(rgb[1]-c[1])**2+.15*(rgb[2]-c[2])**2
      if(dist<best){best=dist;id=i}
    }
    indexed[n]=id
    if(errors)for(let k=0;k<3;k++){
      const e=(c[k]-colours[id][k])/16,j=n*3+k
      if(x<w-1)errors[j+3]+=7*e
      if(y<h-1){
        if(x>0)errors[j+(w-1)*3]+=3*e
        errors[j+w*3]+=5*e
        if(x<w-1)errors[j+(w+1)*3]+=e
      }
    }
  }
}
function effect(f,image=editor.merge(indexed),kind=$('animation').value,width=w,height=h){
  const w=width,h=height
  const time=f*Math.PI/12
  const pixels=new Uint8Array(w*h)
  if(kind==='float'){
    const shift=Math.round(Math.max(1,h*.07)*Math.sin(time))
    const transparent=image.includes(EMPTY)
    for(let y=0;y<h;y++){
      const row=y-shift
      if(transparent&&(row<0||row>=h))pixels.fill(EMPTY,y*w,(y+1)*w)
      else{
        const start=clamp(row,0,h-1)*w
        pixels.set(image.subarray(start,start+w),y*w)
      }
    }
    return pixels
  }
  for(let y=0;y<h;y++){
    const k=y/h
    if(kind==='tide'&&k<.64){pixels.set(image.subarray(w*y,w*(y+1)),w*y);continue}
    const delta=kind==='wave'?2.7*Math.sin(k*11+time):
      kind==='tide'?(k-.62)*11*(Math.sin(k*74+time)+.4*Math.sin(k*125-time*2)):0
    for(let x=0;x<w;x++){
      const i=y*w+x,src=clamp(x+Math.round(delta*w/192),0,w-1)
      let id=image[y*w+src]
      if(kind==='scan'&&id!==EMPTY){
        const band=((x/w+k*.25+1-f/24)%1)
        if(band<.15)id=Math.min(7,id+Math.round(2.2*Math.sin(band/.15*Math.PI)))
      }
      pixels[i]=id
    }
  }
  return pixels
}
function draw(target,f,zoom,staticImage=editor.editing){
  const out=create(w,h),o=out.getContext('2d'),image=o.createImageData(w,h)
  const pixels=staticImage?editor.merge(indexed):effect(f)
  pixels.forEach((id,i)=>{
    if(id===EMPTY)return
    const rgb=colours[id]
    image.data[i*4]=rgb[0];image.data[i*4+1]=rgb[1];image.data[i*4+2]=rgb[2];image.data[i*4+3]=255
  })
  o.putImageData(image,0,0)
  target.clearRect(0,0,w*zoom,h*zoom)
  target.imageSmoothingEnabled=false
  target.drawImage(out,0,0,w*zoom,h*zoom)
}
function fit(){editor.fit()}
function render(){
  canvas.width=origin?source.width:w
  canvas.height=origin?source.height:h
  canvas.style.imageRendering=origin?'auto':'pixelated'
  if(origin)ctx.drawImage(source,0,0)
  else draw(ctx,frame,1)
  fit()
  $('compare').setAttribute('aria-pressed',String(origin))
  refreshLabels()
}
function update(){
  origin=false
  for(const el of [grid,contrast]){
    updateRange(el)
    el.previousElementSibling.querySelector('output').textContent=el.value+(el===grid?' px':'%')
  }
  effects.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===dither)))
  quantize();render()
}
function transport(){
  clearInterval(timer)
  playLabel($('play'),playing&&!origin)
  if(playing&&!document.hidden)timer=setInterval(()=>{
    if(!origin){frame=(frame+1)%24;draw(ctx,frame,1)}
  },1000/12)
}
for(let i=0;i<8;i++){
  const swatch=document.createElement('input')
  swatch.type='color'
  swatch.oninput=()=>{
    colours[i]=unpack(swatch.value)
    swatch.style.setProperty('--slot',swatch.value)
    update()
  }
  $('swatches').append(swatch)
  swatches.push(swatch)
}
$('palette').onchange=()=>{setPalette();update()}
$('play').onclick=()=>{
  const start=origin||!playing
  editor.setEditing(false);playing=start;origin=false;render();transport()
}
$('compare').onclick=()=>{editor.setEditing(false);origin=!origin;render()}
$('animation').onchange=()=>{editor.setEditing(false);frame=0;origin=false;render()}
document.addEventListener('visibilitychange',transport)
grid.oninput=()=>{sampleGrid();editor.resize(w,h);update()}
contrast.oninput=update
effects.forEach((btn,i)=>btn.onclick=()=>{dither=i;update()})
function reset(square=0){
  editor.setEditing(false)
  grid.value=square||grid.defaultValue;contrast.value=contrast.defaultValue
  dither=1;frame=0
  $('animation').value=square?'float':source===sample?'tide':'wave'
  $('palette').value=square||source===sample?'0':'5'
  $('status').textContent=''
  sampleGrid();editor.reset(w,h);setPalette();update();transport()
}
$('reset').onclick=()=>{
  request++;source=sample;filename=''
  reset()
}
$('newSprite').onchange=e=>{
  const size=+e.target.value
  e.target.value=''
  if(!size)return
  if(editor.hasDrawing()&&!confirm(t('Replace the current drawing with a blank sprite?','要以空白畫布取代現有繪圖嗎？')))return
  request++
  source=create(size,size);filename=''
  reset(size)
  $('backdrop').checked=false
  editor.setEditing(true)
  $('inks').firstElementChild.click()
  $('pixels').focus({preventScroll:true})
}
$('open').onclick=()=>$('file').click()
$('file').onchange=ev=>{loadFile(ev.target.files[0]);ev.target.value=''}
const host=$('preview')
for(const event of ['dragenter','dragover'])host.addEventListener(event,e=>{e.preventDefault();host.classList.add('over')})
host.ondragleave=()=>host.classList.remove('over')
host.ondrop=e=>{e.preventDefault();host.classList.remove('over');loadFile(e.dataTransfer.files[0])}
async function loadFile(file){
  if(!file)return
  const token=++request
  if(!/^image\/(png|jpeg|gif|webp|avif|bmp)$/.test(file.type)||file.size>25*1024*1024){
    $('status').textContent=t('Choose a raster image under 25 MB.','請選擇 25 MB 以下的點陣圖。')
    return
  }
  const url=URL.createObjectURL(file)
  try{
    const img=new Image()
    img.src=url
    await img.decode()
    if(token!==request)return
    const factor=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight))
    const local=create(Math.max(1,Math.round(img.naturalWidth*factor)),Math.max(1,Math.round(img.naturalHeight*factor)))
    const c=local.getContext('2d')
    c.fillStyle='#f6f5ef';c.fillRect(0,0,local.width,local.height)
    c.drawImage(img,0,0,local.width,local.height)
    source=local;filename=file.name
    reset()
    $('status').textContent=t('Loaded locally. Reset restores the sample.','已在本機開啟。按「重設」可還原示範圖。')
  }catch{if(token===request)$('status').textContent=t('Could not open the image.','無法開啟圖片。')}
  finally{URL.revokeObjectURL(url)}
}

function scale(limit){return Math.max(1,Math.round(limit/Math.max(w,h)))}
async function save(format){
  const buttons=[$('png'),$('gif'),$('sheet')]
  buttons.forEach(btn=>btn.disabled=true)
  $('status').textContent=t('Rendering…','正在繪製…')
  try{
    await new Promise(r=>requestAnimationFrame(r))
    const W=w,H=h,image=editor.merge(indexed),kind=$('animation').value
    if(format==='gif'){
      const table=colours.map(c=>c.slice())
      const transparent=image.includes(EMPTY)?EMPTY:-1
      if(transparent>=0)table.push([0,0,0])
      const blob=await encodeGIF({
        width:W,height:H,zoom:scale(610),colours:table,transparent,frames:24,seconds:2,
        frame:f=>effect(f,image,kind,W,H)
      })
      download(blob,'pixel-studio.gif')
      $('status').textContent=t('Saved a two-second loop.','已儲存兩秒循環動畫。')
    }else if(format==='sheet'){
      // The sheet is row-major at the native resolution, without gutters.
      const out=create(w*6,h*4),g=out.getContext('2d')
      for(let f=0;f<24;f++){
        g.setTransform(1,0,0,1,(f%6)*w,Math.floor(f/6)*h)
        draw(g,f,1,false)
      }
      download(await png(out),'pixel-studio-'+W+'x'+H+'-6x4.png')
      $('status').textContent=t('Saved 24 frames, left to right.','已儲存 24 幀，由左至右排列。')+' '+W+' × '+H+' px · 12 FPS'
    }else{
      const z=scale(1280),out=create(w*z,h*z)
      draw(out.getContext('2d'),frame,z)
      download(await png(out),'pixel-studio.png')
      $('status').textContent=t('Saved a PNG.','已儲存 PNG。')
    }
  }catch{$('status').textContent=t('Could not export this image.','未能匯出圖片。')}
  finally{buttons.forEach(btn=>btn.disabled=false)}
}
for(const format of ['png','gif','sheet'])$(format).onclick=()=>save(format)
reset()
language(()=>{refreshLabels();editor.controls();$('status').textContent=''})
new ResizeObserver(fit).observe(host)
if(location.hash==='#edit')editor.setEditing(true)
addEventListener('hashchange',()=>editor.setEditing(location.hash==='#edit'))
