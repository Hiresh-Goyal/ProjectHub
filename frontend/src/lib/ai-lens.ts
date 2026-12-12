import type { ProjectId, TaskId, TaskResponse, TaskStatus } from '@/api/types';
import { proposalOutcome, type ProposalOutcome } from './ai-proposals';
import type { AssistantThreadMessage, ProposalItem } from './ai-types';

/**
 * One answer drawn on a project board: the tasks it points to and the new tasks it suggests.
 * It is worked out from the answer plus the person's live task list, so it stays true after a task
 * is added, moved or deleted. Nothing here is stored.
 */

export interface LensPick {
  /** 1 for the task the assistant listed first. It is the order the assistant gave, not a score. */
  rank: number;
  reason: string;
}

export interface LensSuggestion {
  item: ProposalItem;
  outcome: ProposalOutcome;
}

export interface Lens {
  /** The thread message this picture comes from. */
  messageId: string;
  projectId: ProjectId;
  /** The tasks the assistant points to that are still in the person's list. */
  picks: ReadonlyMap<TaskId, LensPick>;
  /** Tasks the assistant pointed to that are no longer in the list (deleted, or no longer the person's to see). */
  missingPicks: number;
  /** Every suggestion of the answer, in the order the assistant listed them. */
  suggestions: readonly LensSuggestion[];
  /** Suggestions that can still be added. */
  open: number;
  /** Suggestions that were added and whose task has since disappeared. */
  gone: number;
}

/** An answer has something to draw when it has cards and says which project they are about. */
export function hasCards(message: AssistantThreadMessage): boolean {
  return message.projectId !== null && (message.recommendations.length > 0 || message.proposals.length > 0);
}

export interface BuildLensInput {
  message: AssistantThreadMessage;
  tasks: readonly TaskResponse[];
  taskById: ReadonlyMap<TaskId, TaskResponse>;
  /** The task list has loaded and is not being refreshed, so a task that is missing from it really is missing. */
  settled: boolean;
}

export function buildLens({ message, tasks, taskById, settled }: BuildLensInput): Lens | null {
  const projectId = message.projectId;
  if (projectId === null || !hasCards(message)) return null;

  const picks = new Map<TaskId, LensPick>();
  let missingPicks = 0;
  message.recommendations.forEach((item, index) => {
    const live = taskById.get(item.taskId);
    // A pick is drawn only while it is a task of the answer's project that the person can still see.
    if (live?.projectId === projectId) picks.set(item.taskId, { rank: index + 1, reason: item.reason });
    else if (settled) missingPicks += 1;
  });

  const suggestions = message.proposals.map((item) => ({
    item,
    outcome: proposalOutcome({ item, projectId, tasks, taskById, settled }),
  }));

  return {
    messageId: message.id,
    projectId,
    picks,
    missingPicks,
    suggestions,
    open: suggestions.filter((s) => s.outcome.kind === 'open').length,
    gone: suggestions.filter((s) => s.outcome.kind === 'gone').length,
  };
}

/** One card on the board: a real task (possibly marked by the answer) or a suggestion that is not a task yet. */
export type BoardEntry =
  | { kind: 'task'; task: TaskResponse; pick: LensPick | null; /** Made from one of the answer's suggestions. */ added: boolean }
  | { kind: 'suggestion'; item: ProposalItem };

/**
 * Puts a project's tasks into the three columns. Without a picture it is the plain board, in the order
 * given. With one, each column lists the picked tasks first (the assistant's order), then the answer's
 * suggestions in the order listed (a suggestion that was added turns into its task in the same place),
 * then everything else in board order.
 *
 * `tasks` are the tasks of the lens's project, already in board order.
 */
export function arrangeBoard(tasks: readonly TaskResponse[], lens: Lens | null): Record<TaskStatus, BoardEntry[]> {
  const columns: Record<TaskStatus, BoardEntry[]> = { TODO: [], IN_PROGRESS: [], COMPLETED: [] };
  const placed = new Set<TaskId>();

  if (lens) {
    const byId = new Map(tasks.map((task) => [task.id, task]));

    const ranked = [...lens.picks].sort(([, a], [, b]) => a.rank - b.rank);
    for (const [id, pick] of ranked) {
      const task = byId.get(id);
      if (!task) continue;
      columns[task.status].push({ kind: 'task', task, pick, added: false });
      placed.add(id);
    }

    for (const { item, outcome } of lens.suggestions) {
      if (outcome.kind === 'open') {
        columns.TODO.push({ kind: 'suggestion', item });
      } else if (outcome.kind === 'added' && outcome.task) {
        const task = byId.get(outcome.task.id);
        if (!task || placed.has(task.id)) continue;
        columns[task.status].push({ kind: 'task', task, pick: null, added: true });
        placed.add(task.id);
      }
    }
  }

  for (const task of tasks) {
    if (!placed.has(task.id)) columns[task.status].push({ kind: 'task', task, pick: null, added: false });
  }
  return columns;
}
