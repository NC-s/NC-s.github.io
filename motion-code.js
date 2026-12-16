// Generate portable snippets from the same artwork, draw callbacks and spring
// samples as the grid. No network or runtime libraries are needed by the export.
const openCode=(()=>{
  const get=id=>document.getElementById(id)
  const dialog=get('code-box'), target=get('code-preview'), field=get('code-source')
  const status=get('code-status'), copy=get('copy-code')
  const modes=[...document.querySelectorAll('#code-type button')]
  let item, mode, timer
  const variables=()=>`/* k = ${stiff.value}, c = ${damp.value}, m = 1 */
:root {
  --duration: ${document.documentElement.style.getPropertyValue('--duration')};
  --spring: cubic-bezier(.18, 1.2, .33, 1);
}
@supports (animation-timing-function: linear(0, 1)) {
  :root { --spring: ${springEasing.replaceAll(',',', ')}; }
}`
  const curveRules=()=>`${variables()}

@keyframes spring-in {
  from { transform: translateY(22px) scale(.72) rotate(-18deg); }
  to { transform: translateY(0) scale(1) rotate(0deg); }
}
@media (prefers-reduced-motion: no-preference) {
  .spring-in { animation: spring-in var(--duration) var(--spring) both; }
}`

  function tileRules(){
    const classes=new Set()
    for(const el of item.card.querySelectorAll('.art [class]')){
      for(const c of el.classList) classes.add(c)
    }
    // Keep the selected study's style rules and just the keyframes they use.
    const rules=Array.from(document.querySelector('style').sheet.cssRules)
    const selected=rules.filter(rule=>rule.selectorText &&
      Array.from(rule.selectorText.matchAll(/\.([\w-]+)/g)).some(m=>classes.has(m[1])))
    const styles=selected.map(r=>r.cssText).join('\n')
    const animation=rules.filter(r=>r.type===CSSRule.KEYFRAMES_RULE && styles.includes(r.name))
    return `${variables()}
.tile {
  --ink: #f5f5f2;
  --mint: #92f1d0;
  --coral: #ff8c73;
  --tile: #18191b;
  --ease: cubic-bezier(.24,.9,.31,1);
  width: min(100%, 260px);
  color: var(--ink);
  background: var(--tile);
  border-radius: 18px;
  overflow: hidden;
}
.tile * { box-sizing: border-box; }
.stage {
  position: relative;
  display: grid;
  width: 100%;
  height: 180px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  place-items: center;
  font: inherit;
  touch-action: manipulation;
}
.stage:focus-visible, .stage:has(:focus-visible) {
  outline: 2px solid var(--mint);
  outline-offset: -5px;
  border-radius: 18px;
}
.stage input { position: absolute; inset: 0; margin: 0; width: 100%; height: 100%; opacity: 0; cursor: ew-resize; touch-action: pan-y; }
.art { display: grid; place-items: center; position: relative; width: 146px; height: 112px; pointer-events: none; transition: scale var(--duration) var(--spring); }
.art > * { grid-area: 1 / 1; }
.stage:active .art { scale: .97; }
svg { display: block; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; overflow: visible; }

${styles}
${animation.map(r=>r.cssText).join('\n')}

@media (prefers-reduced-motion: reduce) {
  .tile *, .tile *::before, .tile *::after { animation: none !important; transition: none !important; }
  .stage:active .art { scale: 1; }
}`
  }
  const lead=name=>`<!doctype html>
<html lang="${tr('en','zh-Hant')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name}</title>
<style>
body { margin: 0; min-height: 100svh; display: grid; place-items: center; background: #101112; color: white; font: 16px system-ui, sans-serif; }
`
  function springPage(){
    return lead(tr('Spring','彈簧'))+curveRules()+`
button { cursor: pointer; border: 0; border-radius: 16px; padding: 18px 32px; font: inherit; background: #92f1d0; color: #141c18; }
</style>
</head>
<body>
<button class="spring-in">${tr('Replay','重播')}</button>
<script>
const button = document.querySelector('button')
button.onclick = () => {
  button.classList.remove('spring-in')
  void button.offsetWidth
  button.classList.add('spring-in')
}
</script>
</body>
</html>`
  }
  function studyPage(){
    const {name,art,options}=item
    const {min=0,max=1,initial=0,drag=false,draw,action=false,format}=options
    const label=tr(name,names[name])
    const markup=drag?`<input type="range" min="${min}" max="${max}" value="${initial}" aria-label="${label}">`:''
    return lead(label)+tileRules()+`
</style>
</head>
<body>
<div class="tile">
  ${drag?'<div class="stage">':'<button class="stage" aria-label="'+label+'">'}
    <span class="art" aria-hidden="true">${art}</span>${markup}
  ${drag?'</div>':'</button>'}
</div>
<script>
const stage = document.querySelector('.stage')
const control = ${drag?"stage.querySelector('input')":"stage"}
${name==='Magnetic dots'?'const heart = '+JSON.stringify(heart):''}
${draw?.toString().includes('section(')?'const section = '+section.toString():''}
${format?'const tr = (en, cn) => '+tr('en','cn')+'\nconst format = '+format.toString():''}
${draw?'const draw = '+draw.toString():''}
let value = ${initial}
let flash
function update(next, animate = true) {
  value = next
  stage.classList.toggle('on', value === ${max})
  ${drag?"control.setAttribute('aria-valuetext', "+(format?'format(value)':'String(value)')+')'
    :format?"control.setAttribute('aria-label', '"+label+", ' + format(value))"
    :!action && max===1?"control.setAttribute('aria-pressed', String(Boolean(value)))":''}
  ${draw?'draw(stage, value)':''}
  clearTimeout(flash)
  stage.classList.remove('move')
  if (animate) {
    void stage.offsetWidth
    stage.classList.add('move')
    ${action?"flash = setTimeout(() => stage.classList.remove('move'), 1200)":''}
  }
}
${drag?'control.oninput = () => update(Number(control.value))':`control.onclick = event => {
  ${name==='Shape tabs'?`if (event.detail) {
    const box = stage.querySelector('.tabs').getBoundingClientRect()
    update(Math.max(0, Math.min(2, Math.floor((event.clientX - box.left) * 3 / box.width))))
    return
  }`:''}
  update(value >= ${max} ? ${min} : value + 1)
}`}
update(value, false)
</script>
</body>
</html>`.replace(/\n[ \t]*\n[ \t]*\n/g,'\n\n')
  }
  function refresh(){
    const html=mode==='html'
    modes.forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode))
    get('code-note').textContent=html
      ?tr('Save this self-contained example and open it in a browser.','儲存這份獨立範例，然後在瀏覽器開啟。')
      :item?tr('Styles for this control. Switch to HTML for markup and interaction logic.','這是元件的樣式。切換至 HTML 可取得結構及互動程式碼。')
      :tr('Apply the spring-in class to an element. The curve uses 101 samples.','在元素加入 spring-in 類別。曲線採用 101 個取樣點。')
    const name=mode.toUpperCase()
    field.value=html?(item?studyPage():springPage()):(item?tileRules():curveRules())
    field.scrollTop=0
    field.setAttribute('aria-label',name)
    copy.textContent=tr('Copy ','複製 ')+name
    status.textContent=''
  }
  modes.forEach(b=>b.onclick=()=>{mode=b.dataset.mode;refresh()})
  copy.onclick=async()=>{
    let copied=false
    try{await navigator.clipboard.writeText(field.value);copied=true}
    catch{
      field.focus()
      field.select()
      try{copied=document.execCommand('copy')}catch{}
    }
    status.textContent=copied?tr('Copied','已複製'):tr('Select and copy','請選取並複製')
    clearTimeout(timer)
    timer=setTimeout(()=>status.textContent='',2500)
  }
  get('save-code').onclick=()=>{
    const a=document.createElement('a')
    const type=mode==='html'?'text/html':'text/css'
    a.href=URL.createObjectURL(new Blob([field.value+'\n'],{type}))
    a.download=(item?item.name.toLowerCase().replaceAll(' ','-'):'spring')+'.'+mode
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }
  get('close-code').onclick=()=>dialog.close()
  dialog.onclose=()=>target.replaceChildren()
  function show(selection=null){
    stop()
    item=selection
    mode=item?'html':'css'
    get('code-title').textContent=item?tr(item.name,names[item.name]):tr('Spring CSS','彈簧 CSS')
    get('close-code').ariaLabel=tr('Close','關閉')
    get('params').textContent='k '+stiff.value+' · c '+damp.value+' · '+Math.round(duration*1000)+' ms'
    target.replaceChildren()
    if(item){
      study(item.name,item.art,item.options,target)
    }else{
      const play=document.createElement('button')
      play.id='play-code'
      play.innerHTML='<i>'+star+'</i><span>'+tr('Replay','重播')+'</span>'
      const style=document.createElement('style')
      style.textContent=curveRules().slice(curveRules().indexOf('@keyframes'))
      target.append(style,play)
      play.onclick=()=>{
        const sample=play.querySelector('i')
        sample.classList.remove('spring-in')
        void sample.offsetWidth
        sample.classList.add('spring-in')
      }
    }
    refresh()
    dialog.showModal()
    dialog.scrollTop=0
    if(!item)get('play-code').click()
  }
  get('export-curve').onclick=()=>show()
  return show
})()
