import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { FolderKanban, LayoutGrid, List, Plus, SearchX, X } from 'lucide-react';
import { PROJECT_STATUSES, type ProjectResponse, type ProjectStatus } from '@/api/types';
import { useAuth } from '@/auth/auth-provider';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { PageHeader } from '@/components/layout/page-header';
import { ProjectCard, ProjectRow } from '@/components/projects/project-card';
import { ProjectDeleteDialog } from '@/components/projects/project-delete-dialog';
import { ProjectFormDialog, type ProjectFormMode } from '@/components/projects/project-form-dialog';
import { Button } from '@/components/ui/button';
import { FilterSelect } from '@/components/ui/filter-select';
import { SearchInput } from '@/components/ui/search-input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { usePageMeta } from '@/hooks/use-page-meta';
import { useUrlParams } from '@/hooks/use-url-params';
import { useProjects } from '@/hooks/use-projects';
import { useTasks } from '@/hooks/use-tasks';
import { PROJECT_STATUS_META, PROJECT_STATUS_ORDER } from '@/lib/domain';
import { EASE_OUT } from '@/lib/motion';
import { canCreateProject, canManageProject, isProjectOwner } from '@/lib/permissions';
import { progressByProject, projectStatusCounts } from '@/lib/stats';

type View = 'grid' | 'list';
type Sort = 'NEWEST' | 'NAME' | 'STATUS';

const SORT_OPTIONS = [
  { value: 'NEWEST', label: 'Sort: Newest first' },
  { value: 'NAME', label: 'Sort: Name (A–Z)' },
  { value: 'STATUS', label: 'Sort: Status' },
] as const satisfies readonly { value: Sort; label: string }[];

const VIEW_KEY = 'projecthub.projects-view';

function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function sortProjects(projects: ProjectResponse[], sort: Sort) {
  const list = [...projects];
  switch (sort) {
    case 'NAME':
      return list.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id - b.id);
    case 'STATUS':
      return list.sort(
        (a, b) =>
          PROJECT_STATUS_ORDER.indexOf(a.status) - PROJECT_STATUS_ORDER.indexOf(b.status) ||
          a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
      );
    case 'NEWEST':
      return list.sort((a, b) => b.id - a.id);
  }
}

function LoadingGrid({ view }: { view: View }) {
  return view === 'grid' ? (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy aria-label="Loading projects">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="grid gap-4 rounded-xl border bg-card p-4">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-2 w-full" />
        </div>
      ))}
    </div>
  ) : (
    <div className="grid gap-px overflow-hidden rounded-xl border bg-border" aria-busy aria-label="Loading projects">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-16 rounded-none" />
      ))}
    </div>
  );
}

