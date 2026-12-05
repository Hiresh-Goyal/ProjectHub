import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { ArrowRight, CheckSquare, FolderKanban, Plus, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { useAuth } from '@/auth/auth-provider';
import { DueChip, PriorityBadge, ProjectStatusBadge } from '@/components/domain/badges';
import { Donut } from '@/components/domain/donut';
import { DistributionBar, ProgressBar } from '@/components/domain/meters';
import { ProjectMonogram } from '@/components/domain/project-monogram';
import { StatBand, StatTile } from '@/components/domain/stat-tile';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { PageHeader } from '@/components/layout/page-header';
import { HubOutline } from '@/components/brand/hub-outline';
import { CountUp } from '@/components/motion/count-up';
import { ProjectFormDialog } from '@/components/projects/project-form-dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { usePageMeta } from '@/hooks/use-page-meta';
import { useProjects } from '@/hooks/use-projects';
import { useTasks } from '@/hooks/use-tasks';
import {
  COMPANY_ROLE_META,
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
import { firstName, greeting } from '@/lib/format';
import { staggerChild, staggerParent } from '@/lib/motion';
import { canAdministerCompany, canCreateProject } from '@/lib/permissions';
import { progressByProject, projectStatusCounts, taskStats, upcomingTasks } from '@/lib/stats';
import { cn, plural } from '@/lib/utils';

function Panel({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <motion.section variants={staggerChild} className={cn('grid content-start gap-4 rounded-xl border bg-card p-5', className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </motion.section>
  );
}

const ASSISTANT_PROMPTS = ['What should I work on next?', 'Which of my tasks are overdue?', 'How are my projects going?'];

/**
 * A way into the assistant from the first screen. Each prompt opens it with the question filled in, ready to send.
 * The panel is always dark (the `dark` class re-points the colour tokens inside it), so it stands out from the
 * rest of the page in both themes, and the assistant's highlighter colour reads at full strength.
 */
function AssistantEntry() {
  return (
    <motion.section
      variants={staggerChild}
      aria-labelledby="assistant-entry-title"
      className="dark relative isolate grid gap-6 overflow-hidden rounded-xl border bg-card p-5 text-foreground sm:p-7 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-center"
    >
      <div className="grid content-start gap-4">
        <div className="flex items-center gap-3">
          <span className="fill-assist grid size-10 shrink-0 place-items-center rounded-xl" aria-hidden>
            <Sparkles className="size-5" />
          </span>
          <h2 id="assistant-entry-title" className="font-display text-xl font-semibold">
            Ask the assistant
          </h2>
        </div>
        <p className="max-w-prose text-muted-foreground">
          It reads your real projects and tasks, recommends what to work on and drafts new tasks for you to approve.
        </p>
        <ul className="flex flex-wrap gap-2">
          {ASSISTANT_PROMPTS.map((prompt) => (
            <li key={prompt}>
              <Link
                to={`/app/assistant?ask=${encodeURIComponent(prompt)}`}
                className="inline-flex h-9 items-center rounded-full border border-border-strong bg-secondary px-3.5 text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {prompt}
              </Link>
            </li>
          ))}
        </ul>
        <Button asChild className="justify-self-start">
          <Link to="/app/assistant">
            Open assistant <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>
      <HubOutline className="hidden max-h-52 lg:block" />
    </motion.section>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy aria-label="Loading dashboard" className="grid gap-6">
      <Skeleton className="h-28 rounded-xl lg:h-32" />
      <Skeleton className="h-48 rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}

export function DashboardPage() {
  usePageMeta('Dashboard', [{ label: 'Dashboard' }]);
  const { user, viewer, isGlobalAdmin } = useAuth();
  const navigate = useNavigate();
  const projects = useProjects();
  const tasks = useTasks();
  const [creating, setCreating] = useState(false);

  const taskList = tasks.data;
  const projectList = projects.data;

  const stats = useMemo(() => (taskList ? taskStats(taskList) : undefined), [taskList]);
  const projectCounts = useMemo(() => (projectList ? projectStatusCounts(projectList) : undefined), [projectList]);
  const progress = useMemo(() => (taskList ? progressByProject(taskList) : undefined), [taskList]);
  const upcoming = useMemo(() => (taskList ? upcomingTasks(taskList, 6) : []), [taskList]);
  const latest = useMemo(() => [...(projectList ?? [])].sort((a, b) => b.id - a.id).slice(0, 4), [projectList]);
  const projectNames = useMemo(() => new Map((projectList ?? []).map((p) => [p.id, p.name])), [projectList]);

  const mayCreate = viewer !== null && canCreateProject(viewer);
  const isCompanyAdmin = viewer !== null && canAdministerCompany(viewer);
  const company = user?.companyName ?? null;

  const newProject = mayCreate && (
    <Button onClick={() => setCreating(true)}>
      <Plus aria-hidden /> New project
    </Button>
  );

  const header = (
    <PageHeader
      title={`${greeting()}, ${firstName(user?.name)}`}
      description={
        company
          ? `Here’s where ${company} stands${user?.companyRole ? `. You’re signed in as ${COMPANY_ROLE_META[user.companyRole].label.toLowerCase()}.` : '.'}`
          : 'Here’s everything across the workspace.'
      }
      actions={newProject}
    />
  );

  if (projects.isPending || tasks.isPending) {
    return (
      <div>
        {header}
        <DashboardSkeleton />
      </div>
    );
  }

  const failure = projects.error ?? tasks.error;
  if (failure || !projectList || !taskList || !stats || !projectCounts) {
    return (
      <div>
        {header}
        <ErrorState
          error={failure}
          onRetry={() => {
            void projects.refetch();
            void tasks.refetch();
          }}
          retrying={projects.isRefetching || tasks.isRefetching}
        />
      </div>
    );
  }

  const hasProjects = projectList.length > 0;
  const statusSegments = TASK_STATUS_ORDER.map((status) => ({
    key: status,
    label: TASK_STATUS_META[status].label,
    value: stats.byStatus[status],
    swatch: TASK_STATUS_SWATCH[status],
  }));

  return (
    <div>
      {header}

      {!hasProjects ? (
        <GetStarted
          canCreate={mayCreate}
          isCompanyAdmin={isCompanyAdmin}
          onCreate={() => setCreating(true)}
        />
      ) : (
        <motion.div variants={staggerParent} initial="hidden" animate="show" className="grid gap-6">
          <motion.div variants={staggerChild}>
            <StatBand label="Workspace numbers">
              <StatTile variant="cell" label="Projects" value={projectList.length} hint={`${projectCounts.ACTIVE} active`} to="/app/projects" />
              <StatTile
                variant="cell"
                label="Open tasks"
                value={stats.open}
                hint={stats.total === 0 ? 'No tasks yet' : `${stats.total} in total`}
                to="/app/tasks"
              />
              <StatTile variant="cell" label="Due this week" value={stats.dueThisWeek} hint="Open, within 7 days" to="/app/tasks?due=WEEK" />
              <StatTile
                variant="cell"
                label="Overdue"
                value={stats.overdue}
                hint={stats.overdue === 0 ? 'Nothing is late' : 'Open and past due'}
                emphasis={stats.overdue > 0 ? 'danger' : 'none'}
                to="/app/tasks?due=OVERDUE"
              />
              <StatTile
                variant="cell"
                label="Completed"
                value={stats.completion === null ? '—' : <CountUp value={Math.round(stats.completion * 100)} format={(n) => `${Math.round(n)}%`} />}
                hint={stats.completion === null ? 'Add tasks to track' : `${stats.completed} of ${plural(stats.total, 'task')}`}
                emphasis={stats.completion === 1 ? 'good' : 'none'}
              />
            </StatBand>
          </motion.div>

          <AssistantEntry />

          <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Panel
              title="Upcoming deadlines"
              action={
                <Button asChild variant="link" className="text-sm">
                  <Link to="/app/tasks?due=WEEK">Due this week</Link>
                </Button>
              }
            >
              {upcoming.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {stats.total === 0 ? 'Tasks with due dates will line up here.' : 'No open tasks have a due date.'}
                </p>
              ) : (
                <ul className="-mx-2 grid">
                  {upcoming.map((task) => (
                    <li key={task.id}>
                      <Link
                        to={`/app/projects/${task.projectId}?tab=tasks`}
                        className="flex items-center gap-3 rounded-lg px-2 py-2.5 outline-none transition-colors hover:bg-accent focus-visible:bg-accent"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{task.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            <span className="tabular font-mono text-subtle">{taskKey(task.id)}</span> · {projectNames.get(task.projectId) ?? 'Project'}
                          </span>
                        </span>
                        <PriorityBadge priority={task.priority} compact />
                        <DueChip dueDate={task.dueDate} status={task.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Tasks" action={<span className="tabular text-sm text-muted-foreground">{plural(stats.total, 'task')}</span>}>
              {stats.total === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No tasks yet. Open a project to add the first one.</p>
              ) : (
                <div className="grid gap-6">
                  <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
                    <Donut
                      segments={statusSegments}
                      label="Tasks by status"
                      className="size-36 shrink-0"
                      center={
                        <>
                          <span className="tabular font-display text-3xl font-bold leading-none">
                            <CountUp value={stats.total} />
                          </span>
                          <span className="pt-1 text-xs text-muted-foreground">tasks</span>
                        </>
                      }
                    />
                    <ul className="grid min-w-40 flex-1 gap-2.5 text-sm">
                      {statusSegments.map((segment) => (
                        <li key={segment.key} className="flex items-center gap-2.5 text-muted-foreground">
                          <span aria-hidden className={cn('size-2.5 rounded-[3px]', segment.swatch)} />
                          {segment.label}
                          <span className="tabular ml-auto font-semibold text-foreground">{segment.value}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="grid gap-2">
                    <p className="text-sm font-medium text-muted-foreground">By priority</p>
                    <DistributionBar
                      label="Tasks by priority"
                      segments={(['HIGH', 'MEDIUM', 'LOW'] as const).map((p) => ({
                        key: p,
                        label: PRIORITY_META[p].label,
                        value: stats.byPriority[p],
                        swatch: PRIORITY_SWATCH[p],
                      }))}
                    />
                  </div>
                </div>
              )}
            </Panel>

            <Panel
              title="Latest projects"
              action={
                <Button asChild variant="link" className="text-sm">
                  <Link to="/app/projects">
                    All projects <ArrowRight aria-hidden />
                  </Link>
                </Button>
              }
            >
              <ul className="-mx-2 grid">
                {latest.map((project) => {
                  const p = progress?.get(project.id);
                  return (
                    <li key={project.id}>
                      <Link
                        to={`/app/projects/${project.id}`}
                        className="flex items-center gap-3 rounded-lg px-2 py-2.5 outline-none transition-colors hover:bg-accent focus-visible:bg-accent"
                      >
                        <ProjectMonogram name={project.name} status={project.status} size="sm" />
                        <span className="grid min-w-0 flex-1 gap-2">
                          <span className="flex items-center justify-between gap-3">
                            <span className="truncate text-sm font-medium">{project.name}</span>
                            <ProjectStatusBadge status={project.status} />
                          </span>
                          <span className="flex items-center gap-3">
                            <ProgressBar value={p?.ratio ?? 0} label={`${project.name} progress`} className="flex-1" tone={p?.ratio === 1 ? 'active' : 'primary'} />
                            <span className="tabular w-20 text-right text-xs text-muted-foreground">{p ? `${p.done}/${p.total} done` : 'No tasks'}</span>
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-subtle">Newest first, by creation order.</p>
            </Panel>

            <div className="grid content-start gap-6">
              <Panel title="Projects by status">
                <DistributionBar
                  label="Projects by status"
                  segments={PROJECT_STATUS_ORDER.map((s) => ({
                    key: s,
                    label: PROJECT_STATUS_META[s].label,
                    value: projectCounts[s],
                    swatch: PROJECT_STATUS_SWATCH[s],
                  }))}
                />
              </Panel>
              <Panel title="Quick actions">
                <ul className="-mx-2 grid">
                  {mayCreate && (
                    <QuickAction icon={<Plus />} label="Create a project" onClick={() => setCreating(true)} />
                  )}
                  <QuickAction icon={<CheckSquare />} label="See my tasks" to="/app/tasks" />
                  <QuickAction icon={<FolderKanban />} label="Browse projects" to="/app/projects" />
                  {(isCompanyAdmin || user?.companyId) && (
                    <QuickAction
                      icon={<Users />}
                      label={isCompanyAdmin ? 'Invite teammates' : 'See your team'}
                      to="/app/team"
                    />
                  )}
                  {isGlobalAdmin && <QuickAction icon={<ShieldCheck />} label="Open the admin console" to="/app/admin" />}
                </ul>
              </Panel>
            </div>
          </div>
        </motion.div>
      )}

      <ProjectFormDialog
        mode={creating ? { kind: 'create' } : null}
        onClose={() => setCreating(false)}
        onSaved={(project) => navigate(`/app/projects/${project.id}`)}
      />
    </div>
  );
}

function QuickAction({ icon, label, to, onClick }: { icon: ReactNode; label: string; to?: string; onClick?: () => void }) {
  const className =
    'flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left text-sm font-medium outline-none transition-colors hover:bg-accent focus-visible:bg-accent [&_svg]:size-4 [&_svg]:text-subtle';
  return (
    <li>
      {to ? (
        <Link to={to} className={className}>
          {icon}
          {label}
          <ArrowRight className="ml-auto" aria-hidden />
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={className}>
          {icon}
          {label}
          <ArrowRight className="ml-auto" aria-hidden />
        </button>
      )}
    </li>
  );
}

function GetStarted({ canCreate, isCompanyAdmin, onCreate }: { canCreate: boolean; isCompanyAdmin: boolean; onCreate: () => void }) {
  const steps = [
    { title: 'Create a project', body: 'A project groups the tasks and people for one piece of work.' },
    { title: 'Add tasks', body: 'Give each task a priority and, optionally, a due date.' },
    { title: isCompanyAdmin ? 'Invite your team' : 'Get added to a project', body: isCompanyAdmin ? 'Share your company’s invitation code from the Team page.' : 'A project owner or company admin can add you as a member.' },
  ];
  return (
    <div className="grid gap-6 rounded-xl border border-dashed p-2 sm:p-4">
      <EmptyState
        icon={<FolderKanban />}
        title={canCreate ? 'Nothing here yet. Start with a project.' : 'No projects to show yet'}
        description={
          canCreate
            ? 'Your dashboard fills in with progress, deadlines and priorities as soon as there is work to track.'
            : 'Once you own a project or are added to one, your numbers and deadlines will show up here.'
        }
        action={canCreate ? <Button onClick={onCreate}><Plus aria-hidden /> Create a project</Button> : undefined}
      />
      <ol className="mx-auto grid w-full max-w-2xl gap-3 px-2 pb-4 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title} className="grid content-start gap-1.5 rounded-lg border bg-card p-4">
            <span className="flex items-center gap-2.5 text-sm font-semibold">
              <span aria-hidden className="tabular grid size-5 place-items-center rounded-full bg-muted text-xs text-muted-foreground">
                {index + 1}
              </span>
              {step.title}
            </span>
            <span className="text-sm text-muted-foreground">{step.body}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
