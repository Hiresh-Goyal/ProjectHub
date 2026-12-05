/**
 * DTOs mirroring the Spring Boot backend (see the API reference, sections 06 and 07).
 *
 * Identifier fields are branded so the compiler stops us from mixing them up. The backend has
 * several different numeric IDs that look alike but are NOT interchangeable:
 *   - UserId             a user account (POST /projects/{id}/members takes this)
 *   - ProjectMemberId    a membership row (POST /tasks/{id}/assignees takes this)
 *   - TaskAssignmentId   an assignment row (DELETE /task-assignments/{id} takes this)
 */
declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

export type UserId = Brand<number, 'UserId'>;
export type CompanyId = Brand<number, 'CompanyId'>;
export type ProjectId = Brand<number, 'ProjectId'>;
export type TaskId = Brand<number, 'TaskId'>;
export type ProjectMemberId = Brand<number, 'ProjectMemberId'>;
export type TaskAssignmentId = Brand<number, 'TaskAssignmentId'>;
/** A saved assistant conversation, and one message inside it. */
export type ConversationId = Brand<number, 'ConversationId'>;
export type MessageId = Brand<number, 'MessageId'>;

/** Narrowing helpers for the few places where an ID legitimately originates as a plain number. */
export const asUserId = (n: number) => n as UserId;
export const asCompanyId = (n: number) => n as CompanyId;
export const asProjectId = (n: number) => n as ProjectId;
export const asTaskId = (n: number) => n as TaskId;
export const asConversationId = (n: number) => n as ConversationId;
export const asMessageId = (n: number) => n as MessageId;

export const PROJECT_STATUSES = ['PLANNING', 'ACTIVE', 'COMPLETED', 'ON_HOLD'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'COMPLETED'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

/** Company-level role. Distinct from the global ROLE_ADMIN, which is not part of UserResponse. */
export type CompanyRole = 'COMPANY_ADMIN' | 'COMPANY_MEMBER';

export interface UserResponse {
  id: UserId;
  name: string;
  email: string;
  companyId: CompanyId | null;
  companyName: string | null;
  companyRole: CompanyRole | null;
  createdAt: string;
  updatedAt: string;
}

/** POST /auth/login. The email is trimmed and lower-cased first, as it is when registering. */
export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * The answer to POST /auth/login and POST /auth/refresh. `expiresIn` is in seconds. The refresh token is not in this body:
 * it comes back as an HttpOnly cookie that scripts can't read.
 */
export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface CreateUserRequest {
  name: string;
  email: string;
  password: string;
}

export interface UpdateUserRequest {
  name: string;
  email: string;
}

export interface UpdatePasswordRequest {
  currentPass: string;
  newPass: string;
}

export interface CompanyResponse {
  id: CompanyId;
  companyName: string;
  companyOwnerName: string;
  createdAt: string;
}

export interface CreateCompanyRequest {
  companyName: string;
}

export interface CreateCompanyResponse {
  id: CompanyId;
  companyName: string;
  /** The raw invitation code. Only its hash is stored server-side, so this is shown once. */
  invitationCode: string;
  createdAt: string;
}

export interface ProjectResponse {
  id: ProjectId;
  name: string;
  status: ProjectStatus;
  companyId: CompanyId | null;
  companyName: string | null;
  ownerId: UserId | null;
}

export interface ProjectRequest {
  name: string;
  status: ProjectStatus;
}

export interface ProjectMemberResponse {
  /** The membership-row ID. This is what task assignment uses as `projectMemberId`. */
  id: ProjectMemberId;
  projectId: ProjectId;
  /** The user account ID. */
  userId: UserId;
  projectName: string;
  userName: string;
  userEmail: string;
  createdDate: string;
}

export interface TaskResponse {
  id: TaskId;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  /** `YYYY-MM-DD`, or null when the task has no due date. */
  dueDate: string | null;
  projectId: ProjectId;
}

export interface TaskRequest {
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string | null;
  projectId: ProjectId;
}

export interface TaskAssignmentResponse {
  /** The assignment ID. DELETE /task-assignments/{assignmentId} takes this. */
  id: TaskAssignmentId;
  taskId: TaskId;
  projectMemberId: ProjectMemberId;
  userId: UserId;
  taskName: string;
  projectName: string;
  userName: string;
  createdAt: string;
}

/* ---------------------------------------------------------------------------------------------
 * AI assistant (AIController and ChatHistoryController)
 * ------------------------------------------------------------------------------------------- */

/** `POST /ai/chat`. The message is limited to 4000 characters. Without a conversationId a new one is started. */
export interface ChatRequest {
  message: string;
  conversationId?: ConversationId;
}

/** An existing task the assistant recommends, with the reason it gives. */
export interface TaskRecommendationResponse {
  task: TaskResponse;
  reason: string;
}

/** `PENDING` until the suggestion has been turned into a task, then `ACCEPTED`. */
export type ProposalStatus = 'PENDING' | 'ACCEPTED';

/** A NEW task the assistant suggests. Nothing exists in the project until it is accepted. */
export interface TaskProposalResponse {
  /** A UUID. Accepting a suggestion names it. */
  proposalId: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  /** `YYYY-MM-DD` or null. */
  dueDate: string | null;
  rationale: string;
  status: ProposalStatus;
  createdTaskId: TaskId | null;
}

export interface ChatResponse {
  /** The project the cards are about. Null when the answer had no cards. */
  projectId: ProjectId | null;
  assistantMessageId: MessageId;
  response: string;
  conversationId: ConversationId;
  recommendations: TaskRecommendationResponse[];
  taskProposals: TaskProposalResponse[];
}

export type ChatMessageRole = 'USER' | 'ASSISTANT';
export type AIResponseType = 'GENERAL' | 'RECOMMENDATION' | 'TASK_PLANNING' | 'MIXED';

/** What the backend keeps beside an assistant message so its cards survive a reload. */
export interface ChatMessageStructuredData {
  schemaVersion: number | null;
  responseType: AIResponseType | null;
  projectId: ProjectId | null;
  recommendations: TaskRecommendationResponse[] | null;
  taskProposals: TaskProposalResponse[] | null;
}

export interface ChatMessageResponse {
  messageId: MessageId;
  role: ChatMessageRole;
  content: string;
  /** A zone-less `LocalDateTime` in the server's time zone. */
  createdAt: string;
  /** Null for the person's own messages. */
  structuredData: ChatMessageStructuredData | null;
}

export interface ConversationResponse {
  conversationId: ConversationId;
  title: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * The part of Spring's `Page<T>` the app reads. Spring Data can write a page two ways: with `last`,
 * `totalPages` and `number` beside `content`, or (the newer stable form) with them inside `page`.
 */
export interface ConversationPage {
  content: ConversationResponse[];
  last?: boolean;
  totalPages?: number;
  number?: number;
  page?: { number?: number; totalPages?: number; size?: number; totalElements?: number };
}

export interface TaskProposalAcceptanceResponse {
  proposalId: string;
  status: ProposalStatus;
  response: TaskResponse;
}

/** Shape produced by the backend's GlobalExceptionHandler. Spring Security 401s may differ. */
export interface GlobalErrorResponse {
  status: number;
  error: string;
  message: string;
  timestamp: string;
}

export type AdminStatus = 'admin' | 'not-admin' | 'unknown';
