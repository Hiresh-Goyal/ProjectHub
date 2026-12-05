import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { companyApi, usersApi } from '@/api/endpoints';
import { isApiError } from '@/api/errors';
import type { UserId, UserResponse } from '@/api/types';
import { useAuth } from '@/auth/auth-provider';
import { qk } from './keys';

/** GET /companies/me. The caller must belong to a company, otherwise the backend answers 404. */
export function useCompany() {
  const { user } = useAuth();
  return useQuery({
    queryKey: qk.company,
    queryFn: () => companyApi.me(),
    enabled: user?.companyId != null,
  });
}

/**
 * GET /users is filtered by role on the server: global admins see everyone; company admins and
 * project owners see everyone in their company (people without a company are not listed); any
 * other user gets 403. A 403 here is an expected "not allowed", so it resolves to `null` rather
 * than an error.
 */
export function useUserDirectory(enabled = true) {
  return useQuery<UserResponse[] | null>({
    queryKey: qk.users,
    enabled,
    queryFn: async () => {
      try {
        return await usersApi.list();
      } catch (error) {
        if (isApiError(error) && error.status === 403) return null;
        throw error;
      }
    },
  });
}

/**
 * GET /admin/getGlobalAdmins. Resolves to `null` when the server can't or won't answer in a way that
 * should be read as "no list": 403 (not an administrator) and 404/405 (an older backend without the
 * route). Any other failure is a real error the caller can retry.
 */
export function useGlobalAdmins(enabled = true) {
  return useQuery<UserResponse[] | null>({
    queryKey: qk.globalAdmins,
    enabled,
    queryFn: async () => {
      try {
        return await usersApi.globalAdmins();
      } catch (error) {
        if (isApiError(error) && (error.status === 403 || error.status === 404 || error.status === 405)) return null;
        throw error;
      }
    },
  });
}

/**
 * Creating or joining changes the caller's company and role. The screens call `refreshUser()`
 * themselves afterwards, so the onboarding page can show the one-time invitation code first.
 */
export function useCreateCompany() {
  return useMutation({ mutationFn: (companyName: string) => companyApi.create({ companyName }) });
}

export function useJoinCompany() {
  return useMutation({ mutationFn: (invitationCode: string) => companyApi.join(invitationCode.trim()) });
}

export function useRotateInvitationCode() {
  return useMutation({ mutationFn: () => companyApi.rotateInvitationCode() });
}

export function useTransferOwnership() {
  const { refreshUser } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: UserId) => companyApi.transferOwnership(userId),
    onSuccess: async () => {
      // The caller becomes COMPANY_MEMBER: refresh the profile, company owner name and user list.
      await refreshUser();
      void qc.invalidateQueries({ queryKey: qk.company });
      void qc.invalidateQueries({ queryKey: qk.users });
    },
  });
}

/**
 * DELETE /companies/me/members/{userId}. The backend clears the person's company and role and
 * deletes their project memberships and task assignments, so the people list, member lists and
 * assignment lists are all stale afterwards. It answers 409 while the person still owns projects.
 */
export function useRemoveCompanyMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: UserId) => companyApi.removeMember(userId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.users });
      void qc.invalidateQueries({ queryKey: qk.allProjectMembers });
      void qc.invalidateQueries({ queryKey: qk.allTaskAssignees });
      void qc.invalidateQueries({ queryKey: qk.assignedTasks });
    },
  });
}

/**
 * Cached lists that only make sense inside one company. The admin list is the person's own and stays. The assistant's saved
 * conversations are gone from the server when someone leaves, so the cached copies must not outlive them.
 */
const COMPANY_SCOPED_ROOTS = new Set<string>([
  qk.conversations[0],
  qk.allConversationMessages[0],
  qk.projects[0],
  'project',
  qk.allProjectMembers[0],
  qk.tasks[0],
  qk.allTaskAssignees[0],
  qk.assignedTasks[0],
  qk.company[0],
  qk.users[0],
]);

/** Forget everything fetched on behalf of a company, so none of it flashes up if the person joins another one. */
export function dropCompanyData(qc: QueryClient) {
  qc.removeQueries({ predicate: (query) => COMPANY_SCOPED_ROOTS.has(String(query.queryKey[0])) });
}

/**
 * DELETE /companies/me/membership. The profile is refreshed straight away so the app sees "no
 * company" (and sends everyone but a global admin to onboarding) before any company list is asked
 * for again; only then are the cached company lists dropped.
 */
export function useLeaveCompany() {
  const { refreshUser } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await companyApi.leave();
      try {
        await refreshUser();
      } catch {
        // Leaving worked. If the profile can't be reloaded right now, the next reload shows the change.
      }
      dropCompanyData(qc);
    },
  });
}
