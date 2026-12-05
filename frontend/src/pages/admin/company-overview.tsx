import { useMemo } from 'react';
import { Link } from 'react-router';
import { FolderKanban } from 'lucide-react';
import type { ProjectId, TaskResponse } from '@/api/types';
import { DueChip, PriorityBadge } from '@/components/domain/badges';
import { DistributionBar } from '@/components/domain/meters';
import { StatTile } from '@/components/domain/stat-tile';
import { EmptyState } from '@/components/feedback/empty-state';
import { Button } from '@/components/ui/button';
import {
  PRIORITY_META,
  PRIORITY_SWATCH,
  PROJECT_STATUS_META,
  PROJECT_STATUS_ORDER,
  PROJECT_STATUS_SWATCH,
  TASK_STATUS_META,
  TASK_STATUS_ORDER,
  TASK_STATUS_SWATCH,
  taskKey,
} from '@/lib/domain';
import type { CompanyView } from '@/lib/companies';
import { projectStatusCounts, taskStats, upcomingTasks } from '@/lib/stats';
import { plural } from '@/lib/utils';

interface CompanyOverviewProps {
  company: CompanyView;
  projectNames: ReadonlyMap<ProjectId, string>;
  onOpenTask: (task: TaskResponse) => void;
}

/** Headline numbers and breakdowns for one company, all computed from its own people, projects and tasks. */
export function CompanyOverview({ company, projectNames, onOpenTask }: CompanyOverviewProps) {
  const stats = useMemo(() => taskStats(company.tasks), [company.tasks]);
  const projectCounts = useMemo(() => projectStatusCounts(company.projects), [company.projects]);
  const upcoming = useMemo(() => upcomingTasks(company.tasks, 5), [company.tasks]);
  const percent = stats.completion === null ? null : Math.round(stats.completion * 100);

  return (
    <div className="grid gap-6">
      <section aria-label="Company numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="People"
          value={company.people.length}
          hint={company.admin ? `Admin: ${company.admin.name}` : 'No company admin found'}
          to="?tab=people"
        />
        <StatTile
          label="Projects"
          value={company.projects.length}
          hint={company.projects.length === 0 ? 'None yet' : `${projectCounts.ACTIVE} active`}
          to="?tab=projects"
        />
        <StatTile
          label="Completed"
          value={percent === null ? '–' : `${percent}%`}
          hint={stats.total === 0 ? 'No tasks yet' : `${stats.completed} of ${plural(stats.total, 'task')}`}
          emphasis={percent === 100 ? 'good' : 'none'}
          to="?tab=tasks"
        />
        <StatTile
          label="Overdue"
          value={stats.overdue}
          hint={stats.overdue === 0 ? 'Nothing is late' : 'Open and past due'}
          emphasis={stats.overdue > 0 ? 'danger' : 'none'}
          to={stats.overdue > 0 ? '?tab=tasks&due=OVERDUE&view=list' : '?tab=tasks'}
        />
      </section>

      {company.projects.length === 0 ? (
        <div className="rounded-xl border border-dashed">
          <EmptyState
            icon={<FolderKanban />}
            title="No projects in this company yet"
            description="Projects and their tasks appear here once someone in the company creates one."
          />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="grid content-start gap-5 rounded-xl border bg-card p-5" aria-labelledby="company-breakdown-heading">
            <h2 id="company-breakdown-heading" className="font-display text-base font-semibold">
              Breakdown
            </h2>
            <div className="grid gap-2">
              <p className="text-sm font-medium text-muted-foreground">Projects by status</p>
              <DistributionBar
                label="Projects by status"
                segments={PROJECT_STATUS_ORDER.map((status) => ({
                  key: status,
                  label: PROJECT_STATUS_META[status].label,
                  value: projectCounts[status],
                  swatch: PROJECT_STATUS_SWATCH[status],
                }))}
              />
            </div>
            {stats.total > 0 ? (
              <>
                <div className="grid gap-2">
                  <p className="text-sm font-medium text-muted-foreground">Tasks by status</p>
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
                  <p className="text-sm font-medium text-muted-foreground">Tasks by priority</p>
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
              </>
            ) : (
              <p className="border-t pt-4 text-sm text-muted-foreground">No tasks have been created in this company’s projects yet.</p>
            )}
          </section>

          <section className="grid content-start gap-3 rounded-xl border bg-card p-5" aria-labelledby="company-deadlines-heading">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="company-deadlines-heading" className="font-display text-base font-semibold">
                Upcoming deadlines
              </h2>
              <Button asChild variant="link" className="text-sm">
                <Link to="?tab=tasks&sort=DUE&view=list">All tasks</Link>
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
                        <span className="block truncate text-xs text-subtle">
                          <span className="tabular font-mono">{taskKey(task.id)}</span>
                          {projectNames.get(task.projectId) && <span> · {projectNames.get(task.projectId)}</span>}
                        </span>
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
      )}
    </div>
  );
}
