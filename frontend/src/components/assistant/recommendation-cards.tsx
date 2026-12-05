import { ChevronRight, CircleOff } from 'lucide-react';
import type { ProjectId, TaskId, TaskResponse } from '@/api/types';
import { PriorityBadge, DueChip, TaskStatusBadge } from '@/components/domain/badges';
import type { RecommendationItem } from '@/lib/ai-types';
import { cn } from '@/lib/utils';

interface RecommendationCardsProps {
  items: readonly RecommendationItem[];
  /** The person's tasks as they are now. A card shows the live task, not the snapshot from when the answer was written. */
  taskById: ReadonlyMap<TaskId, TaskResponse>;
  /** The task list has loaded and is not refreshing, so a task missing from it really is missing. */
  tasksSettled: boolean;
  projectNames: ReadonlyMap<ProjectId, string>;
  onOpen: (task: TaskResponse) => void;
}

/** Existing tasks the assistant suggests working on, each with its reason. Opening one shows the real task. */
export function RecommendationCards({ items, taskById, tasksSettled, projectNames, onOpen }: RecommendationCardsProps) {
  if (items.length === 0) return null;
  return (
    <section role="group" aria-label="Recommended tasks" className="grid gap-2">
      <h3 className="text-xs font-semibold text-subtle">
        Recommended tasks <span className="tabular font-medium normal-case tracking-normal">· {items.length}</span>
      </h3>
      <ul className="grid gap-2">
        {items.map((item) => {
          const live = taskById.get(item.taskId);
          const shown = live ?? item.task;
          const missing = !live && tasksSettled;
          const projectName = projectNames.get(shown.projectId);
          return (
            <li key={item.taskId}>
              <button
                type="button"
                disabled={!live}
                onClick={() => live && onOpen(live)}
                className={cn(
                  'group grid w-full gap-2 rounded-xl border bg-card p-3.5 text-left transition-[border-color,background-color,box-shadow]',
                  live ? 'hover:border-border-strong hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring' : 'cursor-default opacity-80',
                )}
              >
                <span className="flex items-start gap-3">
                  <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">
                    {shown.title}
                    {live && <span className="sr-only">. Open task</span>}
                  </span>
                  {live && <ChevronRight className="mt-0.5 size-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5" aria-hidden />}
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <TaskStatusBadge status={shown.status} />
                  <PriorityBadge priority={shown.priority} />
                  <DueChip dueDate={shown.dueDate} status={shown.status} />
                  {projectName && <span className="truncate text-xs text-muted-foreground">in {projectName}</span>}
                </span>
                {item.reason && (
                  <span className="text-[13px] leading-relaxed text-muted-foreground">
                    <span className="font-semibold text-foreground">Why: </span>
                    {item.reason}
                  </span>
                )}
                {missing && (
                  <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <CircleOff className="size-3.5" aria-hidden /> This task is no longer in your list.
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
