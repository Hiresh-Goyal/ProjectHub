import { useCallback, useMemo, useState } from 'react';
import type { ProjectId, ProjectResponse, TaskId, TaskResponse, TaskStatus } from '@/api/types';
import { useAuth } from '@/auth/auth-provider';
import type { TaskActions } from '@/components/tasks/kanban-board';
import type { TaskFormMode } from '@/components/tasks/task-form-dialog';
import type { TaskPrefill } from '@/lib/ai-proposals';
import { canChangeTaskStatus, canManageProject } from '@/lib/permissions';
import { useMyAssignedTasks } from './use-members';
import { usePendingStatusTaskIds, useTasks, useUpdateTaskStatus } from './use-tasks';

/**
 * Everything the Project and My Tasks screens share about working with tasks: which dialog is open,
 * who may edit what, who may change a task's status, and the optimistic status change used by
 * drag-and-drop and the menus.
 */
export function useTaskWorkspace(projects: ProjectResponse[]) {
  const { viewer } = useAuth();
  const tasks = useTasks();
  const assigned = useMyAssignedTasks();
  const statusMutation = useUpdateTaskStatus();
  const pendingIds = usePendingStatusTaskIds();

  const [openId, setOpenId] = useState<TaskId | null>(null);
  const [form, setForm] = useState<TaskFormMode | null>(null);
  const [deleting, setDeleting] = useState<TaskResponse | null>(null);

  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const projectNames = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects]);

  const canEditTask = useCallback(
    (task: TaskResponse) => {
      const project = projectById.get(task.projectId);
      return viewer !== null && project !== undefined && canManageProject(viewer, project);
    },
    [projectById, viewer],
  );

  const manageableProjects = useMemo(
    () => (viewer ? projects.filter((p) => canManageProject(viewer, p)) : []),
    [projects, viewer],
  );

  // Status is a separate permission from editing: project members can change it for the tasks they are assigned to.
  const assignedIds = useMemo(() => new Set((assigned.data ?? []).map((assignment) => assignment.taskId)), [assigned.data]);
  const canMoveTask = useCallback(
    (task: TaskResponse) => viewer !== null && canChangeTaskStatus(viewer, projectById.get(task.projectId), assignedIds.has(task.id)),
    [assignedIds, projectById, viewer],
  );

  const move = useCallback(
    (task: TaskResponse, status: TaskStatus) => {
      if (task.status === status || !canMoveTask(task)) return;
      // Failures roll back and toast from inside the mutation hook.
      statusMutation.mutate({ id: task.id, status });
    },
    [canMoveTask, statusMutation],
  );

  const actions: TaskActions = useMemo(
    () => ({
      onOpen: (task) => setOpenId(task.id),
      onMove: move,
      canMove: canMoveTask,
      onEdit: (task) => setForm({ kind: 'edit', task }),
      onDelete: (task) => setDeleting(task),
    }),
    [move, canMoveTask],
  );

  const openTask = openId !== null ? (tasks.data?.find((t) => t.id === openId) ?? null) : null;

  const openCreate = useCallback(
    (options?: { projectId?: ProjectId | undefined; status?: TaskStatus | undefined; prefill?: TaskPrefill | undefined }) =>
      setForm({ kind: 'create', projectId: options?.projectId, status: options?.status, prefill: options?.prefill }),
    [],
  );

  return {
    tasks,
    pendingIds,
    projectById,
    projectNames,
    canEditTask,
    canMoveTask,
    manageableProjects,
    actions,
    openCreate,
    // Dialog state, consumed by <TaskWorkspaceDialogs />.
    dialogs: {
      openTask,
      form,
      deleting,
      closeDetail: () => setOpenId(null),
      closeForm: () => setForm(null),
      closeDelete: () => setDeleting(null),
      editFromDetail: (task: TaskResponse) => {
        setOpenId(null);
        setForm({ kind: 'edit', task });
      },
      deleteFromDetail: (task: TaskResponse) => {
        setOpenId(null);
        setDeleting(task);
      },
      changeStatus: move,
    },
  };
}

export type TaskWorkspace = ReturnType<typeof useTaskWorkspace>;
