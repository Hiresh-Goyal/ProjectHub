import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { CircleAlert, CircleCheck, FolderKanban, ListPlus, Sparkles } from 'lucide-react';
import type { ProjectResponse, TaskResponse } from '@/api/types';
import { DueChip, PriorityBadge, ProjectStatusBadge } from '@/components/domain/badges';
import { TaskStatusGlyph } from '@/components/domain/glyphs';
import { ProgressBar } from '@/components/domain/meters';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { Button } from '@/components/ui/button';
import { boardTaskDomId, type ProposalActions } from '@/hooks/use-proposal-actions';
import { projectPhrase } from '@/lib/ai-context';
import { arrangeBoard, type BoardEntry, type Lens, type LensPick } from '@/lib/ai-lens';
import type { ProposalItem } from '@/lib/ai-types';
import { PRIORITY_META, TASK_STATUS_META, TASK_STATUS_ORDER, TASK_STATUS_TEXT } from '@/lib/domain';
import { dueInfo } from '@/lib/format';
import { cn } from '@/lib/utils';
import { BoardSkeleton } from '@/pages/projects/project-tasks-panel';

const CARD_MOTION = {
  layout: 'position',
  initial: { opacity: 0, scale: 0.96 },
  animate: { opacity: 1, scale: 1 },
  transition: { type: 'spring', duration: 0.4, bounce: 0.1 },
} as const;

/** A plain, grey stand-in for a badge, used on the tasks the assistant did not pick. */
function QuietChip({ children }: { children: ReactNode }) {
  return <span className="inline-flex h-6 items-center rounded-md bg-muted px-2 text-xs font-semibold text-muted-foreground">{children}</span>;
}

interface BoardCardProps {
  task: TaskResponse;
  pick: LensPick | null;
  /** Made from one of the answer's suggestions. */
  added: boolean;
  /** The answer points at particular tasks, so the ones it did not pick turn grey. */
  dim: boolean;
  onOpen: (task: TaskResponse) => void;
}

/**
 * A task on the board. The ones the assistant picked get a ring, a number and its reason; the rest turn grey
 * (not see-through, so their text keeps its contrast).
 */
function BoardCard({ task, pick, added, dim, onOpen }: BoardCardProps) {
  const quiet = dim && !pick && !added;
  const done = task.status === 'COMPLETED';
  const due = dueInfo(task.dueDate, task.status);
  return (
    <motion.li
      {...CARD_MOTION}
      className={cn(
        'relative grid gap-2.5 rounded-lg border bg-card p-3 transition-[border-color,box-shadow] hover:border-border-strong',
        pick && 'border-transparent ring-2 ring-assist hover:border-transparent',
        added && !pick && 'border-transparent ring-2 ring-status-active hover:border-transparent',
      )}
    >
      <div className={cn('flex items-start gap-2.5', pick && 'pr-3')}>
        <TaskStatusGlyph status={task.status} className={cn('mt-px size-[18px] shrink-0', quiet ? 'text-muted-foreground' : TASK_STATUS_TEXT[task.status])} />
        <h4 className="min-w-0 flex-1 text-sm font-medium leading-snug [overflow-wrap:anywhere]">
          <button
            id={boardTaskDomId(task.id)}
            type="button"
            onClick={() => onOpen(task)}
            className={cn(
              'text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring',
              (quiet || done) && 'text-muted-foreground',
              done && 'line-through decoration-subtle/60',
            )}
          >
            {task.title}
          </button>
        </h4>
      </div>

      <div className="flex min-h-6 flex-wrap items-center gap-1.5 pl-[26px]">
        {quiet ? (
          <>
            <QuietChip>{PRIORITY_META[task.priority].label}</QuietChip>
            {due.kind !== 'none' && <QuietChip>{due.label}</QuietChip>}
          </>
        ) : (
          <>
            <PriorityBadge priority={task.priority} />
            <DueChip dueDate={task.dueDate} status={task.status} />
          </>
        )}
        {added && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-status-active">
            <CircleCheck className="size-3.5" aria-hidden /> Added
          </span>
        )}
      </div>

      {pick && (
        <>
          <p className="fill-assist rounded-md px-2 py-1 text-xs font-semibold leading-snug [overflow-wrap:anywhere]">
            <span className="sr-only">Pick {pick.rank}: </span>
            <span className="line-clamp-4" title={pick.reason}>
              {pick.reason}
            </span>
          </p>
          <span className="fill-assist absolute -right-2 -top-2 grid size-6 place-items-center rounded-full text-xs font-bold tabular" aria-hidden>
            {pick.rank}
          </span>
        </>
      )}
    </motion.li>
  );
}

