import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useReducedMotion } from 'motion/react';
import { MessagesSquare, PanelLeftOpen, Sparkles } from 'lucide-react';
import { asConversationId, asProjectId, type ChatResponse, type ConversationId, type MessageId, type TaskResponse } from '@/api/types';
import { isApiError } from '@/api/errors';
import { useAuth } from '@/auth/auth-provider';
import { Composer, type ComposerHandle } from '@/components/assistant/composer';
import { ConversationList } from '@/components/assistant/conversation-list';
import { Thread, type ThreadContext } from '@/components/assistant/thread';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { PageHeader } from '@/components/layout/page-header';
import { TaskWorkspaceDialogs } from '@/components/tasks/task-workspace-dialogs';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import {
  flattenConversations,
  useAssistantScreen,
  useChat,
  useConversationMessages,
  useConversations,
  usePendingChat,
  useIsChatPending,
  type ChatVariables,
} from '@/hooks/use-assistant';
import { qk } from '@/hooks/keys';
import { useIsDesktop } from '@/hooks/use-media-query';
import { usePageMeta } from '@/hooks/use-page-meta';
import { useProjects } from '@/hooks/use-projects';
import { useTaskWorkspace } from '@/hooks/use-task-workspace';
import { describeChatFailure, type ChatFailure } from '@/lib/ai-errors';
import { MAX_MESSAGE, serverTitleFor } from '@/lib/ai-context';
import { historyToThread, liveMessages, markProposalAccepted, mergeThread } from '@/lib/ai-thread';
import type { ProjectRef, ThreadMessage } from '@/lib/ai-types';
import { canManageProject } from '@/lib/permissions';

function readId(value: string | null): number | null {
  if (!value || !/^\d{1,15}$/.test(value)) return null;
  const n = Number(value);
  return n > 0 ? n : null;
}

interface FailedQuestion {
  vars: ChatVariables;
  failure: ChatFailure;
}

