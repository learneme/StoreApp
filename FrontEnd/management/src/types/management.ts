export type TaskStatus = "pending" | "done" | "all";
export type ReminderStatus = "pending" | "done" | "all";

export interface CurrentUser {
  id: number;
  username: string;
  display_name: string;
  is_staff: boolean;
  is_superuser: boolean;
}

export interface Group {
  id: number;
  name: string;
  member_ids: number[];
}

export interface Worker {
  id: number;
  username: string;
  display_name: string;
}

export interface Task {
  id: number;
  name: string;
  description: string;
  start_date: string;
  end_date: string;
  assigned_to: number | null;
  assigned_to_name: string | null;
  assigned_group: number | null;
  assigned_group_name: string | null;
  is_completed: boolean;
  completed_at: string | null;
  completed_by_name: string | null;
  created_by_name: string;
  created_at: string;
}

export interface Reminder {
  id: number;
  name: string;
  description: string;
  user: number;
  user_name: string;
  created_at: string;
  due_date: string | null;
  is_completed: boolean;
  completed_at: string | null;
}

export interface ApiPage<T> {
  items: T[];
  count: number;
  next: string | null;
  previous: string | null;
}

export interface TaskPayload {
  name: string;
  description: string;
  start_date: string;
  end_date: string;
  assigned_to: number | null;
  assigned_group: number | null;
}

export interface ReminderPayload {
  name: string;
  description: string;
  due_date: string | null;
  user?: number;
}
