import { memo, type ReactNode } from 'react';
import { CircleAlert, FolderKanban, RefreshCw, Sparkles, SquarePen, X } from 'lucide-react';
import type { ProjectId, ProjectResponse, TaskId, TaskResponse } from '@/api/types';
import { Button } from '@/components/ui/button';
import { useSlowHint } from '@/hooks/use-slow-hint';
import type { ChatFailure } from '@/lib/ai-errors';
import type { TaskPrefill } from '@/lib/ai-proposals';
import type { AssistantThreadMessage, ProjectRef, ThreadMessage, UserThreadMessage } from '@/lib/ai-types';
import { formatClockTime } from '@/lib/server-time';
import { Markdown } from './markdown';
import { ProposalCards } from './proposal-cards';
import { RecommendationCards } from './recommendation-cards';

/** What the cards inside answers need to know about the person's projects and tasks. */
export interface ThreadContext {
  projectById: ReadonlyMap<ProjectId, ProjectResponse>;
  projectNames: ReadonlyMap<ProjectId, string>;
  tasks: readonly TaskResponse[];
  taskById: ReadonlyMap<TaskId, TaskResponse>;
  tasksSettled: boolean;
  /** Whether the person may add tasks to a project (its owner, its company admin, or a global admin). */
  canAddTo: (project: ProjectResponse) => boolean;
  /** They manage at least one project, so a suggestion can be reviewed in the task form. */
  canReview: boolean;
  onOpenTask: (task: TaskResponse) => void;
  onReview: (prefill: TaskPrefill, projectId: ProjectId | undefined) => void;
  onAccepted: (messageId: AssistantThreadMessage['source']['messageId'], proposalId: string, task: TaskResponse) => void;
}

function Time({ at }: { at: number | null }) {
  if (at === null) return null;
  return (
    <time dateTime={new Date(at).toISOString()} className="text-[11px] tabular text-subtle">
      {formatClockTime(at)}
    </time>
  );
}

function ProjectChip({ project }: { project: ProjectRef }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-background/70 px-2 py-0.5 text-xs font-medium text-muted-foreground">
      <FolderKanban className="size-3 shrink-0" aria-hidden />
      <span className="truncate">{project.name}</span>
      <span className="sr-only">(project)</span>
    </span>
  );
}

export function UserBubble({ message, children }: { message: Pick<UserThreadMessage, 'text' | 'project' | 'at'>; children?: ReactNode }) {
  return (
    <article aria-label="Your question" className="flex flex-col items-end gap-1">
      <div className="grid max-w-[min(88%,42rem)] gap-1.5 rounded-2xl rounded-tr-md border bg-muted px-4 py-2.5">
        {message.project && <ProjectChip project={message.project} />}
        <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed [overflow-wrap:anywhere]">{message.text}</p>
      </div>
      <Time at={message.at} />
      {children}
    </article>
  );
}

function AssistantAvatar() {
  return (
    <span className="fill-assist mt-0.5 grid size-8 shrink-0 place-items-center rounded-full" aria-hidden>
      <Sparkles className="size-4" />
    </span>
  );
}

const AssistantAnswer = memo(function AssistantAnswer({ message, context }: { message: AssistantThreadMessage; context: ThreadContext }) {
  const project = message.projectId !== null ? context.projectById.get(message.projectId) : undefined;
  return (
    <article aria-label="Assistant answer" className="flex gap-3">
      <AssistantAvatar />
      <div className="grid min-w-0 flex-1 gap-3.5">
        <div className="text-[15px]">
          <Markdown text={message.text} />
        </div>
        <RecommendationCards
          items={message.recommendations}
          taskById={context.taskById}
          tasksSettled={context.tasksSettled}
          projectNames={context.projectNames}
          onOpen={context.onOpenTask}
        />
        <ProposalCards
          message={message}
          project={project}
          canAdd={project ? context.canAddTo(project) : false}
          canReview={context.canReview}
          tasks={context.tasks}
          taskById={context.taskById}
          tasksSettled={context.tasksSettled}
          onReview={context.onReview}
          onOpenTask={context.onOpenTask}
          onAccepted={(proposalId, task) => context.onAccepted(message.source.messageId, proposalId, task)}
        />
        <Time at={message.at} />
      </div>
    </article>
  );
});

/** The assistant is working on an answer. After a while it says so honestly instead of just spinning. */
export function PendingAnswer() {
  const slow = useSlowHint(true, 9000);
  return (
    <div className="flex gap-3" role="status" aria-live="polite">
      <AssistantAvatar />
      <div className="grid gap-1 pt-1.5">
        <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <span className="flex items-center gap-1" aria-hidden>
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-1.5 animate-pulse rounded-full bg-primary" style={{ animationDelay: `${i * 160}ms` }} />
            ))}
          </span>
          Thinking
        </p>
        {slow && <p className="text-[13px] text-muted-foreground">Still working. Reading your projects and tasks can take a little while.</p>}
      </div>
    </div>
  );
}

interface FailureNoticeProps {
  failure: ChatFailure;
  onRetry: () => void;
  onEdit: () => void;
  onDismiss: () => void;
}

/** A question that did not get an answer: why, and what can be done about it. */
export function FailureNotice({ failure, onRetry, onEdit, onDismiss }: FailureNoticeProps) {
  return (
    <div role="alert" className="flex gap-3">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive" aria-hidden>
        <CircleAlert className="size-4" />
      </span>
      <div className="grid min-w-0 flex-1 gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 p-3.5">
        <div className="grid gap-0.5">
          <p className="text-sm font-semibold">{failure.title}</p>
          <p className="text-[13px] leading-relaxed text-muted-foreground">{failure.message}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {failure.canRetry && (
            <Button size="sm" onClick={onRetry}>
              <RefreshCw aria-hidden /> Try again
            </Button>
          )}
          {(failure.needsEdit || failure.conversationGone) && (
            <Button variant="outline" size="sm" onClick={onEdit}>
              <SquarePen aria-hidden /> Edit question
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onDismiss}>
            <X aria-hidden /> Dismiss
          </Button>
        </div>
      </div>
    </div>
  );
}

interface ThreadProps {
  messages: readonly ThreadMessage[];
  context: ThreadContext;
  /** The question being answered in this conversation, if any. */
  pending: { text: string; project: ProjectRef | null; at: number } | null;
  /** The question that failed in this conversation, if any. */
  failed: { text: string; project: ProjectRef | null; at: number; failure: ChatFailure } | null;
  onRetry: () => void;
  onEditFailed: () => void;
  onDismissFailed: () => void;
}

export function Thread({ messages, context, pending, failed, onRetry, onEditFailed, onDismissFailed }: ThreadProps) {
  return (
    <div role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions" className="grid gap-6">
      {messages.map((message) =>
        message.role === 'USER' ? <UserBubble key={message.id} message={message} /> : <AssistantAnswer key={message.id} message={message} context={context} />,
      )}
      {pending && (
        <>
          <UserBubble message={pending} />
          <PendingAnswer />
        </>
      )}
      {failed && (
        <>
          <UserBubble message={failed} />
          <FailureNotice failure={failed.failure} onRetry={onRetry} onEdit={onEditFailed} onDismiss={onDismissFailed} />
        </>
      )}
    </div>
  );
}
