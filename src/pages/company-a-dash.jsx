import React, { useEffect, useState } from 'react'
import Button from '../components/Button'
import Input from '../components/Input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Button as UiButton } from '../components/ui/button'
import { navigateTo } from '../lib/navigation'

const apiBaseUrl = import.meta.env.DEV ? '/api' : (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000')
const accessTokenKey = 'saas_access_token'
const refreshTokenKey = 'saas_refresh_token'

function decodeJwtPayload(token) {
  try {
    const payload = token.split('.')[1]
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const json = atob(normalized)
    return JSON.parse(json)
  } catch {
    return null
  }
}

function getStoredAccessToken() {
  return localStorage.getItem(accessTokenKey) || ''
}

function getStoredRefreshToken() {
  return localStorage.getItem(refreshTokenKey) || ''
}

function storeTokens(tokens) {
  localStorage.setItem(accessTokenKey, tokens.access)
  if (tokens.refresh) {
    localStorage.setItem(refreshTokenKey, tokens.refresh)
  }
}

function clearTokens() {
  localStorage.removeItem(accessTokenKey)
  localStorage.removeItem(refreshTokenKey)
}

async function loginWithToken(credentials) {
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

export default function CompanyAdminLogin({ mode = 'login' } = {}) {
  const [form, setForm] = useState({ email_id: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [claims, setClaims] = useState(null)
  const [accessToken, setAccessToken] = useState(getStoredAccessToken())
  const [branches, setBranches] = useState([])
  const [branchUsers, setBranchUsers] = useState([])
  const [branchLoading, setBranchLoading] = useState(false)
  const [branchSubmitting, setBranchSubmitting] = useState(false)
  const [branchMessage, setBranchMessage] = useState('')
  const [branchEditingId, setBranchEditingId] = useState(null)
  const [userLoading, setUserLoading] = useState(false)
  const [userSubmitting, setUserSubmitting] = useState(false)
  const [userMessage, setUserMessage] = useState('')
  const [branchUserEditingId, setBranchUserEditingId] = useState(null)
  const [branchForm, setBranchForm] = useState({
    name: '',
    address: '',
    mobile_num: '',
    email_id: '',
    gst_num: '',
  })
  const [branchUserForm, setBranchUserForm] = useState({
    full_name: '',
    email_id: '',
    mobile_num: '',
    password: '',
    role: 'MANAGER',
    branch: '',
  })

  useEffect(() => {
    if (accessToken) {
      setClaims(decodeJwtPayload(accessToken))
    }
  }, [accessToken])

  useEffect(() => {
    const token = getStoredAccessToken()
    const payload = decodeJwtPayload(token)

    if (mode === 'dashboard') {
      if (!token || payload?.role !== 'COMPANY_ADMIN') {
        navigateTo('/', { replace: true })
      }
      return
    }

    if (token && payload?.role === 'COMPANY_ADMIN') {
      navigateTo('/company-admin/dashboard', { replace: true })
    }
  }, [mode])

  async function refreshBranches() {
    if (!accessToken) {
      setBranches([])
      return
    }

    setBranchLoading(true)
    try {
      const response = await fetch(`${apiBaseUrl}/branches/`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })

      if (!response.ok) {
        throw new Error('Failed to load branches')
      }

      const data = await response.json()
      setBranches(Array.isArray(data) ? data : [])
    } catch {
      setBranches([])
    } finally {
      setBranchLoading(false)
    }
  }

  async function refreshBranchUsers() {
    if (!accessToken) {
      setBranchUsers([])
      return
    }

    setUserLoading(true)
    try {
      const response = await fetch(`${apiBaseUrl}/users/`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })

      if (!response.ok) {
        throw new Error('Failed to load branch users')
      }

      const data = await response.json()
      setBranchUsers(Array.isArray(data) ? data : [])
    } catch {
      setBranchUsers([])
    } finally {
      setUserLoading(false)
    }
  }

  useEffect(() => {
    if (!accessToken) {
      setBranches([])
      setBranchUsers([])
      return
    }

    refreshBranches()
  }, [accessToken])

  useEffect(() => {
    if (!accessToken) {
      setBranchUsers([])
      return
    }

    refreshBranchUsers()
  }, [accessToken])

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function handleBranchChange(event) {
    const { name, value } = event.target
    setBranchForm((current) => ({ ...current, [name]: value }))
  }

  function handleBranchUserChange(event) {
    const { name, value } = event.target
    setBranchUserForm((current) => ({ ...current, [name]: value }))
  }

  function startEditingBranch(branch) {
    setBranchEditingId(branch.branch_id)
    setBranchForm({
      name: branch.name || '',
      address: branch.address || '',
      mobile_num: branch.mobile_num || '',
      email_id: branch.email_id || '',
      gst_num: branch.gst_num || '',
    })
    setBranchMessage('Editing existing branch. Save to update or delete to remove it.')
  }

  function cancelEditingBranch() {
    setBranchEditingId(null)
    setBranchForm({ name: '', address: '', mobile_num: '', email_id: '', gst_num: '' })
    setBranchMessage('')
  }

  function startEditingBranchUser(user) {
    setBranchUserEditingId(user.user_id)
    setBranchUserForm({
      full_name: user.full_name || '',
      email_id: user.email_id || '',
      mobile_num: user.mobile_num || '',
      password: '',
      role: user.role || 'MANAGER',
      branch: user.branch || '',
    })
    setUserMessage('Editing existing user. Leave password blank to keep it unchanged.')
  }

  function cancelEditingBranchUser() {
    setBranchUserEditingId(null)
    setBranchUserForm({ full_name: '', email_id: '', mobile_num: '', password: '', role: 'MANAGER', branch: '' })
    setUserMessage('')
  }

  function handleLogout() {
    clearTokens()
    setAccessToken('')
    setClaims(null)
    setMessage('Logged out.')
    setBranches([])
    setBranchUsers([])
    setBranchEditingId(null)
    setBranchUserEditingId(null)
    navigateTo('/', { replace: true })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      const tokens = await loginWithToken(form)
      const decoded = decodeJwtPayload(tokens.access)

      if (decoded?.role !== 'COMPANY_ADMIN') {
        throw new Error('This login is for COMPANY_ADMIN users only.')
      }

      storeTokens(tokens)
      setAccessToken(tokens.access)
      setClaims(decoded)
      setMessage('Logged in successfully. The access token is now attached to authenticated requests.')
    } catch (error) {
      clearTokens()
      setAccessToken('')
      setClaims(null)
      setMessage(error instanceof Error ? error.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  async function handleBranchSubmit(event) {
    event.preventDefault()
    setBranchSubmitting(true)
    setBranchMessage('')

    if (!claims?.tenant_id) {
      setBranchMessage('This company admin token does not include a tenant_id.')
      setBranchSubmitting(false)
      return
    }

    const payload = {
      tenant: claims.tenant_id,
      name: branchForm.name,
      address: branchForm.address || null,
      mobile_num: branchForm.mobile_num || null,
      email_id: branchForm.email_id || null,
      gst_num: branchForm.gst_num || null,
    }

    try {
      const isEditing = branchEditingId !== null
      const response = await fetch(`${apiBaseUrl}/branches/${isEditing ? `${branchEditingId}/` : ''}`, {
        method: isEditing ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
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
        const messageText = data?.detail || Object.values(data || {}).flat().join(' ') || `Could not create branch (${response.status})`
        throw new Error(messageText)
      }

      setBranchMessage(isEditing ? 'Branch updated successfully. Refresh pgAdmin to see the updated row.' : 'Branch created successfully. Refresh pgAdmin to see the new row.')
      setBranchForm({ name: '', address: '', mobile_num: '', email_id: '', gst_num: '' })
      setBranchEditingId(null)
      await refreshBranches()
    } catch (error) {
      setBranchMessage(error instanceof Error ? error.message : 'Could not create branch')
    } finally {
      setBranchSubmitting(false)
    }
  }

  async function deleteBranch(branchId) {
    if (!window.confirm('Delete this branch?')) {
      return
    }

    setBranchMessage('')
    try {
      const response = await fetch(`${apiBaseUrl}/branches/${branchId}/`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })

      if (!response.ok && response.status !== 204) {
        throw new Error(`Could not delete branch (${response.status})`)
      }

      if (branchEditingId === branchId) {
        cancelEditingBranch()
      }
      if (branchUserForm.branch === String(branchId)) {
        setBranchUserForm((current) => ({ ...current, branch: '' }))
      }
      if (branchUserEditingId) {
        cancelEditingBranchUser()
      }
      await refreshBranches()
      await refreshBranchUsers()
    } catch (error) {
      setBranchMessage(error instanceof Error ? error.message : 'Could not delete branch')
    }
  }

  async function handleBranchUserSubmit(event) {
    event.preventDefault()
    setUserSubmitting(true)
    setUserMessage('')

    if (!claims?.tenant_id) {
      setUserMessage('This company admin token does not include a tenant_id.')
      setUserSubmitting(false)
      return
    }

    if (!branchUserForm.branch) {
      setUserMessage('Please select a branch first.')
      setUserSubmitting(false)
      return
    }

    const payload = {
      full_name: branchUserForm.full_name,
      email_id: branchUserForm.email_id,
      mobile_num: branchUserForm.mobile_num,
      password: branchUserForm.password,
      role: branchUserForm.role,
      tenant: claims.tenant_id,
      branch: Number(branchUserForm.branch),
      is_active: true,
      is_staff: false,
    }

    try {
      const isEditing = branchUserEditingId !== null
      if (isEditing && !branchUserForm.password) {
        delete payload.password
      }

      const response = await fetch(`${apiBaseUrl}/users/${isEditing ? `${branchUserEditingId}/` : ''}`, {
        method: isEditing ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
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
        const messageText = data?.detail || Object.values(data || {}).flat().join(' ') || `Could not create branch user (${response.status})`
        throw new Error(messageText)
      }

      setUserMessage(isEditing ? 'Branch user updated successfully. Refresh pgAdmin to see the updated row.' : 'Branch user created successfully. Refresh pgAdmin to see the new row.')
      setBranchUserForm({ full_name: '', email_id: '', mobile_num: '', password: '', role: 'MANAGER', branch: '' })
      setBranchUserEditingId(null)
      await refreshBranchUsers()
    } catch (error) {
      setUserMessage(error instanceof Error ? error.message : 'Could not create branch user')
    } finally {
      setUserSubmitting(false)
    }
  }

  async function deleteBranchUser(userId) {
    if (!window.confirm('Delete this branch user?')) {
      return
    }

    setUserMessage('')
    try {
      const response = await fetch(`${apiBaseUrl}/users/${userId}/`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })

      if (!response.ok && response.status !== 204) {
        throw new Error(`Could not delete branch user (${response.status})`)
      }

      if (branchUserEditingId === userId) {
        cancelEditingBranchUser()
      }
      await refreshBranchUsers()
    } catch (error) {
      setUserMessage(error instanceof Error ? error.message : 'Could not delete branch user')
    }
  }

  const loginSection = (
    <section className="auth-grid-single">
      <Card className="dashboard-card">
        <CardHeader>
          <CardDescription>Company admin login</CardDescription>
          <CardTitle>Sign in to the tenant dashboard</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="tenant-form" onSubmit={handleSubmit}>
            <div className="field-grid">
              <Input label="Email" name="email_id" type="email" value={form.email_id} onChange={handleChange} placeholder="admin@tenant.com" required />
              <Input label="Password" name="password" type="password" value={form.password} onChange={handleChange} placeholder="Your password" required />
            </div>
            {message ? <div className="form-message">{message}</div> : null}
            <div className="form-actions">
              <Button type="submit" variant="primary">{loading ? 'Signing in...' : 'Get JWT token'}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="dashboard-card">
        <CardHeader>
          <CardDescription>Token behavior</CardDescription>
          <CardTitle>What the backend returns</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="token-card">
          <div className="token-box">
            <div className="token-label">Access token</div>
            <div className="token-value">Used on every authenticated request as <code>Authorization: Bearer &lt;token&gt;</code>.</div>
          </div>
          <div className="token-box">
            <div className="token-label">Refresh token</div>
            <div className="token-value">Stored locally so you can request a new access token later.</div>
          </div>
          <div className="token-box">
            <div className="token-label">JWT claims</div>
            <div className="token-value">This backend already adds <code>role</code>, <code>tenant_id</code>, and <code>branch_id</code> to the token.</div>
          </div>
          {claims ? (
            <div className="claims-grid">
              <div><span>Role</span><strong>{claims.role || '—'}</strong></div>
              <div><span>Tenant ID</span><strong>{claims.tenant_id ?? '—'}</strong></div>
              <div><span>Branch ID</span><strong>{claims.branch_id ?? '—'}</strong></div>
            </div>
          ) : null}
            {getStoredRefreshToken() ? <div className="token-box"><div className="token-label">Stored state</div><div className="token-value">JWT tokens are present in localStorage.</div></div> : null}
          </div>
        </CardContent>
      </Card>
    </section>
  )

  const dashboardSection = (
    <>
      <section className="forms-grid company-admin-grid">
        <Card className="dashboard-card">
          <CardHeader>
            <CardDescription>{claims?.tenant_id ? `Tenant ${claims.tenant_id}` : 'Branch creation'}</CardDescription>
            <CardTitle>{branchEditingId ? 'Edit Branch' : 'Add Branch'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="tenant-form" onSubmit={handleBranchSubmit}>
              {!accessToken ? <div className="form-message">Sign in first so the request can include a Bearer token.</div> : null}
              <div className="field-grid">
                <Input label="Branch name" name="name" value={branchForm.name} onChange={handleBranchChange} placeholder="Pune East Branch" required />
                <Input label="Mobile number" name="mobile_num" value={branchForm.mobile_num} onChange={handleBranchChange} placeholder="9876543210" />
                <Input label="Email" name="email_id" type="email" value={branchForm.email_id} onChange={handleBranchChange} placeholder="branch@tenant.com" />
                <Input label="GST number" name="gst_num" value={branchForm.gst_num} onChange={handleBranchChange} placeholder="Optional" />
              </div>
              <label className="field">
                <span className="field-label">Address</span>
                <textarea className="field-input field-textarea" name="address" value={branchForm.address} onChange={handleBranchChange} placeholder="Optional branch address" rows="4" />
              </label>
              <div className="form-message">Tenant is fixed from your JWT: {claims?.tenant_id ?? 'not available'}</div>
              {branchMessage ? <div className="form-message">{branchMessage}</div> : null}
              <div className="form-actions">
                {branchEditingId ? <Button type="button" variant="ghost" onClick={cancelEditingBranch}>Cancel edit</Button> : null}
                <Button type="submit" variant="primary">{branchSubmitting ? 'Saving...' : 'Create branch'}</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="dashboard-card">
          <CardHeader>
            <CardDescription>{branchLoading ? 'Loading branches...' : 'Fetched from /api/branches/'}</CardDescription>
            <CardTitle>Tenant Branches</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="tenant-list">
              {branches.length ? branches.map((branch) => (
                <div key={branch.branch_id} className="tenant-row">
                  <div>
                    <div className="tenant-name">{branch.name}</div>
                    <div className="tenant-meta">{branch.email_id || 'No email'} · {branch.mobile_num || 'No mobile'}</div>
                  </div>
                  <div className="tenant-meta actions-inline">
                    <span>Tenant {branch.tenant}</span>
                    <div className="tenant-row-actions">
                      <UiButton variant="outline" size="sm" onClick={() => startEditingBranch(branch)}>Edit</UiButton>
                      <UiButton size="sm" className="dashboard-danger-button" onClick={() => deleteBranch(branch.branch_id)}>Delete</UiButton>
                    </div>
                  </div>
                </div>
              )) : <div className="placeholder">No branches loaded yet.</div>}
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="forms-grid company-admin-grid">
        <Card className="dashboard-card">
          <CardHeader>
            <CardDescription>{claims?.tenant_id ? `Tenant ${claims.tenant_id}` : 'Branch user creation'}</CardDescription>
            <CardTitle>{branchUserEditingId ? 'Edit Branch User' : 'Add Branch User'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="tenant-form" onSubmit={handleBranchUserSubmit}>
              {!accessToken ? <div className="form-message">Sign in first so the request can include a Bearer token.</div> : null}
              <div className="field-grid">
                <Input label="Full name" name="full_name" value={branchUserForm.full_name} onChange={handleBranchUserChange} placeholder="Branch Manager Name" required />
                <Input label="Email" name="email_id" type="email" value={branchUserForm.email_id} onChange={handleBranchUserChange} placeholder="manager@tenant.com" required />
                <Input label="Mobile number" name="mobile_num" value={branchUserForm.mobile_num} onChange={handleBranchUserChange} placeholder="9876543210" required />
                <Input label="Password" name="password" type="password" value={branchUserForm.password} onChange={handleBranchUserChange} placeholder={branchUserEditingId ? 'Leave blank to keep current password' : 'Minimum 8 characters'} required={!branchUserEditingId} />
              </div>
              <div className="field-grid">
                <label className="field">
                  <span className="field-label">Role</span>
                  <select className="field-input" name="role" value={branchUserForm.role} onChange={handleBranchUserChange}>
                    <option value="MANAGER">Manager</option>
                    <option value="RECEPTIONIST">Receptionist</option>
                    <option value="TECHNICIAN">Technician</option>
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">Branch</span>
                  <select className="field-input" name="branch" value={branchUserForm.branch} onChange={handleBranchUserChange} required>
                    <option value="">Select branch</option>
                    {branches.map((branch) => (
                      <option key={branch.branch_id} value={branch.branch_id}>
                        {branch.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="form-message">Tenant is fixed from your JWT: {claims?.tenant_id ?? 'not available'}</div>
              {userMessage ? <div className="form-message">{userMessage}</div> : null}
              <div className="form-actions">
                {branchUserEditingId ? <Button type="button" variant="ghost" onClick={cancelEditingBranchUser}>Cancel edit</Button> : null}
                <Button type="submit" variant="primary">{userSubmitting ? 'Saving...' : 'Create branch user'}</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="dashboard-card">
          <CardHeader>
            <CardDescription>{userLoading ? 'Loading branch users...' : 'Fetched from /api/users/'}</CardDescription>
            <CardTitle>Branch Users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="tenant-list">
              {branchUsers.length ? branchUsers.filter((user) => user.role !== 'COMPANY_ADMIN').map((user) => (
                <div key={user.user_id} className="tenant-row">
                  <div>
                    <div className="tenant-name">{user.full_name || user.email_id}</div>
                    <div className="tenant-meta">{user.email_id} · {user.mobile_num || 'No mobile'}</div>
                  </div>
                  <div className="tenant-meta actions-inline">
                    <span>{user.role} · Branch {user.branch ?? '—'}</span>
                    <div className="tenant-row-actions">
                      <UiButton variant="outline" size="sm" onClick={() => startEditingBranchUser(user)}>Edit</UiButton>
                      <UiButton size="sm" className="dashboard-danger-button" onClick={() => deleteBranchUser(user.user_id)}>Delete</UiButton>
                    </div>
                  </div>
                </div>
              )) : <div className="placeholder">No branch users loaded yet.</div>}
            </div>
          </CardContent>
        </Card>
      </section>

    </>
  )

  return (
    <div className={mode === 'dashboard' ? 'superuser-dashboard-shell min-h-screen w-full' : 'page-shell auth-page'}>
      <header className="app-page-header px-6 py-6">
        <div className="mx-auto max-w-6xl rounded-3xl border border-black/10 bg-white/90 p-6 shadow-sm">
          <div className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-700">SaaS HVAC Portal</div>
          <h1 className="text-2xl font-semibold text-slate-900">
            {mode === 'dashboard' ? 'Company admin workspace' : 'Tenant login'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {mode === 'dashboard'
              ? 'Manage tenant branches and branch users from a single page.'
              : 'Sign in with your company admin credentials to open the tenant dashboard.'}
          </p>
        </div>
      </header>

      {mode === 'dashboard' ? (
        <div className="superuser-dashboard-page">
          <header className="superuser-dashboard-hero">
            <div>
              <div className="dashboard-kicker">Company control</div>
              <h1 className="dashboard-title">Company admin dashboard</h1>
              <p className="dashboard-subtitle">
                Manage branches and branch users for your tenant from one workspace.
              </p>
            </div>
            <div className="dashboard-actions">
              <Button variant="ghost" onClick={handleLogout}>Logout</Button>
            </div>
          </header>

          <section className="superuser-stats-grid">
            <Card className="dashboard-card">
              <CardHeader>
                <CardDescription>Branches</CardDescription>
                <CardTitle className="dashboard-stat-value">{branchLoading ? '—' : branches.length}</CardTitle>
              </CardHeader>
              <CardContent className="dashboard-card-note">Tenant branches loaded from the backend.</CardContent>
            </Card>
            <Card className="dashboard-card">
              <CardHeader>
                <CardDescription>Branch users</CardDescription>
                <CardTitle className="dashboard-stat-value">{userLoading ? '—' : branchUsers.filter((user) => user.role !== 'COMPANY_ADMIN').length}</CardTitle>
              </CardHeader>
              <CardContent className="dashboard-card-note">Managers, receptionists, and technicians.</CardContent>
            </Card>
            <Card className="dashboard-card dashboard-card-accent">
              <CardHeader>
                <CardDescription>Tenant</CardDescription>
                <CardTitle className="dashboard-stat-value">{claims?.tenant_id ?? '—'}</CardTitle>
              </CardHeader>
              <CardContent className="dashboard-card-note">All create/update actions stay inside this tenant.</CardContent>
            </Card>
          </section>

          {dashboardSection}
        </div>
      ) : (
        <div>
          <header className="auth-hero">
            <div>
              <div className="label">Company admin access</div>
              <h1>Sign in to the tenant dashboard</h1>
              <p className="sub">
                This page uses the existing Django JWT endpoint at <strong>/api/token/</strong>.
              </p>
            </div>
            <div className="actions">
            </div>
          </header>

          {loginSection}
        </div>
      )}
      <footer className="app-page-footer px-6 py-6 text-center text-sm text-slate-500">
        <div className="mx-auto max-w-6xl">© 2026 SaaS HVAC. Company admin dashboard.</div>
      </footer>
    </div>
  )
}