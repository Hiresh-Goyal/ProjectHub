import { X } from 'lucide-react';
import { TASK_PRIORITIES, TASK_STATUSES, type ProjectId, type ProjectResponse, type TaskPriority, type TaskStatus } from '@/api/types';
import { Button } from '@/components/ui/button';
import { FilterSelect } from '@/components/ui/filter-select';
import { SearchInput } from '@/components/ui/search-input';
import { PRIORITY_META, TASK_STATUS_META } from '@/lib/domain';
import { DUE_LABELS, SORT_LABELS, hasActiveFilters, type DueFilter, type TaskFilters, type TaskSort } from '@/lib/task-filters';

interface TaskFilterBarProps {
  filters: TaskFilters;
  onChange: (patch: Partial<TaskFilters>) => void;
  onReset: () => void;
  /** Offer a project filter (cross-project views only). */
  projects?: ProjectResponse[] | undefined;
  /** The board always shows every status as a column, so it hides the status filter. */
  showStatus?: boolean;
  shown: number;
  total: number;
}

const STATUS_OPTIONS = [
  { value: 'ALL' as const, label: 'All statuses' },
  ...TASK_STATUSES.map((value) => ({ value, label: TASK_STATUS_META[value].label })),
];
const PRIORITY_OPTIONS = [
  { value: 'ALL' as const, label: 'All priorities' },
  ...[...TASK_PRIORITIES].reverse().map((value) => ({ value, label: PRIORITY_META[value].label })),
];
const DUE_OPTIONS = (Object.keys(DUE_LABELS) as DueFilter[]).map((value) => ({ value, label: DUE_LABELS[value] }));
const SORT_OPTIONS = (Object.keys(SORT_LABELS) as TaskSort[]).map((value) => ({ value, label: `Sort: ${SORT_LABELS[value]}` }));

export function TaskFilterBar({ filters, onChange, onReset, projects, showStatus = true, shown, total }: TaskFilterBarProps) {
  const active = hasActiveFilters(filters, projects === undefined);
  const projectOptions = [
    { value: 'ALL', label: 'All projects' },
    ...(projects ?? []).map((p) => ({ value: String(p.id), label: p.name })),
  ];

  return (
    <div className="grid gap-3" role="search" aria-label="Filter tasks">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput label="Search tasks" value={filters.search} onValueChange={(search) => onChange({ search })} />
        {showStatus && (
          <FilterSelect
            label="Filter by status"
            value={filters.status}
            onValueChange={(status: TaskStatus | 'ALL') => onChange({ status })}
            options={STATUS_OPTIONS}
          />
        )}
        <FilterSelect
          label="Filter by priority"
          value={filters.priority}
          onValueChange={(priority: TaskPriority | 'ALL') => onChange({ priority })}
          options={PRIORITY_OPTIONS}
        />
        <FilterSelect label="Filter by due date" value={filters.due} onValueChange={(due) => onChange({ due })} options={DUE_OPTIONS} />
        {projects && projects.length > 1 && (
          <FilterSelect
            label="Filter by project"
            value={filters.projectId === 'ALL' ? 'ALL' : String(filters.projectId)}
            onValueChange={(value) => onChange({ projectId: value === 'ALL' ? 'ALL' : (Number(value) as ProjectId) })}
            options={projectOptions}
            className="max-w-56"
          />
        )}
        <FilterSelect label="Sort tasks" value={filters.sort} onValueChange={(sort) => onChange({ sort })} options={SORT_OPTIONS} />
        {active && (
          <Button variant="ghost" size="sm" onClick={onReset}>
            <X aria-hidden /> Clear
          </Button>
        )}
      </div>
      <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
        {active ? (
          <>
            Showing <span className="tabular font-semibold text-foreground">{shown}</span> of <span className="tabular">{total}</span> tasks
          </>
        ) : (
          <>
            <span className="tabular font-semibold text-foreground">{total}</span> {total === 1 ? 'task' : 'tasks'}
          </>
        )}
      </p>
    </div>
  );
}
