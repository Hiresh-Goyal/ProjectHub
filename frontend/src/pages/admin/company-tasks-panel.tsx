import { useMemo } from 'react';
import { Columns3, ListChecks, Rows3, SearchX, X } from 'lucide-react';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { KanbanBoard } from '@/components/tasks/kanban-board';
import { TaskFilterBar } from '@/components/tasks/task-filter-bar';
import { TaskList } from '@/components/tasks/task-list';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useTaskFilters } from '@/hooks/use-task-filters';
import type { TaskWorkspace } from '@/hooks/use-task-workspace';
import { useUrlParams } from '@/hooks/use-url-params';
import type { CompanyView } from '@/lib/companies';
import { applyTaskFilters, hasActiveFilters } from '@/lib/task-filters';
import { BoardSkeleton } from '@/pages/projects/project-tasks-panel';

type View = 'board' | 'list';

interface CompanyTasksPanelProps {
  company: CompanyView;
  workspace: TaskWorkspace;
}

/** Every task in the company's projects, with the same board, list and filters used elsewhere. */
export function CompanyTasksPanel({ company, workspace }: CompanyTasksPanelProps) {
  const { tasks, pendingIds, actions, canEditTask, manageableProjects, openCreate, projectNames } = workspace;
  const { filters, update, reset } = useTaskFilters();
  const [params, write] = useUrlParams();
  const view: View = params.get('view') === 'list' ? 'list' : 'board';

  const companyTasks = company.tasks;
  const visible = useMemo(() => applyTaskFilters(companyTasks, filters), [companyTasks, filters]);
  const filtered = hasActiveFilters(filters);

  // Offer the project filter only for projects that contain tasks.
  const filterProjects = useMemo(() => {
    const present = new Set(companyTasks.map((t) => t.projectId));
    return company.projects.filter((p) => present.has(p.id));
  }, [company.projects, companyTasks]);

  function setView(next: View) {
    write((copy) => {
      if (next === 'board') copy.delete('view');
      else copy.set('view', next);
    });
  }

  if (tasks.isPending) return <BoardSkeleton />;
  if (tasks.isError) return <ErrorState error={tasks.error} onRetry={() => void tasks.refetch()} retrying={tasks.isRefetching} />;

  if (companyTasks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed">
        <EmptyState
          icon={<ListChecks />}
          title="No tasks yet"
          description={
            company.projects.length === 0
              ? 'This company has no projects, so there are no tasks.'
              : 'Tasks appear here once they are created in any of this company’s projects.'
          }
          action={
            manageableProjects.length > 0 ? (
              <Button onClick={() => openCreate()}>Create a task</Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <TaskFilterBar
            filters={filters}
            onChange={update}
            onReset={() => reset()}
            projects={filterProjects}
            showStatus={view === 'list'}
            shown={visible.length}
            total={companyTasks.length}
          />
        </div>
        <SegmentedControl
          aria-label="Task layout"
          value={view}
          onValueChange={setView}
          options={[
            { value: 'board', label: 'Board', icon: <Columns3 aria-hidden /> },
            { value: 'list', label: 'List', icon: <Rows3 aria-hidden /> },
          ]}
        />
      </div>

      {view === 'board' ? (
        <KanbanBoard
          tasks={visible}
          pendingIds={pendingIds}
          projectNames={projectNames}
          filtered={filtered}
          canEdit={canEditTask}
          onCreate={manageableProjects.length > 0 ? (status) => openCreate({ status }) : undefined}
          {...actions}
        />
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-dashed">
          <EmptyState
            icon={<SearchX />}
            title="No tasks match your filters"
            description="Try a different search, or clear the filters to see every task."
            action={
              <Button variant="outline" size="sm" onClick={() => reset()}>
                <X aria-hidden /> Clear filters
              </Button>
            }
          />
        </div>
      ) : (
        <TaskList tasks={visible} pendingIds={pendingIds} projectNames={projectNames} canEdit={canEditTask} {...actions} />
      )}
    </div>
  );
}
