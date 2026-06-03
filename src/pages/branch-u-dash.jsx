import React, { useEffect, useMemo, useState } from 'react'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import TextArea from '../components/TextArea'
import {
  apiFetch,
  clearTokens,
  decodeJwtPayload,
  getStoredAccessToken,
  getStoredRefreshToken,
} from '../lib/branchUserAuth'
import { navigateTo } from '../lib/navigation'

const emptyCustomerForm = {
  name: '',
  mobile_num: '',
  alternate_mobile_num: '',
  email_id: '',
  customer_type: 'residential',
  billing_address: '',
}

const emptyAddressForm = {
  customer: '',
  service_address: '',
  city: '',
  state: '',
  pincode: '',
  landmark: '',
  customer_type: 'residential',
}

function safeCount(value) {
  return Array.isArray(value) ? value.length : 0
}

export default function BranchUserWorkspace() {
  const [customers, setCustomers] = useState([])
  const [addresses, setAddresses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [claims, setClaims] = useState(() => decodeJwtPayload(getStoredAccessToken()))
  const [accessToken, setAccessToken] = useState(getStoredAccessToken())
  const [customerForm, setCustomerForm] = useState(emptyCustomerForm)
  const [addressForm, setAddressForm] = useState(emptyAddressForm)
  const [customerMessage, setCustomerMessage] = useState('')
  const [addressMessage, setAddressMessage] = useState('')
  const [customerSubmitting, setCustomerSubmitting] = useState(false)
  const [addressSubmitting, setAddressSubmitting] = useState(false)

  const branchLabel = useMemo(() => {
    if (!claims) {
      return 'Branch workspace'
    }

    return `Branch ${claims.branch_id || 'n/a'} · Tenant ${claims.tenant_id || 'n/a'}`
  }, [claims])

  const customerNameById = useMemo(() => {
    return customers.reduce((map, customer) => {
      map[customer.customer_id] = customer.name
      return map
    }, {})
  }, [customers])

  const activeCustomerCount = useMemo(() => customers.filter((customer) => customer.is_active).length, [customers])

  const defaultAddressCount = useMemo(() => addresses.filter((address) => address.is_default).length, [addresses])

  async function loadWorkspaceData() {
    if (!getStoredAccessToken() && !getStoredRefreshToken()) {
      setCustomers([])
      setAddresses([])
      setError('Sign in with a branch user account to load this workspace.')
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const [customerResponse, addressResponse] = await Promise.all([
        apiFetch('/customers/'),
        apiFetch('/customer-addresses/'),
      ])

      const customerData = customerResponse.ok ? await customerResponse.json() : []
      const addressData = addressResponse.ok ? await addressResponse.json() : []

      setCustomers(Array.isArray(customerData) ? customerData : [])
      setAddresses(Array.isArray(addressData) ? addressData : [])
      setError('')
      setAccessToken(getStoredAccessToken())
      setClaims(decodeJwtPayload(getStoredAccessToken()))
    } catch (loadError) {
      setCustomers([])
      setAddresses([])
      setError(loadError instanceof Error ? loadError.message : 'Failed to load workspace data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadWorkspaceData()
  }, [])

  function handleCustomerChange(event) {
    const { name, value } = event.target
    setCustomerForm((current) => ({ ...current, [name]: value }))
  }

  function handleAddressChange(event) {
    const { name, value } = event.target
    setAddressForm((current) => ({ ...current, [name]: value }))
  }

  function handleLogout() {
    clearTokens()
    setAccessToken('')
    setClaims(null)
    setCustomers([])
    setAddresses([])
    setError('Logged out. Sign in again to reopen the branch dashboard.')
    navigateTo('/', { replace: true })
  }

  async function handleCustomerSubmit(event) {
    event.preventDefault()
    setCustomerSubmitting(true)
    setCustomerMessage('')

    const payload = {
      ...customerForm,
      alternate_mobile_num: customerForm.alternate_mobile_num || null,
      email_id: customerForm.email_id || null,
      billing_address: customerForm.billing_address || null,
    }

    try {
      const response = await apiFetch('/customers/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const responseData = await response.json()

      if (!response.ok) {
        const message = typeof responseData === 'object' && responseData !== null
          ? Object.values(responseData).flat().join(' ')
          : 'Could not create customer'
        throw new Error(message)
      }

      setCustomerMessage('Customer created successfully.')
      setCustomerForm(emptyCustomerForm)
      await loadWorkspaceData()
    } catch (submitError) {
      setCustomerMessage(submitError instanceof Error ? submitError.message : 'Could not create customer')
    } finally {
      setCustomerSubmitting(false)
    }
  }

  async function handleAddressSubmit(event) {
    event.preventDefault()
    setAddressSubmitting(true)
    setAddressMessage('')

    const payload = {
      ...addressForm,
      customer: Number(addressForm.customer),
      landmark: addressForm.landmark || null,
    }

    try {
      const response = await apiFetch('/customer-addresses/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const responseData = await response.json()

      if (!response.ok) {
        const message = typeof responseData === 'object' && responseData !== null
          ? Object.values(responseData).flat().join(' ')
          : 'Could not create service address'
        throw new Error(message)
      }

      setAddressMessage('Service address added successfully.')
      setAddressForm(emptyAddressForm)
      await loadWorkspaceData()
    } catch (submitError) {
      setAddressMessage(submitError instanceof Error ? submitError.message : 'Could not create service address')
    } finally {
      setAddressSubmitting(false)
    }
  }

  return (
    <div className="superuser-dashboard-shell branch-dashboard-shell min-h-screen w-full">
      <div className="superuser-dashboard-overlay" />

      <div className="superuser-dashboard-page">
        <header className="superuser-dashboard-hero">
          <div>
            <div className="dashboard-kicker">Branch operations</div>
            <h1 className="dashboard-title">Branch user dashboard</h1>
            <p className="dashboard-subtitle">
              Register customers, add service addresses, and keep the branch queue moving from one workspace.
            </p>
            <div className="dashboard-badge-row">
              <span className="dashboard-badge">{branchLabel}</span>
              <span className="dashboard-badge">{safeCount(customers)} customers</span>
              <span className="dashboard-badge">{safeCount(addresses)} addresses</span>
            </div>
          </div>

          <div className="dashboard-actions">
            <Button variant="ghost" onClick={handleLogout}>Logout</Button>
          </div>
        </header>

        <section className="superuser-stats-grid">
          <Card className="dashboard-card">
            <CardHeader>
              <CardDescription>Customers</CardDescription>
              <CardTitle className="dashboard-stat-value">{loading ? '—' : customers.length}</CardTitle>
            </CardHeader>
            <CardContent className="dashboard-card-note">Visible inside this branch.</CardContent>
          </Card>
          <Card className="dashboard-card">
            <CardHeader>
              <CardDescription>Addresses</CardDescription>
              <CardTitle className="dashboard-stat-value">{loading ? '—' : addresses.length}</CardTitle>
            </CardHeader>
            <CardContent className="dashboard-card-note">Service locations on record.</CardContent>
          </Card>
          <Card className="dashboard-card dashboard-card-accent">
            <CardHeader>
              <CardDescription>Branch scope</CardDescription>
              <CardTitle className="dashboard-stat-value">{claims?.branch_id ?? '—'}</CardTitle>
            </CardHeader>
            <CardContent className="dashboard-card-note">All actions stay inside this branch and tenant.</CardContent>
          </Card>
        </section>

        {error ? <div className="dashboard-inline-message">{error}</div> : null}
        {loading ? <div className="dashboard-inline-message">Loading branch dashboard data...</div> : null}

        <section className="superuser-dashboard-grid">
          <Card className="dashboard-card dashboard-form-card">
            <CardHeader>
              <CardDescription>Customer intake</CardDescription>
              <CardTitle>Add Customer</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="superuser-dashboard-form" onSubmit={handleCustomerSubmit}>
                <div className="dashboard-form-grid">
                  <label className="field">
                    <Label htmlFor="customer-name">Name</Label>
                    <Input id="customer-name" name="name" value={customerForm.name} onChange={handleCustomerChange} placeholder="Apex Cooling" required />
                  </label>
                  <label className="field">
                    <Label htmlFor="customer-mobile">Mobile</Label>
                    <Input id="customer-mobile" name="mobile_num" value={customerForm.mobile_num} onChange={handleCustomerChange} placeholder="9876543210" required />
                  </label>
                  <label className="field">
                    <Label htmlFor="customer-alt-mobile">Alternate mobile</Label>
                    <Input id="customer-alt-mobile" name="alternate_mobile_num" value={customerForm.alternate_mobile_num} onChange={handleCustomerChange} placeholder="Optional" />
                  </label>
                  <label className="field">
                    <Label htmlFor="customer-email">Email</Label>
                    <Input id="customer-email" name="email_id" type="email" value={customerForm.email_id} onChange={handleCustomerChange} placeholder="customer@example.com" />
                  </label>
                </div>

                <div className="dashboard-form-grid">
                  <label className="field">
                    <Label htmlFor="customer-type">Customer type</Label>
                    <select id="customer-type" className="field-input" name="customer_type" value={customerForm.customer_type} onChange={handleCustomerChange}>
                      <option value="residential">Residential</option>
                      <option value="commercial">Commercial</option>
                    </select>
                  </label>
                </div>

                <TextArea
                  label="Billing address"
                  name="billing_address"
                  value={customerForm.billing_address}
                  onChange={handleCustomerChange}
                  placeholder="Optional billing details"
                  rows={4}
                />

                <div className="dashboard-inline-message dashboard-inline-message-soft">
                  {customerMessage || 'Create a new customer for this branch.'}
                </div>

                <div className="dashboard-form-actions">
                  <Button type="submit" size="lg" className="dashboard-submit-button">
                    {customerSubmitting ? 'Saving...' : 'Create customer'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="dashboard-card dashboard-list-card">
            <CardHeader>
              <CardDescription>Customer queue</CardDescription>
              <CardTitle>Latest customers</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="dashboard-tenant-list">
                {customers.length ? customers.map((customer) => (
                  <div key={customer.customer_id} className="tenant-item">
                    <div className="tenant-item-main">
                      <div className="tenant-item-title-row">
                        <div>
                          <div className="tenant-item-title">{customer.name}</div>
                          <div className="tenant-item-meta">{customer.email_id || 'No email'} · {customer.mobile_num || 'No mobile'}</div>
                        </div>
                        <span className="tenant-chip">ID {customer.customer_id}</span>
                      </div>
                      <div className="tenant-item-meta">Type: {customer.customer_type || '—'} · Addresses: {safeCount(customer.addresses)}</div>
                      <div className="tenant-item-meta">{customer.billing_address || 'No billing address provided'}</div>
                      <div className="tenant-item-meta">Status: {customer.is_active ? 'Active' : 'Inactive'}</div>
                    </div>
                  </div>
                )) : (
                  <div className="dashboard-empty">No customers loaded yet.</div>
                )}
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="superuser-dashboard-grid">
          <Card className="dashboard-card dashboard-form-card">
            <CardHeader>
              <CardDescription>Service address intake</CardDescription>
              <CardTitle>Add Service Address</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="superuser-dashboard-form" onSubmit={handleAddressSubmit}>
                <div className="dashboard-form-grid">
                  <label className="field">
                    <Label htmlFor="address-customer">Customer</Label>
                    <select id="address-customer" className="field-input" name="customer" value={addressForm.customer} onChange={handleAddressChange} required>
                      <option value="">Select customer</option>
                      {customers.map((customer) => (
                        <option key={customer.customer_id} value={customer.customer_id}>
                          {customer.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <Label htmlFor="address-city">City</Label>
                    <Input id="address-city" name="city" value={addressForm.city} onChange={handleAddressChange} placeholder="Hyderabad" required />
                  </label>
                  <label className="field">
                    <Label htmlFor="address-state">State</Label>
                    <Input id="address-state" name="state" value={addressForm.state} onChange={handleAddressChange} placeholder="Telangana" required />
                  </label>
                  <label className="field">
                    <Label htmlFor="address-pincode">Pincode</Label>
                    <Input id="address-pincode" name="pincode" value={addressForm.pincode} onChange={handleAddressChange} placeholder="500001" required />
                  </label>
                </div>

                <TextArea
                  label="Service address"
                  name="service_address"
                  value={addressForm.service_address}
                  onChange={handleAddressChange}
                  placeholder="Full site address"
                  rows={4}
                />

                <div className="dashboard-form-grid">
                  <label className="field">
                    <Label htmlFor="address-landmark">Landmark</Label>
                    <Input id="address-landmark" name="landmark" value={addressForm.landmark} onChange={handleAddressChange} placeholder="Optional landmark" />
                  </label>
                  <label className="field">
                    <Label htmlFor="address-type">Customer type</Label>
                    <select id="address-type" className="field-input" name="customer_type" value={addressForm.customer_type} onChange={handleAddressChange}>
                      <option value="residential">Residential</option>
                      <option value="commercial">Commercial</option>
                    </select>
                  </label>
                </div>

                <div className="dashboard-inline-message dashboard-inline-message-soft">
                  {addressMessage || 'Attach a new service location to an existing customer.'}
                </div>

                <div className="dashboard-form-actions">
                  <Button type="submit" size="lg" className="dashboard-submit-button">
                    {addressSubmitting ? 'Saving...' : 'Add address'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="dashboard-card dashboard-list-card">
            <CardHeader>
              <CardDescription>Service directory</CardDescription>
              <CardTitle>Latest addresses</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="dashboard-tenant-list">
                {addresses.length ? addresses.map((address) => (
                  <div key={address.address_id} className="tenant-item">
                    <div className="tenant-item-main">
                      <div className="tenant-item-title-row">
                        <div>
                          <div className="tenant-item-title">{customerNameById[address.customer] || `Customer ${address.customer}`}</div>
                          <div className="tenant-item-meta">{address.city}, {address.state} · {address.pincode}</div>
                        </div>
                        <span className="tenant-chip">{address.is_default ? 'Default' : 'Secondary'}</span>
                      </div>
                      <div className="tenant-item-meta">{address.service_address || 'No service address provided'}</div>
                      <div className="tenant-item-meta">Landmark: {address.landmark || 'Not set'} · Type: {address.customer_type || '—'}</div>
                    </div>
                  </div>
                )) : (
                  <div className="dashboard-empty">No service addresses loaded yet.</div>
                )}
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="superuser-dashboard-grid">
          <Card className="dashboard-card">
            <CardHeader>
              <CardDescription>Workspace summary</CardDescription>
              <CardTitle>Branch status</CardTitle>
            </CardHeader>
            <CardContent className="dashboard-card-note">
              Active customers: {activeCustomerCount} · Default addresses: {defaultAddressCount} · Total records synchronized from the backend.
            </CardContent>
          </Card>
          <Card className="dashboard-card dashboard-card-accent">
            <CardHeader>
              <CardDescription>Workspace status</CardDescription>
              <CardTitle className="dashboard-stat-value">Ready</CardTitle>
            </CardHeader>
            <CardContent className="dashboard-card-note">
              Branch user actions are available from this workspace. Refresh to reload data.
            </CardContent>
          </Card>
        </section>
      </div>
      <footer className="app-page-footer px-6 py-6 text-center text-sm text-slate-500">
        <div className="mx-auto max-w-6xl">© 2026 SaaS HVAC. Branch user workspace.</div>
      </footer>
    </div>
  )
}
