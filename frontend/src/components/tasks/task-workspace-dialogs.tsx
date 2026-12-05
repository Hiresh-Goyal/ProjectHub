import type { TaskWorkspace } from '@/hooks/use-task-workspace';
import { TaskDeleteDialog } from './task-delete-dialog';
import { TaskDetailDialog } from './task-detail-dialog';
import { TaskFormDialog } from './task-form-dialog';

/** The three dialogs every task screen needs: details, create/edit, and delete confirmation. */
export function TaskWorkspaceDialogs({ workspace, insideProject = false }: { workspace: TaskWorkspace; insideProject?: boolean }) {
  const { dialogs, projectById, canEditTask, canMoveTask, manageableProjects, pendingIds } = workspace;
  const task = dialogs.openTask;

  return (
    <>
      <TaskDetailDialog
        task={task}
        project={task ? projectById.get(task.projectId) : undefined}
        canManage={task ? canEditTask(task) : false}
        canChangeStatus={task ? canMoveTask(task) : false}
        statusPending={task ? pendingIds.has(task.id) : false}
        showProjectLink={!insideProject}
        onClose={dialogs.closeDetail}
        onStatusChange={dialogs.changeStatus}
        onEdit={dialogs.editFromDetail}
        onDelete={dialogs.deleteFromDetail}
      />
      <TaskFormDialog mode={dialogs.form} onClose={dialogs.closeForm} projects={manageableProjects} />
      <TaskDeleteDialog task={dialogs.deleting} onClose={dialogs.closeDelete} />
    </>
  );
}
