import { errorMessage, isApiError } from '@/api/errors';
import type { ProjectResponse, UserId } from '@/api/types';
import { PROJECT_STATUS_ORDER } from './domain';

/**
 * Helpers for taking people out of a company: who owns what (a person who owns projects can't be
 * removed or leave) and the plain-language wording for each reason the backend can refuse.
 */

/** The projects a person owns: active ones first, then by name. */
export function projectsOwnedBy(projects: readonly ProjectResponse[], userId: UserId): ProjectResponse[] {
  const rank = (p: ProjectResponse) => PROJECT_STATUS_ORDER.indexOf(p.status);
  return projects
    .filter((p) => p.ownerId === userId)
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

const refusedWith = (error: unknown, status: number, pattern: RegExp) => isApiError(error) && error.status === status && pattern.test(error.message);

/** Why `DELETE /companies/me/members/{id}` said no, in words a person can act on. */
export function removeMemberMessage(error: unknown, name: string): string {
  if (refusedWith(error, 409, /owns projects/i)) return `${name} still owns projects. Give those projects to someone else first, then remove them.`;
  if (refusedWith(error, 403, /other company admin/i)) return `${name} is a company admin, so they can’t be removed. The admin role has to be handed over first.`;
  if (refusedWith(error, 403, /global admin/i)) return `${name} is a global administrator, so they can’t be removed from a company.`;
  if (refusedWith(error, 403, /yourself/i)) return 'You’re the company admin, so you can’t remove yourself. Hand the admin role to someone else, then leave from Settings.';
  if (refusedWith(error, 403, /not part of your company/i)) return `${name} isn’t in your company.`;
  if (refusedWith(error, 403, /not owner of a company/i)) return 'Only the company admin can remove people.';
  if (refusedWith(error, 400, /does not belong to a company/i)) return `${name} isn’t in a company any more.`;
  if (isApiError(error) && error.status === 404) return `${name} could not be found. They may have been deleted.`;
  return errorMessage(error);
}

/** Why `DELETE /companies/me/membership` said no. */
export function leaveCompanyMessage(error: unknown): string {
  if (refusedWith(error, 403, /transfer ownership/i)) return 'You’re the company admin. Hand the admin role to a teammate on the Team page, then you can leave.';
  if (refusedWith(error, 409, /owns projects/i)) return 'You still own projects. Give them to someone else first, then leave.';
  if (refusedWith(error, 400, /does not belong to a company/i)) return 'You’re not in a company.';
  return errorMessage(error);
}
