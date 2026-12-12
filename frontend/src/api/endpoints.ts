import { readLoginResponse, request } from './client';
import { isApiError } from './errors';
import type {
  AdminStatus,
  ChatMessageResponse,
  ChatRequest,
  ChatResponse,
  CompanyResponse,
  ConversationId,
  ConversationPage,
  ConversationResponse,
  MessageId,
  TaskProposalAcceptanceResponse,
  CreateCompanyRequest,
  CreateCompanyResponse,
  CreateUserRequest,
  LoginRequest,
  LoginResponse,
  ProjectId,
  ProjectMemberId,
  ProjectMemberResponse,
  ProjectRequest,
  ProjectResponse,
  TaskAssignmentId,
  TaskAssignmentResponse,
  TaskId,
  TaskRequest,
  TaskResponse,
  TaskStatus,
  UpdatePasswordRequest,
  UpdateUserRequest,
  UserId,
  UserResponse,
} from './types';

/** One function per documented endpoint. Paths are relative to /api/v1. */

/**
 * The list of global administrators is served by AdminController, next to `makeAdmin` and the
 * `GET /admin` probe, so the route is `/api/v1/admin/getGlobalAdmins`. Kept in one place so a change
 * to the mapping is a one-line edit.
 */
const GLOBAL_ADMINS_PATH = '/admin/getGlobalAdmins';

export const authApi = {
  /**
   * Public. A wrong email or password is a 401. The answer carries the access token; the refresh token arrives as an HttpOnly
   * cookie. A 403 "Origin not allowed" means the server's FRONTEND_URL doesn't list the address the app was opened from.
   */
  async login(body: LoginRequest): Promise<LoginResponse> {
    const text = await request<string>('/auth/login', { method: 'POST', body, auth: 'none', response: 'text' });
    return readLoginResponse(text, 200);
  },
  /**
   * Public, and it needs no token: it works from the refresh cookie, revoking that sign-in and clearing the cookie. It answers
   * 204 whether or not a cookie was sent, and 403 "Origin not allowed" like login.
   */
  // keepalive: the request still completes if the tab is closed right after "Sign out", so the refresh token really is revoked.
  logout: () => request<void>('/auth/logout', { method: 'POST', auth: 'none', response: 'none', keepalive: true }),
};

export const usersApi = {
  /** Public. Sends no Authorization header. */
  register: (body: CreateUserRequest) => request<UserResponse>('/users', { method: 'POST', body, auth: 'none' }),
  /** The signed-in person's profile. */
  me: () => request<UserResponse>('/users/me'),
  /**
   * Visibility is filtered server-side by role: global admins get everyone, company admins and
   * project owners their own company; anyone else gets 403.
   */
  list: () => request<UserResponse[]>('/users'),
  /** Global administrators only (403 otherwise). The only place the API says who holds the role. */
  globalAdmins: () => request<UserResponse[]>(GLOBAL_ADMINS_PATH),
  update: (id: UserId, body: UpdateUserRequest) => request<UserResponse>(`/users/${id}`, { method: 'PUT', body }),
  updatePassword: (id: UserId, body: UpdatePasswordRequest) =>
    request<void>(`/users/${id}/password`, { method: 'PATCH', body, response: 'none' }),
  remove: (id: UserId) => request<void>(`/users/${id}`, { method: 'DELETE', response: 'none' }),
  myMemberships: () => request<ProjectMemberResponse[]>('/users/me/projects'),
  myAssignedTasks: () => request<TaskAssignmentResponse[]>('/users/me/assigned-tasks'),
};

export const adminApi = {
  /**
   * GET /admin is the documented global-admin probe: 200 = admin, 403 = not an admin. A server that sends its refusals through
   * /error answers 401 instead (the backend did until its access-denied reply was added); the client checks the token and reports
   * that as the 403 it is, so it never reaches here as a 401 and never signs anyone out.
   * Any other failure (network, 500, ...) is rethrown and must NOT be read as "not an admin".
   */
  async probe(): Promise<Exclude<AdminStatus, 'unknown'>> {
    try {
      await request<string>('/admin', { response: 'text' });
      return 'admin';
    } catch (error) {
      if (isApiError(error) && error.status === 403) return 'not-admin';
      throw error;
    }
  },
  makeAdmin: (userId: UserId) => request<void>(`/admin/makeAdmin/${userId}`, { method: 'POST', response: 'none' }),
};

export const companyApi = {
  /** 404 means the caller has no company. */
  me: () => request<CompanyResponse>('/companies/me'),
  /** `POST /companies/add`. 409 if the caller already belongs to a company. */
  create: (body: CreateCompanyRequest) => request<CreateCompanyResponse>('/companies/add', { method: 'POST', body }),
  join: (invitationCode: string) =>
    request<string>('/companies/join', { method: 'POST', body: { invitationCode }, response: 'text' }),
  /** Returns the new raw invitation code as plain text. */
  rotateInvitationCode: () => request<string>('/companies/me/invitation-code', { method: 'PATCH', response: 'text' }),
  transferOwnership: (userId: UserId) =>
    request<string>('/companies/me/owner', { method: 'PUT', body: { id: userId }, response: 'text' }),
  /**
   * Company admin (own company) or global admin. Takes a USER id. The backend also removes the
   * person's project memberships and task assignments; it refuses (409) while they still own projects.
   */
  removeMember: (userId: UserId) => request<void>(`/companies/me/members/${userId}`, { method: 'DELETE', response: 'none' }),
  /** The caller leaves their own company. Refused for the company admin (403) and while they own projects (409). */
  leave: () => request<void>('/companies/me/membership', { method: 'DELETE', response: 'none' }),
};

