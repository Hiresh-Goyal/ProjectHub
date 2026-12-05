import { useEffect, useRef } from 'react';
import {
  useInfiniteQuery,
  useIsMutating,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { toast } from 'sonner';
import { aiApi } from '@/api/endpoints';
import { asConversationId } from '@/api/types';
import type {
  ChatMessageResponse,
  ChatRequest,
  ChatResponse,
  ConversationId,
  MessageId,
  ProjectId,
  TaskResponse,
} from '@/api/types';
import { describeChatFailure } from '@/lib/ai-errors';
import { composeMessage, serverTitleFor } from '@/lib/ai-context';
import {
  CONVERSATIONS_PAGE_SIZE,
  flattenConversations,
  readConversationPage,
  updateConversationPages,
  type ConversationPages,
  type ConversationsPage,
} from '@/lib/ai-conversations';
import { proposalKey } from '@/lib/ai-proposals';
import { markSavedProposalAccepted } from '@/lib/ai-thread';
import type { ProjectRef } from '@/lib/ai-types';
import { qk } from './keys';

/* ---------------------------------------------------------------------------------------------
 * The Assistant screen as a listener
 *
 * A question can take many seconds. If the person leaves the screen while it works, the request
 * carries on (it lives in the query cache, not in the screen) and the backend saves the answer.
 * While the screen is open it registers here to be told how each question ended; while it is not,
 * a toast says so instead. Because the screen registers on every visit, an answer that arrives
 * after the person came back is handled exactly like one that arrived while they stayed.
 * ------------------------------------------------------------------------------------------- */

export interface ChatListener {
  onAnswer: (vars: ChatVariables, response: ChatResponse) => void;
  onFailure: (vars: ChatVariables, error: unknown) => void;
}

let listener: ChatListener | null = null;

const assistantScreenIsOpen = () => listener !== null;

/** Call from the Assistant screen. It is "open" for as long as it is mounted. */
export function useAssistantScreen(handlers: ChatListener) {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  useEffect(() => {
    const registered: ChatListener = {
      onAnswer: (vars, response) => latest.current.onAnswer(vars, response),
      onFailure: (vars, error) => latest.current.onFailure(vars, error),
    };
    listener = registered;
    return () => {
      if (listener === registered) listener = null;
    };
  }, []);
}

/* ---------------------------------------------------------------------------------------------
 * Conversations
 * ------------------------------------------------------------------------------------------- */

/** The person's saved conversations, newest first, fetched a page at a time. */
export function useConversations() {
  return useInfiniteQuery<ConversationsPage, Error, ConversationPages, typeof qk.conversations, number>({
    queryKey: qk.conversations,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => readConversationPage(await aiApi.conversations(pageParam, CONVERSATIONS_PAGE_SIZE), pageParam),
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  });
}

export { flattenConversations };

/** The saved messages of one conversation. Idle while `conversationId` is null (a new conversation). */
export function useConversationMessages(conversationId: ConversationId | null) {
  return useQuery({
    queryKey: qk.conversationMessages(conversationId ?? asConversationId(0)),
    queryFn: () => aiApi.messages(conversationId!),
    enabled: conversationId !== null,
  });
}

export function useRenameConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, title }: { id: ConversationId; title: string }) => aiApi.rename(id, title.trim()),
    onSuccess: (updated, { id }) => {
      qc.setQueryData<ConversationPages>(qk.conversations, (old) => updateConversationPages(old, id, (c) => ({ ...c, title: updated.title, updatedAt: updated.updatedAt })));
      void qc.invalidateQueries({ queryKey: qk.conversations });
    },
  });
}

export function useDeleteConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: ConversationId) => aiApi.remove(id),
    onSuccess: (_void, id) => {
      qc.setQueryData<ConversationPages>(qk.conversations, (old) => updateConversationPages(old, id, () => null));
      qc.removeQueries({ queryKey: qk.conversationMessages(id) });
      void qc.invalidateQueries({ queryKey: qk.conversations });
    },
  });
}

/* ---------------------------------------------------------------------------------------------
 * Asking a question
 * ------------------------------------------------------------------------------------------- */

const CHAT_KEY = ['ai-chat'] as const;

export interface ChatVariables {
  /** Unique per question; part of the keys of the messages it produces. */
  exchangeId: string;
  /** The person's own words. */
  text: string;
  /** The project the question is about, if they chose one. */
  project: ProjectRef | null;
  /** The conversation it continues, or null to start a new one. */
  conversationId: ConversationId | null;
  sentAt: number;
}

