import type { ProjectId, TaskId, TaskPriority, TaskResponse } from '@/api/types';
import type { ProposalItem } from './ai-types';

/** The backend's own limits on a task (`TaskRequest`). A suggestion is cut to them before it is put in the task form. */
export const TASK_TITLE_LIMIT = 150;
export const TASK_DESCRIPTION_LIMIT = 1000;

/** Case, spacing and punctuation-at-the-edges do not make two titles different tasks. */
function normalizeTitle(title: string): string {
  return title.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * A task already in the project with the same title as the suggestion. A suggestion that was turned
 * into a task through the form ("Review first") is still pending as far as the backend knows, and the
 * backend does not check for duplicates, so this is what stops "Add" from quietly creating a second copy.
 */
export function findMatchingTask(tasks: readonly TaskResponse[], projectId: ProjectId | null, title: string): TaskResponse | undefined {
  if (projectId === null) return undefined;
  const wanted = normalizeTitle(title);
  return tasks.find((task) => task.projectId === projectId && normalizeTitle(task.title) === wanted);
}

/** A stable identity for one suggestion inside one message, used as its list key. */
export function proposalKey(messageId: string, proposalId: string): string {
  return `${messageId}#${proposalId}`;
}

/** What has become of one suggestion. */
export type ProposalOutcome =
  | { kind: 'open' }
  /** It is a task. `task` is null until the person's task list has loaded. */
  | { kind: 'added'; task: TaskResponse | null }
  /** It was added earlier and that task is no longer in the person's list (deleted, or no longer theirs to see). */
  | { kind: 'gone' };

export interface ProposalOutcomeInput {
  item: ProposalItem;
  /** The task made from this suggestion on this screen, kept so the card flips at once without waiting for the list. */
  justAdded: TaskResponse | undefined;
  /** The project the suggestion is for, when it is known. */
  projectId: ProjectId | null;
  tasks: readonly TaskResponse[];
  taskById: ReadonlyMap<TaskId, TaskResponse>;
  /** The task list has loaded and is not being refreshed, so a task that is missing from it really is missing. */
  settled: boolean;
}

/**
 * Whether a suggestion can still be added, is already a task, or was one that has since disappeared.
 * The backend's own record (`status`, `createdTaskId`) comes first; the title only matters for a
 * suggestion that was turned into a task through the form, which the backend does not hear about.
 */
export function proposalOutcome({ item, justAdded, projectId, tasks, taskById, settled }: ProposalOutcomeInput): ProposalOutcome {
  const madeId = justAdded?.id ?? (item.status === 'ACCEPTED' ? item.createdTaskId : null);
  if (madeId !== null) {
    const live = taskById.get(madeId);
    if (live) return { kind: 'added', task: live };
    // A slow or stale list must not look like a deletion, so "gone" waits until the list is current.
    return settled ? { kind: 'gone' } : { kind: 'added', task: justAdded ?? null };
  }
  const sameTitle = findMatchingTask(tasks, projectId, item.title);
  return sameTitle ? { kind: 'added', task: sameTitle } : { kind: 'open' };
}

/** The values the task form starts with when a suggestion is reviewed before it is added. */
export interface TaskPrefill {
  title: string;
  description: string | null;
  priority: TaskPriority;
  dueDate: string | null;
}

/** Cuts `text` to at most `limit` UTF-16 units (what the backend counts) without leaving half of an emoji behind. */
export function cutTo(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const last = cut.charCodeAt(cut.length - 1);
  return last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut;
}

export function prefillFor(item: ProposalItem): TaskPrefill {
  return {
    title: cutTo(item.title.trim(), TASK_TITLE_LIMIT),
    description: item.description ? cutTo(item.description, TASK_DESCRIPTION_LIMIT) : null,
    priority: item.priority,
    dueDate: item.dueDate,
  };
}