export const projectsApi = {
  list: () => request<ProjectResponse[]>('/projects'),
  get: (id: ProjectId) => request<ProjectResponse>(`/projects/${id}`),
  create: (body: ProjectRequest) => request<ProjectResponse>('/projects', { method: 'POST', body }),
  update: (id: ProjectId, body: ProjectRequest) => request<ProjectResponse>(`/projects/${id}`, { method: 'PUT', body }),
  remove: (id: ProjectId) => request<void>(`/projects/${id}`, { method: 'DELETE', response: 'none' }),
  /**
   * `PUT /projects/{id}/owner` with `{ userId }`. The new owner must belong to the project's company.
   * Their membership row and its task assignments are deleted, and the previous owner keeps no
   * access unless they are a member or the company admin.
   */
  transferOwner: (id: ProjectId, userId: UserId) =>
    request<void>(`/projects/${id}/owner`, { method: 'PUT', body: { userId }, response: 'none' }),

  members: (projectId: ProjectId) => request<ProjectMemberResponse[]>(`/projects/${projectId}/members`),
  /** Takes a USER id (not a membership id). */
  addMember: (projectId: ProjectId, userId: UserId) =>
    request<ProjectMemberResponse>(`/projects/${projectId}/members`, { method: 'POST', body: { userId } }),
  /** Takes a USER id (not a membership id). */
  removeMember: (projectId: ProjectId, userId: UserId) =>
    request<void>(`/projects/${projectId}/members/${userId}`, { method: 'DELETE', response: 'none' }),
};

export const tasksApi = {
  list: () => request<TaskResponse[]>('/tasks'),
  get: (id: TaskId) => request<TaskResponse>(`/tasks/${id}`),
  create: (body: TaskRequest) => request<TaskResponse>('/tasks', { method: 'POST', body }),
  /** Full replace: the backend requires the complete TaskRequest. */
  update: (id: TaskId, body: TaskRequest) => request<TaskResponse>(`/tasks/${id}`, { method: 'PUT', body }),
  updateStatus: (id: TaskId, status: TaskStatus) =>
    request<TaskResponse>(`/tasks/${id}/status`, { method: 'PATCH', body: { status } }),
  remove: (id: TaskId) => request<void>(`/tasks/${id}`, { method: 'DELETE', response: 'none' }),

  assignees: (taskId: TaskId) => request<TaskAssignmentResponse[]>(`/tasks/${taskId}/assignees`),
  /** Takes a PROJECT-MEMBER id (the membership row), never a user id. */
  assign: (taskId: TaskId, projectMemberId: ProjectMemberId) =>
    request<TaskAssignmentResponse>(`/tasks/${taskId}/assignees`, { method: 'POST', body: { projectMemberId } }),
  /** Takes the ASSIGNMENT id. */
  unassign: (assignmentId: TaskAssignmentId) =>
    request<void>(`/task-assignments/${assignmentId}`, { method: 'DELETE', response: 'none' }),
};

/**
 * The AI assistant. A chat turn calls the model and can take many seconds, so it gets a longer
 * time limit than a normal request. Nothing here is retried automatically: the question is saved
 * on the server as soon as it is answered, and asking twice would save it twice.
 */
export const aiApi = {
  chat: (body: ChatRequest, signal?: AbortSignal) =>
    request<ChatResponse>('/ai/chat', { method: 'POST', body, timeoutMs: 90_000, ...(signal ? { signal } : {}) }),
  /** Most recently used first. `page` starts at 0. */
  conversations: (page: number, size: number) => request<ConversationPage | ConversationResponse[]>(`/ai/conversations?page=${page}&size=${size}`),
  messages: (conversationId: ConversationId) => request<ChatMessageResponse[]>(`/ai/conversations/${conversationId}/messages`),
  rename: (conversationId: ConversationId, newTitle: string) =>
    request<ConversationResponse>(`/ai/conversations/${conversationId}`, { method: 'PATCH', body: { newTitle } }),
  remove: (conversationId: ConversationId) =>
    request<void>(`/ai/conversations/${conversationId}`, { method: 'DELETE', response: 'none' }),
  /**
   * Turns a saved suggestion into a real task (201). The backend builds the task from its own saved
   * copy, so nothing but the three ids is sent. Accepting twice returns the same task.
   */
  acceptProposal: (conversationId: ConversationId, messageId: MessageId, proposalId: string) =>
    request<TaskProposalAcceptanceResponse>(
      `/ai/conversations/${conversationId}/messages/${messageId}/proposals/${encodeURIComponent(proposalId)}/accept`,
      { method: 'POST' },
    ),
};
