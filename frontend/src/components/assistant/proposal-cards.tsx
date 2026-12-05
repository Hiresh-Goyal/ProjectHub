import { useEffect, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, CircleOff, ListPlus, Plus, SquarePen } from 'lucide-react';
import type { ProjectId, ProjectResponse, TaskId, TaskResponse } from '@/api/types';
import { DueChip, PriorityBadge } from '@/components/domain/badges';
import { Button } from '@/components/ui/button';
import { useAcceptProposal, useAcceptingProposalIds } from '@/hooks/use-assistant';
import { describeAcceptFailure, type AcceptFailure } from '@/lib/ai-errors';
import { prefillFor, proposalKey, proposalOutcome, type ProposalOutcome, type TaskPrefill } from '@/lib/ai-proposals';
import type { AssistantThreadMessage, ProposalItem } from '@/lib/ai-types';
import { cn } from '@/lib/utils';

interface ProposalCardsProps {
  message: AssistantThreadMessage;
  /** The project these suggestions are for, if the person can see it. */
  project: ProjectResponse | undefined;
  /** The person may add tasks to that project (its owner, its company admin, or a global admin). */
  canAdd: boolean;
  /** There is a project they may add tasks to, so the task form has somewhere to put a reviewed suggestion. */
  canReview: boolean;
  tasks: readonly TaskResponse[];
  taskById: ReadonlyMap<TaskId, TaskResponse>;
  tasksSettled: boolean;
  /** Opens the task form with the suggestion filled in. `projectId` is set only when the person may add to it. */
  onReview: (prefill: TaskPrefill, projectId: ProjectId | undefined) => void;
  onOpenTask: (task: TaskResponse) => void;
  /** Called once the backend has made the task, so the screen's copy of the message can say so. */
  onAccepted: (proposalId: string, task: TaskResponse) => void;
}

