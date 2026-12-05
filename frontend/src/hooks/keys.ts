import type { ConversationId, ProjectId, TaskId } from '@/api/types';

/**
 * Query keys. Roots are deliberately distinct (no key is a prefix of another), so invalidating the
 * task list never refetches every task's assignee list, and vice versa.
 */
export const qk = {
  projects: ['projects'] as const,
  project: (id: ProjectId) => ['project', id] as const,
  projectMembers: (id: ProjectId) => ['project-members', id] as const,
  allProjectMembers: ['project-members'] as const,
  tasks: ['tasks'] as const,
  taskAssignees: (id: TaskId) => ['task-assignees', id] as const,
  allTaskAssignees: ['task-assignees'] as const,
  assignedTasks: ['assigned-tasks'] as const,
  company: ['company'] as const,
  users: ['users'] as const,
  globalAdmins: ['global-admins'] as const,
  conversations: ['ai-conversations'] as const,
  conversationMessages: (id: ConversationId) => ['ai-conversation-messages', id] as const,
  allConversationMessages: ['ai-conversation-messages'] as const,
};
