// GIF89a with a shared palette. Render and compress one frame at a time so
// neither studio has to retain a complete animation in memory.
export async function encodeGIF({width, height, zoom=1, colours, frames, seconds, frame, transparent=-1, progress}){
  const W=width*zoom,H=height*zoom
  const depth=Math.max(2,Math.ceil(Math.log2(colours.length)))
  const clear=1<<depth, stop=clear+1
  const chunks=[],out=[]
  function short(n){out.push(n&255,n>>8)}
  function text(s){out.push(...new TextEncoder().encode(s))}
  text('GIF89a');short(W);short(H)
  out.push(0xf0|(depth-1),Math.max(0,transparent),0,...colours.flat())
  while(out.length<13+3*clear)out.push(0)
  if(frames>1){
    out.push(33,255,11);text('NETSCAPE2.0');out.push(3,1,0,0,0)
  }
  const tick=i=>Math.round(100*seconds*i/frames)
  for(let f=0;f<frames;f++){
    const src=frame(f)
    // Restore the background before drawing each transparent frame.
    out.push(33,249,4,transparent>=0?9:4)
    short(tick(f+1)-tick(f))
    out.push(Math.max(0,transparent),0,44)
    short(0);short(0);short(W);short(H);out.push(0,depth)
    let bits=depth+1,next=stop+1,acc=0,len=0
    const dict=new Map(),packed=[]
    function emit(code){
      acc|=code<<len;len+=bits
      while(len>=8){packed.push(acc&255);acc>>>=8;len-=8}
      if(next===(1<<bits)&&bits<12)bits++
    }
    emit(clear)
    let prev=-1
    for(let y=0;y<H;y++){
      const row=width*Math.floor(y/zoom)
      for(let x=0;x<W;x++){
        const id=src[row+Math.floor(x/zoom)]
        if(prev<0){prev=id;continue}
        const key=prev*clear+id
        const code=dict.get(key)
        if(code!==undefined){prev=code;continue}
        emit(prev)
        if(next<4096)dict.set(key,next++)
        else{emit(clear);bits=depth+1;next=stop+1;dict.clear()}
        prev=id
      }
    }
    emit(prev);emit(stop)
    if(len)packed.push(acc&255)
    for(let i=0;i<packed.length;i+=255){
      const block=packed.slice(i,i+255)
      out.push(block.length,...block)
    }
    out.push(0)
    chunks.push(new Uint8Array(out));out.length=0
    if(f%4===3 && f<frames-1){
      progress?.(f+1,frames)
      await new Promise(resolve=>setTimeout(resolve,0))
    }
  }
  return new Blob([...chunks,new Uint8Array([59])],{type:'image/gif'})
}