export function ProjectsPage() {
  usePageMeta('Projects', [{ label: 'Projects' }]);
  const { viewer } = useAuth();
  const projects = useProjects();
  const tasks = useTasks();
  const [params, write] = useUrlParams();
  const navigate = useNavigate();
  const [view, setViewState] = useState<View>(readView);
  const [form, setForm] = useState<ProjectFormMode | null>(null);
  const [deleting, setDeleting] = useState<ProjectResponse | null>(null);

  const query = params.get('q') ?? '';
  const statusParam = params.get('status');
  const status: ProjectStatus | 'ALL' = (PROJECT_STATUSES as readonly string[]).includes(statusParam ?? '') ? (statusParam as ProjectStatus) : 'ALL';
  const sortParam = params.get('sort');
  const sort: Sort = SORT_OPTIONS.some((o) => o.value === sortParam) ? (sortParam as Sort) : 'NEWEST';

  const setParam = useCallback(
    (key: string, value: string, isDefault: boolean) =>
      write((next) => {
        if (isDefault) next.delete(key);
        else next.set(key, value);
      }),
    [write],
  );

  function setView(next: View) {
    setViewState(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* Preference only: ignore storage being unavailable. */
    }
  }

  const all = projects.data;
  const counts = useMemo(() => projectStatusCounts(all ?? []), [all]);
  const progress = useMemo(() => (tasks.data ? progressByProject(tasks.data) : undefined), [tasks.data]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = (all ?? []).filter(
      (p) => (status === 'ALL' || p.status === status) && (needle === '' || p.name.toLowerCase().includes(needle)),
    );
    return sortProjects(filtered, sort);
  }, [all, query, status, sort]);

  const filtersActive = query.trim() !== '' || status !== 'ALL';
  const mayCreate = viewer !== null && canCreateProject(viewer);

  const statusOptions = [
    { value: 'ALL' as const, label: `All ${all?.length ?? ''}`.trim() },
    ...PROJECT_STATUS_ORDER.map((value) => ({ value, label: `${PROJECT_STATUS_META[value].label} ${all ? counts[value] : ''}`.trim() })),
  ];

  const itemProps = (project: ProjectResponse) => ({
    project,
    progress: progress?.get(project.id),
    progressReady: progress !== undefined,
    owned: viewer !== null && isProjectOwner(viewer, project),
    canManage: viewer !== null && canManageProject(viewer, project),
    onEdit: (p: ProjectResponse) => setForm({ kind: 'edit', project: p }),
    onDelete: (p: ProjectResponse) => setDeleting(p),
  });

  const newButton = mayCreate && (
    <Button onClick={() => setForm({ kind: 'create' })}>
      <Plus aria-hidden /> New project
    </Button>
  );

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Everything your team is building, with progress taken from each project’s tasks."
        actions={newButton}
      />

      {projects.isPending ? (
        <LoadingGrid view={view} />
      ) : projects.isError ? (
        <ErrorState error={projects.error} onRetry={() => void projects.refetch()} retrying={projects.isRefetching} />
      ) : all && all.length === 0 ? (
        <div className="rounded-xl border border-dashed">
          <EmptyState
            icon={<FolderKanban />}
            title={mayCreate ? 'Create your first project' : 'No projects yet'}
            description={
              mayCreate
                ? 'A project groups tasks and the people working on them. Start with a name; you can add tasks and members next.'
                : 'You’ll see a project here once you own one or a project owner adds you as a member.'
            }
            action={newButton || undefined}
          />
        </div>
      ) : (
        <div className="grid gap-5">
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput label="Search projects" value={query} onValueChange={(text) => setParam('q', text, text === '')} />
            <div className="relative -mx-4 max-w-[calc(100%+2rem)] overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:max-w-none sm:px-0">
              <SegmentedControl
                aria-label="Filter by status"
                value={status}
                onValueChange={(value) => setParam('status', value, value === 'ALL')}
                options={statusOptions}
              />
            </div>
            <div className="ml-auto flex items-center gap-2">
              <FilterSelect label="Sort projects" value={sort} onValueChange={(value) => setParam('sort', value, value === 'NEWEST')} options={SORT_OPTIONS} />
              <SegmentedControl
                aria-label="Layout"
                value={view}
                onValueChange={setView}
                options={[
                  { value: 'grid', label: 'Grid', icon: <LayoutGrid aria-hidden />, iconOnly: true },
                  { value: 'list', label: 'List', icon: <List aria-hidden />, iconOnly: true },
                ]}
              />
            </div>
          </div>

          <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
            {filtersActive ? (
              <>
                Showing <span className="tabular font-semibold text-foreground">{visible.length}</span> of <span className="tabular">{all?.length}</span> projects
              </>
            ) : (
              <>
                <span className="tabular font-semibold text-foreground">{all?.length}</span> {all?.length === 1 ? 'project' : 'projects'}
              </>
            )}
          </p>

          {visible.length === 0 ? (
            <div className="rounded-xl border border-dashed">
              <EmptyState
                icon={<SearchX />}
                title="No projects match"
                description="Try a different search or status."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      write((next) => {
                        next.delete('q');
                        next.delete('status');
                      })
                    }
                  >
                    <X aria-hidden /> Clear filters
                  </Button>
                }
              />
            </div>
          ) : view === 'grid' ? (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" role="list">
              <AnimatePresence mode="popLayout" initial={false}>
                {visible.map((project, index) => (
                  <motion.li
                    key={project.id}
                    layout="position"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
                    transition={{ duration: 0.36, ease: EASE_OUT, delay: Math.min(index, 8) * 0.025 }}
                  >
                    <ProjectCard {...itemProps(project)} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          ) : (
            <ul className="divide-y overflow-hidden rounded-xl border bg-card" role="list">
              {visible.map((project) => (
                <ProjectRow key={project.id} {...itemProps(project)} />
              ))}
            </ul>
          )}
        </div>
      )}

      <ProjectFormDialog
        mode={form}
        onClose={() => setForm(null)}
        // A new project opens straight away: the next step is always adding tasks to it.
        onSaved={(saved) => {
          if (form?.kind === 'create') void navigate(`/app/projects/${saved.id}`);
        }}
      />
      <ProjectDeleteDialog
        project={deleting}
        taskCount={deleting && tasks.data ? tasks.data.filter((t) => t.projectId === deleting.id).length : undefined}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
