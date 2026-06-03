import React, { useEffect, useMemo, useState } from 'react'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import TextArea from '../components/TextArea'
import { navigateTo } from '../lib/navigation'

const apiBaseUrl = import.meta.env.DEV ? '/api' : (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000')
const accessTokenKey = 'saas_access_token'
const refreshTokenKey = 'saas_refresh_token'

const emptyTenantForm = {
  name: '',
  email_id: '',
  mobile_num: '',
  address: '',
  gst_num: '',
}

const emptyCompanyAdminForm = {
  full_name: '',
  email_id: '',
  mobile_num: '',
  password: '',
  tenant: '',
}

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

function getStoredAccessToken() {
  return localStorage.getItem(accessTokenKey) || ''
}

function getStoredRefreshToken() {
  return localStorage.getItem(refreshTokenKey) || ''
}

function clearTokens() {
  localStorage.removeItem(accessTokenKey)
  localStorage.removeItem(refreshTokenKey)
}

function parseResponseBody(responseText) {
  if (!responseText) {
    return {}
  }

  try {
    return JSON.parse(responseText)
  } catch {
    return { detail: responseText }
  }
}

async function refreshAccessToken() {
  const refresh = getStoredRefreshToken()
  if (!refresh) {
    throw new Error('Refresh token not available')
  }

  const response = await fetch(`${apiBaseUrl}/token/refresh/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ refresh }),
  })

  const responseText = await response.text()
  const data = parseResponseBody(responseText)

  if (!response.ok || !data.access) {
    throw new Error(data?.detail || `Token refresh failed (${response.status})`)
  }

  localStorage.setItem(accessTokenKey, data.access)
  return data.access
}

async function authorizedFetch(path, options = {}) {
  const headers = {
    ...(options.headers || {}),
  }

  const token = getStoredAccessToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers,
  })

  if (response.status !== 401) {
    return response
  }

  try {
    const refreshedToken = await refreshAccessToken()
    return fetch(`${apiBaseUrl}${path}`, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${refreshedToken}`,
      },
    })
  } catch {
    clearTokens()
    navigateTo('/', { replace: true })
    return response
  }
}

function formatDate(value) {
  if (!value) {
    return 'Unknown'
  }

  try {
    return new Date(value).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return value
  }
}

