import {$,t} from './studio-tools.js'

// The editable layers store palette indices independently from the sampled photo.
// Keep the photo immutable so dithering, palette and contrast remain adjustable.
export const EMPTY=8

export function createEditor({redraw,onMode}){
  const canvas=$('pixels'),host=$('preview'),surface=$('surface')
  const inks=[],tools=['pen','erase','fill','pan']
  const undo=[],redo=[]
  let w=0,h=0,layers=[],active=0,serial=0,ink=7,tool='pen',zoom=1
  let editing=false,drag=null,position=null
  const layer=()=>({id:++serial,visible:true,data:new Uint8Array(w*h).fill(EMPTY)})
  function reset(cols,rows){
    w=cols;h=rows
    serial=0;layers=[layer()];active=0
    drag=null;position=null;zoom=1;ink=7;tool='pen'
    $('backdrop').checked=true
    $('brush').value='1'
    undo.length=redo.length=0
    if(editing)setEditing(false)
    controls()
  }
  function resize(cols,rows){
    if(cols===w&&rows===h)return
    // Resample from the last painted grid, not the previous slider step.
    for(const l of layers){
      l.original??={data:l.data,w,h}
      const src=l.original
      l.data=new Uint8Array(cols*rows)
      for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
        l.data[y*cols+x]=src.data[Math.floor((y+.5)*src.h/rows)*src.w+Math.floor((x+.5)*src.w/cols)]
      }
    }
    w=cols;h=rows;position=null
    undo.length=redo.length=0
    controls()
  }
  function merge(image){
    const out=$('backdrop').checked?image.slice():new Uint8Array(w*h).fill(EMPTY)
    for(const l of layers){
      if(!l.visible)continue
      for(let i=0;i<out.length;i++)if(l.data[i]!==EMPTY)out[i]=l.data[i]
    }
    return out
  }
  function snapshot(){
    return {active,layers:layers.map(({id,visible,data})=>({id,visible,data:data.slice()}))}
  }
  function remember(){
    if(undo.length>=32)undo.shift()
    undo.push(snapshot())
    redo.length=0
  }
  function restore(from,to){
    if(!from.length||drag)return
    to.push(snapshot())
    const state=from.pop()
    active=state.active;layers=state.layers
    controls();redraw()
  }
  function instructions(){
    const note={
      pen:t('Draw on the image. Hide Backdrop for a transparent sprite.','直接在圖上繪畫。關閉底圖即可製作透明精靈圖。'),
      erase:t('Erase marks on the selected layer.','擦掉目前圖層上的筆跡。'),
      fill:t('Fill a connected area of this layer, ignoring the backdrop.','填滿目前圖層的相連區域，忽略底圖。'),
      pan:t('Zoom in, then drag to move around the canvas.','放大後拖曳來移動畫布。')
    }[tool]
    $('instructions').textContent=layers[active]?.visible||tool==='pan'?note:t('This layer is hidden. Use the eye button to show it.','此圖層已隱藏。按眼睛圖示即可顯示。')
  }
  function controls(){
    $('editText').textContent=editing?t('Done','完成'):t('Edit pixels','編輯像素')
    $('edit').setAttribute('aria-pressed',String(editing))
    $('brushbar').hidden=!editing
    $('undo').disabled=!undo.length
    $('redo').disabled=!redo.length
    $('less').disabled=zoom===1
    $('more').disabled=zoom===16
    $('zoomLabel').textContent=zoom+'×'
    $('addLayer').disabled=layers.length>=8
    $('upLayer').disabled=active===layers.length-1
    $('downLayer').disabled=active===0
    $('showLayer').setAttribute('aria-pressed',String(!!layers[active]?.visible))
    $('layer').replaceChildren()
    for(let i=layers.length-1;i>=0;i--){
      const l=layers[i]
      const label=t('Layer ','圖層 ')+l.id+(l.visible?'':t(' · hidden',' · 隱藏'))
      $('layer').add(new Option(label,String(i),false,i===active))
    }
    for(const name of tools)$(name).setAttribute('aria-pressed',String(name===tool))
    inks.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===ink)))
    host.classList.toggle('editing',editing)
    host.classList.toggle('pan',tool==='pan')
    canvas.tabIndex=editing?0:-1
    instructions()
  }
  function palette(colours){
    inks.forEach((b,i)=>{
      const css='rgb('+colours[i].join(',')+')'
      b.style.setProperty('--ink-colour',css)
      b.title=t('Ink ','畫筆色彩 ')+(i+1)+' · '+css
      b.setAttribute('aria-label',b.title)
    })
  }
  function fit(){
    const z=editing?zoom:1
    const x=host.clientWidth,y=host.clientHeight
    const s=Math.min(x*.94/canvas.width,y*.94/canvas.height)*z
    canvas.style.width=canvas.width*s+'px'
    canvas.style.height=canvas.height*s+'px'
    surface.style.width=canvas.style.width
    surface.style.height=canvas.style.height
    surface.style.marginTop=editing?Math.max(0,(y-canvas.height*s)/2)+'px':''
    surface.style.setProperty('--step',s+'px')
    surface.classList.toggle('grid',editing&&s>=9)
    surface.classList.toggle('transparent',!$('backdrop').checked)
  }
  function setEditing(value){
    if(value===editing)return
    editing=value;zoom=1;drag=null
    controls();onMode(editing);fit()
    host.scrollTop=host.scrollLeft=0
  }
  function zoomBy(factor){
    const x=(host.scrollLeft+host.clientWidth/2-surface.offsetLeft)/surface.clientWidth
    const y=(host.scrollTop+host.clientHeight/2-surface.offsetTop)/surface.clientHeight
    zoom=Math.min(16,Math.max(1,zoom*factor))
    controls();fit()
    host.scrollLeft=surface.offsetLeft+surface.clientWidth*x-host.clientWidth/2
    host.scrollTop=surface.offsetTop+surface.clientHeight*y-host.clientHeight/2
  }
  $('less').onclick=()=>zoomBy(.5)
  $('more').onclick=()=>zoomBy(2)
  $('edit').onclick=()=>setEditing(!editing)
  $('undo').onclick=()=>restore(undo,redo)
  $('redo').onclick=()=>restore(redo,undo)
  $('layer').onchange=e=>{active=+e.target.value;controls()}
  $('backdrop').onchange=()=>{redraw();fit()}
  function modify(action){
    return ()=>{remember();action();controls();redraw()}
  }
  $('addLayer').onclick=modify(()=>{layers.splice(++active,0,layer())})
  $('removeLayer').onclick=modify(()=>{
    if(layers.length===1){
      delete layers[0].original
      layers[0].data.fill(EMPTY)
    }else{
      layers.splice(active,1)
      active=Math.max(0,active-1)
    }
  })
  $('showLayer').onclick=modify(()=>{layers[active].visible=!layers[active].visible})
  function move(offset){
    const [moved]=layers.splice(active,1)
    active+=offset
    layers.splice(active,0,moved)
  }
  $('upLayer').onclick=modify(()=>move(1))
  $('downLayer').onclick=modify(()=>move(-1))
  for(const name of tools)$(name).onclick=()=>{tool=name;controls()}
  for(let i=0;i<8;i++){
    const b=document.createElement('button')
    b.onclick=()=>{ink=i;if(tool!=='fill')tool='pen';controls()}
    $('inks').append(b);inks.push(b)
  }
  function dot(x,y){
    const r=(+$('brush').value-1)/2,layer=layers[active].data
    for(let j=Math.max(0,y-r);j<=Math.min(h-1,y+r);j++){
      for(let i=Math.max(0,x-r);i<=Math.min(w-1,x+r);i++)layer[j*w+i]=tool==='erase'?EMPTY:ink
    }
  }
  function fill(x,y){
    const data=layers[active].data,i=y*w+x,old=data[i]
    if(old===ink)return
    const stack=[i]
    data[i]=ink
    function visit(index){
      if(data[index]===old){data[index]=ink;stack.push(index)}
    }
    while(stack.length){
      const p=stack.pop()
      if(p%w>0)visit(p-1)
      if(p%w<w-1)visit(p+1)
      if(p>=w)visit(p-w)
      if(p+w<w*h)visit(p+w)
    }
  }
  function line(a,b){
    const dx=b.x-a.x,dy=b.y-a.y,n=Math.max(Math.abs(dx),Math.abs(dy),1)
    for(let i=1;i<=n;i++)dot(a.x+Math.round(i*dx/n),a.y+Math.round(i*dy/n))
  }
  function point(e){
    const r=canvas.getBoundingClientRect()
    return {x:Math.min(w-1,Math.max(0,Math.floor((e.clientX-r.left)*w/r.width))),
      y:Math.min(h-1,Math.max(0,Math.floor((e.clientY-r.top)*h/r.height)))}
  }
  function start(p){
    if(!layers[active].visible)return false
    remember()
    delete layers[active].original
    if(tool==='fill')fill(p.x,p.y)
    else dot(p.x,p.y)
    position=p
    controls();redraw()
    return true
  }
  canvas.onpointerdown=e=>{
    if(!editing||!e.isPrimary||e.button!==0||drag)return
    if(tool==='pan'){
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:host.scrollLeft,top:host.scrollTop}
    }else{
      const p=point(e)
      if(!start(p)||tool==='fill')return
      drag={id:e.pointerId}
    }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    if(tool==='pan'){
      host.scrollLeft=drag.left+drag.x-e.clientX
      host.scrollTop=drag.top+drag.y-e.clientY
    }else{
      const next=point(e)
      line(position,next);position=next;redraw()
    }
  }
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{
    if(drag?.id===e.pointerId)drag=null
  }
  canvas.onkeydown=e=>{
    if(!editing||drag)return
    position??={x:w>>1,y:h>>1}
    const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
    if(moves[e.key]){
      e.preventDefault()
      const [dx,dy]=moves[e.key]
      position.x=Math.min(w-1,Math.max(0,position.x+dx))
      position.y=Math.min(h-1,Math.max(0,position.y+dy))
      if(e.shiftKey&&tool!=='pan')start(position)
    }else if(e.key===' '||e.key==='Enter'){
      e.preventDefault()
      if(tool!=='pan')start(position)
    }else return
    $('instructions').textContent='X '+position.x+' · Y '+position.y+' · '+t('Space to paint, Shift + arrows to draw.','空白鍵落筆，Shift + 方向鍵連畫。')
    const cursor=$('pixelCursor')
    cursor.hidden=false
    cursor.style.cssText='left:'+position.x/w*100+'%;top:'+position.y/h*100+'%;width:'+100/w+'%;height:'+100/h+'%'
    cursor.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  canvas.onblur=()=>{$('pixelCursor').hidden=true;instructions()}
  document.addEventListener('keydown',e=>{
    if(!editing||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='z')return
    e.preventDefault()
    if(e.shiftKey)restore(redo,undo)
    else restore(undo,redo)
  })
  const hasDrawing=()=>layers.some(l=>l.data.some(id=>id!==EMPTY))
  return {reset,resize,merge,controls,palette,fit,setEditing,hasDrawing,get editing(){return editing}}
}
