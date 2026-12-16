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
  const examples = {
    "mobile": {
      "copy": [
        "I build bilingual mobile apps with React Native, TypeScript and Expo. I test on Android devices and in Xcode’s iOS Simulator, and distribute test builds through Google Play.",
        "我用 React Native、TypeScript 和 Expo 開發中英文手機應用，在 Android 真機和 Xcode 的 iOS 模擬器上測試，並透過 Google Play 發布內測版。"
      ],
      "related": "booking-engine/"
    },
    "web": {
      "copy": [
        "I build web interfaces with Vue and React. I focus on how forms behave while data loads, what happens when a save fails and how people can correct an entry.",
        "我用 Vue 和 React 開發網頁介面，特別留意表單載入時的狀態、儲存失敗時的提示，以及使用者如何修改輸入。"
      ],
      "related": "motion.html"
    },
    "backend": {
      "copy": [
        "I develop APIs for booking and retail applications. I’ve integrated Google Calendar and Microsoft Graph for scheduling, and used FCM and Expo to deliver push notifications.",
        "我為預約和零售系統開發 API，曾整合 Google Calendar 和 Microsoft Graph 處理日程，並用 FCM 和 Expo 發送推送通知。"
      ],
      "related": "booking-engine/"
    },
    "data": {
      "copy": [
        "I write SQL queries and stored procedures, design relational schemas and use regression tests to check data integrity after changes.",
        "我設計關聯式資料庫、編寫 SQL 查詢和預存程序，並以回歸測試檢查更改後的資料完整性。"
      ],
      "related": "system-observatory/#slow-queries"
    },
    "cloud": {
      "copy": [
        "I deploy back-end services on AWS. My experience includes EC2 for compute, RDS for relational databases and KMS for key management.",
        "我在 AWS 部署後端服務，有使用 EC2 運算服務、RDS 關聯式資料庫及 KMS 金鑰管理服務的實作經驗。"
      ],
      "related": "system-observatory/"
    },
    "ai": {
      "copy": [
        "I use Codex, Cursor and Claude Code to trace unfamiliar code, review changes and write regression tests. For a separate voice project, I connected a Japanese-speaking assistant to VOICEVOX running in Docker.",
        "我用 Codex、Cursor 和 Claude Code 追查程式流程、檢查改動和編寫回歸測試。在另一個語音專案中，我透過 Docker 運行 VOICEVOX，讓虛擬助理用日語說話。"
      ],
      "related": "voice.html"
    },
    "model": {
      "copy": [
        "I explore character modelling and rigging in Blender. I’ve animated a Live2D character in VTube Studio and used ControlNet and OpenPose in ComfyUI to explore character poses.",
        "我用 Blender 研究角色建模和骨架綁定，亦曾透過 VTube Studio 驅動 Live2D 角色，在 ComfyUI 中結合 ControlNet 與 OpenPose 控制角色姿勢。"
      ],
      "related": "model-viewer/"
    },
    "systems": {
      "copy": [
        "I write game logic in Rust. I also built a location tracker using Sigfox, LoRa and a Raspberry Pi. It recorded coordinates in MySQL and MariaDB and plotted updates on Google Maps.",
        "我用 Rust 編寫遊戲邏輯，也曾用 Raspberry Pi、Sigfox 和 LoRa 製作定位系統，把座標寫進 MySQL 和 MariaDB，再用 Google Maps 顯示位置變化。"
      ],
      "related": null
    },
    "testing": {
      "copy": [
        "I use Playwright to test browser workflows and write regression checks for changes to business rules. I also test mobile layouts on Android devices and in the iOS Simulator.",
        "我用 Playwright 測試網頁流程，為業務規則的更改編寫回歸測試，亦在 Android 真機和 iOS 模擬器上檢查手機介面。"
      ],
      "related": "booking-engine/"
    }
  }
  const exp = $('#experience')
  function showSkill(i) {
    const card = skills[i]
    const detail = examples[card.dataset.skill]
    const related = exp.querySelector('.related')
    const href = detail.related
    related.hidden = !href
    related.removeAttribute('href')
    if (href) {
      const entry = all('.demo, .project-entry').find(a => a.getAttribute('href').split('#')[0] === href.split('#')[0])
      const title = entry.querySelector('h3, strong') || $('#observatory-title')
      related.href = href
      related.textContent = label('Related demo · ', '相關示範 · ') + title.textContent
    }
    $('#skillname').textContent = card.querySelector('h3').textContent
    exp.querySelector('img').src = card.querySelector('img').src
    exp.querySelector('p').textContent = label(...detail.copy)
    exp.querySelector('div').textContent = card.querySelector('p').textContent
    if (!exp.open) exp.showModal()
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
    input.placeholder = label('Find a project or skill…','搜尋作品或技能…')
    all('#search button,#experience button,.guide-close').forEach(el => aria(el,label('Close','關閉')))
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
    add($('#expertise h2'),label('Section','章節'),()=>{ location.hash='expertise' })
    for (const link of all('.project-entry')) {
      const title = by(link.getAttribute('aria-labelledby').split(' ')[0])
      add(title, label('Project','工程作品'), () => link.click(), link.dataset.terms)
    }
    for (const link of all('.project-guide a[href^="#"]')) {
      const id = link.parentElement.dataset.for
      const a = $('.project-entry[href^="'+id+'/"]')
      const title = by(a.getAttribute('aria-labelledby').split(' ')[0])
      add(link, title.textContent, () => link.click(), title.textContent)
    }
    for (const d of all('.demo')) add(d.querySelector('h3'),label('Lab','實驗室'),() => d.click(),d.dataset.terms+' '+d.getAttribute('href'))
    const tags = {
      mobile:'Xcode iPhone iOS Android simulator 手機', backend:'ERP CRM FCM Firebase Cloud Messaging 推播 通知',
      data:'SQL stored procedures schema 預存程序', model:'OpenPose rigging 角色建模',
      ai:'VOICEVOX Claude Code VSCode', cloud:'Amazon Web Services', testing:'QA 自動化 regression'
    }
    skills.forEach((item,i) => {
      const key=item.dataset.skill
      const terms=[item.querySelector('p').textContent,key,tags[key],...examples[key].copy].join(' ')
      add(item.querySelector('h3'),label('Experience','實作經驗'),() => showSkill(i),terms)
    })
    return options
  }
  function deepLink() {
    const i = skills.findIndex(el => '#skill-' + el.dataset.skill === location.hash)
    if (i < 0) { if (exp.open) exp.close(); return }
    skills[i].scrollIntoView({block:'center',behavior:'instant'})
    skills[i].querySelector('button').focus({preventScroll:true})
    showSkill(i)
  }
  window.addEventListener('hashchange',deepLink)
  exp.addEventListener('close',() => {
    if (!exp.open && location.hash.startsWith('#skill-')) history.replaceState(null,'','#expertise')
  })
  deepLink()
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
    if ($('#guide').open) $('#guide').close()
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
