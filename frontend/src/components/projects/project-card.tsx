import { Link } from 'react-router';
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import type { ProjectResponse } from '@/api/types';
import { ProjectStatusBadge } from '@/components/domain/badges';
import { ProgressBar } from '@/components/domain/meters';
import { ProjectMonogram } from '@/components/domain/project-monogram';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { projectKey } from '@/lib/domain';
import type { ProjectProgress } from '@/lib/stats';
import { cn, plural } from '@/lib/utils';

export interface ProjectItemProps {
  project: ProjectResponse;
  /** Undefined while tasks are still loading or if they couldn't be loaded. */
  progress: ProjectProgress | undefined;
  progressReady: boolean;
  owned: boolean;
  /** Name of the owner, shown when the viewer isn't looking at their own projects (for example an admin). */
  ownerName?: string | null | undefined;
  canManage: boolean;
  onEdit: (project: ProjectResponse) => void;
  onDelete: (project: ProjectResponse) => void;
}

function ProjectMenu({ project, onEdit, onDelete }: Pick<ProjectItemProps, 'project' | 'onEdit' | 'onDelete'>) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${project.name}`} className="relative z-10 size-7 text-subtle data-[state=open]:bg-accent">
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => onEdit(project)}>
          <Pencil aria-hidden /> Edit project
        </DropdownMenuItem>
        <DropdownMenuItem destructive onSelect={() => onDelete(project)}>
          <Trash2 aria-hidden /> Delete project
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ProjectKeyLine({ id, ownerName }: { id: ProjectResponse['id']; ownerName: string | null | undefined }) {
  return (
    <p className="flex min-w-0 flex-wrap items-center gap-x-3 text-xs text-subtle">
      <span className="tabular font-mono">{projectKey(id)}</span>
      {ownerName && <span className="truncate">Owner: {ownerName}</span>}
    </p>
  );
}

function ProgressSummary({ progress, ready, className }: { progress: ProjectProgress | undefined; ready: boolean; className?: string }) {
  if (!ready) return <p className={cn('text-sm text-subtle', className)}>&nbsp;</p>;
  if (!progress || progress.total === 0) return <p className={cn('text-sm text-subtle', className)}>No tasks yet</p>;
  return (
    <p className={cn('text-sm text-muted-foreground', className)}>
      <span className="tabular font-semibold text-foreground">{progress.done}</span> of {plural(progress.total, 'task')} done
    </p>
  );
}

export function ProjectCard({ project, progress, progressReady, owned, ownerName, canManage, onEdit, onDelete }: ProjectItemProps) {
  const percent = progress && progress.ratio !== null ? Math.round(progress.ratio * 100) : null;
  return (
    <article className="group relative flex h-full flex-col gap-4 rounded-xl border bg-card p-4 transition-[border-color,translate] duration-200 hover:-translate-y-0.5 hover:border-primary/40">
      <div className="flex items-start gap-3">
        <ProjectMonogram name={project.name} status={project.status} />
        <div className="grid min-w-0 flex-1 gap-0.5">
          <h3 className="font-display text-lg font-semibold leading-snug tracking-tight">
            <Link
              to={`/app/projects/${project.id}`}
              className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {project.name}
            </Link>
          </h3>
          <ProjectKeyLine id={project.id} ownerName={ownerName} />
        </div>
        {canManage && <ProjectMenu project={project} onEdit={onEdit} onDelete={onDelete} />}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ProjectStatusBadge status={project.status} />
        {owned && <Badge tone="tone-primary">You own this</Badge>}
      </div>

      <div className="mt-auto grid gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <ProgressSummary progress={progress} ready={progressReady} />
          {percent !== null && <span className="tabular font-display text-sm font-semibold">{percent}%</span>}
        </div>
        <ProgressBar value={progress?.ratio ?? 0} label={`${project.name} progress`} tone={progress?.ratio === 1 ? 'active' : 'primary'} />
      </div>
    </article>
  );
}

export function ProjectRow({ project, progress, progressReady, owned, ownerName, canManage, onEdit, onDelete }: ProjectItemProps) {
  return (
    <li className="group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 px-4 py-3 transition-colors hover:bg-muted/40 md:grid-cols-[minmax(0,1fr)_9rem_12rem_2.25rem]">
      <div className="min-w-0 md:order-1">
        <p className="flex min-w-0 items-center gap-2">
          <Link
            to={`/app/projects/${project.id}`}
            className="truncate rounded-sm font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {project.name}
          </Link>
          {owned && (
            <Badge tone="tone-primary" className="hidden sm:inline-flex">
              You own this
            </Badge>
          )}
        </p>
        <ProjectKeyLine id={project.id} ownerName={ownerName} />
      </div>
      <div className="flex items-center gap-1 md:contents">
        <div className="md:order-2">
          <ProjectStatusBadge status={project.status} />
        </div>
        <div className="md:order-4">
          {canManage ? <ProjectMenu project={project} onEdit={onEdit} onDelete={onDelete} /> : <span className="block size-7" aria-hidden />}
        </div>
      </div>
      <div className="col-span-2 grid gap-1.5 md:order-3 md:col-span-1">
        <ProgressSummary progress={progress} ready={progressReady} className="text-xs" />
        <ProgressBar value={progress?.ratio ?? 0} label={`${project.name} progress`} tone={progress?.ratio === 1 ? 'active' : 'primary'} />
      </div>
    </li>
  );
}
