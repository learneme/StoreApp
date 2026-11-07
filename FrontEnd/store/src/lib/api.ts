import type { ApiPage } from "../types/store";

const API_ROOT = (import.meta.env.VITE_STORE_API_ROOT || "/store/api").replace(/\/$/, "");
const TOKEN_URL = import.meta.env.VITE_TOKEN_URL || "/api/token/";
const REFRESH_URL = import.meta.env.VITE_REFRESH_TOKEN_URL || "/api/token/refresh/";

function readCookie(name: string): string | null {
  const part = document.cookie.split(";").map((item) => item.trim()).find((item) => item.startsWith(`${name}=`));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
}

function token(): string | null {
  return localStorage.getItem("access") || localStorage.getItem("access_token");
}

function messageFrom(data: unknown, fallback: string): string {
  if (typeof data === "string" && data.trim()) return data;
  if (data && typeof data === "object") {
    const messages = Object.entries(data as Record<string, unknown>).flatMap(([key, value]) => {
      const values = Array.isArray(value) ? value : [value];
      return values.map((item) => {
        const message = typeof item === "string" ? item : JSON.stringify(item);
        return key === "detail" || key === "non_field_errors" ? message : `${key}: ${message}`;
      });
    });
    if (messages.length) return messages.join("\n");
  }
  return fallback;
}

async function refreshAccess(): Promise<string | null> {
  const refresh = localStorage.getItem("refresh");
  if (!refresh) return null;
  try {
    const response = await fetch(REFRESH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ refresh }),
    });
    if (!response.ok) {
      localStorage.removeItem("access");
      localStorage.removeItem("refresh");
      return null;
    }
    const data = await response.json() as { access?: string; refresh?: string };
    if (!data.access) return null;
    localStorage.setItem("access", data.access);
    if (data.refresh) localStorage.setItem("refresh", data.refresh);
    return data.access;
  } catch {
    return null;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});
  headers.set("Accept", "application/json");
  const currentToken = token();
  if (currentToken) headers.set("Authorization", `Bearer ${currentToken}`);
  if (method !== "GET" && method !== "HEAD") {
    const csrf = readCookie("csrftoken");
    if (csrf) headers.set("X-CSRFToken", csrf);
  }

  const send = () => fetch(url, { ...options, method, headers, credentials: "same-origin" });
  let response = await send();
  if (response.status === 401 && localStorage.getItem("refresh") && url !== TOKEN_URL && url !== REFRESH_URL) {
    const refreshed = await refreshAccess();
    if (refreshed) {
      headers.set("Authorization", `Bearer ${refreshed}`);
      response = await send();
    }
  }

  const raw = await response.text();
  let data: unknown = null;
  if (raw) {
    try { data = JSON.parse(raw); } catch { data = raw; }
  }
  if (!response.ok) {
    const fallback = response.status === 401 || response.status === 403
      ? "You are not authorized to perform this action. Please sign in and try again."
      : `Request failed (${response.status}).`;
    throw new Error(messageFrom(data, fallback));
  }
  return data as T;
}

function normalizePage<T>(data: unknown): ApiPage<T> {
  if (Array.isArray(data)) return { items: data as T[], count: data.length, next: null, previous: null };
  if (data && typeof data === "object" && Array.isArray((data as { results?: unknown }).results)) {
    const page = data as { results: T[]; count?: number; next?: string | null; previous?: string | null };
    return { items: page.results, count: page.count ?? page.results.length, next: page.next ?? null, previous: page.previous ?? null };
  }
  return { items: [], count: 0, next: null, previous: null };
}

function buildUrl(path: string, params?: Record<string, string | number | undefined | null>): string {
  const base = `${API_ROOT}${path}`;
  if (!params) return base;
  const url = new URL(base, window.location.origin);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).length) url.searchParams.set(key, String(value));
  });
  return /^https?:\/\//i.test(API_ROOT) ? url.toString() : url.pathname + url.search;
}

export const api = {
  root: API_ROOT,
  get<T>(path: string, params?: Record<string, string | number | undefined | null>): Promise<T> {
    return request<T>(buildUrl(path, params));
  },
  async list<T>(path: string, params?: Record<string, string | number | undefined | null>): Promise<T[]> {
    const first = normalizePage<T>(await request<unknown>(buildUrl(path, params)));
    const items = [...first.items];
    let next = first.next;
    let guard = 0;
    while (next && guard < 40) {
      const page = normalizePage<T>(await request<unknown>(next));
      items.push(...page.items);
      next = page.next;
      guard += 1;
    }
    return items;
  },
  post<T>(path: string, body: unknown): Promise<T> {
    const isForm = body instanceof FormData;
    return request<T>(`${API_ROOT}${path}`, {
      method: "POST",
      body: isForm ? body : JSON.stringify(body),
      headers: isForm ? undefined : { "Content-Type": "application/json" },
    });
  },
  patch<T>(path: string, body: unknown): Promise<T> {
    const isForm = body instanceof FormData;
    return request<T>(`${API_ROOT}${path}`, {
      method: "PATCH",
      body: isForm ? body : JSON.stringify(body),
      headers: isForm ? undefined : { "Content-Type": "application/json" },
    });
  },
  delete(path: string): Promise<void> {
    return request<void>(`${API_ROOT}${path}`, { method: "DELETE" });
  },
  async login(username: string, password: string): Promise<void> {
    const response = await request<{ access?: string; refresh?: string }>(TOKEN_URL, {
      method: "POST",
      body: JSON.stringify({ username, password }),
      headers: { "Content-Type": "application/json" },
    });
    if (!response.access) throw new Error("The token endpoint did not return an access token. Check VITE_TOKEN_URL.");
    localStorage.setItem("access", response.access);
    if (response.refresh) localStorage.setItem("refresh", response.refresh);
  },
  logout(): void {
    localStorage.removeItem("access");
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh");
  },
  async document(path: string, asPdf: boolean): Promise<void> {
    // Open a blank tab synchronously from the user's click before awaiting the API.
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    const headers = new Headers({ Accept: asPdf ? "application/pdf" : "text/html" });
    const currentToken = token();
    if (currentToken) headers.set("Authorization", `Bearer ${currentToken}`);
    const send = () => fetch(`${API_ROOT}${path}`, { headers, credentials: "same-origin" });
    let response = await send();
    if (response.status === 401 && localStorage.getItem("refresh")) {
      const refreshed = await refreshAccess();
      if (refreshed) {
        headers.set("Authorization", `Bearer ${refreshed}`);
        response = await send();
      }
    }
    if (!response.ok) {
      if (popup) popup.close();
      const text = await response.text();
      let detail = text;
      try { detail = messageFrom(JSON.parse(text), `Document request failed (${response.status}).`); } catch { /* response is not JSON */ }
      throw new Error(detail);
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    if (popup) {
      popup.location.href = objectUrl;
    } else {
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = asPdf ? "store-document.pdf" : "store-document.html";
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  },
};

export function mediaUrl(value: string | null | undefined): string {
  if (!value) return "";
  if (/^(https?:)?\/\//i.test(value) || value.startsWith("data:")) return value;
  return value.startsWith("/") ? value : `/${value}`;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
