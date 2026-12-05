import { TASK_PRIORITIES, asProjectId, asTaskId } from '@/api/types';
import type { ChatMessageResponse, ChatResponse, ConversationId, MessageId, ProjectId, TaskId, TaskPriority } from '@/api/types';
import { stripContextSuffix } from './ai-context';
import type { AssistantThreadMessage, ProjectRef, ProposalItem, RecommendationItem, ThreadMessage, UserThreadMessage } from './ai-types';
import { daysBetween, startOfDay } from './format';
import { parseServerDateTime } from './server-time';

/** `YYYY-MM-DD` that is a real calendar day, otherwise null (empty, junk, or a day that does not exist). */
export function readDateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const probe = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const real = probe.getUTCFullYear() === Number(match[1]) && probe.getUTCMonth() === Number(match[2]) - 1 && probe.getUTCDate() === Number(match[3]);
  return real ? value : null;
}

function readPriority(value: unknown): TaskPriority {
  return (TASK_PRIORITIES as readonly unknown[]).includes(value) ? (value as TaskPriority) : 'MEDIUM';
}

function readProjectId(value: unknown): ProjectId | null {
  return typeof value === 'number' ? asProjectId(value) : null;
}

/**
 * The cards of one reply, whether they came with a live answer or were saved with it: the two lists
 * have the same shape. Anything unusable is dropped, so one bad entry never breaks the whole answer.
 */
function readRecommendations(entries: ChatResponse['recommendations'] | null | undefined): RecommendationItem[] {
  const items: RecommendationItem[] = [];
  for (const entry of entries ?? []) {
    const task = entry?.task;
    if (!task || typeof task.id !== 'number' || typeof task.title !== 'string') continue;
    items.push({
      taskId: task.id,
      title: task.title,
      priority: task.priority ?? null,
      status: task.status ?? null,
      dueDate: task.dueDate ?? null,
      reason: typeof entry.reason === 'string' ? entry.reason : '',
      task,
    });
  }
  return items;
}

function readProposals(entries: ChatResponse['taskProposals'] | null | undefined): ProposalItem[] {
  const items: ProposalItem[] = [];
  const seen = new Set<string>();
  for (const entry of entries ?? []) {
    if (!entry || typeof entry.title !== 'string' || !entry.title.trim()) continue;
    // Without an id a suggestion cannot be accepted, and a repeated id would collide as a key.
    if (typeof entry.proposalId !== 'string' || !entry.proposalId || seen.has(entry.proposalId)) continue;
    seen.add(entry.proposalId);
    items.push({
      proposalId: entry.proposalId,
      title: entry.title.trim(),
      description: typeof entry.description === 'string' && entry.description.trim() ? entry.description : null,
      priority: readPriority(entry.priority),
      dueDate: readDateOnly(entry.dueDate),
      rationale: typeof entry.rationale === 'string' ? entry.rationale : '',
      status: entry.status === 'ACCEPTED' ? 'ACCEPTED' : 'PENDING',
      createdTaskId: typeof entry.createdTaskId === 'number' ? asTaskId(entry.createdTaskId) : null,
    });
  }
  return items;
}

/** A saved conversation, rebuilt from what `GET /ai/conversations/{id}/messages` returns. */
export function historyToThread(messages: readonly ChatMessageResponse[], conversationId: ConversationId): ThreadMessage[] {
  return messages.map((message): ThreadMessage => {
    const at = parseServerDateTime(message.createdAt);
    const id = `saved-${message.messageId}`;
    if (message.role === 'USER') {
      const { text, project } = stripContextSuffix(message.content ?? '');
      return { id, at, role: 'USER', text, project } satisfies UserThreadMessage;
    }
    const data = message.structuredData;
    return {
      id,
      at,
      role: 'ASSISTANT',
      text: message.content ?? '',
      projectId: readProjectId(data?.projectId),
      recommendations: readRecommendations(data?.recommendations),
      proposals: readProposals(data?.taskProposals),
      source: { conversationId, messageId: message.messageId },
    } satisfies AssistantThreadMessage;
  });
}

export interface LiveExchange {
  /** Unique per question; becomes part of the messages' keys. */
  exchangeId: string;
  /** The person's own words, without the project note. */
  text: string;
  project: ProjectRef | null;
  sentAt: number;
  answeredAt: number;
  response: ChatResponse;
}

