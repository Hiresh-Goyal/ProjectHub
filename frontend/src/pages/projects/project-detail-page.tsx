import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  ArrowRightLeft,
  Building2,
  MoreHorizontal,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { asProjectId, type ProjectId, type ProjectResponse } from "@/api/types";
import { isApiError } from "@/api/errors";
import { useAuth } from "@/auth/auth-provider";
import { ProjectStatusBadge } from "@/components/domain/badges";
import { ErrorState } from "@/components/feedback/error-state";
import { PageHeader } from "@/components/layout/page-header";
import { ProjectDeleteDialog } from "@/components/projects/project-delete-dialog";
import {
  ProjectFormDialog,
  type ProjectFormMode,
} from "@/components/projects/project-form-dialog";
import { TransferOwnershipDialog } from "@/components/projects/transfer-ownership-dialog";
import { TaskWorkspaceDialogs } from "@/components/tasks/task-workspace-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useUrlParams } from "@/hooks/use-url-params";
import { useProject } from "@/hooks/use-projects";
import { useProjectMembers } from "@/hooks/use-members";
import { useTaskWorkspace } from "@/hooks/use-task-workspace";
import { projectKey } from "@/lib/domain";
import {
  canManageProject,
  canTransferProject,
  isProjectOwner,
} from "@/lib/permissions";
import { AccessDenied, NotFoundPage } from "@/pages/system/error-pages";
import { ProjectMembersPanel } from "./project-members-panel";
import { ProjectOverview } from "./project-overview";
import { ProjectTasksPanel } from "./project-tasks-panel";

type TabId = "overview" | "tasks" | "members";

export function ProjectDetailPage() {
  const { projectId } = useParams();
  const id = Number(projectId);
  if (!Number.isInteger(id) || id <= 0) return <NotFoundPage embedded />;
  return <ProjectDetail id={asProjectId(id)} />;
}

