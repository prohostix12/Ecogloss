// Thin fetch wrapper: JSON in/out, attaches the JWT, refreshes it once on 401.
const BASE = import.meta.env.VITE_API_URL || '/api'
const KEY = 'ecogloss.auth'

export const tokens = {
  get: () => JSON.parse(localStorage.getItem(KEY) || 'null'),
  set: (t) => localStorage.setItem(KEY, JSON.stringify(t)),
  clear: () => localStorage.removeItem(KEY),
}

export class ApiError extends Error {
  constructor(status, data) {
    super(extractMessage(data) || `Request failed (${status})`)
    this.status = status
    this.data = data
  }
}

function extractMessage(data) {
  if (!data) return ''
  if (typeof data === 'string') return data
  if (data.detail) return data.detail
  const first = Object.entries(data)[0]
  if (!first) return ''
  const [field, val] = first
  const msg = Array.isArray(val) ? val[0] : typeof val === 'object' ? extractMessage(val) : val
  return field === 'non_field_errors' ? msg : `${field.replace(/_/g, ' ')}: ${msg}`
}

async function refresh() {
  const t = tokens.get()
  if (!t?.refresh) return false
  const res = await fetch(`${BASE}/auth/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh: t.refresh }),
  })
  if (!res.ok) { tokens.clear(); return false }
  tokens.set({ ...t, access: (await res.json()).access })
  return true
}

export async function api(path, { method = 'GET', body, auth = true } = {}, retry = true) {
  const headers = {}
  const isForm = body instanceof FormData
  if (body && !isForm) headers['Content-Type'] = 'application/json'
  const t = tokens.get()
  if (auth && t?.access) headers.Authorization = `Bearer ${t.access}`

  const res = await fetch(`${BASE}${path}`, { method, headers, body: body ? (isForm ? body : JSON.stringify(body)) : undefined })
  if (res.status === 401 && auth && retry && t?.refresh && (await refresh())) {
    return api(path, { method, body, auth }, false)
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}

export const money = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(n))
