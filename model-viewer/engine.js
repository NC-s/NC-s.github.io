/* Facet — parametric meshes and a depth-buffered software renderer.
   All distances are in illustrative model units. Orthographic camera, +Y up. */
(function (root) {
'use strict';
const TAU = Math.PI*2;
const clamp = (v,min=0,max=1) => Math.max(min, Math.min(max,v));
const unit = ([x,y,z]) => { const k=Math.hypot(x,y,z)||1; return [x/k,y/k,z/k] };
const cross = ([a,b,c],[u,v,w]) => [b*w-c*v,c*u-a*w,a*v-b*u];
const diff = (p,q) => [p[0]-q[0],p[1]-q[1],p[2]-q[2]];
const palette = {
  tangerine:[255,89,25,.27], cream:[252,246,221,.12],
  frost:[175,192,204,.32], frost2:[142,158,170,.34],
  slate:[51,65,76,.50], dark:[29,37,48,.4], ink:[14,21,26,.18],
  brass:[218,147,52,.85], copper:[207,115,46,.66], silver:[152,163,176,.8],
  clay:[207,202,194,.085], wire:[224,232,237,.06], imported:[133,174,197,.30]
};
function body(name,material,offset) {
  return {name,material,offset,vertices:[],faces:[]};
}
function add(b,p,n,ao=1) {
  const i=b.vertices.length/7;
  b.vertices.push(...p,...n,ao);
  return i;
}
function join(b,a,c,len,m) {
  for(let i=0;i<len;i++){
    let j=(i+1)%len;
    b.faces.push(a+i,c+i,c+j,m, a+i,c+j,a+j,m);
  }
}
// Rectangular contours have real corner arcs. Connecting several such
// contours builds bevels, tapers, cavities and rims without a texture map.
function lathe(b,material,rows,x=0,z=0,{loop=false,steps=7,angle=0}={}) {
  const cs=Math.cos(angle),sn=Math.sin(angle);
  const mat=Object.keys(palette).indexOf(material);
  const contours=rows.map(([w,d,y,r,ao=1])=>{
    const pts=[];
    for(let k=0;k<4;k++) for(let i=0;i<=steps;i++) {
      const t=(k+i/steps)*Math.PI/2, u=Math.cos(t), v=Math.sin(t);
      const dx=(k===0||k===3?1:-1)*(w/2-r)+u*r;
      const dz=(k<2?1:-1)*(d/2-r)+v*r;
      pts.push([x+cs*dx-sn*dz,y,z+cs*dz+sn*dx,cs*u-sn*v,cs*v+sn*u,ao]);
    }
    return pts;
  });
  const count=contours.length, N=contours[0].length;
  let first=b.vertices.length/7;
  for(let j=0;j<count;j++) {
    for(let i=0;i<N;i++) {
      const p=contours[j][i],u=p[3],v=p[4];
      const normal=(l,r)=>{
        const [dx,dy,dz]=diff(contours[(r+count)%count][i],contours[(l+count)%count][i]);
        return unit([u*dy,-dx*u-dz*v,v*dy]);
      };
      const n1=(!loop&&j===0)?[0,-1,0]:normal(j-1,j);
      const n2=(!loop&&j===count-1)?[0,1,0]:normal(j,j+1);
      add(b,p.slice(0,3),unit(n1.map((a,k)=>a+n2[k])),p[5]);
    }
    if(j||loop) join(b,first+((j+count-1)%count)*N,first+j*N,N,mat);
  }
  if(!loop) for(let j of [0,count-1]){
    const dir=j===0?-1:1;
    const id=add(b,[x,rows[j][2],z],[0,dir,0],rows[j][4]??1);
    for(let i=0;i<N;i++){
      let a=first+j*N+i, c=first+j*N+(i+1)%N;
      b.faces.push(id,dir>0?c:a,dir>0?a:c,mat);
    }
  }
}
function slab(b,m,x,y,z,w,h,d,r=.05,a=0,steps=4) {
  const f=Math.min(.053,h*.23,r*.66),lo=y-h/2,hi=y+h/2;
  lathe(b,m,[
    [w-2*f,d-2*f,lo,r-f,.78],[w-.5*f,d-.5*f,lo+.3*f,r-f*.25,.88],
    [w,d,lo+f,r],[w,d,hi-f,r],
    [w-.5*f,d-.5*f,hi-.3*f,r-f*.25],[w-2*f,d-2*f,hi,r-f]
  ],x,z,{steps,angle:a});
}
function pin(b,m,x,y,z,w,h){
  slab(b,m,x,y,z,w,h,w,w*.499,0,7);
}
function switchAssembly() {
  const cap=body('Keycap','tangerine',2.54);
  const stem=body('Stem','slate',1.24);
  const cover=body('Top housing','frost',.08);
  const spring=body('Coil spring','brass',-.97);
  const base=body('Lower housing','dark',-2.03);
  const pins=body('Contacts','brass',-2.32);
  lathe(cap,'tangerine',[
    [3.72,3.72,.90,.28,.75],[3.8,3.8,.906,.31,.83],
    [3.85,3.85,.936,.335,.87],[3.86,3.86,.994,.35,.90],
    [3.84,3.84,1.07,.35,.95],[3.38,3.38,2.00,.34,.99],
    [3.33,3.33,2.065,.33],[3.25,3.25,2.127,.32],
    [3.16,3.16,2.162,.302],[3.07,3.07,2.17,.292],
    [2.90,2.90,2.168,.275],[2.72,2.72,2.135,.262,.998],
    [2.36,2.36,2.08,.25,.987],[1.98,1.98,2.06,.245,.985],
    [1.93,1.93,2.06,.24,.985]
  ],0,0,{steps:12});
  // Inlaid radial symbol on the dished surface.
  for(let i=0;i<4;i++) slab(cap,'cream',0,2.061+i*.0006,0,1.89,.009,.242,.025,i*TAU/8,2);
  pin(cap,'tangerine',0,.822,0,.82,.21);
  slab(stem,'slate',0,.31,0,1.22,.47,1.14,.12);
  slab(stem,'dark',0,.505,0,1.63,.245,.72,.08);
  slab(stem,'slate',0,.565,0,.93,.155,.93,.11);
  for(const i of [0,1]){
    slab(stem,'slate',0,.96,0,.31,.68,.94,.044,i*Math.PI/2);
  }
  for(let s of [-1,1]){
    slab(stem,'dark',0,.115,.571*s,.92,.45,.13,.04);
    slab(stem,'dark',s*.675,.192,0,.137,.40,.81,.032);
    slab(stem,'silver',s*.676,.196,0,.154,.25,.15,.03);
  }
  pin(stem,'dark',0,-.032,0,.44,.43);
  lathe(cover,'frost',[
    [3.1,3.04,-.345,.22,.77],[3.29,3.23,-.334,.23,.85],
    [3.36,3.30,-.28,.24,.94],[3.36,3.30,-.05,.24],
    [3.31,3.25,.01,.22],[3.15,3.09,.04,.18,.89],
    [3.10,3.04,.065,.17,.91],[2.814,2.754,.369,.178],
    [2.743,2.684,.419,.168],[2.657,2.597,.437,.16],
    [2.03,1.91,.437,.127,.97],[1.975,1.86,.414,.12,.91],
    [1.932,1.82,.372,.11,.73],[1.932,1.82,-.261,.11,.39],
    [2.01,1.88,-.339,.15,.52]
  ],0,0,{loop:true});
  for(let s of [-1,1]){
    slab(cover,'frost2',s*1.24,.36,0,.30,.186,.91,.06);
    slab(cover,'frost',s*1.235,.449,0,.289,.076,.80,.04);
    slab(cover,'slate',s*1.235,.482,0,.096,.022,.541,.028);
    for(let t of [-1,1]){
      slab(cover,'frost',s*1.644,-.278,t*.756,.14,.506,.381,.034);
      slab(cover,'frost2',s*1.643,-.491,t*.756,.221,.125,.393,.04);
      slab(cover,'frost2',s*.97,-.234,t*1.618,.30,.415,.158,.04);
    }
    slab(cover,'slate',0,-.135,s*1.65,.83,.168,.037,.018);
    for(let t=-1;t<=1;t++) slab(cover,'silver',t*.19,-.135,s*1.678,.085,.11,.032,.016);
  }
  const coils=7.5, rings=360, sides=10;
  const gold=Object.keys(palette).indexOf('brass');
  for(let i=0;i<=rings;i++){
    let f=i/rings,t=TAU*coils*f,u=Math.cos(t),v=Math.sin(t);
    let y=-1.122+1.38*f;
    for(let j=0;j<sides;j++){
      let a=j/sides*TAU, m=Math.cos(a),n=Math.sin(a),rad=.502+.059*m;
      add(spring,[rad*u,y+.059*n,rad*v],[u*m,n,v*m],.94);
    }
    if(i)join(spring,(i-1)*sides,i*sides,sides,gold);
  }
  for(const i of [0,rings*sides])for(let j=1;j<sides-1;j++)spring.faces.push(i,i+j,i+j+1,gold);
  slab(base,'slate',0,-1.44,0,2.62,.36,2.55,.17);
  slab(base,'dark',0,-1.205,0,2.97,.25,2.88,.2);
  lathe(base,'dark',[
    [2.92,2.9,-1.39,.18,.83],[3.067,3.025,-1.35,.2,.87],
    [3.22,3.18,-.783,.21],[3.38,3.32,-.715,.225],
    [3.40,3.34,-.658,.235],[3.40,3.34,-.498,.235],
    [3.34,3.28,-.44,.22],[2.95,2.89,-.44,.17],
    [2.80,2.745,-.502,.17,.78],[2.533,2.49,-1.314,.152,.51]
  ],0,0,{loop:true});
  pin(base,'ink',0,-1.094,0,1.50,.105);
  pin(base,'slate',0,-1.042,0,.604,.16);
  for(let s of [-1,1]){
    for(let t of [-1,1]){
      slab(base,'slate',s*.947,-.917,t*1.504,.417,.45,.175,.05);
      slab(base,'ink',s*.947,-.804,t*1.604,.263,.176,.069,.03);
      slab(base,'slate',s*1.522,-.955,t*.77,.132,.57,.38,.03);
      slab(base,'frost2',s*1.565,-.833,t*.77,.101,.136,.261,.027);
    }
    slab(base,'slate',s*1.111,-.77,0,.225,.78,.867,.06);
    slab(base,'dark',s*1.44,-.398,0,.217,.113,.9,.035);
    slab(pins,'brass',s*.895,-1.811,s*.628,.252,.961,.106,.032);
    slab(pins,'copper',s*.895,-1.579,s*.628,.438,.271,.234,.039);
    slab(base,'brass',s*.90,-.85,s*.72,.22,.541,.086,.028);
  }
  slab(base,'ink',0,-.933,1.522,.761,.30,.064,.026);
  for(let s=-2;s<=2;s++)slab(base,'tangerine',s*.115,-.927,1.555,.057,.134,.036,.018);
  pin(base,'dark',0,-1.753,0,.719,.523);
  return {name:'Aster 01',parts:[cap,stem,cover,spring,base,pins],radius:3.25};
}
function parseOBJ(raw,name='Untitled.obj'){
  if(raw.length>6*1024*1024)throw Error('Use a text OBJ up to 6 MB.');
  const vs=[], ns=[], b=body('Mesh','imported',0);
  const m=Object.keys(palette).indexOf('imported');
  const index=(s,n)=>{
    const i=Number(s);
    if(!Number.isInteger(i)||i===0||i>n||i< -n)throw Error('A face references a missing vertex or normal.');
    return i<0?n+i:i-1;
  };
  let tris=0;
  for(let l of raw.split(/\r?\n/)){
    l=l.split('#')[0].trim();
    if(!l)continue;
    const tok=l.split(/\s+/), key=tok.shift();
    if(key==='v'||key==='vn'){
      let p=tok.slice(0,3).map(Number);
      if(p.length<3||p.some(k=>!Number.isFinite(k)||Math.abs(k)>1e12))throw Error('Invalid OBJ coordinates.');
      if(vs.length+ns.length>=160000)throw Error('Limit the total number of vertices and normals to 160,000.');
      if(key==='v')vs.push(p);else ns.push(unit(p));
    }
    if(key==='f'){
      if(tok.length<3)throw Error('An OBJ face needs three or more vertices.');
      if(tris+tok.length-2>48000)throw Error('Use a lighter mesh, up to 48,000 triangles.');
      let ids=tok.map(s=>{
        const fields=s.split('/');
        return [vs[index(fields[0],vs.length)],fields[2]?ns[index(fields[2],ns.length)]:null];
      });
      for(let k=1;k<ids.length-1;k++){
        const points=[ids[0],ids[k],ids[k+1]];
        const fn=unit(cross(diff(points[1][0],points[0][0]),diff(points[2][0],points[0][0])));
        if(!fn.some(Boolean))continue;
        points.forEach(([p,n])=>b.faces.push(add(b,p,n||fn)));b.faces.push(m);tris++;
      }
    }
  }
  if(!tris)throw Error('No non-degenerate faces found. Choose a triangulated OBJ.');
  const lo=[Infinity,Infinity,Infinity], hi=lo.map(v=>-v);
  for(let i=0;i<b.vertices.length;i+=7)for(let k=0;k<3;k++){
    lo[k]=Math.min(lo[k],b.vertices[i+k]);hi[k]=Math.max(hi[k],b.vertices[i+k]);
  }
  const size=Math.max(...diff(hi,lo)), mid=lo.map((v,i)=>(v+hi[i])/2);
  if(size<1e-10)throw Error('The OBJ is too small to normalise.');
  for(let i=0;i<b.vertices.length;i+=7)for(let k=0;k<3;k++)b.vertices[i+k]=(b.vertices[i+k]-mid[k])*5.1/size;
  return {name:name.replace(/\.obj$/i,''),parts:[b],radius:3.9,imported:true,unitScale:size/5.1};
}
function camera(yaw,pitch) {
  const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch);
  return (x,y,z)=>[x*c-z*s,-y*u+(x*s+z*c)*v,y*v+(x*s+z*c)*u];
}
const defaults = {yaw:.575,pitch:.455,cut:false,measure:false,compare:false,plane:2,cutAt:50,flip:false,finishB:'gloss',toneB:3,split:50,lineWidth:100,zoom:1,explode:.73,light:-42,power:100,finish:'satin',mode:'finish',tone:0,hidden:0,panX:0,panY:0,focus:-1};
const finishes=[[255,89,25,.27],[42,147,128,.32],[89,104,244,.38],[54,60,70,.45]];
const keys=Object.keys(palette);
function tables(tone){
 return keys.map(name=>{
  const [r,g,b,metal]=(name==='tangerine'||(name==='imported'&&tone))?finishes[tone]:palette[name];
  const out=new Uint32Array(512);
  for(let i=0;i<512;i++){
    const light=i/300;
    const f=Math.pow(light,metal*.50+.86);
    const spec=Math.max(0,light-.97)*(1-metal*.72);
    const rgb=[r,g,b].map((v,k)=>Math.round(clamp(v*f+spec*222+[2,5,9][k]*Math.max(0,1-light),0,255)));
    out[i]=0xff000000|(rgb[2]<<16)|(rgb[1]<<8)|rgb[0];
  }
  return out;
 });
}
const allTables=finishes.map((_,i)=>tables(i));
const clay=keys.indexOf('clay'), wire=keys.indexOf('wire');
// Presets and continuous controls share the same stylised Blinn–Phong model.
// The power of the half-vector dot product sets the width of the highlight.
const presets = {
  matte:{roughness:80,specular:13},
  satin:{roughness:50,specular:100},
  gloss:{roughness:20,specular:180}
};
function response(profile) {
  const rough = clamp(profile.roughness / 100);
  const shine = clamp(profile.specular / 100, 0, 2);
  return {
    shine,
    exponent: 2 + 120 * (1 - rough) ** 2,
    rim: .025 + .34 * (1 - rough) ** 1.8
  };
}
const cameras = {
  studio:[defaults.yaw,defaults.pitch],
  iso:[Math.PI/4,Math.asin(1/Math.sqrt(3))],
  front:[0,0], right:[Math.PI/2,0], back:[Math.PI,0], left:[-Math.PI/2,0],
  top:[0,Math.PI/2], bottom:[0,-Math.PI/2]
};
function geometryCounts(model,hidden=0) {
  const total=[0,0,0],visible=[0,0,0];
  model.parts.forEach((p,i)=>{
    const counts=[1,p.faces.length/4,p.vertices.length/7];
    counts.forEach((n,j)=>{
      total[j]+=n;
      if(!(hidden&(1<<i)))visible[j]+=n;
    });
  });
  return {visible,total};
}
// A glTF mesh contains no prescribed disassembly path. Spread its primitives
// away from the centre, using the bounding box rather than vertex density.
function spreadDirections(parts){
  return parts.map((part,index)=>{
    const box=bounds({parts:[part]},{hidden:0,explode:0});
    const centre=box.lo.map((x,i)=>(x+box.hi[i])/2);
    if(Math.hypot(...centre)<1e-5){
      const angle=TAU*index/parts.length;
      return [Math.cos(angle)*1.65,Math.sin(angle)*1.65,0];
    }
    return unit(centre).map(v=>v*1.65);
  });
}
// The built-in switch has authored, per-part offsets along the Y axis.
function shift(model,i,explode){
  if(model.spread)return model.spread[i].map(v=>v*explode);
  return [0,model.parts[i].offset*explode,0];
}
const extents=new WeakMap();
function bounds(model,view,selection=false){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let part=0;part<model.parts.length;part++){
    if((view.hidden&(1<<part))||(selection&&view.focus>=0&&view.focus!==part))continue;
    const p=model.parts[part];
    let box=extents.get(p);
    if(!box){
      const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      for(let i=0;i<p.vertices.length;i+=7)for(let k=0;k<3;k++){
        min[k]=Math.min(min[k],p.vertices[i+k]);
        max[k]=Math.max(max[k],p.vertices[i+k]);
      }
      box={min,max};extents.set(p,box);
    }
    const delta=shift(model,part,view.explode);
    for(let k=0;k<3;k++){
      const offset=delta[k];
      lo[k]=Math.min(lo[k],box.min[k]+offset);
      hi[k]=Math.max(hi[k],box.max[k]+offset);
    }
  }
  return Number.isFinite(lo[0])?{lo,hi,span:diff(hi,lo)}:null;
}
function renderer(){
 let Z,rgba,id,other=new Float32Array(0),screen=new Float32Array(0), width=0,height=0;
 function frame(model,view,w,h){
  width=w;height=h;
  const M=w*h;
  if(!Z||Z.length!==M){Z=new Float32Array(M);rgba=new Uint32Array(M);id=new Uint8Array(M)}
  Z.fill(-Infinity);rgba.fill(0);id.fill(0);
  const opts={...defaults,...view}, {yaw,pitch,zoom,explode,light,mode,tone,hidden,panX,panY,focus}=opts;
  const isWire=mode==='wire',isClay=mode==='clay';
  const fitW=opts.fitWidth||w,fitH=opts.fitHeight||h;
  const importSize=7.55+(model.spread?3.3*explode:0);
  const scale=Math.min(fitW*.9/(model.imported?importSize:5.95),fitH*.89/(model.imported?importSize:(6.35+3.85*explode)))*zoom;
  const rot=camera(yaw,pitch);
  const X=w*(.5+panX),Y=h*(.5+panY);
  const a=light*TAU/360,lx=.84*Math.sin(a),lz=.84*Math.cos(a),ly=-.54;
  const [hx,hy,hz]=unit([lx,ly,lz+1]);
  const colors=allTables[tone],colorsB=allTables[opts.toneB];
  const compare=opts.compare&&mode==='finish',divide=w*opts.split/100;
  const axis=opts.plane,box=opts.cut?bounds(model,opts):null;
  const cutting=Boolean(box&&box.span[axis]>1e-10),direction=opts.flip?-1:1;
  const plane=cutting?box.lo[axis]+box.span[axis]*opts.cutAt/100:0;
  const power=opts.power/100;
  const aFinish = mode==='finish' ? opts.custom || presets[opts.finish] : presets.satin;
  const bFinish = opts.customB || presets[opts.finishB];
  const {shine, exponent:specExp, rim:edgeLight} = response(aFinish);
  const {shine:shineB, exponent:expB, rim:edgeLightB} = response(bFinish);
  // A scalar light field is evaluated per vertex and linearly interpolated.
  // Separate colour ramps add material response without per-fragment trig.
  for(let part=0;part<model.parts.length;part++){
    if(hidden&(1<<part))continue;
    const obj=model.parts[part];
    const baseRGB=obj.colors&&mode==='finish'?obj.colors:null;
    const delta=shift(model,part,explode), pos=obj.vertices, fs=obj.faces;
    const vertices=pos.length/7;
    if(screen.length<vertices*4)screen=new Float32Array(vertices*4);
    if(compare&&other.length<vertices)other=new Float32Array(vertices);
    for(let i=0,b=0;i<pos.length;i+=7,b+=4){
      let [x,y,z]=rot(pos[i]+delta[0],pos[i+1]+delta[1],pos[i+2]+delta[2]);
      let [nx,ny,nz]=rot(pos[i+3],pos[i+4],pos[i+5]);
      if(model.imported&&nz<0){nx=-nx;ny=-ny;nz=-nz}
      let diffuse=nx*lx+ny*ly+nz*lz;
      let spec=Math.max(0,nx*hx+ny*hy+nz*hz);
      let edge=(1-Math.abs(nz))**3;
      let sky=.55-.21*ny+.075*nx;
      let brightness=sky+Math.max(0,diffuse)*.31*power+diffuse*.14*power+edge*edgeLight;
      const fill=.26*(Math.max(0,.8*nx-.52*ny+.29*nz)**16);
      let highlight=.47*(spec**specExp)+fill;
      const brass=obj.material==='brass'&&!isClay;
      const reflection=brass?(.47*(Math.max(0,.82*nx-.23*ny+.53*nz)**10)+.29*(1+Math.cos(11*ny))):0;
      highlight*=isClay?.23:shine*power;
      if(brass){
        highlight+=shine*power*reflection;
        brightness*=.84;
      }
      const dim=(focus!==-1&&focus!==part)?.55:1;
      let f=isWire?.92+.08*brightness:(brightness+highlight)*pos[i+6]*dim;
      screen[b]=X+x*scale;screen[b+1]=Y+y*scale;screen[b+2]=z;
      screen[b+3]=clamp(f*300,0,511);
      if(compare){
        const delta=edgeLightB-edgeLight;
        const otherLight=brightness+delta*edge*(brass?.84:1)+(.47*(spec**expB)+fill+reflection)*shineB*power;
        other[b/4]=clamp(otherLight*pos[i+6]*dim*300,0,511);
      }
    }
    for(let fi=0;fi<fs.length;fi+=4){
      const A=fs[fi]*4,B=fs[fi+1]*4,C=fs[fi+2]*4;
      const ax=screen[A],ay=screen[A+1],bx=screen[B],by=screen[B+1],cx=screen[C],cy=screen[C+1];
      let xmin=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),xmax=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)));
      let ymin=Math.max(0,Math.ceil(Math.min(ay,by,cy))),ymax=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
      if(xmin>xmax||ymin>ymax)continue;
      let den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(Math.abs(den)<.001)continue;
      let ux=(by-cy)/den,uy=(cx-bx)/den,vx=(cy-ay)/den,vy=(ax-cx)/den;
      let ua=ux*(xmin-cx)+uy*(ymin-cy),va=vx*(xmin-cx)+vy*(ymin-cy);
      const zc=screen[C+2],zu=screen[A+2]-zc,zv=screen[B+2]-zc;
      const fc=screen[C+3],fu=screen[A+3]-fc,fv=screen[B+3]-fc;
      const t=colors[isWire?wire:(isClay?clay:fs[fi+3])],tB=colorsB[fs[fi+3]];
      const ia=fs[fi]*3,ib=fs[fi+1]*3,ic=fs[fi+2]*3;
      const line=isWire?Math.max(.48,h*.0007)*opts.lineWidth/100:0;
      // Barycentric interpolation of the world-space cut distance keeps the
      // section stationary when orbiting. Do not write depth for discarded pixels.
      let dc=0,da=0,db=0,rim=0;
      if(cutting){
        const base=pos[fs[fi+2]*7+axis];
        dc=direction*(base+delta[axis]-plane);
        da=direction*(pos[fs[fi]*7+axis]-base);
        db=direction*(pos[fs[fi+1]*7+axis]-base);
        if(dc>0&&dc+da>0&&dc+db>0)continue;
        if(dc>0||dc+da>0||dc+db>0)rim=Math.max(1.2,h*.0019)*Math.hypot(da*ux+db*vx,da*uy+db*vy);
      }
      const bc=compare?other[fs[fi+2]]:0,bu=compare?other[fs[fi]]-bc:0,bv=compare?other[fs[fi+1]]-bc:0;
      let du=isWire?line*Math.hypot(ux,uy):0,dv=isWire?line*Math.hypot(vx,vy):0,dw=isWire?line*Math.hypot(ux+vx,uy+vy):0;
      for(let py=ymin;py<=ymax;py++,ua+=uy,va+=vy){
        let u=ua,v=va,idx=py*w+xmin;
        for(let px=xmin;px<=xmax;px++,idx++,u+=ux,v+=vx){
          if(u<-.00001||v<-.00001||u+v>1.00001)continue;
          const z=zc+zu*u+zv*v;
          if(z<=Z[idx])continue;
          const distance=dc+da*u+db*v;
          if(cutting&&distance>1e-8)continue;
          Z[idx]=z;id[idx]=part+1;
          if(rim>0&&distance>=-rim){rgba[idx]=0xff1667ff;continue}
          const right=compare&&px>=divide;
          const rgb=(right?opts.toneB:tone)===0?baseRGB:null;
          const intensity=right?bc+bu*u+bv*v:fc+fu*u+fv*v;
          if(rgb){
            const lum=intensity/300, highlight=Math.max(0,lum-1)*124;
            const w0=1-u-v;
            const r=Math.min(255,Math.round(255*lum*(rgb[ia]*u+rgb[ib]*v+rgb[ic]*w0)+highlight));
            const g=Math.min(255,Math.round(255*lum*(rgb[ia+1]*u+rgb[ib+1]*v+rgb[ic+1]*w0)+highlight));
            const b=Math.min(255,Math.round(255*lum*(rgb[ia+2]*u+rgb[ib+2]*v+rgb[ic+2]*w0)+highlight));
            rgba[idx]=0xff000000|(b<<16)|(g<<8)|r;
          }else rgba[idx]=(isWire&&(u<du||v<dv||1-u-v<dw))?(part===focus?0xff235fff:0xff483325):(right?tB:t)[intensity|0];
        }
      }
    }
  }
  return {data:new Uint8ClampedArray(rgba.buffer),width:w,height:h,project:(x,y,z)=>{const p=rot(x,y,z);return [X+p[0]*scale,Y+p[1]*scale,p[2]]}};
 }
 function pick(x,y){return (id?.[Math.floor(x*width)+Math.floor(y*height)*width]||0)-1}
 return {frame,pick};
}
const api={bounds,switchAssembly,parseOBJ,renderer,camera,defaults,finishes,clamp,palette,
           geometryCounts,cameras,presets,response,spreadDirections};
if(typeof module==='object'&&module.exports)module.exports=api;else root.Facet=api;
})(typeof window==='undefined'?globalThis:window);
