import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import type { ProjectResponse } from '@/api/types';
import { ProjectStatusBadge } from '@/components/domain/badges';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { projectKey } from '@/lib/domain';

interface OwnedProjectsDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: ReactNode;
  projects: readonly ProjectResponse[];
}

/**
 * Shown instead of a confirmation when someone can't leave or be removed because they still own
 * projects. It names each project and links to it, because "give them to someone first" is only
 * useful if the next step is one click away.
 */
export function OwnedProjectsDialog({ open, onClose, title, description, projects }: OwnedProjectsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4">
          <ul className="grid gap-1.5" role="list" aria-label="Projects to hand over">
            {projects.map((project) => (
              <li key={project.id}>
                <Link
                  to={`/app/projects/${project.id}`}
                  onClick={onClose}
                  className="group flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5 transition-colors hover:bg-accent/60"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{project.name}</span>
                    <span className="tabular block font-mono text-xs text-subtle">{projectKey(project.id)}</span>
                  </span>
                  <ProjectStatusBadge status={project.status} />
                  <ArrowUpRight className="size-4 shrink-0 text-subtle transition-colors group-hover:text-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            Open a project, choose <span className="font-medium text-foreground">Project actions</span>, then{' '}
            <span className="font-medium text-foreground">Transfer ownership</span>.
          </p>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
