import { useState, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import { DueChip, PriorityBadge, ProjectStatusBadge } from '@/components/domain/badges';
import { TaskStatusGlyph } from '@/components/domain/glyphs';
import { ProgressBar } from '@/components/domain/meters';
import { buttonVariants } from '@/components/ui/button';
import { PRIORITY_META, TASK_STATUS_META, TASK_STATUS_ORDER, TASK_STATUS_TEXT } from '@/lib/domain';
import { dueInfo, toDateOnly } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useTheme } from '@/theme/theme-provider';
import { useLiquidReveal } from '../use-liquid-reveal';
import { STAGE_PROJECT, STAGE_SUGGESTION, STAGE_TASKS, describeStage, type StageTask } from './stage-data';

function dueDate(offset: number | null) {
  if (offset === null) return null;
  const now = new Date();
  return toDateOnly(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
}

const COLUMN_VISIBILITY = {
  TODO: 'grid',
  IN_PROGRESS: 'hidden sm:grid',
  COMPLETED: 'hidden lg:grid',
} as const;

/** A plain, grey stand-in for a badge, used on the tasks the assistant would not point to. */
function QuietChip({ children }: { children: ReactNode }) {
  return <span className="inline-flex h-6 items-center rounded-md bg-muted px-2 text-xs font-semibold text-muted-foreground">{children}</span>;
}

/**
 * Both layers use this same markup, so every card lines up exactly. The lens layer restyles it: the tasks the assistant would
 * point to get a ring, a rank and its reason, and the rest turn grey instead of fading, so their text keeps its contrast.
 */
function TaskCard({ task, lens }: { task: StageTask; lens: boolean }) {
  const noted = lens && task.note !== undefined;
  const quiet = lens && task.note === undefined;
  const due = dueInfo(dueDate(task.dueIn), task.status);
  return (
    <li className={cn('relative grid gap-2.5 rounded-lg border bg-card p-3', noted && 'border-transparent ring-2 ring-assist')}>
      <div className="flex items-start gap-2.5">
        <TaskStatusGlyph status={task.status} className={cn('mt-px size-[18px] shrink-0', quiet ? 'text-muted-foreground' : TASK_STATUS_TEXT[task.status])} />
        <p
          className={cn(
            'text-sm font-medium leading-snug',
            (quiet || task.status === 'COMPLETED') && 'text-muted-foreground',
            task.status === 'COMPLETED' && 'line-through decoration-subtle/60',
          )}
        >
          {task.title}
        </p>
      </div>
      <div className="flex min-h-6 items-center gap-1.5 pl-[26px]">
        {noted ? (
          <p className="fill-assist max-w-full truncate rounded-md px-2 py-0.5 text-xs font-semibold">{task.note!.why}</p>
        ) : quiet ? (
          <>
            <QuietChip>{PRIORITY_META[task.priority].label}</QuietChip>
            {due.kind !== 'none' && <QuietChip>{due.label}</QuietChip>}
          </>
        ) : (
          <>
            <PriorityBadge priority={task.priority} />
            <DueChip dueDate={dueDate(task.dueIn)} status={task.status} />
          </>
        )}
      </div>
      {noted && (
        <span className="fill-assist absolute -right-2 -top-2 grid size-6 place-items-center rounded-full text-xs font-bold tabular">{task.note!.rank}</span>
      )}
    </li>
  );
}

/** The assistant's suggestion. The plain layer reserves its space without showing it, so both layers stay the same height. */
function SuggestedCard({ lens }: { lens: boolean }) {
  return (
    <li className={cn('grid gap-2.5 rounded-lg border border-dashed bg-card p-3', lens ? 'border-foreground/50' : 'invisible')}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="fill-assist rounded-md px-1.5 py-0.5 text-xs font-bold">Suggested</span>
        <p className="text-sm font-medium leading-snug">{STAGE_SUGGESTION.title}</p>
      </div>
      <div className="flex min-h-6 items-center gap-1.5">
        <PriorityBadge priority={STAGE_SUGGESTION.priority} />
        <DueChip dueDate={dueDate(STAGE_SUGGESTION.dueIn)} status="TODO" />
      </div>
      <p className="text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">Why:</span> {STAGE_SUGGESTION.why}
      </p>
      <div className="flex flex-wrap gap-2">
        <span className={buttonVariants({ size: 'sm' })}>Add to project</span>
        <span className={buttonVariants({ size: 'sm', variant: 'outline' })}>Review first</span>
      </div>
    </li>
  );
}

function Board({ lens }: { lens: boolean }) {
  const done = STAGE_TASKS.filter((task) => task.status === 'COMPLETED').length;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <p className="truncate font-display font-semibold">{STAGE_PROJECT}</p>
          <ProjectStatusBadge status="ACTIVE" />
        </div>
        {lens ? (
          <p className="fill-assist inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-xs font-bold">
            <Sparkles className="size-3.5" /> What the assistant sees
          </p>
        ) : (
          <div className="flex items-center gap-3">
            <p className="tabular text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{done}</span> of {STAGE_TASKS.length} done
            </p>
            <ProgressBar value={done / STAGE_TASKS.length} label="Sample project progress" className="w-28" />
          </div>
        )}
      </div>
      <div className="grid gap-3 bg-muted/40 p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-3">
        {TASK_STATUS_ORDER.map((status) => {
          const items = STAGE_TASKS.filter((task) => task.status === status);
          return (
            <section key={status} className={cn('content-start gap-2 rounded-xl bg-muted/60 p-2', COLUMN_VISIBILITY[status])}>
              <header className="flex items-center gap-2 px-1.5 pt-1">
                <TaskStatusGlyph status={status} className={TASK_STATUS_TEXT[status]} />
                <h3 className="font-display text-sm font-semibold">{TASK_STATUS_META[status].label}</h3>
                <span className="tabular rounded-md bg-card px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">{items.length}</span>
              </header>
              <ul className="grid content-start gap-2" role="list">
                {items.map((task) => (
                  <TaskCard key={task.id} task={task} lens={lens} />
                ))}
                {status === 'TODO' && <SuggestedCard lens={lens} />}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The hero's picture: a sample board, with the assistant's view of it laid on top and shown only where the cursor passes.
 * The lens is drawn in the opposite theme so it reads as a different way of looking at the same board.
 */
export function AssistStage() {
  const reduce = useReducedMotion() ?? false;
  const { resolvedTheme } = useTheme();
  const [pinned, setPinned] = useState(false);
  const { stageRef, lensRef } = useLiquidReveal({ pinned, animated: !reduce });

  return (
    <figure className="grid gap-4">
      <div ref={stageRef} className="relative isolate touch-pan-y select-none overflow-hidden rounded-2xl border bg-card shadow-pop">
        <div role="img" aria-label={describeStage()}>
          <Board lens={false} />
        </div>
        {/* A decorative copy of the board for sighted visitors, hidden from assistive technology. */}
        <div
          ref={lensRef}
          aria-hidden
          data-slot="assistant-lens"
          className={cn('pointer-events-none absolute inset-0 overflow-hidden bg-card text-foreground', resolvedTheme === 'dark' ? 'light' : 'dark')}
          style={{ maskImage: 'linear-gradient(transparent, transparent)', WebkitMaskImage: 'linear-gradient(transparent, transparent)' }}
        >
          <Board lens />
        </div>
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="text-sm text-subtle">Sample data. Move your cursor or a finger over the board to see what the assistant would point to.</p>
        <button
          type="button"
          aria-pressed={pinned}
          onClick={() => setPinned((on) => !on)}
          className={cn(
            'inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-sm font-semibold transition-colors',
            pinned ? 'fill-assist border-transparent' : 'bg-card text-foreground hover:bg-accent',
          )}
        >
          <Sparkles className="size-4" aria-hidden />
          Show assistant notes
        </button>
      </figcaption>
    </figure>
  );
}
