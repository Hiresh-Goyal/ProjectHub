import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import type { TaskResponse, TaskStatus } from '@/api/types';
import { TaskStatusGlyph } from '@/components/domain/glyphs';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TASK_STATUS_META, TASK_STATUS_ORDER, TASK_STATUS_TEXT } from '@/lib/domain';
import { cn } from '@/lib/utils';

interface TaskMenuProps {
  task: TaskResponse;
  /** Present only for people who may change the task's status. */
  onMove?: ((task: TaskResponse, status: TaskStatus) => void) | undefined;
  /** Present only for people who may edit or delete the task. */
  onEdit?: (task: TaskResponse) => void;
  onDelete?: (task: TaskResponse) => void;
  className?: string;
}

/**
 * The keyboard- and touch-friendly alternative to dragging: pick the destination status from a
 * menu. It uses the same persisted status change as the board's drag-and-drop. Each section appears
 * only for what the viewer may do, and with nothing to offer there is no menu at all.
 */
export function TaskMenu({ task, onMove, onEdit, onDelete, className }: TaskMenuProps) {
  if (!onMove && !onEdit && !onDelete) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Actions for ${task.title}`}
          className={cn('size-7 text-subtle data-[state=open]:bg-accent', className)}
        >
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {onMove && (
          <>
            <DropdownMenuLabel>Move to</DropdownMenuLabel>
            {TASK_STATUS_ORDER.map((status) => (
              <DropdownMenuItem key={status} disabled={status === task.status} onSelect={() => onMove(task, status)}>
                <TaskStatusGlyph status={status} className={TASK_STATUS_TEXT[status]} />
                {TASK_STATUS_META[status].label}
                {status === task.status && <span className="ml-auto text-xs text-subtle">Current</span>}
              </DropdownMenuItem>
            ))}
          </>
        )}
        {onMove && (onEdit || onDelete) && <DropdownMenuSeparator />}
        {onEdit && (
          <DropdownMenuItem onSelect={() => onEdit(task)}>
            <Pencil aria-hidden /> Edit task
          </DropdownMenuItem>
        )}
        {onDelete && (
          <DropdownMenuItem destructive onSelect={() => onDelete(task)}>
            <Trash2 aria-hidden /> Delete task
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