export function AssistantPage() {
  usePageMeta('Assistant');
  const { viewer } = useAuth();
  const qc = useQueryClient();
  const reduceMotion = useReducedMotion();
  const desktop = useIsDesktop();
  const [params, setParams] = useSearchParams();

  const askParam = params.get('ask');
  const activeNumber = readId(params.get('c'));
  const activeId: ConversationId | null = activeNumber !== null ? asConversationId(activeNumber) : null;
  const projectFromUrl = readId(params.get('project'));

  const projectsQuery = useProjects();
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const workspace = useTaskWorkspace(projects);
  const conversationsQuery = useConversations();
  const conversations = useMemo(() => flattenConversations(conversationsQuery.data), [conversationsQuery.data]);

  /* ---- what is in the box ------------------------------------------------------------------ */
  const [text, setText] = useState('');
  // `undefined` means "not chosen yet": the project comes from the link or from the conversation itself.
  const [chosenProject, setChosenProject] = useState<ProjectRef | null | undefined>(undefined);
  const composerRef = useRef<ComposerHandle>(null);

  // A link such as "Ask the assistant: what should I work on next?" fills the box. It never sends by itself.
  const [takenAsk, setTakenAsk] = useState<string | null>(null);
  if (askParam !== null && askParam !== takenAsk) {
    setTakenAsk(askParam);
    setText(askParam.slice(0, MAX_MESSAGE));
  }
  useEffect(() => {
    if (askParam === null) return;
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('ask');
        return next;
      },
      { replace: true },
    );
    composerRef.current?.focus();
  }, [askParam, setParams]);

  // Each conversation starts with its own default project: adjusted while rendering, not in an effect.
  const [forId, setForId] = useState(activeId);
  if (forId !== activeId) {
    setForId(activeId);
    setChosenProject(undefined);
  }

  /* ---- the thread ---------------------------------------------------------------------------- */
  const history = useConversationMessages(activeId);
  const savedThread = useMemo(() => (activeId !== null && history.data ? historyToThread(history.data, activeId) : []), [history.data, activeId]);
  const [liveByConversation, setLiveByConversation] = useState<Record<number, ThreadMessage[]>>({});
  const live = useMemo(() => (activeId !== null ? (liveByConversation[activeId] ?? []) : []), [liveByConversation, activeId]);
  const messages = useMemo(() => mergeThread(savedThread, live), [savedThread, live]);

  const lastProjectInThread = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const message = messages[i]!;
      if (message.role === 'USER' && message.project) return message.project;
    }
    return null;
  }, [messages]);

  const urlProject = useMemo<ProjectRef | null>(() => {
    const found = projectFromUrl !== null ? projects.find((p) => p.id === projectFromUrl) : undefined;
    return found ? { id: asProjectId(found.id), name: found.name } : null;
  }, [projectFromUrl, projects]);

  const project: ProjectRef | null = chosenProject !== undefined ? chosenProject : activeId === null ? urlProject : (lastProjectInThread ?? urlProject);

  /* ---- pending and failed questions ---------------------------------------------------------- */
  const pendingChat = usePendingChat();
  const chatBusy = useIsChatPending();
  const chat = useChat();
  const pendingHere = pendingChat !== null && pendingChat.conversationId === activeId ? pendingChat : null;
  const pendingElsewhere = pendingChat !== null && pendingHere === null;
  const [failed, setFailed] = useState<FailedQuestion | null>(null);
  const failedHere = failed !== null && failed.vars.conversationId === activeId ? failed : null;

  const activeIdRef = useRef(activeId);
  const pendingRef = useRef(false);
  useEffect(() => {
    activeIdRef.current = activeId;
    pendingRef.current = pendingChat !== null;
  });

  // Leaving while a question is still being answered: say what will happen to it.
  useEffect(
    () => () => {
      if (pendingRef.current) toast.info('Still working on your question', { description: 'The answer will be saved to your conversations when it is ready.' });
    },
    [],
  );

  const openConversation = useCallback(
    (id: ConversationId, replace = false) => setParams({ c: String(id) }, { replace }),
    [setParams],
  );

  const onAnswer = useCallback(
    (vars: ChatVariables, response: ChatResponse) => {
      const messagesMade = liveMessages({
        exchangeId: vars.exchangeId,
        text: vars.text,
        project: vars.project,
        sentAt: vars.sentAt,
        answeredAt: Date.now(),
        response,
      });
      setLiveByConversation((current) => ({ ...current, [response.conversationId]: [...(current[response.conversationId] ?? []), ...messagesMade] }));

      const viewing = activeIdRef.current;
      if (viewing === response.conversationId) return;
      if (vars.conversationId === null && viewing === null) {
        // The first answer of a new conversation: move to the conversation it created.
        openConversation(response.conversationId, true);
        return;
      }
      toast.success('The assistant has answered', {
        description: 'Your answer is ready in another conversation.',
        action: { label: 'Open', onClick: () => openConversation(response.conversationId) },
      });
    },
    [openConversation],
  );

  const onFailure = useCallback(
    (vars: ChatVariables, error: unknown) => {
      const failure = describeChatFailure(error, { hadConversation: vars.conversationId !== null });
      if (failure.conversationGone) void qc.invalidateQueries({ queryKey: qk.conversations });
      setFailed({ vars, failure });
      if (activeIdRef.current !== vars.conversationId) toast.error(failure.title, { description: failure.message });
    },
    [qc],
  );

  useAssistantScreen({ onAnswer, onFailure });

  /* ---- actions ------------------------------------------------------------------------------- */
  const send = useCallback(
    (question: { text: string; project: ProjectRef | null; conversationId: ConversationId | null }) => {
      const vars: ChatVariables = {
        exchangeId: crypto.randomUUID(),
        text: question.text.trim(),
        project: question.project,
        conversationId: question.conversationId,
        sentAt: Date.now(),
      };
      setFailed(null);
      chat.mutate(vars);
    },
    [chat],
  );

  function submit() {
    if (chatBusy || text.trim() === '') return;
    send({ text, project, conversationId: activeId });
    setText('');
  }

  function startNew() {
    setParams({});
    setChosenProject(undefined);
    setFailed(null);
    composerRef.current?.focus();
  }

  function retryFailed() {
    if (!failed || chatBusy) return;
    const { vars, failure } = failed;
    // A question whose conversation was deleted can only start a new one.
    if (failure.conversationGone) setParams({});
    send({ text: vars.text, project: vars.project, conversationId: failure.conversationGone ? null : vars.conversationId });
  }

  function editFailed() {
    if (!failed) return;
    const { vars, failure } = failed;
    setText(vars.text);
    setChosenProject(vars.project);
    setFailed(null);
    if (failure.conversationGone) setParams({});
    composerRef.current?.focus();
  }

  function afterDelete(id: ConversationId) {
    setLiveByConversation(({ [id]: _removed, ...rest }) => rest);
    if (id === activeId) setParams({}, { replace: true });
  }

  function fill(prompt: string) {
    setText(prompt);
    composerRef.current?.focus();
  }

  /* ---- scrolling ----------------------------------------------------------------------------- */
  const endRef = useRef<HTMLDivElement>(null);
  const lastScroll = useRef<{ id: ConversationId | null; count: number } | null>(null);
  const showingPending = pendingHere !== null;
  const showingFailed = failedHere !== null;
  const itemCount = messages.length + (showingPending ? 1 : 0) + (showingFailed ? 1 : 0);
  useEffect(() => {
    const previous = lastScroll.current;
    lastScroll.current = { id: activeId, count: itemCount };
    if (itemCount === 0) return;
    const sameConversation = previous !== null && previous.id === activeId;
    if (sameConversation && previous.count === itemCount) return;
    // Opening a conversation jumps to its end; a new message glides there.
    endRef.current?.scrollIntoView({ block: 'end', behavior: sameConversation && !reduceMotion ? 'smooth' : 'auto' });
  }, [activeId, itemCount, reduceMotion]);

  /* ---- what the cards need ------------------------------------------------------------------- */
  const tasks = useMemo(() => workspace.tasks.data ?? [], [workspace.tasks.data]);
  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const tasksSettled = workspace.tasks.isSuccess && !workspace.tasks.isFetching;

  const context: ThreadContext = {
    projectById: workspace.projectById,
    projectNames: workspace.projectNames,
    tasks,
    taskById,
    tasksSettled,
    canAddTo: (p) => viewer !== null && canManageProject(viewer, p),
    canReview: workspace.manageableProjects.length > 0,
    onOpenTask: workspace.actions.onOpen,
    onReview: (prefill, projectId) => workspace.openCreate({ projectId, prefill }),
    onAccepted: (messageId: MessageId, proposalId: string, task: TaskResponse) =>
      setLiveByConversation((current) =>
        Object.fromEntries(Object.entries(current).map(([key, list]) => [key, markProposalAccepted(list, messageId, proposalId, task.id)])),
      ),
  };

  /* ---- render -------------------------------------------------------------------------------- */
  const [listOpen, setListOpen] = useState(false);
  const headingId = useId();

  const activeTitle = activeId !== null ? (conversations.find((c) => c.conversationId === activeId)?.title ?? firstQuestionTitle(messages)) : 'New conversation';
  const pendingTitle = pendingChat !== null && pendingChat.conversationId === null ? serverTitleFor(pendingChat.text) : null;

  const historyMissing = activeId !== null && history.isError && isApiError(history.error) && history.error.kind === 'not-found' && live.length === 0;
  const historyLoading = activeId !== null && history.isPending && live.length === 0;
  const historyFailed = activeId !== null && history.isError && !historyMissing && messages.length === 0;
  const showEmptyIntro = activeId === null && messages.length === 0 && !pendingHere && !failedHere;

  const list = (
    <ConversationList
      activeId={activeId}
      pendingTitle={pendingTitle}
      onNew={() => {
        setListOpen(false);
        startNew();
      }}
      onDeleted={afterDelete}
      onNavigate={() => setListOpen(false)}
    />
  );

  return (
    <>
      <PageHeader
        title="Assistant"
        description="Ask about your projects and tasks. It reads your real data and suggests what to do next. It suggests, you decide: nothing is added until you say so."
        actions={
          !desktop ? (
            <Button variant="outline" onClick={() => setListOpen(true)}>
              <PanelLeftOpen aria-hidden />
              Conversations
            </Button>
          ) : undefined
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        {desktop && (
          <aside className="sticky top-[4.75rem] flex h-[calc(100dvh-7rem)] flex-col rounded-2xl border bg-card p-3">{list}</aside>
        )}
        {!desktop && (
          <Sheet open={listOpen} onOpenChange={setListOpen}>
            <SheetContent aria-describedby={undefined}>
              <SheetTitle className="sr-only">Conversations</SheetTitle>
              <SheetDescription className="sr-only">Your saved conversations with the assistant</SheetDescription>
              <div className="flex min-h-0 flex-1 flex-col p-3">{list}</div>
            </SheetContent>
          </Sheet>
        )}

        <section aria-labelledby={headingId} className="flex min-h-[calc(100dvh-13rem)] min-w-0 flex-col">
          <h2 id={headingId} className="truncate pb-4 font-display text-lg font-semibold">
            {activeTitle}
          </h2>

          <div className="flex-1">
            {historyLoading && (
              <div role="status" aria-label="Loading the conversation" className="grid gap-6">
                <Skeleton className="ml-auto h-12 w-2/3 rounded-2xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
              </div>
            )}

            {historyMissing && (
              <EmptyState
                icon={<MessagesSquare />}
                title="This conversation doesn’t exist"
                description="It may have been deleted, or it belongs to someone else."
                action={<Button onClick={startNew}>Start a new conversation</Button>}
              />
            )}

            {historyFailed && <ErrorState error={history.error} onRetry={() => void history.refetch()} retrying={history.isRefetching} />}

            {showEmptyIntro && <Intro project={project} onPick={fill} />}

            {(messages.length > 0 || pendingHere || failedHere) && (
              <Thread
                messages={messages}
                context={context}
                pending={pendingHere ? { text: pendingHere.text, project: pendingHere.project, at: pendingHere.sentAt } : null}
                failed={failedHere ? { text: failedHere.vars.text, project: failedHere.vars.project, at: failedHere.vars.sentAt, failure: failedHere.failure } : null}
                onRetry={retryFailed}
                onEditFailed={editFailed}
                onDismissFailed={() => setFailed(null)}
              />
            )}
            <div ref={endRef} className="h-px scroll-mb-40" aria-hidden />
          </div>

          <div className="sticky bottom-0 z-10 -mx-1 mt-6 bg-gradient-to-t from-background from-75% to-transparent px-1 pb-3 pt-6">
            <Composer
              ref={composerRef}
              value={text}
              onValueChange={setText}
              project={project}
              onProjectChange={setChosenProject}
              projects={projects}
              busy={chatBusy}
              {...(pendingElsewhere ? { busyNote: 'The assistant is still answering your other question…' } : {})}
              onSend={submit}
            />
          </div>
        </section>
      </div>

      <TaskWorkspaceDialogs workspace={workspace} />
    </>
  );
}

