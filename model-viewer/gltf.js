// Small offline glTF 2 reader. Buffers come exclusively from the user's selection.
(function(root) {
'use strict';
const Facet = typeof module==='object'&&module.exports ? require('./engine.js') : root.Facet;
function fail(code='invalid'){throw Error(code)}
const valid=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const get=(list,i)=>Array.isArray(list)&&valid(i,list.length-1)&&list[i]||fail();
const vector=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite)?a:fail();
const unit=(v)=>{const len=Math.hypot(...v);return len>1e-20&&Number.isFinite(len)?v.map(x=>x/len):null};
function matrix(n){
  if(n.matrix)return vector(n.matrix,16);
  const [x,y,z,w]=unit(vector(n.rotation??[0,0,0,1],4))||fail();
  const [a,b,c]=vector(n.scale??[1,1,1],3);
  return [
    (1-2*y*y-2*z*z)*a,(2*x*y+2*w*z)*a,(2*x*z-2*w*y)*a,0,
    (2*x*y-2*w*z)*b,(1-2*x*x-2*z*z)*b,(2*y*z+2*w*x)*b,0,
    (2*x*z+2*w*y)*c,(2*y*z-2*w*x)*c,(1-2*x*x-2*y*y)*c,0,
    ...vector(n.translation??[0,0,0],3),1
  ];
}
function multiply(a,b){
  return b.map((_,i)=>{
    const r=i%4,c=i-r;
    return a[r]*b[c]+a[r+4]*b[c+1]+a[r+8]*b[c+2]+a[r+12]*b[c+3];
  });
}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
function normalMatrix(m){
  const x=m.slice(0,3),y=m.slice(4,7),z=m.slice(8,11),a=cross(y,z),b=cross(z,x),c=cross(x,y);
  const sign=Math.sign(x[0]*a[0]+x[1]*a[1]+x[2]*a[2]);
  return v=>unit(a.map((k,i)=>sign*(k*v[0]+b[i]*v[1]+c[i]*v[2])));
}
function unpack(binary){
  const view=new DataView(binary);
  if(view.byteLength<20||view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==view.byteLength)fail();
  let json,body;
  for(let p=12;p<view.byteLength;){
    if(p+8>binary.byteLength)fail();
    const len=view.getUint32(p,true),type=view.getUint32(p+4,true);
    p+=8;if(len%4||p+len>binary.byteLength)fail();
    if(type===0x4e4f534a&&p===20)json=new TextDecoder().decode(new Uint8Array(binary,p,len));
    if(type===0x004e4942&&!body)body=new Uint8Array(binary,p,len);
    p+=len;
  }
  if(!json)fail();return [json,body];
}
async function read(files){
  const options=Array.from(files),candidates=options.filter(f=>/\.(gltf|glb|obj)$/i.test(f.name));
  if(candidates.length!==1)fail('select');
  if(options.length>65||options.reduce((t,f)=>t+f.size,0)>20*1024*1024)fail('limit');
  const file=candidates[0],format=file.name.split('.').pop().toUpperCase();
  if(format==='OBJ'){
    if(file.size>6*1024*1024)fail('objlimit');
    return Facet.parseOBJ(await file.text(),file.name);
  }
  const [text,body]=format==='GLB'?unpack(await file.arrayBuffer()):[await file.text(),null];
  const doc=JSON.parse(text);
  if(!doc||doc.asset?.version!=='2.0'||!Array.isArray(doc.buffers)||doc.buffers.length>64)fail();
  if(doc.extensionsRequired?.some(x=>x!=='KHR_materials_unlit'))fail('extension');
  let total=0;
  const buffers=[];
  for(const spec of doc.buffers){
    const {uri,byteLength:size}=spec;
    if(!valid(size,20*1024*1024)||(total+=size)>20*1024*1024)fail('limit');
    let bytes;
    if(uri===undefined&&buffers.length===0&&body)bytes=body;
    else if(typeof uri!=='string')fail('buffer');
    else if(/^data:application\/(?:octet-stream|gltf-buffer);base64,/i.test(uri)){
      const decoded=atob(uri.slice(uri.indexOf(',')+1));
      bytes=Uint8Array.from(decoded,s=>s.charCodeAt(0));
    }else {
      const path=decodeURIComponent(uri);
      if(/^(?:[a-z]+:|\/)/i.test(path))fail('buffer');
      const name=path.split('/').pop();
      const matches=options.filter(f=>f!==file&&f.name===name&&/\.bin$/i.test(name));
      if(matches.length!==1)fail('buffer');
      if(matches[0].size!==size)fail('buffer');
      bytes=new Uint8Array(await matches[0].arrayBuffer());
    }
    if(bytes.length<size)fail('buffer');
    buffers.push(new DataView(bytes.buffer,bytes.byteOffset,size));
  }
  function accessor(id,kind) {
    const a=get(doc.accessors,id),v=get(doc.bufferViews,a.bufferView);
    if(a.sparse||v.extensions?.EXT_meshopt_compression)fail('extension');
    const data=get(buffers,v.buffer),isIndex=kind==='indices',isColor=kind==='COLOR_0';
    const widths={5121:1,5123:2,5125:4,5126:4};
    const type=a.componentType,w=widths[type];
    if(!(isIndex?[5121,5123,5125]:isColor?[5121,5123,5126]:[5126]).includes(type))fail('extension');
    if(isIndex?a.type!=='SCALAR':a.type!=='VEC3'&&!(isColor&&a.type==='VEC4'))fail();
    const channels=isIndex?1:(a.type==='VEC4'?4:3),step=v.byteStride??(w*channels);
    const start=v.byteOffset??0,skip=a.byteOffset??0;
    if(!valid(start,data.byteLength)||!valid(v.byteLength,data.byteLength-start)||!valid(skip,v.byteLength)||
      !valid(a.count,1000000)||!a.count||!valid(step,252)||step<w*channels||step%w||skip+(a.count-1)*step+channels*w>v.byteLength)fail();
    const read=(offset)=>type===5126?data.getFloat32(offset,true):type===5125?data.getUint32(offset,true):type===5123?data.getUint16(offset,true):data.getUint8(offset);
    const denom=isColor&&type!==5126?(type===5121?255:65535):1;
    return {count:a.count,at(i){
      if(!valid(i,a.count-1))fail();
      const pos=start+skip+i*step;
      if(isIndex)return read(pos);
      const values=[read(pos)/denom,read(pos+w)/denom,read(pos+2*w)/denom];
      if(!values.every(Number.isFinite))fail();return values;
    }};
  }
  const parts=[],seen=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  let tris=0;
  function visit(nodeId,parent,path) {
    if(path.length>96||seen.has(nodeId)||seen.size>4096)fail();
    seen.add(nodeId);
    const node=get(doc.nodes,nodeId),M=multiply(parent,matrix(node));
    const branch=path.concat({id:nodeId,name:typeof node.name==='string'?node.name.slice(0,75):''});
    const normal=normalMatrix(M);
    if(node.skin!==undefined)fail('skin');
    if(node.mesh!==undefined){
      const mesh=get(doc.meshes,node.mesh);
      for(const p of mesh.primitives){
        if(parts.length>=30)fail('parts');
        if((p.mode??4)!==4||p.extensions?.KHR_draco_mesh_compression)fail('extension');
        const pos=accessor(p.attributes.POSITION,'POSITION');
        const index=p.indices===undefined?null:accessor(p.indices,'indices');
        const normals=p.attributes.NORMAL===undefined?null:accessor(p.attributes.NORMAL,'NORMAL');
        const colors=p.attributes.COLOR_0===undefined?null:accessor(p.attributes.COLOR_0,'COLOR_0');
        const n=index?index.count:pos.count;
        if(n%3)fail();
        if((tris+=n/3)>48000)fail('triangles');
        const mat=p.material===undefined?{}:get(doc.materials,p.material);
        const base=vector(mat.pbrMetallicRoughness?.baseColorFactor??[1,1,1,1],4);
        const name=[node.name||mesh.name,mat.name].filter(s=>typeof s==='string').join(' · ').slice(0,75);
        const b={name:name||'Mesh '+(parts.length+1),material:'imported',offset:0,vertices:[],faces:[],colors:[]};
        b.branch=mesh.primitives.length>1||node.children?.length?branch:path;
        let sum=[0,0,0];
        for(let i=0;i<n;i+=3){
          const ids=[i,i+1,i+2].map(j=>index?index.at(j):j);
          const points=ids.map(j=>{
            const [x,y,z]=pos.at(j);
            const world=[0,1,2].map(k=>x*M[k]+y*M[4+k]+z*M[8+k]+M[12+k]);
            if(world.some(v=>!Number.isFinite(v)||Math.abs(v)>1e12))fail();
            return world;
          });
          const face=unit(cross(minus(points[1],points[0]),minus(points[2],points[0])));
          if(!face)continue;
          ids.forEach((j,k)=>{
            const pt=points[k];
            b.faces.push(b.vertices.length/7);
            b.vertices.push(...pt,...((normals&&normal(normals.at(j)))||face),1);
            const attrs=colors?colors.at(j):[1,1,1];
            for(let axis=0;axis<3;axis++){
              const val=Math.max(0,Math.min(1,base[axis]*attrs[axis]));
              const srgb=val<=.0031308?val*12.92:1.055*val**(1/2.4)-.055;
              b.colors.push(srgb);
              sum[axis]+=srgb;
              lo[axis]=Math.min(lo[axis],pt[axis]);hi[axis]=Math.max(hi[axis],pt[axis]);
            }
          });
          b.faces.push(Object.keys(Facet.palette).indexOf('imported'));
        }
        if(!b.faces.length)continue;
        b.tint=sum.map(s=>Math.round(s*255/(b.colors.length/3)));
        b.colors=new Float32Array(b.colors);
        parts.push(b);
      }
    }
    for(const c of node.children||[])visit(c,M,branch);
  }
  let roots;
  if(doc.scenes?.length)roots=get(doc.scenes,doc.scene??0).nodes||[];
  else{
    const children=new Set(doc.nodes.flatMap(x=>x.children||[]));
    roots=doc.nodes.map((_,i)=>i).filter(i=>!children.has(i));
  }
  for(const r of roots)visit(r,matrix({}),[]);
  const size=Math.max(...minus(hi,lo)),mid=lo.map((x,i)=>(x+hi[i])/2);
  if(!parts.length||size<1e-10)fail('empty');
  for(const b of parts)for(let k=0;k<b.vertices.length;k+=7)for(let j=0;j<3;j++)b.vertices[k+j]=(b.vertices[k+j]-mid[j])*5.1/size;
  return {name:file.name.replace(/\.[^.]+$/,''),parts,format:format==='GLTF'?'glTF':format,unitScale:size/5.1,imported:true};
}
if(typeof module==='object'&&module.exports)module.exports=read;else root.readScene=read;
})(typeof window==='undefined'?globalThis:window);
