// Public demos use synthetic data or local files. The diagrams describe these implementations.
(() => {
  const guide = document.getElementById('guide')
  const title = guide.querySelector('h2')
  const body = guide.querySelector('.guide-body')
  const [launch, architecture, notes] = guide.querySelectorAll('a')
  const lang = pair => pair[document.documentElement.lang === 'en' ? 0 : 1]
  const docs = {
    'system-observatory': {
      title: 'System Observatory',
      steps: [
        ['Gateway', 'Gateway', 'A seeded generator creates a repeatable set of simulated requests for every second.', '模擬器每秒用時間作種子，產生可重現的一批請求。'],
        ['Services', '服務', 'The endpoint routes each request to Identity, Catalog or Checkout. Each service adds its own processing time.', '每個端點會把請求傳到 Identity、Catalog 或 Checkout，並記錄該服務的處理時間。'],
        ['Storage', '儲存', 'Sessions use Redis. Product reads can use Redis or Postgres. Orders use Postgres unless Checkout rejects the request first.', '登入狀態存於 Redis，商品可來自 Redis 或 Postgres。訂單寫入 Postgres，但 Checkout 也可能在寫入前拒絕請求。'],
        ['Traces', '追蹤', 'A trace ties the request to its timings and status. The dashboard derives per-service latency, throughput and errors from each batch.', '追蹤紀錄把請求、耗時和狀態連在一起。儀表板從每批請求計算各服務的延遲、吞吐量和錯誤率。']
      ],
      notes: [
        ['Reading the error budget', '如何解讀錯誤預算', 'A request meets the objective when it succeeds within 250 ms. The selected target determines how many misses the time window can absorb. Inspect the full distribution to see how the slowest requests affect P99.', '請求須成功並在 250 毫秒內完成。調整服務目標，觀察時段內可容許的失誤次數，再看最慢的一批請求如何影響 P99。'],
        ['Where did the time go?', '時間花在哪裏？', 'A parent span already includes time spent downstream. Subtract the child span to see how long the parent itself took. Adding them would count the same work twice.', '上游的耗時已包含下游呼叫。扣除下游時間才得到服務本身的耗時，直接相加會重複計算。'],
        ['A controlled rollout', '逐步部署', 'The trace ID determines which requests reach the canary. Increase its share, compare the error rates and roll back. Replay the recorded samples to check when the gateway recovered.', '追蹤 ID 決定哪些請求會進入新版。逐步增加流量、比較錯誤率，再回滾，並重播已記錄的樣本以找出閘道恢復的時間。']
      ]
    },
    'booking-engine': {
      title: 'Booking Engine',
      steps: [
        ['Guest', '顧客', 'A guest picks a studio, date and hour. The calendar shows the state at the time of that choice.', '顧客選擇工作室、日期和時段，日曆顯示選擇當刻的狀態。'],
        ['Slot', '時段', 'The simulation keeps one record per studio, day and hour. The slot version changes when someone updates it.', '模擬器按工作室、日期和時段保存紀錄，每次更新會改變該時段的版本。'],
        ['Decision', '預約判定', 'A valid request can take a free slot. A later request using an older version gets a conflict and can try another time.', '有效的請求可以預訂空置時段。若另一個請求仍使用舊版本，就會收到衝突提示，可另選時間。'],
        ['Calendar', '日曆', 'The guest view and staff calendar read the same in-memory schedule. A release can pass the slot to the first guest on the waiting list.', '顧客和職員在同一分頁共用一份日程。時段釋出時，候補名單上的第一位顧客可優先確認。']
      ],
      notes: [
        ['One slot, several requests', '多人預約同一時段', 'Up to eight guests read the same slot version. The browser processes their drafts in order. A successful booking changes the version and the remaining drafts become stale.', '最多八位顧客讀取同一版本的時段，瀏覽器再依次處理請求。一筆預約成功後版本便會更新，其餘請求因此失效。'],
        ['Retrying a write', '重送請求', 'Try a failed write. Rollback restores the slot and queue together. After a successful write, resending the same request returns its receipt. Check the audit log to see which action changed the calendar.', '試試模擬寫入失敗，觀察時段與候補名單一起還原。寫入成功後，重送同一筆請求會取得原收據。從操作紀錄可查出哪一步更改了日曆。'],
        ['Changing plans safely', '保留原有預約', 'A move only releases the original booking once the destination is available. A waiting guest gets a time-limited hold so an unanswered offer cannot block the calendar indefinitely.', '只有目標時段可供預約時，才會放回原有時段。候補者的優先確認有時限，避免無人回應的安排長期佔用日曆。']
      ]
    },
    'model-viewer': {
      title: '3D Model Viewer',
      steps: [
        ['Local file', '本機檔案', 'The browser reads a local OBJ, GLB or glTF mesh. You can also start with the built-in mechanical switch.', '瀏覽器直接讀取本機 OBJ、GLB 或 glTF 網格，也可使用內置機械鍵軸。'],
        ['Geometry', '幾何', 'Typed arrays store mesh data. Transforms position the parts and separate them in the exploded view.', '型別陣列儲存網格。座標變換會放置各個零件，並在分解視圖拉開距離。'],
        ['Section', '剖面', 'The renderer interpolates the distance to the section plane. It discards pixels on the hidden side before writing depth and part IDs.', '繪圖引擎以插值計算像素與剖切平面的距離，在寫入深度及零件編號前，先捨棄背面的像素。'],
        ['Pixels', '像素', 'The CPU draws the projected triangles. A depth buffer keeps the nearest surface for each pixel and a part ID lets you select it.', 'CPU 繪製投影後的三角形。深度緩衝區保留每個像素最近的表面，零件編號則讓你點選零件。']
      ],
      notes: [
        ['Taking the switch apart', '拆開鍵軸', 'Each of the six parts follows a defined path. Imported glTF meshes use their centres to estimate a direction. Isolate a component in the tree, then choose a camera angle to inspect it.', '六個內置零件各有指定的分解方向，載入的 glTF 網格則以中心位置估算方向。選擇單一零件，再切換相機角度觀察。'],
        ['One model, two finishes', '一個模型，兩種材質', 'Both sides of the comparison share geometry, camera and lighting. Drag the divider to isolate how the finish changes the highlights.', '比較畫面的兩側共用模型、鏡頭和光源。拖曳分隔線就能看出材質對反光的影響。'],
        ['What the dimensions mean', '如何解讀尺寸', 'Measurements use the original model units and the bounds before clipping. Exploding the assembly increases the spacing between parts. A mesh alone may not tell us the physical scale.', '尺寸以原始模型單位顯示，量度剖切前的邊界。分解視圖會增加零件間距。單憑網格未必能推斷實際比例。']
      ]
    }
  }
  function el(tag, text) {
    const node = document.createElement(tag)
    node.textContent = text
    return node
  }
  function diagram(steps) {
    const flow = el('div','')
    flow.className = 'flow'
    const detail = el('p','')
    detail.setAttribute('aria-live','polite')
    function select(index) {
      Array.from(flow.children).forEach((b, i) => b.setAttribute('aria-pressed',String(index === i)))
      detail.textContent = lang(steps[index].slice(2))
    }
    steps.forEach((step, i) => {
      const button = el('button','')
      button.append(el('span','0'+(i+1)), el('strong',lang(step)))
      button.onclick = () => select(i)
      flow.append(button)
    })
    body.append(flow, detail)
    select(0)
  }
  const parse = () => location.hash.match(/^#(system-observatory|booking-engine|model-viewer)-(architecture|notes)$/)
  function openGuide() {
    const parts = parse()
    if (!parts) { if (guide.open) guide.close(); return }
    const [,slug,page] = parts, data = docs[slug]
    title.textContent = data.title
    launch.href = NCSLang.href(slug+'/')
    architecture.href = '#'+slug+'-architecture'
    notes.href = '#'+slug+'-notes'
    for (const a of [architecture,notes]) a.setAttribute('aria-current',a.hash===location.hash?'page':'false')
    body.replaceChildren()
    if (page === 'architecture') diagram(data.steps)
    else for (const entry of data.notes) body.append(el('h3',lang(entry)),el('p',lang(entry.slice(2))))
    if (!guide.open) guide.showModal()
    guide.scrollTop = 0
  }
  guide.querySelector('button').onclick = () => guide.close()
  guide.onclick = e => {
    if (e.target !== guide) return
    const r = guide.getBoundingClientRect()
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) guide.close()
  }
  guide.onclose = () => {
    if (parse()) window.history.replaceState(null,'','#projects')
  }
  for (const a of [architecture, notes]) a.onclick = e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    history.replaceState(null,'',a.href)
    openGuide()
  }
  addEventListener('hashchange',openGuide)
  if (parse()) {
    document.querySelector('#projects').scrollIntoView({behavior:'instant'})
    openGuide()
  }
})()