function DetailSkeleton() {
  return (
    <div aria-busy aria-label="Loading project" className="grid gap-6">
      <div className="grid gap-3">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-5 w-48" />
      </div>
      <Skeleton className="h-10 w-80" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

function ProjectDetail({ id }: { id: ProjectId }) {
  const project = useProject(id);
  usePageMeta(project.data?.name ?? "Project", [
    { label: "Projects", to: "/app/projects" },
    { label: project.data?.name ?? "…" },
  ]);

  if (project.data) return <ProjectDetailLoaded project={project.data} />;
  if (project.isPending) return <DetailSkeleton />;

  if (isApiError(project.error)) {
    if (project.error.status === 404) return <NotFoundPage embedded />;
    if (project.error.status === 403) return <AccessDenied />;
  }
  return (
    <ErrorState
      error={project.error}
      onRetry={() => void project.refetch()}
      retrying={project.isRefetching}
    />
  );
}

function ProjectDetailLoaded({ project }: { project: ProjectResponse }) {
  const { viewer } = useAuth();
  const navigate = useNavigate();
  const [params, write] = useUrlParams();
  const [form, setForm] = useState<ProjectFormMode | null>(null);
  const [deleting, setDeleting] = useState<ProjectResponse | null>(null);
  const [transferring, setTransferring] = useState<ProjectResponse | null>(
    null,
  );

  const canManage = viewer !== null && canManageProject(viewer, project);
  const canTransfer = viewer !== null && canTransferProject(viewer, project);
  const owned = viewer !== null && isProjectOwner(viewer, project);

  const workspaceProjects = useMemo(() => [project], [project]);
  const workspace = useTaskWorkspace(workspaceProjects);
  const members = useProjectMembers(project.id, canManage);

  const projectTasks = useMemo(
    () =>
      (workspace.tasks.data ?? []).filter((t) => t.projectId === project.id),
    [workspace.tasks.data, project.id],
  );

  const requested = params.get("tab");
  const tab: TabId =
    requested === "tasks" || (requested === "members" && canManage)
      ? requested
      : "overview";

  function setTab(next: string) {
    write((copy) => {
      if (next === "overview") copy.delete("tab");
      else copy.set("tab", next);
      // Task filters belong to the Tasks tab.
      if (next !== "tasks")
        for (const key of [
          "q",
          "status",
          "priority",
          "due",
          "project",
          "sort",
          "view",
        ])
          copy.delete(key);
    });
  }

  return (
    <div>
      <PageHeader
        title={project.name}
        meta={
          <>
            <ProjectStatusBadge status={project.status} />
            <span className="tabular font-mono text-xs text-subtle">
              {projectKey(project.id)}
            </span>
            {owned && <Badge tone="tone-primary">You own this</Badge>}
            {project.companyName && (
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="size-4" aria-hidden />
                {viewer?.isGlobalAdmin && project.companyId !== null ? (
                  <Link
                    to={`/app/admin/companies/${project.companyId}`}
                    className="rounded-sm underline-offset-4 hover:text-foreground hover:underline"
                  >
                    {project.companyName}
                  </Link>
                ) : (
                  project.companyName
                )}
              </span>
            )}
          </>
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link to={`/app/assistant?project=${project.id}`}>
                <span aria-hidden className="fill-assist grid size-5 place-items-center rounded-md">
                  <Sparkles className="size-3" />
                </span>{' '}
                Ask AI
                <span className="sr-only"> about this project</span>
              </Link>
            </Button>
            {canManage && (
              <>
                <Button
                  onClick={() =>
                    workspace.openCreate({ projectId: project.id })
                  }
                >
                  <Plus aria-hidden /> New task
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="Project actions"
                    >
                      <MoreHorizontal aria-hidden />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem
                      onSelect={() => setForm({ kind: "edit", project })}
                    >
                      <Pencil aria-hidden /> Edit project
                    </DropdownMenuItem>
                    {canTransfer && (
                      <DropdownMenuItem
                        onSelect={() => setTransferring(project)}
                      >
                        <ArrowRightLeft aria-hidden /> Transfer ownership…
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      destructive
                      onSelect={() => setDeleting(project)}
                    >
                      <Trash2 aria-hidden /> Delete project
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
          </>
        }
      />

      <Tabs value={tab} onValueChange={setTab} className="grid gap-6">
        <TabsList aria-label="Project sections">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="tasks">
            Tasks
            {workspace.tasks.isSuccess && (
              <span className="tabular ml-1.5 rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                {projectTasks.length}
              </span>
            )}
          </TabsTrigger>
          {canManage && <TabsTrigger value="members">Members</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview">
          {workspace.tasks.isError ? (
            <ErrorState
              error={workspace.tasks.error}
              onRetry={() => void workspace.tasks.refetch()}
            />
          ) : workspace.tasks.isPending ? (
            <DetailSkeleton />
          ) : (
            <ProjectOverview
              project={project}
              tasks={projectTasks}
              memberCount={members.data?.length}
              onOpenTask={workspace.actions.onOpen}
              onCreateTask={
                canManage
                  ? () => workspace.openCreate({ projectId: project.id })
                  : undefined
              }
            />
          )}
        </TabsContent>

        <TabsContent value="tasks">
          <ProjectTasksPanel
            project={project}
            canManage={canManage}
            workspace={workspace}
          />
        </TabsContent>

        {canManage && (
          <TabsContent value="members">
            <ProjectMembersPanel project={project} />
          </TabsContent>
        )}
      </Tabs>

      <TaskWorkspaceDialogs workspace={workspace} insideProject />
      <ProjectFormDialog mode={form} onClose={() => setForm(null)} />
      <TransferOwnershipDialog
        project={transferring}
        onOpenMembers={() => setTab("members")}
        onClose={(result) => {
          setTransferring(null);
          // A plain owner can't open the project once it is someone else's.
          if (result?.lostAccess) navigate("/app/projects", { replace: true });
        }}
      />
      <ProjectDeleteDialog
        project={deleting}
        taskCount={
          deleting && workspace.tasks.data ? projectTasks.length : undefined
        }
        onClose={(deleted) => {
          setDeleting(null);
          if (deleted) navigate("/app/projects", { replace: true });
        }}
      />
    </div>
  );
}
