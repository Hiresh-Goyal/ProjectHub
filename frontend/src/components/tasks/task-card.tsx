import type { ReactNode } from 'react';
import { Folder } from 'lucide-react';
import type { TaskResponse } from '@/api/types';
import { DueChip, PriorityBadge } from '@/components/domain/badges';
import { taskKey } from '@/lib/domain';
import { cn } from '@/lib/utils';

interface TaskCardProps {
  task: TaskResponse;
  /** Shown when the card appears outside its own project (My Tasks). */
  projectName?: string | undefined;
  onOpen?: (task: TaskResponse) => void;
  /** Rendered top-right. Must be interactive-safe: it sits above the card's click target. */
  actions?: ReactNode;
  pending?: boolean;
  /** The card is the placeholder left behind while its clone is being dragged. */
  ghost?: boolean;
  /** The card is the floating clone under the pointer. */
  floating?: boolean;
  className?: string;
}

/**
 * The visual card. It carries no drag logic: the board wraps it. The title is a real button whose
 * pseudo-element stretches over the card, so the whole card opens the task while the action
 * controls (raised with `relative z-10`) stay independently clickable.
 */
export function TaskCard({ task, projectName, onOpen, actions, pending, ghost, floating, className }: TaskCardProps) {
  const done = task.status === 'COMPLETED';
  return (
    <article
      aria-busy={pending || undefined}
      data-ghost={ghost || undefined}
      className={cn(
        'group relative grid gap-2.5 rounded-lg border bg-card p-3 transition-[border-color,box-shadow,opacity]',
        onOpen && 'hover:border-border-strong',
        pending && 'opacity-80',
        ghost && 'border-dashed bg-muted/60 opacity-50 shadow-none [&>*]:invisible',
        floating && 'cursor-grabbing border-primary/50 shadow-pop ring-2 ring-primary/30',
        className,
      )}
    >
      <div className="flex items-start gap-1.5">
        <h4 className="min-w-0 flex-1 text-sm font-medium leading-snug">
          {onOpen ? (
            <button
              type="button"
              onClick={() => onOpen(task)}
              className={cn(
                'text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring',
                done && 'text-muted-foreground line-through decoration-subtle/60',
              )}
            >
              {task.title}
            </button>
          ) : (
            <span className={cn(done && 'text-muted-foreground line-through decoration-subtle/60')}>{task.title}</span>
          )}
        </h4>
        {actions && <div className="relative z-10 -mr-1 -mt-1 flex shrink-0 items-center">{actions}</div>}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="tabular font-mono text-[11px] font-medium text-subtle">{taskKey(task.id)}</span>
        <PriorityBadge priority={task.priority} compact />
        <DueChip dueDate={task.dueDate} status={task.status} />
      </div>

      {projectName && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Folder className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{projectName}</span>
        </p>
      )}
    </article>
  );
}
