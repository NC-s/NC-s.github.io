// An explicit language travels with a shared URL, even without browser storage.
(() => {
  const key = 'language'
  const initial = new URL(location.href).searchParams.get('lang')
  let zh = initial === 'zh-Hant' || initial === 'zh'
  if (!zh && initial !== 'en') {
    try { zh = localStorage.getItem(key) === 'zh' } catch {}
  }
  const code = () => zh ? 'zh-Hant' : 'en'
  function href(path) {
    if (!path || /^(#|\/\/|[a-z]+:)/i.test(path)) return path
    const url = new URL(path, document.baseURI)
    if (url.origin !== location.origin || !/(?:\/|\.html)$/.test(url.pathname)) return path
    url.searchParams.set('lang',code())
    return path.split(/[?#]/)[0] + url.search + url.hash
  }
  function localise(link) {
    if (!link.matches('a[href]:not([download])')) return
    const path = link.getAttribute('href')
    const next = href(path)
    if (path !== next) link.setAttribute('href',next)
  }
  function set(value) {
    zh = value === true || value === 'zh' || value === 'zh-Hant'
    try { localStorage.setItem(key,zh ? 'zh' : 'en') } catch {}
    const u = new URL(location.href)
    if (zh || u.searchParams.has('lang') || document.readyState !== 'loading') {
      u.searchParams.set('lang',code())
      if (location.href !== u.href) try { history.replaceState(history.state,'',u) } catch {}
    }
    if (document.documentElement.lang !== code()) document.documentElement.lang = code()
    document.querySelectorAll('a[href]').forEach(localise)
  }
  window.NCSLang = Object.freeze({set, href, get zh(){return zh}})
  set(zh)
  new MutationObserver(() => {
    const next = document.documentElement.lang.startsWith('zh')
    if (next !== zh) set(next)
  }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
  document.addEventListener('DOMContentLoaded',() => {
    document.querySelectorAll('a[href]').forEach(localise)
    new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'attributes') localise(record.target)
        else for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue
          if (node.tagName === 'A') localise(node)
          else node.querySelectorAll('a[href]').forEach(localise)
        }
      }
    }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['href']})
  })
})()