/** The question and the answer from one successful `POST /ai/chat`, as thread messages. */
export function liveMessages(exchange: LiveExchange): [UserThreadMessage, AssistantThreadMessage] {
  const { response } = exchange;
  return [
    { id: `live-${exchange.exchangeId}-q`, at: exchange.sentAt, role: 'USER', text: exchange.text, project: exchange.project },
    {
      id: `live-${exchange.exchangeId}-a`,
      at: exchange.answeredAt,
      role: 'ASSISTANT',
      text: typeof response.response === 'string' ? response.response : '',
      projectId: readProjectId(response.projectId),
      recommendations: readRecommendations(response.recommendations),
      proposals: readProposals(response.taskProposals),
      source: { conversationId: response.conversationId, messageId: response.assistantMessageId },
    },
  ];
}

/**
 * The thread with one suggestion marked as added, once the backend has created its task. Every other
 * message is returned as it was, so the rest of the screen does not redraw.
 */
export function markProposalAccepted(messages: readonly ThreadMessage[], messageId: MessageId, proposalId: string, taskId: TaskId): ThreadMessage[] {
  return messages.map((message) => {
    if (message.role !== 'ASSISTANT' || message.source.messageId !== messageId) return message;
    if (!message.proposals.some((proposal) => proposal.proposalId === proposalId)) return message;
    return {
      ...message,
      proposals: message.proposals.map((proposal) =>
        proposal.proposalId === proposalId ? { ...proposal, status: 'ACCEPTED' as const, createdTaskId: taskId } : proposal,
      ),
    };
  });
}

/**
 * The saved messages plus the ones made on this screen. A saved copy of an answer that is also held
 * live (and the question just before it) is dropped, so a message never appears twice and never
 * redraws when the saved copy arrives. Live messages come last: they are the newest.
 */
export function mergeThread(saved: readonly ThreadMessage[], live: readonly ThreadMessage[]): ThreadMessage[] {
  if (live.length === 0) return [...saved];
  const heldLive = new Set<MessageId>();
  for (const message of live) if (message.role === 'ASSISTANT') heldLive.add(message.source.messageId);

  const drop = new Set<number>();
  saved.forEach((message, index) => {
    if (message.role !== 'ASSISTANT' || !heldLive.has(message.source.messageId)) return;
    drop.add(index);
    if (index > 0 && saved[index - 1]?.role === 'USER') drop.add(index - 1);
  });
  return [...saved.filter((_, index) => !drop.has(index)), ...live];
}

/** A saved reply (as the backend sends it) with one suggestion marked as added. Used to keep the cache true after an accept. */
export function markSavedProposalAccepted(message: ChatMessageResponse, messageId: MessageId, proposalId: string, taskId: TaskId): ChatMessageResponse {
  const data = message.structuredData;
  if (message.messageId !== messageId || !data?.taskProposals?.some((proposal) => proposal.proposalId === proposalId)) return message;
  return {
    ...message,
    structuredData: {
      ...data,
      taskProposals: data.taskProposals.map((proposal) =>
        proposal.proposalId === proposalId ? { ...proposal, status: 'ACCEPTED' as const, createdTaskId: taskId } : proposal,
      ),
    },
  };
}

/* ---------------------------------------------------------------------------------------------
 * Conversation list
 * ------------------------------------------------------------------------------------------- */

export const RECENCY_GROUPS = ['Today', 'Yesterday', 'Previous 7 days', 'Previous 30 days', 'Older'] as const;
export type RecencyGroup = (typeof RECENCY_GROUPS)[number];

function groupFor(updatedAt: number | null, now: Date): RecencyGroup {
  if (updatedAt === null) return 'Older';
  const age = daysBetween(startOfDay(new Date(updatedAt)), startOfDay(now));
  if (age <= 0) return 'Today';
  if (age === 1) return 'Yesterday';
  if (age <= 7) return 'Previous 7 days';
  if (age <= 30) return 'Previous 30 days';
  return 'Older';
}

/** Buckets conversations by when they were last used, keeping their order (newest first) within each. */
export function groupByRecency<T extends { updatedAt: string }>(items: readonly T[], now: Date = new Date()): Array<{ label: RecencyGroup; items: T[] }> {
  const buckets = new Map<RecencyGroup, T[]>();
  for (const item of items) {
    const label = groupFor(parseServerDateTime(item.updatedAt), now);
    const bucket = buckets.get(label);
    if (bucket) bucket.push(item);
    else buckets.set(label, [item]);
  }
  return RECENCY_GROUPS.filter((label) => buckets.has(label)).map((label) => ({ label, items: buckets.get(label)! }));
}

/** Repeated entries (a conversation that moved to the top while later pages were loaded) keep their first position. */
export function dedupeBy<T>(items: readonly T[], key: (item: T) => unknown): T[] {
  const seen = new Set<unknown>();
  return items.filter((item) => {
    const k = key(item);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
