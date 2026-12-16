import {encodeGIF} from './pixel-gif.js'

const tau=2*Math.PI
const number=n=>String(+n.toFixed(3))
const rgb=hex=>[1,3,5].map(index=>parseInt(hex.slice(index,index+2),16))

// One clock for the preview, the raster loop and the vector animation.
export function duration(mode,speed){
  return mode==='Still'?0:tau/(1.4*speed*(mode==='Pulse'?2:1))
}
export function factor(p,mode,t){
  if(mode==='Scan'){
    const beam=((t/tau)%1)*1.5-.25
    return .61+.39*Math.exp(-55*(p.u-beam)**2)
  }
  return mode==='Pulse'?.775+.225*Math.cos(p.r*23-t*2):1
}
export function offset(p,t,height){
  return height*.065*Math.sin(p.u*tau*1.25-t)
}
function phaseAt(settings,k){
  return settings.phase+k*(settings.mode==='Pulse'?Math.PI:tau)
}

export function animatedSVG(settings){
  const {W,H,cols,rows,pitch,half,shape,cells,ink,paper,transparent,mode,speed}=settings
  const seconds=duration(mode,speed)
  const unit=shape==='round'?'<circle r="1"/>':shape==='square'?'<rect x="-1" y="-1" width="2" height="2"/>':'<path d="M0 -1 1 0 0 1 -1 0Z"/>'
  const svg=[
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" fill="'+ink+'">',
    '<defs><g id="cell">'+unit+'</g>'
  ]
  if(!transparent){
    svg.push('<pattern id="matrix" width="'+1/cols+'" height="'+1/rows+'"><use xlink:href="#cell" opacity=".085" transform="translate('+pitch/2+' '+pitch/2+') scale('+(half*.82)+')"/></pattern>')
  }
  svg.push('</defs>')
  if(!transparent)svg.push('<rect width="100%" height="100%" fill="'+paper+'"/><rect width="100%" height="100%" fill="url(#matrix)"/>')
  function animate(type,at){
    const values=Array.from({length:37},(_,i)=>at(phaseAt(settings,i/36)))
    return '<animateTransform attributeName="transform" type="'+type+'" dur="'+number(seconds)+'s" repeatCount="indefinite" values="'+values.join(';')+'"/>'
  }
  // A single vertical transform per column keeps wave files compact.
  if(mode==='Wave'){
    const columns=new Map()
    for(const p of cells){
      if(!columns.has(p.x))columns.set(p.x,[])
      columns.get(p.x).push(p)
    }
    for(const column of columns.values()){
      const delta=t=>'0 '+number(offset(column[0],t,H))
      svg.push('<g transform="translate('+delta(settings.phase)+')">'+animate('translate',delta))
      for(const p of column)svg.push('<use xlink:href="#cell" transform="translate('+number(p.x)+' '+number(p.y)+') scale('+number(half*p.c)+')"/>')
      svg.push('</g>')
    }
  }else{
    for(const p of cells){
      const r=t=>number(half*p.c*factor(p,mode,t))
      svg.push('<g transform="translate('+number(p.x)+' '+number(p.y)+')"><use xlink:href="#cell" transform="scale('+r(settings.phase)+')">')
      if(seconds)svg.push(animate('scale',r))
      svg.push('</use></g>')
    }
  }
  svg.push('</svg>')
  return new Blob([svg.join('')],{type:'image/svg+xml;charset=utf-8'})
}

export function animatedGIF(settings,progress){
  const {W,H,cols,rows,pitch,half,cells,ink,paper,mode,speed,transparent,shape}=settings
  const seconds=duration(mode,speed)
  const width=800,height=320,frames=seconds?Math.min(84,Math.max(24,Math.round(seconds*14))):1
  const a=rgb(paper),b=rgb(ink)
  const table=transparent?[[0,0,0],b]:Array.from({length:16},(_,i)=>a.map((v,j)=>Math.round(v+(b[j]-v)*i/15)))

  // Work in final GIF pixels. Compute edge coverage directly instead of
  // rasterising thousands of large vector paths, scaling and reading them back.
  const scale=width/W
  function stamp(buffer,x,y,r,strength){
    const maxX=Math.min(width-1,Math.floor(x+r)),maxY=Math.min(height-1,Math.floor(y+r))
    for(let j=Math.max(0,Math.floor(y-r));j<=maxY;j++){
      const dy=Math.abs(j+.5-y)
      for(let i=Math.max(0,Math.floor(x-r));i<=maxX;i++){
        const dx=Math.abs(i+.5-x)
        const edge=shape==='round'?Math.sqrt(dx*dx+dy*dy)-r:
          shape==='square'?Math.max(dx,dy)-r:(dx+dy-r)*Math.SQRT1_2
        if(edge>=.5)continue
        const key=j*width+i
        const coverage=Math.round(strength*Math.min(1,.5-edge))
        buffer[key]=Math.max(buffer[key],coverage)
      }
    }
  }
  const base=new Uint8Array(width*height)
  if(!transparent)for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    stamp(base,(i+.5)*pitch*scale,(j+.5)*pitch*scale,half*.82*scale,15*.085)
  }
  return encodeGIF({
    width,height,colours:table,transparent:transparent?0:-1,frames,seconds:seconds||1,progress,
    frame(index){
      const ids=base.slice(),t=phaseAt(settings,index/frames)
      for(const p of cells){
        const y=p.y+(mode==='Wave'?offset(p,t,H):0)
        stamp(ids,p.x*scale,y*scale,half*p.c*factor(p,mode,t)*scale,transparent?1:15)
      }
      return ids
    }
  })
}
