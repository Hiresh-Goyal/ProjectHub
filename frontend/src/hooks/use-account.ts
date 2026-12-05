import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi, usersApi } from '@/api/endpoints';
import type { UpdatePasswordRequest, UpdateUserRequest, UserId } from '@/api/types';
import { qk } from './keys';

/** PUT /users/{id}. The caller refreshes the session profile and, if the email changed, the credentials. */
export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: UserId; body: UpdateUserRequest }) => usersApi.update(id, body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: qk.users }),
  });
}

/** PATCH /users/{id}/password. A wrong current password comes back as 400 "Current password is incorrect". */
export function useUpdatePassword() {
  return useMutation({
    mutationFn: ({ id, body }: { id: UserId; body: UpdatePasswordRequest }) => usersApi.updatePassword(id, body),
  });
}

/** POST /admin/makeAdmin/{userId}. Global administrators only; answers 409 if the user already is one. */
export function useMakeAdmin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: UserId) => adminApi.makeAdmin(id),
    // 409 means they already were one; refresh either way so the list shows the truth.
    onSettled: () => void qc.invalidateQueries({ queryKey: qk.globalAdmins }),
  });
}

/** DELETE /users/{id}. The backend refuses (409) for company admins and users who still own projects. */
export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: UserId) => usersApi.remove(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.users });
      void qc.invalidateQueries({ queryKey: qk.globalAdmins });
      void qc.invalidateQueries({ queryKey: qk.projects });
      void qc.invalidateQueries({ queryKey: qk.tasks });
    },
  });
}
