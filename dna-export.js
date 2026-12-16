// The preview, clipboard and download all use one snapshot of the current theme.
// Ratios are deliberate visual targets, not measured areas of the screenshot.
(() => {
  const dialog=$('spec')
  const field=$('spec-text')
  const status=$('spec-status')
  const tick=String.fromCharCode(96)
  const code=text=>tick+text+tick
  const rules={
    opal:[
      'Keep the iridescent colour on one central object. Leave a dark area between the glow and the countdown. Use a light primary button and dark label.',
      '虹彩集中在中央寶石，光暈與倒數之間留一片暗色。主要按鈕用淺底深字。'
    ],
    glass:[
      'Stack two concentric translucent discs over a mint gradient. Reserve a solid white fill for the selected preset. Use an opaque surface when backdrop blur is unavailable.',
      '薄荷色漸層上疊兩個同心半透明圓盤。選中的時長用純白底。若不支援背景模糊，改用不透明表面。'
    ],
    paper:[
      'Keep the border 10 px inside the edge. Set the time below the landscape in italic serif type. Use terracotta for the sun and progress marks.',
      '邊線向內縮 10 px。時間以斜體襯線字排在山景下方。陶紅色用於太陽和進度刻度。'
    ],
    topo:[
      'Frame the stage once in 5 px yellow. Break the contours behind the digits with a dark radial mask. Pair the yellow action with black text.',
      '展示區外圍加一道 5 px 黃框。數字下方以深色放射遮罩淡化等高線。主要操作用黃底黑字。'
    ],
    midnight:[
      'Space the dots 18 px apart and fade them at the edges. Centre the time between two indigo traces. Set the primary action in white on #5C65BF.',
      '點陣間距 18 px，邊緣逐漸淡出。時間置於兩排靛藍波形之間。主要按鈕用 #5C65BF 底配白字。'
    ],
    editorial:[
      'Align oversized numerals between a 3 px masthead rule and a 1 px progress line. Mark progress with a small red dot. Underline the active preset.',
      '特大數字排在 3 px 刊頭橫線與 1 px 進度線之間。用小紅點標示進度，並在已選的時長下加底線。'
    ]
  }
  function luminance(hex){
    const rgb=hex.slice(1).match(/../g).map(n=>parseInt(n,16)/255)
    const [r,g,b]=rgb.map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
    return r*.2126+g*.7152+b*.0722
  }
  function contrast(fg,bg){
    const a=luminance(fg),b=luminance(bg)
    return ((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)
  }
  function markdown(key){
    const [name,description,,type,form,motion]=(zh?chinese:themes)[key]
    const colors=swatches.map(s=>s.dataset.hex)
    const ratio=themes[key][2]
    const rows=labels.map((label,i)=>{
      const role=tx(label,['背景','表面','文字','點綴'][i])
      return '| '+[role,code('--'+label.toLowerCase()),code(colors[i]),ratio[i]+'%'].join(' | ')+' |'
    })
    const [canvas,surface,ink]=colors
    const source='https://nc-s.github.io/material.html?lang='+document.documentElement.lang+'#'+key
    const reference=tx('Open the timer','開啟計時器')
    return [
      '# '+name+' · '+tx('Focus timer','專注計時器'),
      '',
      description,
      '',
      '['+reference+']('+source+')',
      '',
      '## '+tx('Colour balance','色彩比例'),
      '',
      tx('| Role | CSS token | sRGB | Target share |','| 用途 | CSS 變數 | sRGB | 建議佔比 |'),
      '| --- | --- | --- | ---: |',
      ...rows,
      '',
      tx('Solid ink contrast on canvas','純色文字與背景的對比度')+' '+contrast(ink,canvas)+':1',
      '',
      tx('Solid ink contrast on surface','純色文字與表面的對比度')+' '+contrast(ink,surface)+':1',
      '',
      '## '+tx('Type and composition','字體與排版'),
      '',
      '- '+type,
      '- '+form,
      '- '+tx(...rules[key]),
      '- '+tx('Use tabular digits for a steady countdown. Keep the four duration options above the primary action. Place reset beside it.','倒數使用等寬數字。四個時長選項置於主要操作上方，重設按鈕放在主要操作旁。'),
      '',
      '## '+tx('Layout','版面'),
      '',
      '- '+tx('Limit the content to 1216 px. Give the timer more width than the design notes.','內容最大寬度為 1216 px。計時器的寬度大於設計筆記。'),
      '- '+tx('At 835 px or narrower, stack the timer above its notes. At 480 px or narrower, use a 48 px primary action.','畫面寬度在 835 px 或以下時，將設計筆記移至計時器下方。在 480 px 或以下時，主要按鈕高度設為 48 px。'),
      '',
      '## '+tx('Motion and states','動畫與狀態'),
      '',
      '- '+motion,
      '- '+tx('Keep the countdown running when the visual theme changes. Announce start, pause and completion without reading every second.','切換風格時保持倒數。用輔助技術宣告開始、暫停和完成狀態，避免逐秒朗讀。'),
      '- '+tx('Disable decorative animation for reduced motion. Preserve the numeric timer and progress indicator.','使用者偏好減少動態效果時，停用裝飾動畫，保留時間與進度顯示。'),
      '',
      '## '+tx('CSS variables','CSS 變數'),
      '',
      tick.repeat(3)+'css',
      styleTokens(),
      tick.repeat(3),
      ''
    ].join('\n')
  }
  $('open-spec').onclick=()=>{
    const key=document.documentElement.dataset.theme
    $('spec-heading').textContent=$('name').textContent+' · DESIGN.md'
    $('spec-close').ariaLabel=tx('Close','關閉')
    $('spec-copy').textContent=tx('Copy','複製')
    $('spec-save').textContent=tx('Download DESIGN.md','下載 DESIGN.md')
    const parts=swatches.map((swatch,i)=>{
      const bar=document.createElement('span')
      bar.style.width=themes[key][2][i]+'%'
      bar.style.background=swatch.dataset.hex
      return bar
    })
    $('spec-ratio').replaceChildren(...parts)
    status.textContent=''
    field.value=markdown(key)
    field.scrollTop=0
    dialog.showModal()
  }
  $('spec-close').onclick=()=>dialog.close()
  $('spec-copy').onclick=async()=>{
    let ok=false
    try{await navigator.clipboard.writeText(field.value);ok=true}
    catch{
      field.focus()
      field.select()
      try{ok=document.execCommand('copy')}catch{}
    }
    status.textContent=ok?tx('Copied','已複製'):tx('Select and copy the text.','請選取並複製文字。')
  }
  $('spec-save').onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([field.value],{type:'text/markdown;charset=utf-8'}))
    link.download='DESIGN.md'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),5000)
  }
})()
