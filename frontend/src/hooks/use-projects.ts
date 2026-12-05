import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { projectsApi } from '@/api/endpoints';
import type { ProjectId, ProjectRequest, ProjectResponse, UserId } from '@/api/types';
import { qk } from './keys';

/** Items can appear twice when a user both owns and belongs to projects. Keep one per ID. */
function dedupeById<T extends { id: number }>(items: T[]): T[] {
  const seen = new Set<number>();
  return items.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
}

export function useProjects(enabled = true) {
  return useQuery({
    queryKey: qk.projects,
    queryFn: async () => dedupeById(await projectsApi.list()),
    enabled,
  });
}

export function useProject(id: ProjectId) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: qk.project(id),
    queryFn: () => projectsApi.get(id),
    // Show the list's copy instantly, then confirm with the server.
    initialData: () => qc.getQueryData<ProjectResponse[]>(qk.projects)?.find((p) => p.id === id),
    initialDataUpdatedAt: () => qc.getQueryState(qk.projects)?.dataUpdatedAt,
    enabled: Number.isFinite(id),
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ProjectRequest) => projectsApi.create(body),
    onSuccess: (project) => {
      qc.setQueryData<ProjectResponse[]>(qk.projects, (old) => (old ? [...old.filter((p) => p.id !== project.id), project] : old));
      qc.setQueryData(qk.project(project.id), project);
      void qc.invalidateQueries({ queryKey: qk.projects });
    },
  });
}

export function useUpdateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: ProjectId; body: ProjectRequest }) => projectsApi.update(id, body),
    onSuccess: (project) => {
      qc.setQueryData<ProjectResponse[]>(qk.projects, (old) => old?.map((p) => (p.id === project.id ? project : p)));
      qc.setQueryData(qk.project(project.id), project);
      void qc.invalidateQueries({ queryKey: qk.projects });
    },
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: ProjectId) => projectsApi.remove(id),
    onSuccess: (_void, id) => {
      qc.setQueryData<ProjectResponse[]>(qk.projects, (old) => old?.filter((p) => p.id !== id));
      qc.removeQueries({ queryKey: qk.project(id) });
      qc.removeQueries({ queryKey: qk.projectMembers(id) });
      // The backend also deletes the project's tasks and their assignments.
      void qc.invalidateQueries({ queryKey: qk.tasks });
      void qc.invalidateQueries({ queryKey: qk.assignedTasks });
      void qc.invalidateQueries({ queryKey: qk.projects });
    },
  });
}

interface TransferOwnerVariables {
  id: ProjectId;
  /** A USER id. The backend deletes this person's membership row and task assignments on the project. */
  userId: UserId;
  /** False when the caller was only the owner: afterwards the backend no longer lets them see the project. */
  viewerKeepsAccess: boolean;
}

/**
 * PUT /projects/{id}/owner. The new owner's membership and its task assignments disappear, and a
 * caller who was only the owner loses access, so their copies of the project and its members are
 * dropped rather than refetched (a refetch would just answer 403).
 */
export function useTransferProjectOwner() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, userId }: TransferOwnerVariables) => projectsApi.transferOwner(id, userId),
    onSuccess: (_void, { id, viewerKeepsAccess }) => {
      if (viewerKeepsAccess) {
        void qc.invalidateQueries({ queryKey: qk.project(id) });
        void qc.invalidateQueries({ queryKey: qk.projectMembers(id) });
      } else {
        qc.removeQueries({ queryKey: qk.project(id) });
        qc.removeQueries({ queryKey: qk.projectMembers(id) });
      }
      void qc.invalidateQueries({ queryKey: qk.projects });
      void qc.invalidateQueries({ queryKey: qk.tasks });
      void qc.invalidateQueries({ queryKey: qk.allTaskAssignees });
      void qc.invalidateQueries({ queryKey: qk.assignedTasks });
    },
  });
}
