import { useMemo } from 'react';
import { CheckSquare, Columns3, Plus, Rows3, SearchX, UserRoundCheck, X } from 'lucide-react';
import type { TaskResponse } from '@/api/types';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { PageHeader } from '@/components/layout/page-header';
import { KanbanBoard } from '@/components/tasks/kanban-board';
import { TaskFilterBar } from '@/components/tasks/task-filter-bar';
import { TaskList } from '@/components/tasks/task-list';
import { TaskWorkspaceDialogs } from '@/components/tasks/task-workspace-dialogs';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useMyAssignedTasks } from '@/hooks/use-members';
import { usePageMeta } from '@/hooks/use-page-meta';
import { useProjects } from '@/hooks/use-projects';
import { useTaskFilters } from '@/hooks/use-task-filters';
import { useUrlParams } from '@/hooks/use-url-params';
import { useTaskWorkspace } from '@/hooks/use-task-workspace';
import { applyTaskFilters, hasActiveFilters } from '@/lib/task-filters';
import { BoardSkeleton } from '@/pages/projects/project-tasks-panel';

type Scope = 'assigned' | 'all';
type View = 'board' | 'list';

export function MyTasksPage() {
  usePageMeta('My Tasks', [{ label: 'My Tasks' }]);
  const projects = useProjects();
  const assigned = useMyAssignedTasks();
  const workspace = useTaskWorkspace(projects.data ?? []);
  const { tasks, pendingIds, actions, canEditTask, manageableProjects, openCreate, projectNames } = workspace;
  const { filters, update, reset } = useTaskFilters();
  const [params, write] = useUrlParams();

  const view: View = params.get('view') === 'list' ? 'list' : 'board';
  const scopeParam = params.get('scope');

  const assignedIds = useMemo(() => new Set((assigned.data ?? []).map((a) => a.taskId as number)), [assigned.data]);
  const allTasks = tasks.data;
  const assignedTasks = useMemo(() => (allTasks ?? []).filter((t) => assignedIds.has(t.id)), [allTasks, assignedIds]);

  // Until the person picks a scope, show their assignments if they have any, otherwise everything.
  const scope: Scope = scopeParam === 'assigned' || scopeParam === 'all' ? scopeParam : assignedTasks.length > 0 ? 'assigned' : 'all';
  const scoped = useMemo<TaskResponse[]>(() => (scope === 'assigned' ? assignedTasks : (allTasks ?? [])), [scope, assignedTasks, allTasks]);

  const visible = useMemo(() => applyTaskFilters(scoped, filters), [scoped, filters]);
  const filtered = hasActiveFilters(filters);

  // Offer the project filter only for projects that actually contain tasks in this scope.
  const filterProjects = useMemo(() => {
    const present = new Set(scoped.map((t) => t.projectId));
    return (projects.data ?? []).filter((p) => present.has(p.id));
  }, [projects.data, scoped]);

  function setParam(key: string, value: string, isDefault: boolean) {
    write((next) => {
      if (isDefault) next.delete(key);
      else next.set(key, value);
    });
  }

  const loading = tasks.isPending || projects.isPending || assigned.isPending;
  const error = tasks.error ?? projects.error;
  const canCreate = manageableProjects.length > 0;

  return (
    <div>
      <PageHeader
        title="My tasks"
        description="Tasks assigned to you, and everything else you can see across your projects."
        actions={
          canCreate && (
            <Button onClick={() => openCreate()}>
              <Plus aria-hidden /> New task
            </Button>
          )
        }
      />

      {loading ? (
        <BoardSkeleton />
      ) : error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void tasks.refetch();
            void projects.refetch();
          }}
          retrying={tasks.isRefetching || projects.isRefetching}
        />
      ) : (allTasks?.length ?? 0) === 0 ? (
        <div className="rounded-xl border border-dashed">
          <EmptyState
            icon={<CheckSquare />}
            title="No tasks yet"
            description="Tasks show up here once they exist in a project you own or belong to."
          />
        </div>
      ) : (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              aria-label="Which tasks"
              value={scope}
              onValueChange={(next) => setParam('scope', next, false)}
              options={[
                { value: 'assigned', label: `Assigned to me ${assignedTasks.length}` },
                { value: 'all', label: `All tasks ${allTasks?.length ?? 0}` },
              ]}
            />
            <SegmentedControl
              aria-label="Task layout"
              value={view}
              onValueChange={(next) => setParam('view', next, next === 'board')}
              options={[
                { value: 'board', label: 'Board', icon: <Columns3 aria-hidden /> },
                { value: 'list', label: 'List', icon: <Rows3 aria-hidden /> },
              ]}
            />
          </div>

          {scoped.length === 0 ? (
            <div className="rounded-xl border border-dashed">
              <EmptyState
                icon={<UserRoundCheck />}
                title="Nothing is assigned to you"
                description="When someone assigns you a task it will appear here. You can still browse every task you have access to."
                action={
                  <Button variant="outline" size="sm" onClick={() => setParam('scope', 'all', false)}>
                    Show all tasks
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              <TaskFilterBar
                filters={filters}
                onChange={update}
                onReset={() => reset()}
                projects={filterProjects}
                showStatus={view === 'list'}
                shown={visible.length}
                total={scoped.length}
              />
              {view === 'board' ? (
                <KanbanBoard
                  tasks={visible}
                  pendingIds={pendingIds}
                  projectNames={projectNames}
                  filtered={filtered}
                  canEdit={canEditTask}
                  onCreate={canCreate ? (status) => openCreate({ status }) : undefined}
                  {...actions}
                />
              ) : visible.length === 0 ? (
                <div className="rounded-xl border border-dashed">
                  <EmptyState
                    icon={<SearchX />}
                    title="No tasks match your filters"
                    description="Try a different search, or clear the filters."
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
            </>
          )}
        </div>
      )}

      <TaskWorkspaceDialogs workspace={workspace} />
    </div>
  );
}
