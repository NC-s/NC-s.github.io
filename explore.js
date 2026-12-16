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
      $('.launch').setAttribute('href', NCSLang.href(mode ? 'system-observatory/#slow-queries' : 'system-observatory/#guide'))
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
        "For bilingual apps, I share navigation and screen logic across platforms with React Native, TypeScript, Expo and Expo Router. Android builds reach testers through Google Play internal testing.",
        "我用 React Native、TypeScript 和 Expo 開發中英文手機應用，在 Android 真機和 Xcode 的 iOS 模擬器上測試，並透過 Google Play 發布內測版。"
      ],
      "related": "booking-engine/"
    },
    "web": {
      "copy": [
        "A failed save should leave people a way to correct their input. When designing forms in Vue and React, I pay particular attention to loading states, validation and error recovery.",
        "我用 Vue 和 React 開發網頁介面，特別留意表單載入時的狀態、儲存失敗時的提示，以及使用者如何修改輸入。"
      ],
      "related": "motion.html"
    },
    "backend": {
      "copy": [
        "My API integrations include Google Calendar and Microsoft Graph for scheduling, plus FCM and Expo for push notifications.",
        "我為預約和零售系統開發 API，曾整合 Google Calendar 和 Microsoft Graph 處理日程，並用 FCM 和 Expo 發送推送通知。"
      ],
      "related": "booking-engine/"
    },
    "data": {
      "copy": [
        "Relational design starts with rules the data must respect. For inventory changes, for example, I write SQL queries, stored procedures and regression tests to check that stock records stay consistent.",
        "我設計關聯式資料庫、編寫 SQL 查詢和預存程序，並以回歸測試檢查更改後的資料完整性。"
      ],
      "related": "system-observatory/#slow-queries"
    },
    "cloud": {
      "copy": [
        "On AWS, I’ve deployed Node.js APIs to EC2 and used RDS for PostgreSQL. My experience also includes key management with AWS KMS.",
        "我在 AWS 部署後端服務，有使用 EC2 運算服務、RDS 關聯式資料庫及 KMS 金鑰管理服務的實作經驗。"
      ],
      "related": "system-observatory/"
    },
    "ai": {
      "copy": [
        "Codex, Cursor and Claude Code help me trace unfamiliar code, review changes and draft regression tests. In a separate project, VOICEVOX running in Docker gave a virtual assistant a Japanese voice.",
        "我用 Codex、Cursor 和 Claude Code 追查程式流程、檢查改動和編寫回歸測試。在另一個語音專案中，我透過 Docker 運行 VOICEVOX，讓虛擬助理用日語說話。"
      ],
      "related": "voice.html"
    },
    "model": {
      "copy": [
        "My character experiments cover modelling and rigging in Blender, Live2D animation in VTube Studio and pose control with ControlNet and OpenPose in ComfyUI.",
        "我用 Blender 研究角色建模和骨架綁定，亦曾透過 VTube Studio 驅動 Live2D 角色，在 ComfyUI 中結合 ControlNet 與 OpenPose 控制角色姿勢。"
      ],
      "related": "model-viewer/"
    },
    "systems": {
      "copy": [
        "Alongside game logic in Rust, I’ve explored location tracking with Sigfox, LoRa and a Raspberry Pi. The tracker stored coordinates in MySQL and MariaDB and plotted live updates on Google Maps.",
        "我用 Rust 編寫遊戲邏輯，也曾用 Raspberry Pi、Sigfox 和 LoRa 製作定位系統，把座標寫進 MySQL 和 MariaDB，再用 Google Maps 顯示位置變化。"
      ],
      "related": null
    },
    "testing": {
      "copy": [
        "Playwright covers browser workflows, while regression tests check changes to business rules. For mobile layouts, I test on Android devices and in Xcode’s iOS Simulator.",
        "我用 Playwright 測試網頁流程，為業務規則的更改編寫回歸測試，亦在 Android 真機和 iOS 模擬器上檢查手機介面。"
      ],
      "related": "booking-engine/"
    }
  }
  const exp = $('#experience')
  const filters = all('#skill-filter button')
  function filterSkills(group) {
    for (const button of filters) button.setAttribute('aria-pressed',String(button.dataset.group === group))
    skills.forEach(card=>{
      const key=card.dataset.skill
      const categories = {testing:['tools','work'],ai:['tools'],systems:['research'],model:['research','tools']}
      card.hidden=group!=='all' && !(categories[key]||['work']).includes(group)
    })
  }
  filters.forEach(b=>b.onclick=()=>filterSkills(b.dataset.group))
  function openSkill(i) {
    const hash='#skill-'+skills[i].dataset.skill
    if (location.hash!==hash) history.pushState(null,'',hash)
    if (skills[i].hidden) filterSkills('all')
    showSkill(i)
  }
  function showSkill(i) {
    const card = skills[i]
    const detail = examples[card.dataset.skill]
    const related = exp.querySelector('.related')
    const href = detail.related
    related.hidden = !href
    related.removeAttribute('href')
    if (href) {
      const entry = all('.demo, .project-entry').find(a => a.pathname === new URL(href,location.href).pathname)
      const title = entry.querySelector('h3, strong') || $('#observatory-title')
      related.href = NCSLang.href(href)
      related.textContent = label('Related simulation · ', '相關模擬 · ') + title.textContent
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
    trigger.onclick = () => openSkill(i)
    card.append(trigger)
  })

  const dialog = $('#search'), input = $('#query'), results = $('#results'), finder = $('.finder')
  if (/Mac|iPad|iPhone/.test(navigator.platform)) finder.querySelector('kbd').textContent = '⌘ K'
  function syncLanguage() {
    aria($('#skill-filter'),label('Filter skills','篩選技能'))
    const name = label('Search portfolio','搜尋作品集')
    aria(dialog,name)
    aria(input,name)
    aria(finder,name)
    input.placeholder = label('Find a project, skill or action…','搜尋作品、技能或指令…')
    all('#search .query button,#experience button,.guide-close').forEach(el => aria(el,label('Close','關閉')))
    skills.forEach(card => aria(card.querySelector('button'),card.querySelector('h3').textContent + label(' experience','實作經驗')))
  }
  syncLanguage()
  new MutationObserver(syncLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
  // Store a short sequence of command IDs only. Never save search text.
  const historyKey = 'harbour.commands.v1'
  let recent = []
  try {
    const ids = JSON.parse(localStorage.getItem(historyKey))
    if (Array.isArray(ids)) recent = ids.filter(v => typeof v === 'string').slice(0,4)
  } catch {}
  function remember(id) {
    recent = id ? [id,...recent.filter(v=>v!==id)].slice(0,4) : []
    try {
      if (recent.length) localStorage.setItem(historyKey, JSON.stringify(recent))
      else localStorage.removeItem(historyKey)
    } catch {}
  }
  const norm = term => term.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ')
  const both = el => [el.dataset.en,el.dataset.zh,el.textContent].join(' ')
  const entries = () => {
    const options = []
    const section=label('Section','章節'), project=label('Project','工程作品')
    const action=label('Action','指令'), lab=label('Lab','實驗室')
    function add(id,name,category,run,terms='') {
      options.push({id,name,category,run,key:norm(name+' '+terms)})
    }
    function open(path) {
      const a=document.createElement('a')
      a.href=NCSLang.href(path)
      a.target='_blank'
      a.rel='noopener noreferrer'
      a.click()
    }
    for(const [id,name,terms] of [
      ['system-observatory','System Observatory','系統監控 系統觀測 儀表板 dashboard open monitoring latency redis postgres'],
      ['booking-engine','Booking Engine','預約系統 預約引擎 候補 等候名單 行事曆 暫留 排隊 改期 hold waitlist waiting list schedule calendar reschedule'],
      ['model-viewer','3D Model Viewer','3d模型檢視器 鍵軸 模型 零件 測量 量度 OBJ GLB glTF mesh wireframe 線框 measure']
    ]) add(id,name,project,()=>open(id+'/'),'open '+terms)
    for (const [projectId,hash,en,zh,alias] of [
      [0,'guide','Investigate an incident','故障導覽','guided tour guide fault diagnosis investigate an incident 導覽 故障排查'],
      [1,'conflict','Simulate a booking conflict','模擬預約衝突','race double booking test a booking conflict simultaneous retry rollback idempotency 搶位 同時預約 重複預約 冪等 重送 交易回滾'],
      [2,'assembly','Explore the assembly','分解機械鍵軸','exploded view inspection parts 拆解 分解 零件樹'],
      [0,'slow-queries','Simulate a database slowdown','模擬慢查詢','slow queries postgres sql slow database 資料庫延遲'],
      [2,'compare','Compare 3D materials','比較 3D 材質','compare materials a/b finish split 材質比較'],
      [2,'section','Slice a 3D model','查看模型剖面','cross section clip cut 剖開 切開 剖面 剖切'],
      [0,'waterfall','Inspect a trace','查看追蹤瀑布圖','tracing waterfall request latency 耗時 追蹤'],
      [0,'slo','Review the error budget','檢視錯誤預算','SLO service level p50 p95 p99 指標'],
      [0,'incidents','Open the incident timeline','開啟事故時間線','event history 時間軸'],
      [1,'audit','Inspect the audit log','查看操作紀錄','history 審計 交易日誌'],
      [1,'schema','Explore the data model','查看資料關聯圖','ER ERD schema relational database 資料庫 資料表']
    ]) {
      const owner = options[projectId]
      add(hash,label(en,zh),owner.name,()=>open(owner.id+'/#'+hash),[owner.name,en,zh,alias].join(' '))
    }
    add('edit','Pixel Studio · '+label('Draw a sprite','繪製精靈圖'),lab,()=>open('pixel.html#edit'),'blank sprite pencil eraser 像素畫筆 橡皮擦')
    add('glsl',label('Edit a GLSL shader','編輯 GLSL 著色器'),lab,()=>open('shader.html#editor'),'glsl shader editor 編輯器')
    const paused=$('#pause').getAttribute('aria-pressed')==='true'
    add('rain-motion',paused?label('Resume rain','繼續播放雨景'):label('Pause rain','暫停雨景'),action,
      ()=>{ $('#pause').click();$('.hero').scrollIntoView({block:'center'}) },'toggle rain motion start stop 開關下雨 暫停 播放')
    add('language',label('Switch to Traditional Chinese','Switch to English · 切換至英文'),action,()=>$('#lang').click(),label('language 語言 切換 繁體中文 繁中 chinese','language 語言 切換 英文 english'))
    add('fullscreen',label('Enter full screen','全螢幕欣賞維港'),action,()=>{
      $('.hero').scrollIntoView({behavior:'instant',block:'center'})
      if(window.harbourFullscreen) window.harbourFullscreen()
      else open('rain.html')
    },'enter fullscreen harbour panorama 全屏 全螢幕')
    for(const a of all('nav a')) add(a.hash,a.textContent,section,()=>a.click(),both(a))
    const expertise=$('#expertise h2')
    add('expertise',expertise.textContent,section,()=>{filterSkills('all');location.hash='expertise'},both(expertise)+' skills 工具 技能')
    for(const a of all('.project-guide a[href^="#"]')) {
      const owner=options.find(v=>v.id===a.parentNode.dataset.for)
      add(a.hash,a.textContent,owner.name,()=>a.click(),both(a)+' '+owner.name)
    }
    for(const a of all('.demo')) {
      const title = a.querySelector('h3')
      const name = a.pathname.split('/').pop().split('.')[0]
      const terms = {
        rain:'thunder storm mist dusk harbour day night 霧 晨光 雷雨 黃昏 夜景',
        shader:'glsl fps edit fragment 着色器 著色器 幀率',
        pixel:'sprite sheet animation layers gif 圖層 畫筆 圖集 編輯',
        voice:'characters local speech lip sync expression 聲音 語速 嘴形 表情',
        colour:'palette extraction contrast blindness tailwind css 提取配色 色盲 對比度',
        motion:'spring curve damping css easings 阻尼 曲線 動效',
        material:'design.md design system design dna 設計規範',
        type:'dots type gif svg export transparent poster 透明背景 動畫'
      }
      add('lab-'+name,title.textContent,lab,()=>a.click(),[both(title),both(a.querySelector('p')),a.dataset.terms,name,terms[name]].join(' '))
    }
    const tags = {
      mobile:'Xcode iPhone iOS Android simulator 手機',backend:'ERP CRM FCM Firebase Cloud Messaging 推播 通知',
      data:'SQL stored procedures schema 預存程序',model:'OpenPose rigging 角色建模',
      ai:'VOICEVOX Claude Code VSCode',cloud:'Amazon Web Services',testing:'QA 測試 自動化 regression'
    }
    skills.forEach((item,i)=>{
      const key=item.dataset.skill, title=item.querySelector('h3')
      const terms=[both(title),item.querySelector('p').textContent,key,tags[key],...examples[key].copy].join(' ')
      add('skill-'+key,title.textContent,label('Experience','實作經驗'),()=>openSkill(i),terms)
    })
    return options
  }
  // Prefer word boundaries and aliases over incidental matches such as "race" in "trace".
  function fuzzy(word,term) {
    if (word.length<4 || Math.abs(word.length-term.length)>1 || !/^[a-z]+$/.test(word)) return false
    let i=0
    while(i<word.length&&word[i]===term[i]) ++i
    if (term.length===word.length)
      return word.slice(i+1)===term.slice(i+1) || (word[i]===term[i+1] && word[i+1]===term[i] && word.slice(i+2)===term.slice(i+2))
    return word.length>term.length ? word.slice(i+1)===term.slice(i) : term.slice(i+1)===word.slice(i)
  }
  function score(entry,word) {
    const name=norm(entry.name)
    if (name===word) return 12
    if (name.startsWith(word)) return 10
    if (name.includes(word) && !/^[a-z]+$/.test(word)) return 8
    const tokens=entry.key.split(/[\s,.，。·/…–-]+/)
    if (tokens.includes(word)) return entry.id==='skill-testing' && word==='測試' ? 9 : 7
    if (entry.key.includes(word)) return 5
    return tokens.some(t=>fuzzy(word,t)) ? 1 : 0
  }
  function ranked(query) {
    const terms=norm(query).split(' ').filter(Boolean)
    return entries().map(item=>{
      const weights=terms.map(w=>score(item,w))
      const rec=recent.indexOf(item.id)
      return {...item,recent:rec>=0,weight:terms.length?
        (weights.includes(0)?-1:weights.reduce((a,b)=>a+b,0)):
        (rec<0?0:9-rec)}
    }).filter(item=>item.weight>=0).sort((a,b)=>b.weight-a.weight)
  }
  function deepLink() {
    const i = skills.findIndex(el => '#skill-' + el.dataset.skill === location.hash)
    if (i < 0) { if (exp.open) exp.close(); return }
    if (skills[i].hidden) filterSkills('all')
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
    remember(visible[i].id)
    dialog.close()
    visible[i].run()
  }
  function filter() {
    visible = ranked(input.value)
    $('#forget').hidden=!recent.length || !!input.value.trim()
    $('#match-count').textContent=input.value.trim()?label(visible.length+' results',visible.length+' 個結果'):recent.length?label('Recently used first','最近使用優先'):label('Projects and actions','作品及指令')
    results.replaceChildren()
    input.removeAttribute('aria-activedescendant')
    if (!visible.length) {
      const empty = document.createElement('p')
      empty.textContent = label('No matches. Try “AWS” or “rain”.','找不到結果。試試「AWS」或「雨」。')
      results.append(empty)
      return
    }
    visible.forEach(({name,category,recent},i) => {
      const row = document.createElement('div')
      row.setAttribute('role','option')
      row.id = 'option-' + i
      const group = document.createElement('small')
      group.textContent = category
      const caption=document.createElement('span')
      caption.textContent=name
      if (recent && !input.value.trim()) row.dataset.recent='true'
      row.append(caption,group)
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
  $('#forget').onclick=()=>{ remember(); filter(); input.focus() }
  finder.onclick = openSearch
  input.oninput = filter
  document.addEventListener('keydown',e => {
    if (e.isComposing) return
    if(dialog.open && e.key==='Escape') {
      e.preventDefault()
      dialog.close()
      return
    }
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
