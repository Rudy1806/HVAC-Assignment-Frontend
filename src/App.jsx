import React, { useEffect, useState } from 'react'
import CompanyAdminDash from './pages/company-a-dash'
import LoginRoot from './pages/loginroot'
import SuperAdminDash from './pages/super-a-dash'
import BranchUserDash from './pages/branch-u-dash'
import { navigateTo } from './lib/navigation'

export default function App() {
  const [pathname, setPathname] = useState(() => {
    if (window.location.pathname.startsWith('/superuser/dashboard')) {
      return '/superuser/dashboard'
    }

    return window.location.pathname
  })

  useEffect(() => {
    const syncPathname = () => {
      const nextPathname = window.location.pathname.startsWith('/superuser/dashboard')
        ? '/superuser/dashboard'
        : window.location.pathname

      setPathname(nextPathname)
    }

    const handleInternalNavigation = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return
      }

      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!anchor || (anchor.target && anchor.target !== '_self')) {
        return
      }

      const nextUrl = new URL(anchor.href, window.location.origin)
      if (nextUrl.origin !== window.location.origin) {
        return
      }

      event.preventDefault()
      navigateTo(`${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`)
    }

    window.addEventListener('popstate', syncPathname)
    document.addEventListener('click', handleInternalNavigation)

    syncPathname()

    return () => {
      window.removeEventListener('popstate', syncPathname)
      document.removeEventListener('click', handleInternalNavigation)
    }
  }, [pathname])

  if (pathname.startsWith('/company-admin/dashboard')) {
    return <CompanyAdminDash mode="dashboard" />
  }

  if (pathname.startsWith('/branch-user')) {
    return <BranchUserDash />
  }

  if (pathname.startsWith('/superuser/dashboard')) {
    return <SuperAdminDash />
  }

  return <LoginRoot />
}
