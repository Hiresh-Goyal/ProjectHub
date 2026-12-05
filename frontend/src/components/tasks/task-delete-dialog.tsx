import { toast } from 'sonner';
import type { TaskResponse } from '@/api/types';
import { errorMessage } from '@/api/errors';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { useDeleteTask } from '@/hooks/use-tasks';

interface TaskDeleteDialogProps {
  task: TaskResponse | null;
  onClose: (deleted: boolean) => void;
}

export function TaskDeleteDialog({ task, onClose }: TaskDeleteDialogProps) {
  const remove = useDeleteTask();

  async function confirm() {
    if (!task) return;
    try {
      await remove.mutateAsync(task.id);
      toast.success('Task deleted');
      onClose(true);
    } catch (error) {
      toast.error(errorMessage(error));
      onClose(false);
    }
  }

  return (
    <ConfirmDialog
      open={task !== null}
      onOpenChange={(open) => !open && onClose(false)}
      title="Delete this task?"
      description={
        <p>
          <span className="font-medium text-foreground">{task?.title}</span> and its assignments will be removed permanently. This can’t
          be undone.
        </p>
      }
      confirmLabel="Delete task"
      destructive
      loading={remove.isPending}
      onConfirm={confirm}
    />
  );
}
