import type { CompanyId, ProjectResponse, TaskResponse, UserId, UserResponse } from '@/api/types';
import { PROJECT_STATUS_ORDER } from './domain';
import { taskStats, type TaskStats } from './stats';

/**
 * The backend has no "list companies" or "get company by id" endpoint for administrators. What a
 * global admin does get is every user, every project and every task, and each of those says which
 * company it belongs to. A company is therefore assembled here from those three lists, so the
 * numbers on its page are always the same ones the rest of the app shows.
 */

export interface CompanyView {
  id: CompanyId;
  name: string;
  /** Everyone whose `companyId` is this company: the company admin first, then by name. */
  people: UserResponse[];
  /** The company admin, if the server reports one. */
  admin: UserResponse | null;
  /** The company's projects: active first, then planning, on hold, completed; by name inside a status. */
  projects: ProjectResponse[];
  /** Tasks that belong to the company's projects. */
  tasks: TaskResponse[];
}

export interface CompanySummary {
  id: CompanyId;
  name: string;
  people: number;
  admin: UserResponse | null;
  projects: number;
  tasks: TaskStats;
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
const statusRank = (p: ProjectResponse) => PROJECT_STATUS_ORDER.indexOf(p.status);

export function buildCompanies(users: UserResponse[], projects: ProjectResponse[], tasks: TaskResponse[]): CompanyView[] {
  const companies = new Map<CompanyId, { name: string | null; people: UserResponse[]; projects: ProjectResponse[]; tasks: TaskResponse[] }>();
  const entry = (id: CompanyId) => {
    let found = companies.get(id);
    if (!found) {
      found = { name: null, people: [], projects: [], tasks: [] };
      companies.set(id, found);
    }
    return found;
  };

  for (const user of users) {
    if (user.companyId === null) continue;
    const company = entry(user.companyId);
    company.name ??= user.companyName;
    company.people.push(user);
  }

  const projectCompany = new Map<number, CompanyId>();
  for (const project of projects) {
    if (project.companyId === null) continue;
    const company = entry(project.companyId);
    company.name ??= project.companyName;
    company.projects.push(project);
    projectCompany.set(project.id, project.companyId);
  }

  for (const task of tasks) {
    const companyId = projectCompany.get(task.projectId);
    if (companyId !== undefined) entry(companyId).tasks.push(task);
  }

  return [...companies]
    .map(([id, company]): CompanyView => {
      const people = [...company.people].sort(
        (a, b) => Number(b.companyRole === 'COMPANY_ADMIN') - Number(a.companyRole === 'COMPANY_ADMIN') || byName(a, b),
      );
      return {
        id,
        name: company.name ?? `Company ${id}`,
        people,
        admin: people.find((u) => u.companyRole === 'COMPANY_ADMIN') ?? null,
        projects: [...company.projects].sort((a, b) => statusRank(a) - statusRank(b) || byName(a, b)),
        tasks: company.tasks,
      };
    })
    .sort(byName);
}

export function findCompany(companies: CompanyView[], id: CompanyId): CompanyView | null {
  return companies.find((c) => c.id === id) ?? null;
}

export function summarizeCompany(company: CompanyView, now?: Date): CompanySummary {
  return {
    id: company.id,
    name: company.name,
    people: company.people.length,
    admin: company.admin,
    projects: company.projects.length,
    tasks: taskStats(company.tasks, now),
  };
}

/** How many projects each person owns, counted within the given projects. */
export function ownedProjectCounts(projects: readonly ProjectResponse[]): ReadonlyMap<UserId, number> {
  const counts = new Map<UserId, number>();
  for (const project of projects) {
    if (project.ownerId !== null) counts.set(project.ownerId, (counts.get(project.ownerId) ?? 0) + 1);
  }
  return counts;
}
