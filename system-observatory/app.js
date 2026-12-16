(()=>{
'use strict';
const {services,routes,faults,generate,sample,status,metric,objective,breakdown}=window.Observatory;
const $=id=>document.getElementById(id);
const all=sel=>Array.from(document.querySelectorAll(sel));
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const clock=(t,short=false)=>new Date((t+28800)*1000).toISOString().slice(11,short?16:19);
const pct=x=>x.toFixed(2);
const colors=['#58e5c1','#b09bff','#85b8ff'];
const dialog=$('overlay');
const requestedLanguage = new URLSearchParams(location.search).get('lang');
let zh = requestedLanguage === 'zh-Hant' || requestedLanguage === 'zh';
if (window.NCSLang) zh = window.NCSLang.zh;
else if (!requestedLanguage) {
  try { zh = localStorage.getItem('language') === 'zh' } catch {}
}
const tr=(en,cn)=>zh?cn:en;
const txt=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text};
const cnService=['把請求分送到對應服務。','驗證工作階段，透過 Redis 更新登入狀態。','透過 Redis 快取或 Postgres 提供商品資料。','驗證購物車，把訂單寫入 Postgres。','快取工作階段和熱門商品。','儲存訂單和完整商品資料。'];
const cnFault={cache:['快取飽和','Redis 讀取變慢，工作階段和商品快取請求可能逾時。'],query:['慢查詢','Postgres 正在等候資料列解鎖，商品查詢和訂單請求都會變慢。'],queue:['結帳服務過載','訂單佇列已滿，Checkout 在連接 Postgres 前已拒絕部分請求。']};
const faultTitle=key=>tr(faults[key].title,cnFault[key][0]);
const faultNote=key=>tr(faults[key].detail,cnFault[key][1]);
const info=i=>tr(services[i][2],cnService[i]);
const stateLabel=state=>tr(state,{fault:'故障',affected:'受影響',healthy:'正常'}[state]);
const sites=[[16,50],[50,18],[50,50],[50,82],[84,34],[84,66]];
const edges=[[0,1],[0,2],[0,3],[1,4],[2,4],[2,5],[3,5]];
let t,span=300,paused=false,selected=0,mode='',history=[],latest,logs=[],hover=null,selectedRows=[];
let share=0,incidents=[],ongoing=null,view='overview',replayTimer,route=3,cycle=0;
let guide=-1,guideTrace=null,guidePaused=false;
function drawGuide(){
  $('guide').hidden=guide<0;
  $('guideToggle').setAttribute('aria-pressed',guide>=0);
  if(guide<0)return;
  const task=guideTrace;
  const source=mode?services[faults[mode].source][0]:'';
  const lastIncident=incidents[0];
  const points=lastIncident?.frames;
  const heading=[
    tr('Diagnose a simulated incident','模擬故障排查'),
    tr('Follow the affected services','追查受影響的服務'),
    tr('Inspect the slow request','檢視緩慢的請求'),
    tr('Remove the cause','排除故障源頭'),
    tr('Check recovery','確認服務恢復')
  ];
  const action=[
    tr('Start scenario','開始模擬'),tr('Trace impact','追查影響'),tr('Open waterfall','開啟瀑布圖'),
    share?tr('Roll back','回滾'):tr('Restore service','還原服務'),tr('Replay incident','重播事故')
  ];
  let help;
  if(guide===0){
    help = {
      query:tr('Orders are slow, but sign-in still works. Follow the longest span to find what’s blocking orders.', '下單緩慢，登入卻正常。追蹤耗時最長的環節，找出阻塞訂單的原因。'),
      queue:tr('Some checkouts fail before reaching storage. Find the missing span and restore the queue.', '部分結帳請求在讀寫資料前已失敗。找出缺少的環節並恢復佇列。'),
      cache:tr('Sign-in and the product list both slow down. Find their shared dependency.', '登入和商品清單同時變慢。找出兩者共用的服務。'),
      canary:tr('Send 25% of checkout traffic to a new build. Compare both versions and verify a rollback.', '把四分之一的結帳請求送到新版，比較兩個版本並驗證回滾效果。')
    }[$('scenario').value];
  }
  if(guide===1)help=tr('The map marks '+source+' in red and its callers in amber. Capture an affected request to find the delay.','圖中紅色為 '+source+'，琥珀色為受影響的上游服務。擷取一個受影響的請求，找出耗時的位置。');
  if(guide===2)help=routes[task.route].slice(0,2).join(' ')+' · '+task.total+' ms. '+tr('The waterfall separates each service’s own work from time spent waiting for its dependencies.','打開瀑布圖，比較各段耗時及服務本身的處理時間。');
  if(guide===3){
    const {self}=breakdown(task).find(part=>part.service===faults[mode].source);
    help=tr(source+' spent '+self+' ms on its own work. '+(share?'Roll back v1.1 to compare Checkout builds.':'Restore the service and compare Gateway P95.'),source+' 自身耗時 '+self+' 毫秒。'+(share?'回滾 v1.1 並比較兩個版本的 Checkout。':'還原服務後比較 Gateway P95。'));
  }
  if(guide===4)help=tr('Gateway P95 before, at peak and after recovery','Gateway P95 事故前、峰值及還原後')+' · '+points[0].p95+' → '+lastIncident.peak+' → '+points.at(-1).p95+' ms. '+tr('Misses remain in the SLO window until they age out.', '未達標的請求會保留至時窗結束。');
  txt('guideStep','0'+(guide+1)+' / 05');
  txt('guideTitle',heading[guide]);
  txt('guideText',help);
  txt('guideNext',action[guide]);
  $('scenario').hidden=guide!==0;
  $('guide').style.setProperty('--progress',(guide+1)*20+'%');
}
$('scenario').onchange=drawGuide;
function exitGuide(){
  if(guide>=0 && location.hash==='#guide')window.history.replaceState(null,'',location.pathname+location.search);
  if(guidePaused)paused=false;
  guidePaused=false;guide=-1;guideTrace=null;
}
function focusGuide(){
  $('guideNext').focus({preventScroll:true});
  $('guide').scrollIntoView({block:'nearest',behavior:'instant'});
}
$('guideToggle').onclick=()=>{
  if(guide>=0){exitGuide();draw(true);return}
  guide=mode?1:0;
  switchView('overview');select(0);
  if(!guide)$('scenario').focus({preventScroll:true});else focusGuide();
};
$('guideClose').onclick=()=>{exitGuide();draw(true);$('guideToggle').focus({preventScroll:true})};
$('guideNext').onclick=()=>{
  if(guide===0){
    const key=$('scenario').value;
    guide=1;
    if(key==='canary'){transition('queue',25,true)}else transition(key,0,true);
  }else if(guide===1){
    const candidate=()=>latest.traces.filter(r=>r.affected).sort((a,b)=>
      (mode==='queue'?a.spans.length-b.spans.length:0)||b.total-a.total)[0];
    let found=candidate();
    // A small canary may get no orders in a specific second.
    for(let k=0;k<12&&!found;k++){t++;capture();found=candidate()}
    if(!found){txt('guideText',tr('No matching request. Try the next sample.','沒有符合的請求，請再試下一個樣本。'));return}
    guideTrace={...found,mode};
    guidePaused=!paused;paused=true;guide=2;route=found.route;
    $('endpoint').value=String(route);
    switchView('architecture');select(faults[mode].source);
  }else if(guide===2){
    guide=3;drawGuide();trace(guideTrace);
    const next=document.createElement('button');
    next.className='btn accent';next.id='guideContinue';
    next.textContent=tr('Continue diagnosis','繼續排查');
    next.onclick=()=>{dialog.close();focusGuide()};
    $('content').append(next);return;
  }else if(guide===3){
    guidePaused=false;guide=4;
    const wasRelease=!!share;
    transition('',0,true);
    switchView(wasRelease?'releases':'incidents');
  }else if(guide===4){
    exitGuide();switchView('incidents');
    const play=$('timeline').querySelector('.btn[data-replay="0"]');
    if(play){play.focus({preventScroll:true});play.click()}
    return;
  }
  focusGuide();
};
function drawImpact(){
  const el=$('impact');
  el.hidden=view!=='architecture'&&!mode;
  if(el.hidden)return;
  const list=(i)=>i.map(n=>services[n][0]).join(' · ');
  const parents=edges.filter(([a,b])=>b===selected).map(([a])=>a);
  const calls=edges.filter(([a,b])=>a===selected).map(([,b])=>b);
  const lines=[];
  const line=(label,value)=>'<div><span>'+label+'</span><b>'+value+'</b></div>';
  if(parents.length)lines.push(line(tr('Called by','上游服務'),list(parents)));
  if(calls.length)lines.push(line(tr('Calls','下游服務'),list(calls)));
  if(mode){
    const source=faults[mode].source;
    const affected=services.map((_,i)=>i).filter(i=>status(i,mode)==='affected');
    const count=latest.traces.filter(r=>r.affected).length;
    lines.push(line(tr('Impact from '+services[source][0],'受 '+services[source][0]+' 影響'),list(affected)));
    lines.push(line(tr('Affected requests','受影響請求'),count+' / '+latest.traces.length+tr(' this second','（本秒）')));
  }
  el.innerHTML=lines.join('');
}
function drawComparison(){
  const el=$('comparison'),release=incidents.find(event=>event.release);
  el.hidden=!release;if(!release)return;
  const before=release.frames[0],pair=release.pair,end=release.end?release.frames.at(-1):null;
  const row=(label,time,n,delay,rate)=>'<div><span>'+label+'</span><strong>'+(n?delay+' ms':'—')+'</strong><small>'+(n?pct(rate)+'% · '+n+' req':'—')+'</small><time>'+(n?clock(time):tr('Pending','等候中'))+'</time></div>';
  const fromPoint=(label,s)=>row(label,s?.t,s?.orders,s?.check,s?.checkErrors);
  const fromPair=(label,s)=>row(label,pair?.t,s?.n,s?.p95,s?.rate);
  const change=pair?pair.canary.p95-pair.stable.p95:0;
  const note=pair?tr('Last paired sample at '+pair.share+'% rollout. Canary P95 vs stable ','最近一次同秒比較，新版流量 '+pair.share+'%。測試版 P95 相對穩定版 ')+(change>0?'+':'')+change+' ms.':tr('Waiting for both builds to receive requests.','等待兩個版本同時收到請求。');
  el.innerHTML='<h3>'+tr('Checkout P95 · Error rate · HKT','Checkout P95 · 錯誤率 · 香港時間')+'</h3><div class="compare-rows">'+
    fromPoint(tr('Before','部署前'),before)+fromPair(tr('Stable v1.0','穩定版 v1.0'),pair?.stable)+
    fromPair(tr('Canary v1.1','測試版 v1.1'),pair?.canary)+fromPoint(tr('After rollback','回滾後'),end)+
    '</div><p class="hint">'+note+'</p>';
}

function log(en,cn){
  logs.unshift({t,en,cn});logs.length=Math.min(logs.length,40);
  txt('eventCount',logs.length);
}
function record(){
  const s=latest.stats[0];
  const check=latest.stats[3];
  return {t,share,key:mode,p95:s.p95,p99:s.p99,rate:s.rate,misses:s.misses,check:check.p95,orders:check.n,checkErrors:check.rate,n:s.n};
}
function capture(){
  latest=sample(generate(t),mode,true,share);
  history.push({t,stats:latest.stats});
  if(history.length>900)history.shift();
  if(ongoing){
    const frames=ongoing.frames;
    const point=record();
    if(share>0&&share<100){
      const stable=versionStats('1.0'),canary=versionStats('1.1');
      if(stable.n&&canary.n)ongoing.pair={t,share,stable,canary};
    }
    if (mode) {
      ongoing.requests += point.n;
      ongoing.misses += point.misses;
      if (point.p95 > ongoing.peak) {
        ongoing.peak = point.p95;
        ongoing.peakTime = point.t;
      }
    }
    frames.push(point);
    if(frames.length>480){
      ongoing.frames=frames.filter((v,i)=>i===0||i===frames.length-1||i%2===0||v.share!==frames[i-1].share||v.key!==frames[i-1].key||v.t===ongoing.peakTime);
    }
  }
}
function reset(){exitGuide();route=3;$('endpoint').value=String(route);
  paused=false;selected=0;mode='';hover=null;share=0;
  history=[];logs=[];incidents=[];ongoing=null;cycle=0;
  $('target').value='990';
  $('scenario').value='query';
  span = 300;
  all('[data-span]').forEach(el=>el.setAttribute('aria-pressed',Number(el.dataset.span)===span));
  t=Math.floor(Date.now()/1000);
  for(let i=t-899;i<t;i++)history.push({t:i,stats:sample(generate(i),'',false).stats});
  capture();
  log('Simulation started','開始模擬');
  $('traceFilter').value='all';$('service').value='0';
  draw(true);
}
function step(){
  if(paused)return;
  t++;capture();draw();
}
function select(i){
  if(view==='architecture'&&!routeNodes().includes(i)){
    const candidates=routes.map((r,k)=>k).filter(k=>routes[k].slice(2).includes(i));
    route=candidates.find(k=>mode&&routes[k].slice(2).includes(faults[mode].source))??candidates[0]??route;
    $('endpoint').value=String(route);
  }
  selected=i;hover=null;$('service').value=String(i);draw(true);
}
function routeNodes(){
  return [0,...routes[route].slice(2)];
}
$('nodes').innerHTML=services.map(([name,glyph],i)=>
'<button class="node" id="node'+i+'" data-node="'+i+'" style="--x:'+sites[i][0]+'%;--y:'+sites[i][1]+'%"><span class="health"></span><span class="glyph">'+icon(glyph)+'</span><strong>'+name+'</strong><small></small></button>').join('');
$('service').innerHTML=services.map(([name],i)=>'<option value="'+i+'">'+name+'</option>').join('');
$('service').onchange=e=>select(Number(e.target.value));
$('nodes').onclick=e=>{const b=e.target.closest('button');if(b)select(Number(b.dataset.node))};
function wires(){
  const w=$('network').clientWidth,h=$('network').clientHeight;
  if(!w||!h)return;
  const nodes=routeNodes();
  const html=edges.map(([a,b],idx)=>{
    const [x,y]=sites[a], [end,last]=sites[b];
    const offset=$('node0').offsetWidth/2;
    const ax=x*w/100+offset-1,bx=end*w/100-offset+1,mid=(ax+bx)/2;
    const d='M'+ax+' '+y*h/100+' C'+mid+' '+y*h/100+' '+mid+' '+last*h/100+' '+bx+' '+last*h/100;
    if(view==='architecture'&&(!nodes.includes(a)||!nodes.includes(b)))return '<path d="'+d+'" class="pipe faint"/>';
    const trouble=mode&&(faults[mode].source===b||status(b,mode)==='affected');
    return '<path d="'+d+'" class="pipe"/><path d="'+d+'" pathLength="100" class="packet" style="animation-delay:-'+(.64*idx)+'s;stroke:'+(trouble?'#ff967a':colors[0])+'"/>';
  }).join('');
  if($('wires').dataset.last!==html){$('wires').innerHTML=html;$('wires').dataset.last=html}
}
  function curve(values,width,height,ceiling,x0=0,y0=0){
    return values.map((v,i)=>(i?'L':'M')+(x0+i*width/Math.max(values.length-1,1)).toFixed(1)+' '+(y0+height-height*v/ceiling).toFixed(1)).join('');
  }
  function gradient(id,tone){
    return '<defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+tone+'" stop-opacity=".23"/><stop offset="1" stop-color="'+tone+'" stop-opacity=".01"/></linearGradient></defs>';
  }
  function bins(data,key,res,avg=false){
    const n=Math.min(data.length,res),out=[];
    for(let i=0;i<n;i++){
      const start=Math.floor(i*data.length/n),end=Math.floor((i+1)*data.length/n);
      let value=0;
      for(let j=start;j<end;j++){
        const v=data[j].stats[selected][key];
        value=avg?value+v:Math.max(v,value);
      }
      out.push(avg?value/(end-start):value);
    }
    return out;
  }
  function spark(id,data,key,color,avg){
    const v=bins(data,key,50,avg);
    const max=Math.max(...v,.1);
    const floor=Math.min(...v)*.8;
    const d=curve(v.map(x=>x-floor),145,49,(max-floor)*1.04,0,2);
    $(id).innerHTML=gradient('g'+id,color)+'<path d="'+d+'L145 55H0Z" stroke="none" fill="url(#g'+id+')"/><path d="'+d+'" stroke="'+color+'" stroke-width="1.7" vector-effect="non-scaling-stroke"/>';
  }
  function drawPlot(){
    const data=history.slice(-span),w=$('graph').clientWidth,h=$('graph').clientHeight;
    if(w<100||h<80)return;
    const L=43,T=14,R=w-12,B=h-29,W=R-L,H=B-T;
    const points=data.map(x=>x.stats[selected]);
    const high=points.map(s=>s.p95),low=points.map(s=>s.p50),tail=points.map(s=>s.p99);
    const max=Math.max(...tail,12);
    const inc=[5,10,20,25,40,50,75,100,150,200,250,300,400,500,1000].find(n=>n*4>=max);
    const scale=inc*4;
    let out=gradient('area',colors[0]);
    for(let i=0;i<=4;i++){
      const y=B-H*i/4;
      out+='<text x="'+(L-9)+'" y="'+(y+4)+'" text-anchor="end">'+inc*i+'</text><path d="M'+L+' '+y+'H'+R+'" stroke="#283747" stroke-width="1" stroke-dasharray="3 4"/>';
    }
    const divisions=span===60 && W<300 ? 2 : 3;
    for(let i=0;i<=divisions;i++){
      const x=L+W*i/divisions;
      out+='<text x="'+x+'" y="'+(h-6)+'" text-anchor="'+(i===0?'start':i===divisions?'end':'middle')+'">'+clock(data[Math.round((span-1)*i/divisions)].t,span>60)+'</text>';
    }
    // Every point maps to the same second in the chart and tooltip.
    function path(vals) {
      return curve(vals,W,H,scale,L,T);
    }
    const d=path(high);
    out+='<path d="'+d+'L'+R+' '+B+'H'+L+'Z" stroke="none" fill="url(#area)"/>';
    for(const [vals,color,width] of [[tail,'#f3bf72',1.2],[high,colors[0],1.6],[low,colors[1],1.4]]){
      out+='<path d="'+path(vals)+'" stroke="'+color+'" stroke-width="'+width+'"/>';
      const y=B-H*vals[span-1]/scale;
      out+='<circle cx="'+R+'" cy="'+y+'" r="3.4" stroke="#101720" fill="'+color+'"/>';
    }
    const chart = $('graph');
    chart.setAttribute('aria-valuemax', String(span));
    const index = hover===null ? span-1 : Math.min(span-1,Math.max(0,Math.round((hover-L)/W*(span-1))));
    chart.setAttribute('aria-valuenow', String(index + 1));
    chart.setAttribute('aria-valuetext',clock(data[index].t)+' HKT · P50 '+low[index]+' ms · P95 '+high[index]+' ms · P99 '+tail[index]+' ms');
    $('hover').hidden=hover===null;
    if(hover!==null){

      const x=L+W*index/(span-1);
      out+='<path stroke="#9bb2cd" stroke-width="1" d="M'+x+' '+T+'V'+B+'"/>';
      [high,low,tail].forEach((values,i)=>out+='<circle cx="'+x+'" cy="'+(B-H*values[index]/scale)+'" r="4" stroke="#0b121c" fill="'+(i===2?"#f3bf72":colors[i])+'"/>');
      $('hover').innerHTML=clock(data[index].t)+' HKT<br><span style="color:#f3bf72">P99 '+tail[index]+' ms</span><br><span style="color:'+colors[0]+'">P95 '+high[index]+' ms</span><br><span style="color:'+colors[1]+'">P50 '+low[index]+' ms</span>';
      $('hover').style.left=Math.max(0,x>w-132?x-121:x+10)+'px';
    }
    $('plot').innerHTML=out;
  }
  const inspectTime=event=>{
    hover=event.clientX-$('graph').getBoundingClientRect().left;
    drawPlot();
  };
  const clearTime=()=>{hover=null;drawPlot()};
  $('graph').onpointerdown=$('graph').onpointermove=inspectTime;
  $('graph').onblur=clearTime;
  $('graph').onpointerleave=event=>{if(event.pointerType!=='touch')clearTime()};
  $('graph').onkeydown=event=>{
    const current = Number($('graph').getAttribute('aria-valuenow')) - 1;
    const keys = {ArrowRight:current+1, ArrowUp:current+1, ArrowLeft:current-1, ArrowDown:current-1, Home:0, End:span-1};
    if (!Object.hasOwn(keys,event.key)) return;
    event.preventDefault();
    hover=43+Math.min(span-1,Math.max(0,keys[event.key]))*($('graph').clientWidth-55)/(span-1);
    drawPlot();
  };

function traceDuration(r){return r.spans.find(s=>s[0]===selected)[2]}
function drawRows(force=false){
  if(!force&&($('traceRows').matches(':focus-within')||($('traceRows').matches(':hover')&&matchMedia('(hover:hover)').matches)))return;
  const filter=$('traceFilter').value;
  let rows=latest.traces.filter(r=>r.spans.some(s=>s[0]===selected));
  if(filter==='errors')rows=rows.filter(r=>r.status>=400);
  if(filter==='slow')rows.sort((a,b)=>traceDuration(b)-traceDuration(a));
  else rows.sort((a,b)=>Number(b.status>=400)-Number(a.status>=400)||Number(b.affected)-Number(a.affected));
  selectedRows=rows.slice(0,6).map(r=>({...r,mode:latest.mode}));
  txt('sampleInfo',services[selected][0]+' · '+tr(selectedRows.length+' of '+rows.length+' this second','本秒顯示 '+selectedRows.length+' / '+rows.length+' 筆'));
  $('traceRows').innerHTML=selectedRows.map((r,i)=>{
    const [method,path]=routes[r.route];
    const segments=r.spans.map((s,j)=>{
      const duration=s[2]-(r.spans[j+1]?.[2]||0);
      return '<i style="width:'+duration/r.total*100+'%;background:'+colors[j]+'"></i>';
    }).join('');
    return '<button class="trace cols" data-idx="'+i+'"><time>'+clock(r.t)+'</time><span class="id">'+r.id+'</span><span class="route"><span class="method '+(method==='POST'?'post':'')+'">'+method+'</span>'+path+'</span><span class="code '+(r.status>=400?'err':'')+'">'+r.status+'</span><span>'+traceDuration(r)+' ms</span><span class="breakdown">'+segments+'</span>'+icon('arrow')+'</button>';
  }).join('')||'<p>'+tr('No matching requests in this second.','這一秒沒有符合篩選條件的請求。')+'</p>';
}
const count = n => n.toLocaleString('en-US');
function drawBudget(series){
  const report = objective(series.map(frame => frame.stats[selected]), Number($('target').value));
  const { n, bad, allowance, left, compliance } = report;
  const breached = left < 0;
  txt('scope', services[selected][0]+' · '+span/60+tr(' min',' 分鐘'));
  txt('compliance', n ? compliance.toFixed(3)+'%' : '—');
  txt('met', tr(count(n-bad)+' of '+count(n)+' requests', count(n-bad)+' / '+count(n)+' 次請求'));
  txt('balance', !n ? '—' : breached ?
    tr(count(-left)+' over budget', '超出預算 '+count(-left)+' 次') :
    tr(count(left)+' remaining', '餘下 '+count(left)+' 次'));
  $('slo').classList.toggle('breached', breached);
  const ratio = allowance > 0 ? Math.max(0,left/allowance) : 0;
  $('slo').querySelector('.gauge i').style.width = (100*ratio)+'%';
  txt('used', tr(count(bad)+' misses · '+count(allowance)+' allowed', '未達標 '+count(bad)+' 次 · 容許 '+count(allowance)+' 次'));
  for(const level of [50,95,99])txt('roll'+level,n?report['p'+level]+' ms':'—');
}
$('target').onchange=()=>drawBudget(history.slice(-span));
function draw(force=false){
  const stats=latest.stats[selected], series=history.slice(-span);
  document.body.classList.toggle('degraded',!!mode);
  document.body.classList.toggle('paused',paused);
  txt('through',String(stats.n));txt('latency',String(stats.p95));txt('errors',pct(stats.rate));
  spark('speed',series,'n',colors[0],true);spark('timing',series,'p95',colors[1],true);spark('errorChart',series,'rate','#ff997d',true);
  txt('time',clock(t)+' HKT');
  txt('window',tr('Last '+span/60+' min · 1s samples','最近 '+span/60+' 分鐘 · 每秒取樣'));
  txt('tail',stats.p99+' ms');txt('high',stats.p95+' ms');txt('middle',stats.p50+' ms');
  txt('live',paused?tr('Paused','暫停'):tr('Simulated','模擬中'));
  if(force){
    $('toggle').innerHTML=icon(paused?'play':'pause')+(paused?tr('Resume','繼續'):tr('Pause','暫停'));
    txt('status',mode?tr('Degraded','效能下降'):tr('All systems healthy','所有服務正常'));
    $('inject').innerHTML=mode?icon('undo')+(share?tr('Roll back','回滾'):tr('Restore','還原')):icon('zap')+tr('Inject fault','注入故障');
    $('notice').hidden=!mode||guide>=0;
    if(mode){
      const f=faults[mode];
      $('notice').innerHTML=icon('error')+'<strong>'+(share?tr('Canary','新版流量')+' '+share+'% · ':'')+faultTitle(mode)+'</strong><span>'+faultNote(mode)+'</span><div class="grow"></div><button id="root">'+tr('Inspect ','檢視 ')+services[f.source][0]+'</button>';
      $('root').onclick=()=>{switchView('overview');select(f.source)};
    }
  }
  services.forEach(([name],i)=>{
    const node=$('node'+i),s=latest.stats[i],state=status(i,mode);
    node.className='node '+state+(view==='architecture'&&!routeNodes().includes(i)?' faint':'');
    node.setAttribute('aria-pressed',i===selected);
    node.setAttribute('aria-label',name+', '+stateLabel(state)+', P95 '+s.p95+tr(' milliseconds',' 毫秒'));
    node.querySelector('small').textContent=s.p95+' ms';
    node.title=name+' · '+stateLabel(state)+' · '+s.n+' req/s · '+s.errors+tr(' errors',' 次錯誤')+' · P95 '+s.p95+' ms';
  });
  txt('inspectorName',services[selected][0]);
  txt('inspectorText',info(selected));
  txt('sampleScope',services[selected][0]);
  if(view==='overview'||view==='architecture')wires();
  if(view==='overview'){
    drawPlot();
    drawBudget(series);
  }
  if(view==='releases')drawRelease();
  if(view==='architecture')drawArchitecture();
  if(view==='incidents')drawIncidents(force);
  drawImpact();if(force)drawGuide();drawRows(force);
}
function show(title,body,kind=''){
  txt('dialogTitle',title);
  $('content').innerHTML=body;dialog.dataset.type=kind;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function trace(r){
  const [method,path]=routes[r.route],issue=r.affected?faults[r.mode]:null;
  let content='<div class="summary"><strong>'+method+' '+path+'</strong><span class="code '+(r.status>=400?'err':'')+'">'+r.status+'</span><span>'+r.total+' ms</span>'+(r.build?'<span>v'+r.build+'</span>':'')+'</div>';
  content+='<p>'+clock(r.t)+' HKT · '+tr('Each span includes its downstream calls.','每段耗時包含呼叫下游服務的時間。')+'</p>';
  const steps = breakdown(r);
  const dominant = steps.reduce((best, step) => step.self > best.self ? step : best);
  const shareOf = ms => (ms * 100 / r.total).toFixed(1) + '%';
  content+='<div class="waterfallTop"><h3 class="flow-title">'+tr('Request waterfall','請求瀑布圖')+'</h3>'+
    '<button id="selfOnly" aria-pressed="false">'+tr('Self time only','只顯示自身耗時')+'</button></div>'+
    '<div class="waterfall"><div class="ruler"><span>0</span><span>'+Math.round(r.total/2)+'</span><span>'+r.total+' ms</span></div>';
  steps.forEach(({service, start, duration, self}, index) => {
    const source=issue?.source===service, tone=source?'#ff8a75':colors[index];
    content += '<button class="drawerline" data-step="'+index+'" aria-pressed="false" style="--tone:'+tone+'">'+
      '<span><span>'+services[service][0]+(source?tr(' · fault source',' · 故障源頭'):'')+'</span>'+
      '<strong data-full="'+duration+'" data-self="'+self+'">'+duration+' ms</strong></span>'+
      '<span class="track"><i style="margin-left:'+start/r.total*100+'%;width:'+duration/r.total*100+'%">'+
      '<b style="width:'+self/duration*100+'%"></b></i></span>'+
      '<small>+'+start+' ms · '+tr('Self ','自身 ')+self+' ms · '+shareOf(self)+'</small></button>';
  });
  const skipped = r.spans.length===2 && r.mode==='queue';
  content += '</div><div id="spanDetail" aria-live="polite"></div>'+
    '<p class="note">'+(skipped?tr('Checkout rejected the order before calling Postgres. No storage span was recorded.','Checkout 在呼叫 Postgres 前拒絕了訂單，因此沒有儲存服務的紀錄。'):
      issue?faultNote(r.mode):r.status>=400?tr('This simulated request hit an intermittent storage error.','這次模擬請求遇到間歇性的儲存服務錯誤。'):tr('The request completed successfully.','請求成功完成。'))+'</p>';
  show(tr('Trace ','請求 ')+r.id,content,'trace');
  const rows = all('.waterfall .drawerline');
  function inspect(index){
    const { service, duration, self } = steps[index];
    const wait = duration-self;
    rows.forEach((row,i) => row.setAttribute('aria-pressed',i===index));
    const suffix = wait ? tr(' + '+wait+' ms waiting for ', ' + '+wait+' ms 等候 ')+services[steps[index+1].service][0] : '';
    txt('spanDetail', services[service][0]+' · '+duration+' ms = '+self+tr(' ms self',' ms 自身耗時')+suffix);
  }
  rows.forEach((row,i) => row.onclick=()=>inspect(i));
  inspect(steps.indexOf(dominant));
  $('selfOnly').onclick=()=>{
    const selfOnly = document.querySelector('.waterfall').classList.toggle('self-only');
    $('selfOnly').setAttribute('aria-pressed',selfOnly);
    for(const value of all('.drawerline strong'))value.textContent=(selfOnly?value.dataset.self:value.dataset.full)+' ms';
  };
}
$('traceRows').onclick=e=>{const b=e.target.closest('button');if(b)trace(selectedRows[Number(b.dataset.idx)])};
$('traceFilter').onchange=()=>drawRows(true);
$('traceRows').addEventListener('focusout',()=>setTimeout(()=>drawRows(),0));
$('dismiss').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
dialog.addEventListener('close',()=>clearInterval(replayTimer));
$('toggle').onclick=()=>{guidePaused=false;paused=!paused;log(paused?'Stream paused':'Stream resumed',paused?'暫停模擬':'繼續模擬');draw(true)};
$('log').onclick=()=>show(tr('Activity','活動紀錄'),'<p>'+tr('Latest simulation events in Hong Kong time.','最近的模擬事件，時間以香港時間為準。')+'</p>'+logs.map(e=>'<div class="event"><time>'+clock(e.t)+'</time><strong>'+tr(e.en,e.cn)+'</strong></div>').join(''));
function transition(key='',next=0,guided=false){if(!guided)exitGuide();
  if(!key&&!mode)return;
  if(dialog.open)dialog.close();
  if(!mode){
    ongoing={id:++cycle,start:t+1,key,release:!!next,frames:[record()],peak:0,requests:0,misses:0,actions:[]};
    incidents.unshift(ongoing);incidents.length=Math.min(incidents.length,12);
  }
  const previous=share;
  mode=key;paused=false;selected=0;share=next;
  $('service').value='0';$('traceFilter').value='all';
  t++;capture();
  const en=next?'Checkout v1.1 · '+next+'%':previous?'Rolled back to v1.0':key?faults[key].title+' started':'Service restored';
  const cn=next?'Checkout v1.1 流量 '+next+'%':previous?'回滾至 v1.0':key?cnFault[key][0]+'開始':'服務已還原';
  log(en,cn);
  ongoing.actions.push({t,en,cn});
  if(!mode){ongoing.end=t;ongoing=null}
  if(['#slow-queries','#cache-saturation','#checkout-overload','#canary','#waterfall'].includes(location.hash)&&!mode&&!routing){
    try{window.history.replaceState(null,'',location.pathname+location.search)}catch{}
  }
  draw(true);
}
$('inject').onclick=()=>{
  if(mode)return transition();
  show(tr('Inject a fault','注入故障'),'<p>'+tr('Choose a scenario to resume the local simulation and observe the effects on upstream services.','選擇情境繼續模擬，觀察故障如何影響上游服務。')+'</p>'+Object.entries(faults).map(([id,f])=>'<button class="choice" data-mode="'+id+'">'+icon(services[f.source][1])+'<span><strong>'+faultTitle(id)+'</strong><small>'+faultNote(id)+'</small></span>'+icon('arrow')+'</button>').join(''));
};
$('content').onclick=e=>{const b=e.target.closest('[data-mode]');if(b)transition(b.dataset.mode)};
$('reset').onclick=()=>{reset();switchView('overview');try{window.history.replaceState(null,'',location.pathname+location.search)}catch{}};
all('[data-span]').forEach(b=>b.onclick=()=>{
  all('[data-span]').forEach(s=>s.setAttribute('aria-pressed',s===b));
  span=Number(b.dataset.span);hover=null;draw(true);
});
function switchView(name){
  view=name;
  all('[data-view]').forEach(b=>b.setAttribute('aria-pressed',name===b.dataset.view));
  $('panels').hidden=!['overview','architecture'].includes(name);
  $('response').hidden=$('slo').hidden=name!=='overview';
  for (const id of ['architecture','incidents','releases'])$(id).hidden=id!==name;
  hover=null;
  if(name==='architecture'){
    selected=0;
    if(mode&&!routeNodes().includes(faults[mode].source)){
      route=routes.findIndex(r=>r.slice(2).includes(faults[mode].source));$('endpoint').value=String(route);
    }
  }
  if(name==='releases'||name==='incidents')selected=0;
  $('service').value=String(selected);
  draw(true);
}
all('[data-view]').forEach(b=>b.onclick=()=>switchView(b.dataset.view));
$('endpoint').innerHTML=routes.map(([method,path],i)=>'<option value="'+i+'">'+method+' '+path+'</option>').join('');
$('endpoint').value=String(route);
$('endpoint').onchange=e=>{route=Number(e.target.value);select(0)};
function routeSample(){if(guideTrace&&paused&&mode===guideTrace.mode&&route===guideTrace.route&&latest.t===guideTrace.t)return guideTrace;
  return latest.traces.filter(r=>r.route===route).sort((a,b)=>b.total-a.total)[0];
}
function drawArchitecture(){
  const r=routeSample();
  $('inspectRoute').disabled=!r;
  const [method,,app,db]=routes[route];
  const chain=routeNodes();
  const purpose=[
    tr('Route the request to ','把請求轉送至 ')+services[app][0],
    app===1?tr('Validate the session','驗證工作階段'):app===2?tr('Look up the product','搜尋商品'):method==='POST'?tr('Validate the order','驗證訂單'):tr('Find the order','查找訂單'),
    db===4?method==='POST'?tr('Refresh the cached session','更新工作階段快取'):tr('Read the cached entry','讀取快取資料'):method==='POST'?tr('Write the order record','寫入訂單紀錄'):tr('Read the stored record','讀取資料庫紀錄')
  ];
  $('chain').innerHTML=chain.map((i,index)=>{
    const duration=r?.spans.find(s=>s[0]===i)?.[2];
    return '<li><div>'+icon(services[i][1])+'</div><div><strong>'+services[i][0]+'</strong><small>'+purpose[index]+'</small></div><b>'+(duration?duration+' ms':r?tr('Skipped','已略過'):'–')+'</b></li>';
  }).join('');
  txt('routeNote',r?(r===guideTrace?tr('Captured request','已擷取的請求'):tr('Slowest matching request this second','本秒最慢的符合請求'))+' · '+r.id:tr('Waiting for a matching request','正在等待符合的請求'));
}
$('inspectRoute').onclick=()=>{const r=routeSample();if(r)trace({...r,mode})};
function versionStats(which){
  const rows=latest.traces.filter(r=>r.spans.some(s=>s[0]===3)&&(r.build||'1.0')===which);
  return metric(rows.map(r=>r.spans[1][2]),rows.filter(r=>r.status>=400).length);
}
function drawRelease(){drawComparison();
  const disabled=mode&&!share;
  for(const [id,version,allocation] of [['stable','1.0',100-share],['canary','1.1',share]]){
    const data=versionStats(version);
    $(id).innerHTML='<strong>v'+version+' · '+(id==='stable'?tr('Stable','穩定版'):tr('Canary','測試版'))+'</strong><b>'+allocation+'%</b>'+
    [[tr('Throughput','吞吐量'),data.n+' req/s'],['P95',data.n?data.p95+' ms':'–'],[tr('Error rate','錯誤率'),data.n?pct(data.rate)+'%':'–']].map(([k,v])=>'<div><span>'+k+'</span><span>'+v+'</span></div>').join('');
  }
  $('stableBar').style.width=(100-share)+'%';
  $('testBar').style.width=share+'%';
  $('deploy').disabled=!!disabled||share===100;
  $('rollback').disabled=!share;
  txt('deploy',!share?tr('Deploy to 25%','部署至 25%'):share===100?tr('Fully deployed','已全面部署'):tr('Expand to ','擴大至 ')+share*2+'%');
  txt('releaseHint',disabled?tr('Restore the active fault before deploying.','請先還原目前的故障再部署。'):share?tr('Compare the error rates, then roll back to recover.','比較兩個版本的錯誤率，回滾以還原服務。'):tr('All requests use the stable build.','所有請求均使用穩定版。'));
}
$('deploy').onclick=()=>transition('queue',share?share*2:25);
$('rollback').onclick=()=>transition();
$('example').onclick=()=>transition('query');
function incidentName(item){
  return item.release?tr('Checkout v1.1 rollout','部署 Checkout v1.1'):faultTitle(item.key);
}
function drawIncidents(force){
  $('empty').hidden=incidents.length>0;
  if (force) {
    $('timeline').innerHTML=incidents.map((item,i)=>{
      const jump = (label,time) => '<li><button data-replay="'+i+'" data-jump="'+time+'"><time>'+
        clock(time)+'</time>'+label+'</button></li>';
      return '<div class="incident"><div><strong>'+incidentName(item)+'</strong><small>'+faultNote(item.key)+'</small>'+
        '<ol class="steps">'+jump(tr('Baseline','基準'),item.start-1)+
        item.actions.map(a=>jump(tr(a.en,a.cn),a.t)).join('')+'</ol></div>'+
        '<div class="incidentData"><strong class="'+(item.end?'resolved':'active')+'">'+(item.end?tr('Resolved','已排除'):tr('Active','進行中'))+'</strong>'+
        '<span id="peak'+i+'"></span><span id="affected'+i+'"></span>'+
        '<button class="jumpPeak" data-peak data-replay="'+i+'"></button></div>'+
        '<button data-replay="'+i+'" class="btn">'+icon('play')+tr('Replay','重播')+'</button></div>';
    }).join('');
  }
  incidents.forEach((event, i)=>{
    const seconds = (event.end || t + 1) - event.start;
    txt('peak'+i, seconds+tr('s · Peak P95 ',' 秒 · 最高 P95 ')+event.peak+' ms'+
      (event.end?tr(' · Restored ',' · 還原後 ')+event.frames.at(-1).p95+' ms':''));
    txt('affected'+i, tr('SLO misses ','未達標請求 ')+count(event.misses)+' / '+count(event.requests));
    const jump = $('timeline').querySelector('[data-peak][data-replay="'+i+'"]');
    jump.dataset.jump = event.peakTime;
    jump.textContent = tr('Inspect peak','檢視峰值')+' · '+clock(event.peakTime)+' →';
  });
}
$('timeline').onclick=e=>{
  const btn=e.target.closest('[data-replay]');
  if(!btn)return;
  const event=incidents[+btn.dataset.replay],frames=event.frames.slice();
  const limit=frames.length-1;
  const jump = frames.findIndex(f=>f.t===Number(btn.dataset.jump));
  const peak=Math.max(...frames.map(f=>f.p95),1);
  const d=curve(frames.map(f=>f.p95),440,94,peak,0,6);
  show(tr('Replay','重播')+' · '+incidentName(event),
    '<p>'+tr('Gateway P95 · Captured simulation samples in Hong Kong time.','Gateway P95 · 已記錄的模擬樣本，以香港時間顯示。')+'</p>'+
    '<div class="replaytop"><strong id="at"></strong><time id="stamp"></time></div>'+
    '<div class="strip"><svg viewBox="0 0 440 105" preserveAspectRatio="none" aria-hidden="true">'+gradient('strip-area',colors[0])+'<path stroke="none" fill="url(#strip-area)" d="'+d+'L440 105H0Z"/><path stroke="'+colors[0]+'" stroke-width="2" vector-effect="non-scaling-stroke" d="'+d+'"/></svg><i id="tick"></i></div>'+
    '<input id="seek" aria-label="'+tr('Replay sample','重播樣本')+'" type="range" min="0" max="'+limit+'" step="1" value="0">'+
    '<div class="replaystats"><span>P95<strong id="pointP"></strong></span><span>'+tr('Requests','請求')+'<strong id="pointN"></strong></span><span>'+tr('Error rate','錯誤率')+'<strong id="pointE"></strong></span></div>'+
    '<div class="milestones"><button data-point="0">'+tr('Before','事故前')+'</button>'+
    '<button data-point="'+frames.findIndex(f=>f.t===event.peakTime)+'">'+tr('Peak P95','P95 峰值')+'</button>'+
    '<button data-point="'+limit+'">'+(event.end?tr('Restored','已還原'):tr('Latest','最新'))+'</button></div>'+
    '<div id="sampleDetail"></div>'+
    '<div class="release-actions"><button class="btn accent" id="watch"></button><span class="hint">'+tr('Drag to inspect a sample.','拖動時間軸檢視個別樣本。')+'</span></div>','replay');
  let playing=false;
  function seek(i){
    const f=frames[i];
    $('seek').value=String(i);
    $('tick').style.left=(100*i/limit)+'%';
    txt('stamp',clock(f.t)+' HKT');
    txt('pointP',f.p95+' ms');txt('pointN',f.n+' req/s');txt('pointE',pct(f.rate)+'%');
    txt('at',i===0?tr('Before incident','事故前'):!f.key?tr('Restored','已還原'):f.share?tr('Canary ','新版流量 ')+f.share+'%':faultTitle(f.key));
    txt('sampleDetail', 'P99 '+f.p99+' ms · '+tr('SLO misses ','未達標請求 ')+f.misses+' / '+f.n);
    all('.milestones button').forEach(button=>button.setAttribute('aria-pressed',Number(button.dataset.point)===i));
    $('seek').setAttribute('aria-valuetext',clock(f.t)+' · '+f.p95+' ms');
    if(i===limit)stop();
  }
  function stop(){
    clearInterval(replayTimer);playing=false;
    txt('watch',Number($('seek').value)===limit?tr('Replay','重播'):tr('Play','播放'));
  }
  function play(){
    if(playing)return stop();
    if(+ $('seek').value===limit)seek(0);
    playing=true;txt('watch',tr('Pause','暫停'));
    replayTimer=setInterval(()=>seek(Number($('seek').value)+1),Math.max(70,Math.min(1200,10000/limit)));
  }
  $('seek').oninput=e=>{seek(+e.target.value);stop()};
  $('watch').onclick=play;
  for(const button of all('.milestones button')) {
    button.onclick=()=>{seek(Number(button.dataset.point));stop()};
  }
  seek(Math.max(0,jump));
  if(jump>=0||matchMedia('(prefers-reduced-motion: reduce)').matches)stop();else play();
};
function translate(){
  document.documentElement.lang=tr('en','zh-Hant');
  all('[data-zh]').forEach(el=>{
    if(!el.dataset.en)el.dataset.en=el.textContent;
    el.textContent=zh?el.dataset.zh:el.dataset.en;
  });
  const label=tr('Back to NC-s projects','返回 NC-s 作品集');
  const back=document.querySelector('.projects');
  back.href = '../?lang=' + document.documentElement.lang + '#projects';
  back.title=label;back.setAttribute('aria-label',label);
  const labels={
    guide:['Fault diagnosis guide','故障排查導覽'],scenario:['Fault scenario','故障情境'],guideClose:['Exit guide','結束導覽'],views:['Dashboard views','儀表板檢視'],range:['Chart window','圖表時段'],kpis:['Service statistics','服務統計'],endpoint:['Endpoint','請求端點'],
    graph:['Inspect response time by second','逐秒檢視回應時間'],plot:['Response times in milliseconds, by second','每秒的回應時間，單位為毫秒'],traceFilter:['Filter request traces','篩選請求紀錄'],dismiss:['Close','關閉'],lang:['切換至繁體中文','Switch to English']
  };
  for(const [id,label] of Object.entries(labels))$(id).setAttribute('aria-label',tr(...label));
  $('lang').lang=tr('zh-Hant','en');
  txt('lang',tr('繁中','EN'));
  all('[data-span]').forEach(el=>{const m=+el.dataset.span/60;el.setAttribute('aria-label',tr(m+(m===1?' minute':' minutes'),m+' 分鐘'))});
  if(zh)all('[data-span]').forEach(el=>el.textContent=(+el.dataset.span/60)+'分');
  else all('[data-span]').forEach(el=>el.textContent=(+el.dataset.span/60)+'m');
}
$('lang').onclick=()=>{
  zh=!zh;
  if (window.NCSLang) window.NCSLang.set(zh);
  else {
    try{localStorage.setItem('language',zh?'zh':'en')}catch{}
    const url = new URL(location.href);
    url.searchParams.set('lang', tr('en','zh-Hant'));
    window.history.replaceState(null,'',url);
  }
  translate();draw(true);
};
translate();
reset();
let routing=false;
const scenarioLinks = new Map([['#slow-queries','query'],['#cache-saturation','cache'],['#checkout-overload','queue'],['#canary','canary']]);
function openRoute() {
  routing=true;
  const hash = location.hash;
  if (scenarioLinks.has(hash)) {
    const key = scenarioLinks.get(hash);
    if (mode) transition();
    switchView('overview');
    if (key === 'canary') {
      transition('queue',25);
      switchView('releases');
    }
    else transition(key);
    $('scenario').value=key;
  } else if(hash==='#guide' && guide<0) $('guideToggle').click();
  else if(hash==='#waterfall'){
    if(mode) transition();
    transition('query');
    const slowest=latest.traces.filter(r=>r.affected).sort((a,b)=>b.total-a.total)[0];
    if(slowest)trace({...slowest,mode});
  } else if(hash==='#incidents') {
    // Seed an opening example only in a fresh session. A visitor's own incidents
    // remain untouched when moving between the live and timeline views.
    if(!incidents.length){
      transition('query');
      for(let i=0;i<8;i++){t++;capture()}
      transition();
    }
    switchView('incidents');
  }
  else if(hash==='#slo') {
    switchView('overview');
    $('slo').scrollIntoView({block:'center',behavior:'instant'});
  }
  routing=false;
}
openRoute();
window.addEventListener('hashchange',openRoute);
new ResizeObserver(()=>{wires();drawPlot()}).observe($('network'));
setInterval(()=>{if(!document.hidden&&!(dialog.open&&dialog.dataset.type==='replay'))step()},1000);
})();
