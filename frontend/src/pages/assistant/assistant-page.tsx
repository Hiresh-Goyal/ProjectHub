import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useReducedMotion } from 'motion/react';
import { ArrowLeft, History, MessagesSquare, Plus, Sparkles } from 'lucide-react';
import { asConversationId, asProjectId, type ChatResponse, type ConversationId, type MessageId, type ProjectId, type TaskResponse } from '@/api/types';
import { isApiError } from '@/api/errors';
import { useAuth } from '@/auth/auth-provider';
import { AssistantStage } from '@/components/assistant/assistant-board';
import { Composer, type ComposerHandle } from '@/components/assistant/composer';
import { ConversationList } from '@/components/assistant/conversation-list';
import { Thread, type ThreadContext } from '@/components/assistant/thread';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { PageHeader } from '@/components/layout/page-header';
import { TaskWorkspaceDialogs } from '@/components/tasks/task-workspace-dialogs';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { useMediaQuery } from '@/hooks/use-media-query';
import { usePageMeta } from '@/hooks/use-page-meta';
import { useProjects } from '@/hooks/use-projects';
import { useProposalActions } from '@/hooks/use-proposal-actions';
import { useTaskWorkspace } from '@/hooks/use-task-workspace';
import { describeChatFailure, type ChatFailure } from '@/lib/ai-errors';
import { MAX_MESSAGE, projectPhrase, serverTitleFor } from '@/lib/ai-context';
import { buildLens, hasCards } from '@/lib/ai-lens';
import { historyToThread, liveMessages, markProposalAccepted, mergeThread } from '@/lib/ai-thread';
import type { AssistantThreadMessage, ProjectRef, ThreadMessage } from '@/lib/ai-types';
import { readRememberedProject, rememberProject } from '@/lib/assistant-memory';
import { canManageProject } from '@/lib/permissions';
import { DEFAULT_TASK_FILTERS, applyTaskFilters } from '@/lib/task-filters';
import { cn } from '@/lib/utils';

function readId(value: string | null): number | null {
  if (!value || !/^\d{1,15}$/.test(value)) return null;
  const n = Number(value);
  return n > 0 ? n : null;
}

interface FailedQuestion {
  vars: ChatVariables;
  failure: ChatFailure;
}

type Tab = 'board' | 'chat';

