/**
 * Formation API adapter.
 * The supplied backend snippets describe the Store app, not the Formation app.
 * Keep route assumptions here so they can be replaced once the real API is shared.
 */
const env = import.meta.env;
export const DEMO_MODE = env.VITE_DEMO_MODE !== 'false';
export const API_BASE_URL = (env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api').replace(/\/$/, '');
export const endpoints = {
  formations: env.VITE_FORMATIONS_ENDPOINT || '/formations/',
  programs: env.VITE_PROGRAMS_ENDPOINT || '/programs/',
  seasons: env.VITE_SEASONS_ENDPOINT || '/seasons/',
  applications: env.VITE_APPLICATIONS_ENDPOINT || '/applications/',
  students: env.VITE_STUDENTS_ENDPOINT || '/students/',
  attendance: env.VITE_ATTENDANCE_ENDPOINT || '/attendance/',
  login: env.VITE_AUTH_LOGIN_ENDPOINT || '/token/',
  register: env.VITE_AUTH_REGISTER_ENDPOINT || '/formation-register/',
};
export function setAccessToken(token: string | null) {
  if (token) localStorage.setItem('learnme_access_token', token);
  else localStorage.removeItem('learnme_access_token');
}
export function getAccessToken() { return localStorage.getItem('learnme_access_token'); }
export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, { ...options, headers });
  if (!response.ok) throw new Error((await response.text()) || `Request failed (${response.status})`);
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
export const formationApi = {
  listFormations: (query = '') => apiRequest<unknown>(`${endpoints.formations}${query}`),
  getFormation: (id: number | string) => apiRequest<unknown>(`${endpoints.formations}${id}/`),
  createFormation: (payload: unknown) => apiRequest<unknown>(endpoints.formations, { method: 'POST', body: JSON.stringify(payload) }),
  updateFormation: (id: number, payload: unknown) => apiRequest<unknown>(`${endpoints.formations}${id}/`, { method: 'PATCH', body: JSON.stringify(payload) }),
  listPrograms: () => apiRequest<unknown>(endpoints.programs),
  createProgram: (payload: unknown) => apiRequest<unknown>(endpoints.programs, { method: 'POST', body: JSON.stringify(payload) }),
  listSeasons: () => apiRequest<unknown>(endpoints.seasons),
  createSeason: (payload: unknown) => apiRequest<unknown>(endpoints.seasons, { method: 'POST', body: JSON.stringify(payload) }),
  listApplications: () => apiRequest<unknown>(endpoints.applications),
  createApplication: (payload: unknown) => apiRequest<unknown>(endpoints.applications, { method: 'POST', body: JSON.stringify(payload) }),
  updateApplication: (id: number, payload: unknown) => apiRequest<unknown>(`${endpoints.applications}${id}/`, { method: 'PATCH', body: JSON.stringify(payload) }),
  listStudents: () => apiRequest<unknown>(endpoints.students),
  listAttendance: (query = '') => apiRequest<unknown>(`${endpoints.attendance}${query}`),
  saveAttendance: (payload: unknown) => apiRequest<unknown>(endpoints.attendance, { method: 'POST', body: JSON.stringify(payload) }),
};
