import { errorMessage, isApiError } from '@/api/errors';
import type { ProjectMemberResponse, ProjectResponse, UserId, UserResponse } from '@/api/types';
import { isCompanyAdmin, type Viewer } from './permissions';

/**
 * Moving a project to a new owner (`PUT /projects/{id}/owner`). The backend looks the new owner up
 * as the caller would, so what a caller may pick depends on their role:
 *  - a company admin or global admin can pick anyone in the project's company;
 *  - a plain project owner can only reach people who are members of a project they own, so the
 *    list here is the members of THIS project.
 */

export interface OwnerCandidate {
  id: UserId;
  name: string;
  email: string;
  /** Already on this project's member list. Becoming the owner replaces that membership. */
  isMember: boolean;
  isYou: boolean;
}

/** Company admins and global admins may hand a project to anyone in its company. */
export function canPickAnyCompanyUser(viewer: Viewer) {
  return viewer.isGlobalAdmin || isCompanyAdmin(viewer);
}

interface CandidateInput {
  project: Pick<ProjectResponse, 'ownerId' | 'companyId'>;
  viewer: Viewer;
  /** `GET /users`: `null` when the server said "not allowed", `undefined` while loading. */
  directory: readonly UserResponse[] | null | undefined;
  members: readonly ProjectMemberResponse[] | undefined;
}

/** Who the viewer may offer the project to, never including the current owner. Sorted by name. */
export function ownerCandidates({ project, viewer, directory, members }: CandidateInput): OwnerCandidate[] {
  const memberIds = new Set((members ?? []).map((m) => m.userId));
  const pool: { id: UserId; name: string; email: string }[] = canPickAnyCompanyUser(viewer)
    ? (directory ?? []).filter((u) => u.companyId !== null && u.companyId === project.companyId).map((u) => ({ id: u.id, name: u.name, email: u.email }))
    : (members ?? []).map((m) => ({ id: m.userId, name: m.userName, email: m.userEmail }));

  return pool
    .filter((person) => person.id !== project.ownerId)
    .map((person) => ({ ...person, isMember: memberIds.has(person.id), isYou: person.id === viewer.id }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

/** Search by name or email. An empty search keeps everyone. */
export function filterCandidates(candidates: readonly OwnerCandidate[], search: string): OwnerCandidate[] {
  const needle = search.trim().toLowerCase();
  return needle === '' ? [...candidates] : candidates.filter((c) => `${c.name} ${c.email}`.toLowerCase().includes(needle));
}

/**
 * After the move, does the viewer still manage the project? A company admin or global admin does,
 * and so does anyone who made themselves the owner. A plain owner who hands it away does not: the
 * backend neither keeps them as a member nor shows them the project.
 */
export function keepsAccessAfterTransfer(viewer: Viewer, project: Pick<ProjectResponse, 'companyId'>, newOwnerId: UserId) {
  if (newOwnerId === viewer.id || viewer.isGlobalAdmin) return true;
  return isCompanyAdmin(viewer) && viewer.companyId !== null && viewer.companyId === project.companyId;
}

const refusedWith = (error: unknown, status: number, pattern: RegExp) => isApiError(error) && error.status === status && pattern.test(error.message);

/**
 * Why `PUT /projects/{id}/owner` said no, in words a person can act on. `fromWholeCompany` is true
 * for admins, who pick from everyone in the company: for them "not allowed to access this user"
 * only happens when the person has just left it.
 */
export function transferOwnerMessage(error: unknown, name: string, fromWholeCompany: boolean): string {
  if (refusedWith(error, 400, /same as current owner/i)) return `${name} already owns this project.`;
  if (refusedWith(error, 403, /same company/i)) return `${name} isn’t in this project’s company, so they can’t take it over.`;
  if (refusedWith(error, 403, /new owner does not belong to a company/i)) return `${name} isn’t in a company, so they can’t take it over.`;
  if (refusedWith(error, 403, /not allowed to access this user/i)) {
    return fromWholeCompany
      ? `${name} is no longer in this company, so they can’t take it over.`
      : 'You can only hand a project to someone who is already a member of one of your projects. Add them as a member first.';
  }
  if (refusedWith(error, 403, /do not own this project/i)) return 'Only the project owner or the company admin can move a project.';
  if (refusedWith(error, 403, /current user does not belong/i)) return 'You need to be in this project’s company to move it.';
  if (isApiError(error) && error.status === 404) return 'That person or this project could not be found. Reload the page and try again.';
  return errorMessage(error);
}
