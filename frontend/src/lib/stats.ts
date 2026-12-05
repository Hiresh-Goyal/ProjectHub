import type { ProjectId, ProjectResponse, ProjectStatus, TaskPriority, TaskResponse, TaskStatus } from '@/api/types';
import { PROJECT_STATUSES, TASK_PRIORITIES, TASK_STATUSES } from '@/api/types';
import { daysBetween, parseDateOnly, startOfDay } from './format';

/** Every number shown on dashboards is derived from API responses here: nothing is invented. */

export function countBy<T, K extends string>(items: T[], keys: readonly K[], pick: (item: T) => K): Record<K, number> {
  const result = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
  for (const item of items) result[pick(item)] += 1;
  return result;
}

export interface TaskStats {
  total: number;
  open: number;
  completed: number;
  overdue: number;
  dueThisWeek: number;
  byStatus: Record<TaskStatus, number>;
  byPriority: Record<TaskPriority, number>;
  /** 0–1, or null when there are no tasks. */
  completion: number | null;
}

export function taskStats(tasks: TaskResponse[], now: Date = new Date()): TaskStats {
  const today = startOfDay(now);
  let overdue = 0;
  let dueThisWeek = 0;
  for (const task of tasks) {
    if (task.status === 'COMPLETED') continue;
    const due = parseDateOnly(task.dueDate);
    if (!due) continue;
    const days = daysBetween(today, due);
    if (days < 0) overdue += 1;
    else if (days <= 7) dueThisWeek += 1;
  }
  const byStatus = countBy(tasks, TASK_STATUSES, (t) => t.status);
  return {
    total: tasks.length,
    open: tasks.length - byStatus.COMPLETED,
    completed: byStatus.COMPLETED,
    overdue,
    dueThisWeek,
    byStatus,
    byPriority: countBy(tasks, TASK_PRIORITIES, (t) => t.priority),
    completion: tasks.length === 0 ? null : byStatus.COMPLETED / tasks.length,
  };
}

export function projectStatusCounts(projects: ProjectResponse[]): Record<ProjectStatus, number> {
  return countBy(projects, PROJECT_STATUSES, (p) => p.status);
}

/** Open tasks with a due date, soonest first (overdue ones lead). */
export function upcomingTasks(tasks: TaskResponse[], limit: number): TaskResponse[] {
  return tasks
    .filter((t) => t.status !== 'COMPLETED' && parseDateOnly(t.dueDate) !== null)
    .sort((a, b) => parseDateOnly(a.dueDate)!.getTime() - parseDateOnly(b.dueDate)!.getTime() || b.id - a.id)
    .slice(0, limit);
}

export interface ProjectProgress {
  total: number;
  done: number;
  open: number;
  /** 0–1, or null for a project without tasks. */
  ratio: number | null;
}

const NO_PROGRESS: ProjectProgress = { total: 0, done: 0, open: 0, ratio: null };

/** Progress per project, computed from the task list. Projects without tasks are absent. */
export function progressByProject(tasks: TaskResponse[]): ReadonlyMap<ProjectId, ProjectProgress> {
  const totals = new Map<ProjectId, { total: number; done: number }>();
  for (const task of tasks) {
    const entry = totals.get(task.projectId) ?? { total: 0, done: 0 };
    entry.total += 1;
    if (task.status === 'COMPLETED') entry.done += 1;
    totals.set(task.projectId, entry);
  }
  return new Map(
    [...totals].map(([id, { total, done }]) => [id, { total, done, open: total - done, ratio: total === 0 ? null : done / total }]),
  );
}

export const progressFor = (map: ReadonlyMap<ProjectId, ProjectProgress> | undefined, id: ProjectId): ProjectProgress =>
  map?.get(id) ?? NO_PROGRESS;
