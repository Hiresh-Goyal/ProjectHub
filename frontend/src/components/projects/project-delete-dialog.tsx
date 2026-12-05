import { toast } from 'sonner';
import { errorMessage } from '@/api/errors';
import type { ProjectResponse } from '@/api/types';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { useDeleteProject } from '@/hooks/use-projects';
import { plural } from '@/lib/utils';

interface ProjectDeleteDialogProps {
  project: ProjectResponse | null;
  /** Known only when the task list has loaded. */
  taskCount: number | undefined;
  onClose: (deleted: boolean) => void;
}

export function ProjectDeleteDialog({ project, taskCount, onClose }: ProjectDeleteDialogProps) {
  const remove = useDeleteProject();

  async function confirm() {
    if (!project) return;
    try {
      await remove.mutateAsync(project.id);
      toast.success(`“${project.name}” was deleted`);
      onClose(true);
    } catch (error) {
      toast.error(errorMessage(error));
      onClose(false);
    }
  }

  return (
    <ConfirmDialog
      open={project !== null}
      onOpenChange={(open) => !open && onClose(false)}
      title="Delete this project?"
      description={
        <div className="grid gap-2">
          <p>
            <span className="font-medium text-foreground">{project?.name}</span> will be deleted permanently.
          </p>
          <p>
            That also removes {taskCount === undefined ? 'all of its tasks' : taskCount === 0 ? 'its (empty) task list' : `its ${plural(taskCount, 'task')}`},
            every task assignment and the member list. This can’t be undone.
          </p>
        </div>
      }
      confirmLabel="Delete project"
      destructive
      loading={remove.isPending}
      onConfirm={confirm}
    />
  );
}
