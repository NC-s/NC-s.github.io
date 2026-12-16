/* Shared language, download and transport controls for the two canvas studios. */
export const $=id=>document.getElementById(id)
const query=new URLSearchParams(location.search).get('lang')
let zh=false
try { zh=localStorage.getItem('language')==='zh' } catch {}
if(query==='en'||query==='zh-Hant'||query==='zh') zh=query!=='en'
export const t=(english,chinese)=>zh?chinese:english
export function language(update) {
  const button=$('lang')
  function render(){
    document.documentElement.lang=t('en','zh-Hant')
    for(const item of document.querySelectorAll('[data-zh]')){
      item.dataset.en??=item.textContent
      item.textContent=t(item.dataset.en,item.dataset.zh)
    }
    for(const item of document.querySelectorAll('[data-label]')){
      const title=t(...item.dataset.label.split('|'))
      item.title=title
      item.setAttribute('aria-label',title)
    }
    button.textContent=t('繁中','EN')
    button.lang=t('zh-Hant','en')
    button.setAttribute('aria-label',t('切換至繁體中文','Switch to English'))
    update()
  }
  button.onclick=()=>{
    zh=!zh
    try { localStorage.setItem('language',t('en','zh')) } catch {}
    if(query!==null){
      const url=new URL(location.href)
      url.searchParams.set('lang',t('en','zh-Hant'))
      try {history.replaceState(null,'',url)}catch{}
    }
    render()
  }
  render()
}
export function download(blob,filename){
  if(!blob)throw new Error('No output')
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download=filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),45000)
}
export const png=canvas=>new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
export function playLabel(button,playing){
  const label=playing?t('Pause animation','暫停動畫'):t('Play animation','播放動畫')
  button.setAttribute('aria-label',label)
  button.title=label
  button.setAttribute('aria-pressed',String(playing))
}
export function updateRange(input){
  input.style.setProperty('--filled',((input.value-input.min)/(input.max-input.min)*100)+'%')
}
