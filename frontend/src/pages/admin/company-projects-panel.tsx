import { useMemo } from 'react';
import { FolderKanban } from 'lucide-react';
import type { ProjectResponse, TaskResponse, UserId } from '@/api/types';
import { useAuth } from '@/auth/auth-provider';
import { EmptyState } from '@/components/feedback/empty-state';
import { ProjectCard } from '@/components/projects/project-card';
import type { CompanyView } from '@/lib/companies';
import { canManageProject, isProjectOwner } from '@/lib/permissions';
import { progressByProject } from '@/lib/stats';
import { plural } from '@/lib/utils';

interface CompanyProjectsPanelProps {
  company: CompanyView;
  /** Undefined until the task list has loaded, so progress bars don't claim "no tasks" too early. */
  tasks: TaskResponse[] | undefined;
  onEdit: (project: ProjectResponse) => void;
  onDelete: (project: ProjectResponse) => void;
}

/** Every project in the company, each opening the normal project page. */
export function CompanyProjectsPanel({ company, tasks, onEdit, onDelete }: CompanyProjectsPanelProps) {
  const { viewer } = useAuth();
  const progress = useMemo(() => (tasks ? progressByProject(tasks) : undefined), [tasks]);
  const ownerNames = useMemo(() => new Map<UserId, string>(company.people.map((p) => [p.id, p.name])), [company.people]);

  if (company.projects.length === 0) {
    return (
      <div className="rounded-xl border border-dashed">
        <EmptyState
          icon={<FolderKanban />}
          title="No projects yet"
          description="Projects appear here once someone in this company creates one."
        />
      </div>
    );
  }

  return (
    <section aria-labelledby="company-projects-heading" className="grid gap-4">
      <h2 id="company-projects-heading" className="font-display text-lg font-semibold">
        {plural(company.projects.length, 'project')}
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" role="list">
        {company.projects.map((project) => (
          <li key={project.id}>
            <ProjectCard
              project={project}
              progress={progress?.get(project.id)}
              progressReady={tasks !== undefined}
              owned={viewer !== null && isProjectOwner(viewer, project)}
              ownerName={project.ownerId !== null ? ownerNames.get(project.ownerId) : undefined}
              canManage={viewer !== null && canManageProject(viewer, project)}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