/** A new task the assistant suggests. It is not a task until the person adds it. */
function SuggestedCard({ item, actions }: { item: ProposalItem; actions: ProposalActions }) {
  const adding = actions.isAdding(item);
  const failure = actions.failureOf(item);
  return (
    <motion.li {...CARD_MOTION} data-suggested className="grid gap-2.5 rounded-lg border border-dashed border-foreground/50 bg-card p-3">
      <div className="grid justify-items-start gap-1.5">
        <span className="fill-assist rounded-md px-1.5 py-0.5 text-xs font-bold">Suggested</span>
        <h4 className="min-w-0 text-sm font-medium leading-snug [overflow-wrap:anywhere]">{item.title}</h4>
      </div>

      {item.description && <p className="line-clamp-2 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">{item.description}</p>}

      <div className="flex min-h-6 flex-wrap items-center gap-1.5">
        <PriorityBadge priority={item.priority} />
        <DueChip dueDate={item.dueDate} status="TODO" />
      </div>

      {item.rationale && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">Why: </span>
          {item.rationale}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {actions.oneClick ? (
          <>
            {/* The name says which suggestion it is for, and still starts with the words on the button. */}
            <Button
              size="sm"
              className="px-2.5"
              loading={adding}
              disabled={adding || actions.busy}
              aria-label={`${adding ? 'Adding' : 'Add to project'}: ${item.title}`}
              onClick={(event) => actions.add(item, event.detail === 0)}
            >
              {adding ? 'Adding…' : 'Add to project'}
            </Button>
            <Button variant="outline" size="sm" className="px-2.5" disabled={adding} aria-label={`Review first: ${item.title}`} onClick={() => actions.review(item)}>
              Review first
            </Button>
          </>
        ) : actions.canReview ? (
          <Button variant="outline" size="sm" className="px-2.5" aria-label={`Review and add: ${item.title}`} onClick={() => actions.review(item)}>
            Review and add
          </Button>
        ) : null}
      </div>

      {failure && (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-[13px] font-medium text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {failure.message}
            {failure.canRetry && ' You can try again.'}
          </span>
        </p>
      )}
    </motion.li>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What the picture holds, in a few words: "3 tasks picked · 2 new tasks suggested". */
function summaryOf(lens: Lens): string {
  const added = lens.suggestions.filter((s) => s.outcome.kind === 'added').length;
  return [
    lens.picks.size > 0 && `${plural(lens.picks.size, 'task')} picked`,
    lens.open > 0 && `${plural(lens.open, 'new task')} suggested`,
    added > 0 && `${added} added`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Things the picture cannot show, because the tasks are no longer in the person's list. */
function notesOf(lens: Lens): string[] {
  const notes: string[] = [];
  if (lens.missingPicks > 0) notes.push(`${lens.missingPicks === 1 ? '1 picked task is' : `${lens.missingPicks} picked tasks are`} no longer in your list.`);
  if (lens.gone > 0) notes.push(`${lens.gone === 1 ? '1 added task is' : `${lens.gone} added tasks are`} no longer in your list.`);
  return notes;
}

export interface AssistantBoardProps {
  project: ProjectResponse;
  /** This project's tasks, in board order. */
  tasks: readonly TaskResponse[];
  /** The answer that is on this board, if any. */
  lens: Lens | null;
  /** Whether the answer is drawn on the board. Off, it is the plain board. */
  notes: boolean;
  onNotesChange: (on: boolean) => void;
  actions: ProposalActions;
  onOpenTask: (task: TaskResponse) => void;
}

/** The project's board, read-only, with the assistant's answer drawn on it. */
export function AssistantBoard({ project, tasks, lens, notes, onNotesChange, actions, onOpenTask }: AssistantBoardProps) {
  const id = useId();
  const shown = notes ? lens : null;
  const columns = arrangeBoard(tasks, shown);
  const done = tasks.filter((task) => task.status === 'COMPLETED').length;
  const dim = shown !== null && shown.picks.size > 0;
  const summary = shown ? summaryOf(shown) : '';
  const caveats = shown ? notesOf(shown) : [];

  return (
    <section aria-labelledby={`${id}-name`} className="@container overflow-hidden rounded-2xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <h2 id={`${id}-name`} className="line-clamp-2 min-w-0 font-display font-semibold [overflow-wrap:anywhere]" title={project.name}>
            {project.name}
          </h2>
          <ProjectStatusBadge status={project.status} className="shrink-0" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lens && (
            <button
              type="button"
              aria-pressed={notes}
              onClick={() => onNotesChange(!notes)}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-semibold transition-colors',
                notes ? 'fill-assist border-transparent' : 'bg-card text-foreground hover:bg-accent',
              )}
            >
              <Sparkles className="size-3.5" aria-hidden />
              Assistant notes
            </button>
          )}
          {shown && actions.oneClick && shown.open > 1 && (
            <Button variant="outline" size="sm" data-suggested disabled={actions.busy} loading={actions.busy} onClick={(event) => actions.addAll(event.detail === 0)}>
              {!actions.busy && <ListPlus aria-hidden />}
              {actions.busy ? 'Adding…' : `Add all ${shown.open}`}
            </Button>
          )}
          {!shown && (
            <div className="flex items-center gap-3">
              <p className="tabular text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{done}</span> of {tasks.length} done
              </p>
              <ProgressBar value={tasks.length > 0 ? done / tasks.length : 0} label={`${project.name} progress`} className="w-24" />
            </div>
          )}
          <Button asChild variant="ghost" size="sm">
            <Link to={`/app/projects/${project.id}`}>
              <FolderKanban aria-hidden />
              Open project
            </Link>
          </Button>
        </div>
      </div>

      {shown && (summary || caveats.length > 0 || (shown.open > 0 && !actions.oneClick)) && (
        <div className="grid gap-1 border-b px-4 py-2.5 text-[13px] text-muted-foreground sm:px-5">
          {summary && <p className="font-medium text-foreground">{summary}</p>}
          {shown.open > 0 && actions.oneClick && <p>Nothing is added until you add it.</p>}
          {shown.open > 0 && !actions.oneClick && (
            <p>
              Only the owner or company admin of {projectPhrase(project.name)} can add tasks to it.
              {actions.canReview ? ' You can still review a suggestion and add it to a project you manage.' : ''}
            </p>
          )}
          {caveats.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      <p role="status" className="sr-only">
        {shown ? `The assistant’s notes are on the ${project.name} board: ${summary || 'nothing to show'}.` : ''}
      </p>

      <div className="bg-muted/40 p-3 sm:p-4">
        <div className="grid gap-3 @2xl:grid-cols-3">
          {TASK_STATUS_ORDER.map((status) => {
            const entries = columns[status];
            const count = entries.filter((entry) => entry.kind === 'task').length;
            return (
              <section key={status} aria-labelledby={`${id}-${status}`} className="grid content-start gap-2 rounded-xl bg-muted/60 p-2">
                <header className="flex items-center gap-2 px-1.5 pt-1">
                  <TaskStatusGlyph status={status} className={TASK_STATUS_TEXT[status]} />
                  <h3 id={`${id}-${status}`} className="font-display text-sm font-semibold">
                    {TASK_STATUS_META[status].label}
                  </h3>
                  <span className="tabular rounded-md bg-card px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">{count}</span>
                </header>
                <ul role="list" className="grid content-start gap-2">
                  <AnimatePresence initial={false}>
                    {entries.map((entry) => renderEntry(entry, { dim, actions, onOpenTask }))}
                  </AnimatePresence>
                  {entries.length === 0 && <li className="px-1.5 py-2 text-xs text-subtle">No tasks</li>}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function renderEntry(entry: BoardEntry, { dim, actions, onOpenTask }: { dim: boolean; actions: ProposalActions; onOpenTask: (task: TaskResponse) => void }) {
  return entry.kind === 'task' ? (
    <BoardCard key={`t${entry.task.id}`} task={entry.task} pick={entry.pick} added={entry.added} dim={dim} onOpen={onOpenTask} />
  ) : (
    <SuggestedCard key={`s${entry.item.proposalId}`} item={entry.item} actions={actions} />
  );
}

interface QueryStatus {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  isRefetching: boolean;
  refetch: () => unknown;
}

export interface AssistantStageProps extends Omit<AssistantBoardProps, 'project'> {
  projectsQuery: QueryStatus;
  tasksQuery: QueryStatus;
  hasProjects: boolean;
  /** The project on the board, once the person's projects have loaded. */
  project: ProjectResponse | undefined;
}

/** The board with its loading, failed and empty states. */
export function AssistantStage({ projectsQuery, tasksQuery, hasProjects, project, ...board }: AssistantStageProps) {
  if (projectsQuery.isPending) return <BoardSkeleton />;
  if (projectsQuery.isError) return <ErrorState error={projectsQuery.error} onRetry={() => void projectsQuery.refetch()} retrying={projectsQuery.isRefetching} />;
  if (!hasProjects || !project) {
    return (
      <div className="rounded-2xl border bg-card">
        <EmptyState
          icon={<FolderKanban />}
          title="No projects to show yet"
          description="When you have a project, its board appears here and the assistant marks its answers on it."
          action={
            <Button asChild variant="outline">
              <Link to="/app/projects">Go to projects</Link>
            </Button>
          }
        />
      </div>
    );
  }
  if (tasksQuery.isPending) return <BoardSkeleton />;
  if (tasksQuery.isError) return <ErrorState error={tasksQuery.error} onRetry={() => void tasksQuery.refetch()} retrying={tasksQuery.isRefetching} />;
  return <AssistantBoard project={project} {...board} />;
}
