import type { ApiPage } from '../types'
import { connectSession } from '../../../shared/account'

const TOKEN_URL = import.meta.env.VITE_TOKEN_URL || '/api/token/'
const REFRESH_URL = import.meta.env.VITE_REFRESH_TOKEN_URL || '/api/token/refresh/'

export const paths = {
  store: (path: string) => `/store/api${path.startsWith('/') ? path : `/${path}`}`,
  stock: (path: string) => `/stock/api${path.startsWith('/') ? path : `/${path}`}`,
  formations: (path: string) => `/formations/api${path.startsWith('/') ? path : `/${path}`}`,
}

export function accessToken(): string | null {
  return localStorage.getItem('access') || localStorage.getItem('access_token')
}

function cookie(name: string): string | null {
  const part = document.cookie.split(';').map((item) => item.trim()).find((item) => item.startsWith(`${name}=`))
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null
}

function messageFrom(data: unknown, fallback: string): string {
  if (typeof data === 'string' && data.trim()) return data
  if (data && typeof data === 'object') {
    const messages = Object.entries(data as Record<string, unknown>).flatMap(([key, value]) => {
      const values = Array.isArray(value) ? value : [value]
      return values.map((item) => {
        const message = typeof item === 'string' ? item : JSON.stringify(item)
        return key === 'detail' || key === 'non_field_errors' ? message : `${key}: ${message}`
      })
    })
    if (messages.length) return messages.join('\n')
  }
  return fallback
}

async function parseResponse<T>(response: Response): Promise<T> {
  const raw = await response.text()
  let data: unknown = null
  if (raw) {
    try { data = JSON.parse(raw) } catch { data = raw }
  }
  if (!response.ok) {
    const fallback = response.status === 401 || response.status === 403
      ? 'Please sign in with an account that has permission to perform this action.'
      : `Request failed (${response.status}).`
    throw new Error(messageFrom(data, fallback))
  }
  return data as T
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase()
  const headers = new Headers(options.headers || {})
  headers.set('Accept', 'application/json')
  const token = accessToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (method !== 'GET' && method !== 'HEAD') {
    const csrf = cookie('csrftoken')
    if (csrf) headers.set('X-CSRFToken', csrf)
    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }
  }

  const send = () => fetch(url, { ...options, method, headers, credentials: 'same-origin' })
  let response = await send()
  const refresh = localStorage.getItem('refresh')
  if (response.status === 401 && refresh && url !== TOKEN_URL && url !== REFRESH_URL) {
    try {
      const refreshed = await fetch(REFRESH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ refresh }),
      })
      if (refreshed.ok) {
        const tokens = await refreshed.json() as { access?: string; refresh?: string }
        if (tokens.access) {
          localStorage.setItem('access', tokens.access)
          if (tokens.refresh) localStorage.setItem('refresh', tokens.refresh)
          headers.set('Authorization', `Bearer ${tokens.access}`)
          response = await send()
        }
      } else {
        logout()
      }
    } catch {
      // Preserve the original response error if the refresh request fails.
    }
  }
  return parseResponse<T>(response)
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  return request<T>(path, options)
}

export async function apiList<T>(path: string): Promise<T[]> {
  const data = await api<unknown>(path)
  if (Array.isArray(data)) return data as T[]
  if (data && typeof data === 'object' && Array.isArray((data as { results?: unknown }).results)) {
    return (data as { results: T[] }).results
  }
  return []
}

export async function apiPage<T>(path: string): Promise<ApiPage<T>> {
  const data = await api<unknown>(path)
  if (Array.isArray(data)) return { items: data as T[], count: data.length, next: null }
  if (data && typeof data === 'object' && Array.isArray((data as { results?: unknown }).results)) {
    const page = data as { results: T[]; count?: number; next?: string | null }
    return { items: page.results, count: page.count ?? page.results.length, next: page.next ?? null }
  }
  return { items: [], count: 0, next: null }
}

export async function login(username: string, password: string): Promise<void> {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ username, password }),
  })
  const data = await parseResponse<{ access: string; refresh: string }>(response)
  localStorage.setItem('access', data.access)
  localStorage.setItem('refresh', data.refresh)
  await connectSession()
}

export function logout(): void {
  localStorage.removeItem('access')
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh')
}

export async function downloadFile(path: string, filename: string): Promise<void> {
  const headers = new Headers()
  const token = accessToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(path, { headers, credentials: 'same-origin' })
  if (!response.ok) {
    let message = `Could not download the document (${response.status}).`
    try { message = messageFrom(await response.json(), message) } catch { /* keep fallback */ }
    throw new Error(message)
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function imageUrl(image?: string | null): string | null {
  if (!image) return null
  if (/^(https?:)?\/\//i.test(image) || image.startsWith('data:')) return image
  return image.startsWith('/') ? image : `/${image}`
}
