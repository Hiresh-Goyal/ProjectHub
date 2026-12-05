import type { ProjectId, TaskPriority, TaskResponse, TaskStatus } from '@/api/types';
import { PRIORITY_META, taskKey } from './domain';
import { daysBetween, parseDateOnly, startOfDay } from './format';

export type DueFilter = 'ANY' | 'OVERDUE' | 'WEEK' | 'NONE';
export type TaskSort = 'DUE' | 'PRIORITY' | 'TITLE' | 'NEWEST';

export interface TaskFilters {
  search: string;
  status: TaskStatus | 'ALL';
  priority: TaskPriority | 'ALL';
  due: DueFilter;
  projectId: ProjectId | 'ALL';
  sort: TaskSort;
}

export const DEFAULT_TASK_FILTERS: TaskFilters = {
  search: '',
  status: 'ALL',
  priority: 'ALL',
  due: 'ANY',
  projectId: 'ALL',
  sort: 'DUE',
};

export const SORT_LABELS: Record<TaskSort, string> = {
  DUE: 'Due date',
  PRIORITY: 'Priority',
  TITLE: 'Title (A–Z)',
  NEWEST: 'Newest first',
};

export const DUE_LABELS: Record<DueFilter, string> = {
  ANY: 'Any due date',
  OVERDUE: 'Overdue',
  WEEK: 'Due in 7 days',
  NONE: 'No due date',
};

export function hasActiveFilters(filters: TaskFilters, ignoreProject = false) {
  return (
    filters.search.trim() !== '' ||
    filters.status !== 'ALL' ||
    filters.priority !== 'ALL' ||
    filters.due !== 'ANY' ||
    (!ignoreProject && filters.projectId !== 'ALL')
  );
}

function matchesDue(task: TaskResponse, due: DueFilter, today: Date) {
  if (due === 'ANY') return true;
  const date = parseDateOnly(task.dueDate);
  if (due === 'NONE') return date === null;
  if (!date) return false;
  const days = daysBetween(today, date);
  if (due === 'OVERDUE') return days < 0 && task.status !== 'COMPLETED';
  return days >= 0 && days <= 7 && task.status !== 'COMPLETED';
}

/** Filtering and sorting happen client-side over the already fetched list (the API has no query params). */
export function applyTaskFilters(tasks: TaskResponse[], filters: TaskFilters, now: Date = new Date()): TaskResponse[] {
  const today = startOfDay(now);
  const query = filters.search.trim().toLowerCase();

  const filtered = tasks.filter((task) => {
    if (filters.status !== 'ALL' && task.status !== filters.status) return false;
    if (filters.priority !== 'ALL' && task.priority !== filters.priority) return false;
    if (filters.projectId !== 'ALL' && task.projectId !== filters.projectId) return false;
    if (!matchesDue(task, filters.due, today)) return false;
    if (query) {
      const haystack = `${task.title} ${task.description ?? ''} ${taskKey(task.id)}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  const byPriorityDesc = (a: TaskResponse, b: TaskResponse) => PRIORITY_META[b.priority].rank - PRIORITY_META[a.priority].rank;
  const dueValue = (t: TaskResponse) => parseDateOnly(t.dueDate)?.getTime() ?? Number.POSITIVE_INFINITY;

  return [...filtered].sort((a, b) => {
    switch (filters.sort) {
      case 'DUE': {
        const diff = dueValue(a) - dueValue(b);
        if (diff !== 0 && Number.isFinite(diff)) return diff;
        if (dueValue(a) !== dueValue(b)) return dueValue(a) === Number.POSITIVE_INFINITY ? 1 : -1;
        return byPriorityDesc(a, b) || b.id - a.id;
      }
      case 'PRIORITY':
        return byPriorityDesc(a, b) || dueValue(a) - dueValue(b) || b.id - a.id;
      case 'TITLE':
        return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }) || a.id - b.id;
      case 'NEWEST':
        return b.id - a.id;
    }
  });
}
