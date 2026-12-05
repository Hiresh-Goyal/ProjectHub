import { useMemo } from 'react';
import { Link } from 'react-router';
import { ListChecks } from 'lucide-react';
import type { ProjectResponse, TaskResponse } from '@/api/types';
import { DueChip, PriorityBadge } from '@/components/domain/badges';
import { DistributionBar, ProgressBar } from '@/components/domain/meters';
import { StatBand, StatTile } from '@/components/domain/stat-tile';
import { EmptyState } from '@/components/feedback/empty-state';
import { Button } from '@/components/ui/button';
import { PRIORITY_META, PRIORITY_SWATCH, TASK_STATUS_META, TASK_STATUS_ORDER, TASK_STATUS_SWATCH, taskKey } from '@/lib/domain';
import { taskStats, upcomingTasks } from '@/lib/stats';
import { plural } from '@/lib/utils';

interface ProjectOverviewProps {
  project: ProjectResponse;
  tasks: TaskResponse[];
  onOpenTask: (task: TaskResponse) => void;
  onCreateTask?: (() => void) | undefined;
  memberCount: number | undefined;
}

export function ProjectOverview({ project, tasks, onOpenTask, onCreateTask, memberCount }: ProjectOverviewProps) {
  const stats = useMemo(() => taskStats(tasks), [tasks]);
  const upcoming = useMemo(() => upcomingTasks(tasks, 5), [tasks]);

  if (tasks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed">
        <EmptyState
          icon={<ListChecks />}
          title="No tasks in this project yet"
          description={
            onCreateTask
              ? 'Add the first task and the overview will fill in with progress, priorities and deadlines.'
              : 'Once tasks are added, you’ll see progress, priorities and deadlines here.'
          }
          action={
            onCreateTask ? (
              <Button onClick={onCreateTask}>Create the first task</Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  const percent = stats.completion === null ? 0 : Math.round(stats.completion * 100);

  return (
    <div className="grid gap-6">
      <StatBand label="Project numbers" columns={4}>
        <StatTile variant="cell" label="Completed" value={`${percent}%`} hint={`${stats.completed} of ${plural(stats.total, 'task')}`} emphasis={percent === 100 ? 'good' : 'none'} />
        <StatTile variant="cell" label="Open" value={stats.open} hint={stats.open === 0 ? 'Everything is done' : 'Still to finish'} />
        <StatTile variant="cell" label="Due this week" value={stats.dueThisWeek} hint="Open, due within 7 days" />
        <StatTile
          variant="cell"
          label="Overdue"
          value={stats.overdue}
          hint={stats.overdue === 0 ? 'Nothing is late' : 'Open and past due'}
          emphasis={stats.overdue > 0 ? 'danger' : 'none'}
        />
      </StatBand>

      <section className="grid gap-4 rounded-xl border bg-card p-5" aria-labelledby="progress-heading">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="progress-heading" className="font-display text-base font-semibold">
            Progress
          </h2>
          <span className="tabular text-sm text-muted-foreground">{percent}% complete</span>
        </div>
        <ProgressBar value={stats.completion ?? 0} label={`${project.name} progress`} tone={percent === 100 ? 'active' : 'primary'} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="grid content-start gap-5 rounded-xl border bg-card p-5" aria-labelledby="breakdown-heading">
          <h2 id="breakdown-heading" className="font-display text-base font-semibold">
            Breakdown
          </h2>
          <div className="grid gap-2">
            <p className="text-sm font-medium text-muted-foreground">By status</p>
            <DistributionBar
              label="Tasks by status"
              segments={TASK_STATUS_ORDER.map((status) => ({
                key: status,
                label: TASK_STATUS_META[status].label,
                value: stats.byStatus[status],
                swatch: TASK_STATUS_SWATCH[status],
              }))}
            />
          </div>
          <div className="grid gap-2">
            <p className="text-sm font-medium text-muted-foreground">By priority</p>
            <DistributionBar
              label="Tasks by priority"
              segments={(['HIGH', 'MEDIUM', 'LOW'] as const).map((priority) => ({
                key: priority,
                label: PRIORITY_META[priority].label,
                value: stats.byPriority[priority],
                swatch: PRIORITY_SWATCH[priority],
              }))}
            />
          </div>
          {memberCount !== undefined && (
            <p className="border-t pt-4 text-sm text-muted-foreground">
              <span className="tabular font-semibold text-foreground">{memberCount}</span> {memberCount === 1 ? 'member' : 'members'} besides the owner
            </p>
          )}
        </section>

        <section className="grid content-start gap-3 rounded-xl border bg-card p-5" aria-labelledby="deadlines-heading">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="deadlines-heading" className="font-display text-base font-semibold">
              Upcoming deadlines
            </h2>
            <Button asChild variant="link" className="text-sm">
              <Link to="?tab=tasks&sort=DUE">All tasks</Link>
            </Button>
          </div>
          {upcoming.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No open tasks have a due date.</p>
          ) : (
            <ul className="-mx-2 grid">
              {upcoming.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => onOpenTask(task)}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left outline-none transition-colors hover:bg-accent focus-visible:bg-accent"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{task.title}</span>
                      <span className="tabular font-mono text-xs text-subtle">{taskKey(task.id)}</span>
                    </span>
                    <PriorityBadge priority={task.priority} compact />
                    <DueChip dueDate={task.dueDate} status={task.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
