import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { Building2, Plus, ShieldCheck } from 'lucide-react';
import { asCompanyId, type CompanyId, type ProjectResponse, type UserId } from '@/api/types';
import { UserDirectory } from '@/components/admin/user-directory';
import { ErrorState } from '@/components/feedback/error-state';
import { PageHeader } from '@/components/layout/page-header';
import { ProjectDeleteDialog } from '@/components/projects/project-delete-dialog';
import { ProjectFormDialog, type ProjectFormMode } from '@/components/projects/project-form-dialog';
import { TaskWorkspaceDialogs } from '@/components/tasks/task-workspace-dialogs';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useGlobalAdmins, useUserDirectory } from '@/hooks/use-company';
import { usePageMeta } from '@/hooks/use-page-meta';
import { useProjects } from '@/hooks/use-projects';
import { useTasks } from '@/hooks/use-tasks';
import { useTaskWorkspace } from '@/hooks/use-task-workspace';
import { useUrlParams } from '@/hooks/use-url-params';
import { buildCompanies, findCompany, type CompanyView } from '@/lib/companies';
import { companyKey } from '@/lib/domain';
import { AccessDenied, NotFoundPage } from '@/pages/system/error-pages';
import { CompanyOverview } from './company-overview';
import { CompanyProjectsPanel } from './company-projects-panel';
import { CompanyTasksPanel } from './company-tasks-panel';

type TabId = 'overview' | 'people' | 'projects' | 'tasks';
const TAB_IDS: readonly TabId[] = ['overview', 'people', 'projects', 'tasks'];
/** URL parameters that belong to the Tasks tab, cleared when leaving it. */
const TASK_PARAMS = ['q', 'status', 'priority', 'due', 'project', 'sort', 'view'];

export function CompanyDetailPage() {
  const { companyId } = useParams();
  const id = Number(companyId);
  if (!Number.isInteger(id) || id <= 0) return <NotFoundPage embedded />;
  return <CompanyDetail id={asCompanyId(id)} />;
}

function DetailSkeleton() {
  return (
    <div aria-busy aria-label="Loading company" className="grid gap-6">
      <div className="grid gap-3">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-5 w-56" />
      </div>
      <Skeleton className="h-10 w-96 max-w-full" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

function CompanyDetail({ id }: { id: CompanyId }) {
  const directory = useUserDirectory();
  const admins = useGlobalAdmins();
  const projects = useProjects();
  const tasks = useTasks();

  // A company is assembled from the user, project and task lists (there is no company-by-id endpoint).
  const companies = useMemo(() => buildCompanies(directory.data ?? [], projects.data ?? [], tasks.data ?? []), [directory.data, projects.data, tasks.data]);
  const company = findCompany(companies, id);
  const adminIds = useMemo(() => (admins.data ? new Set(admins.data.map((u) => u.id)) : null), [admins.data]);

  usePageMeta(company?.name ?? 'Company', [
    { label: 'Admin console', to: '/app/admin' },
    { label: 'Companies', to: '/app/admin?tab=companies' },
    { label: company?.name ?? '…' },
  ]);

  if (directory.isPending || projects.isPending) return <DetailSkeleton />;
  const failure = directory.isError ? directory : projects.isError ? projects : null;
  if (failure) {
    return (
      <ErrorState
        error={failure.error}
        onRetry={() => {
          if (directory.isError) void directory.refetch();
          if (projects.isError) void projects.refetch();
        }}
        retrying={directory.isRefetching || projects.isRefetching}
      />
    );
  }
  if (directory.data === null) return <AccessDenied />;
  if (!company) return <NotFoundPage embedded />;

  return (
    <CompanyDetailLoaded
      company={company}
      adminIds={adminIds}
      adminsError={admins.isError}
      adminsRetrying={admins.isRefetching}
      onRetryAdmins={() => void admins.refetch()}
    />
  );
}

interface LoadedProps {
  company: CompanyView;
  adminIds: ReadonlySet<UserId> | null;
  adminsError: boolean;
  adminsRetrying: boolean;
  onRetryAdmins: () => void;
}

function CompanyDetailLoaded({ company, adminIds, adminsError, adminsRetrying, onRetryAdmins }: LoadedProps) {
  const workspace = useTaskWorkspace(company.projects);
  const [params, write] = useUrlParams();
  const [form, setForm] = useState<ProjectFormMode | null>(null);
  const [deleting, setDeleting] = useState<ProjectResponse | null>(null);
  const projectNames = workspace.projectNames;

  const requested = params.get('tab');
  const tab: TabId = TAB_IDS.find((t) => t === requested) ?? 'overview';

  function setTab(next: string) {
    write((copy) => {
      if (next === 'overview') copy.delete('tab');
      else copy.set('tab', next);
      if (next !== 'tasks') for (const key of TASK_PARAMS) copy.delete(key);
    });
  }

  const taskCount = company.tasks.length;

  return (
    <div>
      <PageHeader
        title={company.name}
        meta={
          <>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="size-4" aria-hidden /> Company
            </span>
            <span className="tabular font-mono text-xs text-subtle">{companyKey(company.id)}</span>
            {company.admin ? (
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-4 text-primary" aria-hidden /> Admin: {company.admin.name}
              </span>
            ) : (
              <span>No company admin found</span>
            )}
          </>
        }
        actions={
          workspace.manageableProjects.length > 0 && (
            <Button onClick={() => workspace.openCreate()}>
              <Plus aria-hidden /> New task
            </Button>
          )
        }
      />

      <Tabs value={tab} onValueChange={setTab} className="grid gap-6">
        <TabsList aria-label="Company sections">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="people">
            People
            <span className="tabular ml-1.5 rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{company.people.length}</span>
          </TabsTrigger>
          <TabsTrigger value="projects">
            Projects
            <span className="tabular ml-1.5 rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{company.projects.length}</span>
          </TabsTrigger>
          <TabsTrigger value="tasks">
            Tasks
            {workspace.tasks.isSuccess && <span className="tabular ml-1.5 rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{taskCount}</span>}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          {workspace.tasks.isError ? (
            <ErrorState error={workspace.tasks.error} onRetry={() => void workspace.tasks.refetch()} retrying={workspace.tasks.isRefetching} />
          ) : workspace.tasks.isPending ? (
            <DetailSkeleton />
          ) : (
            <CompanyOverview company={company} projectNames={projectNames} onOpenTask={workspace.actions.onOpen} />
          )}
        </TabsContent>

        <TabsContent value="people">
          <UserDirectory
            users={company.people}
            adminIds={adminIds}
            adminsError={adminsError}
            adminsRetrying={adminsRetrying}
            onRetryAdmins={onRetryAdmins}
            showCompany={false}
            projects={company.projects}
            unit={{ one: 'person', many: 'people' }}
            emptyTitle="Nobody is in this company"
            keepOrder
          />
        </TabsContent>

        <TabsContent value="projects">
          <CompanyProjectsPanel
            company={company}
            tasks={workspace.tasks.data}
            onEdit={(project) => setForm({ kind: 'edit', project })}
            onDelete={setDeleting}
          />
        </TabsContent>

        <TabsContent value="tasks">
          <CompanyTasksPanel company={company} workspace={workspace} />
        </TabsContent>
      </Tabs>

      <TaskWorkspaceDialogs workspace={workspace} />
      <ProjectFormDialog mode={form} onClose={() => setForm(null)} />
      <ProjectDeleteDialog
        project={deleting}
        taskCount={deleting && workspace.tasks.data ? company.tasks.filter((t) => t.projectId === deleting.id).length : undefined}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
