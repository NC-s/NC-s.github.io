(() => {
  'use strict'
  const $ = s => document.querySelector(s)
  const all = s => Array.from(document.querySelectorAll(s))
  const label = (en, zh) => document.documentElement.lang === 'en' ? en : zh
  const aria = (el, name) => el.setAttribute('aria-label', name)

  // The preview and the full dashboard use the same simulated requests.
  function initPreview(engine) {
    if (!engine) return
    const nodes = all('.network .node')
    const button = $('#slowdown')
    const panel = $('.monitor')
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const history = []
    let mode = '', timer = 0, visible = false
    let t = Math.floor(Date.now()/1000)
    function point(time) {
      return engine.sample(engine.generate(time), mode, false).stats
    }
    function plot(current) {
      const stats = current[0]
      const peak = Math.max(155, ...history)
      const line = history.map((v,i) => (i ? 'L' : 'M') + (360*i/59).toFixed(1) + ' ' + (51 - v*47/peak).toFixed(1)).join(' ')
      $('#plot-line').setAttribute('d',line)
      $('#plot-fill').setAttribute('d',line + ' V52 H0 Z')
      $('#p95').textContent = stats.p95.toLocaleString('en-US') + ' ms'
      nodes.forEach((el,i) => {
        el.querySelector('small').textContent = current[i].p95.toLocaleString('en-US') + ' ms'
        el.dataset.health = engine.status(i,mode)
      })
    }
    function refresh() {
      const current = point(++t)
      history.push(current[0].p95)
      if (history.length>60) history.shift()
      plot(current)
    }
    function run() {
      clearInterval(timer)
      if (visible && !document.hidden && !motion.matches) timer = setInterval(refresh,1000)
    }
    function announce() {
      $('#health').textContent = mode ?
        label('Postgres queries are slow. Gateway, Catalog and Checkout are affected.', 'Postgres 查詢變慢，影響 Gateway、Catalog 和 Checkout。') :
        label('All six services are healthy.', '六個服務運作正常。')
    }
    for (let i=t-58;i<=t;i++) history.push(point(i)[0].p95)
    refresh()
    button.onclick = () => {
      mode = mode ? '' : 'query'
      button.setAttribute('aria-pressed',String(!!mode))
      panel.classList.toggle('degraded',!!mode)
      $('.launch').setAttribute('href', mode ? 'system-observatory/#slow-queries' : 'system-observatory/')
      refresh()
      announce()
    }
    document.addEventListener('visibilitychange',run)
    motion.addEventListener('change',run)
    new MutationObserver(announce).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
    announce()
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        visible=entry.isIntersecting
        run()
      }).observe(panel)
    } else { visible=true; run() }
  }
  initPreview(window.Observatory)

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
    aria($('#sound'),label('Rain sound','雨聲'))
    aria($('#pause'),label('Pause rain','暫停下雨'))
    input.placeholder = label('Find a project or skill…','搜尋作品或技能…')
    all('dialog button').forEach(el => aria(el,label('Close','關閉')))
    skills.forEach(card => aria(card.querySelector('button'),card.querySelector('h3').textContent + label(' experience','實作經驗')))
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
    for (const link of all('.project-entry')) {
      const title = by(link.getAttribute('aria-labelledby').split(' ')[0])
      add(title, label('Project','工程作品'), () => link.click(), link.dataset.terms)
    }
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