export function AssistantPage() {
  usePageMeta('Assistant');
  const { viewer } = useAuth();
  const qc = useQueryClient();
  const reduceMotion = useReducedMotion();
  // Wide screens show the board and the chat side by side; narrower ones show one at a time, as two tabs.
  const sideBySide = useMediaQuery('(min-width: 90rem)');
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
  // `undefined` means "not chosen yet": the project comes from the link, the conversation itself, or the last one used.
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

  // Each conversation starts fresh: its own default project, and the board shows its latest answer.
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [notes, setNotes] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [forId, setForId] = useState(activeId);
  if (forId !== activeId) {
    setForId(activeId);
    setChosenProject(undefined);
    setPinnedId(null);
    setNotes(true);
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

  // Where a new question starts: the project used last, else the first active one.
  const defaultProject = useMemo<ProjectRef | null>(() => {
    const byName = [...projects].sort((a, b) => a.name.localeCompare(b.name));
    const remembered = readRememberedProject();
    const found = byName.find((p) => p.id === remembered) ?? byName.find((p) => p.status === 'ACTIVE') ?? byName[0];
    return found ? { id: asProjectId(found.id), name: found.name } : null;
  }, [projects]);

  const project: ProjectRef | null =
    chosenProject !== undefined ? chosenProject : activeId === null ? (urlProject ?? defaultProject) : (lastProjectInThread ?? urlProject);

  const chooseProject = useCallback((next: ProjectRef | null) => {
    setChosenProject(next);
    if (next) rememberProject(next.id);
  }, []);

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
      if (viewing === response.conversationId) {
        // A new answer takes the board over from whatever the person was looking at.
        setPinnedId(null);
        setNotes(true);
        return;
      }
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
    setHistoryOpen(false);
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
  const scrollerRef = useRef<HTMLDivElement>(null);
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
    const behavior = sameConversation && !reduceMotion ? 'smooth' : 'auto';
    const scroller = scrollerRef.current;
    // Beside the board the thread scrolls inside its own box; the page itself must stay where it is.
    if (sideBySide && scroller) scroller.scrollTo({ top: scroller.scrollHeight, behavior });
    else endRef.current?.scrollIntoView({ block: 'end', behavior });
  }, [activeId, itemCount, reduceMotion, sideBySide]);

  /* ---- the board ----------------------------------------------------------------------------- */
  const allTasks = useMemo(() => workspace.tasks.data ?? [], [workspace.tasks.data]);
  const taskById = useMemo(() => new Map(allTasks.map((t) => [t.id, t])), [allTasks]);
  const tasksSettled = workspace.tasks.isSuccess && !workspace.tasks.isFetching;

  // The answer on the board: the one the person chose, else the latest one that has anything to show.
  const focused = useMemo<AssistantThreadMessage | null>(() => {
    const withCards = messages.filter((m): m is AssistantThreadMessage => m.role === 'ASSISTANT' && hasCards(m));
    return withCards.find((m) => m.id === pinnedId) ?? withCards[withCards.length - 1] ?? null;
  }, [messages, pinnedId]);

  // The board shows the project the question is about. With "Any project", it follows the answer, else the default.
  const boardProjectId: ProjectId | null = project?.id ?? focused?.projectId ?? defaultProject?.id ?? null;
  const boardProject = boardProjectId !== null ? workspace.projectById.get(boardProjectId) : undefined;
  const boardTasks = useMemo(
    () => (boardProject ? applyTaskFilters(allTasks.filter((t) => t.projectId === boardProject.id), DEFAULT_TASK_FILTERS) : []),
    [allTasks, boardProject],
  );

  const lens = useMemo(
    () => (focused ? buildLens({ message: focused, tasks: allTasks, taskById, settled: tasksSettled }) : null),
    [focused, allTasks, taskById, tasksSettled],
  );
  // An answer is drawn only on its own project's board.
  const boardLens = lens !== null && boardProject !== undefined && lens.projectId === boardProject.id ? lens : null;

  const actions = useProposalActions({
    message: boardLens ? focused : null,
    lens: boardLens,
    canAdd: boardLens !== null && boardProject !== undefined && viewer !== null && canManageProject(viewer, boardProject),
    canReview: workspace.manageableProjects.length > 0,
    onReview: (prefill, projectId) => workspace.openCreate({ projectId, prefill }),
    onAccepted: (messageId: MessageId, proposalId: string, task: TaskResponse) =>
      setLiveByConversation((current) =>
        Object.fromEntries(Object.entries(current).map(([key, list]) => [key, markProposalAccepted(list, messageId, proposalId, task.id)])),
      ),
  });

  /* ---- tabs (when the board and the chat do not fit side by side) ------------------------------ */
  const [tab, setTab] = useState<Tab>('chat');
  const [seenId, setSeenId] = useState<string | null>(null);
  if (tab === 'board' && boardLens && seenId !== boardLens.messageId) setSeenId(boardLens.messageId);
  const unseen = boardLens !== null && boardLens.messageId !== seenId;

  function switchTab(next: Tab) {
    setTab(next);
    // Each tab has its own height, so start where it makes sense: the top of the board, the end of the chat.
    requestAnimationFrame(() => (next === 'board' ? window.scrollTo({ top: 0 }) : endRef.current?.scrollIntoView({ block: 'end' })));
  }

  function showOnBoard(message: AssistantThreadMessage) {
    setPinnedId(message.id);
    setNotes(true);
    const target = message.projectId !== null ? workspace.projectById.get(message.projectId) : undefined;
    if (target) chooseProject({ id: asProjectId(target.id), name: target.name });
    if (!sideBySide) switchTab('board');
  }

  const context: ThreadContext = {
    onBoardId: boardLens ? boardLens.messageId : null,
    canShow: (message) => !projectsQuery.isSuccess || (message.projectId !== null && workspace.projectById.has(message.projectId)),
    onShow: showOnBoard,
  };

  /* ---- render -------------------------------------------------------------------------------- */
  const headingId = useId();

  const activeTitle = activeId !== null ? (conversations.find((c) => c.conversationId === activeId)?.title ?? firstQuestionTitle(messages)) : 'New conversation';
  const pendingTitle = pendingChat !== null && pendingChat.conversationId === null ? serverTitleFor(pendingChat.text) : null;

  const historyMissing = activeId !== null && history.isError && isApiError(history.error) && history.error.kind === 'not-found' && live.length === 0;
  const historyLoading = activeId !== null && history.isPending && live.length === 0;
  const historyFailed = activeId !== null && history.isError && !historyMissing && messages.length === 0;
  const showEmptyIntro = activeId === null && messages.length === 0 && !pendingHere && !failedHere;

  const stage = (
    <AssistantStage
      projectsQuery={projectsQuery}
      tasksQuery={workspace.tasks}
      hasProjects={projects.length > 0}
      project={boardProject}
      tasks={boardTasks}
      lens={boardLens}
      notes={notes}
      onNotesChange={setNotes}
      actions={actions}
      onOpenTask={workspace.actions.onOpen}
    />
  );

  const chatPanel = (
    <section aria-label="Chat with the assistant" className={cn('flex min-w-0 flex-col', sideBySide ? 'h-full' : 'min-h-[calc(100dvh-14rem)]')}>
      <header className="flex items-center gap-2 border-b px-3 py-2.5">
        {historyOpen ? (
          <Button variant="ghost" size="sm" onClick={() => setHistoryOpen(false)}>
            <ArrowLeft aria-hidden />
            Back to chat
          </Button>
        ) : (
          <>
            <h2 id={headingId} className="min-w-0 flex-1 truncate font-display text-sm font-semibold" title={activeTitle}>
              {activeTitle}
            </h2>
            <Button variant="ghost" size="sm" onClick={() => setHistoryOpen(true)}>
              <History aria-hidden />
              History
            </Button>
            <Button variant="outline" size="sm" onClick={startNew}>
              <Plus aria-hidden />
              New<span className="sr-only"> chat</span>
            </Button>
          </>
        )}
      </header>

      {historyOpen ? (
        <div className="flex min-h-0 flex-1 flex-col p-3">
          <ConversationList
            activeId={activeId}
            pendingTitle={pendingTitle}
            onNew={startNew}
            onDeleted={afterDelete}
            onNavigate={() => setHistoryOpen(false)}
          />
        </div>
      ) : (
        <>
          <div
            ref={scrollerRef}
            // Beside the board the thread scrolls inside its own box, which the keyboard has to be able to reach.
            {...(sideBySide ? { tabIndex: 0, role: 'group', 'aria-label': 'Messages' } : {})}
            className={cn(
              'flex-1 px-3 py-4',
              sideBySide && 'min-h-0 overflow-y-auto outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            )}
          >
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
                compact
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
            <div ref={endRef} className={cn('h-px', !sideBySide && 'scroll-mb-40')} aria-hidden />
          </div>

          <div className={cn(sideBySide ? 'border-t p-3' : 'sticky bottom-0 z-10 -mx-1 mt-4 bg-gradient-to-t from-background from-75% to-transparent px-1 pb-3 pt-6')}>
            <Composer
              ref={composerRef}
              value={text}
              onValueChange={setText}
              project={project}
              onProjectChange={chooseProject}
              projects={projects}
              busy={chatBusy}
              {...(pendingElsewhere ? { busyNote: 'The assistant is still answering your other question…' } : {})}
              onSend={submit}
            />
          </div>
        </>
      )}
    </section>
  );

  const header = (
    <PageHeader
      title="Assistant"
      description="Ask about your projects and tasks. It reads your real data and marks its answer on the project’s board. It suggests, you decide: nothing is added until you say so."
    />
  );

  return (
    <>
      {sideBySide ? (
        // The chat runs the full height beside the title and the board, so its box is in view without scrolling.
        <div className="grid grid-cols-[minmax(0,1fr)_22rem] items-start gap-6">
          <div className="min-w-0">
            {header}
            {stage}
          </div>
          <aside className="sticky top-[4.75rem] flex h-[calc(100dvh-7.5rem)] min-h-[30rem] flex-col overflow-hidden rounded-2xl border bg-card">{chatPanel}</aside>
        </div>
      ) : (
        <>
          {header}
          <Tabs value={tab} onValueChange={(next) => switchTab(next as Tab)} className="gap-4">
            <TabsList aria-label="Board or chat">
              <TabsTrigger value="board">
                Board
                {unseen && (
                  <>
                    <span className="fill-assist size-2.5 rounded-full ring-1 ring-foreground/40" aria-hidden />
                    <span className="sr-only">(the assistant has marked something)</span>
                  </>
                )}
              </TabsTrigger>
              <TabsTrigger value="chat">Chat</TabsTrigger>
            </TabsList>
            <TabsContent value="board" forceMount className="data-[state=inactive]:hidden">
              {stage}
            </TabsContent>
            <TabsContent value="chat" forceMount className="mx-auto w-full max-w-3xl data-[state=inactive]:hidden">
              {chatPanel}
            </TabsContent>
          </Tabs>
        </>
      )}

      <TaskWorkspaceDialogs workspace={workspace} />
    </>
  );
}

function firstQuestionTitle(messages: readonly ThreadMessage[]): string {
  const first = messages.find((m) => m.role === 'USER');
  return first && first.role === 'USER' ? serverTitleFor(first.text) : 'Conversation';
}

function Intro({ project, onPick }: { project: ProjectRef | null; onPick: (prompt: string) => void }) {
  const named = project ? projectPhrase(project.name) : '';
  const prompts = project
    ? [`Break ${named} down into tasks`, `What should I work on next in ${named}?`, `Which tasks in ${named} are overdue?`, `How is ${named} going?`]
    : ['What should I work on next?', 'Which of my tasks are overdue?', 'How are my projects going?', 'Who has the most work right now?'];
  return (
    <div className="grid gap-5 py-2">
      <div className="grid justify-items-start gap-2.5">
        <span className="fill-assist grid size-10 place-items-center rounded-xl" aria-hidden>
          <Sparkles className="size-5" />
        </span>
        <h3 className="font-display text-xl font-bold tracking-tight">What would you like to know?</h3>
        <p className="text-sm text-muted-foreground">
          I can see your projects, your tasks and who is working on what. The tasks I pick, and the new ones I suggest, are marked on the project’s board.
        </p>
      </div>
      <div className="grid gap-2" role="group" aria-label="Try asking">
        {prompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onPick(prompt)}
            className="rounded-xl border bg-card px-3.5 py-2.5 text-left text-sm font-medium transition-colors hover:border-border-strong hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}
