import type { Page } from '../types'

const ROOT = '/articles/api'
let refreshing: Promise<string | null> | null = null

async function refresh(): Promise<string | null> {
  const token = localStorage.getItem('refresh')
  if (!token) return null
  const response = await fetch('/api/token/refresh/', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh: token }),
  })
  if (!response.ok) return null
  const data = await response.json()
  localStorage.setItem('access', data.access)
  if (data.refresh) localStorage.setItem('refresh', data.refresh)
  return data.access
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  const token = localStorage.getItem('access') || localStorage.getItem('access_token')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const csrf = document.cookie.split('; ').find(cookie => cookie.startsWith('csrftoken='))?.slice(10)
  if (csrf) headers.set('X-CSRFToken', decodeURIComponent(csrf))
  const send = () => fetch(`${ROOT}${path}`, { ...options, headers, credentials: 'same-origin' })
  let response = await send()
  // SessionAuthentication may report an expired JWT as 403 rather than 401.
  if ((response.status === 401 || response.status === 403) && token) {
    if (!refreshing) refreshing = refresh().finally(() => { refreshing = null })
    const next = await refreshing
    if (next) headers.set('Authorization', `Bearer ${next}`)
    else {
      localStorage.removeItem('access')
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh')
      headers.delete('Authorization')
    }
    response = await send()
  }
  const text = await response.text()
  let data
  try { data = text ? JSON.parse(text) : null } catch { data = null }
  if (!response.ok) {
    const message = data && typeof data === 'object'
      ? Object.entries(data).map(([key, value]) => `${key === 'detail' ? '' : `${key}: `}${Array.isArray(value) ? value.join(' ') : value}`).join('\n')
      : `Request failed (${response.status}). Please try again.`
    throw new Error(message)
  }
  return data as T
}

export async function allPages<T>(path: string): Promise<T[]> {
  const items: T[] = []
  let page = 1
  while (true) {
    const data = await api<Page<T>>(`${path}${path.includes('?') ? '&' : '?'}page=${page}`)
    items.push(...data.results)
    if (!data.next) return items
    page += 1
  }
}

export const home = import.meta.env.DEV ? '/static/articles/' : '/articles/'
export const articleHref = (slug: string) => import.meta.env.DEV
  ? `${home}?article=${encodeURIComponent(slug)}`
  : `${home}${encodeURIComponent(slug)}/`
export const editHref = (slug: string) => `${articleHref(slug)}${import.meta.env.DEV ? '&' : '?'}edit=1`
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.'