export default function SuperuserDashboard() {
  const [accessToken, setAccessToken] = useState(getStoredAccessToken())
  const [claims, setClaims] = useState(() => decodeJwtPayload(getStoredAccessToken()))
  const [sessionReady, setSessionReady] = useState(false)
  const [dashboardMessage, setDashboardMessage] = useState('')
  const [dashboardLoading, setDashboardLoading] = useState(false)
  const [dataReady, setDataReady] = useState(false)
  const [tenants, setTenants] = useState([])
  const [branches, setBranches] = useState([])
  const [users, setUsers] = useState([])
  const [companyAdmins, setCompanyAdmins] = useState([])
  const [tenantForm, setTenantForm] = useState(emptyTenantForm)
  const [tenantEditingId, setTenantEditingId] = useState(null)
  const [tenantSubmitting, setTenantSubmitting] = useState(false)
  const [tenantMessage, setTenantMessage] = useState('')
  const [companyAdminForm, setCompanyAdminForm] = useState(emptyCompanyAdminForm)
  const [companyAdminEditingId, setCompanyAdminEditingId] = useState(null)
  const [companyAdminSubmitting, setCompanyAdminSubmitting] = useState(false)
  const [companyAdminMessage, setCompanyAdminMessage] = useState('')

  useEffect(() => {
    const decoded = decodeJwtPayload(accessToken)
    if (!accessToken || !decoded || !isSuperuserPayload(decoded) || !isTokenActive(decoded)) {
      clearTokens()
      navigateTo('/', { replace: true })
      return
    }

    setClaims(decoded)
    setSessionReady(true)

  }, [accessToken])

  useEffect(() => {
    if (!sessionReady) {
      return
    }

    async function loadDashboardData() {
      setDashboardLoading(true)
      setDashboardMessage('')
      setDataReady(false)

      try {
        const [tenantResponse, branchResponse, userResponse] = await Promise.all([
          authorizedFetch('/tenants/'),
          authorizedFetch('/branches/'),
          authorizedFetch('/users/'),
        ])
        const companyAdminResponse = await authorizedFetch('/users/?role=COMPANY_ADMIN')

        if ([tenantResponse, branchResponse, userResponse, companyAdminResponse].some((response) => response.status === 401 || response.status === 403)) {
          clearTokens()
          navigateTo('/', { replace: true })
          return
        }

        const tenantData = tenantResponse.ok ? await tenantResponse.json() : []
        const branchData = branchResponse.ok ? await branchResponse.json() : []
        const userData = userResponse.ok ? await userResponse.json() : []
        const companyAdminData = companyAdminResponse.ok ? await companyAdminResponse.json() : []

        setTenants(Array.isArray(tenantData) ? tenantData : [])
        setBranches(Array.isArray(branchData) ? branchData : [])
        setUsers(Array.isArray(userData) ? userData : [])
        setCompanyAdmins(companyAdminData)
        setDataReady(true)
      } catch {
        setDashboardMessage('Could not load dashboard data right now.')
      } finally {
        setDashboardLoading(false)
      }
    }

    loadDashboardData()
  }, [sessionReady])

  const tenantMetrics = useMemo(() => {
    const branchCountByTenant = branches.reduce((map, branch) => {
      const key = String(branch.tenant)
      map[key] = (map[key] || 0) + 1
      return map
    }, {})

    const userCountByTenant = users.reduce((map, user) => {
      const key = String(user.tenant_id ?? '')
      if (!key) {
        return map
      }
      map[key] = (map[key] || 0) + 1
      return map
    }, {})

    return tenants.map((tenant) => {
      const key = String(tenant.tenant_id)
      return {
        ...tenant,
        branchCount: branchCountByTenant[key] || 0,
        userCount: userCountByTenant[key] || 0,
      }
    })
  }, [branches, tenants, users])

  function handleLogout() {
    clearTokens()
    setAccessToken('')
    setClaims(null)
    setSessionReady(false)
    setDashboardMessage('Logged out.')
    setDashboardLoading(false)
    setDataReady(false)
    setTenants([])
    setBranches([])
    setUsers([])
    setCompanyAdmins([])

    navigateTo('/', { replace: true })
  }

  function handleTenantChange(event) {
    const { name, value } = event.target
    setTenantForm((current) => ({ ...current, [name]: value }))
  }

  function handleCompanyAdminChange(event) {
    const { name, value } = event.target
    setCompanyAdminForm((current) => ({ ...current, [name]: value }))
  }

  function startEditingTenant(tenant) {
    setTenantEditingId(tenant.tenant_id)
    setTenantForm({
      name: tenant.name || '',
      email_id: tenant.email_id || '',
      mobile_num: tenant.mobile_num || '',
      address: tenant.address || '',
      gst_num: tenant.gst_num || '',
    })
    setTenantMessage('Editing tenant. Save changes or cancel to reset the form.')
  }

  function cancelEditingTenant() {
    setTenantEditingId(null)
    setTenantForm(emptyTenantForm)
    setTenantMessage('')
  }

  function startEditingCompanyAdmin(admin) {
    setCompanyAdminEditingId(admin.user_id)
    setCompanyAdminForm({
      full_name: admin.full_name || '',
      email_id: admin.email_id || '',
      mobile_num: admin.mobile_num || '',
      password: '',
      tenant: admin.tenant_id ? String(admin.tenant_id) : '',
    })
    setCompanyAdminMessage('Editing company admin. Save changes or cancel to reset the form.')
  }

  function cancelEditingCompanyAdmin() {
    setCompanyAdminEditingId(null)
    setCompanyAdminForm(emptyCompanyAdminForm)
    setCompanyAdminMessage('')
  }

  async function reloadTenants() {
    const [tenantResponse, branchResponse, userResponse] = await Promise.all([
      authorizedFetch('/tenants/'),
      authorizedFetch('/branches/'),
      authorizedFetch('/users/'),
    ])

    const tenantData = tenantResponse.ok ? await tenantResponse.json() : []
    const branchData = branchResponse.ok ? await branchResponse.json() : []
    const userData = userResponse.ok ? await userResponse.json() : []

    setTenants(Array.isArray(tenantData) ? tenantData : [])
    setBranches(Array.isArray(branchData) ? branchData : [])
    setUsers(Array.isArray(userData) ? userData : [])
  }

  async function reloadCompanyAdmins() {
    const response = await authorizedFetch('/users/?role=COMPANY_ADMIN')
    const responseText = await response.text()
    const data = parseResponseBody(responseText)

    if (!response.ok) {
      throw new Error(data?.detail || `Could not load company admins (${response.status})`)
    }

    setCompanyAdmins(Array.isArray(data) ? data : [])
  }

  async function handleTenantSubmit(event) {
    event.preventDefault()
    setTenantSubmitting(true)
    setTenantMessage('')

    const payload = {
      name: tenantForm.name.trim(),
      email_id: tenantForm.email_id.trim(),
      mobile_num: tenantForm.mobile_num.trim(),
      address: tenantForm.address.trim() || null,
      gst_num: tenantForm.gst_num.trim() || null,
    }

    try {
      const response = await authorizedFetch(
        `/tenants/${tenantEditingId ? `${tenantEditingId}/` : ''}`,
        {
          method: tenantEditingId ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        }
      )

      const responseText = await response.text()
      const data = parseResponseBody(responseText)

      if (!response.ok) {
        const errorMessage = data?.detail || Object.values(data || {}).flat().join(' ') || `Tenant save failed (${response.status})`
        throw new Error(errorMessage)
      }

      setTenantMessage(tenantEditingId ? 'Tenant updated successfully.' : 'Tenant created successfully.')
      setTenantForm(emptyTenantForm)
      setTenantEditingId(null)
      await reloadTenants()
    } catch (error) {
      setTenantMessage(error instanceof Error ? error.message : 'Could not save tenant')
    } finally {
      setTenantSubmitting(false)
    }
  }

  async function handleDeleteTenant(tenantId) {
    const confirmDelete = window.confirm('Delete this tenant? This also removes linked branches and users.')
    if (!confirmDelete) {
      return
    }

    try {
      const response = await authorizedFetch(`/tenants/${tenantId}/`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error(`Tenant delete failed (${response.status})`) 
      }

      if (tenantEditingId === tenantId) {
        cancelEditingTenant()
      }

      setTenantMessage('Tenant deleted successfully.')
      await reloadTenants()
      await reloadCompanyAdmins()
    } catch (error) {
      setTenantMessage(error instanceof Error ? error.message : 'Could not delete tenant')
    }
  }

  async function handleCompanyAdminSubmit(event) {
    event.preventDefault()
    setCompanyAdminSubmitting(true)
    setCompanyAdminMessage('')

    const payload = {
      full_name: companyAdminForm.full_name.trim(),
      email_id: companyAdminForm.email_id.trim(),
      mobile_num: companyAdminForm.mobile_num.trim(),
      role: 'COMPANY_ADMIN',
      tenant: Number(companyAdminForm.tenant),
    }

    if (companyAdminForm.password.trim()) {
      payload.password = companyAdminForm.password.trim()
    }

    try {
      const response = await authorizedFetch(
        `/users/${companyAdminEditingId ? `${companyAdminEditingId}/` : ''}`,
        {
          method: companyAdminEditingId ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        }
      )

      const responseText = await response.text()
      const data = parseResponseBody(responseText)

      if (!response.ok) {
        const errorMessage = data?.detail || Object.values(data || {}).flat().join(' ') || `Company admin save failed (${response.status})`
        throw new Error(errorMessage)
      }

      setCompanyAdminMessage(companyAdminEditingId ? 'Company admin updated successfully.' : 'Company admin created successfully.')
      setCompanyAdminForm(emptyCompanyAdminForm)
      setCompanyAdminEditingId(null)
      await reloadCompanyAdmins()
    } catch (error) {
      setCompanyAdminMessage(error instanceof Error ? error.message : 'Could not save company admin')
    } finally {
      setCompanyAdminSubmitting(false)
    }
  }

  async function handleDeleteCompanyAdmin(userId) {
    const confirmDelete = window.confirm('Delete this company admin?')
    if (!confirmDelete) {
      return
    }

    try {
      const response = await authorizedFetch(`/users/${userId}/`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error(`Company admin delete failed (${response.status})`)
      }

      if (companyAdminEditingId === userId) {
        cancelEditingCompanyAdmin()
      }

      setCompanyAdminMessage('Company admin deleted successfully.')
      await reloadCompanyAdmins()
    } catch (error) {
      setCompanyAdminMessage(error instanceof Error ? error.message : 'Could not delete company admin')
    }
  }

  if (!sessionReady) {
    return (
      <div className="superuser-dashboard-shell min-h-screen w-full">
        <div className="superuser-dashboard-page">
          <div className="dashboard-inline-message">Loading superuser dashboard...</div>
        </div>
      </div>
    )
  }

  return (
    <div className="superuser-dashboard-shell min-h-screen w-full">
      <div className="superuser-dashboard-overlay" />

      <div className="superuser-dashboard-page">
        <header className="superuser-dashboard-hero">
          <div>
            <div className="dashboard-kicker">Platform control</div>
            <h1 className="dashboard-title">Superuser dashboard</h1>
            <p className="dashboard-subtitle">
              Manage tenants, inspect global activity, and keep the platform organized from one clean workspace.
            </p>
            <div className="dashboard-badge-row">
              <span className="dashboard-badge">Access {claims?.role || 'SUPERUSER'}</span>
              <span className="dashboard-badge">{tenants.length} tenants</span>
              <span className="dashboard-badge">{branches.length} branches</span>
            </div>
          </div>

          <div className="dashboard-actions">
            <Button variant="ghost" onClick={handleLogout}>Logout</Button>
          </div>
        </header>

        <section className="superuser-stats-grid">
          <Card className="dashboard-card">
            <CardHeader>
              <CardDescription>Tenants</CardDescription>
              <CardTitle className="dashboard-stat-value">{dataReady ? tenants.length : '—'}</CardTitle>
            </CardHeader>
            <CardContent className="dashboard-card-note">All tenant records currently in the system.</CardContent>
          </Card>
          <Card className="dashboard-card">
            <CardHeader>
              <CardDescription>Branches</CardDescription>
              <CardTitle className="dashboard-stat-value">{dataReady ? branches.length : '—'}</CardTitle>
            </CardHeader>
            <CardContent className="dashboard-card-note">Branches linked across all tenants.</CardContent>
          </Card>
          <Card className="dashboard-card">
            <CardHeader>
              <CardDescription>Users</CardDescription>
              <CardTitle className="dashboard-stat-value">{dataReady ? users.filter((user) => Boolean(user.role)).length : '—'}</CardTitle>
            </CardHeader>
            <CardContent className="dashboard-card-note">Tenant users and company admins.</CardContent>
          </Card>
          <Card className="dashboard-card dashboard-card-accent">
            <CardHeader>
              <CardDescription>Dashboard status</CardDescription>
              <CardTitle className="dashboard-stat-value">{dashboardLoading ? 'Syncing' : 'Live'}</CardTitle>
            </CardHeader>
            <CardContent className="dashboard-card-note">Data loads from authenticated API requests and stays hidden until the session is verified.</CardContent>
          </Card>
        </section>

        {dashboardMessage ? <div className="dashboard-inline-message">{dashboardMessage}</div> : null}

        <section className="superuser-dashboard-grid">
          <Card className="dashboard-card dashboard-form-card">
            <CardHeader>
              <CardDescription>{tenantEditingId ? 'Update tenant details' : 'Create a tenant'}</CardDescription>
              <CardTitle>{tenantEditingId ? 'Edit Tenant' : 'New Tenant'}</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="superuser-dashboard-form" onSubmit={handleTenantSubmit}>
                <div className="dashboard-form-grid">
                  <label className="field">
                    <Label htmlFor="tenant-name">Name</Label>
                    <Input id="tenant-name" name="name" value={tenantForm.name} onChange={handleTenantChange} placeholder="Apex Cooling Pvt. Ltd." required />
                  </label>
                  <label className="field">
                    <Label htmlFor="tenant-email">Email</Label>
                    <Input id="tenant-email" name="email_id" type="email" value={tenantForm.email_id} onChange={handleTenantChange} placeholder="admin@tenant.com" required />
                  </label>
                  <label className="field">
                    <Label htmlFor="tenant-mobile">Mobile</Label>
                    <Input id="tenant-mobile" name="mobile_num" value={tenantForm.mobile_num} onChange={handleTenantChange} placeholder="9876543210" required />
                  </label>
                  <label className="field">
                    <Label htmlFor="tenant-gst">GST</Label>
                    <Input id="tenant-gst" name="gst_num" value={tenantForm.gst_num} onChange={handleTenantChange} placeholder="GST number" />
                  </label>
                </div>

                <TextArea label="Address" name="address" value={tenantForm.address} onChange={handleTenantChange} placeholder="Full company address" rows={4} />

                {tenantMessage ? <div className="dashboard-inline-message dashboard-inline-message-soft">{tenantMessage}</div> : null}

                <div className="dashboard-form-actions">
                  {tenantEditingId ? (
                    <Button type="button" variant="outline" onClick={cancelEditingTenant}>Cancel</Button>
                  ) : null}
                  <Button type="submit" size="lg" className="dashboard-submit-button">
                    {tenantSubmitting ? 'Saving...' : tenantEditingId ? 'Update tenant' : 'Create tenant'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="dashboard-card dashboard-list-card">
            <CardHeader>
              <CardDescription>Tenant directory</CardDescription>
              <CardTitle>Manage existing tenants</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="dashboard-tenant-list">
                {tenantMetrics.length ? tenantMetrics.map((tenant) => (
                  <div key={tenant.tenant_id} className="tenant-item">
                    <div className="tenant-item-main">
                      <div className="tenant-item-title-row">
                        <div>
                          <div className="tenant-item-title">{tenant.name}</div>
                          <div className="tenant-item-meta">{tenant.email_id}</div>
                        </div>
                        <span className="tenant-chip">ID {tenant.tenant_id}</span>
                      </div>
                      <div className="tenant-item-meta">{tenant.mobile_num || 'No mobile'} · {tenant.branchCount} branches · {tenant.userCount} users</div>
                      <div className="tenant-item-meta">{tenant.address || 'No address provided'}</div>
                      <div className="tenant-item-meta">GST: {tenant.gst_num || 'Not set'} · Created {formatDate(tenant.created_at)}</div>
                    </div>

                    <div className="tenant-row-actions">
                      <Button variant="outline" size="sm" onClick={() => startEditingTenant(tenant)}>Edit</Button>
                      <Button size="sm" className="dashboard-danger-button" onClick={() => handleDeleteTenant(tenant.tenant_id)}>Delete</Button>
                    </div>
                  </div>
                )) : (
                  <div className="dashboard-empty">No tenants available yet. Create the first tenant using the form on the left.</div>
                )}
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="superuser-dashboard-grid">
          <Card className="dashboard-card dashboard-form-card">
            <CardHeader>
              <CardDescription>{companyAdminEditingId ? 'Update company admin' : 'Create a company admin'}</CardDescription>
              <CardTitle>{companyAdminEditingId ? 'Edit Company Admin' : 'New Company Admin'}</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="superuser-dashboard-form" onSubmit={handleCompanyAdminSubmit}>
                <div className="dashboard-form-grid">
                  <label className="field">
                    <Label htmlFor="company-admin-name">Full name</Label>
                    <Input id="company-admin-name" name="full_name" value={companyAdminForm.full_name} onChange={handleCompanyAdminChange} placeholder="Company admin name" required />
                  </label>
                  <label className="field">
                    <Label htmlFor="company-admin-email">Email</Label>
                    <Input id="company-admin-email" name="email_id" type="email" value={companyAdminForm.email_id} onChange={handleCompanyAdminChange} placeholder="admin@tenant.com" required />
                  </label>
                  <label className="field">
                    <Label htmlFor="company-admin-mobile">Mobile</Label>
                    <Input id="company-admin-mobile" name="mobile_num" value={companyAdminForm.mobile_num} onChange={handleCompanyAdminChange} placeholder="9876543210" required />
                  </label>
                  <label className="field">
                    <Label htmlFor="company-admin-tenant">Tenant</Label>
                    <select id="company-admin-tenant" className="field-input" name="tenant" value={companyAdminForm.tenant} onChange={handleCompanyAdminChange} required>
                      <option value="">Select tenant</option>
                      {tenants.map((tenant) => (
                        <option key={tenant.tenant_id} value={tenant.tenant_id}>
                          {tenant.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="field">
                  <span className="field-label">Password {companyAdminEditingId ? '(leave blank to keep existing)' : ''}</span>
                  <Input name="password" type="password" value={companyAdminForm.password} onChange={handleCompanyAdminChange} placeholder="Temporary or permanent password" required={!companyAdminEditingId} />
                </label>

                {companyAdminMessage ? <div className="dashboard-inline-message dashboard-inline-message-soft">{companyAdminMessage}</div> : null}

                <div className="dashboard-form-actions">
                  {companyAdminEditingId ? (
                    <Button type="button" variant="outline" onClick={cancelEditingCompanyAdmin}>Cancel</Button>
                  ) : null}
                  <Button type="submit" size="lg" className="dashboard-submit-button">
                    {companyAdminSubmitting ? 'Saving...' : companyAdminEditingId ? 'Update company admin' : 'Create company admin'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="dashboard-card dashboard-list-card">
            <CardHeader>
              <CardDescription>Company admin directory</CardDescription>
              <CardTitle>Manage company admins</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="dashboard-tenant-list">
                {companyAdmins.length ? companyAdmins.map((admin) => (
                  <div key={admin.user_id} className="tenant-item">
                    <div className="tenant-item-main">
                      <div className="tenant-item-title-row">
                        <div>
                          <div className="tenant-item-title">{admin.full_name}</div>
                          <div className="tenant-item-meta">{admin.email_id}</div>
                        </div>
                        <span className="tenant-chip">ID {admin.user_id}</span>
                      </div>
                      <div className="tenant-item-meta">Tenant {admin.tenant_id ?? 'Not set'} · {admin.mobile_num || 'No mobile'}</div>
                      <div className="tenant-item-meta">Status: {admin.is_active ? 'Active' : 'Inactive'}</div>
                    </div>

                    <div className="tenant-row-actions">
                      <Button variant="outline" size="sm" onClick={() => startEditingCompanyAdmin(admin)}>Edit</Button>
                      <Button size="sm" className="dashboard-danger-button" onClick={() => handleDeleteCompanyAdmin(admin.user_id)}>Delete</Button>
                    </div>
                  </div>
                )) : (
                  <div className="dashboard-empty">No company admins available yet. Create the first company admin using the form on the left.</div>
                )}
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
      <footer className="app-page-footer px-6 py-6 text-center text-sm text-slate-500">
        <div className="mx-auto max-w-6xl">© 2026 SaaS HVAC. Superuser platform dashboard.</div>
      </footer>
    </div>
  )
}
