import { motion } from 'motion/react';
import type { ProjectId, TaskId, TaskResponse } from '@/api/types';
import { DueChip, PriorityBadge } from '@/components/domain/badges';
import { TaskStatusGlyph } from '@/components/domain/glyphs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TASK_STATUS_META, TASK_STATUS_ORDER, TASK_STATUS_TEXT, taskKey } from '@/lib/domain';
import { cn } from '@/lib/utils';
import type { TaskActions } from './kanban-board';
import { TaskMenu } from './task-menu';

interface TaskListProps extends TaskActions {
  tasks: TaskResponse[];
  pendingIds: ReadonlySet<TaskId>;
  projectNames?: ReadonlyMap<ProjectId, string> | undefined;
  canEdit?: ((task: TaskResponse) => boolean) | undefined;
}

/**
 * The status glyph doubles as a quick status switcher, as in most issue trackers. For a task the viewer can't change it
 * is just the glyph: same place, same look, nothing to open.
 */
function StatusSwitch({ task, onMove, movable, pending }: { task: TaskResponse; onMove: TaskActions['onMove']; movable: boolean; pending: boolean }) {
  if (!movable) {
    return (
      <span role="img" aria-label={`Status: ${TASK_STATUS_META[task.status].label}`} className={cn('grid size-8 place-items-center', TASK_STATUS_TEXT[task.status])}>
        <TaskStatusGlyph status={task.status} className="size-[18px]" />
      </span>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Status: ${TASK_STATUS_META[task.status].label}. Change status of ${task.title}`}
        className="grid size-8 place-items-center rounded-md outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent"
      >
        <motion.span
          key={task.status}
          initial={{ scale: 0.6, opacity: 0.4 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', duration: 0.3, bounce: 0.3 }}
          className={cn('grid place-items-center', TASK_STATUS_TEXT[task.status], pending && 'animate-pulse')}
        >
          <TaskStatusGlyph status={task.status} className="size-[18px]" />
        </motion.span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuLabel>Set status</DropdownMenuLabel>
        {TASK_STATUS_ORDER.map((status) => (
          <DropdownMenuItem key={status} disabled={status === task.status} onSelect={() => onMove(task, status)}>
            <TaskStatusGlyph status={status} className={TASK_STATUS_TEXT[status]} />
            {TASK_STATUS_META[status].label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TaskList({ tasks, pendingIds, projectNames, canEdit, canMove, onOpen, onMove, onEdit, onDelete }: TaskListProps) {
  const showProject = projectNames !== undefined;
  return (
    <div className="relative overflow-hidden rounded-xl border bg-card">
      <table className="w-full table-fixed border-collapse text-sm">
        <caption className="sr-only">Tasks</caption>
        <thead className="hidden border-b bg-muted/50 text-left text-xs font-semibold text-subtle md:table-header-group">
          <tr>
            <th scope="col" className="w-12 px-2 py-2.5">
              <span className="sr-only">Status</span>
            </th>
            <th scope="col" className="px-2 py-2.5">
              Task
            </th>
            {showProject && (
              <th scope="col" className="hidden w-48 px-2 py-2.5 lg:table-cell">
                Project
              </th>
            )}
            <th scope="col" className="w-28 px-2 py-2.5">
              Priority
            </th>
            <th scope="col" className="w-36 px-2 py-2.5">
              Due
            </th>
            <th scope="col" className="w-12 px-2 py-2.5">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {tasks.map((task) => {
            const editable = canEdit ? canEdit(task) : false;
            const movable = canMove ? canMove(task) : true;
            return (
              <tr key={task.id} className="group transition-colors hover:bg-muted/40" aria-busy={pendingIds.has(task.id) || undefined}>
                <td className="px-2 py-2 align-middle">
                  <StatusSwitch task={task} onMove={onMove} movable={movable} pending={pendingIds.has(task.id)} />
                </td>
                <td className="min-w-0 px-2 py-2 align-middle">
                  <button
                    type="button"
                    onClick={() => onOpen(task)}
                    className={cn(
                      'block max-w-full truncate rounded-sm text-left font-medium outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring',
                      task.status === 'COMPLETED' && 'text-muted-foreground line-through decoration-subtle/60',
                    )}
                  >
                    {task.title}
                  </button>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-subtle">
                    <span className="tabular font-mono">{taskKey(task.id)}</span>
                    {showProject && <span className="truncate lg:hidden">{projectNames?.get(task.projectId)}</span>}
                    <span className="md:hidden">
                      <PriorityBadge priority={task.priority} compact />
                    </span>
                    <span className="md:hidden">
                      <DueChip dueDate={task.dueDate} status={task.status} />
                    </span>
                  </div>
                </td>
                {showProject && (
                  <td className="hidden truncate px-2 py-2 align-middle text-muted-foreground lg:table-cell">
                    {projectNames?.get(task.projectId) ?? '—'}
                  </td>
                )}
                <td className="hidden px-2 py-2 align-middle md:table-cell">
                  <PriorityBadge priority={task.priority} />
                </td>
                <td className="hidden px-2 py-2 align-middle md:table-cell">
                  <DueChip dueDate={task.dueDate} status={task.status} hideEmpty={false} />
                </td>
                <td className="px-2 py-2 text-right align-middle">
                  <TaskMenu
                    task={task}
                    onMove={movable ? onMove : undefined}
                    onEdit={editable ? onEdit : undefined}
                    onDelete={editable ? onDelete : undefined}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
