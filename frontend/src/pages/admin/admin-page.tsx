import { useMemo } from 'react';
import { Link } from 'react-router';
import { Building2, ChevronRight, Users } from 'lucide-react';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { UserDirectory } from '@/components/admin/user-directory';
import { ProgressBar } from '@/components/domain/meters';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useGlobalAdmins, useUserDirectory } from '@/hooks/use-company';
import { usePageMeta } from '@/hooks/use-page-meta';
import { useProjects } from '@/hooks/use-projects';
import { useTasks } from '@/hooks/use-tasks';
import { useUrlParams } from '@/hooks/use-url-params';
import { buildCompanies, summarizeCompany } from '@/lib/companies';
import { plural } from '@/lib/utils';

type TabId = 'users' | 'companies';

export function AdminPage() {
  usePageMeta('Admin console', [{ label: 'Admin console' }]);
  const directory = useUserDirectory();
  const admins = useGlobalAdmins();
  const projects = useProjects();
  const tasks = useTasks();
  const [params, write] = useUrlParams();
  const adminIds = useMemo(() => (admins.data ? new Set(admins.data.map((u) => u.id)) : null), [admins.data]);

  // The tab lives in the URL so "back" from a company lands on the Companies tab.
  const tab: TabId = params.get('tab') === 'companies' ? 'companies' : 'users';
  function setTab(next: string) {
    write((copy) => {
      if (next === 'users') copy.delete('tab');
      else copy.set('tab', next);
    });
  }

  /** What to show in place of either list until the user directory is available. */
  const directoryState = directory.isPending ? (
    <div className="grid gap-2">
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-16 rounded-xl" />
      ))}
    </div>
  ) : directory.isError ? (
    <ErrorState error={directory.error} onRetry={() => void directory.refetch()} retrying={directory.isRefetching} />
  ) : directory.data === null ? (
    <div className="rounded-xl border border-dashed">
      <EmptyState compact icon={<Users />} title="The user list isn’t available" description="Only global administrators can list every user." />
    </div>
  ) : null;

  return (
    <div>
      <PageHeader
        title="Admin console"
        description="Global administrators can see and manage every user and company. Use it sparingly."
        meta={<Badge tone="tone-primary">Global administrator</Badge>}
      />
      <Tabs value={tab} onValueChange={setTab} className="grid gap-6">
        <TabsList aria-label="Admin sections">
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="companies">Companies</TabsTrigger>
        </TabsList>
        <TabsContent value="users">
          {directoryState ??
            (directory.data && (
              <UserDirectory
                users={directory.data}
                adminIds={adminIds}
                projects={projects.data}
                adminsError={admins.isError}
                adminsRetrying={admins.isRefetching}
                onRetryAdmins={() => void admins.refetch()}
              />
            ))}
        </TabsContent>
        <TabsContent value="companies">
          {directoryState ??
            (directory.data && (
              <CompaniesPanel
                users={directory.data}
                projects={projects}
                tasks={tasks}
              />
            ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}

interface CompaniesPanelProps {
  users: NonNullable<ReturnType<typeof useUserDirectory>['data']>;
  projects: ReturnType<typeof useProjects>;
  tasks: ReturnType<typeof useTasks>;
}

/** Companies are assembled from what the user, project and task lists already say. Each opens its own page. */
function CompaniesPanel({ users, projects, tasks }: CompaniesPanelProps) {
  const companies = useMemo(() => buildCompanies(users, projects.data ?? [], tasks.data ?? []), [users, projects.data, tasks.data]);
  const summaries = useMemo(() => companies.map((company) => summarizeCompany(company)), [companies]);
  // Until the lists arrive a count of 0 would be a lie, so show a dash instead.
  const projectsReady = projects.isSuccess;
  const tasksReady = tasks.isSuccess;
  const failed = projects.isError || tasks.isError;

  if (summaries.length === 0) {
    return (
      <div className="rounded-xl border border-dashed">
        <EmptyState compact icon={<Building2 />} title="No companies yet" description="Companies appear here once someone creates one." />
      </div>
    );
  }

  return (
    <section aria-labelledby="companies-heading" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id="companies-heading" className="font-display text-lg font-semibold">
          {plural(summaries.length, 'company', 'companies')}
        </h2>
        <p className="text-sm text-muted-foreground">Open a company to see its people, projects and tasks in one place.</p>
      </div>

      {failed && (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">
          Project and task counts couldn’t be loaded.
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={() => {
              if (projects.isError) void projects.refetch();
              if (tasks.isError) void tasks.refetch();
            }}
          >
            Try again
          </Button>
        </div>
      )}

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" role="list">
        {summaries.map((company) => {
          const percent = company.tasks.completion === null ? null : Math.round(company.tasks.completion * 100);
          const stats = [
            ['People', company.people, true],
            ['Projects', company.projects, projectsReady],
            ['Tasks', company.tasks.total, projectsReady && tasksReady],
          ] as const;
          return (
            <li key={company.id} className="h-full">
              <article className="group relative grid h-full content-start gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-border-strong">
                <div className="flex items-start justify-between gap-3">
                  <div className="grid min-w-0 gap-0.5">
                    <h3 className="font-display text-base font-semibold">
                      <Link
                        to={`/app/admin/companies/${company.id}`}
                        className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
                      >
                        {company.name}
                      </Link>
                    </h3>
                    <p className="truncate text-sm text-muted-foreground">{company.admin ? `Admin: ${company.admin.name}` : 'No admin found'}</p>
                  </div>
                  <ChevronRight className="mt-1 size-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5" aria-hidden />
                </div>
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  {stats.map(([label, value, ready]) => (
                    <div key={label} className="grid gap-0.5">
                      <dt className="text-xs font-semibold text-subtle">{label}</dt>
                      <dd className="tabular font-display text-xl font-bold">
                        {ready ? value : <span aria-label="Not loaded">–</span>}
                      </dd>
                    </div>
                  ))}
                </dl>
                {tasksReady && percent !== null && (
                  <div className="grid gap-1.5">
                    <ProgressBar value={company.tasks.completion ?? 0} label={`${company.name} task completion`} tone={percent === 100 ? 'active' : 'primary'} />
                    <p className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-muted-foreground">
                      <span>{percent}% of tasks done</span>
                      {company.tasks.overdue > 0 && <span className="font-medium text-destructive">{company.tasks.overdue} overdue</span>}
                    </p>
                  </div>
                )}
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