/**
 * A new conversation is named after its first message. When that question carries the project note
 * (see `ai-context.ts`), the backend would put part of the note into the title, so the conversation
 * is renamed to the person's own words. If that fails the title just stays as the backend made it.
 */
async function tidyTitle(qc: QueryClient, id: ConversationId, text: string) {
  const title = serverTitleFor(text);
  if (title === '') return;
  try {
    await aiApi.rename(id, title);
    await qc.invalidateQueries({ queryKey: qk.conversations });
  } catch {
    // Nothing else depends on the title.
  }
}

export function useChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: CHAT_KEY,
    mutationFn: (vars: ChatVariables) => {
      const body: ChatRequest = { message: composeMessage(vars.text, vars.project) };
      if (vars.conversationId !== null) body.conversationId = vars.conversationId;
      return aiApi.chat(body);
    },
    onSuccess: (response, vars) => {
      // The backend saved the exchange: the list gains (or reorders) a conversation, and its saved copy changed.
      void qc.invalidateQueries({ queryKey: qk.conversations });
      void qc.invalidateQueries({ queryKey: qk.conversationMessages(response.conversationId) });
      if (vars.conversationId === null && vars.project !== null) void tidyTitle(qc, response.conversationId, vars.text);
      if (listener) listener.onAnswer(vars, response);
      else toast.success('The assistant has answered', { description: 'Your question was saved. Open Assistant to read the answer.' });
    },
    onError: (error, vars) => {
      if (listener) listener.onFailure(vars, error);
      else {
        const failure = describeChatFailure(error, { hadConversation: vars.conversationId !== null });
        toast.error(failure.title, { description: failure.message });
      }
    },
  });
}

/** The question being answered right now, if any. It survives leaving and returning to the screen. */
export function usePendingChat(): ChatVariables | null {
  const pending = useMutationState({
    filters: { mutationKey: CHAT_KEY, status: 'pending' },
    select: (mutation) => mutation.state.variables as ChatVariables | undefined,
  });
  return pending.find((v): v is ChatVariables => v !== undefined) ?? null;
}

/** True while any question is being answered. */
export function useIsChatPending() {
  return useIsMutating({ mutationKey: CHAT_KEY }) > 0;
}

/* ---------------------------------------------------------------------------------------------
 * Adding a suggestion as a task
 * ------------------------------------------------------------------------------------------- */

const ACCEPT_KEY = ['ai-accept'] as const;

export interface AcceptVariables {
  conversationId: ConversationId;
  messageId: MessageId;
  proposalId: string;
  /** For the confirmation message only. */
  title: string;
  projectId: ProjectId | null;
}

export const acceptKey = (v: Pick<AcceptVariables, 'messageId' | 'proposalId'>) => proposalKey(String(v.messageId), v.proposalId);

export function useAcceptProposal() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ACCEPT_KEY,
    mutationFn: (vars: AcceptVariables) => aiApi.acceptProposal(vars.conversationId, vars.messageId, vars.proposalId),
    onSuccess: (result, vars) => {
      const task: TaskResponse | undefined = result?.response;
      if (task) {
        // The task is real now: put it in the shared list at once, then confirm with the server.
        qc.setQueryData<TaskResponse[]>(qk.tasks, (old) => (old ? [...old.filter((t) => t.id !== task.id), task] : old));
        qc.setQueryData<ChatMessageResponse[]>(qk.conversationMessages(vars.conversationId), (old) =>
          old?.map((message) => markSavedProposalAccepted(message, vars.messageId, vars.proposalId, task.id)),
        );
      }
      void qc.invalidateQueries({ queryKey: qk.tasks });
      void qc.invalidateQueries({ queryKey: qk.conversationMessages(vars.conversationId) });
      if (!assistantScreenIsOpen()) toast.success(`Added “${vars.title}”`, { description: 'It is in your task list.' });
    },
    onError: (_error, vars) => {
      if (!assistantScreenIsOpen()) toast.error(`Couldn’t add “${vars.title}”`, { description: 'Open Assistant to see why and try again.' });
    },
  });
}

/** Keys (`messageId#proposalId`) of suggestions that are being added right now. */
export function useAcceptingProposalIds(): Set<string> {
  const pending = useMutationState({
    filters: { mutationKey: ACCEPT_KEY, status: 'pending' },
    select: (mutation) => mutation.state.variables as AcceptVariables | undefined,
  });
  return new Set(pending.filter((v): v is AcceptVariables => v !== undefined).map(acceptKey));
}
