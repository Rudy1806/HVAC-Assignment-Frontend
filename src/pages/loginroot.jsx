import React, { useEffect, useState } from 'react'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { navigateTo } from '../lib/navigation'

async function loginWithToken(credentials) {
  const apiBaseUrl = import.meta.env.DEV ? '/api' : (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000')
  const response = await fetch(`${apiBaseUrl}/token/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(credentials),
  })

  const responseText = await response.text()
  let data = {}

  if (responseText) {
    try {
      data = JSON.parse(responseText)
    } catch {
      data = { detail: responseText }
    }
  }

  if (!response.ok) {
    const message = data?.detail || Object.values(data || {}).flat().join(' ') || `Login failed (${response.status})`
    throw new Error(message)
  }

  return data
}

const accessTokenKey = 'saas_access_token'
const refreshTokenKey = 'saas_refresh_token'

const branchRoles = new Set(['MANAGER', 'RECEPTIONIST', 'TECHNICIAN'])

function decodeJwtPayload(token) {
  try {
    const payload = token.split('.')[1]
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(normalized))
  } catch {
    return null
  }
}

function isTokenActive(payload) {
  if (!payload?.exp) {
    return false
  }

  return payload.exp * 1000 > Date.now()
}

function isSuperuserPayload(payload) {
  return Boolean(payload?.is_superuser || payload?.role === 'SUPERUSER')
}

function isCompanyAdminPayload(payload) {
  return payload?.role === 'COMPANY_ADMIN'
}

function isBranchUserPayload(payload) {
  return branchRoles.has(payload?.role)
}

function clearTokens() {
  localStorage.removeItem(accessTokenKey)
  localStorage.removeItem(refreshTokenKey)
}

function storeTokens(tokens) {
  localStorage.setItem(accessTokenKey, tokens.access)
  if (tokens.refresh) {
    localStorage.setItem(refreshTokenKey, tokens.refresh)
  }
}

export default function Superuser() {
  const [authSubmitting, setAuthSubmitting] = useState(false)
  const [authMessage, setAuthMessage] = useState('')
  const [authForm, setAuthForm] = useState({
    email_id: '',
    password: '',
  })

  useEffect(() => {
    const token = localStorage.getItem(accessTokenKey) || ''
    const payload = decodeJwtPayload(token)

    if (token && isSuperuserPayload(payload) && isTokenActive(payload)) {
      navigateTo('/superuser/dashboard', { replace: true })
      return
    }

    if (token && isCompanyAdminPayload(payload) && isTokenActive(payload)) {
      navigateTo('/company-admin/dashboard', { replace: true })
      return
    }

    if (token && isBranchUserPayload(payload) && isTokenActive(payload)) {
      navigateTo('/branch-user', { replace: true })
      return
    }

    if (token) {
      clearTokens()
    }
  }, [])

  async function handleLoginSubmit(event) {
    event.preventDefault()
    setAuthSubmitting(true)
    setAuthMessage('')

    try {
      const tokens = await loginWithToken(authForm)
      storeTokens(tokens)
      const payload = decodeJwtPayload(tokens.access)

      if (isSuperuserPayload(payload) && isTokenActive(payload)) {
        navigateTo('/superuser/dashboard', { replace: true })
        return
      }

      if (isCompanyAdminPayload(payload) && isTokenActive(payload)) {
        navigateTo('/company-admin/dashboard', { replace: true })
        return
      }

      if (isBranchUserPayload(payload) && isTokenActive(payload)) {
        navigateTo('/branch-user', { replace: true })
        return
      }

      throw new Error('Invalid credentials for all supported roles.')
    } catch (loginError) {
      setAuthMessage(loginError instanceof Error ? loginError.message : 'Login failed')
    } finally {
      setAuthSubmitting(false)
    }
  }

  function handleLogout() {
    clearTokens()
    setAuthMessage('Logged out.')
    setAuthForm({ email_id: '', password: '' })
    navigateTo('/', { replace: true })
  }

  function handleAuthChange(event) {
    const { name, value } = event.target
    setAuthForm((current) => ({ ...current, [name]: value }))
  }

  return (
    <div className="superuser-login-shell min-h-screen overflow-hidden bg-white text-black">
      <div className="superuser-bg pointer-events-none absolute inset-0 overflow-hidden">
        <div className="diamond diamond-center" />
        <div className="diamond diamond-left-a" />
        <div className="diamond diamond-left-b" />
        <div className="diamond diamond-left-c" />
        <div className="diamond diamond-right-a" />
        <div className="diamond diamond-right-b" />
        <div className="diamond diamond-right-c" />
        <div className="diamond diamond-far-left" />
        <div className="diamond diamond-far-right" />
      </div>

      <main className="relative z-10 flex min-h-screen items-center justify-center px-6 py-12">
        <Card className="superuser-login-card w-full max-w-3xl border-black/10 bg-white/100 backdrop-blur-xl shadow-2xl">
          <CardContent className="pt-8">
            <div className="mb-8 space-y-2 text-center">
              <div className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-700">SaaS HVAC Portal</div>
              <h1 className="text-4xl font-semibold text-slate-900">Sign in to continue</h1>
            </div>

            <div className="mb-8 border-t border-black/10" />

            <form className="superuser-login-form" onSubmit={handleLoginSubmit}>

              <div className="superuser-fields">
                <div className="superuser-field">
                  <Label htmlFor="superuser-email">Email</Label>
                  <Input id="superuser-email" className="superuser-input" name="email_id" type="email" value={authForm.email_id} onChange={handleAuthChange} placeholder="admin@company.com" required />
                </div>
                <div className="superuser-field">
                  <Label htmlFor="superuser-password">Password</Label>
                  <Input id="superuser-password" className="superuser-input" name="password" type="password" value={authForm.password} onChange={handleAuthChange} placeholder="Enter your password" required />
                </div>
              </div>

              {authMessage ? <div className="rounded-md border border-black/10 bg-black/5 px-3 py-2 text-sm text-black/70">{authMessage}</div> : null}

              <Button type="submit" size="lg" className="superuser-button w-full rounded-xl text-base tracking-wide">
                {authSubmitting ? 'Signing in...' : 'Enter dashboard'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>

      <footer className="app-page-footer relative z-10 px-6 py-6 text-center text-sm text-slate-500">
        <div className="mx-auto max-w-5xl">© 2026 SaaS HVAC. Secure access for superusers, company admins, and branch users.</div>
      </footer>
    </div>
  )
}
