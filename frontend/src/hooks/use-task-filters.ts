import { useCallback, useMemo } from 'react';
import { TASK_PRIORITIES, TASK_STATUSES, type ProjectId } from '@/api/types';
import { asProjectId } from '@/api/types';
import { DEFAULT_TASK_FILTERS, type DueFilter, type TaskFilters, type TaskSort } from '@/lib/task-filters';
import { useUrlParams } from './use-url-params';

const DUE_VALUES: readonly DueFilter[] = ['ANY', 'OVERDUE', 'WEEK', 'NONE'];
const SORT_VALUES: readonly TaskSort[] = ['DUE', 'PRIORITY', 'TITLE', 'NEWEST'];

function oneOf<T extends string>(values: readonly T[], raw: string | null, fallback: T): T {
  return raw !== null && (values as readonly string[]).includes(raw) ? (raw as T) : fallback;
}

/**
 * Task filters kept in the URL, so a filtered view survives navigation and can be shared.
 * Unknown or malformed values fall back to the defaults. Parameters that belong to the page
 * (tab, view) are left untouched.
 */
export function useTaskFilters() {
  const [params, write] = useUrlParams();

  const filters = useMemo(() => readFilters(params), [params]);

  const update = useCallback(
    (patch: Partial<TaskFilters>) => write((next) => writeFilters(next, { ...readFilters(next), ...patch })),
    [write],
  );

  const reset = useCallback(
    (keepProject?: ProjectId | 'ALL') =>
      write((next) => writeFilters(next, { ...DEFAULT_TASK_FILTERS, projectId: keepProject ?? 'ALL', sort: readFilters(next).sort })),
    [write],
  );

  return { filters, update, reset };
}

function writeFilters(next: URLSearchParams, merged: TaskFilters) {
  const put = (key: string, value: string, isDefault: boolean) => (isDefault ? next.delete(key) : next.set(key, value));
  put('q', merged.search, merged.search === '');
  put('status', merged.status, merged.status === 'ALL');
  put('priority', merged.priority, merged.priority === 'ALL');
  put('due', merged.due, merged.due === 'ANY');
  put('project', String(merged.projectId), merged.projectId === 'ALL');
  put('sort', merged.sort, merged.sort === 'DUE');
}

function readFilters(params: URLSearchParams): TaskFilters {
  const project = Number(params.get('project'));
  return {
    search: params.get('q') ?? '',
    status: oneOf(['ALL', ...TASK_STATUSES] as const, params.get('status'), 'ALL'),
    priority: oneOf(['ALL', ...TASK_PRIORITIES] as const, params.get('priority'), 'ALL'),
    due: oneOf(DUE_VALUES, params.get('due'), 'ANY'),
    projectId: Number.isInteger(project) && project > 0 ? asProjectId(project) : 'ALL',
    sort: oneOf(SORT_VALUES, params.get('sort'), 'DUE'),
  };
}