function firstQuestionTitle(messages: readonly ThreadMessage[]): string {
  const first = messages.find((m) => m.role === 'USER');
  return first && first.role === 'USER' ? serverTitleFor(first.text) : 'Conversation';
}

function Intro({ project, onPick }: { project: ProjectRef | null; onPick: (prompt: string) => void }) {
  const prompts = project
    ? [`Break ${project.name} down into tasks`, `What should I work on next in ${project.name}?`, `Which tasks in ${project.name} are overdue?`, `How is ${project.name} going?`]
    : ['What should I work on next?', 'Which of my tasks are overdue?', 'How are my projects going?', 'Who has the most work right now?'];
  return (
    <div className="mx-auto grid max-w-xl gap-6 py-6 text-center sm:py-10">
      <div className="grid justify-items-center gap-3">
        <span className="fill-assist grid size-12 place-items-center rounded-2xl" aria-hidden>
          <Sparkles className="size-6" />
        </span>
        <h2 className="font-display text-2xl font-bold tracking-tight">What would you like to know?</h2>
        <p className="text-muted-foreground">
          I can see your projects, your tasks and who is working on what. Pick a project below to keep the question about it.
        </p>
      </div>
      <div className="grid gap-2" role="group" aria-label="Try asking">
        {prompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onPick(prompt)}
            className="rounded-xl border bg-card px-4 py-3 text-left text-sm font-medium transition-colors hover:border-border-strong hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}
