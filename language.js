// A language chosen on GitHub takes precedence once. Later switches belong to the visitor.
(() => {
  const u = new URL(location.href)
  const lang = u.searchParams.get('lang')
  if (!['en','zh-Hant','zh'].includes(lang)) return
  try {
    localStorage.setItem('language', lang === 'en' ? 'en' : 'zh')
    u.searchParams.delete('lang')
    history.replaceState(history.state,'',u)
  } catch { /* Leave the URL intact when storage is unavailable. */ }
})()
