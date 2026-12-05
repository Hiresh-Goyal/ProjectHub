import type { TaskPriority, TaskStatus } from '@/api/types';

/**
 * The invented sample board the hero shows. It is labelled as sample data on screen and never touches the API.
 * `note` marks the tasks the assistant would point to first, in order, with the reason it would give.
 */
export interface StageTask {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** Days from today. Negative values are in the past. `null` means no due date. */
  dueIn: number | null;
  note?: { rank: 1 | 2 | 3; why: string };
}

export const STAGE_PROJECT = 'Website relaunch';

export const STAGE_TASKS: readonly StageTask[] = [
  { id: 'emails', title: 'Draft onboarding emails', status: 'TODO', priority: 'MEDIUM', dueIn: 6 },
  { id: 'notes', title: 'Write release notes', status: 'TODO', priority: 'HIGH', dueIn: -2, note: { rank: 1, why: 'Overdue, and the release needs it' } },
  { id: 'redirect', title: 'Fix sign-in redirect on mobile', status: 'IN_PROGRESS', priority: 'HIGH', dueIn: 1, note: { rank: 2, why: 'Due tomorrow and already under way' } },
  { id: 'staging', title: 'Set up the staging environment', status: 'IN_PROGRESS', priority: 'MEDIUM', dueIn: 4, note: { rank: 3, why: 'Finishing it clears the board' } },
  { id: 'pricing', title: 'Review pricing page copy', status: 'IN_PROGRESS', priority: 'LOW', dueIn: null },
  { id: 'contrast', title: 'Audit colour contrast', status: 'COMPLETED', priority: 'MEDIUM', dueIn: -3 },
];

/** The one new task the assistant suggests for a gap it found. */
export const STAGE_SUGGESTION = {
  title: 'Write a launch checklist',
  priority: 'HIGH' as TaskPriority,
  dueIn: 3,
  why: 'The launch has no written checklist yet.',
};

/** A plain-words description of the whole picture, for people who cannot see it. */
export function describeStage() {
  const byRank = STAGE_TASKS.filter((task) => task.note).sort((a, b) => a.note!.rank - b.note!.rank);
  const order = byRank.map((task) => task.title).join(', then ');
  return (
    `A sample board for a project called ${STAGE_PROJECT}, with ${STAGE_TASKS.length} tasks in three columns. ` +
    `The assistant would look first at ${order}. It also suggests one new task, ${STAGE_SUGGESTION.title}, because ${STAGE_SUGGESTION.why.toLowerCase()}`
  );
}
