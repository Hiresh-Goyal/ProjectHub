import { Link } from 'react-router';
import { Folder, Pencil, Trash2 } from 'lucide-react';
import type { ProjectResponse, TaskResponse, TaskStatus } from '@/api/types';
import { DueChip, PriorityBadge } from '@/components/domain/badges';
import { TaskStatusGlyph } from '@/components/domain/glyphs';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { TASK_STATUS_META, TASK_STATUS_ORDER, TASK_STATUS_TEXT, taskKey } from '@/lib/domain';
import { dueInfo } from '@/lib/format';
import { TaskAssignees } from './task-assignees';

interface TaskDetailDialogProps {
  /** `null` keeps the dialog closed. The task is read live from the cache by the caller. */
  task: TaskResponse | null;
  project: ProjectResponse | undefined;
  canManage: boolean;
  /** Whether the viewer may change the status. Everyone can read it. */
  canChangeStatus: boolean;
  statusPending: boolean;
  onClose: () => void;
  onStatusChange: (task: TaskResponse, status: TaskStatus) => void;
  onEdit: (task: TaskResponse) => void;
  onDelete: (task: TaskResponse) => void;
  /** Hide the project link when the dialog is already inside that project. */
  showProjectLink?: boolean;
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <dt className="text-xs font-semibold text-subtle">{label}</dt>
      <dd className="flex min-h-8 items-center text-sm">{children}</dd>
    </div>
  );
}

export function TaskDetailDialog({
  task,
  project,
  canManage,
  canChangeStatus,
  statusPending,
  onClose,
  onStatusChange,
  onEdit,
  onDelete,
  showProjectLink = true,
}: TaskDetailDialogProps) {
  return (
    <Dialog open={task !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="lg">
        {task && (
          <>
            <DialogHeader>
              <p className="flex items-center gap-2 text-xs font-medium text-subtle">
                <span className="tabular font-mono">{taskKey(task.id)}</span>
                {project && (
                  <>
                    <span aria-hidden>·</span>
                    {showProjectLink ? (
                      <Link
                        to={`/app/projects/${project.id}`}
                        onClick={onClose}
                        className="inline-flex min-w-0 items-center gap-1 rounded-sm hover:text-foreground hover:underline"
                      >
                        <Folder className="size-3.5 shrink-0" aria-hidden />
                        <span className="truncate">{project.name}</span>
                      </Link>
                    ) : (
                      <span className="truncate">{project.name}</span>
                    )}
                  </>
                )}
              </p>
              <DialogTitle className="text-xl">{task.title}</DialogTitle>
              <DialogDescription className="sr-only">
                Details, status and assignees for this task. Due {dueInfo(task.dueDate, task.status).long}.
              </DialogDescription>
            </DialogHeader>

            <DialogBody className="grid gap-6">
              <div className="grid gap-2.5">
                <dl className="grid gap-4 sm:grid-cols-3">
                  <Fact label="Status">
                    {canChangeStatus ? (
                      <Select value={task.status} onValueChange={(value) => onStatusChange(task, value as TaskStatus)} disabled={statusPending}>
                        <SelectTrigger aria-label="Task status" className="h-8 w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TASK_STATUS_ORDER.map((status) => (
                            <SelectItem key={status} value={status}>
                              <TaskStatusGlyph status={status} className={TASK_STATUS_TEXT[status]} />
                              {TASK_STATUS_META[status].label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="inline-flex items-center gap-2 font-medium">
                        <TaskStatusGlyph status={task.status} className={TASK_STATUS_TEXT[task.status]} />
                        {TASK_STATUS_META[task.status].label}
                      </span>
                    )}
                  </Fact>
                  <Fact label="Priority">
                    <PriorityBadge priority={task.priority} />
                  </Fact>
                  <Fact label="Due">
                    <DueChip dueDate={task.dueDate} status={task.status} hideEmpty={false} />
                  </Fact>
                </dl>
                {!canChangeStatus && <p className="text-xs text-subtle">Only people assigned to this task, and the project’s managers, can change its status.</p>}
              </div>

              <section aria-labelledby={`description-${task.id}`} className="grid gap-2">
                <h3 id={`description-${task.id}`} className="text-sm font-semibold">
                  Description
                </h3>
                {task.description ? (
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">{task.description}</p>
                ) : (
                  <p className="text-sm text-subtle">No description.</p>
                )}
              </section>

              <Separator />

              <TaskAssignees task={task} canManage={canManage} />
            </DialogBody>

            {canManage && (
              <DialogFooter className="sm:justify-between">
                <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => onDelete(task)}>
                  <Trash2 aria-hidden /> Delete
                </Button>
                <Button variant="outline" onClick={() => onEdit(task)}>
                  <Pencil aria-hidden /> Edit task
                </Button>
              </DialogFooter>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
