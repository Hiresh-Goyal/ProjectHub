import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { projectsApi, tasksApi, usersApi } from '@/api/endpoints';
import type { ProjectId, ProjectMemberId, TaskAssignmentId, TaskId, UserId } from '@/api/types';
import { qk } from './keys';

/** Project owner, same-company admin or global admin only. Others receive 403. */
export function useProjectMembers(projectId: ProjectId, enabled: boolean) {
  return useQuery({
    queryKey: qk.projectMembers(projectId),
    queryFn: () => projectsApi.members(projectId),
    enabled,
  });
}

export function useAddProjectMember(projectId: ProjectId) {
  const qc = useQueryClient();
  return useMutation({
    /** `userId` is a USER id. Never pass a membership id here. */
    mutationFn: (userId: UserId) => projectsApi.addMember(projectId, userId),
    onSuccess: () => void qc.invalidateQueries({ queryKey: qk.projectMembers(projectId) }),
  });
}

export function useRemoveProjectMember(projectId: ProjectId) {
  const qc = useQueryClient();
  return useMutation({
    /** `userId` is a USER id. The backend also removes that member's task assignments. */
    mutationFn: (userId: UserId) => projectsApi.removeMember(projectId, userId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.projectMembers(projectId) });
      void qc.invalidateQueries({ queryKey: qk.allTaskAssignees });
      void qc.invalidateQueries({ queryKey: qk.assignedTasks });
    },
  });
}

export function useTaskAssignees(taskId: TaskId, enabled = true) {
  return useQuery({
    queryKey: qk.taskAssignees(taskId),
    queryFn: () => tasksApi.assignees(taskId),
    enabled,
    staleTime: 60_000,
  });
}

export function useAssignTask(taskId: TaskId) {
  const qc = useQueryClient();
  return useMutation({
    /** `projectMemberId` is the membership-row id (ProjectMemberResponse.id), never a user id. */
    mutationFn: (projectMemberId: ProjectMemberId) => tasksApi.assign(taskId, projectMemberId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.taskAssignees(taskId) });
      void qc.invalidateQueries({ queryKey: qk.assignedTasks });
    },
  });
}

export function useUnassignTask(taskId: TaskId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: TaskAssignmentId) => tasksApi.unassign(assignmentId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.taskAssignees(taskId) });
      void qc.invalidateQueries({ queryKey: qk.assignedTasks });
    },
  });
}

/** Assignment rows linked to the current user's project memberships. An empty list is valid. */
export function useMyAssignedTasks(enabled = true) {
  return useQuery({
    queryKey: qk.assignedTasks,
    queryFn: () => usersApi.myAssignedTasks(),
    enabled,
  });
}
