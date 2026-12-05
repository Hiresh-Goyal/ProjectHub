import type {
  CompanyId,
  CompanyRole,
  ProjectId,
  ProjectStatus,
  TaskId,
  TaskPriority,
  TaskStatus,
} from '@/api/types';

/** User-facing labels. The API always receives the exact uppercase enum values. */

export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; tone: string; hint: string }> = {
  PLANNING: { label: 'Planning', tone: 'tone-planning', hint: 'Being scoped and prepared' },
  ACTIVE: { label: 'Active', tone: 'tone-active', hint: 'Work is underway' },
  COMPLETED: { label: 'Completed', tone: 'tone-completed', hint: 'All work is finished' },
  ON_HOLD: { label: 'On Hold', tone: 'tone-hold', hint: 'Paused for now' },
};

export const TASK_STATUS_META: Record<TaskStatus, { label: string; tone: string; hint: string }> = {
  TODO: { label: 'To Do', tone: 'tone-planning', hint: 'Not started' },
  IN_PROGRESS: { label: 'In Progress', tone: 'tone-primary', hint: 'Being worked on' },
  COMPLETED: { label: 'Completed', tone: 'tone-active', hint: 'Done' },
};

export const PRIORITY_META: Record<TaskPriority, { label: string; tone: string; rank: number }> = {
  LOW: { label: 'Low', tone: 'tone-low', rank: 1 },
  MEDIUM: { label: 'Medium', tone: 'tone-medium', rank: 2 },
  HIGH: { label: 'High', tone: 'tone-high', rank: 3 },
};

export const COMPANY_ROLE_META: Record<CompanyRole, { label: string; description: string }> = {
  COMPANY_ADMIN: { label: 'Company admin', description: 'Manages the company and all of its projects' },
  COMPANY_MEMBER: { label: 'Member', description: 'Works on projects they own or have joined' },
};

/** Short, stable identifiers built from the real database IDs. */
export const projectKey = (id: ProjectId) => `PRJ-${id}`;
export const companyKey = (id: CompanyId) => `CMP-${id}`;
export const taskKey = (id: TaskId) => `TSK-${id}`;

export const TASK_STATUS_ORDER: readonly TaskStatus[] = ['TODO', 'IN_PROGRESS', 'COMPLETED'];

export function nextTaskStatus(status: TaskStatus): TaskStatus {
  const index = TASK_STATUS_ORDER.indexOf(status);
  return TASK_STATUS_ORDER[(index + 1) % TASK_STATUS_ORDER.length]!;
}

export const PROJECT_STATUS_ORDER = ['ACTIVE', 'PLANNING', 'ON_HOLD', 'COMPLETED'] as const satisfies readonly ProjectStatus[];

/** Text colour for a status glyph that sits on a plain surface (no chip behind it). */
export const TASK_STATUS_TEXT: Record<TaskStatus, string> = {
  TODO: 'text-status-planning',
  IN_PROGRESS: 'text-primary',
  COMPLETED: 'text-status-active',
};

/** Tailwind background classes for chart segments and legend swatches, shared by every breakdown. */
export const TASK_STATUS_SWATCH = { TODO: 'bg-status-planning', IN_PROGRESS: 'bg-primary', COMPLETED: 'bg-status-active' } as const satisfies Record<TaskStatus, string>;
export const PRIORITY_SWATCH = { HIGH: 'bg-priority-high', MEDIUM: 'bg-priority-medium', LOW: 'bg-priority-low' } as const satisfies Record<TaskPriority, string>;
export const PROJECT_STATUS_SWATCH = {
  PLANNING: 'bg-status-planning',
  ACTIVE: 'bg-status-active',
  COMPLETED: 'bg-status-completed',
  ON_HOLD: 'bg-status-hold',
} as const satisfies Record<ProjectStatus, string>;
