(() => {
  'use strict'
  const $ = s => document.querySelector(s)
  const all = s => Array.from(document.querySelectorAll(s))
  const label = (en, zh) => document.documentElement.lang === 'en' ? en : zh
  const aria = (el, name) => el.setAttribute('aria-label', name)

  // A fixed sample from the dashboard's server/data/metrics.json.
  const latency = [12.88,12.13,15.13,14,10.19,12.16,14.23,11.74,13.68,12.37,12.67,12.37]
  const systems = [["Order Gateway",12.9,2323],["Market Data",10.75,3934],["Risk Engine",24.42,1674],["Research API",15.84,1155]]
  const sample = $('#sample')
  const points = latency.map((v, i) => [i * 600 / (latency.length - 1), (16 - v) * 16])
  const line = 'M' + points.map(p => p.join(',')).join(' L')
  $('#line').setAttribute('d', line)
  $('#area').setAttribute('d', line + ' V112 H0 Z')
  function readSample() {
    const i = +sample.value
    const t = '14:' + String(4 + i * 5).padStart(2, '0')
    const value = latency[i].toFixed(2) + ' ms'
    $('.readout output').value = value
    $('.readout time').textContent = t + ' UTC'
    $('.trace i').style.cssText = 'left:' + (points[i][0] / 6) + '%;top:' + (points[i][1] / 1.12) + '%'
    sample.setAttribute('aria-valuetext', t + ' UTC, ' + value)
  }
  sample.addEventListener('input', readSample)
  readSample()
  const switches = all('.plotnav button')
  switches.forEach((b,i) => b.onclick = () => {
    switches.forEach(e => e.setAttribute('aria-pressed', e === b))
    $('#trend').hidden = i === 1
    $('#services').hidden = i === 0
  })
  const skills = all('.skills li')
  const examples = [
    ['I build bilingual mobile apps with React Native, TypeScript and Expo. I test on Android devices and in the iOS Simulator.',
     '我用 React Native、TypeScript 和 Expo 開發中英文手機應用，並在 Android 真機和 iOS 模擬器上測試。'],
    ['I use Codex, Cursor and Claude Code to trace unfamiliar code paths and write regression tests. For a voice project, I connected a Japanese-speaking assistant to VOICEVOX running in Docker.',
     '我用 Codex、Cursor 和 Claude Code 追查程式流程、編寫回歸測試。語音專案方面，我在 Docker 運行 VOICEVOX，讓虛擬助理用日語說話。'],
    ['I develop APIs for web and mobile applications and integrate calendars and push notifications.',
     '我為網頁和手機應用開發 API，整合日曆及推送通知。'],
    ['I work with AWS EC2, RDS and KMS and write regression tests for SQL Server.',
     '我有 AWS EC2、RDS 和 KMS 的實作經驗，亦會為 SQL Server 編寫回歸測試。'],
    ['I explore character modelling and rigging in Blender. I’ve animated a Live2D character in VTube Studio and experimented with pose control in ComfyUI using ControlNet and OpenPose.',
     '我用 Blender 研究角色建模和骨架綁定，亦曾透過 VTube Studio 驅動 Live2D 角色，並在 ComfyUI 裏結合 ControlNet 和 OpenPose 控制姿勢。'],
    ['I write game logic in Rust. One of my hardware projects used a Raspberry Pi, Sigfox and LoRa to track locations. I stored coordinates in MySQL and MariaDB and plotted the updates on Google Maps.',
     '我用 Rust 編寫遊戲邏輯，也曾用 Raspberry Pi、Sigfox 和 LoRa 製作定位系統，把座標寫進 MySQL 和 MariaDB，再用 Google Maps 顯示位置變化。']
  ]
  const exp = $('#experience')
  function showSkill(i) {
    const card = skills[i]
    $('#skillname').textContent = card.querySelector('h3').textContent
    exp.querySelector('img').src = card.querySelector('img').src
    exp.querySelector('p').textContent = label(...examples[i])
    exp.querySelector('div').textContent = card.querySelector('p').textContent
    exp.showModal()
  }
  skills.forEach((card,i) => {
    const trigger = document.createElement('button')
    trigger.type = 'button'
    trigger.setAttribute('aria-haspopup','dialog')
    trigger.onclick = () => showSkill(i)
    card.append(trigger)
  })

  const dialog = $('#search'), input = $('#query'), results = $('#results'), finder = $('.finder')
  if (/Mac|iPad|iPhone/.test(navigator.platform)) finder.querySelector('kbd').textContent = '⌘ K'
  function syncLanguage() {
    const name = label('Search portfolio','搜尋作品集')
    aria(dialog,name)
    aria(input,name)
    aria(finder,name)
    aria(sample,label('Select a time','選擇時間'))
    aria($('#sound'),label('Rain sound','雨聲'))
    aria($('#pause'),label('Pause rain','暫停下雨'))
    input.placeholder = label('Find a project or skill…','搜尋作品或技能…')
    all('dialog button').forEach(el => aria(el,label('Close','關閉')))
    skills.forEach(card => aria(card.querySelector('button'),card.querySelector('h3').textContent + label(' experience','實作經驗')))
    $('#services').innerHTML = systems.map(([system,ms,count]) =>
      '<div><span>' + system + '</span><b>' + ms.toFixed(2) + ' ms</b><span>' + count.toLocaleString('en-US') + label(' msg/s',' 則／秒') + '</span><i style="width:' + ms * 4 + '%"></i></div>'
    ).join('')
  }
  syncLanguage()
  new MutationObserver(syncLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
  function entries() {
    const options = []
    function add(el,category,run,terms='') {
      const name = el.textContent
      const key = [el.dataset.en,el.dataset.zh,terms,name].join(' ').replace(/\s+/g,' ').toLowerCase()
      options.push({name,category,key,run})
    }
    for (const a of all('nav a')) add(a,label('Section','章節'),() => a.click())
    for (const d of all('.demo')) add(d.querySelector('h3'),'Lab',() => d.click(),d.getAttribute('href'))
    add($('#telemetry h3'),label('Project','工程作品'),() => $('#telemetry').scrollIntoView({block:'center'}),'vue express python')
    for (const item of all('.project-list details')) add(item.querySelector('strong'),label('Project','工程作品'),() => {
      item.open=true
      item.scrollIntoView({block:'center'})
    },'streamlit python')
    skills.forEach((item,i) => add(item.querySelector('h3'),label('Experience','實作經驗'),() => showSkill(i),item.querySelector('p').textContent))
    return options
  }
  let visible = [], current = 0
  function select(i) {
    if (!visible.length) return
    current = (i + visible.length) % visible.length
    const items = Array.from(results.children)
    items.forEach((e,j) => e.setAttribute('aria-selected', j === current))
    input.setAttribute('aria-activedescendant',items[current].id)
    items[current].scrollIntoView({block:'nearest',behavior:'instant'})
  }
  function go(i) {
    if (!visible[i]) return
    dialog.close()
    visible[i].run()
  }
  function filter() {
    const words = input.value.toLowerCase().trim().split(/\s+/)
    visible = entries().filter(entry => words.every(w => entry.key.includes(w)))
    results.replaceChildren()
    input.removeAttribute('aria-activedescendant')
    if (!visible.length) {
      const empty = document.createElement('p')
      empty.textContent = label('No matches. Try “AWS” or “rain”.','找不到結果。試試「AWS」或「雨」。')
      results.append(empty)
      return
    }
    visible.forEach(({name,category},i) => {
      const row = document.createElement('div')
      row.setAttribute('role','option')
      row.id = 'option-' + i
      const group = document.createElement('small')
      group.textContent = category
      row.append(name,group)
      row.onclick = () => go(i)
      results.append(row)
    })
    select(0)
  }
  function openSearch() {
    if (exp.open) exp.close()
    input.value = ''
    dialog.showModal()
    filter()
    input.focus()
  }
  finder.onclick = openSearch
  input.oninput = filter
  document.addEventListener('keydown',e => {
    if (e.isComposing) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='k') {
      e.preventDefault()
      dialog.open ? dialog.close() : openSearch()
    } else if (dialog.open && e.target===input && ['ArrowDown','ArrowUp','Enter'].includes(e.key)) {
      e.preventDefault()
      if (e.key==='Enter') go(current)
      else select(current + (e.key==='ArrowDown' ? 1 : -1))
    }
  })
  for (const d of [dialog,exp]) {
    d.querySelector('button').onclick = () => d.close()
    d.addEventListener('click', e => {
      const b = d.getBoundingClientRect()
      if (e.target===d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) d.close()
    })
  }
})()