/** New tasks the assistant suggests. Nothing exists until the person adds one. */
export function ProposalCards({ message, project, canAdd, canReview, tasks, taskById, tasksSettled, onReview, onOpenTask, onAccepted }: ProposalCardsProps) {
  const { source } = message;
  const accept = useAcceptProposal();
  const accepting = useAcceptingProposalIds();
  const [failures, setFailures] = useState<Record<string, AcceptFailure>>({});
  const [justAdded, setJustAdded] = useState<Record<string, TaskResponse>>({});

  const listRef = useRef<HTMLUListElement>(null);
  const keepFocusHere = useRef(false);

  const keyOf = (item: ProposalItem) => proposalKey(String(source.messageId), item.proposalId);
  const busy = message.proposals.some((item) => accepting.has(keyOf(item)));

  // A card that was just added replaces its own buttons, which would drop the keyboard onto the page
  // body. When the add came from the keyboard and focus has nowhere to be, keep it in this list.
  useEffect(() => {
    if (busy || !keepFocusHere.current) return;
    keepFocusHere.current = false;
    if (document.activeElement === document.body || document.activeElement === null) listRef.current?.focus();
  }, [busy]);

  if (message.proposals.length === 0) return null;

  const outcomes = new Map<string, ProposalOutcome>(
    message.proposals.map((item) => [
      item.proposalId,
      proposalOutcome({ item, justAdded: justAdded[keyOf(item)], projectId: message.projectId, tasks, taskById, settled: tasksSettled }),
    ]),
  );
  const open = message.proposals.filter((item) => outcomes.get(item.proposalId)?.kind === 'open');
  const oneClick = canAdd && message.projectId !== null;

  async function add(item: ProposalItem): Promise<boolean> {
    const key = keyOf(item);
    setFailures((current) => {
      const { [key]: _removed, ...rest } = current;
      return rest;
    });
    try {
      const result = await accept.mutateAsync({
        conversationId: source.conversationId,
        messageId: source.messageId,
        proposalId: item.proposalId,
        title: item.title,
        projectId: message.projectId,
      });
      setJustAdded((current) => ({ ...current, [key]: result.response }));
      onAccepted(item.proposalId, result.response);
      return true;
    } catch (error) {
      setFailures((current) => ({ ...current, [key]: describeAcceptFailure(error) }));
      return false;
    }
  }

  async function addAll() {
    keepFocusHere.current = true;
    // One after another, in the order shown, and stop at the first refusal: the rest would be refused for the same reason.
    for (const item of open) {
      if (!(await add(item))) break;
    }
  }

  const review = (item: ProposalItem) => onReview(prefillFor(item), oneClick ? (message.projectId ?? undefined) : undefined);

  return (
    <section role="group" aria-label="Suggested new tasks" className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-subtle">
          Suggested new tasks <span className="tabular font-medium normal-case tracking-normal">· {message.proposals.length}</span>
        </h3>
        {oneClick && open.length > 1 && (
          <Button variant="outline" size="sm" disabled={busy} loading={busy} onClick={() => void addAll()}>
            {!busy && <ListPlus aria-hidden />}
            {busy ? 'Adding…' : `Add all ${open.length}`}
          </Button>
        )}
      </div>

      {!canAdd && project && (
        <p className="text-[13px] text-muted-foreground">
          Only the owner or company admin of {project.name} can add tasks to it.
          {canReview ? ' You can still review a suggestion and add it to a project you manage.' : ''}
        </p>
      )}

      <ul ref={listRef} tabIndex={-1} className="grid gap-2 outline-none">
        {message.proposals.map((item) => {
          const key = keyOf(item);
          const outcome = outcomes.get(item.proposalId)!;
          const isAdding = accepting.has(key);
          const failure = failures[key];
          return (
            <li
              key={item.proposalId}
              className={cn(
                'grid gap-2.5 rounded-xl border p-3.5',
                outcome.kind === 'open' ? 'border-dashed bg-muted/40' : 'bg-card',
              )}
            >
              <div className="grid gap-1">
                <p className="text-sm font-semibold leading-snug">{item.title}</p>
                {item.description && <p className="whitespace-pre-line text-[13px] leading-relaxed text-muted-foreground">{item.description}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <PriorityBadge priority={item.priority} />
                <DueChip dueDate={item.dueDate} status="TODO" />
              </div>

              {item.rationale && (
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  <span className="font-semibold text-foreground">Why: </span>
                  {item.rationale}
                </p>
              )}

              {outcome.kind === 'open' && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {oneClick ? (
                    <>
                      {/* The name says which suggestion it is for, and still starts with the words on the button. */}
                      <Button
                        size="sm"
                        loading={isAdding}
                        disabled={isAdding || busy}
                        aria-label={`${isAdding ? 'Adding' : 'Add to project'}: ${item.title}`}
                        onClick={(event) => {
                          keepFocusHere.current = event.detail === 0;
                          void add(item);
                        }}
                      >
                        {!isAdding && <Plus aria-hidden />}
                        {isAdding ? 'Adding…' : 'Add to project'}
                      </Button>
                      <Button variant="outline" size="sm" disabled={isAdding} aria-label={`Review first: ${item.title}`} onClick={() => review(item)}>
                        <SquarePen aria-hidden />
                        Review first
                      </Button>
                    </>
                  ) : canReview ? (
                    <Button variant="outline" size="sm" aria-label={`Review and add: ${item.title}`} onClick={() => review(item)}>
                      <SquarePen aria-hidden />
                      Review and add
                    </Button>
                  ) : null}
                </div>
              )}

              {outcome.kind === 'added' && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-status-active">
                    <CircleCheck className="size-4" aria-hidden /> Added{project ? ` to ${project.name}` : ''}
                  </span>
                  {outcome.task && (
                    <Button variant="ghost" size="sm" aria-label={`Open task: ${outcome.task.title}`} onClick={() => onOpenTask(outcome.task!)}>
                      Open task
                    </Button>
                  )}
                </div>
              )}

              {outcome.kind === 'gone' && (
                <p className="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
                  <CircleOff className="size-3.5 shrink-0" aria-hidden /> Added earlier. That task is no longer in your list.
                </p>
              )}

              {failure && (
                <p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-[13px] font-medium text-destructive">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    {failure.message}
                    {failure.canRetry && ' You can try again.'}
                  </span>
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
