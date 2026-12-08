import type {
  ApiPage,
  CurrentUser,
  Group,
  Reminder,
  ReminderPayload,
  Task,
  TaskPayload,
  Worker,
} from "../types/management";

const API_ROOT = (
  import.meta.env.VITE_MANAGEMENT_API_ROOT || "/management/api"
).replace(/\/$/, "");

function getCookie(name: string): string | null {
  const entry = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : null;
}

function errorMessage(data: unknown, fallback: string): string {
  if (typeof data === "string" && data.trim()) return data;
  if (data && typeof data === "object") {
    const messages = Object.entries(data as Record<string, unknown>).flatMap(
      ([field, value]) => {
        const values = Array.isArray(value) ? value : [value];
        return values.map((item) => {
          const message = typeof item === "string" ? item : JSON.stringify(item);
          return field === "detail" || field === "non_field_errors"
            ? message
            : `${field}: ${message}`;
        });
      },
    );
    if (messages.length) return messages.join("\n");
  }
  return fallback;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});
  headers.set("Accept", "application/json");

  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (method !== "GET" && method !== "HEAD") {
    const csrfToken = getCookie("csrftoken");
    if (csrfToken) headers.set("X-CSRFToken", csrfToken);
  }

  const response = await fetch(`${API_ROOT}${path}`, {
    ...options,
    method,
    headers,
    credentials: "same-origin",
  });

  const raw = await response.text();
  let data: unknown = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }
  }
  if (!response.ok) {
    const fallback =
      response.status === 401 || response.status === 403
        ? "You do not have permission to perform this action. Please sign in and try again."
        : `Request failed (${response.status}).`;
    throw new Error(errorMessage(data, fallback));
  }
  return data as T;
}

function normalizePage<T>(data: unknown): ApiPage<T> {
  if (Array.isArray(data)) {
    return { items: data as T[], count: data.length, next: null, previous: null };
  }
  if (data && typeof data === "object") {
    const page = data as {
      results?: unknown;
      count?: number;
      next?: string | null;
      previous?: string | null;
    };
    if (Array.isArray(page.results)) {
      return {
        items: page.results as T[],
        count: page.count ?? page.results.length,
        next: page.next ?? null,
        previous: page.previous ?? null,
      };
    }
  }
  return { items: [], count: 0, next: null, previous: null };
}

const queryString = (params: URLSearchParams) => {
  const query = params.toString();
  return query ? `?${query}` : "";
};

async function getAll<T>(path: string): Promise<ApiPage<T>> {
  const items: T[] = [];
  let pageNumber = 1;
  let count = 0;

  while (true) {
    const params = new URLSearchParams();
    if (pageNumber > 1) params.set("page", String(pageNumber));
    const page = normalizePage<T>(
      await request<unknown>(`${path}${queryString(params)}`),
    );
    items.push(...page.items);
    count = page.count;
    if (!page.next) break;
    pageNumber += 1;
  }

  return { items, count: Math.max(count, items.length), next: null, previous: null };
}

export const managementApi = {
  saveGroup(payload: { name: string; member_ids: number[] }, id?: number) {
    return request<Group>(`/groups/${id ? `${id}/` : ""}`, { method: id ? "PATCH" : "POST", body: JSON.stringify(payload) });
  },
  deleteGroup(id: number) {
    return request<void>(`/groups/${id}/`, { method: "DELETE" });
  },
  getCurrentUser() {
    return request<CurrentUser>("/me/");
  },
  async getTasks(status: string, groupId: string, page = 1) {
    const params = new URLSearchParams({ status });
    if (groupId !== "all") params.set("group", groupId);
    if (page > 1) params.set("page", String(page));
    return normalizePage<Task>(await request<unknown>(`/tasks/${queryString(params)}`));
  },
  async getReminders(status: string, page = 1) {
    const params = new URLSearchParams({ status });
    if (page > 1) params.set("page", String(page));
    return normalizePage<Reminder>(await request<unknown>(`/reminders/${queryString(params)}`));
  },
  async getGroups() {
    return getAll<Group>("/groups/");
  },
  async getWorkers() {
    return getAll<Worker>("/workers/");
  },
  createTask(payload: TaskPayload) {
    return request<Task>("/tasks/", { method: "POST", body: JSON.stringify(payload) });
  },
  updateTask(id: number, payload: TaskPayload) {
    return request<Task>(`/tasks/${id}/`, { method: "PATCH", body: JSON.stringify(payload) });
  },
  deleteTask(id: number) {
    return request<void>(`/tasks/${id}/`, { method: "DELETE" });
  },
  markTaskDone(id: number) {
    return request<Task>(`/tasks/${id}/mark-done/`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  },
  createReminder(payload: ReminderPayload) {
    return request<Reminder>("/reminders/", { method: "POST", body: JSON.stringify(payload) });
  },
  updateReminder(
    id: number,
    payload: Partial<ReminderPayload> & { is_completed?: boolean },
  ) {
    return request<Reminder>(`/reminders/${id}/`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  deleteReminder(id: number) {
    return request<void>(`/reminders/${id}/`, { method: "DELETE" });
  },
};
