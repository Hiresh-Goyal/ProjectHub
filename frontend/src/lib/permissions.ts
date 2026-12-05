import type { CompanyId, CompanyRole, ProjectResponse, UserId, UserResponse } from '@/api/types';

/**
 * UI-visibility rules that mirror the backend's service-layer checks
 * (ProjectService.isOwnerOrGlobalAdmin and friends). These only decide which actions to SHOW.
 * The backend stays authoritative and every request can still be rejected with 403.
 */
export interface Viewer {
  id: UserId;
  companyId: CompanyId | null;
  companyRole: CompanyRole | null;
  isGlobalAdmin: boolean;
}

export function toViewer(user: UserResponse, isGlobalAdmin: boolean): Viewer {
  return { id: user.id, companyId: user.companyId, companyRole: user.companyRole, isGlobalAdmin };
}

export function hasCompany(viewer: Viewer) {
  return viewer.companyId !== null && viewer.companyRole !== null;
}

export function isCompanyAdmin(viewer: Viewer) {
  return viewer.companyRole === 'COMPANY_ADMIN';
}

/** POST /projects needs a company. A global admin without one cannot create projects. */
export function canCreateProject(viewer: Viewer) {
  return hasCompany(viewer);
}

export function isProjectOwner(viewer: Viewer, project: Pick<ProjectResponse, 'ownerId'>) {
  return project.ownerId !== null && project.ownerId === viewer.id;
}

/**
 * Edit/delete a project, add or remove its members, create/edit/delete its tasks and assign
 * people: the project owner or admin of the same company, or a global admin.
 */
export function canManageProject(viewer: Viewer, project: Pick<ProjectResponse, 'ownerId' | 'companyId'>) {
  if (viewer.isGlobalAdmin) return true;
  if (viewer.companyId === null || project.companyId !== viewer.companyId) return false;
  return isProjectOwner(viewer, project) || isCompanyAdmin(viewer);
}

/**
 * May the viewer change this task's status? The backend (PATCH /tasks/{id}/status) allows the project owner, a company admin of
 * the same company and a global admin, which is `canManageProject`, and otherwise a project member who is assigned to the task.
 * Being a member is not enough, and neither is being assigned without being a member, but an assignment can only exist for a member.
 */
export function canChangeTaskStatus(
  viewer: Viewer,
  project: Pick<ProjectResponse, 'ownerId' | 'companyId'> | undefined,
  assignedToViewer: boolean,
): boolean {
  return assignedToViewer || (project !== undefined && canManageProject(viewer, project));
}

/** Rotating the invitation code and transferring ownership are company-admin-only. */
export function canAdministerCompany(viewer: Viewer) {
  return isCompanyAdmin(viewer) && viewer.companyId !== null;
}

/**
 * Taking someone out of their company (DELETE /companies/me/members/{id}): the admin of that
 * person's company, or a global admin. The backend never removes a company admin, a global admin
 * or the caller, so no button is offered for them. Whether the person still owns projects is
 * checked separately, because the answer is "show why not", not "hide the button".
 */
export function canRemoveCompanyMember(viewer: Viewer, person: Pick<UserResponse, 'id' | 'companyId' | 'companyRole'>, personIsGlobalAdmin = false) {
  if (person.companyId === null || person.id === viewer.id) return false;
  if (person.companyRole === 'COMPANY_ADMIN' || personIsGlobalAdmin) return false;
  if (viewer.isGlobalAdmin) return true;
  return isCompanyAdmin(viewer) && viewer.companyId === person.companyId;
}

/** Leaving your own company (DELETE /companies/me/membership). The company admin must hand the role over first. */
export function canLeaveCompany(viewer: Viewer) {
  return hasCompany(viewer) && !isCompanyAdmin(viewer);
}

/** Moving a project to a new owner (PUT /projects/{id}/owner): whoever can manage it, and it must belong to a company. */
export function canTransferProject(viewer: Viewer, project: Pick<ProjectResponse, 'ownerId' | 'companyId'>) {
  return project.companyId !== null && canManageProject(viewer, project);
}
