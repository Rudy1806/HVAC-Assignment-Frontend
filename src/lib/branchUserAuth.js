const apiBaseUrl = import.meta.env.VITE_API_URL || '/api'
const accessTokenKey = 'branch_access_token'
const refreshTokenKey = 'branch_refresh_token'
const legacyAccessTokenKey = 'saas_access_token'
const legacyRefreshTokenKey = 'saas_refresh_token'
const branchRoles = new Set(['MANAGER', 'RECEPTIONIST', 'TECHNICIAN'])

export function decodeJwtPayload(token) {
  if (!token) {
    return null
  }

  try {
    const payload = token.split('.')[1]
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const json = atob(normalized)
    return JSON.parse(json)
  } catch {
    return null
  }
}

function isBranchPayload(token) {
  const payload = decodeJwtPayload(token)
  return Boolean(payload && branchRoles.has(payload.role))
}

export function getStoredAccessToken() {
  const branchToken = localStorage.getItem(accessTokenKey) || ''
  if (branchToken) {
    return branchToken
  }

  const legacyToken = localStorage.getItem(legacyAccessTokenKey) || ''
  return isBranchPayload(legacyToken) ? legacyToken : ''
}

export function getStoredRefreshToken() {
  const branchToken = localStorage.getItem(refreshTokenKey) || ''
  if (branchToken) {
    return branchToken
  }

  const legacyToken = localStorage.getItem(legacyRefreshTokenKey) || ''
  return isBranchPayload(getStoredAccessToken()) ? legacyToken : ''
}

export function storeTokens(tokens) {
  localStorage.setItem(accessTokenKey, tokens.access)
  if (tokens.refresh) {
    localStorage.setItem(refreshTokenKey, tokens.refresh)
  }
  localStorage.removeItem(legacyAccessTokenKey)
  localStorage.removeItem(legacyRefreshTokenKey)
}

export function clearTokens() {
  localStorage.removeItem(accessTokenKey)
  localStorage.removeItem(refreshTokenKey)
  localStorage.removeItem(legacyAccessTokenKey)
  localStorage.removeItem(legacyRefreshTokenKey)
}

export async function loginWithToken(credentials) {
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
  let data = {}

  if (responseText) {
    try {
      data = JSON.parse(responseText)
    } catch {
      data = { detail: responseText }
    }
  }

  if (!response.ok || !data.access) {
    const message = data?.detail || `Token refresh failed (${response.status})`
    throw new Error(message)
  }

  localStorage.setItem(accessTokenKey, data.access)
  return data.access
}

export async function apiFetch(path, options = {}) {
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
    const retryHeaders = {
      ...(options.headers || {}),
      Authorization: `Bearer ${refreshedToken}`,
    }

    return fetch(`${apiBaseUrl}${path}`, {
      ...options,
      headers: retryHeaders,
    })
  } catch {
    clearTokens()
    return response
  }
}
