import { useMemo } from 'react';
import { Columns3, ListChecks, Plus, Rows3, SearchX, X } from 'lucide-react';
import type { ProjectResponse, TaskResponse } from '@/api/types';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { KanbanBoard } from '@/components/tasks/kanban-board';
import { TaskFilterBar } from '@/components/tasks/task-filter-bar';
import { TaskList } from '@/components/tasks/task-list';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { useTaskFilters } from '@/hooks/use-task-filters';
import { useUrlParams } from '@/hooks/use-url-params';
import type { TaskWorkspace } from '@/hooks/use-task-workspace';
import { applyTaskFilters, hasActiveFilters } from '@/lib/task-filters';

type View = 'board' | 'list';

export function BoardSkeleton() {
  return (
    <div className="grid gap-3 md:grid-cols-3" aria-busy aria-label="Loading tasks">
      {Array.from({ length: 3 }, (_, column) => (
        <div key={column} className="grid content-start gap-2 rounded-xl border bg-muted/50 p-3">
          <Skeleton className="h-5 w-28" />
          {Array.from({ length: 3 - column }, (_, card) => (
            <Skeleton key={card} className="h-24 rounded-lg" />
          ))}
        </div>
      ))}
    </div>
  );
}

interface ProjectTasksPanelProps {
  project: ProjectResponse;
  canManage: boolean;
  workspace: TaskWorkspace;
}

export function ProjectTasksPanel({ project, canManage, workspace }: ProjectTasksPanelProps) {
  const { tasks, pendingIds, actions, canEditTask, openCreate } = workspace;
  const { filters, update, reset } = useTaskFilters();
  const [params, write] = useUrlParams();
  const view: View = params.get('view') === 'list' ? 'list' : 'board';

  const projectTasks = useMemo<TaskResponse[]>(
    () => (tasks.data ?? []).filter((task) => task.projectId === project.id),
    [tasks.data, project.id],
  );
  const visible = useMemo(() => applyTaskFilters(projectTasks, filters), [projectTasks, filters]);
  const filtered = hasActiveFilters(filters, true);

  function setView(next: View) {
    write((copy) => {
      if (next === 'board') copy.delete('view');
      else copy.set('view', next);
    });
  }

  if (tasks.isPending) return <BoardSkeleton />;
  if (tasks.isError) return <ErrorState error={tasks.error} onRetry={() => void tasks.refetch()} retrying={tasks.isRefetching} />;

  if (projectTasks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed">
        <EmptyState
          icon={<ListChecks />}
          title="No tasks yet"
          description={canManage ? 'Break the work down into tasks, give them owners and due dates, and track them across the board.' : 'The project owner hasn’t added any tasks yet.'}
          action={
            canManage ? (
              <Button onClick={() => openCreate({ projectId: project.id })}>
                <Plus aria-hidden /> Create the first task
              </Button>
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
            showStatus={view === 'list'}
            shown={visible.length}
            total={projectTasks.length}
          />
        </div>
        <div className="flex items-center gap-2">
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
      </div>

      {view === 'board' ? (
        <>
          <KanbanBoard
            tasks={visible}
            pendingIds={pendingIds}
            filtered={filtered}
            canEdit={canEditTask}
            onCreate={canManage ? (status) => openCreate({ projectId: project.id, status }) : undefined}
            {...actions}
          />
          <p className="text-xs text-subtle">
            Drag a card to another column to change its status, or use the card’s menu. Order inside a column follows the sort setting.
          </p>
        </>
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
        <TaskList tasks={visible} pendingIds={pendingIds} canEdit={canEditTask} {...actions} />
      )}
    </div>
  );
}
