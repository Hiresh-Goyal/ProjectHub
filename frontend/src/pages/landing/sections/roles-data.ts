/**
 * What each role can do, as the landing page tells it. These follow the backend's own checks: `ProjectService.isOwnerOrGlobalAdmin`
 * (project owner, or the admin of the project's company) for everything an owner can do, the status rule in `TaskService`
 * (a member only on a task assigned to them), `ProjectRecommendationService.resolveScope` (the assistant looks at a whole project
 * for owners and admins, and at the member's own tasks for everyone else) and the company routes that only the company admin may call.
 */
export type RoleId = 'member' | 'owner' | 'admin';

/** `own` is "yes, but only for what is theirs". */
export type Level = 'yes' | 'own' | 'no';

export interface RoleInfo {
  id: RoleId;
  /** The label on the switch. */
  short: string;
  name: string;
  summary: string;
}

export const ROLES: readonly RoleInfo[] = [
  { id: 'member', short: 'Member', name: 'Project member', summary: 'Works on the projects they have been added to.' },
  { id: 'owner', short: 'Owner', name: 'Project owner', summary: 'Runs the projects they created or were handed. On those projects they can do what a company admin can.' },
  { id: 'admin', short: 'Admin', name: 'Company admin', summary: 'Runs the company: every project, every person and the invitation code.' },
];

export interface Ability {
  id: string;
  action: string;
  level: Record<RoleId, Level>;
  /** A short line under the action, for the roles where it explains how far the permission goes. */
  note?: Partial<Record<RoleId, string>>;
}

export const ABILITIES: readonly Ability[] = [
  {
    id: 'see',
    action: 'See projects and their tasks',
    level: { member: 'yes', owner: 'yes', admin: 'yes' },
    note: {
      member: 'The projects they were added to.',
      owner: 'Their own projects and the ones they were added to.',
      admin: 'Every project in the company.',
    },
  },
  {
    id: 'create-project',
    action: 'Create a project',
    level: { member: 'yes', owner: 'yes', admin: 'yes' },
    note: { member: 'They become its owner.', owner: 'They become its owner.', admin: 'They become its owner.' },
  },
  {
    id: 'status',
    action: 'Change a task’s status',
    level: { member: 'own', owner: 'yes', admin: 'yes' },
    note: { member: 'Only on tasks assigned to them.' },
  },
  {
    id: 'assistant',
    action: 'Ask the assistant',
    level: { member: 'own', owner: 'yes', admin: 'yes' },
    note: {
      member: 'It works from the tasks assigned to them.',
      owner: 'It looks at every open task in the project.',
      admin: 'It looks at every open task in the project.',
    },
  },
  { id: 'edit-project', action: 'Edit or delete a project', level: { member: 'no', owner: 'yes', admin: 'yes' } },
  { id: 'edit-tasks', action: 'Create, edit and delete tasks', level: { member: 'no', owner: 'yes', admin: 'yes' } },
  { id: 'people', action: 'Add members and assign tasks', level: { member: 'no', owner: 'yes', admin: 'yes' } },
  { id: 'suggestions', action: 'Add the tasks the assistant suggests', level: { member: 'no', owner: 'yes', admin: 'yes' } },
  { id: 'hand-over', action: 'Hand a project to another owner', level: { member: 'no', owner: 'yes', admin: 'yes' } },
  { id: 'remove', action: 'Remove people from the company', level: { member: 'no', owner: 'no', admin: 'yes' } },
  { id: 'code', action: 'Rotate the invitation code', level: { member: 'no', owner: 'no', admin: 'yes' } },
  { id: 'admin-role', action: 'Hand the admin role to someone else', level: { member: 'no', owner: 'no', admin: 'yes' } },
];

const RANK: Record<Level, number> = { no: 0, own: 1, yes: 2 };

/** What the role can do first (everything, then the limited ones), then what it cannot. Each group keeps the order above. */
export function abilitiesFor(role: RoleId): Ability[] {
  return ABILITIES.map((ability, index) => ({ ability, index }))
    .sort((a, b) => RANK[b.ability.level[role]] - RANK[a.ability.level[role]] || a.index - b.index)
    .map(({ ability }) => ability);
}

export function countAllowed(role: RoleId): number {
  return ABILITIES.filter((ability) => ability.level[role] !== 'no').length;
}
