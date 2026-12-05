import { useCallback } from 'react';
import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { tasksApi } from '@/api/endpoints';
import { errorMessage, isApiError } from '@/api/errors';
import type { ProjectId, TaskId, TaskRequest, TaskResponse, TaskStatus } from '@/api/types';
import { qk } from './keys';

function dedupeTasks(tasks: TaskResponse[]) {
  const seen = new Set<number>();
  return tasks.filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)));
}

export function useTasks() {
  return useQuery({
    queryKey: qk.tasks,
    queryFn: async () => dedupeTasks(await tasksApi.list()),
  });
}

/** Tasks of one project, derived from the shared task list (there is no per-project endpoint). */
export function useProjectTasks(projectId: ProjectId) {
  const select = useCallback((tasks: TaskResponse[]) => tasks.filter((t) => t.projectId === projectId), [projectId]);
  return useQuery({
    queryKey: qk.tasks,
    queryFn: async () => dedupeTasks(await tasksApi.list()),
    select,
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: TaskRequest) => tasksApi.create(body),
    onSuccess: (task) => {
      qc.setQueryData<TaskResponse[]>(qk.tasks, (old) => (old ? [...old.filter((t) => t.id !== task.id), task] : old));
      void qc.invalidateQueries({ queryKey: qk.tasks });
    },
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: TaskId; body: TaskRequest }) => tasksApi.update(id, body),
    onSuccess: (task) => {
      qc.setQueryData<TaskResponse[]>(qk.tasks, (old) => old?.map((t) => (t.id === task.id ? task : t)));
      void qc.invalidateQueries({ queryKey: qk.tasks });
    },
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: TaskId) => tasksApi.remove(id),
    onSuccess: (_void, id) => {
      qc.setQueryData<TaskResponse[]>(qk.tasks, (old) => old?.filter((t) => t.id !== id));
      qc.removeQueries({ queryKey: qk.taskAssignees(id) });
      void qc.invalidateQueries({ queryKey: qk.assignedTasks });
    },
  });
}

const STATUS_MUTATION_KEY = ['task-status'] as const;

export interface StatusChange {
  id: TaskId;
  status: TaskStatus;
}

/**
 * PATCH /tasks/{id}/status with an optimistic update. If the request fails, only that task is rolled back to the status it had
 * before, so concurrent edits to other tasks are not disturbed.
 */
export function useUpdateTaskStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: STATUS_MUTATION_KEY,
    mutationFn: ({ id, status }: StatusChange) => tasksApi.updateStatus(id, status),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: qk.tasks });
      const existing = qc.getQueryData<TaskResponse[]>(qk.tasks)?.find((t) => t.id === id);
      qc.setQueryData<TaskResponse[]>(qk.tasks, (old) => old?.map((t) => (t.id === id ? { ...t, status } : t)));
      return { previous: existing?.status, title: existing?.title };
    },
    onError: (error, { id, status }, context) => {
      toast.error(`Couldn’t move “${context?.title ?? 'the task'}”`, { description: `${errorMessage(error)} It was put back where it was.` });
      // A refusal usually means who is assigned to what has changed since this page loaded.
      if (isApiError(error) && error.status === 403) void qc.invalidateQueries({ queryKey: qk.assignedTasks });
      const previous = context?.previous;
      if (!previous) return;
      qc.setQueryData<TaskResponse[]>(qk.tasks, (old) =>
        // Only undo our own optimistic value; a newer change to the same task wins.
        old?.map((t) => (t.id === id && t.status === status ? { ...t, status: previous } : t)),
      );
    },
    onSuccess: (task) => {
      qc.setQueryData<TaskResponse[]>(qk.tasks, (old) => old?.map((t) => (t.id === task.id ? task : t)));
    },
    onSettled: () => {
      // While other status changes are still in flight, a refetch would overwrite their optimistic
      // values with stale server data. The last one to settle refreshes the list.
      if (qc.isMutating({ mutationKey: STATUS_MUTATION_KEY }) <= 1) void qc.invalidateQueries({ queryKey: qk.tasks });
    },
  });
}

/** IDs of tasks whose status change is still being saved. */
export function usePendingStatusTaskIds() {
  const pending = useMutationState({
    filters: { mutationKey: STATUS_MUTATION_KEY, status: 'pending' },
    select: (mutation) => (mutation.state.variables as StatusChange | undefined)?.id,
  });
  return new Set(pending.filter((id): id is TaskId => id !== undefined));
}
