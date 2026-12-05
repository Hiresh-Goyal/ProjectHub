import type { ConversationId, MessageId, ProjectId, ProposalStatus, TaskId, TaskPriority, TaskResponse, TaskStatus } from '@/api/types';

/**
 * The assistant thread model. A live answer and a reloaded conversation are both turned into these
 * shapes, so the screen has one way to draw a message whichever way it arrived.
 */

/** A project the question is about, as shown in the composer and in the question's bubble. */
export interface ProjectRef {
  id: ProjectId;
  name: string;
}

/** An existing task the assistant suggests working on. */
export interface RecommendationItem {
  taskId: TaskId;
  title: string;
  priority: TaskPriority | null;
  status: TaskStatus | null;
  dueDate: string | null;
  reason: string;
  /** The complete task as it was when the answer was given (description, project and all). */
  task: TaskResponse;
}

/** A NEW task the assistant suggests creating. It is not a task until the person adds it. */
export interface ProposalItem {
  title: string;
  description: string | null;
  priority: TaskPriority;
  dueDate: string | null;
  rationale: string;
  /** The backend's id for this suggestion, which accepting it needs. */
  proposalId: string;
  /** Whether the suggestion has become a task. */
  status: ProposalStatus;
  /** The task it became, once it was accepted. */
  createdTaskId: TaskId | null;
}

/** Where the backend keeps an answer. Accepting one of its suggestions has to name it. */
export interface MessageSource {
  conversationId: ConversationId;
  messageId: MessageId;
}

interface MessageBase {
  /** Stable React key. */
  id: string;
  /** Epoch milliseconds, or null when the timestamp could not be read. */
  at: number | null;
}

export interface UserThreadMessage extends MessageBase {
  role: 'USER';
  text: string;
  project: ProjectRef | null;
}

export interface AssistantThreadMessage extends MessageBase {
  role: 'ASSISTANT';
  text: string;
  /**
   * The project this answer's cards are about. A live answer says so itself. For a reloaded one it is
   * read from the saved reply, where the backend leaves it null when the answer had no cards.
   */
  projectId: ProjectId | null;
  recommendations: RecommendationItem[];
  proposals: ProposalItem[];
  /** Which saved reply this is, so one of its suggestions can be accepted. */
  source: MessageSource;
}

export type ThreadMessage = UserThreadMessage | AssistantThreadMessage;
