import { CalendarClock, CalendarDays, CalendarX2 } from 'lucide-react';
import type { ProjectStatus, TaskPriority, TaskStatus } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { Tooltip } from '@/components/ui/tooltip';
import { PRIORITY_META, PROJECT_STATUS_META, TASK_STATUS_META } from '@/lib/domain';
import { dueInfo } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PriorityGlyph, ProjectStatusGlyph, TaskStatusGlyph } from './glyphs';

export function ProjectStatusBadge({ status, className }: { status: ProjectStatus; className?: string }) {
  const meta = PROJECT_STATUS_META[status];
  return (
    <Badge tone={meta.tone} className={className}>
      <ProjectStatusGlyph status={status} />
      {meta.label}
    </Badge>
  );
}

export function TaskStatusBadge({ status, className }: { status: TaskStatus; className?: string }) {
  const meta = TASK_STATUS_META[status];
  return (
    <Badge tone={meta.tone} className={className}>
      <TaskStatusGlyph status={status} />
      {meta.label}
    </Badge>
  );
}

export function PriorityBadge({ priority, className, compact }: { priority: TaskPriority; className?: string; compact?: boolean }) {
  const meta = PRIORITY_META[priority];
  const badge = (
    <Badge tone={meta.tone} className={className}>
      <PriorityGlyph priority={priority} />
      <span className={cn(compact && 'sr-only')}>{meta.label}</span>
    </Badge>
  );
  return compact ? <Tooltip content={`${meta.label} priority`}>{badge}</Tooltip> : badge;
}

const DUE_STYLE = {
  overdue: { tone: 'tone-high', icon: CalendarX2 },
  today: { tone: 'tone-medium', icon: CalendarClock },
  soon: { tone: 'tone-primary', icon: CalendarClock },
  later: { tone: 'tone-neutral', icon: CalendarDays },
  done: { tone: 'tone-neutral', icon: CalendarDays },
  none: { tone: 'tone-neutral', icon: CalendarDays },
} as const;

interface DueChipProps {
  dueDate: string | null;
  status: TaskStatus;
  className?: string;
  /** Show nothing when the task has no due date. */
  hideEmpty?: boolean;
}

/** Due date with an overdue state computed from the real date. */
export function DueChip({ dueDate, status, className, hideEmpty = true }: DueChipProps) {
  const info = dueInfo(dueDate, status);
  if (info.kind === 'none' && hideEmpty) return null;
  const style = DUE_STYLE[info.kind];
  const Icon = style.icon;
  return (
    <Tooltip content={info.long}>
      <span
        className={cn(
          'inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-semibold [&_svg]:size-3.5',
          info.kind === 'none' || info.kind === 'later' || info.kind === 'done' ? 'bg-muted text-muted-foreground' : cn('tone', style.tone),
          className,
        )}
      >
        <Icon aria-hidden />
        {info.label}
        {info.kind === 'overdue' && <span className="sr-only"> (overdue)</span>}
      </span>
    </Tooltip>
  );
}
