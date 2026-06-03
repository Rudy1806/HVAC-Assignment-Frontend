export function navigateTo(pathname, { replace = false } = {}) {
  if (typeof window === 'undefined') {
    return
  }

  const nextUrl = pathname.startsWith('/') ? pathname : `/${pathname}`

  window.history[replace ? 'replaceState' : 'pushState']({}, '', nextUrl)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
