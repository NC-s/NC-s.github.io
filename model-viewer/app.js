(function(){
'use strict';
const icons={
  stats:'M4 19V9h3v10zm7 0V4h3v15zm7 0v-6h3v6z',
  join:'M4 12l8-4 8 4-8 4-8-4zM8 2l4 2 4-2M8 22l4-2 4 2',
  spread:'M4 7l8-4 8 4-8 4-8-4zM4 12l8 4 8-4M4 17l8 4 8-4',
  isolate:'M9 4H4v5m0 6v5h5m6 0h5v-5m0-6V4h-5M8 8h8v8H8z',
  upload:'M12 16V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
  download:'M12 3v13m5-5-5 5-5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3',
  plus:'M12 5v14M5 12h14',minus:'M5 12h14',
  fit:'M3 9V4q0-1 1-1h5m6 0h5q1 0 1 1v5m0 6v5q0 1-1 1h-5m-6 0H4q-1 0-1-1v-5',
  play:'M7 4l13 8-13 8z',pause:'M8 5v14m8-14v14',
  pan:'M12 3v18M3 12h18M9 6l3-3 3 3m3 3 3 3-3 3m-3 3-3 3-3-3m-3-3-3-3 3-3',
  orbit:'M10 18C5 18 1 16 1 13s5-5 11-5 11 2 11 5-4 5-9 5m3-3-3 3 3 3M6 9a6 6 0 0 1 12 0M6 12a6 6 0 0 0 12 0',
  eye:'M2 12c6-10 14-10 20 0-6 10-14 10-20 0zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  off:'M3 3l18 18M8 6c5-2 10 0 14 6l-3 4m-3 2Q8 21 2 12l3-4',
  reset:'M4 3v6h6m-6 0a8 8 0 1 1 0 6',
  grid:'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z'
};
const icon=(name,size=18)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
const $=id=>document.getElementById(id);
const on=(id,fn)=>$(id).addEventListener('click',fn);
const pressed=(e,on)=>e.setAttribute('aria-pressed',String(on));
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
const F=window.Facet;
const built=F.switchAssembly();
let model=built, state={...F.defaults}, spin=false, gesture='orbit', waiting=0, last=0, toasty, idle;
const stage=$('stage'), cv=$('view'), g=cv.getContext('2d');
const renderer=F.renderer(), buffer=document.createElement('canvas'), pix=buffer.getContext('2d');
const touches=new Map();
let layout;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let sequence=null,editB=false;
const partRows=[];
let zh=window.NCSLang?.zh??new URL(location.href).searchParams.get('lang')?.startsWith('zh')??false;
const tr=(en,z)=>zh?z:en;
const lexicon={
 'Camera view':'相機視角','Studio':'預設','Isometric':'等角','Front':'正面','Back':'背面',
 'Right':'右側','Left':'左側','Top':'頂面','Bottom':'底面','Free orbit':'自由旋轉',
 'Stats':'統計','Model statistics':'模型統計','Geometry':'幾何資料','Visible':'可見','Total':'總計',
 'Parts':'組件','Triangles':'三角形','Vertices':'頂點',
 'Counts use the render mesh before sectioning. A shared vertex can have multiple entries.':'數量以剖切前的渲染網格為準。共用頂點可能有多筆紀錄。',
 'Explode':'分解','Component tree':'組件樹','Material settings':'材質設定','Edit finish':'編輯材質',
 'Roughness':'粗糙度','Specular strength':'鏡面反射強度','Custom':'自訂',
 'Swap':'對調','Section':'剖切','Measure':'量度','Compare':'比較',
 'Section plane':'剖切平面','Section axis':'剖切軸向','Flip side':'反向','Position':'位置',
 'Dimensions':'尺寸','Assemble':'合併組件','Compare finishes':'比較材質',
 'Left finish':'左側光澤','Right finish':'右側光澤','Divider':'分隔線',
 'Move divider':'移動分隔線','Drag to compare':'拖動比較','Line weight':'線條粗幼',
 'Back to NC-s projects':'返回 NC-s 精選作品',
 'Projects':'精選作品','3D Model Viewer':'3D 模型檢視器',
 'Export PNG':'匯出 PNG','Open model':'開啟模型','Open a local OBJ, GLB or glTF model':'開啟本機 OBJ、GLB 或 glTF 模型',
 'Model viewport':'模型檢視區',
 'Interactive model. Arrow keys orbit. Plus or minus zoom. F fits the view, space toggles rotation.':'互動模型。方向鍵可旋轉，加減鍵可縮放，F 鍵重設視角，空白鍵切換自動旋轉。',
 'Load built-in switch':'載入內建鍵軸','Auto-rotate (Space)':'自動旋轉（空白鍵）','Auto-rotate':'自動旋轉',
 'Spin':'旋轉','Pause':'暫停','Toggle grid':'顯示或隱藏網格','Camera controls':'相機控制',
 'Orbit (O)':'旋轉視角（O）','Orbit':'旋轉視角','Pan (P)':'平移（P）','Pan':'平移',
 'Zoom out':'縮小','Zoom in':'放大','Reset zoom':'重設縮放比例','Fit model (F)':'將模型置中（F）','Fit model':'將模型置中',
 'Drop an OBJ, GLB or glTF with its BIN files':'拖入 OBJ、GLB 或 glTF 及相關 BIN 檔案',
 'Inspector':'檢視面板','Restore default settings':'還原預設設定','Reset':'重設','Appearance':'外觀',
 'Render style':'渲染模式','Shaded':'著色','Clay':'素模','Wireframe':'線框','Keycap':'鍵帽','Colour':'顏色',
 'Surface finish':'材質光澤','Matte':'霧面','Satin':'緞面','Gloss':'亮面',
 'Light angle':'光線角度','Light intensity':'光源強度','Assembly':'組件','Show all':'全部顯示','Exploded view':'分解視圖',
 'Stem':'軸心','Top housing':'上蓋','Coil spring':'彈簧','Lower housing':'底座','Contacts':'金屬接點','Mesh':'網格',
 'Vermilion':'朱紅','Jade':'翡翠綠','Iris':'靛藍','Graphite':'石墨灰','Steel':'鋼藍','Original':'原色',
 'Supported files':'支援格式','Open a model':'開啟模型','Choose files':'選擇檔案','Close':'關閉',
 'Files stay on this device. Choose OBJ (up to 6 MB), GLB or glTF 2.0. Select a glTF and its BIN files together. The combined limit is 20 MB.':'模型只會在此裝置處理。可開啟 OBJ（最大 6 MB）、GLB 或 glTF 2.0。若 glTF 附有 BIN 檔案，請一併選取。檔案總大小上限為 20 MB。',
 'Up to 48,000 triangles and 30 mesh primitives. glTF imports geometry, normals, base colours and vertex colours. No textures, animation, skinning or mesh compression. OBJ loads geometry and normals only.':'最多支援 48,000 個三角形和 30 個網格圖元。glTF 會載入幾何、法線、基色和頂點顏色，不支援貼圖、動畫、骨架蒙皮或網格壓縮。OBJ 只載入幾何和法線。'
};
const messages={
 'select':['Choose one OBJ, GLB or glTF file.','請選取一個 OBJ、GLB 或 glTF 檔案。'],
 'limit':['Select up to 20 MB of files.','檔案總大小上限為 20 MB。'],
 'objlimit':['Choose an OBJ up to 6 MB.','OBJ 檔案大小上限為 6 MB。'],
 'buffer':['Select the glTF together with all matching BIN files. External URLs are not loaded.','請一併選取 glTF 和所需的 BIN 檔案。此檢視器不會連接外部網址。'],
 'extension':['Use an uncompressed glTF 2.0 triangle mesh with standard accessors.','請使用未壓縮且採用標準存取器的 glTF 2.0 三角網格。'],
 'skin':['Choose a static mesh without a skeleton.','請選擇沒有骨架的靜態網格。'],
 'parts':['Use a model with up to 30 mesh primitives.','請使用不多於 30 個網格圖元的模型。'],
 'triangles':['Use a mesh with up to 48,000 triangles.','請使用不多於 48,000 個三角形的網格。'],
 'empty':['No visible triangles found.','找不到可顯示的三角形。'],
 'invalid':['Could not read this model. Check the format and geometry.','無法讀取模型，請檢查檔案格式和幾何資料。']
};
const named=s=>zh&&Object.hasOwn(lexicon,s)?lexicon[s]:s;
const staticCopy=[];
for(const el of document.querySelectorAll('header *,main *,dialog *')){
  for(const n of el.childNodes){
    if(n.nodeType!==3||!Object.hasOwn(lexicon,n.nodeValue.trim()))continue;
    const orig=n.nodeValue;
    staticCopy.push(()=>{n.nodeValue=orig.replace(orig.trim(),named(orig.trim()))});
  }
  for(const attr of ['title','aria-label']){
    const orig=el.getAttribute(attr);
    if(orig&&Object.hasOwn(lexicon,orig))staticCopy.push(()=>el.setAttribute(attr,named(orig)));
  }
}
function language(){
  document.documentElement.lang=zh?'zh-Hant':'en';
  document.title=tr('Facet · 3D Model Viewer · NC-s','Facet · 3D 模型檢視器 · NC-s');
  document.querySelector('.projects').href='../?lang='+document.documentElement.lang+'#projects';
  staticCopy.forEach(change=>change());
  displayCamera($('camera').value);
  $('lang').textContent=tr('繁中','EN');
  $('lang').lang=tr('zh-Hant','en');
  $('lang').setAttribute('aria-label',tr('切換到繁體中文','Switch to English'));
  $('how').textContent=$('local').textContent;
  $('restrictions').textContent=$('limits').textContent;
  $('spin').lastElementChild.textContent=named(spin?'Pause':'Spin');
  $('toast').hidden=true;
  loadParts();syncParts();
  [...$('tones').children].forEach((b,j)=>pressed(b,j===state.tone));
}
on('lang',()=>{
  zh=!zh;
  window.NCSLang?.set(zh);
  language();
});

// Dimensions are taken from the visible, uncut geometry in scene space,
// never from the projected pixels. Undo the temporary fit applied at import.
function measure(){
  if(!state.measure)return;
  const box=F.bounds(model,state,true);
  $('collapse').hidden=state.explode===0||state.focus>=0;
  const format=v=>v===0?'0':v>=100000||v<.001?v.toExponential(2):String(Number(v.toPrecision(5)));
  [...$('readings').children].forEach((e,i)=>{
    e.lastElementChild.textContent=box?format(box.span[i]*(model.unitScale||1)):'—';
  });
  const target=state.focus>=0?partName(model.parts[state.focus]):
    state.explode>0?tr('Exploded extent','分解後的範圍'):tr('Visible parts','可見組件');
  $('bounds-caption').textContent=box?target+' · '+
    (model.imported?tr('File units','原檔單位'):tr('Model units','模型單位'))+
    (state.cut?tr(' · Before clipping',' · 剖切前'):''):tr('No visible parts.','沒有可見組件。');
}
function drawBounds(ctx,projection,width,height){
  const box=F.bounds(model,state,true);if(!box)return;
  const p=[];
  for(let n=0;n<8;n++){
    const q=projection(...box.lo.map((x,k)=>n&(1<<k)?box.hi[k]:x));
    p.push([q[0]*width,q[1]*height,q[2]]);
  }
  // Trace three coloured dimension axes at the nearest visible corner.
  let closest=0;
  for(let n=1;n<8;n++)if(p[n][2]>p[closest][2])closest=n;
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
  for(let n=0;n<8;n++)for(let k=0;k<3;k++){
    if(n&(1<<k))continue;
    const end=n|(1<<k),highlight=n===closest||end===closest;
    ctx.lineWidth=highlight?1.8:1;
    ctx.strokeStyle=highlight?['#da552f','#118560','#326cc1'][k]:'#1a344ea6';
    ctx.setLineDash(highlight?[]:[4,4]);
    ctx.beginPath();ctx.moveTo(p[n][0],p[n][1]);ctx.lineTo(p[end][0],p[end][1]);ctx.stroke();
  }
  ctx.restore();
}
function field(id,value){
  const e=$(id);e.value=value;
  e.style.setProperty('--filled',100*(e.value-e.min)/(e.max-e.min)+'%');
  $(id+'-value').textContent=e.value+'%';
}
// Each half keeps its own independent finish. Selecting a factory preset
// replaces that side's overrides. The other side remains untouched.
for(const id of ['leftFinish','rightFinish']){
  const custom=new Option('Custom','custom');
  custom.disabled=true;
  $(id).add(custom);
}
function syncMaterial(){
  $('material').hidden=state.mode!=='finish';
  $('edit-side').hidden=!state.compare;
  if(!state.compare)editB=false;
  const suffix=editB?'B':'';
  const source=state['custom'+suffix]||F.presets[state['finish'+suffix]];
  for(const id of ['roughness','specular'])field(id,source[id]);
  [...$('edit-side').children].forEach((b,i)=>pressed(b,Boolean(i)===editB));
  for(const select of [$('leftFinish'),$('rightFinish')]){
    select.querySelector('[value=custom]').textContent=named('Custom');
  }
  $('leftFinish').value=state.custom?'custom':state.finish;
  $('rightFinish').value=state.customB?'custom':state.finishB;
  for(const e of $('finish').children)pressed(e,!state.custom&&e.dataset.finish===state.finish);
}
[...$('edit-side').children].forEach((b,i)=>b.onclick=()=>{ editB=Boolean(i);syncMaterial() });
for(const id of ['roughness','specular']){
  $(id).oninput=()=>{
    const key=editB?'customB':'custom';
    state[key]={roughness:+$('roughness').value,specular:+$('specular').value};
    syncMaterial();
    request(true);
  };
}
function inspector(){
  for(const key of ['cut','measure','compare']){
    pressed($(key),state[key]);$(key+'-tools').hidden=!state[key];
  }
  $('divider').hidden=!state.compare;
  $('divider').style.left=state.split+'%';
  $('finish').hidden=state.compare||state.mode!=='finish';
  $('wire-tools').hidden=state.mode!=='wire';
  syncMaterial();
  syncSequence();
  if(state.compare){
    $('tone-row').hidden=true;
    for(const key of ['A','B']){
      const set=$('palette'+key);
      set.setAttribute('aria-label',key+' · '+$('tone-label').textContent);
      [...set.children].forEach((b,i)=>pressed(b,i===(key==='A'?state.tone:state.toneB)));
    }
  }else $('tone-row').hidden=false;
  field('splitAt',state.split);field('cutAt',state.cutAt);field('lineWidth',state.lineWidth);
  pressed($('flip'),state.flip);
  if(state.cut){
    const box=F.bounds(model,state);
    [...$('planes').children].forEach((e,k)=>{
      pressed(e,state.plane===k);
      e.disabled=!box||box.span[k]<1e-10;
    });
    const empty=!box||box.span[state.plane]<1e-10;
    $('cutAt').disabled=$('flip').disabled=empty;
    $('slice-note').hidden=!empty;
    $('slice-note').textContent=!box?tr('No visible parts.','沒有可見組件。'):tr('This axis is flat. Choose another.','這個軸向沒有厚度，請選擇另一軸。');
  }
  measure();
}
on('swap',()=>{
  [state.tone,state.toneB]=[state.toneB,state.tone];
  [state.finish,state.finishB]=[state.finishB,state.finish];
  [state.custom,state.customB]=[state.customB,state.custom];
  changeTone(state.tone);
});
for(const key of ['cut','measure','compare'])on(key,()=>{
  state[key]=!state[key];
  if(key==='compare'&&state.compare){if(state.finish===state.finishB&&state.tone===state.toneB)state.finishB=state.finish==='gloss'?'matte':'gloss';mode('finish')}
  if(key==='cut'&&state.cut){
    const box=F.bounds(model,state);
    if(box&&!box.span[state.plane])state.plane=box.span.indexOf(Math.max(...box.span));
  }
  inspector();request();
  if(key!=='measure'&&!model.imported){
    const route=key==='cut'?'#section':'#compare';
    if(state[key])setRoute(route);
    else if(location.hash===route)setRoute(state.cut?'#section':state.compare?'#compare':'');
  }
});
on('collapse',()=>{sequence=null;state.explode=0;sliders()});
on('flip',()=>{state.flip=!state.flip;inspector();request()});
[...$('planes').children].forEach((b,i)=>b.onclick=()=>{state.plane=i;inspector();request()});
$('leftFinish').onchange=e=>{editB=false;surface(e.target.value)};
$('rightFinish').onchange=e=>{editB=true;state.customB=null;state.finishB=e.target.value;inspector();request()};
$('cutAt').oninput=e=>{state.cutAt=Number(e.target.value);field('cutAt',state.cutAt);request(true)};
$('lineWidth').oninput=e=>{state.lineWidth=Number(e.target.value);field('lineWidth',state.lineWidth);request(true)};
function splitAt(value){
  state.split=F.clamp(Math.round(value),5,95);
  field('splitAt',state.split);
  $('divider').style.left=state.split+'%';
  request(true);
}
$('splitAt').oninput=e=>splitAt(+e.target.value);
const handle=$('handle');

handle.onpointermove=e=>{
  if(!handle.hasPointerCapture(e.pointerId))return;
  const r=cv.getBoundingClientRect();splitAt(100*(e.clientX-r.left)/r.width);
};
handle.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();
  splitAt(({ArrowLeft:state.split-1,ArrowRight:state.split+1,Home:5,End:95})[e.key]);
};
let handleInitial=50;
handle.onpointerdown=e=>{handleInitial=state.split;handle.setPointerCapture(e.pointerId)};
handle.onclick=e=>{if(e.detail===0||handleInitial===state.split)splitAt(50)};
handle.ondblclick=()=>splitAt(50);

function notify(msg){
  clearTimeout(toasty);$('toast').textContent=msg;$('toast').hidden=false;
  toasty=setTimeout(()=>$('toast').hidden=true,3200);
}
function axes(){
  const ctx=$('axes').getContext('2d'), rotate=F.camera(state.yaw,state.pitch);
  ctx.clearRect(0,0,200,200);
  const list=[['X','#e05c36',...rotate(1,0,0)],['Y','#349773',...rotate(0,1,0)],['Z','#4b7bbf',...rotate(0,0,1)]];
  list.sort((a,b)=>a[4]-b[4]);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 24px Arial';ctx.lineWidth=4;
  for(const [name,color,x,y] of list){
    ctx.strokeStyle=color;ctx.fillStyle=color;
    ctx.beginPath();ctx.moveTo(100,100);ctx.lineTo(100+57*x,100+57*y);ctx.stroke();
    ctx.beginPath();ctx.arc(100+62*x,100+62*y,18,0,2*Math.PI);ctx.fill();
    ctx.fillStyle='white';ctx.fillText(name,100+62*x,101+62*y);
  }
}
function draw(ctx,ww,hh,quick,save=false){
  const screenW=stage.clientWidth, screenH=stage.clientHeight;
  const topPad=model.imported?102:screenW<540?72:screenW<790?52:28;
  const bottomPad=screenW<540?77:screenW<825?83:76;
  const dpi=hh/screenH;
  const boxH=Math.max(1,screenH-topPad-bottomPad);
  const boxW=Math.min(screenW,Math.round(boxH*1.65));
  const scale=Math.min(quick?.96:2.2,Math.sqrt((quick?320000:2150000)/(screenW*screenH)));
  const rw=Math.max(1,Math.round(screenW*scale)),rh=Math.max(1,Math.round(screenH*scale));
  const centered={...state,fitWidth:boxW*scale,fitHeight:boxH*scale,panY:state.panY+(topPad-bottomPad)/(2*screenH)};
  const data=renderer.frame(model,centered,rw,rh);
  if(buffer.width!==rw||buffer.height!==rh){buffer.width=rw;buffer.height=rh}
  pix.putImageData(new ImageData(data.data,rw,rh),0,0);
  ctx.clearRect(0,0,ww,hh);
  if(save){ctx.fillStyle='#edf0f3';ctx.fillRect(0,0,ww,hh)}
  layout={x:0,y:0,w:screenW,h:screenH};
  ctx.save();ctx.scale(dpi,dpi);
  const visible=model.parts.some((p,i)=>!(state.hidden&(1<<i)));
  if(visible){
    const a=Math.min(boxW*.26,boxH*.23)*state.zoom;
    const bottom=topPad+boxH*(.905+state.panY*screenH/boxH);
    ctx.save();ctx.translate(screenW*(.5+state.panX),bottom);
    ctx.scale(a,a*.15);
    const sh=ctx.createRadialGradient(0,0,.08,0,0,1);
    sh.addColorStop(0,'#1c293833');sh.addColorStop(.45,'#1c29381a');sh.addColorStop(1,'#1c293800');
    ctx.fillStyle=sh;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(buffer,0,0,screenW,screenH);
  if(state.measure)drawBounds(ctx,data.project,screenW/rw,screenH/rh);
  if(save&&state.compare){
    const splitX=state.split*screenW/100;
    ctx.strokeStyle='#263442a8';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(splitX,0);ctx.lineTo(splitX,screenH);ctx.stroke();
  }
  ctx.restore();
}
// Interpolate the separation in model space. The renderer transforms actual
// vertices, so measurements, depth and part picking follow the same pose.
function syncSequence(){
  for(const [id,target] of [['join',0],['spread',1]]){
    const b=$(id);
    const active=sequence?.target===target;
    const label=named(active?'Pause':target?'Explode':'Assemble');
    if(b.lastChild.nodeValue!==label){
      b.firstElementChild.innerHTML=icon(active?'pause':id);
      b.lastChild.nodeValue=label;
    }
    b.classList.toggle('playing',active);
    b.disabled=!sequence&&state.explode===target;
  }
}
function animateTo(target){
  if(model.parts.length<2)return;
  if(!model.imported&&!state.compare&&!state.cut)setRoute(target?'#assembly':'');
  if(sequence?.target===target)sequence=null;
  else if(reduce.matches||target===state.explode){
    sequence=null;
    state.explode=target;
  }else {
    const distance=Math.abs(state.explode-target);
    sequence={target,from:state.explode,duration:Math.max(340,distance*1800),start:null};
  }
  sliders();
}
on('join',()=>animateTo(0));
on('spread',()=>animateTo(1));
function updateSequence(now){
  if(!sequence)return;
  sequence.start??=now;
  const t=reduce.matches?1:F.clamp((now-sequence.start)/sequence.duration);
  state.explode=sequence.from+(sequence.target-sequence.from)*(t*t*(3-2*t));
  if(t===1){
    state.explode=sequence.target;
    sequence=null;
    syncSequence();
  }
  field('explode',Math.round(100*state.explode));
  measure();
}
function displayCamera(name){
  $('camera').value=name;
  $('camera-label').textContent=$('camera').selectedOptions[0].textContent;
}
$('camera').onchange=e=>{
  const choice=e.target.value;
  const angles=F.cameras[choice];
  if(!angles)return;
  play(false);
  state.panX=state.panY=0;
  [state.yaw,state.pitch]=angles;
  displayCamera(choice);
  setZoom(1);
};
function render(now){
  waiting=0;
  if(spin&&last)state.yaw+=Math.min(66,now-last)*.00052;
  updateSequence(now);
  last=now;
  const quick=spin||sequence||touches.size||Boolean(idle);
  const scale=Math.min(2,Math.max(1,devicePixelRatio||1));
  const w=Math.round(cv.clientWidth*scale),h=Math.round(cv.clientHeight*scale);
  if(!w||!h)return;
  if(w!==cv.width||h!==cv.height){cv.width=w;cv.height=h}
  draw(g,w,h,quick);axes();
  if(spin||sequence)request();
}
function request(moving=false){
  if(moving){
    clearTimeout(idle);
    idle=setTimeout(()=>{idle=0;request()},130);
  }
  if(!waiting)waiting=requestAnimationFrame(render);
}
function play(value){
  spin=value;last=0;pressed($('spin'),spin);
  if(spin)displayCamera('free');
  $('spin').firstElementChild.innerHTML=icon(spin?'pause':'play');
  $('spin').lastElementChild.textContent=named(spin?'Pause':'Spin');
  request();
}
function setZoom(v){
  state.zoom=F.clamp(v,.35,3.2);
  $('zoom').textContent=Math.round(100*state.zoom)+'%';request(true);
}
function setTool(v){
  gesture=v;
  pressed($('pan'),v==='pan');pressed($('orbit'),v==='orbit');
  cv.classList.toggle('pan',v==='pan');
}
function mode(v){
  state.mode=v;
  if(v!=='finish'){
    state.compare=false;
    if(location.hash==='#compare')setRoute(state.cut?'#section':'');
  }
  inspector();
  for(let b of $('shading').children)pressed(b,b.dataset.mode===v);
  request();
}
function syncParts(){
  inspector();
  $('show').disabled=!state.hidden&&state.focus<0;
  let count=0,n=0;
  model.parts.forEach((p,i)=>{
    const hidden=state.hidden&(1<<i);
    if(!hidden){n++;count+=p.faces.length/4}
    const row=partRows[i];
    row.classList.toggle('active',state.focus===i);row.classList.toggle('muted',!!hidden);
    pressed(row.firstChild,state.focus===i);
    const solo=row.querySelector('.solo');
    const soloed=model.parts.length>1&&state.hidden===(((1<<model.parts.length)-1)^(1<<i));
    pressed(solo,soloed);
    solo.title=soloed?named('Show all'):tr('Isolate ','單獨顯示')+partName(p);
    solo.setAttribute('aria-label',solo.title);
    row.lastChild.innerHTML=icon(hidden?'off':'eye');
    row.lastChild.title=(hidden?tr('Show ','顯示'):tr('Hide ','隱藏'))+partName(p);
    row.lastChild.setAttribute('aria-label',row.lastChild.title);
    let color=model.imported?(state.tone?F.finishes[state.tone]:(p.tint||F.palette.imported)):i===0?F.finishes[state.tone]:F.palette[p.material];
    row.querySelector('.part-dot').style.setProperty('--tone','rgb('+color.slice(0,3).join(',')+')');
  });
  $('triangles').textContent=count.toLocaleString('en-US')+tr(' tris',' 個三角形');
  $('parts-count').textContent=n+tr(n===1?' part':' parts',' 個組件');
  $('tree-count').textContent=n+' / '+model.parts.length;
  const counts=F.geometryCounts(model,state.hidden);
  document.querySelectorAll('#stats-info tbody tr').forEach((row,k)=>{
    row.cells[1].textContent=counts.visible[k].toLocaleString('en-US');
    row.cells[2].textContent=counts.total[k].toLocaleString('en-US');
  });
  $('selected-stats').hidden=state.focus<0;
  if(state.focus>=0){
    const part=model.parts[state.focus];
    $('selected-stats').textContent=partName(part)+' · '+(part.faces.length/4).toLocaleString('en-US')+tr(' triangles',' 個三角形');
  }
  request();
}
function toggleStats(open){
  $('stats-info').hidden=!open;
  $('stats').setAttribute('aria-expanded',String(open));
}
on('stats',()=>toggleStats($('stats-info').hidden));
function focus(i){
  if(i>=0)state.hidden&=~(1<<i);
  state.focus=(i===state.focus?-1:i);
  if(state.focus>=0){
    for(let el=partRows[i].parentElement;el!==$('assembly-panel');el=el.parentElement){
      if(el.tagName==='DETAILS')el.open=true;
    }
  }
  syncParts();
}
function changeTone(i){
  state.tone=i;
  [...$('tones').children].forEach((b,j)=>pressed(b,j===i));
  syncParts();mode('finish');
}
function partName(part){
  if(!model.imported||!model.format)return named(part.name);
  return zh?part.name.replace(/^Mesh (\d+)$/,'網格 $1'):part.name;
}
// A node can contain multiple primitives. Group them by node identity, not
// names, which can repeat in documents exported from modelling packages.
function partParent(part,index,branches){
  const path=model.imported?
    part.branch||[]:
    [[{id:0,name:tr('Actuator','按壓組件')}],
     [{id:1,name:tr('Switch core','鍵軸核心')}],
     [{id:2,name:tr('Base and contacts','底座與接點')} ]][Math.floor(index/2)];
  let parent=$('parts');
  for(const [depth,node] of path.entries()){
    if(!branches.has(node.id)){
      const branch=document.createElement('details');
      branch.className='branch';
      if(depth>=2)branch.classList.add('deep');
      const summary=document.createElement('summary');
      summary.textContent=node.name||tr('Node ','節點 ')+(node.id+1);
      summary.title=summary.textContent;
      branch.append(summary);
      branch.open=true;
      parent.append(branch);
      branches.set(node.id,branch);
    }
    parent=branches.get(node.id);
  }
  return parent;
}
function loadParts(){
  stage.classList.toggle('local',!!model.imported);
  $('model').textContent=model.name;
  $('model').title=model.name;
  $('kind').textContent=model.imported?tr('LOCAL ','本機 ')+(model.format||'OBJ'):tr('MECHANICAL SWITCH','機械鍵軸');
  $('restore').hidden=!model.imported;
  $('separation').hidden=model.parts.length<2;
  $('tone-label').textContent=model.imported?tr('Colour','顏色'):named('Keycap');
  $('hint').textContent=model.parts.length>1
    ? tr('Select a part to highlight it. Isolate a part or hide it with the eye.','點選組件以突出顯示。按方框單獨顯示，按眼睛切換可見狀態。')
    : tr('Select the mesh to highlight it. Your file stays on this device.','選取網格以突出顯示。檔案保留在本機。');
  if(model.spread)$('hint').textContent+=tr(' Separation follows the centre of each mesh.',' 分解方向以每個網格的中心計算。');
  $('parts').replaceChildren();
  partRows.length=0;
  const branches=new Map();
  model.parts.forEach((p,i)=>{
    const el=document.createElement('div');el.className='part';
    const b=document.createElement('button');b.className='select';b.innerHTML='<span class="part-dot"></span>';
    const caption=document.createElement('span');caption.className='part-title';caption.textContent=partName(p);b.title=caption.textContent;b.append(caption);b.onclick=()=>focus(i);
    const eye=document.createElement('button');eye.className='eye';eye.onclick=()=>{
      state.hidden^=(1<<i);if(state.focus===i)state.focus=-1;syncParts();
      if(state.hidden===(1<<model.parts.length)-1)notify(tr('All parts hidden. Choose Show all to restore.','已隱藏所有組件。按「全部顯示」還原。'));
    };
    const solo=document.createElement('button');
    solo.className='solo';
    solo.hidden=model.parts.length===1;
    solo.innerHTML=icon('isolate');
    solo.onclick=()=>{
      const mask=((1<<model.parts.length)-1)^(1<<i);
      state.hidden=state.hidden===mask?0:mask;
      state.focus=state.hidden?i:-1;
      syncParts();
    };
    el.append(b,solo,eye);
    partRows.push(el);
    partParent(p,i,branches).append(el);
  });
  $('tones').replaceChildren();$('paletteA').replaceChildren();$('paletteB').replaceChildren();
  const names=['Vermilion','Jade','Iris','Graphite'];
  if(model.imported)names[0]=model.format?'Original':'Steel';
  names.forEach((name,i)=>{
    const e=document.createElement('button');e.className='swatch';
    const rgb=(model.imported&&i===0?(model.parts[0].tint||F.palette.imported):F.finishes[i]).slice(0,3);
    e.style.setProperty('--tone','rgb('+rgb.join(',')+')');
    e.title=named(name);e.setAttribute('aria-label',e.title);
    e.onclick=()=>changeTone(i);$('tones').append(e);
    for(const side of ['A','B']){
      const chip=e.cloneNode(true);
      chip.setAttribute('aria-label',side+' · '+e.title);
      chip.onclick=()=>{if(side==='A')changeTone(i);else{state.toneB=i;inspector();request()}};
      $('palette'+side).append(chip);
    }
  });
}
function surface(v){
  state.custom=null;
  state.finish=v;inspector();
  request();
}
for(const e of $('finish').children)e.onclick=()=>{surface(e.dataset.finish);mode('finish')};
function sliders(){
  inspector();
  for(let k of ['explode','light','power']){
    const e=$(k);
    e.value=state[k]*(k==='explode'?100:1);
    e.style.setProperty('--filled',100*(e.value-e.min)/(e.max-e.min)+'%');
    $(k+'-value').textContent=e.value+(k==='light'?'°':'%');
  }
  request(true);
}
function fit(){
  state.panX=state.panY=0;
  state.yaw=F.defaults.yaw;state.pitch=F.defaults.pitch;
  displayCamera('studio');
  setZoom(1);play(false);
}
function reset(){
  sequence=null;
  editB=false;
  state={...F.defaults};
  if(model.imported){state.yaw=.39;state.pitch=.27;state.explode=0}
  toggleStats(false);
  $('hierarchy').open=!!model.imported;
  $('material').open=false;
  displayCamera(model.imported?'free':'studio');
  $('plate').hidden=false;pressed($('grid'),true);
  play(false);setTool('orbit');setZoom(1);surface(F.defaults.finish);changeTone(0);sliders();
}
on('spin',()=>play(!spin));on('reset',()=>{setRoute('');reset()});on('fit',fit);
on('grid',()=>{$('plate').hidden=!$('plate').hidden;pressed($('grid'),!$('plate').hidden)});
on('plus',()=>setZoom(state.zoom+.1));on('minus',()=>setZoom(state.zoom-.1));
on('zoom',()=>setZoom(1));
on('show',()=>{state.focus=-1;state.hidden=0;syncParts()});
on('orbit',()=>setTool('orbit'));on('pan',()=>setTool('pan'));
for(const e of $('shading').children)e.onclick=()=>mode(e.dataset.mode);
for(let k of ['explode','light','power'])$(k).oninput=e=>{
  if(k==='explode')sequence=null;
  state[k]=Number(e.target.value)/(k==='explode'?100:1);sliders();
};
cv.addEventListener('wheel',e=>{
  e.preventDefault();setZoom(state.zoom*Math.exp(-F.clamp(e.deltaY*.0014,-.28,.28)));
},{passive:false});
function pinch(){
 const [a,b]=[...touches.values()];return Math.hypot(a.x-b.x,a.y-b.y);
}
cv.onpointerdown=e=>{
  cv.setPointerCapture(e.pointerId);
  if(spin)play(false);
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY,travel:0});
  if(touches.size>1)touches.forEach(p=>p.travel=10);
};
cv.onpointermove=e=>{
  const p=touches.get(e.pointerId);if(!p)return;
  let dist=touches.size===2?pinch():0;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;
  p.x=e.clientX;p.y=e.clientY;p.travel+=Math.abs(dx)+Math.abs(dy);
  if(touches.size===2){if(dist>0)setZoom(state.zoom*pinch()/dist);return}
  if(gesture==='pan'||e.shiftKey||e.buttons===2){
    state.panX=F.clamp(state.panX+dx/cv.clientWidth,-.65,.65);
    state.panY=F.clamp(state.panY+dy/cv.clientHeight,-.55,.55);
  }else{
    state.yaw-=dx*.009;state.pitch=F.clamp(state.pitch+dy*.009,-Math.PI/2,Math.PI/2);
    if((dx||dy)&&$('camera').value!=='free')displayCamera('free');
  }
  request();
};
function release(e){
 const p=touches.get(e.pointerId);
 touches.delete(e.pointerId);
 if(p&&p.travel<5&&e.type==='pointerup'&&layout&&gesture==='orbit'){
   const r=cv.getBoundingClientRect();
   const x=(p.x-r.left-layout.x)/layout.w,y=(p.y-r.top-layout.y)/layout.h;
   focus(x<0||x>=1||y<0||y>=1?-1:renderer.pick(x,y));
 }
 request();
}
cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=release;
cv.oncontextmenu=e=>e.preventDefault();
cv.onkeydown=e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  const k=e.key.toLowerCase();
  const cmds={arrowleft:()=>state.yaw+=.13,arrowright:()=>state.yaw-=.13,
    arrowdown:()=>state.pitch=F.clamp(state.pitch+.13,-1.53,1.53),
    arrowup:()=>state.pitch=F.clamp(state.pitch-.13,-1.53,1.53),
    '+':()=>setZoom(state.zoom+.1),'=':()=>setZoom(state.zoom+.1),'-':()=>setZoom(state.zoom-.1),
    f:fit,p:()=>setTool('pan'),o:()=>setTool('orbit'),' ':()=>play(!spin),escape:()=>focus(-1)};
  if(Object.hasOwn(cmds,k)){
    e.preventDefault();
    if(k.startsWith('arrow')){play(false);displayCamera('free')}
    cmds[k]();
    request(true);
  }
};
let readID=0;
async function openFiles(files){
  if(!files?.length)return;
  const rid=++readID;
  if($('choose').open)$('choose').close();
  try{
    const next=await window.readScene(Array.from(files));
    if(rid!==readID)return;
    if(next.parts.length>1)next.spread=F.spreadDirections(next.parts);
    setRoute('');
    model=next;loadParts();reset();notify(tr('Opened on this device. No files uploaded.','已在本機開啟模型，沒有上傳檔案。'));
  }catch(err){
    if(rid!==readID)return;
    const code=err?.message;
    const key=Object.hasOwn(messages,code)?code:
      /48,000/.test(code)?'triangles':/non-degenerate/.test(code)?'empty':'invalid';
    notify(tr(...messages[key]));
  }
}
on('import',()=>$('choose').showModal());
on('close',()=>$('choose').close());
$('choose').addEventListener('click',e=>{
  const b=$('choose').getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)$('choose').close();
});
on('browse',()=>$('file').click());
$('file').onchange=e=>{openFiles(Array.from(e.target.files));e.target.value=''};
on('restore',()=>{readID++;model=built;loadParts();reset()});
window.ondragover=e=>{e.preventDefault();$('drop').hidden=false};
window.ondragleave=e=>{if(!e.relatedTarget)$('drop').hidden=true};
window.ondrop=e=>{e.preventDefault();$('drop').hidden=true;openFiles(e.dataTransfer.files)};
on('download',()=>{
 const output=document.createElement('canvas');
 const ratio=Math.min(2400/cv.clientWidth,2400/cv.clientHeight);
 output.width=Math.round(cv.clientWidth*ratio);output.height=Math.round(cv.clientHeight*ratio);
 draw(output.getContext('2d'),output.width,output.height,false,true);
 output.toBlob(blob=>{
   if(!blob)return notify(tr('The browser could not create a PNG.','瀏覽器未能建立 PNG 圖片。'));
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);
   a.download=model.name.replace(/[^\w-]+/g,'-')+'.png';a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 });
});
function setRoute(hash){
  const address=new URL(location.href);
  address.hash=hash;
  if(address.href!==location.href)history.replaceState(history.state,'',address);
}
function visit(){
  // Share only a preset, never a user file or its local name.
  if(model.imported)return;
  reset();
  if(location.hash==='#assembly'){
    state.explode=0;
    $('hierarchy').open=true;
    animateTo(1);
  }else if(location.hash==='#section'){
    state.explode=0;
    state.cut=true;
    sliders();
  }else if(location.hash==='#compare'){
    state.compare=true;
    inspector();
  }
  document.querySelector('aside').scrollTop=0;
}
language();visit();
window.addEventListener('hashchange',visit);
window.addEventListener('load',()=>{
  // A fragment matching an inspector button should not scroll the model away.
  if(location.hash==='#compare'){
    window.scrollTo(0,0);
    document.querySelector('aside').scrollTop=0;
  }
});
new ResizeObserver(()=>request()).observe(stage);
})();
